const bcrypt = require('bcrypt');
const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth);

// GET /api/users/profile
router.get('/profile', async (req, res) => {
    try {
        const userId = req.user.userId;
        const pool = await getPool();
        const result = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`
        SELECT UserID, FullNames, EmailAddress, CreatedAt 
        FROM dbo.Users 
        WHERE UserID = @userId
      `);

        if (result.recordset.length === 0) return res.status(404).json({ error: 'User not found.' });
        res.json({ user: result.recordset[0] });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch profile.' });
    }
});

// GET /api/users/categories (Custom categories only)
router.get('/categories', async (req, res) => {
    try {
        const userId = req.user.userId;
        const pool = await getPool();
        const result = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`
        SELECT ExpenseCategoryID, CategoryName 
        FROM dbo.ExpenseCategories 
        WHERE UserID = @userId
        ORDER BY CategoryName
      `);
        res.json({ categories: result.recordset });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch custom categories.' });
    }
});

// POST /api/users/categories
router.post('/categories', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { categoryName } = req.body;

        if (!categoryName) return res.status(400).json({ error: 'Category name is required.' });

        const pool = await getPool();
        await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('name', sql.NVarChar(80), categoryName.trim())
            .query(`
        INSERT INTO dbo.ExpenseCategories (UserID, CategoryName, IsActive, CreatedAt)
        VALUES (@userId, @name, 1, SYSUTCDATETIME())
      `);

        res.status(201).json({ message: 'Category created.' });
    } catch (err) {
        if (err.number === 2601 || err.number === 2627) {
            return res.status(409).json({ error: 'You already have a category with this name.' });
        }
        res.status(500).json({ error: 'Failed to create category.' });
    }
});

// DELETE /api/users/categories/:id
router.delete('/categories/:id', async (req, res) => {
    try {
        const userId = req.user.userId;
        const categoryId = req.params.id;
        const pool = await getPool();

        const result = await pool.request()
            .input('id', sql.Int, categoryId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query('DELETE FROM dbo.ExpenseCategories WHERE ExpenseCategoryID = @id AND UserID = @userId');

        if (result.rowsAffected[0] === 0) return res.status(404).json({ error: 'Category not found.' });
        res.json({ message: 'Category deleted.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete category.' });
    }
});

// PUT /api/users/password
router.put('/password', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Current and new passwords are required.' });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({ error: 'New password must be at least 8 characters.' });
        }

        const pool = await getPool();

        // 1. Get the current password hash from the DB
        const userResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .query('SELECT PasswordHash FROM dbo.Users WHERE UserID = @userId');

        if (userResult.recordset.length === 0) return res.status(404).json({ error: 'User not found.' });

        const currentHash = userResult.recordset[0].PasswordHash;

        // 2. Verify the current password
        const isValid = await bcrypt.compare(currentPassword, currentHash);
        if (!isValid) {
            return res.status(401).json({ error: 'Incorrect current password.' });
        }

        // 3. Hash the new password and save it
        const newHash = await bcrypt.hash(newPassword, 12);

        await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('newHash', sql.NVarChar(255), newHash)
            .query('UPDATE dbo.Users SET PasswordHash = @newHash WHERE UserID = @userId');

        res.json({ message: 'Password updated successfully.' });
    } catch (err) {
        console.error('Change password error:', err);
        res.status(500).json({ error: 'Failed to update password.' });
    }
});

