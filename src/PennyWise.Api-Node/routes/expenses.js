const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth);

// POST /api/expenses
router.post('/', async (req, res) => {
  try {
    const { description, amount, expenseCategoryId, expenseDate } = req.body || {};
    const userId = req.user.userId;

    if (!description || !amount || !expenseCategoryId || !expenseDate) {
      return res.status(400).json({
        error: 'description, amount, expenseCategoryId, and expenseDate are required.',
      });
    }

    if (amount <= 0) {
      return res.status(400).json({ error: 'amount must be greater than zero.' });
    }

    const pool = await getPool();

    // Verify the category exists and is either system (UserID NULL) or owned by this user
    const catCheck = await pool
      .request()
      .input('catId', sql.Int, expenseCategoryId)
      .input('userId', sql.UniqueIdentifier, userId)
      .query(`
        SELECT ExpenseCategoryID
        FROM dbo.ExpenseCategories
        WHERE ExpenseCategoryID = @catId
          AND (UserID IS NULL OR UserID = @userId)
      `);

    if (catCheck.recordset.length === 0) {
      return res.status(400).json({ error: 'Invalid expense category.' });
    }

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

    res.status(201).json({
      message: 'Expense recorded.',
      expenseTransactionId: result.recordset[0].ExpenseTransactionID,
    });
  } catch (err) {
    console.error('Create expense error:', err);
    res.status(500).json({ error: 'Failed to record expense.' });
  }
});

// GET /api/expenses
router.get('/', async (req, res) => {
  try {
    const userId = req.user.userId;
    const pool = await getPool();
    const result = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .query(`
        SELECT
          et.ExpenseTransactionID,
          et.Description,
          et.Amount,
          et.ExpenseDate,
          ec.CategoryName,
          et.CreatedAt
        FROM dbo.ExpenseTransactions et
        JOIN dbo.ExpenseCategories ec ON ec.ExpenseCategoryID = et.ExpenseCategoryID
        WHERE et.UserID = @userId
        ORDER BY et.ExpenseDate DESC, et.CreatedAt DESC
      `);

    res.json({ expenses: result.recordset });
  } catch (err) {
    console.error('List expenses error:', err);
    res.status(500).json({ error: 'Failed to list expenses.' });
  }
});

// GET /api/expenses/summary?month=YYYY-MM
router.get('/summary', async (req, res) => {
  try {
    const userId = req.user.userId;
    const month = req.query.month;

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ error: 'Query param "month" must be in YYYY-MM format.' });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input('monthStart', sql.Date, `${month}-01`)
      .query(`
        SELECT
          ec.CategoryName,
          COUNT(*) AS TransactionCount,
          SUM(et.Amount) AS TotalAmount
        FROM dbo.ExpenseTransactions et
        JOIN dbo.ExpenseCategories ec ON ec.ExpenseCategoryID = et.ExpenseCategoryID
        WHERE et.UserID = @userId
          AND et.ExpenseDate >= @monthStart
          AND et.ExpenseDate < DATEADD(MONTH, 1, @monthStart)
        GROUP BY ec.CategoryName
        ORDER BY TotalAmount DESC
      `);

    const grandTotal = result.recordset.reduce((sum, row) => sum + Number(row.TotalAmount), 0);

    res.json({
      month,
      byCategory: result.recordset,
      grandTotal,
    });
  } catch (err) {
    console.error('Expense summary error:', err);
    res.status(500).json({ error: 'Failed to compute summary.' });
  }
});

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
      .query(`
        DELETE FROM dbo.ExpenseTransactions
        WHERE ExpenseTransactionID = @id AND UserID = @userId
      `);

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: 'Expense not found or not authorized.' });
    }

    res.json({ message: 'Expense deleted.' });
  } catch (err) {
    console.error('Delete expense error:', err);
    res.status(500).json({ error: 'Failed to delete expense.' });
  }
});

// POST /api/expenses/recurring
router.post('/recurring', async (req, res) => {
  try {
    const userId = req.user.userId;
    const { expenseName, amount, expenseCategoryId, frequency } = req.body;

    if (!expenseName || !amount || !expenseCategoryId || !frequency) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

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
module.exports = router;