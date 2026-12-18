/* =====================================================
   FILE: src/PennyWise.Api-Node/routes/auth.js
   PURPOSE: Registration, verification, password creation,
            login (+ Email 2FA), password reset, reactivation.
   ===================================================== */

const rateLimit = require('express-rate-limit');
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { sql, getPool } = require('../db');
const { sendEmail } = require('../utils/email');

const router = express.Router();

// Limit PIN verification attempts to 5 per 5 minutes
const verifyLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  message: { error: 'Too many attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Limit login attempts to 10 per 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Limit account creation and email sending to 5 per hour
const emailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: 'Too many requests. Please try again in an hour.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// 1. START REGISTRATION (Name + Email only)
router.post('/start-register', emailLimiter, async (req, res) => {
  try {
    const { fullNames, emailAddress } = req.body;
    if (!fullNames || !emailAddress) return res.status(400).json({ error: 'Name and email required.' });

    const emailNormalized = emailAddress.trim().toLowerCase();
    const pool = await getPool();

    const existing = await pool.request()
      .input('email', sql.NVarChar(320), emailNormalized)
      .query('SELECT UserID, AccountStatus FROM dbo.Users WHERE EmailNormalized = @email');

    if (existing.recordset.length > 0 && existing.recordset[0].AccountStatus === 'Active') {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    const pin = Math.floor(100000 + Math.random() * 900000).toString();
    let userId = existing.recordset.length > 0 ? existing.recordset[0].UserID : null;

    if (!userId) {
      const newUser = await pool.request()
        .input('names', sql.NVarChar(150), fullNames.trim())
        .input('email', sql.NVarChar(320), emailAddress.trim())
        .input('normalized', sql.NVarChar(320), emailNormalized)
        .query(`
          INSERT INTO dbo.Users (FullNames, EmailAddress, EmailNormalized, PasswordHash, AccountStatus, CreatedAt, UpdatedAt)
          OUTPUT INSERTED.UserID
          VALUES (@names, @email, @normalized, '', 'PendingVerification', SYSUTCDATETIME(), SYSUTCDATETIME())
        `);
      userId = newUser.recordset[0].UserID;
    }

    await pool.request()
      .input('id', sql.UniqueIdentifier, userId)
      .query(`DELETE FROM dbo.EmailVerificationTokens WHERE UserID = @id`);

    await pool.request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input('pin', sql.NVarChar(6), pin)
      .query(`
        INSERT INTO dbo.EmailVerificationTokens (UserID, TokenHash, ExpiresAt, CreatedAt)
        VALUES (@userId, @pin, DATEADD(MINUTE, 15, SYSUTCDATETIME()), SYSUTCDATETIME())
      `);

    await sendEmail(
      emailAddress,
      'PennyWise - Verify Your Email',
      `<h2>Your verification code is:</h2><h1 style="letter-spacing:4px;">${pin}</h1>`
    );

    res.status(201).json({ message: 'PIN sent.', email: emailAddress });
  } catch (err) {
    console.error('Start register error:', err);
    res.status(500).json({ error: 'Registration failed.' });
  }
});

// 2. VERIFY PIN
router.post('/verify', verifyLimiter, async (req, res) => {
  try {
    const { emailAddress, pin } = req.body;
    const pool = await getPool();

    const result = await pool.request()
      .input('email', sql.NVarChar(320), emailAddress.trim().toLowerCase())
      .input('pin', sql.NVarChar(6), pin)
      .query(`
        SELECT u.UserID, u.FullNames, u.EmailAddress, t.EmailVerificationTokenID
        FROM dbo.Users u
        JOIN dbo.EmailVerificationTokens t ON t.UserID = u.UserID
        WHERE u.EmailNormalized = @email
          AND t.TokenHash = @pin
          AND t.ExpiresAt > SYSUTCDATETIME()
      `);

    if (result.recordset.length === 0) return res.status(401).json({ error: 'Invalid or expired PIN.' });
    const user = result.recordset[0];

    await pool.request()
      .input('tokenId', sql.BigInt, user.EmailVerificationTokenID)
      .query(`DELETE FROM dbo.EmailVerificationTokens WHERE EmailVerificationTokenID = @tokenId`);

    res.json({ message: 'Verified.', userId: user.UserID, fullNames: user.FullNames, email: user.EmailAddress });
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ error: 'Verification failed.' });
  }
});

