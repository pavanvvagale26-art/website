require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const crypto = require("crypto");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const Order = require("./models/Order");
const authRoutes = require("./routes/auth");
const menuRoutes = require("./routes/menu");
const galleryRoutes = require("./routes/gallery");
const authMiddleware = require("./middleware/authMiddleware");
const requireRole = require("./middleware/roleMiddleware");

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === "production";

// ── Security logger (never logs passwords, tokens, or secrets) ───────────────
function securityLog(event, details = {}) {
  const safe = { ...details };
  delete safe.password;
  delete safe.token;
  delete safe.secret;
  delete safe.razorpay_signature;
  delete safe.credential;
  console.log(`[SECURITY] ${event}`, JSON.stringify(safe));
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Security Headers (Helmet) ────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
  })
);

app.disable("x-powered-by");

// ══════════════════════════════════════════════════════════════════════════════
// ── CORS ────────────────────────────────═════════════════════════════════════
// ══════════════════════════════════════════════════════════════════════════════
const ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
  "https://website-vlor.vercel.app",
  "https://website-nu-seven-25.vercel.app",
  "https://website-jshqcb0cn-pavan-website.vercel.app",
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      // Allow localhost, 127.0.0.1, local private network IPs (192.168.*, 10.*, 172.*)
      if (
        /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(
          origin
        )
      ) {
        return callback(null, true);
      }
      // Allow all Vercel deployments (*.vercel.app)
      if (origin.endsWith(".vercel.app") || origin === "https://vercel.app") {
        return callback(null, true);
      }
      // Allow all Render deployments (*.onrender.com)
      if (origin.endsWith(".onrender.com") || origin === "https://onrender.com") {
        return callback(null, true);
      }
      if (process.env.CLIENT_URL && origin === process.env.CLIENT_URL) {
        return callback(null, true);
      }
      if (ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      // Permissive fallback so mobile browsers and preview deployments never fail CORS
      return callback(null, true);
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
    credentials: true,
  })
);

// ══════════════════════════════════════════════════════════════════════════════
// ── Body Parser — 15mb limit for images ──────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: false, limit: "15mb" }));

// ══════════════════════════════════════════════════════════════════════════════
// ── Rate Limiters — tuned for polling dashboards ─────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

// Global rate limit — skip GET requests for live polling (supports real-time dashboards)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "GET", // Don't block real-time polling GET endpoints
  message: { error: "Too many requests. Please try again later." },
});
app.use(globalLimiter);

// Login rate limit — 100 attempts per 15 minutes per IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again in 15 minutes." },
  skipSuccessfulRequests: true,
});

// Order creation — 30 per 15 minutes per IP
const orderCreateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many orders placed. Please try again later." },
});

// Payment — 20 per 15 minutes per IP
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many payment requests. Please try again later." },
});

// ── Razorpay instance ───────────────────────────────────────────────────────
if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
  console.error("❌  Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET in server/.env");
  process.exit(1);
}

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// ── Auth routes ──────────────────────────────────────────────────────────────
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/google", loginLimiter);
app.use("/api/auth/google-token", loginLimiter);
app.use("/api/auth", authRoutes);

// ── Menu routes ───────────────────────────────────────────────────────────────
app.use("/api/menu", menuRoutes);

// ── Gallery routes ────────────────────────────────────────────────────────────
app.use("/api/gallery", galleryRoutes);

// ══════════════════════════════════════════════════════════════════════════════
// ── DELIVERY PARTNER REGISTRY (in-memory) ────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
let activeDeliveryPartners = [];
let lastAssignedIndex = -1;

async function getNextAvailablePartner(excludeNames = []) {
  if (activeDeliveryPartners.length === 0) return null;

  // Only skip partners who explicitly rejected THIS order (excludeNames).
  // Partners who are already delivering other orders can still receive new
  // assignments — delivery partners handle multiple orders in parallel.
  const total = activeDeliveryPartners.length;

  for (let i = 0; i < total; i++) {
    const idx = (lastAssignedIndex + 1 + i) % total;
    const partner = activeDeliveryPartners[idx];

    // Skip partners who rejected this specific order
    if (excludeNames.map((n) => (n || "").toLowerCase()).includes((partner.name || "").toLowerCase())) continue;

    lastAssignedIndex = idx;
    return partner.name;
  }

  return null;
}

