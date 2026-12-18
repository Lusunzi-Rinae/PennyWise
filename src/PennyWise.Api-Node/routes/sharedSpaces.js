/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/sharedSpaces.js
   PURPOSE: Handles shared spaces, invitations, categories, 
            and expenses.
   ===================================================== */

const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');
const { sendEmail } = require('../utils/email');

const router = express.Router();
router.use(requireAuth);

// 1. GET ALL SPACES
router.get('/', async (req, res) => {
    try {
        const userId = req.user.userId;
        const pool = await getPool();
        const result = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`
                SELECT s.SharedSpaceID, s.SpaceName, s.CreatedAt, m.MembershipStatus
                FROM dbo.SharedSpaces s
                JOIN dbo.SharedSpaceMembers m ON m.SharedSpaceID = s.SharedSpaceID
                WHERE m.UserID = @userId AND m.MembershipStatus = 'Active'
                ORDER BY s.CreatedAt DESC
            `);
        res.json({ spaces: result.recordset });
    } catch (err) {
        console.error('Fetch spaces error:', err);
        res.status(500).json({ error: 'Failed to fetch spaces.' });
    }
});

// 2. CREATE A SPACE
router.post('/', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { spaceName } = req.body;

        if (!spaceName) return res.status(400).json({ error: 'Space name is required.' });

        const pool = await getPool();
        const spaceResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('name', sql.NVarChar(120), spaceName.trim())
            .query(`
                INSERT INTO dbo.SharedSpaces (SpaceName, CreatedByUserID, IsActive, CreatedAt)
                OUTPUT INSERTED.SharedSpaceID
                VALUES (@name, @userId, 1, SYSUTCDATETIME())
            `);

        const newSpaceId = spaceResult.recordset[0].SharedSpaceID;

        // Add creator as member
        await pool.request()
            .input('spaceId', sql.Int, newSpaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`
                INSERT INTO dbo.SharedSpaceMembers (SharedSpaceID, UserID, MembershipStatus, JoinedAt)
                VALUES (@spaceId, @userId, 'Active', SYSUTCDATETIME())
            `);

        // Add default categories
        await pool.request()
            .input('spaceId', sql.Int, newSpaceId)
            .query(`
                INSERT INTO dbo.SharedExpenseCategories (SharedSpaceID, CategoryName)
                SELECT @spaceId, c.CategoryName
                FROM (VALUES 
                    ('Housing'), ('Groceries'), ('Transport'), ('Utilities'), 
                    ('Healthcare'), ('Entertainment'), ('Clothing'), ('Subscriptions'), 
                    ('Insurance'), ('Personal Care'), ('Other')
                ) AS c(CategoryName)
            `);

        res.status(201).json({ message: 'Space created.', spaceId: newSpaceId });
    } catch (err) {
        console.error('Create space error:', err);
        res.status(500).json({ error: 'Failed to create space.' });
    }
});

