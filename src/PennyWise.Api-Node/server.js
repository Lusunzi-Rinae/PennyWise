const express = require('express');
const cors = require('cors');
const { getPool, closePool } = require('./db');
const authRoutes = require('./routes/auth');
const incomeSourcesRoutes = require('./routes/incomeSources');
const expensesRoutes = require('./routes/expenses');
const dashboardRoutes = require('./routes/dashboard');
const budgetsRoutes = require('./routes/budgets');
const savingsRoutes = require('./routes/savings');
const usersRoutes = require('./routes/users');
const sharedSpacesRoutes = require('./routes/sharedSpaces');
const { startCleanupJob } = require('./utils/cleanup');
const reportsRoutes = require('./routes/reports');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/shared-spaces', sharedSpacesRoutes);
app.use('/api/reports', reportsRoutes);



app.get('/health', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query('SELECT COUNT(*) AS TableCount FROM sys.tables');
    res.json({
      status: 'Healthy',
      tableCount: result.recordset[0].TableCount,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Health check failed:', err);
    res.status(503).json({ status: 'Unhealthy', error: err.message });
  }
});


app.use('/api/auth', authRoutes);
app.use('/api/income-sources', incomeSourcesRoutes);
app.use('/api/expenses', expensesRoutes);
app.use('/api/budgets', budgetsRoutes);
app.use('/api/savings', savingsRoutes);
const PORT = process.env.PORT || 5034;
startCleanupJob();
const server = app.listen(PORT, () => {
  console.log(`PennyWise API (Node) listening on http://localhost:${PORT}`);
});

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
async function shutdown() {
  console.log('Shutting down...');
  server.close();
  await closePool();
  process.exit(0);
}