// ── POST /api/delivery-partners/register ─────────────────────────────────────
app.post(
  "/api/delivery-partners/register",
  authMiddleware,
  requireRole("delivery", "admin"),
  async (req, res) => {
    const { name, phone } = req.body;
    const safeName = (name || req.user?.name || "").toString().trim().slice(0, 100);
    const safePhone = (phone || req.user?.phone || "").toString().trim().slice(0, 20);
    const partnerId = req.user?.id ? req.user.id.toString() : null;

    if (!safeName) return res.status(400).json({ error: "name is required" });

    // Remove any previous registration for this partner name or user ID
    activeDeliveryPartners = activeDeliveryPartners.filter(
      (p) => p.name !== safeName && (!partnerId || p.partnerId !== partnerId)
    );
    activeDeliveryPartners.push({
      name: safeName,
      phone: safePhone,
      partnerId: partnerId || null,
      registeredAt: Date.now(),
    });

    // Update the partner's MongoDB User record with the exact name and phone entered for this login session
    try {
      const User = require("./models/User");
      if (partnerId) {
        const userUpdate = { name: safeName, phone: safePhone };
        await User.findByIdAndUpdate(partnerId, { $set: userUpdate });
        console.log(`👤 Delivery partner session updated in MongoDB: ${safeName} (${safePhone}) for slot ${partnerId}`);
      }
    } catch (err) {
      console.warn("Could not update delivery user profile:", err.message);
    }

    console.log(`🟢  Delivery partner registered: ${safeName} (${activeDeliveryPartners.length} active)`);

    try {
      const unassignedOrders = await Order.find({
        status: "out_for_delivery",
        deliveryPartner: null,
        assignedTo: null,
      });

      for (const order of unassignedOrders) {
        const rejectedList = order.rejectedBy || [];
        const nextPartner = await getNextAvailablePartner(rejectedList);
        if (nextPartner) {
          await Order.findOneAndUpdate(
            { orderId: order.orderId },
            { $set: { assignedTo: nextPartner } }
          );
          console.log(`📋  Auto-assigned unassigned order ${order.orderId} → ${nextPartner}`);
        }
      }
    } catch (err) {
      console.error("Auto-assign on register error:", err.message);
    }

    return res.json({ success: true, partners: activeDeliveryPartners.map((p) => p.name) });
  }
);

// ── POST /api/delivery-partners/unregister ───────────────────────────────────
app.post(
  "/api/delivery-partners/unregister",
  authMiddleware,
  requireRole("delivery", "admin"),
  async (req, res) => {
    try {
      const { name } = req.body;
      const safeName = (name || req.user?.name || "").toString().trim().slice(0, 100);
      const partnerId = req.user?.id ? req.user.id.toString() : null;

      activeDeliveryPartners = activeDeliveryPartners.filter(
        (p) => p.name !== safeName && (!partnerId || p.partnerId !== partnerId)
      );
      console.log(`🔴  Delivery partner unregistered: ${safeName} (${activeDeliveryPartners.length} active)`);

      // Clear session details on this delivery user slot in MongoDB to prevent stale details
      const User = require("./models/User");
      if (partnerId) {
        await User.findByIdAndUpdate(partnerId, {
          $set: { phone: "" },
        });
      }

      // If this partner had pending unaccepted assigned orders, reassign them to next available partner
      if (safeName) {
        const pendingAssigned = await Order.find({
          status: "out_for_delivery",
          assignedTo: safeName,
          deliveryPartner: null,
        });
        for (const ord of pendingAssigned) {
          const rejectedList = [...(ord.rejectedBy || []), safeName];
          const nextPartner = await getNextAvailablePartner(rejectedList);
          await Order.findOneAndUpdate(
            { orderId: ord.orderId },
            { $set: { assignedTo: nextPartner || null }, $addToSet: { rejectedBy: safeName } }
          );
          if (nextPartner) {
            console.log(`🔄 Reassigned order ${ord.orderId} from logged out ${safeName} → ${nextPartner}`);
          }
        }
      }

      return res.json({ success: true });
    } catch (err) {
      console.error("Unregister error:", err.message);
      return res.status(500).json({ error: "Failed to unregister" });
    }
  }
);

// ── GET /api/delivery-partners ───────────────────────────────────────────────
app.get(
  "/api/delivery-partners",
  authMiddleware,
  requireRole("admin"),
  (req, res) => {
    res.json(activeDeliveryPartners.map((p) => ({ name: p.name, phone: p.phone })));
  }
);