// 3. INVITE BY EMAIL
router.post('/:id/invite', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const { inviteeEmail } = req.body;

        if (!inviteeEmail) return res.status(400).json({ error: 'Email is required.' });

        const pool = await getPool();
        const spaceCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT SpaceName FROM dbo.SharedSpaces WHERE SharedSpaceID = @spaceId AND CreatedByUserID = @userId`);

        const spaceName = spaceCheck.recordset[0]?.SpaceName || 'a Shared Space';

        const inviteToken = Math.random().toString(36).substring(2, 10).toUpperCase();

        await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('inviterId', sql.UniqueIdentifier, userId)
            .input('email', sql.NVarChar(320), inviteeEmail)
            .input('token', sql.NVarChar(50), inviteToken)
            .query(`
                INSERT INTO dbo.SharedSpaceInvitations 
                (SharedSpaceID, InvitedByUserID, InviteeEmail, InvitationToken, ExpiresAt, CreatedAt)
                VALUES (@spaceId, @inviterId, @email, @token, DATEADD(DAY, 7, SYSUTCDATETIME()), SYSUTCDATETIME())
            `);

        const htmlContent = `
            <h2>You've been invited to join ${spaceName} on PennyWise!</h2>
            <p>Use the code below to join the household:</p>
            <h1 style="background: #f0fdf4; padding: 10px; display: inline-block; border-radius: 8px; letter-spacing: 2px;">${inviteToken}</h1>
        `;

        await sendEmail(inviteeEmail, `Invitation to join ${spaceName}`, htmlContent);
        res.json({ message: 'Invite sent successfully!' });
    } catch (err) {
        console.error('Invite error:', err);
        res.status(500).json({ error: 'Failed to send invite.' });
    }
});

// 4. JOIN A SPACE
router.post('/join', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { inviteToken } = req.body;

        if (!inviteToken) return res.status(400).json({ error: 'Invite code is required.' });

        const pool = await getPool();
        const inviteResult = await pool.request()
            .input('token', sql.NVarChar(50), inviteToken.trim().toUpperCase())
            .query(`SELECT SharedSpaceID FROM dbo.SharedSpaceInvitations WHERE InvitationToken = @token`);

        if (inviteResult.recordset.length === 0) return res.status(404).json({ error: 'Invalid code.' });

        const spaceId = inviteResult.recordset[0].SharedSpaceID;

        const existing = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query('SELECT 1 FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId');

        if (existing.recordset.length > 0) return res.status(409).json({ error: 'Already a member.' });

        await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`
                INSERT INTO dbo.SharedSpaceMembers (SharedSpaceID, UserID, MembershipStatus, JoinedAt)
                VALUES (@spaceId, @userId, 'Active', SYSUTCDATETIME())
            `);

        res.json({ message: 'Joined space successfully!' });
    } catch (err) {
        console.error('Join error:', err);
        res.status(500).json({ error: 'Failed to join space.' });
    }
});

// 5. GET CATEGORIES
router.get('/categories', async (req, res) => {
    try {
        const spaceId = req.query.spaceId;
        if (!spaceId) return res.status(400).json({ error: 'Space ID required.' });

        const pool = await getPool();
        const result = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .query(`
                SELECT SharedExpenseCategoryID as ExpenseCategoryID, CategoryName 
                FROM dbo.SharedExpenseCategories 
                WHERE SharedSpaceID = @spaceId
                ORDER BY CategoryName
            `);
        res.json({ categories: result.recordset });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch categories.' });
    }
});

// 6. ADD SHARED EXPENSE
router.post('/:id/expense', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const { description, amount, categoryId, frequency } = req.body;

        const pool = await getPool();
        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT MembershipID FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId`);

        if (memberCheck.recordset.length === 0) return res.status(403).json({ error: 'Not a member.' });
        const membershipId = memberCheck.recordset[0].MembershipID;
        const descText = frequency === 'One-Time' ? description : `${description} (${frequency})`;

        await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('catId', sql.Int, categoryId)
            .input('memberId', sql.Int, membershipId)
            .input('userId', sql.UniqueIdentifier, userId)
            .input('desc', sql.NVarChar(200), descText)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
                INSERT INTO dbo.SharedExpenseTransactions 
                (SharedSpaceID, SharedExpenseCategoryID, EnteredByMembershipID, EnteredByUserID, Description, Amount, ExpenseDate, TransactionStatus, CreatedAt, UpdatedAt)
                VALUES (@spaceId, @catId, @memberId, @userId, @desc, @amount, SYSUTCDATETIME(), 'Active', SYSUTCDATETIME(), SYSUTCDATETIME())
            `);

        res.json({ message: 'Expense recorded.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to add expense.' });
    }
});

// 7. CONTRIBUTE MONEY
router.post('/:id/contribute', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const { amount } = req.body;

        const pool = await getPool();
        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT MembershipID FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId`);

        if (memberCheck.recordset.length === 0) return res.status(403).json({ error: 'Not a member.' });
        const membershipId = memberCheck.recordset[0].MembershipID;

        await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('memberId', sql.Int, membershipId)
            .input('userId', sql.UniqueIdentifier, userId)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
                INSERT INTO dbo.SharedContributions (SharedSpaceID, MembershipID, Amount, ContributionDate, RecordedByUserID, CreatedAt)
                VALUES (@spaceId, @memberId, @amount, SYSUTCDATETIME(), @userId, SYSUTCDATETIME())
            `);

        res.json({ message: 'Contribution recorded.' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to contribute.' });
    }
});

module.exports = router;