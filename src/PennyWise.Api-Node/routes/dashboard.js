/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/dashboard.js
   PURPOSE: Dashboard API (Personal & Shared) with Insights and History.
   ===================================================== */

const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth);

// GET /api/dashboard/summary?month=YYYY-MM&spaceId=...
router.get('/summary', async (req, res) => {
  try {
    const userId = req.user.userId;
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const spaceId = req.query.spaceId;

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ error: 'Query param "month" must be in YYYY-MM format.' });
    }

    const monthStart = `${month}-01`;
    const pool = await getPool();

    // --- AUTOMATE RECURRING INCOME ---
    // 1. Find all active income sources where NextDueDate is today or in the past
    const dueIncomes = await pool.request()
      .input('userId', sql.UniqueIdentifier, userId)
      .query(`
        SELECT IncomeSourceID, ExpectedAmount, Frequency, NextDueDate 
        FROM dbo.IncomeSources 
        WHERE UserID = @userId AND IsActive = 1 AND NextDueDate <= CAST(GETDATE() AS DATE)
      `);

    // 2. For each due income, record the cash and advance the date
    for (const inc of dueIncomes.recordset) {
      // Record the actual cash
      await pool.request()
        .input('sourceId', sql.Int, inc.IncomeSourceID)
        .input('amount', sql.Decimal(18, 2), inc.ExpectedAmount)
        .input('date', sql.Date, new Date().toISOString().split('T')[0])
        .query(`
            INSERT INTO dbo.IncomeRecords (IncomeSourceID, PeriodStartDate, PeriodEndDate, ExpectedAmount, ActualAmount, Status, ReceivedDate)
            VALUES (@sourceId, CAST(GETDATE() AS DATE), CAST(GETDATE() AS DATE), @amount, @amount, 'Received', @date)
          `);

      // Calculate the new NextDueDate
      let nextDate = new Date(inc.NextDueDate);
      if (inc.Frequency === 'Monthly') nextDate.setMonth(nextDate.getMonth() + 1);
      else if (inc.Frequency === 'Weekly') nextDate.setDate(nextDate.getDate() + 7);
      else if (inc.Frequency === 'Biweekly') nextDate.setDate(nextDate.getDate() + 14);
      else nextDate.setFullYear(nextDate.getFullYear() + 1); // Fallback

      // Update the source with the new date
      await pool.request()
        .input('sourceId', sql.Int, inc.IncomeSourceID)
        .input('nextDate', sql.Date, nextDate.toISOString().split('T')[0])
        .query(`UPDATE dbo.IncomeSources SET NextDueDate = @nextDate WHERE IncomeSourceID = @sourceId`);
    }

    // =====================================================
    // SHARED SPACE LOGIC
    // =====================================================
    if (spaceId && spaceId !== 'personal') {
      const memberCheck = await pool.request()
        .input('spaceId', sql.Int, spaceId)
        .input('userId', sql.UniqueIdentifier, userId)
        .query(`SELECT 1 FROM dbo.SharedSpaceMembers WHERE SharedSpaceID = @spaceId AND UserID = @userId AND MembershipStatus = 'Active'`);

      if (memberCheck.recordset.length === 0) {
        return res.status(403).json({ error: 'You do not have access to this space.' });
      }

      const contribResult = await pool.request()
        .input('spaceId', sql.Int, spaceId)
        .input('monthStart', sql.Date, monthStart)
        .query(`
           SELECT ISNULL(SUM(Amount), 0) AS TotalContributions 
           FROM dbo.SharedContributions 
           WHERE SharedSpaceID = @spaceId 
             AND ContributionDate >= @monthStart 
             AND ContributionDate < DATEADD(MONTH, 1, @monthStart)
         `);

      const sharedExpenseResult = await pool.request()
        .input('spaceId', sql.Int, spaceId)
        .input('monthStart', sql.Date, monthStart)
        .query(`
           SELECT 
             ISNULL(SUM(Amount), 0) AS TotalExpenses,
             COUNT(*) AS TransactionCount
           FROM dbo.SharedExpenseTransactions 
           WHERE SharedSpaceID = @spaceId 
             AND ExpenseDate >= @monthStart 
             AND ExpenseDate < DATEADD(MONTH, 1, @monthStart)
         `);

      const recentResult = await pool.request()
        .input('spaceId', sql.Int, spaceId)
        .query(`
           SELECT TOP 5
             t.SharedExpenseTransactionID AS ExpenseTransactionID,
             t.Description,
             t.Amount,
             t.ExpenseDate,
             c.CategoryName,
             u.FullNames AS EnteredBy
           FROM dbo.SharedExpenseTransactions t
           JOIN dbo.SharedExpenseCategories c ON c.SharedExpenseCategoryID = t.SharedExpenseCategoryID
           JOIN dbo.Users u ON u.UserID = t.EnteredByUserID
           WHERE t.SharedSpaceID = @spaceId
           ORDER BY t.ExpenseDate DESC, t.CreatedAt DESC
         `);

      const totalContributions = Number(contribResult.recordset[0].TotalContributions);
      const totalExpenses = Number(sharedExpenseResult.recordset[0].TotalExpenses);

      const insights = [];
      const availablePot = totalContributions - totalExpenses;

      insights.push(`The household pot currently has R ${availablePot.toFixed(2)} available.`);
      if (totalExpenses > 0) {
        insights.push(`The household has spent R ${totalExpenses.toFixed(2)} this month.`);
      } else {
        insights.push(`No shared expenses recorded yet this month.`);
      }
      if (availablePot < 0) {
        insights.push(`Warning: The household pot is overdrawn. You need more contributions to cover expenses.`);
      }

      return res.json({
        month,
        actualIncome: totalContributions,
        monthlyExpenses: totalExpenses,
        transactionCount: sharedExpenseResult.recordset[0].TransactionCount,
        estimatedAvailableFunds: availablePot,
        disclaimer: 'Estimated based on shared contributions and shared expenses.',
        recentTransactions: recentResult.recordset,
        insights: insights,
        history: [] // Shared history can be added later
      });
    }

    // =====================================================
    // PERSONAL LOGIC
    // =====================================================

    const incomeResult = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input('monthStart', sql.Date, monthStart)
      .query(`
        SELECT ISNULL(SUM(ir.ActualAmount), 0) AS MonthlyActualIncome
        FROM dbo.IncomeRecords ir
        JOIN dbo.IncomeSources ins ON ins.IncomeSourceID = ir.IncomeSourceID
        WHERE ins.UserID = @userId
          AND ir.ReceivedDate >= @monthStart
          AND ir.ReceivedDate < DATEADD(MONTH, 1, @monthStart)
      `);

    const expenseResult = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input('monthStart', sql.Date, monthStart)
      .query(`
        SELECT 
          ISNULL(SUM(one_time.Amount), 0) AS MonthlyExpenses,
          ISNULL((SELECT COUNT(*) FROM dbo.ExpenseTransactions WHERE UserID = @userId AND ExpenseDate >= @monthStart AND ExpenseDate < DATEADD(MONTH, 1, @monthStart)), 0) AS TransactionCount
        FROM dbo.ExpenseTransactions one_time
        WHERE one_time.UserID = @userId
          AND one_time.ExpenseDate >= @monthStart
          AND one_time.ExpenseDate < DATEADD(MONTH, 1, @monthStart)
      `);

    const recentResult = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .query(`
        SELECT TOP 5
          et.ExpenseTransactionID,
          et.Description,
          et.Amount,
          et.ExpenseDate,
          ec.CategoryName
        FROM dbo.ExpenseTransactions et
        JOIN dbo.ExpenseCategories ec ON ec.ExpenseCategoryID = et.ExpenseCategoryID
        WHERE et.UserID = @userId
        ORDER BY et.ExpenseDate DESC, et.CreatedAt DESC
      `);

    // 4. 6-Month History (Fixed to show consecutive months)
    const historyResult = await pool.request()
      .input('userId', sql.UniqueIdentifier, userId)
      .query(`
        WITH Last6Months AS (
            SELECT FORMAT(DATEADD(MONTH, -5, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)), 'MMM yyyy') AS MonthName, 
                   YEAR(DATEADD(MONTH, -5, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))) AS Yr, 
                   MONTH(DATEADD(MONTH, -5, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))) AS Mn, 0 AS SortOrder
            UNION ALL SELECT FORMAT(DATEADD(MONTH, -4, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)), 'MMM yyyy'), YEAR(DATEADD(MONTH, -4, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))), MONTH(DATEADD(MONTH, -4, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))), 1
            UNION ALL SELECT FORMAT(DATEADD(MONTH, -3, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)), 'MMM yyyy'), YEAR(DATEADD(MONTH, -3, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))), MONTH(DATEADD(MONTH, -3, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))), 2
            UNION ALL SELECT FORMAT(DATEADD(MONTH, -2, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)), 'MMM yyyy'), YEAR(DATEADD(MONTH, -2, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))), MONTH(DATEADD(MONTH, -2, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))), 3
            UNION ALL SELECT FORMAT(DATEADD(MONTH, -1, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)), 'MMM yyyy'), YEAR(DATEADD(MONTH, -1, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))), MONTH(DATEADD(MONTH, -1, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))), 4
            UNION ALL SELECT FORMAT(DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1), 'MMM yyyy'), YEAR(GETDATE()), MONTH(GETDATE()), 5
        )
        SELECT 
            m.MonthName,
            ISNULL(SUM(e.Amount), 0) AS TotalExpense
        FROM Last6Months m
        LEFT JOIN dbo.ExpenseTransactions e 
            ON MONTH(e.ExpenseDate) = m.Mn 
            AND YEAR(e.ExpenseDate) = m.Yr 
            AND e.UserID = @userId
        GROUP BY m.MonthName, m.Yr, m.Mn, m.SortOrder
        ORDER BY m.SortOrder ASC
      `);
    const monthlyIncome = Number(incomeResult.recordset[0].MonthlyActualIncome);
    const monthlyExpenses = Number(expenseResult.recordset[0].MonthlyExpenses);

    const insights = [];

    if (monthlyExpenses > 0) {
      insights.push(`Your total expenses this month are R ${monthlyExpenses.toFixed(2)}.`);
    } else {
      insights.push("You haven't recorded any expenses this month yet. Great start!");
    }

    if (monthlyIncome > 0) {
      insights.push(`You've received R ${monthlyIncome.toFixed(2)} in actual income.`);
    }

    if (monthlyIncome > 0 && monthlyExpenses > 0) {
      const savingsRate = ((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100;
      if (savingsRate > 20) {
        insights.push(`Great job! You are saving ${savingsRate.toFixed(0)}% of your income this month.`);
      } else if (savingsRate < 0) {
        insights.push(`Warning: You are currently spending more than you earn this month.`);
      }
    }

    if (recentResult.recordset.length > 0) {
      const categoryTotals = {};
      recentResult.recordset.forEach(tx => {
        categoryTotals[tx.CategoryName] = (categoryTotals[tx.CategoryName] || 0) + Number(tx.Amount);
      });
      let biggestCat = '';
      let biggestAmt = 0;
      for (const [cat, amt] of Object.entries(categoryTotals)) {
        if (amt > biggestAmt) { biggestAmt = amt; biggestCat = cat; }
      }
      if (biggestCat) {
        insights.push(`Your biggest recent expense was in ${biggestCat} (R ${biggestAmt.toFixed(2)}).`);
      }
    }

    res.json({
      month,
      actualIncome: monthlyIncome,
      monthlyExpenses,
      transactionCount: expenseResult.recordset[0].TransactionCount,
      estimatedAvailableFunds: monthlyIncome - monthlyExpenses,
      disclaimer: 'Estimated based on recorded transactions. This is not your bank balance.',
      recentTransactions: recentResult.recordset,
      insights: insights,
      history: historyResult.recordset
    });

  } catch (err) {
    console.error('Dashboard summary error:', err);
    res.status(500).json({ error: 'Failed to load dashboard.' });
  }
});

module.exports = router;