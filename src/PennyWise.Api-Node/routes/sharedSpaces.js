/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/sharedSpaces.js
   PURPOSE: Handles creating shared spaces, fetching,
            and sending email invites.
   ===================================================== */

const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');
const { sendEmail } = require('../utils/email'); // Make sure this is here!

const router = express.Router();
router.use(requireAuth);

// GET /api/shared-spaces - Get all spaces for the logged-in user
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
        console.error('Fetch shared spaces error:', err);
        res.status(500).json({ error: 'Failed to fetch shared spaces.' });
    }
});

// POST /api/shared-spaces - Create a new space
router.post('/', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { spaceName } = req.body;

        if (!spaceName) return res.status(400).json({ error: 'Space name is required.' });

        const pool = await getPool();

        // 1. Create the Shared Space
        const spaceResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('name', sql.NVarChar(120), spaceName.trim())
            .query(`
        INSERT INTO dbo.SharedSpaces (SpaceName, CreatedByUserID, IsActive, CreatedAt)
        OUTPUT INSERTED.SharedSpaceID
        VALUES (@name, @userId, 1, SYSUTCDATETIME())
      `);

        const newSpaceId = spaceResult.recordset[0].SharedSpaceID;

        // 2. Add the creator as an Active member
        await pool.request()
            .input('spaceId', sql.Int, newSpaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`
        INSERT INTO dbo.SharedSpaceMembers (SharedSpaceID, UserID, MembershipStatus, JoinedAt)
        VALUES (@spaceId, @userId, 'Active', SYSUTCDATETIME())
      `);

        res.status(201).json({ message: 'Space created.', spaceId: newSpaceId });
    } catch (err) {
        console.error('Create shared space error:', err);
        res.status(500).json({ error: 'Failed to create shared space.' });
    }
});

