const express = require("express");
const Contact = require("../models/Contact");
const { findEmailPatterns } = require("../services/emailFinder");

const router = express.Router();

/**
 * GET /api/email-finder/:contactId
 * Generates candidate email patterns for the contact's domain and checks DNS MX records.
 * Never sends any email and never runs SMTP probing.
 */
router.get("/:contactId", async (req, res, next) => {
  try {
    const contactId = String(req.params.contactId || "").trim();
    if (!contactId) {
      return res.status(400).json({ error: "Contact ID is required." });
    }

    const contact = await Contact.findOne({ id: contactId }).lean();
    if (!contact) {
      return res.status(404).json({ error: `Contact '${contactId}' not found.` });
    }

    const result = await findEmailPatterns(contact);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
