const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth);

// POST /api/budgets
router.post('/', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { expenseCategoryId, amount } = req.body;

        if (!expenseCategoryId || !amount) {
            return res.status(400).json({ error: 'Category and amount are required.' });
        }

        const pool = await getPool();
        const catInfo = await pool.request()
            .input('catId', sql.Int, expenseCategoryId)
            .query('SELECT CategoryName FROM dbo.ExpenseCategories WHERE ExpenseCategoryID = @catId');

        const budgetName = `${catInfo.recordset[0].CategoryName} Budget`;
        const startDate = new Date().toISOString().split('T')[0];
        const endDate = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0];

        const budgetResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('name', sql.NVarChar(100), budgetName)
            .input('start', sql.Date, startDate)
            .input('end', sql.Date, endDate)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
        INSERT INTO dbo.Budgets (UserID, BudgetName, StartDate, EndDate, TotalBudgetAmount, Status, CreatedAt, UpdatedAt)
        OUTPUT INSERTED.BudgetID
        VALUES (@userId, @name, @start, @end, @amount, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME())
      `);

        const newBudgetId = budgetResult.recordset[0].BudgetID;

        await pool.request()
            .input('budgetId', sql.Int, newBudgetId)
            .input('catId', sql.Int, expenseCategoryId)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
        INSERT INTO dbo.BudgetCategoryLimits (BudgetID, ExpenseCategoryID, AllocatedAmount, CreatedAt)
        VALUES (@budgetId, @catId, @amount, SYSUTCDATETIME())
      `);

        res.status(201).json({ message: 'Budget created', budgetId: newBudgetId });
    } catch (err) {
        console.error('Create budget error:', err);
        res.status(500).json({ error: 'Failed to create budget.' });
    }
});

// GET /api/budgets
router.get('/', async (req, res) => {
    try {
        const userId = req.user.userId;
        const month = req.query.month || new Date().toISOString().slice(0, 7);
        const monthStart = `${month}-01`;
        const pool = await getPool();

        const result = await pool
            .request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('monthStart', sql.Date, monthStart)
            .query(`
        SELECT 
          b.BudgetID, 
          b.BudgetName, 
          b.TotalBudgetAmount,
          bcl.ExpenseCategoryID,
          ISNULL(SUM(et.Amount), 0) AS SpentAmount
        FROM dbo.Budgets b
        JOIN dbo.BudgetCategoryLimits bcl ON bcl.BudgetID = b.BudgetID
        LEFT JOIN dbo.ExpenseTransactions et 
          ON et.ExpenseCategoryID = bcl.ExpenseCategoryID 
          AND et.UserID = @userId
          AND et.ExpenseDate >= @monthStart
          AND et.ExpenseDate < DATEADD(MONTH, 1, @monthStart)
        WHERE b.UserID = @userId
        GROUP BY b.BudgetID, b.BudgetName, b.TotalBudgetAmount, bcl.ExpenseCategoryID
      `);

        res.json({ budgets: result.recordset });
    } catch (err) {
        console.error('Fetch budgets error:', err);
        res.status(500).json({ error: 'Failed to fetch budgets.' });
    }
});

// PUT /api/budgets/:id
router.put('/:id', async (req, res) => {
    try {
        const userId = req.user.userId;
        const budgetId = req.params.id;
        const { amount } = req.body;

        if (!amount) return res.status(400).json({ error: 'Amount is required.' });

        const pool = await getPool();
        await pool.request()
            .input('budgetId', sql.Int, budgetId)
            .input('userId', sql.UniqueIdentifier, userId)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
        UPDATE dbo.Budgets SET TotalBudgetAmount = @amount, UpdatedAt = SYSUTCDATETIME()
        WHERE BudgetID = @budgetId AND UserID = @userId
      `);

        await pool.request()
            .input('budgetId', sql.Int, budgetId)
            .input('amount', sql.Decimal(18, 2), amount)
            .query('UPDATE dbo.BudgetCategoryLimits SET AllocatedAmount = @amount WHERE BudgetID = @budgetId');

        res.json({ message: 'Budget updated.' });
    } catch (err) {
        console.error('Update budget error:', err);
        res.status(500).json({ error: 'Failed to update budget.' });
    }
});
// DELETE /api/budgets/:id
router.delete('/:id', async (req, res) => {
    try {
        const userId = req.user.userId;
        const budgetId = req.params.id;
        const pool = await getPool();

        // 1. Delete the child records FIRST
        const deleteChild = await pool.request()
            .input('budgetId', sql.Int, budgetId)
            .query('DELETE FROM dbo.BudgetCategoryLimits WHERE BudgetID = @budgetId');

        console.log(`Deleted ${deleteChild.rowsAffected[0]} child records`);

        // 2. Then delete the parent record
        const deleteParent = await pool.request()
            .input('budgetId', sql.Int, budgetId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query('DELETE FROM dbo.Budgets WHERE BudgetID = @budgetId AND UserID = @userId');

        console.log(`Deleted ${deleteParent.rowsAffected[0]} parent records`);

        res.json({ message: 'Budget deleted.' });
    } catch (err) {
        console.error('Delete budget error:', err);
        res.status(500).json({ error: 'Failed to delete budget.' });
    }
});

module.exports = router;