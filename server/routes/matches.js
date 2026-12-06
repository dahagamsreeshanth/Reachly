const express = require("express");
const UserProfile = require("../models/UserProfile");
const Contact = require("../models/Contact");
const { rankContacts } = require("../services/matcher");

const router = express.Router();

/**
 * GET /api/matches
 * Scores all seeded contacts against the saved UserProfile.
 * Drops zero-score contacts and returns sorted matches with human-readable reasons.
 */
router.get("/", async (_req, res, next) => {
  try {
    const profile = await UserProfile.findOne().sort({ updatedAt: -1 }).lean();
    const contacts = await Contact.find().lean();

    if (!profile) {
      return res.json({
        hasProfile: false,
        totalContacts: contacts.length,
        matches: []
      });
    }

    const ranked = rankContacts(profile, contacts).map(({ contact, score, reasons }) => ({
      id: contact.id,
      name: contact.name,
      role: contact.role,
      company: contact.company,
      companyDomain: contact.companyDomain,
      city: contact.city,
      domains: contact.domains || [],
      skills: contact.skills || [],
      score,
      reasons
    }));

    res.json({
      hasProfile: true,
      totalContacts: contacts.length,
      matches: ranked
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
