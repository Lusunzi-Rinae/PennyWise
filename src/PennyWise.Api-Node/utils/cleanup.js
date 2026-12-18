/* =====================================================
   FILE: src/PennyWise.Api-Node/utils/cleanup.js
   PURPOSE: Deletes users who haven't verified in 24 hours.
   ===================================================== */

const { sql, getPool } = require('../db');

async function cleanupUnverifiedUsers() {
    try {
        const pool = await getPool();
        const result = await pool.request().query(`
            DELETE FROM dbo.Users 
            WHERE AccountStatus = 'PendingVerification' 
              AND CreatedAt < DATEADD(HOUR, -24, SYSUTCDATETIME())
        `);

        if (result.rowsAffected[0] > 0) {
            console.log(`Cleaned up ${result.rowsAffected[0]} unverified users.`);
        }
    } catch (err) {
        console.error('Cleanup error:', err);
    }
}

// Run the cleanup every 1 hour
function startCleanupJob() {
    cleanupUnverifiedUsers(); // Run immediately on startup
    setInterval(cleanupUnverifiedUsers, 60 * 60 * 1000); // Then every hour
}

module.exports = { startCleanupJob };