/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/expenses.js
   PURPOSE: Personal Expenses & Categories.
   ===================================================== */

const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth);

// --- MUST BE AT THE TOP ---
// GET /api/expenses/categories
router.get('/categories', async (req, res) => {
    try {
        const pool = await getPool();
        const result = await pool.request().query(`
      SELECT ExpenseCategoryID, CategoryName 
      FROM dbo.ExpenseCategories 
      WHERE UserID IS NULL 
      ORDER BY CategoryName
    `);
        res.json({ categories: result.recordset });
    } catch (err) {
        console.error('Fetch categories error:', err);
        res.status(500).json({ error: 'Failed to load categories.' });
    }
});

// POST /api/expenses
router.post('/', async (req, res) => {
    try {
        const { description, amount, expenseCategoryId, expenseDate } = req.body || {};
        const userId = req.user.userId;

        if (!description || !amount || !expenseCategoryId || !expenseDate) {
            return res.status(400).json({ error: 'Missing fields.' });
        }

        const pool = await getPool();
        const result = await pool
            .request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('catId', sql.Int, expenseCategoryId)
            .input('description', sql.NVarChar(200), description.trim())
            .input('amount', sql.Decimal(18, 2), amount)
            .input('expenseDate', sql.Date, expenseDate)
            .query(`
        INSERT INTO dbo.ExpenseTransactions
          (UserID, ExpenseCategoryID, Description, Amount, ExpenseDate, CreatedAt, UpdatedAt)
        OUTPUT INSERTED.ExpenseTransactionID
        VALUES
          (@userId, @catId, @description, @amount, @expenseDate, SYSUTCDATETIME(), SYSUTCDATETIME())
      `);

        res.status(201).json({ message: 'Expense recorded.', expenseTransactionId: result.recordset[0].ExpenseTransactionID });
    } catch (err) {
        console.error('Create expense error:', err);
        res.status(500).json({ error: 'Failed to record expense.' });
    }
});

// POST /api/expenses/recurring
router.post('/recurring', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { expenseName, amount, expenseCategoryId, frequency } = req.body;
        const pool = await getPool();
        const today = new Date().toISOString().split('T')[0];

        await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('catId', sql.Int, expenseCategoryId)
            .input('name', sql.NVarChar(120), expenseName.trim())
            .input('amount', sql.Decimal(18, 2), amount)
            .input('freq', sql.NVarChar(20), frequency)
            .input('startDate', sql.Date, today)
            .input('nextDueDate', sql.Date, today)
            .query(`
        INSERT INTO dbo.RecurringExpenses 
          (UserID, ExpenseCategoryID, ExpenseName, ExpectedAmount, Frequency, StartDate, NextDueDate, IsActive, CreatedAt, UpdatedAt)
        VALUES 
          (@userId, @catId, @name, @amount, @freq, @startDate, @nextDueDate, 1, SYSUTCDATETIME(), SYSUTCDATETIME())
      `);

        res.status(201).json({ message: 'Recurring expense created.' });
    } catch (err) {
        console.error('Create recurring error:', err);
        res.status(500).json({ error: 'Failed to create recurring expense.' });
    }
});

// DELETE /api/expenses/:id
router.delete('/:id', async (req, res) => {
    try {
        const userId = req.user.userId;
        const expenseId = req.params.id;
        const pool = await getPool();

        const result = await pool
            .request()
            .input('id', sql.BigInt, expenseId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`DELETE FROM dbo.ExpenseTransactions WHERE ExpenseTransactionID = @id AND UserID = @userId`);

        if (result.rowsAffected[0] === 0) return res.status(404).json({ error: 'Not found.' });
        res.json({ message: 'Expense deleted.' });
    } catch (err) {
        console.error('Delete expense error:', err);
        res.status(500).json({ error: 'Failed to delete expense.' });
    }
});

module.exports = router;