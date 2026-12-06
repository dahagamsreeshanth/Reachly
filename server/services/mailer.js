const nodemailer = require("nodemailer");
const env = require("../utils/env");

/**
 * Sends a test email via Nodemailer SMTP.
 *
 * SAFETY INVARIANT:
 * This function deliberately accepts NO `to` / `recipient` parameter.
 * It ALWAYS sends exclusively to `env.testRecipient` so client payloads
 * can never redirect an email to a real founder or third party.
 */
async function sendTestEmail({ subject, body }) {
  if (!env.testRecipient || env.testRecipient === "your-own-email@example.com") {
    const err = new Error(
      "TEST_RECIPIENT is not configured in .env. Set TEST_RECIPIENT to your own test inbox before sending."
    );
    err.status = 400;
    throw err;
  }

  if (!env.smtpHost || !env.smtpUser || !env.smtpPass || env.smtpUser === "your-smtp-user") {
    const err = new Error(
      "SMTP credentials are not configured in .env (SMTP_HOST, SMTP_USER, SMTP_PASS). Use Ethereal or a Gmail App Password."
    );
    err.status = 400;
    throw err;
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass
    }
  });

  const info = await transporter.sendMail({
    from: env.smtpFrom,
    to: env.testRecipient, // Hardcoded server-side safety recipient
    subject: `[TEST SEND] ${subject}`,
    text: body
  });

  // Nodemailer provides an instant preview URL when using Ethereal test accounts.
  const previewUrl = nodemailer.getTestMessageUrl(info) || null;

  return {
    messageId: info.messageId,
    sentTo: env.testRecipient,
    previewUrl
  };
}

module.exports = { sendTestEmail };
