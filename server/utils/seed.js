const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { connectDB } = require("./db");
const Startup = require("../models/Startup");
const Contact = require("../models/Contact");

function loadSeedData() {
  const seedPath = path.resolve(__dirname, "../../data/startups.json");

  if (!fs.existsSync(seedPath)) {
    throw new Error(`Seed file not found at: ${seedPath}`);
  }

  const rawJson = fs.readFileSync(seedPath, "utf-8");
  const data = JSON.parse(rawJson);

  const startups = Array.isArray(data.startups) ? data.startups : [];
  const contacts = Array.isArray(data.contacts) ? data.contacts : [];

  if (startups.length === 0 && contacts.length === 0) {
    throw new Error("Seed file contains no startups or contacts.");
  }

  return { startups, contacts };
}

/**
 * Replaces Startups and Contacts collections from /data/startups.json.
 * UserProfile and Outreach documents are intentionally preserved.
 */
async function runSeed() {
  const { startups, contacts } = loadSeedData();

  if (mongoose.connection.readyState !== 1) {
    await connectDB();
  }

  await Startup.deleteMany({});
  await Contact.deleteMany({});

  const insertedStartups = startups.length > 0 ? await Startup.insertMany(startups) : [];
  const insertedContacts = contacts.length > 0 ? await Contact.insertMany(contacts) : [];

  console.log(`Seeded ${insertedStartups.length} startups and ${insertedContacts.length} contacts.`);
}

/**
 * Auto-seeds on first server boot if the database is empty so fresh forks work immediately.
 */
async function seedIfEmpty() {
  const [startupCount, contactCount] = await Promise.all([
    Startup.countDocuments(),
    Contact.countDocuments()
  ]);

  if (startupCount === 0 && contactCount === 0) {
    console.log("Empty database detected — auto-seeding from data/startups.json...");
    await runSeed();
  }
}

if (require.main === module) {
  runSeed()
    .then(async () => {
      await mongoose.connection.close();
      console.log("Seed complete. Database connection closed.");
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Seed failed:", err.message);
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
      }
      process.exit(1);
    });
}

module.exports = { runSeed, seedIfEmpty };
