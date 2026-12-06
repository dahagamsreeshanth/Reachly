const mongoose = require("mongoose");

// Allowed values for manually recorded public email format patterns (never stores actual email addresses).
const EMAIL_PATTERN_VALUES = ["first", "first.last", "firstlast", "f.last", "first_last"];

/**
 * Contact (founder/operator) schema.
 * Uses an explicit string `id` field (e.g., "placeholder-founder-1") so seed re-runs
 * can upsert deterministically and frontend routes like /contacts/:id stay human-readable.
 */
const contactSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, default: "", trim: true },
    company: { type: String, default: "", trim: true },
    companyDomain: { type: String, default: "", trim: true, lowercase: true },
    city: { type: String, default: "", trim: true },
    college: { type: String, default: "", trim: true },
    pastCompanies: { type: [String], default: [] },
    skills: { type: [String], default: [] },
    domains: { type: [String], default: [] },
    bio: { type: String, default: "", trim: true },
    sourceUrl: { type: String, default: "", trim: true },
    notes: { type: String, default: "", trim: true },

    // Optional email-finder metadata filled manually by the user (no real email stored).
    knownEmailPattern: {
      type: String,
      enum: [...EMAIL_PATTERN_VALUES, "", null],
      default: ""
    },
    publicEmailSourceUrl: { type: String, default: "", trim: true },

    // Reminder label for placeholder seed records ("REPLACE WITH REAL PUBLIC DATA").
    comment: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Contact", contactSchema);
module.exports.EMAIL_PATTERN_VALUES = EMAIL_PATTERN_VALUES;
