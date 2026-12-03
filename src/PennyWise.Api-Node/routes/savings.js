/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/savings.js
   PURPOSE: Handles both Personal and Shared Savings Goals.
   ===================================================== */

const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth);

// GET /api/savings?spaceId=...
router.get('/', async (req, res) => {
    try {
        const userId = req.user.userId;
        const spaceId = req.query.spaceId;
        const pool = await getPool();

        let query = '';
        let request = pool.request().input('userId', sql.UniqueIdentifier, userId);

        if (spaceId && spaceId !== 'personal') {
            request.input('spaceId', sql.Int, spaceId);
            query = `
        SELECT sg.SavingsGoalID, sg.GoalName, sg.TargetAmount, sg.Status, ISNULL(SUM(sc.Amount), 0) AS TotalSaved
        FROM dbo.SavingsGoals sg
        LEFT JOIN dbo.SavingsContributions sc ON sc.SavingsGoalID = sg.SavingsGoalID
        WHERE sg.SharedSpaceID = @spaceId AND sg.Status = 'Active'
        GROUP BY sg.SavingsGoalID, sg.GoalName, sg.TargetAmount, sg.Status
      `;
        } else {
            query = `
        SELECT sg.SavingsGoalID, sg.GoalName, sg.TargetAmount, sg.Status, ISNULL(SUM(sc.Amount), 0) AS TotalSaved
        FROM dbo.SavingsGoals sg
        LEFT JOIN dbo.SavingsContributions sc ON sc.SavingsGoalID = sg.SavingsGoalID
        WHERE sg.UserID = @userId AND sg.SharedSpaceID IS NULL AND sg.Status = 'Active'
        GROUP BY sg.SavingsGoalID, sg.GoalName, sg.TargetAmount, sg.Status
      `;
        }

        const result = await request.query(query);
        res.json({ goals: result.recordset });
    } catch (err) {
        console.error('Fetch savings error:', err);
        res.status(500).json({ error: 'Failed to fetch savings goals.' });
    }
});

// POST /api/savings
router.post('/', async (req, res) => {
    try {
        const userId = req.user.userId;
        const { goalName, targetAmount, spaceId } = req.body;

        if (!goalName || !targetAmount) {
            return res.status(400).json({ error: 'Goal name and target amount are required.' });
        }

        const pool = await getPool();
        const result = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('spaceId', sql.Int, spaceId && spaceId !== 'personal' ? spaceId : null)
            .input('name', sql.NVarChar(120), goalName.trim())
            .input('target', sql.Decimal(18, 2), targetAmount)
            .query(`
        INSERT INTO dbo.SavingsGoals (UserID, SharedSpaceID, GoalName, TargetAmount, Status)
        OUTPUT INSERTED.SavingsGoalID
        VALUES (@userId, @spaceId, @name, @target, 'Active')
      `);

        res.status(201).json({ message: 'Goal created', goalId: result.recordset[0].SavingsGoalID });
    } catch (err) {
        console.error('Create savings error:', err);
        res.status(500).json({ error: 'Failed to create savings goal.' });
    }
});

// POST /api/savings/:id/contribute
router.post('/:id/contribute', async (req, res) => {
    try {
        const userId = req.user.userId;
        const goalId = req.params.id;
        const { amount } = req.body;

        if (!amount || amount <= 0) return res.status(400).json({ error: 'Valid amount required.' });

        const pool = await getPool();

        await pool.request()
            .input('goalId', sql.Int, goalId)
            .input('amount', sql.Decimal(18, 2), amount)
            .query(`
        INSERT INTO dbo.SavingsContributions (SavingsGoalID, Amount, ContributionDate)
        VALUES (@goalId, @amount, SYSUTCDATETIME())
      `);

        res.json({ message: 'Funds added to goal.' });
    } catch (err) {
        console.error('Contribute savings error:', err);
        res.status(500).json({ error: 'Failed to add funds.' });
    }
});

// DELETE /api/savings/:id
router.delete('/:id', async (req, res) => {
    try {
        const userId = req.user.userId;
        const goalId = req.params.id;
        const pool = await getPool();

        await pool.request().input('goalId', sql.Int, goalId).query('DELETE FROM dbo.SavingsContributions WHERE SavingsGoalID = @goalId');

        const result = await pool.request()
            .input('goalId', sql.Int, goalId)
            .input('userId', sql.UniqueIdentifier, userId)
            .query('DELETE FROM dbo.SavingsGoals WHERE SavingsGoalID = @goalId AND UserID = @userId');

        if (result.rowsAffected[0] === 0) return res.status(404).json({ error: 'Goal not found.' });
        res.json({ message: 'Goal deleted.' });
    } catch (err) {
        console.error('Delete savings error:', err);
        res.status(500).json({ error: 'Failed to delete goal.' });
    }
});

module.exports = router;