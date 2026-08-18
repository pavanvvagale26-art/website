/**
 * routes/gallery.js — Gallery CRUD API routes
 *
 * Public:  GET /api/gallery        — returns all gallery images
 * Admin:   POST /api/gallery       — add new gallery image
 *          DELETE /api/gallery/:id — remove gallery image
 */

const express = require("express");
const router = express.Router();
const GalleryItem = require("../models/GalleryItem");
const authMiddleware = require("../middleware/authMiddleware");
const requireRole = require("../middleware/roleMiddleware");

// Seed data fallback if DB has no gallery items
const defaultGallery = Array.from({ length: 16 }, (_, i) => ({
  galleryId: `g${i + 1}`,
  src: `/gallery/img${i + 1}.jpg`,
  caption: "",
  dateAdded: "2025-01-01",
}));

// ── GET /api/gallery ────────────────────────────────────────────────────────
// Public — returns all gallery images
router.get("/", async (req, res) => {
  try {
    let items = await GalleryItem.find()
      .select("-__v")
      .sort({ createdAt: 1 })
      .lean();

    // Auto-seed default gallery images if DB is empty
    if (items.length === 0) {
      try {
        await GalleryItem.insertMany(defaultGallery);
        items = await GalleryItem.find()
          .select("-__v")
          .sort({ createdAt: 1 })
          .lean();
      } catch (seedErr) {
        console.warn("Gallery auto-seed warning:", seedErr.message);
        items = defaultGallery;
      }
    }

    const formatted = items.map((item) => ({
      id: item.galleryId || item.id,
      src: item.src,
      caption: item.caption || "",
      dateAdded: item.dateAdded || "2025-01-01",
    }));

    res.json(formatted);
  } catch (err) {
    console.error("GET /api/gallery error:", err.message);
    res.status(500).json({ error: "Failed to fetch gallery images" });
  }
});

// ── POST /api/gallery ───────────────────────────────────────────────────────
// Admin only — add a new gallery image
router.post("/", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { src, caption } = req.body;

    if (!src || typeof src !== "string" || src.trim().length === 0) {
      return res.status(400).json({ error: "Image source (src) is required" });
    }

    const item = await GalleryItem.create({
      galleryId: `g-${Date.now()}`,
      src: src.trim(),
      caption: (caption || "").toString().trim().slice(0, 500),
      dateAdded: new Date().toISOString().split("T")[0],
    });

    console.log(`[SECURITY] ADMIN_ADD_GALLERY_IMAGE id=${item.galleryId} by=${req.user.id}`);

    res.status(201).json({
      id: item.galleryId,
      src: item.src,
      caption: item.caption,
      dateAdded: item.dateAdded,
    });
  } catch (err) {
    console.error("POST /api/gallery error:", err.message);
    res.status(500).json({ error: "Failed to add gallery image" });
  }
});

// ── DELETE /api/gallery/:id ─────────────────────────────────────────────────
// Admin only — delete a gallery image
router.delete("/:id", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { id } = req.params;

    const item = await GalleryItem.findOneAndDelete({ galleryId: id });

    if (!item) {
      return res.status(404).json({ error: "Gallery image not found" });
    }

    console.log(`[SECURITY] ADMIN_REMOVE_GALLERY_IMAGE id=${id} by=${req.user.id}`);

    res.json({ success: true, message: "Gallery image removed" });
  } catch (err) {
    console.error("DELETE /api/gallery/:id error:", err.message);
    res.status(500).json({ error: "Failed to remove gallery image" });
  }
});

module.exports = router;