// PUT /api/users/email
router.put('/email', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { currentPassword, newEmail } = req.body;

        if (!currentPassword || !newEmail) {
            return res.status(400).json({ error: 'Current password and new email are required.' });
        }

        const pool = await getPool();

        // 1. Verify password
        const userResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .query('SELECT PasswordHash FROM dbo.Users WHERE UserID = @userId');

        const isValid = await bcrypt.compare(currentPassword, userResult.recordset[0].PasswordHash);
        if (!isValid) return res.status(401).json({ error: 'Incorrect password.' });

        // 2. Check if new email is already taken
        const emailNormalized = newEmail.trim().toLowerCase();
        const existing = await pool.request()
            .input('email', sql.NVarChar(320), emailNormalized)
            .query('SELECT 1 FROM dbo.Users WHERE EmailNormalized = @email');

        if (existing.recordset.length > 0) {
            return res.status(409).json({ error: 'This email is already registered to another account.' });
        }

        // 3. Update Email
        await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('email', sql.NVarChar(320), newEmail.trim())
            .input('normalized', sql.NVarChar(320), emailNormalized)
            .query(`
        UPDATE dbo.Users 
        SET EmailAddress = @email, EmailNormalized = @normalized 
        WHERE UserID = @userId
      `);

        res.json({ message: 'Email updated successfully.' });
    } catch (err) {
        console.error('Change email error:', err);
        res.status(500).json({ error: 'Failed to update email.' });
    }

    /* =====================================================
   FILE: src/PennyWise.Api-Node/routes/users.js
   ADD THIS ROUTE AT THE BOTTOM
   ===================================================== */

    // PUT /api/users/onboarding
    router.put('/onboarding', async (req, res) => {
        try {
            const userId = req.user.userId;
            const { currency, paydayFrequency, dayOfMonth } = req.body;
            const pool = await getPool();

            // 1. Update Financial Profile (Currency)
            await pool.request()
                .input('userId', sql.UniqueIdentifier, userId)
                .input('currency', sql.Char(3), currency || 'ZAR')
                .query(`
        UPDATE dbo.FinancialProfiles 
        SET PreferredCurrency = @currency 
        WHERE UserID = @userId
      `);

            // 2. Update Payday Settings
            // Check if settings exist first
            const check = await pool.request()
                .input('userId', sql.UniqueIdentifier, userId)
                .query('SELECT 1 FROM dbo.UserPaydaySettings WHERE UserID = @userId');

            if (check.recordset.length > 0) {
                await pool.request()
                    .input('userId', sql.UniqueIdentifier, userId)
                    .input('freq', sql.NVarChar(20), paydayFrequency || 'Monthly')
                    .input('day', sql.TinyInt, dayOfMonth || null)
                    .query(`
          UPDATE dbo.UserPaydaySettings 
          SET PaydayFrequency = @freq, DayOfMonth = @day 
          WHERE UserID = @userId
        `);
            } else {
                await pool.request()
                    .input('userId', sql.UniqueIdentifier, userId)
                    .input('freq', sql.NVarChar(20), paydayFrequency || 'Monthly')
                    .input('day', sql.TinyInt, dayOfMonth || null)
                    .query(`
          INSERT INTO dbo.UserPaydaySettings (UserID, PaydayFrequency, DayOfMonth, CreatedAt, UpdatedAt)
          VALUES (@userId, @freq, @day, SYSUTCDATETIME(), SYSUTCDATETIME())
        `);
            }

            res.json({ message: 'Onboarding complete.' });
        } catch (err) {
            console.error('Onboarding error:', err);
            res.status(500).json({ error: 'Failed to save onboarding data.' });
        }
    });

});

/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/users.js
   ADD THIS ROUTE AT THE BOTTOM
   ===================================================== */

// PUT /api/users/onboarding
router.put('/onboarding', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { currency, paydayFrequency, dayOfMonth } = req.body;
        const pool = await getPool();

        // 1. Update Financial Profile (Currency)
        await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('currency', sql.Char(3), currency || 'ZAR')
            .query(`
        UPDATE dbo.FinancialProfiles 
        SET PreferredCurrency = @currency 
        WHERE UserID = @userId
      `);

        // 2. Check if Payday Settings exist
        const check = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .query('SELECT 1 FROM dbo.UserPaydaySettings WHERE UserID = @userId');

        // 3. Insert or Update Payday Settings
        if (check.recordset.length > 0) {
            await pool.request()
                .input('userId', sql.UniqueIdentifier, userId)
                .input('freq', sql.NVarChar(20), paydayFrequency || 'Monthly')
                .input('day', sql.TinyInt, dayOfMonth || null)
                .query(`
          UPDATE dbo.UserPaydaySettings 
          SET PaydayFrequency = @freq, DayOfMonth = @day 
          WHERE UserID = @userId
        `);
        } else {
            await pool.request()
                .input('userId', sql.UniqueIdentifier, userId)
                .input('freq', sql.NVarChar(20), paydayFrequency || 'Monthly')
                .input('day', sql.TinyInt, dayOfMonth || null)
                .query(`
          INSERT INTO dbo.UserPaydaySettings (UserID, PaydayFrequency, DayOfMonth, CreatedAt, UpdatedAt)
          VALUES (@userId, @freq, @day, SYSUTCDATETIME(), SYSUTCDATETIME())
        `);
        }

        res.json({ message: 'Onboarding complete.' });
    } catch (err) {
        console.error('Onboarding error:', err);
        res.status(500).json({ error: 'Failed to save onboarding data.' });
    }
});

module.exports = router;