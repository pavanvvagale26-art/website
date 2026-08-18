/**
 * routes/menu.js â€” Menu CRUD API routes
 *
 * Public:  GET /api/menu   â€” returns all available menu items
 * Admin:   POST /api/menu        â€” add new item
 *          PATCH /api/menu/:id   â€” edit item
 *          DELETE /api/menu/:id  â€” remove item
 */

const express = require("express");
const router = express.Router();
const MenuItem = require("../models/MenuItem");
const authMiddleware = require("../middleware/authMiddleware");
const requireRole = require("../middleware/roleMiddleware");

// Input validation helper
function validateMenuItemBody(body) {
  const { name, price, category } = body;
  const errors = [];
  if (!name || typeof name !== "string" || name.trim().length === 0) errors.push("name is required");
  if (name && name.trim().length > 200) errors.push("name must be <= 200 characters");
  const numPrice = Number(price);
  if (price === undefined || price === null || isNaN(numPrice) || numPrice < 0) errors.push("price must be a non-negative number");
  if (numPrice > 100000) errors.push("price exceeds maximum allowed (₹100,000)");
  const VALID_CATEGORIES = ["brunch", "evening", "beverages"];
  if (!category || !VALID_CATEGORIES.includes(category)) errors.push("category must be brunch, evening, or beverages");
  return errors;
}

// Initial menu data for auto-seeding if DB is empty
const defaultMenuItems = [
  { menuId: "b1", name: "Chicken Palav", price: 180, category: "brunch", desc: "[3 Pieces]. SGS signature Chicken Palav served with half egg, onion cucumber salad, and lime.", img: "/menu/chicken-palav.jpg", available: true },
  { menuId: "b2", name: "Mutton Palav", price: 220, category: "brunch", desc: "Served with three tender mutton pieces, half-boiled egg, fresh onion and cucumber salad, and a slice of lime for added flavor.", img: "/menu/mutton.jpg", available: true },
  { menuId: "b3", name: "Plain Palav", price: 150, category: "brunch", desc: "Served with half egg, onion cucumber salad, and lime.", img: "/menu/plain-palav.jpg", available: true },
  { menuId: "b4", name: "Extra Chicken Pieces", price: 120, category: "brunch", desc: "3 pieces with lemon & onion.", img: "/menu/extra.jpg", available: true },
  { menuId: "b5", name: "Extra Boiled Egg", price: 35, category: "brunch", desc: "Fresh half boiled egg.", img: "/menu/egg.jpg", available: true },
  { menuId: "e1", name: "Chicken Kshatriya (5 pcs)", price: 270, category: "evening", desc: "Spicy special chicken preparation.", img: "/menu/kshatriya.jpg", available: true },
  { menuId: "e2", name: "Chicken Kabab (5 pcs)", price: 240, category: "evening", desc: "Authentic south Indian kabab, marinated with tender spices and permitted ingredients, Master piece of gundu pulav.", img: "/menu/sgs-chicken-kebab.jpg", available: true },
  { menuId: "e3", name: "Chilly Chicken (5 pcs)", price: 260, category: "evening", desc: "Special chilly chicken.", img: "/menu/chilly.jpg", available: true },
  { menuId: "e4", name: "Pepper Chicken (5 pcs)", price: 250, category: "evening", desc: "Spicy pepper chicken pieces.", img: "/menu/pep.jpg", available: true },
  { menuId: "e5", name: "Kabab Donne Palav", price: 299, category: "evening", desc: "Plain palav/biriyani rice served with juicy kebab [3 pieces], half egg, lime and raita.", img: "/menu/kabab-donne-palav.jpg", available: true },
  { menuId: "e6", name: "Kshatriya Donne Palav", price: 329, category: "evening", desc: "Plain pulao/biryani rice served with juicy Kshatriya kebab [3 pieces], half egg, lime and raita.", img: "/menu/kshatriya-donne-palav-combo.jpg", available: true },
  { menuId: "e7", name: "Pepper Chicken Donne Palav", price: 320, category: "evening", desc: "Pepper chicken with donne palav.", img: "/menu/pepper.jpg", available: true },
  { menuId: "bev1", name: "Coke (200 ml)", price: 40, category: "beverages", img: "/menu/coke.jpg", available: true },
  { menuId: "bev2", name: "Limca (200 ml)", price: 40, category: "beverages", img: "/menu/limca.jpg", available: true },
  { menuId: "bev3", name: "Sprite (200 ml)", price: 40, category: "beverages", img: "/menu/sprite.jpg", available: true },
  { menuId: "bev4", name: "Thums Up (200 ml)", price: 40, category: "beverages", img: "/menu/thumbs.jpg", available: true },
  { menuId: "bev5", name: "Mineral Water (1 Litre)", price: 25, category: "beverages", img: "/menu/water.jpg", available: true },
];

