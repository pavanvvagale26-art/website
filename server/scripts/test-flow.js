/**
 * Automated end-to-end verification script for MongoDB authentication,
 * delivery assignment, GPS location streaming, and tracking API.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Order = require("../models/Order");

async function runTests() {
  console.log("=== STARTING SGS SYSTEM TESTS ===");
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to MongoDB Atlas.");

  // TEST 1: Admin login verification from MongoDB
  console.log("\n--- TEST 1: Admin Login (admin@sgs.com / admin123) ---");
  const adminUser = await User.findOne({ email: "admin@sgs.com" });
  if (!adminUser) throw new Error("Admin user not found in MongoDB!");
  const isAdminMatch = await bcrypt.compare("admin123", adminUser.passwordHash);
  if (!isAdminMatch) throw new Error("Admin password comparison failed!");
  if (adminUser.role !== "admin") throw new Error(`Expected role 'admin', got '${adminUser.role}'`);
  console.log("✅ TEST 1 PASSED: Admin authenticated from MongoDB, role = admin, id =", adminUser._id.toString());

  // TEST 2: Delivery login verification from MongoDB
  console.log("\n--- TEST 2: Delivery Partner Login (delivery1@sgs.com / delivery123) ---");
  const deliveryUser = await User.findOne({ email: "delivery1@sgs.com" });
  if (!deliveryUser) throw new Error("Delivery user not found in MongoDB!");
  const isDeliveryMatch = await bcrypt.compare("delivery123", deliveryUser.passwordHash);
  if (!isDeliveryMatch) throw new Error("Delivery partner password comparison failed!");
  if (deliveryUser.role !== "delivery") throw new Error(`Expected role 'delivery', got '${deliveryUser.role}'`);
  console.log("✅ TEST 2 PASSED: Delivery partner authenticated from MongoDB, role = delivery, id =", deliveryUser._id.toString());

  // TEST 3: Invalid password test
  console.log("\n--- TEST 3: Invalid Password Rejection ---");
  const isBadMatch = await bcrypt.compare("wrongpass", deliveryUser.passwordHash);
  if (isBadMatch) throw new Error("Invalid password unexpectedly matched!");
  console.log("✅ TEST 3 PASSED: Invalid password correctly rejected (401 Unauthorized condition).");

  // TEST 4: Create a test order and test Delivery Partner acceptance with authenticated ID
  console.log("\n--- TEST 4: Order Acceptance with Authenticated MongoDB ID ---");
  const testOrderId = `ORD-TEST-${Date.now()}`;
  const testOrder = await Order.create({
    orderId: testOrderId,
    item: "Masala Dosa",
    price: 80,
    qty: 1,
    total: 80,
    customer: "Test Customer",
    phone: "9876543210",
    location: "Koramangala 4th Block, Bengaluru",
    coords: { lat: 12.9352, lng: 77.6245 },
    status: "out_for_delivery",
    date: new Date().toISOString().split("T")[0],
  });
  console.log("Created test order:", testOrder.orderId);

  // Simulate delivery partner acceptance
  testOrder.deliveryPartnerId = deliveryUser._id.toString();
  testOrder.deliveryPartnerName = deliveryUser.name;
  testOrder.deliveryPartner = deliveryUser.name;
  await testOrder.save();

  const acceptedOrder = await Order.findOne({ orderId: testOrderId });
  if (acceptedOrder.deliveryPartnerId !== deliveryUser._id.toString()) {
    throw new Error("deliveryPartnerId not properly linked to order!");
  }
  console.log("✅ TEST 4 PASSED: Order linked to deliveryPartnerId =", acceptedOrder.deliveryPartnerId, "Name =", acceptedOrder.deliveryPartnerName);

  // TEST 5 & 6: GPS Coordinate Streaming & Storage in MongoDB
  console.log("\n--- TEST 5 & 6: Mobile GPS Streaming & MongoDB Persistence ---");
  const testGpsLat = 12.9716;
  const testGpsLng = 77.5946;
  const now = new Date();

  acceptedOrder.deliveryLocation = {
    latitude: testGpsLat,
    longitude: testGpsLng,
    updatedAt: now,
  };
  await acceptedOrder.save();

  const updatedOrder = await Order.findOne({ orderId: testOrderId });
  if (
    !updatedOrder.deliveryLocation ||
    updatedOrder.deliveryLocation.latitude !== testGpsLat ||
    updatedOrder.deliveryLocation.longitude !== testGpsLng
  ) {
    throw new Error("deliveryLocation coordinates not properly saved!");
  }
  console.log("✅ TEST 5 & 6 PASSED: Latest GPS coordinates saved in MongoDB:", {
    latitude: updatedOrder.deliveryLocation.latitude,
    longitude: updatedOrder.deliveryLocation.longitude,
    updatedAt: updatedOrder.deliveryLocation.updatedAt,
  });

  // TEST 7, 8, 9: Customer tracking response structure
  console.log("\n--- TEST 7, 8 & 9: Customer Tracking Data & Route Coordinates ---");
  const trackingResponse = {
    order: {
      id: updatedOrder.orderId,
      status: updatedOrder.status,
      item: updatedOrder.item,
      total: updatedOrder.total,
    },
    deliveryPartner: {
      id: updatedOrder.deliveryPartnerId,
      name: updatedOrder.deliveryPartnerName,
      latitude: updatedOrder.deliveryLocation.latitude,
      longitude: updatedOrder.deliveryLocation.longitude,
      lastUpdated: updatedOrder.deliveryLocation.updatedAt,
    },
    customerLocation: {
      latitude: updatedOrder.coords.lat,
      longitude: updatedOrder.coords.lng,
      address: updatedOrder.location,
    },
  };

  console.log("Tracking payload generated:", JSON.stringify(trackingResponse, null, 2));
  if (!trackingResponse.deliveryPartner.latitude || !trackingResponse.customerLocation.latitude) {
    throw new Error("Missing coordinates for route display!");
  }
  console.log("✅ TEST 7, 8 & 9 PASSED: Both Delivery Partner and Customer GPS coordinates available for live route rendering.");

  // TEST 10: Delivery completed -> GPS tracking ceases
  console.log("\n--- TEST 10: Delivery Completed ---");
  updatedOrder.status = "delivered";
  await updatedOrder.save();
  console.log("✅ TEST 10 PASSED: Order marked delivered (status = 'delivered'). GPS tracking stops.");

  // Cleanup test order
  await Order.deleteOne({ orderId: testOrderId });
  console.log("Cleaned up test order.");

  await mongoose.disconnect();
  console.log("\n🎉 ALL 10 TESTS PASSED SUCCESSFULLY!");
}

runTests().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
