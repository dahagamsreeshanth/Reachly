const path = require("path");
const dotenv = require("dotenv");

// Load environment variables from the project root .env file first.
// Keeping .env at the repo root makes local setup straightforward for both server and scripts.
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

// Also allow a server/.env file to override or supply values if deployed standalone (e.g. Render).
dotenv.config({ path: path.resolve(__dirname, "../.env") });

/**
 * Centralized environment configuration.
 * All parts of the backend import this object instead of reading process.env directly,
 * which makes defaults and safety rules easy to audit in one place.
 */
const env = {
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  mongodbUri: process.env.MONGODB_URI || "",

  // Hard safety constraint: test emails are ONLY sent to this address.
  testRecipient: (process.env.TEST_RECIPIENT || "").trim(),

  // SMTP configuration for Nodemailer (used in Step 5).
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || "outreach-tool@example.com",

  // Optional local Ollama polishing. Must remain off (false) unless explicitly enabled.
  useLlm: String(process.env.USE_LLM || "false").toLowerCase() === "true",
  ollamaUrl: (process.env.OLLAMA_URL || "http://localhost:11434").replace(/\/$/, ""),
  ollamaModel: process.env.OLLAMA_MODEL || "llama3.2"
};

module.exports = env;