// 3. SET PASSWORD & ACTIVATE
router.post('/set-password', async (req, res) => {
  try {
    const { userId, password } = req.body;
    if (!userId || !password) return res.status(400).json({ error: 'User and password required.' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

    const pool = await getPool();
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.request()
      .input('id', sql.UniqueIdentifier, userId)
      .input('hash', sql.NVarChar(255), passwordHash)
      .query(`
        UPDATE dbo.Users
        SET PasswordHash = @hash,
            AccountStatus = 'Active',
            EmailVerifiedAt = SYSUTCDATETIME(),
            UpdatedAt = SYSUTCDATETIME()
        OUTPUT INSERTED.UserID, INSERTED.FullNames, INSERTED.EmailAddress
        WHERE UserID = @id
      `);

    if (result.recordset.length === 0) return res.status(400).json({ error: 'Invalid state.' });
    const user = result.recordset[0];

    const token = jwt.sign(
      { sub: user.UserID, email: user.EmailAddress, name: user.FullNames },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({ accessToken: token, message: 'Account activated.' });
  } catch (err) {
    console.error('Set password error:', err);
    res.status(500).json({ error: 'Failed to create password.' });
  }
});

// 4. RESEND PIN
router.post('/resend-pin', emailLimiter, async (req, res) => {
  try {
    const { emailAddress, isReset } = req.body;
    const pool = await getPool();
    const userReq = await pool.request()
      .input('email', sql.NVarChar(320), emailAddress.toLowerCase())
      .query(`SELECT UserID FROM dbo.Users WHERE EmailNormalized = @email`);
    if (userReq.recordset.length === 0) return res.status(404).json({ error: 'User not found.' });
    const userId = userReq.recordset[0].UserID;

    const pin = Math.floor(100000 + Math.random() * 900000).toString();
    await pool.request()
      .input('id', sql.UniqueIdentifier, userId)
      .query(`DELETE FROM dbo.EmailVerificationTokens WHERE UserID = @id`);
    await pool.request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input('pin', sql.NVarChar(6), pin)
      .query(`
        INSERT INTO dbo.EmailVerificationTokens (UserID, TokenHash, ExpiresAt, CreatedAt)
        VALUES (@userId, @pin, DATEADD(MINUTE, 15, SYSUTCDATETIME()), SYSUTCDATETIME())
      `);

    const subject = isReset ? 'PennyWise - Reset Password' : 'PennyWise - New Verification Code';
    await sendEmail(emailAddress, subject, `<h2>Your new code is:</h2><h1 style="letter-spacing:4px;">${pin}</h1>`);
    res.json({ message: 'New PIN sent.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resend PIN.' });
  }
});

// 5. LOGIN (+ 2FA challenge if enabled)
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { emailAddress, password } = req.body;
    const pool = await getPool();
    const result = await pool.request()
      .input('email', sql.NVarChar(320), emailAddress.trim().toLowerCase())
      .query(`
        SELECT UserID, FullNames, EmailAddress, PasswordHash, AccountStatus, TwoFactorEnabled
        FROM dbo.Users
        WHERE EmailNormalized = @email
      `);

    if (result.recordset.length === 0) return res.status(401).json({ error: 'Invalid credentials.' });
    const user = result.recordset[0];

    if (user.AccountStatus === 'PendingVerification') {
      return res.status(403).json({
        error: 'Please verify your email address before logging in. Check your inbox for the verification PIN.',
        code: 'EMAIL_NOT_VERIFIED'
      });
    }

    if (user.AccountStatus === 'Deactivated') {
      return res.status(403).json({
        error: 'This account has been deactivated. You can reactivate it below.',
        code: 'ACCOUNT_DEACTIVATED'
      });
    }

    if (user.AccountStatus === 'PendingDeletion') {
      return res.status(403).json({
        error: 'This account is pending deletion. Reactivate it below to cancel deletion.',
        code: 'ACCOUNT_PENDING_DELETION'
      });
    }

    const isValid = await bcrypt.compare(password, user.PasswordHash);
    if (!isValid) return res.status(401).json({ error: 'Invalid credentials.' });

    // --- 2FA CHECK ---
    if (user.TwoFactorEnabled) {
      const pin = Math.floor(100000 + Math.random() * 900000).toString();
      const codeHash = crypto.createHash('sha256').update(pin).digest(); // 32 bytes for BINARY(32)

      // Invalidate previous unused challenges
      await pool.request()
        .input('userId', sql.UniqueIdentifier, user.UserID)
        .query(`
          UPDATE dbo.AuthenticationChallenges
          SET UsedAt = SYSUTCDATETIME()
          WHERE UserID = @userId
            AND ChallengeType = 'LoginVerification'
            AND UsedAt IS NULL
        `);

      const challengeRes = await pool.request()
        .input('userId', sql.UniqueIdentifier, user.UserID)
        .input('codeHash', sql.VarBinary(32), codeHash)
        .query(`
          INSERT INTO dbo.AuthenticationChallenges
            (UserID, ChallengeType, CodeHash, ExpiresAt, FailedAttempts, CreatedAt)
          OUTPUT INSERTED.ChallengeID
          VALUES
            (@userId, 'LoginVerification', @codeHash, DATEADD(MINUTE, 10, SYSUTCDATETIME()), 0, SYSUTCDATETIME())
        `);

      const challengeId = challengeRes.recordset[0].ChallengeID;

      await sendEmail(
        user.EmailAddress,
        'PennyWise - Login Verification Code',
        `<h2>Your PennyWise login verification code is:</h2><h1 style="letter-spacing:4px;">${pin}</h1><p>This code expires in 10 minutes.</p>`
      );

      return res.json({
        requires2FA: true,
        challengeId,
        email: user.EmailAddress
      });
    }

    const token = jwt.sign(
      { sub: user.UserID, email: user.EmailAddress, name: user.FullNames },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({ accessToken: token, user: { userId: user.UserID, fullNames: user.FullNames } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

// 5.5 VERIFY 2FA CODE
router.post('/verify-2fa', verifyLimiter, async (req, res) => {
  try {
    const { challengeId, pin } = req.body;
    if (!challengeId || !pin) {
      return res.status(400).json({ error: 'Challenge ID and verification code are required.' });
    }

    const pool = await getPool();
    const challengeRes = await pool.request()
      .input('challengeId', sql.BigInt, challengeId)
      .query(`
        SELECT c.ChallengeID, c.UserID, c.CodeHash, c.ExpiresAt, c.UsedAt, c.FailedAttempts,
               u.FullNames, u.EmailAddress, u.AccountStatus
        FROM dbo.AuthenticationChallenges c
        JOIN dbo.Users u ON u.UserID = c.UserID
        WHERE c.ChallengeID = @challengeId
          AND c.ChallengeType = 'LoginVerification'
      `);

    if (challengeRes.recordset.length === 0) {
      return res.status(400).json({ error: 'Invalid verification challenge.' });
    }

    const ch = challengeRes.recordset[0];

    if (ch.UsedAt) {
      return res.status(400).json({ error: 'This verification code has already been used.' });
    }

    if (new Date(ch.ExpiresAt) < new Date()) {
      return res.status(400).json({ error: 'Verification code expired. Please log in again.' });
    }

    if (ch.FailedAttempts >= 5) {
      return res.status(429).json({ error: 'Too many failed attempts. Please log in again.' });
    }

    const providedHash = crypto.createHash('sha256').update(String(pin).trim()).digest();
    const storedHash = Buffer.from(ch.CodeHash);

    if (providedHash.length !== storedHash.length || !crypto.timingSafeEqual(providedHash, storedHash)) {
      await pool.request()
        .input('challengeId', sql.BigInt, challengeId)
        .query(`UPDATE dbo.AuthenticationChallenges SET FailedAttempts = FailedAttempts + 1 WHERE ChallengeID = @challengeId`);
      return res.status(400).json({ error: 'Incorrect verification code.' });
    }

    await pool.request()
      .input('challengeId', sql.BigInt, challengeId)
      .query(`UPDATE dbo.AuthenticationChallenges SET UsedAt = SYSUTCDATETIME() WHERE ChallengeID = @challengeId`);

    const token = jwt.sign(
      { sub: ch.UserID, email: ch.EmailAddress, name: ch.FullNames },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      accessToken: token,
      token,
      user: {
        userId: ch.UserID,
        fullNames: ch.FullNames
      }
    });
  } catch (err) {
    console.error('Verify 2FA error:', err);
    res.status(500).json({ error: 'Failed to verify code.' });
  }
});

// 6. FORGOT PASSWORD
router.post('/forgot-password', emailLimiter, async (req, res) => {
  try {
    const { emailAddress } = req.body;
    const pool = await getPool();
    const userReq = await pool.request()
      .input('email', sql.NVarChar(320), emailAddress.toLowerCase())
      .query(`SELECT UserID FROM dbo.Users WHERE EmailNormalized = @email`);
    if (userReq.recordset.length === 0) return res.status(404).json({ error: 'Email not found.' });
    const userId = userReq.recordset[0].UserID;

    const pin = Math.floor(100000 + Math.random() * 900000).toString();
    await pool.request()
      .input('id', sql.UniqueIdentifier, userId)
      .query(`DELETE FROM dbo.EmailVerificationTokens WHERE UserID = @id`);
    await pool.request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input('pin', sql.NVarChar(6), pin)
      .query(`
        INSERT INTO dbo.EmailVerificationTokens (UserID, TokenHash, ExpiresAt, CreatedAt)
        VALUES (@userId, @pin, DATEADD(MINUTE, 15, SYSUTCDATETIME()), SYSUTCDATETIME())
      `);

    await sendEmail(
      emailAddress,
      'PennyWise - Reset Password',
      `<h2>Your reset code is:</h2><h1 style="letter-spacing:4px;">${pin}</h1>`
    );
    res.json({ message: 'Reset PIN sent.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send reset PIN.' });
  }
});

// 6.5 VERIFY RESET PIN
router.post('/verify-reset-pin', verifyLimiter, async (req, res) => {
  try {
    const { emailAddress, pin } = req.body;
    const pool = await getPool();

    const result = await pool.request()
      .input('email', sql.NVarChar(320), emailAddress.trim().toLowerCase())
      .input('pin', sql.NVarChar(6), pin)
      .query(`
        SELECT u.UserID, t.EmailVerificationTokenID
        FROM dbo.Users u
        JOIN dbo.EmailVerificationTokens t ON t.UserID = u.UserID
        WHERE u.EmailNormalized = @email
          AND t.TokenHash = @pin
          AND t.ExpiresAt > SYSUTCDATETIME()
      `);

    if (result.recordset.length === 0) return res.status(401).json({ error: 'Invalid or expired PIN.' });

    res.json({ message: 'PIN verified.' });
  } catch (err) {
    res.status(500).json({ error: 'Verification failed.' });
  }
});

// 7. RESET PASSWORD
router.post('/reset-password', async (req, res) => {
  try {
    const { emailAddress, pin, newPassword } = req.body;
    const pool = await getPool();

    const result = await pool.request()
      .input('email', sql.NVarChar(320), emailAddress.trim().toLowerCase())
      .input('pin', sql.NVarChar(6), pin)
      .query(`
        SELECT u.UserID, t.EmailVerificationTokenID
        FROM dbo.Users u
        JOIN dbo.EmailVerificationTokens t ON t.UserID = u.UserID
        WHERE u.EmailNormalized = @email
          AND t.TokenHash = @pin
          AND t.ExpiresAt > SYSUTCDATETIME()
      `);

    if (result.recordset.length === 0) return res.status(401).json({ error: 'Invalid or expired PIN.' });
    const user = result.recordset[0];

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.request()
      .input('id', sql.UniqueIdentifier, user.UserID)
      .input('hash', sql.NVarChar(255), newHash)
      .query(`UPDATE dbo.Users SET PasswordHash = @hash, UpdatedAt = SYSUTCDATETIME() WHERE UserID = @id`);
    await pool.request()
      .input('tokenId', sql.BigInt, user.EmailVerificationTokenID)
      .query(`DELETE FROM dbo.EmailVerificationTokens WHERE EmailVerificationTokenID = @tokenId`);

    res.json({ message: 'Password reset successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reset password.' });
  }
});

// 8. REACTIVATE ACCOUNT (Deactivated or PendingDeletion)
router.post('/reactivate', async (req, res) => {
  try {
    const { emailAddress, password } = req.body;
    if (!emailAddress || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const emailNormalized = emailAddress.trim().toLowerCase();
    const pool = await getPool();
    const userRes = await pool.request()
      .input('emailNormalized', sql.NVarChar(320), emailNormalized)
      .query(`
        SELECT UserID, FullNames, EmailAddress, PasswordHash, AccountStatus
        FROM dbo.Users
        WHERE EmailNormalized = @emailNormalized
      `);

    if (userRes.recordset.length === 0) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const user = userRes.recordset[0];
    const valid = await bcrypt.compare(password, user.PasswordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    if (user.AccountStatus !== 'Deactivated' && user.AccountStatus !== 'PendingDeletion') {
      return res.status(400).json({ error: `Account is ${user.AccountStatus}. Cannot reactivate.` });
    }

    await pool.request()
      .input('userId', sql.UniqueIdentifier, user.UserID)
      .query(`
        UPDATE dbo.Users
        SET AccountStatus = 'Active',
            DeletionRequestedAt = NULL,
            UpdatedAt = SYSUTCDATETIME()
        WHERE UserID = @userId
      `);

    res.json({ message: 'Account reactivated. You can now log in.' });
  } catch (err) {
    console.error('Reactivate error:', err);
    res.status(500).json({ error: 'Failed to reactivate account.' });
  }
});

module.exports = router;