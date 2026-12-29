const nodemailer = require('nodemailer');

function createTransporter() {
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const port = parseInt(process.env.SMTP_PORT || process.env.EMAIL_PORT || '587', 10);
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASSWORD;

  if (!host || !user || !pass || user.includes('your_email')) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
}

/**
 * Sends a password reset email if SMTP is configured.
 * Logs a clear warning and returns { sent: false, configured: false } otherwise.
 */
async function sendPasswordResetEmail(toEmail, resetUrl) {
  const transporter = createTransporter();
  if (!transporter) {
    console.warn(`⚠️  SMTP not configured. Password reset requested for ${toEmail} (email not sent).`);
    return { sent: false, configured: false };
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER;
  await transporter.sendMail({
    from: `"CareConnect Support" <${from}>`,
    to: toEmail,
    subject: 'Reset Your CareConnect Password',
    text: `You requested a password reset for your CareConnect account.\n\nOpen this link to set a new password (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1f2937;">
        <h2 style="color: #0d9488;">CareConnect Password Reset</h2>
        <p>You requested a password reset for your CareConnect account. Click the button below to choose a new password (valid for 30 minutes):</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #0d9488; color: #fff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">Reset Password</a>
        </p>
        <p style="font-size: 13px; color: #6b7280;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `
  });

  return { sent: true, configured: true };
}

module.exports = { sendPasswordResetEmail };
