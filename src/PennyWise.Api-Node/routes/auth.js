const express = require('express');
const bcrypt = require('bcrypt');
const { sql, getPool } = require('../db');

const router = express.Router();
const SALT_ROUNDS = 12;

router.post('/register', async (req, res) => {
  try {
    const { fullNames, emailAddress, password } = req.body || {};

    if (!fullNames || !emailAddress || !password) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const emailNormalized = emailAddress.trim().toLowerCase();
    const pool = await getPool();

    const existing = await pool
      .request()
      .input('email', sql.NVarChar(320), emailNormalized)
      .query('SELECT 1 FROM dbo.Users WHERE EmailNormalized = @email');

    if (existing.recordset.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const result = await pool
      .request()
      .input('fullNames', sql.NVarChar(150), fullNames.trim())
      .input('emailAddress', sql.NVarChar(320), emailAddress.trim())
      .input('emailNormalized', sql.NVarChar(320), emailNormalized)
      .input('passwordHash', sql.NVarChar(255), passwordHash)
      .query(`
        INSERT INTO dbo.Users
          (FullNames, EmailAddress, EmailNormalized, PasswordHash, AccountStatus, CreatedAt, UpdatedAt)
        OUTPUT INSERTED.UserID
        VALUES
          (@fullNames, @emailAddress, @emailNormalized, @passwordHash, 'PendingVerification', SYSUTCDATETIME(), SYSUTCDATETIME())
      `);

    const userId = result.recordset[0].UserID;

    res.status(201).json({
      message: 'User registered successfully.',
      userId,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

const jwt = require('jsonwebtoken');

router.post('/login', async (req, res) => {
  try {
    const { emailAddress, password } = req.body || {};

    if (!emailAddress || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const emailNormalized = emailAddress.trim().toLowerCase();
    const pool = await getPool();

    const result = await pool
      .request()
      .input('email', sql.NVarChar(320), emailNormalized)
      .query(`
        SELECT UserID, FullNames, EmailAddress, PasswordHash, AccountStatus
        FROM dbo.Users
        WHERE EmailNormalized = @email
      `);

    if (result.recordset.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result.recordset[0];

    if (user.AccountStatus === 'Deactivated' || user.AccountStatus === 'PendingDeletion') {
      return res.status(403).json({ error: 'Account is not active.' });
    }

    const passwordValid = await bcrypt.compare(password, user.PasswordHash);
    if (!passwordValid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { sub: user.UserID, email: user.EmailAddress, name: user.FullNames },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
    );

    res.json({
      message: 'Login successful.',
      accessToken: token,
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
      user: {
        userId: user.UserID,
        fullNames: user.FullNames,
        email: user.EmailAddress,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

module.exports = router;