// â”€â”€ GET /api/menu â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Public â€” returns all available menu items grouped by category
router.get("/", async (req, res) => {
  try {
    let items = await MenuItem.find({ available: true })
      .select("-__v")
      .sort({ category: 1, createdAt: 1 })
      .lean();

    // Auto-seed default menu if DB has no items
    if (items.length === 0) {
      try {
        await MenuItem.insertMany(defaultMenuItems);
        items = await MenuItem.find({ available: true })
          .select("-__v")
          .sort({ category: 1, createdAt: 1 })
          .lean();
      } catch (seedErr) {
        console.warn("Menu auto-seed warning:", seedErr.message);
      }
    }

    // Group by category
    const grouped = { brunch: [], evening: [], beverages: [] };
    for (const item of items) {
      if (grouped[item.category]) {
        grouped[item.category].push({
          id: item.menuId,
          name: item.name,
          price: item.price,
          desc: item.desc || "",
          img: item.img || "",
          category: item.category,
        });
      }
    }

    res.json(grouped);
  } catch (err) {
    console.error("GET /api/menu error:", err.message);
    res.status(500).json({ error: "Failed to fetch menu" });
  }
});

// ── POST /api/menu ─────────────────────────────────────────────────────────
// Admin only — add a new menu item
router.post("/", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { name, price, category, desc, img } = req.body;

    const errors = validateMenuItemBody(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join("; ") });
    }

    // Check if an existing item with this name already exists
    const existing = await MenuItem.findOne({ name: name.trim() });
    if (existing) {
      existing.price = parseFloat(price);
      existing.category = category;
      existing.desc = (desc || "").toString().trim().slice(0, 1000);
      if (img) existing.img = img.toString();
      existing.available = true;
      await existing.save();

      console.log(`[SECURITY] ADMIN_UPDATE_MENU_ITEM name=${existing.name} price=${existing.price} by=${req.user.id}`);

      return res.status(200).json({
        id: existing.menuId,
        name: existing.name,
        price: existing.price,
        category: existing.category,
        desc: existing.desc,
        img: existing.img,
      });
    }

    const item = await MenuItem.create({
      menuId: `custom-${Date.now()}`,
      name: name.trim().slice(0, 200),
      price: parseFloat(price),
      category,
      desc: (desc || "").toString().trim().slice(0, 1000),
      img: (img || "").toString(),
      available: true,
    });

    console.log(`[SECURITY] ADMIN_ADD_MENU_ITEM name=${item.name} price=${item.price} by=${req.user.id}`);

    res.status(201).json({
      id: item.menuId,
      name: item.name,
      price: item.price,
      category: item.category,
      desc: item.desc,
      img: item.img,
    });
  } catch (err) {
    console.error("POST /api/menu error:", err.message);
    res.status(500).json({ error: "Failed to add menu item" });
  }
});

// â”€â”€ PATCH /api/menu/:id â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Admin only â€” edit an existing menu item
router.patch("/:id", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, price, category, desc, img, available } = req.body;

    // Build a sanitized update â€” only allowed fields
    const updates = {};
    if (name !== undefined) updates.name = name.toString().trim().slice(0, 200);
    if (price !== undefined) {
      const p = parseFloat(price);
      if (isNaN(p) || p < 0 || p > 100000) {
        return res.status(400).json({ error: "Invalid price value" });
      }
      updates.price = p;
    }
    if (category !== undefined) {
      if (!["brunch", "evening", "beverages"].includes(category)) {
        return res.status(400).json({ error: "Invalid category" });
      }
      updates.category = category;
    }
    if (desc !== undefined) updates.desc = desc.toString().trim().slice(0, 1000);
    if (img !== undefined) updates.img = img.toString().slice(0, 500);
    if (available !== undefined) updates.available = Boolean(available);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    const item = await MenuItem.findOneAndUpdate(
      { menuId: id },
      { $set: updates },
      { returnDocument: "after", lean: true }
    );

    if (!item) return res.status(404).json({ error: "Menu item not found" });

    console.log(`[SECURITY] ADMIN_EDIT_MENU_ITEM id=${id} by=${req.user.id}`);

    res.json({
      id: item.menuId,
      name: item.name,
      price: item.price,
      category: item.category,
      desc: item.desc,
      img: item.img,
      available: item.available,
    });
  } catch (err) {
    console.error("PATCH /api/menu/:id error:", err.message);
    res.status(500).json({ error: "Failed to update menu item" });
  }
});

// â”€â”€ DELETE /api/menu/:id â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Admin only â€” mark item as unavailable (soft delete)
router.delete("/:id", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { id } = req.params;

    const item = await MenuItem.findOneAndUpdate(
      { menuId: id },
      { $set: { available: false } },
      { returnDocument: "after", lean: true }
    );

    if (!item) return res.status(404).json({ error: "Menu item not found" });

    console.log(`[SECURITY] ADMIN_REMOVE_MENU_ITEM id=${id} name=${item.name} by=${req.user.id}`);

    res.json({ success: true, message: `"${item.name}" removed from menu` });
  } catch (err) {
    console.error("DELETE /api/menu/:id error:", err.message);
    res.status(500).json({ error: "Failed to remove menu item" });
  }
});

module.exports = router;
