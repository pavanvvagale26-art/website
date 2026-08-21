require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const { seedUsers } = require("./seed-users");
const Order = require("../models/Order");

async function run() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to DB.");

    await seedUsers();

    const r1 = await Order.updateMany(
      { deliveryPartner: { $regex: /Delivery Partner 1/i } },
      { $set: { deliveryPartner: "Pavan Vagale", deliveryPartnerName: "Pavan Vagale", deliveryPartnerPhone: "8431656808" } }
    );
    const r2 = await Order.updateMany(
      { deliveryPartner: { $regex: /Delivery Partner 2/i } },
      { $set: { deliveryPartner: "Ramesh Kumar", deliveryPartnerName: "Ramesh Kumar", deliveryPartnerPhone: "9845123456" } }
    );
    const r3 = await Order.updateMany(
      { assignedTo: { $regex: /Delivery Partner 1/i } },
      { $set: { assignedTo: "Pavan Vagale" } }
    );

    console.log(`Updated ${r1.modifiedCount + r2.modifiedCount} orders, ${r3.modifiedCount} assigned.`);
    await mongoose.disconnect();
    console.log("Done.");
  } catch (err) {
    console.error("Migration error:", err.message);
    process.exit(1);
  }
}

run();
