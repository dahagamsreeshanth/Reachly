const mongoose = require("mongoose");

const OUTREACH_STATUSES = ["drafted", "sent", "replied", "no_reply"];

/**
 * Outreach schema tracks cold-email drafts and test sends for a contact.
 * Stores contactId as the Contact string id so tracker joins remain simple and readable.
 */
const outreachSchema = new mongoose.Schema({
  contactId: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
  body: { type: String, required: true },
  status: {
    type: String,
    enum: OUTREACH_STATUSES,
    default: "drafted"
  },
  createdAt: { type: Date, default: Date.now },
  sentAt: { type: Date, default: null },
  notes: { type: String, default: "", trim: true }
});

module.exports = mongoose.model("Outreach", outreachSchema);
module.exports.OUTREACH_STATUSES = OUTREACH_STATUSES;
