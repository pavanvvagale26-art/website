const mongoose = require("mongoose");

const galleryItemSchema = new mongoose.Schema(
  {
    galleryId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    src: {
      type: String,
      required: [true, "Image source (src) is required"],
      trim: true,
    },
    caption: {
      type: String,
      trim: true,
      default: "",
      maxlength: [500, "Caption must be <= 500 characters"],
    },
    dateAdded: {
      type: String,
      default: () => new Date().toISOString().split("T")[0],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("GalleryItem", galleryItemSchema);
