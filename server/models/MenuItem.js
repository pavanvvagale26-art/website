const mongoose = require("mongoose");

const menuItemSchema = new mongoose.Schema(
  {
    menuId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, "Item name is required"],
      trim: true,
      maxlength: [200, "Name must be <= 200 characters"],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price must be a non-negative number"],
      max: [100000, "Price cannot exceed ₹100,000"],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: ["brunch", "evening", "beverages"],
    },
    desc: {
      type: String,
      trim: true,
      default: "",
      maxlength: [1000, "Description must be <= 1000 characters"],
    },
    img: {
      type: String,
      trim: true,
      default: "",
    },
    available: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for fast lookups
menuItemSchema.index({ name: 1 });
menuItemSchema.index({ available: 1, category: 1 });

module.exports = mongoose.model("MenuItem", menuItemSchema);