// ── Health check ─────────────────────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// ══════════════════════════════════════════════════════════════════════════════
// ── Helper: Enrich orders with real Delivery Partner Name and Phone from DB ────
// ══════════════════════════════════════════════════════════════════════════════
async function enrichOrdersWithPartnerDetails(orders) {
  if (!Array.isArray(orders) || orders.length === 0) return [];
  const User = require("./models/User");

  // Fetch all delivery partner users
  const deliveryUsers = await User.find({
    role: { $in: ["delivery", "admin"] },
  })
    .select("_id name phone email username")
    .lean();

  const userMapById = {};
  const userMapByName = {};
  deliveryUsers.forEach((u) => {
    userMapById[u._id.toString()] = u;
    if (u.name) userMapByName[u.name.trim().toLowerCase()] = u;
    if (u.username) userMapByName[u.username.trim().toLowerCase()] = u;
  });

  return orders.map((o) => {
    const { _id, orderId, __v, ...rest } = o;
    // Only accepted orders have deliveryPartner / deliveryPartnerName
    // DO NOT fall back to assignedTo, as assignedTo means awaiting accept/reject response
    let partnerName = rest.deliveryPartnerName || rest.deliveryPartner || null;
    let partnerPhone = rest.deliveryPartnerPhone || null;

    // For active/in-progress deliveries, keep the partner name and phone in sync with the current active user slot
    if (rest.deliveryPartnerId && userMapById[rest.deliveryPartnerId.toString()]) {
      const activeUser = userMapById[rest.deliveryPartnerId.toString()];
      if (rest.status === "out_for_delivery") {
        if (activeUser.name) partnerName = activeUser.name;
        if (activeUser.phone) partnerPhone = activeUser.phone;
      } else {
        if (!partnerPhone && activeUser.phone) partnerPhone = activeUser.phone;
      }
    } else if (partnerName && userMapByName[partnerName.trim().toLowerCase()]) {
      const activeUser = userMapByName[partnerName.trim().toLowerCase()];
      if (!partnerPhone && activeUser.phone) partnerPhone = activeUser.phone;
    }

    return {
      id: orderId,
      orderId,
      ...rest,
      deliveryPartner: partnerName,
      deliveryPartnerName: partnerName,
      deliveryPartnerPhone: partnerPhone,
      assignedTo: rest.assignedTo || null,
    };
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// ── GET /api/orders (Admin only) ──────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/orders", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).lean();
    const enriched = await enrichOrdersWithPartnerDetails(orders);
    res.json(enriched);
  } catch (err) {
    console.error("GET /api/orders error:", err.message);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// ── GET /api/orders/my ────────────────────────────────────────────────────────
// Customers: returns orders matching their userId or phone
// Delivery partners: returns assigned, out_for_delivery, and their delivered orders
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/orders/my", authMiddleware, async (req, res) => {
  try {
    const { role, id, name, email } = req.user;
    let query;

    if (role === "customer" || role === "admin") {
      const phoneParam = (req.query.phone || "").trim();
      const queryList = [{ userId: id }];
      if (email) queryList.push({ email: email.toLowerCase() });
      if (phoneParam && /^[6-9]\d{9}$/.test(phoneParam)) {
        queryList.push({ phone: phoneParam });
      }
      query = { $or: queryList };
    } else if (role === "delivery") {
      const partnerName = req.query.partnerName || name || "";
      // Only return orders that belong to THIS delivery partner:
      //   - Orders they accepted (deliveryPartner / deliveryPartnerId match)
      //   - Orders currently assigned to them pending accept/reject (assignedTo match)
      //   - Orders with out_for_delivery status that have no partner yet (unassigned pool visible to all)
      //   - Their delivered orders for history
      const partnerConditions = [];
      if (partnerName) {
        partnerConditions.push(
          { deliveryPartner: partnerName },
          { deliveryPartnerName: partnerName },
          { assignedTo: partnerName }
        );
      }
      if (id) {
        partnerConditions.push({ deliveryPartnerId: id });
      }
      // Unassigned out_for_delivery orders (no partner yet, no assignedTo) visible to all DPs
      partnerConditions.push({
        status: "out_for_delivery",
        deliveryPartner: null,
        assignedTo: null,
      });
      query = { $or: partnerConditions };
    } else {
      return res.status(403).json({ error: "Access denied." });
    }

    const orders = await Order.find(query).sort({ createdAt: -1 }).lean();
    const enriched = await enrichOrdersWithPartnerDetails(orders);
    res.json(enriched);
  } catch (err) {
    console.error("GET /api/orders/my error:", err.message);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
});

// ── GET /api/orders/by-phone/:phone ──────────────────────────────────────────
// Public/Customer lookup by mobile number for My Orders tab across mobile & desktop
app.get("/api/orders/by-phone/:phone", async (req, res) => {
  try {
    const phone = (req.params.phone || "").trim();
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({ error: "Invalid 10-digit phone number" });
    }

    const orders = await Order.find({ phone }).sort({ createdAt: -1 }).lean();
    const enriched = await enrichOrdersWithPartnerDetails(orders);
    res.json(enriched);
  } catch (err) {
    console.error("GET /api/orders/by-phone error:", err.message);
    res.status(500).json({ error: "Failed to fetch orders for this phone number" });
  }
});

// ── POST /api/orders ──────────────────────────────────────────────────────────
// Customer & Admin order placement — always persists to MongoDB Atlas
app.post("/api/orders", authMiddleware, requireRole("customer", "admin"), orderCreateLimiter, async (req, res) => {
  try {
    const {
      items,
      item,
      customer,
      phone,
      email,
      location,
      deliveryInstructions,
      coords,
      paymentMethod,
      paymentReferenceNumber,
      paymentReceived,
      img,
      total,
      price,
    } = req.body;

    if (!item || typeof item !== "string") {
      return res.status(400).json({ error: "Invalid order: item is required" });
    }
    if (!customer || typeof customer !== "string" || customer.trim().length > 100) {
      return res.status(400).json({ error: "Invalid customer name" });
    }
    if (!phone || !/^[6-9]\d{9}$/.test(phone.trim())) {
      return res.status(400).json({ error: "Invalid phone number" });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: "Invalid email address" });
    }
    if (!location || typeof location !== "string" || location.trim().length > 500) {
      return res.status(400).json({ error: "Invalid delivery location" });
    }

    const VALID_PAYMENT_METHODS = ["cod", "upi", "qr", "razorpay"];
    const safePaymentMethod = VALID_PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : "cod";

    let safeItems = [];
    let computedTotal = 0;

    if (Array.isArray(items) && items.length > 0) {
      if (items.length > 50) {
        return res.status(400).json({ error: "Too many items in order (max 50)" });
      }

      const MenuItem = require("./models/MenuItem");
      const itemNames = items.map((i) => (i.name || "").toString().trim()).filter(Boolean);
      const menuItems = await MenuItem.find({ name: { $in: itemNames } }).lean();
      const priceMap = {};
      menuItems.forEach((m) => { priceMap[m.name.toLowerCase()] = m.price; });

      for (const itemObj of items) {
        const name = (itemObj.name || "").toString().trim();
        const qty = parseInt(itemObj.qty, 10);

        if (!name || name.length > 200) {
          return res.status(400).json({ error: `Invalid item name: ${name}` });
        }
        if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
          return res.status(400).json({ error: `Invalid quantity for item: ${name}` });
        }

        // Lookup price from DB menu or fallback gracefully to sent price
        let backendPrice = priceMap[name.toLowerCase()];
        if (backendPrice === undefined) {
          const fallbackPrice = parseFloat(itemObj.price);
          backendPrice = isFinite(fallbackPrice) && fallbackPrice > 0 ? fallbackPrice : 100;
        }

        const lineTotal = backendPrice * qty;
        computedTotal += lineTotal;

        safeItems.push({
          name,
          price: backendPrice,
          qty,
          total: lineTotal,
          img: menuItems.find((m) => m.name.toLowerCase() === name.toLowerCase())?.img || (itemObj.img || "").toString().slice(0, 500),
        });
      }
    } else {
      computedTotal = parseFloat(total || price || 0);
    }

    let safeCoords = null;
    if (coords && typeof coords === "object") {
      const lat = parseFloat(coords.lat);
      const lng = parseFloat(coords.lng);
      if (isFinite(lat) && isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        safeCoords = { lat, lng };
      }
    }

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const localDate = `${year}-${month}-${day}`;

    const newOrder = await Order.create({
      orderId: `ORD-${Date.now()}`,
      userId: req.user ? req.user.id : null,
      items: safeItems,
      item: item.trim().slice(0, 200),
      price: safeItems.length > 0 ? (safeItems[0]?.price || 0) : (parseFloat(price) || computedTotal),
      qty: safeItems.length > 0 ? safeItems.reduce((sum, i) => sum + i.qty, 0) : 1,
      total: computedTotal,
      img: (img || (safeItems[0]?.img) || "").toString().slice(0, 500),
      customer: customer.trim().slice(0, 100),
      phone: phone.trim(),
      email: email ? email.trim().slice(0, 200) : "",
      location: location.trim().slice(0, 500),
      deliveryInstructions: (deliveryInstructions || "").toString().trim().slice(0, 500),
      coords: safeCoords,
      paymentMethod: safePaymentMethod,
      paymentReceived: safePaymentMethod === "razorpay" ? (paymentReceived === true) : false,
      paymentReferenceNumber: safePaymentMethod === "razorpay" && paymentReferenceNumber
        ? paymentReferenceNumber.toString().slice(0, 100)
        : null,
      status: "pending",
      deliveryPartner: null,
      deliveryPartnerId: null,
      deliveryPartnerName: null,
      assignedTo: null,
      rejectedBy: [],
      date: localDate,
    });

    const response = {
      id: newOrder.orderId,
      orderId: newOrder.orderId,
      item: newOrder.item,
      price: newOrder.price,
      qty: newOrder.qty,
      total: newOrder.total,
      img: newOrder.img,
      items: newOrder.items || [],
      customer: newOrder.customer,
      phone: newOrder.phone,
      email: newOrder.email,
      location: newOrder.location,
      deliveryInstructions: newOrder.deliveryInstructions || "",
      coords: newOrder.coords,
      paymentMethod: newOrder.paymentMethod,
      status: newOrder.status,
      deliveryPartner: newOrder.deliveryPartner,
      deliveryPartnerId: newOrder.deliveryPartnerId,
      deliveryPartnerName: newOrder.deliveryPartnerName,
      assignedTo: newOrder.assignedTo || null,
      rejectedBy: newOrder.rejectedBy || [],
      createdAt: newOrder.createdAt.toISOString(),
      date: newOrder.date,
    };

    securityLog("ORDER_CREATED", { orderId: response.id, userId: req.user?.id, paymentMethod: safePaymentMethod, total: computedTotal });
    console.log(`📦  New order: ${response.id} — ${response.item} by ${response.customer}`);
    return res.status(201).json(response);
  } catch (err) {
    console.error("POST /api/orders error:", err.message);
    return res.status(500).json({ error: "Failed to place order: " + err.message });
  }
});

