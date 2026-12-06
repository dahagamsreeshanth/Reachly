const express = require("express");
const Contact = require("../models/Contact");
const Startup = require("../models/Startup");
const UserProfile = require("../models/UserProfile");
const { scoreContact } = require("../services/matcher");

const router = express.Router();

/**
 * GET /api/contacts
 * Lists all seeded contacts so the user can also browse contacts directly.
 */
router.get("/", async (_req, res, next) => {
  try {
    const contacts = await Contact.find().sort({ name: 1 }).lean();
    res.json({ contacts });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/contacts/:id
 * Returns full founder/contact details, associated startup summary, and match reasons
 * (if a UserProfile has been saved).
 */
router.get("/:id", async (req, res, next) => {
  try {
    const contactId = String(req.params.id || "").trim();
    if (!contactId) {
      return res.status(400).json({ error: "Contact ID is required." });
    }

    const contact = await Contact.findOne({ id: contactId }).lean();
    if (!contact) {
      return res.status(404).json({ error: `Contact '${contactId}' not found.` });
    }

    const [startup, profile] = await Promise.all([
      Startup.findOne({
        $or: [{ domain: contact.companyDomain }, { name: contact.company }]
      }).lean(),
      UserProfile.findOne().sort({ updatedAt: -1 }).lean()
    ]);

    const match = profile ? scoreContact(profile, contact) : { score: 0, reasons: [] };

    res.json({
      contact,
      startup: startup || null,
      match
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