// POST /api/shared-spaces/:id/invite - Generate code and email it
router.post('/:id/invite', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const { inviteeEmail } = req.body;

        if (!inviteeEmail) return res.status(400).json({ error: 'Invitee email is required.' });

        const pool = await getPool();

        // 1. Verify the user belongs to this space
        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT s.SpaceName FROM dbo.SharedSpaces s 
                    JOIN dbo.SharedSpaceMembers m ON m.SharedSpaceID = s.SharedSpaceID 
                    WHERE s.SharedSpaceID = @spaceId AND m.UserID = @userId AND m.MembershipStatus = 'Active'`);

        if (memberCheck.recordset.length === 0) return res.status(403).json({ error: 'Not authorized.' });
        const spaceName = memberCheck.recordset[0].SpaceName;

        // 2. Generate a secure 8-character token
        const inviteToken = Math.random().toString(36).substring(2, 10).toUpperCase();

        // 3. Save to database
        await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('inviterId', sql.UniqueIdentifier, userId)
            .input('email', sql.NVarChar(320), inviteeEmail)
            .input('token', sql.NVarChar(50), inviteToken)
            .query(`
                INSERT INTO dbo.SharedSpaceInvitations (SharedSpaceID, InvitedByUserID, InviteeEmail, InvitationToken, ExpiresAt, CreatedAt)
                VALUES (@spaceId, @inviterId, @email, @token, DATEADD(DAY, 7, SYSUTCDATETIME()), SYSUTCDATETIME())
            `);

        // 4. Send the email
        const htmlContent = `
            <h2>You've been invited to join ${spaceName} on PennyWise!</h2>
            <p>Use the code below to join the household:</p>
            <h1 style="background: #f0fdf4; padding: 10px; display: inline-block; border-radius: 8px; letter-spacing: 2px;">${inviteToken}</h1>
            <p>This code expires in 7 days.</p>
        `;

        await sendEmail(inviteeEmail, `Invitation to join ${spaceName}`, htmlContent);

        res.json({ message: 'Invite sent successfully!' });
    } catch (err) {
        console.error('Invite error:', err);
        res.status(500).json({ error: 'Failed to send invite.' });
    }
});

/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/sharedSpaces.js
   PURPOSE: Allows a user to join a space using an invite code.
   ===================================================== */

// POST /api/shared-spaces/join
router.post('/join', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { inviteToken } = req.body;

        if (!inviteToken) return res.status(400).json({ error: 'Invite code is required.' });

        const pool = await getPool();

        // 1. Find the invitation
        const inviteResult = await pool.request()
            .input('token', sql.NVarChar(50), inviteToken.trim().toUpperCase())
            .query(`
        SELECT SharedSpaceID, ExpiresAt 
        FROM dbo.SharedSpaceInvitations 
        WHERE InvitationToken = @token
      `);

        if (inviteResult.recordset.length === 0) {
            return res.status(404).json({ error: 'Invalid invite code.' });
        }

        const invitation = inviteResult.recordset[0];

        // 2. Check if expired
        if (new Date(invitation.ExpiresAt) < new Date()) {
            return res.status(400).json({ error: 'This invite code has expired.' });
        }

        // 3. Check if user is already a member
        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, invitation.SharedSpaceID)
            .input('userId', sql.UniqueIdentifier, userId)
            .query('SELECT 1 FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId');

        if (memberCheck.recordset.length > 0) {
            return res.status(409).json({ error: 'You are already a member of this space.' });
        }

        // 4. Add user to the space
        await pool.request()
            .input('spaceId', sql.Int, invitation.SharedSpaceID)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`
        INSERT INTO dbo.SharedSpaceMembers (SharedSpaceID, UserID, MembershipStatus, JoinedAt)
        VALUES (@spaceId, @userId, 'Active', SYSUTCDATETIME())
      `);

        res.json({ message: 'Joined space successfully!' });
    } catch (err) {
        console.error('Join space error:', err);
        res.status(500).json({ error: 'Failed to join space.' });
    }
});

/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/sharedSpaces.js
   PURPOSE: Allows a user to contribute money to the shared pot.
   ===================================================== */

// POST /api/shared-spaces/:id/contribute
router.post('/:id/contribute', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const { amount } = req.body;

        if (!amount || amount <= 0) return res.status(400).json({ error: 'Valid amount required.' });

        const pool = await getPool();

        // 1. Verify user is in the space and get their MembershipID
        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT MembershipID FROM dbo.SharedSpaceMembers 
              WHERE SharedSpaceID = @spaceId AND UserID = @userId AND MembershipStatus = 'Active'`);

        if (memberCheck.recordset.length === 0) return res.status(403).json({ error: 'Not authorized.' });
        const membershipId = memberCheck.recordset[0].MembershipID;

        // 2. Add to SharedContributions table
        await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('memberId', sql.Int, membershipId)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
        INSERT INTO dbo.SharedContributions (SharedSpaceID, MembershipID, Amount, ContributionDate, RecordedByUserID, CreatedAt)
        VALUES (@spaceId, @memberId, @amount, SYSUTCDATETIME(), @userId, SYSUTCDATETIME())
      `);

        // 3. Option A: Deduct from personal funds by adding to personal expenses
        // We need a special category for this. Let's find or create a "Shared Contribution" category.
        let categoryResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT ExpenseCategoryID FROM dbo.ExpenseCategories WHERE UserID = @userId AND CategoryName = 'Shared Contributions'`);

        let catId;
        if (categoryResult.recordset.length === 0) {
            // Create the category if it doesn't exist
            const newCat = await pool.request()
                .input('userId', sql.UniqueIdentifier, userId)
                .query(`
          INSERT INTO dbo.ExpenseCategories (UserID, CategoryName, IsActive, CreatedAt)
          OUTPUT INSERTED.ExpenseCategoryID
          VALUES (@userId, 'Shared Contributions', 1, SYSUTCDATETIME())
        `);
            catId = newCat.recordset[0].ExpenseCategoryID;
        } else {
            catId = categoryResult.recordset[0].ExpenseCategoryID;
        }

        // Insert the personal expense
        await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('catId', sql.Int, catId)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
        INSERT INTO dbo.ExpenseTransactions (UserID, ExpenseCategoryID, Description, Amount, ExpenseDate, CreatedAt, UpdatedAt)
        VALUES (@userId, @catId, 'Contribution to Shared Space', @amount, SYSUTCDATETIME(), SYSUTCDATETIME(), SYSUTCDATETIME())
      `);

        res.json({ message: 'Contribution recorded successfully.' });
    } catch (err) {
        console.error('Contribute error:', err);
        res.status(500).json({ error: 'Failed to contribute.' });
    }
});

/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/sharedSpaces.js
   REPLACE THE POST /:id/expense ROUTE
   ===================================================== */

// POST /api/shared-spaces/:id/expense
router.post('/:id/expense', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const { description, amount, categoryId, frequency } = req.body;

        if (!description || !amount || !categoryId) return res.status(400).json({ error: 'Missing fields.' });

        const pool = await getPool();

        // Verify membership
        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT MembershipID FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId AND MembershipStatus = 'Active'`);

        if (memberCheck.recordset.length === 0) return res.status(403).json({ error: 'Not authorized.' });
        const membershipId = memberCheck.recordset[0].MembershipID;

        if (frequency === 'One-Time') {
            // Insert regular shared expense
            await pool.request()
                .input('spaceId', sql.Int, spaceId)
                .input('catId', sql.Int, categoryId)
                .input('memberId', sql.Int, membershipId)
                .input('userId', sql.UniqueIdentifier, userId)
                .input('desc', sql.NVarChar(200), description)
                .input('amount', sql.Decimal(18, 2), amount)
                .query(`
          INSERT INTO dbo.SharedExpenseTransactions 
          (SharedSpaceID, SharedExpenseCategoryID, EnteredByMembershipID, EnteredByUserID, Description, Amount, ExpenseDate, TransactionStatus, CreatedAt, UpdatedAt)
          VALUES (@spaceId, @catId, @memberId, @userId, @desc, @amount, SYSUTCDATETIME(), 'Active', SYSUTCDATETIME(), SYSUTCDATETIME())
        `);
        } else {
            // For monthly recurring, we could build a SharedRecurringExpenses table.
            // For now, we will just insert it as a normal expense for this month so the dashboard reflects it immediately.
            // (In a full production app, you'd have a separate SharedRecurringExpenses table and a cron job to generate them).
            await pool.request()
                .input('spaceId', sql.Int, spaceId)
                .input('catId', sql.Int, categoryId)
                .input('memberId', sql.Int, membershipId)
                .input('userId', sql.UniqueIdentifier, userId)
                .input('desc', sql.NVarChar(200), description + ' (Monthly)')
                .input('amount', sql.Decimal(18, 2), amount)
                .query(`
          INSERT INTO dbo.SharedExpenseTransactions 
          (SharedSpaceID, SharedExpenseCategoryID, EnteredByMembershipID, EnteredByUserID, Description, Amount, ExpenseDate, TransactionStatus, CreatedAt, UpdatedAt)
          VALUES (@spaceId, @catId, @memberId, @userId, @desc, @amount, SYSUTCDATETIME(), 'Active', SYSUTCDATETIME(), SYSUTCDATETIME())
        `);
        }

        res.json({ message: 'Shared expense recorded.' });
    } catch (err) {
        console.error('Shared expense error:', err);
        res.status(500).json({ error: 'Failed to record shared expense.' });
    }
});

