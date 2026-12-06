const mongoose = require("mongoose");

/**
 * UserProfile schema stores the applicant's extracted and user-edited background.
 * For a single-user take-home tool without auth, we store and update the latest profile document.
 */
const userProfileSchema = new mongoose.Schema(
  {
    name: { type: String, default: "", trim: true },
    college: { type: String, default: "", trim: true },
    degree: { type: String, default: "", trim: true },
    gradYear: { type: String, default: "", trim: true },
    pastCompanies: { type: [String], default: [] },
    skills: { type: [String], default: [] },
    interests: { type: [String], default: [] },
    city: { type: String, default: "", trim: true },
    rawText: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("UserProfile", userProfileSchema);
