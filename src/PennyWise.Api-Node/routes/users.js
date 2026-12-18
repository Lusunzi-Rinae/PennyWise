const express = require('express');
const bcrypt = require('bcrypt');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth);

// GET /api/users/profile
router.get('/profile', async (req, res) => {
    try {
        const pool = await getPool();
        const result = await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .query(`
                SELECT UserID, FullNames, EmailAddress, AccountStatus, CreatedAt,
                       RecoveryEmail, RecoveryPhone, TwoFactorEnabled, DeletionRequestedAt
                FROM dbo.Users
                WHERE UserID = @userId
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }
        res.json({ user: result.recordset[0] });
    } catch (err) {
        console.error('Get profile error:', err);
        res.status(500).json({ error: 'Failed to load profile.' });
    }
});

// PUT /api/users/recovery-info
router.put('/recovery-info', async (req, res) => {
    try {
        const { recoveryEmail, recoveryPhone } = req.body;
        const pool = await getPool();

        await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .input('recoveryEmail', sql.NVarChar(320), recoveryEmail || null)
            .input('recoveryPhone', sql.NVarChar(30), recoveryPhone || null)
            .query(`
                UPDATE dbo.Users
                SET RecoveryEmail = @recoveryEmail,
                    RecoveryPhone = @recoveryPhone,
                    UpdatedAt = SYSUTCDATETIME()
                WHERE UserID = @userId
            `);

        res.json({ message: 'Recovery info updated successfully.' });
    } catch (err) {
        console.error('Update recovery info error:', err);
        res.status(500).json({ error: 'Failed to update recovery info.' });
    }
});

// PUT /api/users/password (existing — keep your working version)
router.put('/password', async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Current and new passwords are required.' });
        }
        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'New password must be at least 6 characters.' });
        }

        const pool = await getPool();
        const userRes = await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .query(`SELECT PasswordHash FROM dbo.Users WHERE UserID = @userId`);

        if (userRes.recordset.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        const valid = await bcrypt.compare(currentPassword, userRes.recordset[0].PasswordHash);
        if (!valid) {
            return res.status(400).json({ error: 'Current password is incorrect.' });
        }

        const newHash = await bcrypt.hash(newPassword, 10);
        await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .input('hash', sql.NVarChar(255), newHash)
            .query(`UPDATE dbo.Users SET PasswordHash = @hash, UpdatedAt = SYSUTCDATETIME() WHERE UserID = @userId`);

        res.json({ message: 'Password updated successfully.' });
    } catch (err) {
        console.error('Change password error:', err);
        res.status(500).json({ error: 'Failed to change password.' });
    }
});

// POST /api/users/2fa/verify-and-toggle
// Verifies current password, then toggles TwoFactorEnabled on or off
router.post('/2fa/toggle', async (req, res) => {
    try {
        const { password } = req.body;
        if (!password) return res.status(400).json({ error: 'Password is required.' });

        const pool = await getPool();
        const userRes = await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .query(`SELECT PasswordHash, TwoFactorEnabled FROM dbo.Users WHERE UserID = @userId`);

        if (userRes.recordset.length === 0) return res.status(404).json({ error: 'User not found.' });

        const user = userRes.recordset[0];
        const valid = await bcrypt.compare(password, user.PasswordHash);
        if (!valid) return res.status(400).json({ error: 'Incorrect password.' });

        const newState = !user.TwoFactorEnabled;
        await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .input('enabled', sql.Bit, newState)
            .query(`UPDATE dbo.Users SET TwoFactorEnabled = @enabled, UpdatedAt = SYSUTCDATETIME() WHERE UserID = @userId`);

        // Log security event
        await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .input('desc', sql.NVarChar(200), newState ? '2FA enabled' : '2FA disabled')
            .query(`
                INSERT INTO dbo.SecurityEvents (UserID, EventType, Description, CreatedAt)
                VALUES (@userId, '2FAChange', @desc, SYSUTCDATETIME())
            `).catch(() => { /* ignore if schema differs */ });

        res.json({
            message: newState ? 'Two-Factor Authentication enabled.' : 'Two-Factor Authentication disabled.',
            twoFactorEnabled: newState
        });
    } catch (err) {
        console.error('2FA toggle error:', err);
        res.status(500).json({ error: 'Failed to update 2FA setting.' });
    }
});

// POST /api/users/deactivate
router.post('/deactivate', async (req, res) => {
    try {
        const pool = await getPool();
        await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .query(`
                UPDATE dbo.Users
                SET AccountStatus = 'Deactivated', UpdatedAt = SYSUTCDATETIME()
                WHERE UserID = @userId
            `);
        res.json({ message: 'Account deactivated.' });
    } catch (err) {
        console.error('Deactivate error:', err);
        res.status(500).json({ error: 'Failed to deactivate account.' });
    }
});

// POST /api/users/delete-request
router.post('/delete-request', async (req, res) => {
    try {
        const pool = await getPool();
        await pool.request()
            .input('userId', sql.UniqueIdentifier, req.user.userId)
            .query(`
                UPDATE dbo.Users
                SET AccountStatus = 'PendingDeletion',
                    DeletionRequestedAt = SYSUTCDATETIME(),
                    UpdatedAt = SYSUTCDATETIME()
                WHERE UserID = @userId
            `);
        res.json({ message: 'Account deletion requested.' });
    } catch (err) {
        console.error('Delete request error:', err);
        res.status(500).json({ error: 'Failed to request account deletion.' });
    }
});

// GET /api/users/export — Personal data export (Section 10 of handover)
router.get('/export', async (req, res) => {
    try {
        const userId = req.user.userId;
        const pool = await getPool();

        const [userRes, incomeRes, expenseRes, budgetRes, savingsRes] = await Promise.all([
            pool.request().input('userId', sql.UniqueIdentifier, userId)
                .query(`SELECT FullNames, EmailAddress, AccountStatus, CreatedAt FROM dbo.Users WHERE UserID = @userId`),
            pool.request().input('userId', sql.UniqueIdentifier, userId)
                .query(`SELECT ir.* FROM dbo.IncomeRecords ir JOIN dbo.IncomeSources s ON s.IncomeSourceID = ir.IncomeSourceID WHERE s.UserID = @userId`),
            pool.request().input('userId', sql.UniqueIdentifier, userId)
                .query(`SELECT * FROM dbo.ExpenseTransactions WHERE UserID = @userId ORDER BY ExpenseDate DESC`),
            pool.request().input('userId', sql.UniqueIdentifier, userId)
                .query(`SELECT * FROM dbo.Budgets WHERE UserID = @userId`),
            pool.request().input('userId', sql.UniqueIdentifier, userId)
                .query(`SELECT * FROM dbo.SavingsGoals WHERE UserID = @userId`)
        ]);

        res.json({
            exportedAt: new Date().toISOString(),
            account: userRes.recordset[0] || {},
            incomeRecords: incomeRes.recordset,
            expenseTransactions: expenseRes.recordset,
            budgets: budgetRes.recordset,
            savingsGoals: savingsRes.recordset
        });
    } catch (err) {
        console.error('Export error:', err);
        res.status(500).json({ error: 'Failed to export personal data.' });
    }
});

module.exports = router;