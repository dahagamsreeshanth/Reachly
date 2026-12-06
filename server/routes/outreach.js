const express = require("express");
const mongoose = require("mongoose");
const Outreach = require("../models/Outreach");
const Contact = require("../models/Contact");

const router = express.Router();

/**
 * GET /api/outreach
 * Lists all outreach records newest-first, enriched with contact name/role/company.
 */
router.get("/", async (_req, res, next) => {
  try {
    const [records, contacts] = await Promise.all([
      Outreach.find().sort({ createdAt: -1 }).lean(),
      Contact.find().lean()
    ]);

    const contactMap = new Map(contacts.map((c) => [c.id, c]));

    const outreach = records.map((item) => {
      const contact = contactMap.get(item.contactId);
      return {
        ...item,
        contactName: contact ? contact.name : item.contactId,
        contactRole: contact ? contact.role : "",
        contactCompany: contact ? contact.company : ""
      };
    });

    res.json({ outreach });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/outreach
 * Saves an outreach record with status "drafted" before any test email is sent.
 */
router.post("/", async (req, res, next) => {
  try {
    const contactId = typeof (req.body && req.body.contactId) === "string" ? req.body.contactId.trim() : "";
    const subject = typeof (req.body && req.body.subject) === "string" ? req.body.subject.trim() : "";
    const body = typeof (req.body && req.body.body) === "string" ? req.body.body.trim() : "";
    const notes = typeof (req.body && req.body.notes) === "string" ? req.body.notes.trim() : "";

    if (!contactId || !subject || !body) {
      return res.status(400).json({ error: "contactId, subject, and body are required." });
    }

    const contact = await Contact.findOne({ id: contactId }).lean();
    if (!contact) {
      return res.status(404).json({ error: `Contact '${contactId}' not found.` });
    }

    const created = await Outreach.create({
      contactId: contact.id,
      subject,
      body,
      status: "drafted",
      notes
    });

    res.status(201).json({ outreach: created });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/outreach/:id
 * Updates status ("drafted" | "sent" | "replied" | "no_reply") and/or notes on an Outreach record.
 */
router.patch("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid outreach record ID." });
    }

    const record = await Outreach.findById(id);
    if (!record) {
      return res.status(404).json({ error: "Outreach record not found." });
    }

    const { status, notes } = req.body || {};

    if (status !== undefined) {
      if (!Outreach.OUTREACH_STATUSES.includes(status)) {
        return res.status(400).json({
          error: `Invalid status. Must be one of: ${Outreach.OUTREACH_STATUSES.join(", ")}`
        });
      }
      record.status = status;
      if (status === "sent" && !record.sentAt) {
        record.sentAt = new Date();
      }
    }

    if (notes !== undefined) {
      record.notes = typeof notes === "string" ? notes.trim() : "";
    }

    const updated = await record.save();
    res.json({ outreach: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
