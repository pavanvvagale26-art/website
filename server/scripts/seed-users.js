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
    name: "Pavan Vagale",
    email: "delivery1@sgs.com",
    role: "delivery",
    phone: "8431656808",
    password: "delivery123",
  },
  {
    name: "Ramesh Kumar",
    email: "delivery2@sgs.com",
    role: "delivery",
    phone: "9845123456",
    password: "delivery123",
  },
  {
    name: "Suresh Rao",
    email: "delivery3@sgs.com",
    role: "delivery",
    phone: "9886234567",
    password: "delivery123",
  },
  {
    name: "Mahesh Patil",
    email: "delivery4@sgs.com",
    role: "delivery",
    phone: "9900345678",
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
      let modified = false;
      if (existing.role !== account.role) {
        existing.role = account.role;
        modified = true;
      }
      // Replace generic "Delivery Partner 1/2/3/4" names with real names
      if (existing.name && existing.name.startsWith("Delivery Partner")) {
        existing.name = account.name;
        if (account.phone) existing.phone = account.phone;
        modified = true;
      }
      if (!existing.phone && account.phone) {
        existing.phone = account.phone;
        modified = true;
      }
      if (!existing.passwordHash && !existing.password) {
        const salt = await bcrypt.genSalt(12);
        existing.passwordHash = await bcrypt.hash(account.password, salt);
        modified = true;
      }
      if (modified) {
        await existing.save();
        console.log(`  🔄  Updated account config: ${normalizedEmail} (${existing.name})`);
      } else {
        console.log(`  ⏭️  Account exists: ${normalizedEmail} (${existing.name})`);
      }
    } else {
      const salt = await bcrypt.genSalt(12);
      const passwordHash = await bcrypt.hash(account.password, salt);

      await User.create({
        name: account.name,
        email: normalizedEmail,
        phone: account.phone || "",
        passwordHash,
        role: account.role,
        provider: "local",
      });
      createdCount++;
      console.log(`  ✅  Created account: ${normalizedEmail} (${account.name})`);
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
