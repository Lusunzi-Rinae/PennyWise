const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth); // Every route in this file requires auth

// POST /api/income-sources
router.post('/', async (req, res) => {
  try {
    const { sourceName, incomeType, expectedAmount, frequency } = req.body || {};
    const userId = req.user.userId;

    if (!sourceName || !incomeType || !frequency) {
      return res.status(400).json({ error: 'sourceName, incomeType, and frequency are required.' });
    }

    const validTypes = ['Regular', 'Irregular'];
    if (!validTypes.includes(incomeType)) {
      return res.status(400).json({ error: `incomeType must be one of: ${validTypes.join(', ')}` });
    }

    const validFreqs = ['Weekly', 'Biweekly', 'Monthly', 'Irregular'];
    if (!validFreqs.includes(frequency)) {
      return res.status(400).json({ error: `frequency must be one of: ${validFreqs.join(', ')}` });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input('sourceName', sql.NVarChar(100), sourceName.trim())
      .input('incomeType', sql.NVarChar(20), incomeType)
      .input('expectedAmount', sql.Decimal(18, 2), expectedAmount ?? null)
      .input('frequency', sql.NVarChar(20), frequency)
      .query(`
        INSERT INTO dbo.IncomeSources
          (UserID, SourceName, IncomeType, ExpectedAmount, Frequency, IsActive, CreatedAt, UpdatedAt)
        OUTPUT INSERTED.IncomeSourceID
        VALUES
          (@userId, @sourceName, @incomeType, @expectedAmount, @frequency, 1, SYSUTCDATETIME(), SYSUTCDATETIME())
      `);

    res.status(201).json({
      message: 'Income source created.',
      incomeSourceId: result.recordset[0].IncomeSourceID,
    });
  } catch (err) {
    console.error('Create income source error:', err);
    res.status(500).json({ error: 'Failed to create income source.' });
  }
});

// GET /api/income-sources
router.get('/', async (req, res) => {
  try {
    const userId = req.user.userId;
    const pool = await getPool();
    const result = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .query(`
        SELECT IncomeSourceID, SourceName, IncomeType, ExpectedAmount, Frequency, IsActive, CreatedAt
        FROM dbo.IncomeSources
        WHERE UserID = @userId
        ORDER BY CreatedAt DESC
      `);

    res.json({ incomeSources: result.recordset });
  } catch (err) {
    console.error('List income sources error:', err);
    res.status(500).json({ error: 'Failed to list income sources.' });
  }
});

// GET /api/income-sources
router.get('/', async (req, res) => {
  try {
    const userId = req.user.userId;
    const pool = await getPool();
    const result = await pool.request()
      .input('userId', sql.UniqueIdentifier, userId)
      .query(`
        SELECT IncomeSourceID, SourceName, IncomeType, ExpectedAmount, Frequency
        FROM dbo.IncomeSources
        WHERE UserID = @userId AND IsActive = 1
        ORDER BY CreatedAt DESC
      `);
    res.json({ incomeSources: result.recordset });
  } catch (err) {
    console.error('Fetch income error:', err);
    res.status(500).json({ error: 'Failed to fetch income sources.' });
  }
});

// DELETE /api/income-sources/:id
router.delete('/:id', async (req, res) => {
  try {
    const userId = req.user.userId;
    const sourceId = req.params.id;
    const pool = await getPool();

    const result = await pool.request()
      .input('id', sql.Int, sourceId)
      .input('userId', sql.UniqueIdentifier, userId)
      .query(`
        DELETE FROM dbo.IncomeSources 
        WHERE IncomeSourceID = @id AND UserID = @userId
      `);

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: 'Income source not found.' });
    }
    res.json({ message: 'Income source deleted.' });
  } catch (err) {
    console.error('Delete income error:', err);
    res.status(500).json({ error: 'Failed to delete income source.' });
  }
});

// POST /api/income-sources/:id/receive
router.post('/:id/receive', async (req, res) => {
  try {
    const userId = req.user.userId;
    const sourceId = req.params.id;
    const { amount } = req.body; // Allow them to enter the exact amount they got

    const pool = await getPool();

    // Verify the source belongs to the user
    const sourceCheck = await pool.request()
      .input('id', sql.Int, sourceId)
      .input('userId', sql.UniqueIdentifier, userId)
      .query('SELECT ExpectedAmount FROM dbo.IncomeSources WHERE IncomeSourceID = @id AND UserID = @userId');

    if (sourceCheck.recordset.length === 0) {
      return res.status(404).json({ error: 'Income source not found.' });
    }

    const today = new Date();
    const periodStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const periodEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().split('T')[0];

    // Insert into IncomeRecords
    await pool.request()
      .input('sourceId', sql.Int, sourceId)
      .input('periodStart', sql.Date, periodStart)
      .input('periodEnd', sql.Date, periodEnd)
      .input('expected', sql.Decimal(18, 2), sourceCheck.recordset[0].ExpectedAmount)
      .input('actual', sql.Decimal(18, 2), amount)
      .input('receivedDate', sql.Date, today.toISOString().split('T')[0])
      .query(`
        INSERT INTO dbo.IncomeRecords (IncomeSourceID, PeriodStartDate, PeriodEndDate, ExpectedAmount, ActualAmount, Status, ReceivedDate, CreatedAt)
        VALUES (@sourceId, @periodStart, @periodEnd, @expected, @actual, 'Received', @receivedDate, SYSUTCDATETIME())
      `);

    res.json({ message: 'Cash recorded successfully.' });
  } catch (err) {
    console.error('Record cash error:', err);
    res.status(500).json({ error: 'Failed to record cash.' });
  }
});

// POST /api/income-sources/one-time
router.post('/one-time', async (req, res) => {
  try {
    const userId = req.user.userId;
    const { sourceName, amount } = req.body;

    if (!sourceName || !amount) {
      return res.status(400).json({ error: 'Name and amount are required.' });
    }

    const pool = await getPool();
    const today = new Date();
    const periodStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const periodEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().split('T')[0];

    // 1. Create a hidden source for this one-time cash
    const sourceResult = await pool.request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input('name', sql.NVarChar(100), sourceName.trim())
      .query(`
        INSERT INTO dbo.IncomeSources (UserID, SourceName, IncomeType, Frequency, IsActive, CreatedAt, UpdatedAt)
        OUTPUT INSERTED.IncomeSourceID
        VALUES (@userId, @name, 'Irregular', 'Irregular', 0, SYSUTCDATETIME(), SYSUTCDATETIME())
      `);

    const newSourceId = sourceResult.recordset[0].IncomeSourceID;

    // 2. Instantly record the cash
    await pool.request()
      .input('sourceId', sql.Int, newSourceId)
      .input('periodStart', sql.Date, periodStart)
      .input('periodEnd', sql.Date, periodEnd)
      .input('expected', sql.Decimal(18, 2), amount)
      .input('actual', sql.Decimal(18, 2), amount)
      .input('receivedDate', sql.Date, today.toISOString().split('T')[0])
      .query(`
        INSERT INTO dbo.IncomeRecords (IncomeSourceID, PeriodStartDate, PeriodEndDate, ExpectedAmount, ActualAmount, Status, ReceivedDate, CreatedAt)
        VALUES (@sourceId, @periodStart, @periodEnd, @expected, @actual, 'Received', @receivedDate, SYSUTCDATETIME())
      `);

    res.status(201).json({ message: 'One-time cash recorded.' });
  } catch (err) {
    console.error('One-time cash error:', err);
    res.status(500).json({ error: 'Failed to record one-time cash.' });
  }
});
module.exports = router;