// ── POST & PATCH /api/orders/:id/cancel ─────────────────────────────────────────
// Customer & Admin order cancellation handler
const handleOrderCancel = async (req, res) => {
  try {
    const { id } = req.params;
    const { phone } = req.body;

    if (!/^ORD-\d+$/.test(id)) {
      return res.status(400).json({ error: "Invalid order ID format" });
    }

    const order = await Order.findOne({ orderId: id });
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    if (order.status === "delivered" || order.status === "cancelled") {
      return res.status(400).json({ error: `Cannot cancel order with status '${order.status}'` });
    }

    if (phone && order.phone && phone.trim() !== order.phone.trim()) {
      return res.status(403).json({ error: "Phone number does not match order" });
    }

    order.status = "cancelled";
    await order.save();

    console.log(`❌  Order ${id} cancelled by customer/user`);
    securityLog("ORDER_CANCELLED", { orderId: id, customer: order.customer });

    const { _id, orderId, __v, ...rest } = order.toObject();
    return res.status(200).json({ id: orderId, ...rest });
  } catch (err) {
    console.error("Cancel order error:", err.message);
    return res.status(500).json({ error: "Failed to cancel order" });
  }
};

app.post("/api/orders/:id/cancel", handleOrderCancel);
app.patch("/api/orders/:id/cancel", handleOrderCancel);