// GET /api/shared-spaces/categories
router.get('/categories', async (req, res) => {
    try {
        // For simplicity, we just return system categories for now.
        // Later, you can add custom shared categories.
        const pool = await getPool();
        const result = await pool.request().query(`
            SELECT ExpenseCategoryID as SharedExpenseCategoryID, CategoryName 
            FROM dbo.ExpenseCategories WHERE UserID IS NULL
        `);
        res.json({ categories: result.recordset });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch categories.' });
    }
});

/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/sharedSpaces.js
   ADD THESE ROUTES AT THE BOTTOM
   ===================================================== */

// GET /api/shared-spaces/:id/budgets
router.get('/:id/budgets', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const month = req.query.month || new Date().toISOString().slice(0, 7);
        const monthStart = `${month}-01`;
        const pool = await getPool();

        // Verify membership
        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT 1 FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId AND MembershipStatus = 'Active'`);
        if (memberCheck.recordset.length === 0) return res.status(403).json({ error: 'Not authorized.' });

        const result = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('monthStart', sql.Date, monthStart)
            .query(`
        SELECT 
          b.SharedBudgetID, 
          b.BudgetName, 
          b.TotalBudgetAmount,
          bcl.SharedExpenseCategoryID,
          ISNULL(SUM(et.Amount), 0) AS SpentAmount
        FROM dbo.SharedBudgets b
        JOIN dbo.SharedBudgetCategoryLimits bcl ON bcl.SharedBudgetID = b.SharedBudgetID
        LEFT JOIN dbo.SharedExpenseTransactions et 
          ON et.SharedExpenseCategoryID = bcl.SharedExpenseCategoryID 
          AND et.SharedSpaceID = @spaceId
          AND et.ExpenseDate >= @monthStart
          AND et.ExpenseDate < DATEADD(MONTH, 1, @monthStart)
        WHERE b.SharedSpaceID = @spaceId
        GROUP BY b.SharedBudgetID, b.BudgetName, b.TotalBudgetAmount, bcl.SharedExpenseCategoryID
      `);

        res.json({ budgets: result.recordset });
    } catch (err) {
        console.error('Fetch shared budgets error:', err);
        res.status(500).json({ error: 'Failed to fetch shared budgets.' });
    }
});

// POST /api/shared-spaces/:id/budgets
router.post('/:id/budgets', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const { expenseCategoryId, amount } = req.body;
        const pool = await getPool();

        // Verify membership
        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT 1 FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId AND MembershipStatus = 'Active'`);
        if (memberCheck.recordset.length === 0) return res.status(403).json({ error: 'Not authorized.' });

        // 1. Create the parent SharedBudget
        const catInfo = await pool.request()
            .input('catId', sql.Int, expenseCategoryId)
            .query('SELECT CategoryName FROM dbo.ExpenseCategories WHERE ExpenseCategoryID = @catId');
        const budgetName = `${catInfo.recordset[0].CategoryName} (Shared)`;

        const startDate = new Date().toISOString().split('T')[0];
        const endDate = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0];

        const budgetResult = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('name', sql.NVarChar(100), budgetName)
            .input('start', sql.Date, startDate)
            .input('end', sql.Date, endDate)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
        INSERT INTO dbo.SharedBudgets (SharedSpaceID, BudgetName, StartDate, EndDate, TotalBudgetAmount, Status, CreatedAt)
        OUTPUT INSERTED.SharedBudgetID
        VALUES (@spaceId, @name, @start, @end, @amount, 'Active', SYSUTCDATETIME())
      `);

        const newBudgetId = budgetResult.recordset[0].SharedBudgetID;

        // 2. Link the category limit
        await pool.request()
            .input('budgetId', sql.Int, newBudgetId)
            .input('catId', sql.Int, expenseCategoryId)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
        INSERT INTO dbo.SharedBudgetCategoryLimits (SharedBudgetID, SharedExpenseCategoryID, AllocatedAmount)
        VALUES (@budgetId, @catId, @amount)
      `);

        res.status(201).json({ message: 'Shared budget created.' });
    } catch (err) {
        console.error('Create shared budget error:', err);
        res.status(500).json({ error: 'Failed to create shared budget.' });
    }
});

// DELETE /api/shared-spaces/:id/budgets/:budgetId
router.delete('/:id/budgets/:budgetId', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.params.id;
        const budgetId = req.params.budgetId;
        const pool = await getPool();

        const memberCheck = await pool.request()
            .input('spaceId', sql.Int, spaceId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT 1 FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId AND MembershipStatus = 'Active'`);
        if (memberCheck.recordset.length === 0) return res.status(403).json({ error: 'Not authorized.' });

        await pool.request().input('budgetId', sql.Int, budgetId).query('DELETE FROM dbo.SharedBudgetCategoryLimits WHERE SharedBudgetID = @budgetId');
        await pool.request().input('budgetId', sql.Int, budgetId).query('DELETE FROM dbo.SharedBudgets WHERE SharedBudgetID = @budgetId');

        res.json({ message: 'Shared budget deleted.' });
    } catch (err) {
        console.error('Delete shared budget error:', err);
        res.status(500).json({ error: 'Failed to delete shared budget.' });
    }
});

module.exports = router;