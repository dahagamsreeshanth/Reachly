const express = require("express");
const Contact = require("../models/Contact");
const UserProfile = require("../models/UserProfile");
const Outreach = require("../models/Outreach");
const env = require("../utils/env");
const { scoreContact } = require("../services/matcher");
const { generateEmailDraft } = require("../services/emailDrafter");
const { sendTestEmail } = require("../services/mailer");
const { cleanString } = require("../utils/validators");

const router = express.Router();

/**
 * POST /api/email/draft
 * Body: { contactId }
 * Generates a short personalized draft grounded only in shared match reasons.
 */
router.post("/draft", async (req, res, next) => {
  try {
    const contactId = cleanString(req.body && req.body.contactId);
    if (!contactId) {
      return res.status(400).json({ error: "contactId is required to generate a draft." });
    }

    const [contact, profile] = await Promise.all([
      Contact.findOne({ id: contactId }).lean(),
      UserProfile.findOne().sort({ updatedAt: -1 }).lean()
    ]);

    if (!contact) {
      return res.status(404).json({ error: `Contact '${contactId}' not found.` });
    }

    const { score, reasons } = profile ? scoreContact(profile, contact) : { score: 0, reasons: [] };
    const draft = await generateEmailDraft(profile, contact, reasons);

    res.json({
      contactId: contact.id,
      contactName: contact.name,
      contactCompany: contact.company,
      score,
      reasons,
      subject: draft.subject,
      body: draft.body,
      polishedWithLlm: draft.polishedWithLlm,
      testRecipientConfigured: Boolean(
        env.testRecipient && env.testRecipient !== "your-own-email@example.com"
      )
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/email/send-test
 * Body: { subject, body, contactId }
 *
 * SECURITY / SAFETY CONSTRAINT:
 * Intentionally ignores any `to` or `recipient` field in req.body.
 * Sends ONLY to process.env.TEST_RECIPIENT and records an Outreach item with status "sent".
 */
router.post("/send-test", async (req, res, next) => {
  try {
    const contactId = cleanString(req.body && req.body.contactId);
    const subject = cleanString(req.body && req.body.subject);
    const body = typeof (req.body && req.body.body) === "string" ? req.body.body.trim() : "";

    if (!contactId || !subject || !body) {
      return res.status(400).json({
        error: "contactId, subject, and body are all required."
      });
    }

    const contact = await Contact.findOne({ id: contactId }).lean();
    if (!contact) {
      return res.status(404).json({ error: `Contact '${contactId}' not found.` });
    }

    // Send ONLY to env.testRecipient; any client-supplied recipient field is ignored.
    const sendResult = await sendTestEmail({ subject, body });

    const outreach = await Outreach.create({
      contactId: contact.id,
      subject,
      body,
      status: "sent",
      sentAt: new Date(),
      notes: `Test send delivered to TEST_RECIPIENT (${sendResult.sentTo})`
    });

    res.status(201).json({
      outreach,
      sentTo: sendResult.sentTo,
      messageId: sendResult.messageId,
      previewUrl: sendResult.previewUrl
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