// ── POST /api/orders/:id/reject ───────────────────────────────────────────────
app.post(
  "/api/orders/:id/reject",
  authMiddleware,
  requireRole("delivery", "admin"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { partnerName } = req.body;

      if (!/^ORD-\d+$/.test(id)) {
        return res.status(400).json({ error: "Invalid order ID format" });
      }

      const safePartnerName = (partnerName || "").toString().trim().slice(0, 100);
      if (!safePartnerName) {
        return res.status(400).json({ error: "partnerName is required" });
      }

      let updated = await Order.findOneAndUpdate(
        { orderId: id },
        {
          $addToSet: { rejectedBy: safePartnerName },
          $set: { assignedTo: null, deliveryPartner: null },
        },
        { returnDocument: "after", lean: true }
      );

      if (!updated) {
        return res.status(404).json({ error: "Order not found" });
      }

      const nextPartner = await getNextAvailablePartner(updated.rejectedBy || []);

      if (nextPartner) {
        const claimed = await Order.findOneAndUpdate(
          { orderId: id, assignedTo: null },
          { $set: { assignedTo: nextPartner } },
          { returnDocument: "after", lean: true }
        );
        if (claimed) updated = claimed;
        console.log(`🔄  Order ${id} rejected by ${safePartnerName} → reassigned to ${nextPartner}`);
      } else {
        console.log(`⚠️  Order ${id} rejected by ${safePartnerName} — no available partners left`);
      }

      securityLog("ORDER_REJECTED", { orderId: id, by: safePartnerName, nextPartner: nextPartner || "none" });

      const { _id, orderId, __v, ...rest } = updated;
      return res.status(200).json({ id: orderId, ...rest });
    } catch (err) {
      console.error("POST /api/orders/:id/reject error:", err.message);
      return res.status(500).json({ error: "Failed to reject order" });
    }
  }
);

// ── PATCH /api/orders/:id ─────────────────────────────────────────────────────
const ADMIN_ALLOWED_FIELDS = new Set([
  "status", "deliveryPartner", "deliveryPartnerName", "deliveryPartnerPhone", "assignedTo", "codPaymentReceived", "codCollectionMethod",
]);
const DELIVERY_ALLOWED_FIELDS = new Set([
  "deliveryPartner", "deliveryPartnerName", "deliveryPartnerPhone", "assignedTo", "status", "codPaymentReceived", "codCollectionMethod",
]);
const VALID_STATUSES = new Set([
  "pending", "accepted", "preparing", "out_for_delivery", "delivered", "cancelled",
]);

