/* =====================================================
   FILE: src/PennyWise.Api-Node/utils/email.js
   PURPOSE: Sends transactional emails via Brevo SMTP.
   ===================================================== */

const nodemailer = require('nodemailer');
require('dotenv').config();

// Create a reusable transporter using Brevo's SMTP relay
const transporter = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false, // true for 465, false for other ports
    auth: {
        user: process.env.BREVO_SMTP_USER,
        pass: process.env.BREVO_SMTP_PASS,
    },
});

/**
 * Send a transactional email.
 * @param {string} to - Recipient email address
 * @param {string} subject - Email subject line
 * @param {string} html - HTML body content
 */
async function sendEmail(to, subject, html) {
    try {
        const info = await transporter.sendMail({
            from: `"PennyWise" <${process.env.BREVO_SENDER_EMAIL}>`,
            to,
            subject,
            html,
        });
        console.log('Email sent:', info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (err) {
        console.error('Email send failed:', err);
        throw err;
    }
}

module.exports = { sendEmail };