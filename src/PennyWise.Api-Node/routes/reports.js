/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/reports.js
   PURPOSE: Multi-month report aggregation (Personal & Shared, read-only).
   ===================================================== */

const express = require('express');
const { sql, getPool } = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth);

function parseMonthKey(ym) {
    if (typeof ym !== 'string' || !/^\d{4}-\d{2}$/.test(ym)) return null;
    const [y, m] = ym.split('-').map(Number);
    if (m < 1 || m > 12) return null;
    return { year: y, month: m };
}

function monthKeyToDate(ym) {
    const { year, month } = parseMonthKey(ym);
    return new Date(Date.UTC(year, month - 1, 1));
}

function addMonths(ym, delta) {
    const { year, month } = parseMonthKey(ym);
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(ym) {
    const { year, month } = parseMonthKey(ym);
    return new Date(Date.UTC(year, month - 1, 1))
        .toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
}

router.get('/summary', async (req, res) => {
    try {
        const { from, to, spaceId } = req.query;

        if (!parseMonthKey(from) || !parseMonthKey(to)) {
            return res.status(400).json({ error: 'Query params "from" and "to" must be in YYYY-MM format.' });
        }
        if (from > to) {
            return res.status(400).json({ error: '"from" must be earlier than or equal to "to".' });
        }

        const months = [];
        let cursor = from;
        while (cursor <= to) {
            months.push(cursor);
            if (months.length > 24) {
                return res.status(400).json({ error: 'Range is too large (maximum 24 months).' });
            }
            cursor = addMonths(cursor, 1);
        }

        const userId = req.user.userId;
        const fromDate = monthKeyToDate(from);
        const toExclusiveDate = monthKeyToDate(addMonths(to, 1));
        const pool = await getPool();

        // =====================================================
        // SHARED SPACE REPORT LOGIC
        // =====================================================
        if (spaceId && spaceId !== 'personal') {
            const memberCheck = await pool.request()
                .input('spaceId', sql.Int, spaceId)
                .input('userId', sql.UniqueIdentifier, userId)
                .query(`
                    SELECT 1 FROM dbo.SharedSpaceMembers
                    WHERE SharedSpaceID = @spaceId AND UserID = @userId AND MembershipStatus = 'Active'
                `);

            if (memberCheck.recordset.length === 0) {
                return res.status(403).json({ error: 'You do not have access to this space.' });
            }

            const spaceResult = await pool.request()
                .input('spaceId', sql.Int, spaceId)
                .query(`SELECT SpaceName FROM dbo.SharedSpaces WHERE SharedSpaceID = @spaceId`);

            const spaceName = spaceResult.recordset[0]?.SpaceName || 'Shared Space';

            // Monthly contributions (inflow to shared pot)
            const contribResult = await pool.request()
                .input('spaceId', sql.Int, spaceId)
                .input('fromDate', sql.Date, fromDate)
                .input('toExclusive', sql.Date, toExclusiveDate)
                .query(`
                    SELECT
                        FORMAT(ContributionDate, 'yyyy-MM') AS MonthKey,
                        SUM(Amount) AS TotalContributions
                    FROM dbo.SharedContributions
                    WHERE SharedSpaceID = @spaceId
                      AND ContributionDate >= @fromDate
                      AND ContributionDate <  @toExclusive
                    GROUP BY FORMAT(ContributionDate, 'yyyy-MM')
                `);

            // Monthly shared expenses (outflow)
            const expenseResult = await pool.request()
                .input('spaceId', sql.Int, spaceId)
                .input('fromDate', sql.Date, fromDate)
                .input('toExclusive', sql.Date, toExclusiveDate)
                .query(`
                    SELECT
                        FORMAT(ExpenseDate, 'yyyy-MM') AS MonthKey,
                        SUM(Amount) AS Expenses
                    FROM dbo.SharedExpenseTransactions
                    WHERE SharedSpaceID = @spaceId
                      AND ExpenseDate >= @fromDate
                      AND ExpenseDate <  @toExclusive
                    GROUP BY FORMAT(ExpenseDate, 'yyyy-MM')
                `);

            // Shared transactions list
            const txResult = await pool.request()
                .input('spaceId', sql.Int, spaceId)
                .input('fromDate', sql.Date, fromDate)
                .input('toExclusive', sql.Date, toExclusiveDate)
                .query(`
                    SELECT TOP (500)
                        t.SharedExpenseTransactionID AS ExpenseTransactionID,
                        t.ExpenseDate,
                        t.Description,
                        c.CategoryName,
                        t.Amount,
                        u.FullNames AS EnteredBy
                    FROM dbo.SharedExpenseTransactions t
                    JOIN dbo.SharedExpenseCategories c
                        ON c.SharedSpaceID = t.SharedSpaceID
                       AND c.SharedExpenseCategoryID = t.SharedExpenseCategoryID
                    JOIN dbo.Users u ON u.UserID = t.EnteredByUserID
                    WHERE t.SharedSpaceID = @spaceId
                      AND t.ExpenseDate >= @fromDate
                      AND t.ExpenseDate <  @toExclusive
                    ORDER BY t.ExpenseDate DESC, t.CreatedAt DESC
                `);

            const userResult = await pool.request()
                .input('userId', sql.UniqueIdentifier, userId)
                .query(`SELECT FullNames, EmailAddress FROM dbo.Users WHERE UserID = @userId`);

            const incomeByMonth = Object.fromEntries(
                contribResult.recordset.map(r => [r.MonthKey, Number(r.TotalContributions) || 0])
            );
            const expenseByMonth = Object.fromEntries(
                expenseResult.recordset.map(r => [r.MonthKey, Number(r.Expenses) || 0])
            );

            const monthly = months.map(m => {
                const income = incomeByMonth[m] || 0;
                const expenses = expenseByMonth[m] || 0;
                return {
                    month: m,
                    actualIncome: income,
                    expenses,
                    estimatedAvailableFunds: income - expenses,
                };
            });

            const totals = monthly.reduce(
                (acc, m) => {
                    acc.actualIncome += m.actualIncome;
                    acc.totalExpenses += m.expenses;
                    acc.estimatedAvailableFunds += m.estimatedAvailableFunds;
                    return acc;
                },
                { actualIncome: 0, totalExpenses: 0, estimatedAvailableFunds: 0 }
            );

            return res.json({
                isShared: true,
                spaceName,
                from,
                to,
                label: from === to
                    ? `Shared Statement for ${monthLabel(from)} — ${spaceName}`
                    : `Shared Statement: ${monthLabel(from)} – ${monthLabel(to)} — ${spaceName}`,
                generatedAt: new Date().toISOString(),
                accountHolder: userResult.recordset[0] || {},
                totals,
                monthly,
                transactions: txResult.recordset,
                transactionsTruncated: txResult.recordset.length === 500,
            });
        }

        // =====================================================
        // PERSONAL REPORT LOGIC
        // =====================================================

        // 1. Monthly income
        const incomeResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('fromDate', sql.Date, fromDate)
            .input('toExclusive', sql.Date, toExclusiveDate)
            .query(`
                SELECT
                  FORMAT(ir.ReceivedDate, 'yyyy-MM') AS MonthKey,
                  SUM(ISNULL(ir.ActualAmount, 0)) AS ActualIncome
                FROM dbo.IncomeRecords ir
                JOIN dbo.IncomeSources ins ON ins.IncomeSourceID = ir.IncomeSourceID
                WHERE ins.UserID = @userId
                  AND ir.ReceivedDate >= @fromDate
                  AND ir.ReceivedDate <  @toExclusive
                GROUP BY FORMAT(ir.ReceivedDate, 'yyyy-MM')
            `);

        // 2. Monthly expenses
        const expenseResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('fromDate', sql.Date, fromDate)
            .input('toExclusive', sql.Date, toExclusiveDate)
            .query(`
                SELECT
                  FORMAT(et.ExpenseDate, 'yyyy-MM') AS MonthKey,
                  SUM(et.Amount) AS Expenses
                FROM dbo.ExpenseTransactions et
                WHERE et.UserID = @userId
                  AND et.ExpenseDate >= @fromDate
                  AND et.ExpenseDate <  @toExclusive
                GROUP BY FORMAT(et.ExpenseDate, 'yyyy-MM')
            `);

        // 3. Transaction detail
        const txResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .input('fromDate', sql.Date, fromDate)
            .input('toExclusive', sql.Date, toExclusiveDate)
            .query(`
                SELECT TOP (500)
                  et.ExpenseTransactionID,
                  et.ExpenseDate,
                  et.Description,
                  ec.CategoryName,
                  et.Amount
                FROM dbo.ExpenseTransactions et
                JOIN dbo.ExpenseCategories ec ON ec.ExpenseCategoryID = et.ExpenseCategoryID
                WHERE et.UserID = @userId
                  AND et.ExpenseDate >= @fromDate
                  AND et.ExpenseDate <  @toExclusive
                ORDER BY et.ExpenseDate DESC, et.ExpenseTransactionID DESC
            `);

        // 4. Account holder
        const userResult = await pool.request()
            .input('userId', sql.UniqueIdentifier, userId)
            .query(`SELECT FullNames, EmailAddress FROM dbo.Users WHERE UserID = @userId`);

        // 5. Month grid
        const incomeByMonth = Object.fromEntries(
            incomeResult.recordset.map(r => [r.MonthKey, Number(r.ActualIncome) || 0])
        );
        const expenseByMonth = Object.fromEntries(
            expenseResult.recordset.map(r => [r.MonthKey, Number(r.Expenses) || 0])
        );

        const monthly = months.map(m => {
            const income = incomeByMonth[m] || 0;
            const expenses = expenseByMonth[m] || 0;
            return {
                month: m,
                actualIncome: income,
                expenses,
                estimatedAvailableFunds: income - expenses,
            };
        });

        const totals = monthly.reduce(
            (acc, m) => {
                acc.actualIncome += m.actualIncome;
                acc.totalExpenses += m.expenses;
                acc.estimatedAvailableFunds += m.estimatedAvailableFunds;
                return acc;
            },
            { actualIncome: 0, totalExpenses: 0, estimatedAvailableFunds: 0 }
        );

        res.json({
            isShared: false,
            from,
            to,
            label: from === to
                ? `Monthly Statement for ${monthLabel(from)}`
                : `Financial Statement: ${monthLabel(from)} – ${monthLabel(to)}`,
            generatedAt: new Date().toISOString(),
            accountHolder: userResult.recordset[0] || {},
            totals,
            monthly,
            transactions: txResult.recordset,
            transactionsTruncated: txResult.recordset.length === 500,
        });
    } catch (err) {
        console.error('Report summary error:', err);
        res.status(500).json({ error: 'Failed to generate report.' });
    }
});

module.exports = router;