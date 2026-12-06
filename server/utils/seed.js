const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { connectDB } = require("./db");
const Startup = require("../models/Startup");
const Contact = require("../models/Contact");

/**
 * Reads /data/startups.json and seeds the Startups and Contacts collections.
 *
 * Design decision:
 * We replace Startups and Contacts on each seed run so that when you edit
 * data/startups.json by hand (e.g. replacing placeholders with real public data),
 * re-running `npm run seed` produces an exact, clean sync.
 * UserProfile and Outreach documents are intentionally preserved.
 */
async function runSeed() {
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

  await connectDB();

  await Startup.deleteMany({});
  await Contact.deleteMany({});

  const insertedStartups = startups.length > 0 ? await Startup.insertMany(startups) : [];
  const insertedContacts = contacts.length > 0 ? await Contact.insertMany(contacts) : [];

  console.log(`Seeded ${insertedStartups.length} startups and ${insertedContacts.length} contacts.`);
}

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
