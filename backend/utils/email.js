const logger = require('./logger');

/**
 * Sends a password reset email when SMTP is configured.
 * In development without SMTP configured, logs the reset URL to server console only.
 */
async function sendPasswordResetEmail({ to, username, resetUrl }) {
    const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

    if (!hasSmtp) {
        if (process.env.NODE_ENV !== 'production') {
            logger.info(`[PasswordReset] SMTP not configured. Reset link for ${username}: ${resetUrl}`);
        } else {
            logger.warn('[PasswordReset] SMTP is not configured; password reset email was not sent.');
        }
        return { delivered: false, reason: 'smtp_not_configured' };
    }

    // Optional SMTP integration: if nodemailer is installed, use it cleanly
    try {
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: parseInt(process.env.SMTP_PORT || '587', 10),
            secure: process.env.SMTP_PORT === '465',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });

        await transporter.sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to,
            subject: 'Reset your Samvaad password',
            text: `Hi ${username},\n\nUse this link within 30 minutes to reset your Samvaad password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
            html: `<p>Hi <strong>${username}</strong>,</p><p>Click the link below within 30 minutes to reset your Samvaad password:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`
        });
        return { delivered: true };
    } catch (err) {
        logger.error(`[PasswordReset] Failed to send email: ${err.message}`);
        return { delivered: false, reason: 'send_failed' };
    }
}

module.exports = { sendPasswordResetEmail };
