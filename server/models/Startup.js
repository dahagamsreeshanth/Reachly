const mongoose = require("mongoose");

/**
 * Startup schema represents an Indian startup in the curated JSON seed dataset.
 * Kept separate from Contact so multiple founders/team members can belong to one company.
 */
const startupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    domain: { type: String, required: true, unique: true, trim: true, lowercase: true },
    sector: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    whyInteresting: { type: String, default: "", trim: true },
    comment: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Startup", startupSchema);
