const express = require("express");
const cors = require("cors");
const env = require("./utils/env");
const { connectDB, getDbStatusLabel } = require("./utils/db");
const { seedIfEmpty } = require("./utils/seed");
const Startup = require("./models/Startup");
const Contact = require("./models/Contact");

const profileRoutes = require("./routes/profile");
const matchesRoutes = require("./routes/matches");
const contactsRoutes = require("./routes/contacts");
const emailRoutes = require("./routes/email");
const outreachRoutes = require("./routes/outreach");
const emailFinderRoutes = require("./routes/emailFinder");

const app = express();

// Allow requests from the React frontend (Vite dev server locally, Vercel in production).
app.use(
  cors({
    origin: env.clientUrl,
    credentials: false
  })
);

// Parse incoming JSON request bodies.
app.use(express.json({ limit: "2mb" }));

/**
 * Health check endpoint used to verify Express, env config, and MongoDB status.
 * Intentionally never exposes secret values like MONGODB_URI or SMTP_PASS.
 */
app.get("/api/health", async (_req, res, next) => {
  try {
    const dbStatus = getDbStatusLabel();
    let counts = { startups: 0, contacts: 0 };

    if (dbStatus === "connected") {
      const [startups, contacts] = await Promise.all([
        Startup.countDocuments(),
        Contact.countDocuments()
      ]);
      counts = { startups, contacts };
    }

    res.json({
      ok: dbStatus === "connected",
      dbStatus,
      counts,
      config: {
        useLlm: env.useLlm,
        hasTestRecipient: Boolean(
          env.testRecipient && env.testRecipient !== "your-own-email@example.com"
        )
      }
    });
  } catch (err) {
    next(err);
  }
});

// Mount API route modules
app.use("/api/profile", profileRoutes);
app.use("/api/matches", matchesRoutes);
app.use("/api/contacts", contactsRoutes);
app.use("/api/email", emailRoutes);
app.use("/api/outreach", outreachRoutes);
app.use("/api/email-finder", emailFinderRoutes);

// Fallback 404 handler for unknown API routes.
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

// Centralized Express error handler (also normalizes Multer upload errors to 400).
app.use((err, _req, res, _next) => {
  console.error("Server error:", err.message);
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "Uploaded PDF exceeds the 5MB size limit." });
  }
  const status = err.status || 500;
  res.status(status).json({ error: err.message || "Internal server error" });
});

/**
 * Connect to MongoDB before opening the HTTP port so requests never hit an uninitialized DB.
 */
async function startServer() {
  try {
    await connectDB();
    await seedIfEmpty();
    app.listen(env.port, () => {
      console.log(`Server listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
}

startServer();