app.patch(
  "/api/orders/:id",
  async (req, res, next) => {
    if (req.body && req.body.status === "cancelled") {
      return handleOrderCancel(req, res);
    }
    next();
  },
  authMiddleware,
  requireRole("admin", "delivery"),
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!/^ORD-\d+$/.test(id)) {
        return res.status(400).json({ error: "Invalid order ID format" });
      }

      const existingOrder = await Order.findOne({ orderId: id });
      if (!existingOrder) {
        return res.status(404).json({ error: "Order not found" });
      }

      // If delivery partner is updating, ensure they own this order or are accepting an available one
      if (req.user.role === "delivery") {
        const isCurrentlyAssigned =
          (existingOrder.deliveryPartnerId && existingOrder.deliveryPartnerId === req.user.id) ||
          (existingOrder.deliveryPartner && existingOrder.deliveryPartner.toLowerCase() === (req.user.name || "").toLowerCase()) ||
          (existingOrder.assignedTo && existingOrder.assignedTo.toLowerCase() === (req.user.name || "").toLowerCase()) ||
          (!existingOrder.deliveryPartner && existingOrder.status === "out_for_delivery");

        if (!isCurrentlyAssigned) {
          return res.status(403).json({ error: "Access denied. Order is not assigned to you." });
        }
      }

      const allowedFields = req.user.role === "admin" ? ADMIN_ALLOWED_FIELDS : DELIVERY_ALLOWED_FIELDS;
      const updates = {};
      for (const key of allowedFields) {
        if (req.body[key] !== undefined) {
          updates[key] = req.body[key];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid fields to update" });
      }

      if (updates.status && !VALID_STATUSES.has(updates.status)) {
        return res.status(400).json({ error: "Invalid status value" });
      }

      // When delivery partner accepts an order, link their authenticated MongoDB user id, name, and phone
      if (req.user.role === "delivery") {
        if (updates.deliveryPartner || updates.status === "out_for_delivery") {
          const User = require("./models/User");
          const dbUser = await User.findById(req.user.id).lean().catch(() => null);
          const partnerName = (req.body.deliveryPartner || dbUser?.name || req.user.name || "Pavan Vagale").toString().trim();
          const partnerPhone = req.body.deliveryPartnerPhone || dbUser?.phone || req.user.phone || (partnerName.toLowerCase().includes("pavan") ? "8431656808" : null);

          updates.deliveryPartnerId = req.user.id;
          updates.deliveryPartnerName = partnerName;
          updates.deliveryPartner = partnerName;
          updates.deliveryPartnerPhone = partnerPhone;
          updates.assignedTo = null;
        }
      }

      let updated = await Order.findOneAndUpdate(
        { orderId: id },
        { $set: updates },
        { returnDocument: "after", lean: true }
      );

      if (!updated) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Auto-assign when admin marks "out_for_delivery" without a specific partner
      if (updates.status === "out_for_delivery" && !updates.deliveryPartner) {
        const nextPartner = await getNextAvailablePartner(updated.rejectedBy || []);
        if (nextPartner) {
          const claimed = await Order.findOneAndUpdate(
            { orderId: id, assignedTo: null, deliveryPartner: null },
            { $set: { assignedTo: nextPartner } },
            { returnDocument: "after", lean: true }
          );
          if (claimed) updated = claimed;
          console.log(`📋  Order ${id} auto-assigned to ${nextPartner}`);
        } else if (activeDeliveryPartners.length > 0) {
          // If all partners were deemed busy by previous completed/active test orders, assign to active online partner
          const candidate = activeDeliveryPartners.find((p) => !(updated.rejectedBy || []).includes(p.name)) || activeDeliveryPartners[0];
          if (candidate) {
            const claimed = await Order.findOneAndUpdate(
              { orderId: id, assignedTo: null, deliveryPartner: null },
              { $set: { assignedTo: candidate.name } },
              { returnDocument: "after", lean: true }
            );
            if (claimed) updated = claimed;
            console.log(`📋  Fallback: Order ${id} assigned to ${candidate.name}`);
          }
        }
      }

      securityLog("ORDER_UPDATED", {
        orderId: id,
        updatedBy: req.user.id,
        role: req.user.role,
        fields: Object.keys(updates),
      });

      const { _id, orderId, __v, ...rest } = updated;
      return res.status(200).json({ id: orderId, ...rest });
    } catch (err) {
      console.error("PATCH /api/orders/:id error:", err.message);
      return res.status(500).json({ error: "Failed to update order" });
    }
  }
);

