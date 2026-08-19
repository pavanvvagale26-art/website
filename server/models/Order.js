const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    // Link to authenticated user — used for IDOR protection
    userId: {
      type: String,
      index: true,
      default: null,
    },
    item: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    qty: {
      type: Number,
      required: true,
      default: 1,
    },
    total: {
      type: Number,
      required: true,
    },
    img: {
      type: String,
    },
    // Multi-item orders: array of individual items in this order
    items: [
      {
        name: { type: String },
        price: { type: Number },
        qty: { type: Number },
        total: { type: Number },
        img: { type: String },
      },
    ],
    customer: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      required: true,
    },
    email: {
      type: String,
    },
    location: {
      type: String,
    },
    deliveryInstructions: {
      type: String,
      default: "",
    },
    coords: {
      lat: Number,
      lng: Number,
    },
    paymentMethod: {
      type: String,
      enum: ["cod", "upi", "qr", "razorpay"],
      default: "cod",
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "preparing", "out_for_delivery", "delivered", "cancelled"],
      default: "pending",
    },
    deliveryPartner: {
      type: String,
      default: null,
    },
    deliveryPartnerId: {
      type: String,
      default: null,
      index: true,
    },
    deliveryPartnerName: {
      type: String,
      default: null,
    },
    deliveryPartnerPhone: {
      type: String,
      default: null,
    },
    deliveryLocation: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
    },
    rejectedBy: {
      type: [String],
      default: [],
    },
    assignedTo: {
      type: String,
      default: null,
    },
    date: {
      type: String,
    },
    // Payment-specific fields
    paymentReceived: {
      type: Boolean,
      default: false,
    },
    paymentReferenceNumber: {
      type: String,
    },
    codPaymentReceived: {
      type: Boolean,
    },
    codCollectionMethod: {
      type: String,
    },
    // Razorpay payment IDs for idempotency and audit trail
    razorpayOrderId: {
      type: String,
      default: null,
    },
    razorpayPaymentId: {
      type: String,
      default: null,
      sparse: true,
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt automatically
  }
);

module.exports = mongoose.model("Order", orderSchema);
