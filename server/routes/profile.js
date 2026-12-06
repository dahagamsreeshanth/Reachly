const express = require("express");
const multer = require("multer");
const UserProfile = require("../models/UserProfile");
const { parseCvBuffer, extractProfileFromText } = require("../services/cvParser");
const { normalizeStringArray, cleanString } = require("../utils/validators");

const router = express.Router();

// Store uploaded PDFs in memory instead of disk so Render/serverless deploys stay stateless.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === "application/pdf" ||
      (file.originalname && file.originalname.toLowerCase().endsWith(".pdf"));

    if (!isPdf) {
      const err = new Error("Only PDF files are supported for CV upload.");
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  }
});

/**
 * GET /api/profile
 * Returns the currently saved UserProfile (or null if the user has not saved one yet).
 */
router.get("/", async (_req, res, next) => {
  try {
    const profile = await UserProfile.findOne().sort({ updatedAt: -1 }).lean();
    res.json({ profile: profile || null });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/profile/parse
 * Accepts either a multipart PDF file ("cv") OR JSON { text: "..." }.
 * Returns extracted facts without saving to the database so the user can edit first.
 */
router.post("/parse", upload.single("cv"), async (req, res, next) => {
  try {
    if (req.file && req.file.buffer) {
      const extracted = await parseCvBuffer(req.file.buffer);
      return res.json({ extracted });
    }

    const text = cleanString(req.body && req.body.text);
    if (!text) {
      return res.status(400).json({
        error: "Please upload a PDF file (field 'cv') or provide resume text in { text }."
      });
    }

    const extracted = extractProfileFromText(text);
    return res.json({ extracted });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/profile
 * Validates and saves the user-edited profile.
 * Keeps a single active profile document via upsert so re-saving updates cleanly.
 */
router.post("/", async (req, res, next) => {
  try {
    const body = req.body || {};

    const payload = {
      name: cleanString(body.name),
      college: cleanString(body.college),
      degree: cleanString(body.degree),
      gradYear: cleanString(body.gradYear),
      city: cleanString(body.city),
      pastCompanies: normalizeStringArray(body.pastCompanies),
      skills: normalizeStringArray(body.skills),
      interests: normalizeStringArray(body.interests),
      rawText: typeof body.rawText === "string" ? body.rawText : ""
    };

    const hasAnyField =
      payload.name ||
      payload.college ||
      payload.city ||
      payload.pastCompanies.length > 0 ||
      payload.skills.length > 0 ||
      payload.interests.length > 0;

    if (!hasAnyField) {
      return res.status(400).json({
        error: "Please provide at least your name or one background detail before saving."
      });
    }

    const existing = await UserProfile.findOne().sort({ updatedAt: -1 });
    let savedProfile;

    if (existing) {
      Object.assign(existing, payload);
      savedProfile = await existing.save();
    } else {
      savedProfile = await UserProfile.create(payload);
    }

    res.json({ profile: savedProfile });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