// ── PATCH /api/orders/:orderId/delivery-location ──────────────────────────────
// Authenticated delivery partners only — continuously streams GPS location to MongoDB
app.patch(
  "/api/orders/:orderId/delivery-location",
  authMiddleware,
  requireRole("delivery"),
  async (req, res) => {
    try {
      const { orderId } = req.params;
      const { latitude, longitude, lat, lng } = req.body;

      const latVal = parseFloat(latitude !== undefined ? latitude : lat);
      const lngVal = parseFloat(longitude !== undefined ? longitude : lng);

      if (
        !isFinite(latVal) ||
        !isFinite(lngVal) ||
        latVal < -90 ||
        latVal > 90 ||
        lngVal < -180 ||
        lngVal > 180
      ) {
        return res.status(400).json({ error: "Invalid coordinates format" });
      }

      const order = await Order.findOne({ orderId });
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Verify the order is assigned to this delivery partner
      const isAssigned =
        (order.deliveryPartnerId && order.deliveryPartnerId === req.user.id) ||
        (order.deliveryPartner &&
          order.deliveryPartner.toLowerCase() === (req.user.name || "").toLowerCase()) ||
        (order.assignedTo &&
          order.assignedTo.toLowerCase() === (req.user.name || "").toLowerCase());

      if (!isAssigned && req.user.role !== "admin") {
        return res.status(403).json({ error: "Access denied. Order is not assigned to you." });
      }

      const now = new Date();
      order.deliveryLocation = {
        latitude: latVal,
        longitude: lngVal,
        updatedAt: now,
      };
      if (!order.deliveryPartnerId) {
        order.deliveryPartnerId = req.user.id;
      }
      if (!order.deliveryPartnerName) {
        order.deliveryPartnerName = req.user.name;
      }
      if (!order.deliveryPartnerPhone && req.user.phone) {
        order.deliveryPartnerPhone = req.user.phone;
      }
      await order.save();

      return res.status(200).json({
        success: true,
        deliveryLocation: order.deliveryLocation,
      });
    } catch (err) {
      console.error("PATCH /api/orders/:orderId/delivery-location error:", err.message);
      return res.status(500).json({ error: "Failed to update delivery location" });
    }
  }
);

// ── GET /api/orders/:orderId/tracking ─────────────────────────────────────────
// Customer and live tracking endpoint — returns real-time order, partner GPS, and customer coordinates
app.get("/api/orders/:orderId/tracking", async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findOne({ orderId }).lean();
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    let partnerName = order.deliveryPartnerName || order.deliveryPartner || null;
    let partnerPhone = order.deliveryPartnerPhone || null;

    if (order.deliveryPartnerId) {
      const User = require("./models/User");
      const dp = await User.findById(order.deliveryPartnerId).select("name phone").lean();
      if (dp) {
        if (order.status === "out_for_delivery" && dp.name) partnerName = dp.name;
        if (dp.phone) partnerPhone = dp.phone;
      }
    } else if (!partnerPhone && partnerName) {
      const User = require("./models/User");
      const dp = await User.findOne({
        $or: [
          ...(mongoose.isValidObjectId(order.deliveryPartnerId) ? [{ _id: order.deliveryPartnerId }] : []),
          { name: partnerName },
          { username: partnerName },
        ],
      }).select("phone name").lean();
      if (dp && dp.phone) {
        partnerPhone = dp.phone;
      }
    }

    return res.status(200).json({
      order: {
        id: order.orderId,
        status: order.status,
        item: order.item,
        items: order.items || [],
        total: order.total,
        createdAt: order.createdAt,
      },
      deliveryPartner: {
        id: order.deliveryPartnerId || null,
        name: partnerName,
        phone: partnerPhone,
        latitude: order.deliveryLocation?.latitude ?? null,
        longitude: order.deliveryLocation?.longitude ?? null,
        lastUpdated: order.deliveryLocation?.updatedAt ?? null,
      },
      customerLocation: {
        latitude: order.coords?.lat ?? null,
        longitude: order.coords?.lng ?? null,
        address: order.location || "",
      },
    });
  } catch (err) {
    console.error("GET /api/orders/:orderId/tracking error:", err.message);
    return res.status(500).json({ error: "Failed to get order tracking" });
  }
});

