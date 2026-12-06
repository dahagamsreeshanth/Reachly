const mongoose = require("mongoose");
const env = require("./env");

/**
 * Connects Mongoose to MongoDB Atlas (or a local MongoDB instance).
 * Fails loudly with an actionable message if MONGODB_URI is missing or still a placeholder.
 */
async function connectDB() {
  if (
    !env.mongodbUri ||
    env.mongodbUri.includes("<username>") ||
    env.mongodbUri.includes("<password>") ||
    env.mongodbUri.includes("<db_password>")
  ) {
    throw new Error(
      "MONGODB_URI is missing or still contains placeholder values. " +
        "Copy .env.example to .env and set a valid MongoDB Atlas (or local) connection string."
    );
  }

  // Mongoose 8 enables strictQuery=true by default, ignoring unknown query fields cleanly.
  await mongoose.connect(env.mongodbUri);
  console.log(`Connected to MongoDB: ${mongoose.connection.name}`);
}

/**
 * Maps Mongoose numeric readyState to a readable string for health checks.
 */
function getDbStatusLabel() {
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting"
  };
  return states[mongoose.connection.readyState] || "unknown";
}

module.exports = { connectDB, getDbStatusLabel };
