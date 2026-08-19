/**
 * Seed script for Admin and Delivery Partner accounts in MongoDB.
 *
 * Usage:
 *   node server/scripts/seed-users.js
 */

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../models/User");

const DEFAULT_USERS = [
  // ── Admin Accounts ──
  {
    name: "Admin",
    email: "admin@sgs.com",
    role: "admin",
    password: "admin123",
  },
  {
    name: "Admin 2",
    email: "admin2@sgs.com",
    role: "admin",
    password: "admin123",
  },
  {
    name: "Pavan",
    email: "pavan@sgs.com",
    role: "admin",
    password: "pavan123",
  },
  // ── Delivery Partner Accounts ──
  {
    name: "Delivery Partner 1",
    email: "delivery1@sgs.com",
    role: "delivery",
    password: "delivery123",
  },
  {
    name: "Delivery Partner 2",
    email: "delivery2@sgs.com",
    role: "delivery",
    password: "delivery123",
  },
  {
    name: "Delivery Partner 3",
    email: "delivery3@sgs.com",
    role: "delivery",
    password: "delivery123",
  },
  {
    name: "Delivery Partner 4",
    email: "delivery4@sgs.com",
    role: "delivery",
    password: "delivery123",
  },
];

/**
 * Seeds default accounts into MongoDB if they do not already exist.
 * Idempotent and does not overwrite existing account passwords.
 */
async function seedUsers() {
  let createdCount = 0;
  let existingCount = 0;

  for (const account of DEFAULT_USERS) {
    const normalizedEmail = account.email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
      existingCount++;
      // If the existing user is missing role or passwordHash, ensure it is set
      let modified = false;
      if (existing.role !== account.role) {
        existing.role = account.role;
        modified = true;
      }
      if (!existing.passwordHash && !existing.password) {
        const salt = await bcrypt.genSalt(12);
        existing.passwordHash = await bcrypt.hash(account.password, salt);
        modified = true;
      }
      if (modified) {
        await existing.save();
        console.log(`  🔄  Updated account config: ${normalizedEmail} (${account.role})`);
      } else {
        console.log(`  ⏭️  Account exists: ${normalizedEmail} (${existing.role})`);
      }
    } else {
      const salt = await bcrypt.genSalt(12);
      const passwordHash = await bcrypt.hash(account.password, salt);

      await User.create({
        name: account.name,
        email: normalizedEmail,
        passwordHash,
        role: account.role,
        provider: "local",
      });
      createdCount++;
      console.log(`  ✅  Created account: ${normalizedEmail} (${account.role})`);
    }
  }

  return { createdCount, existingCount };
}

// If run directly from command line:
if (require.main === module) {
  (async () => {
    try {
      if (!process.env.MONGODB_URI) {
        console.error("❌  MONGODB_URI not set in .env");
        process.exit(1);
      }

      console.log("Connecting to MongoDB Atlas...");
      await mongoose.connect(process.env.MONGODB_URI);
      console.log("Connected to MongoDB Atlas.");

      console.log("\n🌱  Seeding Admin & Delivery Partner accounts...");
      const result = await seedUsers();
      console.log(`\n🎉  Seeding complete: ${result.createdCount} created, ${result.existingCount} already existed.`);

      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error("❌  Seeding failed:", err);
      process.exit(1);
    }
  })();
}

module.exports = { seedUsers, DEFAULT_USERS };