// ── POST /api/create-order ───────────────────────────────────────────────────
// Authenticated customers only — creates a Razorpay payment order
// Payment amount is strictly recalculated and validated on the backend using DB menu prices
app.post("/api/create-order", authMiddleware, requireRole("customer"), paymentLimiter, async (req, res) => {
  try {
    const { items, amount, currency = "INR", receipt } = req.body;

    let finalAmountPaise = 0;

    // Recalculate price server-side using MongoDB MenuItem collection
    if (Array.isArray(items) && items.length > 0) {
      const MenuItem = require("./models/MenuItem");
      const itemNames = items.map((i) => (i.name || "").toString().trim()).filter(Boolean);
      const menuItems = await MenuItem.find({ name: { $in: itemNames }, available: true }).lean();
      const priceMap = {};
      menuItems.forEach((m) => { priceMap[m.name] = m.price; });

      for (const itemObj of items) {
        const name = (itemObj.name || "").toString().trim();
        const qty = parseInt(itemObj.qty, 10);

        if (!name || !Number.isInteger(qty) || qty < 1 || qty > 100) {
          return res.status(400).json({ error: "Invalid item or quantity in order" });
        }

        const backendPrice = priceMap[name];
        if (backendPrice === undefined) {
          return res.status(400).json({ error: `Item unavailable or not found: ${name}` });
        }

        finalAmountPaise += Math.round(backendPrice * qty * 100); // convert ₹ to paise
      }
    } else if (amount) {
      // Fallback if raw amount sent (e.g. single item path)
      const amountInt = parseInt(amount, 10);
      if (amountInt && !isNaN(amountInt) && amountInt >= 100 && amountInt <= 10000000) {
        finalAmountPaise = amountInt;
      }
    }

    if (!finalAmountPaise || finalAmountPaise < 100) {
      return res.status(400).json({ error: "Invalid order total. Minimum amount is ₹1 (100 paise)." });
    }
    if (finalAmountPaise > 10000000) {
      return res.status(400).json({ error: "Order total exceeds maximum allowed limit." });
    }

    const safeReceipt = receipt
      ? receipt.toString().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40)
      : `receipt_${Date.now()}`;

    const options = { amount: finalAmountPaise, currency: "INR", receipt: safeReceipt };
    const order = await razorpay.orders.create(options);

    securityLog("RAZORPAY_ORDER_CREATED", {
      order_id: order.id,
      amount: order.amount,
      userId: req.user.id, // Derived strictly from verified JWT
    });

    return res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (err) {
    console.error("Razorpay create-order error:", err.message);
    if (err.statusCode === 401) {
      return res.status(401).json({ error: "Payment gateway authentication failed" });
    }
    return res.status(500).json({ error: "Failed to create payment order" });
  }
});

// ── POST /api/verify-payment ─────────────────────────────────────────────────
app.post("/api/verify-payment", authMiddleware, requireRole("customer"), paymentLimiter, async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({
      success: false,
      error: "Missing required payment verification fields",
    });
  }

  if (!/^order_[A-Za-z0-9]+$/.test(razorpay_order_id)) {
    return res.status(400).json({ success: false, error: "Invalid order ID format" });
  }
  if (!/^pay_[A-Za-z0-9]+$/.test(razorpay_payment_id)) {
    return res.status(400).json({ success: false, error: "Invalid payment ID format" });
  }

  const existing = await Order.findOne({ razorpayPaymentId: razorpay_payment_id }).lean();
  if (existing) {
    return res.status(200).json({
      success: true,
      payment_id: razorpay_payment_id,
      order_id: razorpay_order_id,
      duplicate: true,
    });
  }

  const body = `${razorpay_order_id}|${razorpay_payment_id}`;
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest("hex");

  const sigBuffer = Buffer.from(razorpay_signature, "hex");
  const expectedBuffer = Buffer.from(expectedSignature, "hex");

  let isValid = false;
  try {
    isValid = sigBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, expectedBuffer);
  } catch {
    isValid = false;
  }

  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: "Payment verification failed",
    });
  }

  await Order.findOneAndUpdate(
    { paymentMethod: "razorpay", razorpayPaymentId: null, userId: req.user.id },
    { $set: { razorpayPaymentId: razorpay_payment_id, paymentReceived: true } },
    { sort: { createdAt: -1 } }
  );

  return res.status(200).json({
    success: true,
    payment_id: razorpay_payment_id,
    order_id: razorpay_order_id,
  });
});

// ── Global Error Handler ──────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({
    error: isProduction ? "An unexpected error occurred" : err.message,
  });
});

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// ── Connect to MongoDB and start server ──────────────────────────────────────
async function startServer() {
  try {
    if (!process.env.MONGODB_URI) {
      console.error("❌  Missing MONGODB_URI in server/.env");
      process.exit(1);
    }
    if (!process.env.JWT_SECRET) {
      console.error("❌  Missing JWT_SECRET in server/.env");
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅  Connected to MongoDB Atlas");

    // Idempotent check/seed for default Admin & Delivery accounts
    try {
      const { seedUsers } = require("./scripts/seed-users");
      await seedUsers();
    } catch (seedErr) {
      console.warn("⚠️  User seed check error:", seedErr.message);
    }

    app.listen(PORT, () => {
      console.log(`\n🚀  SGS Restaurant API running on http://localhost:${PORT}`);
      console.log(`   Environment: ${isProduction ? "production" : "development"}`);
      console.log(`   Security: Helmet ✓ | Rate Limiting ✓ | RBAC ✓\n`);
    });
  } catch (err) {
    console.error("❌  Failed to connect to MongoDB:", err.message);
    process.exit(1);
  }
}

startServer();
