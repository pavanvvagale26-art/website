const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");

// ── Security logger (never logs passwords, tokens, or secrets) ───────────────
function securityLog(event, details = {}) {
  const safe = { ...details };
  // Scrub any accidentally included sensitive fields
  delete safe.password;
  delete safe.token;
  delete safe.secret;
  delete safe.credential;
  console.log(`[SECURITY] ${event}`, JSON.stringify(safe));
}

// ── Load admin/delivery credentials from environment variables ───────────────
// Format: "email1:pass1,email2:pass2"
const DEFAULT_ADMIN_CREDENTIALS = "admin@sgs.com:admin123,admin2@sgs.com:admin123,pavan@sgs.com:pavan123";
const DEFAULT_DELIVERY_CREDENTIALS = "delivery1@sgs.com:delivery123,delivery2@sgs.com:delivery123,delivery3@sgs.com:delivery123,delivery4@sgs.com:delivery123";

function loadStaticCredentials(envVar, fallback = "") {
  const raw = process.env[envVar] || fallback;
  const map = {};
  raw.split(",").forEach((pair) => {
    const colonIdx = pair.indexOf(":");
    if (colonIdx === -1) return;
    const email = pair.slice(0, colonIdx).trim().toLowerCase();
    const password = pair.slice(colonIdx + 1).trim();
    if (email && password) map[email] = password;
  });
  return map;
}

// Loaded once at startup — safe, server-side only (falls back to defaults if env vars not set on hosting platform)
const ADMIN_CREDENTIALS = loadStaticCredentials("ADMIN_CREDENTIALS", DEFAULT_ADMIN_CREDENTIALS);
const DELIVERY_CREDENTIALS = loadStaticCredentials("DELIVERY_CREDENTIALS", DEFAULT_DELIVERY_CREDENTIALS);

// ── Static user metadata (no passwords) ─────────────────────────────────────
const ADMIN_METADATA = {
  "admin@sgs.com":    { id: "admin-001", name: "Admin",   role: "admin" },
  "admin2@sgs.com":   { id: "admin-002", name: "Admin 2", role: "admin" },
  "pavan@sgs.com":    { id: "admin-003", name: "Pavan",   role: "admin" },
};
const DELIVERY_METADATA = {
  "delivery1@sgs.com": { id: "delivery-001", name: "Delivery Partner 1", role: "delivery" },
  "delivery2@sgs.com": { id: "delivery-002", name: "Delivery Partner 2", role: "delivery" },
  "delivery3@sgs.com": { id: "delivery-003", name: "Delivery Partner 3", role: "delivery" },
  "delivery4@sgs.com": { id: "delivery-004", name: "Delivery Partner 4", role: "delivery" },
};

// Google OAuth client
let googleClient = null;
function getGoogleClient() {
  if (!googleClient && process.env.GOOGLE_CLIENT_ID) {
    googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  }
  return googleClient;
}

// ── Helper: generate JWT ─────────────────────────────────────────────────────
function generateToken(user) {
  return jwt.sign(
    { id: user.id || user._id, email: user.email, role: user.role, name: user.name || "" },
    process.env.JWT_SECRET || "sgs_restaurant_jwt_secret_change_in_production_2024",
    { expiresIn: "7d" }
  );
}

// ── Helper: sanitize user for response (no password) ─────────────────────────
function sanitizeUser(user) {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.__v;
  return {
    id: obj._id || obj.id,
    name: obj.name,
    email: obj.email,
    phone: obj.phone || "",
    provider: obj.provider || "local",
    role: obj.role,
    googleId: obj.googleId || null,
    createdAt: obj.createdAt,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/login
// Handles customer logins (MongoDB) AND admin/delivery logins (env-var credentials)
// ══════════════════════════════════════════════════════════════════════════════
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = (email || "").toLowerCase().trim();

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    // ── Check admin credentials (env-var backed) ──
    if (ADMIN_CREDENTIALS[normalizedEmail] !== undefined) {
      if (ADMIN_CREDENTIALS[normalizedEmail] === password) {
        const meta = ADMIN_METADATA[normalizedEmail] || { id: "admin-x", name: "Admin", role: "admin" };
        const userObj = { ...meta, email: normalizedEmail };
        const token = generateToken(userObj);
        securityLog("ADMIN_LOGIN_SUCCESS", { email: normalizedEmail, id: meta.id });
        return res.status(200).json({
          success: true,
          message: "Login successful!",
          token,
          user: { ...userObj, provider: "local" },
        });
      } else {
        securityLog("ADMIN_LOGIN_FAIL", { email: normalizedEmail, reason: "wrong_password" });
        return res.status(401).json({ success: false, message: "Invalid email or password." });
      }
    }

    // ── Check delivery credentials (env-var backed) ──
    if (DELIVERY_CREDENTIALS[normalizedEmail] !== undefined) {
      if (DELIVERY_CREDENTIALS[normalizedEmail] === password) {
        const meta = DELIVERY_METADATA[normalizedEmail] || { id: "delivery-x", name: "Delivery Partner", role: "delivery" };
        const userObj = { ...meta, email: normalizedEmail };
        const token = generateToken(userObj);
        securityLog("DELIVERY_LOGIN_SUCCESS", { email: normalizedEmail, id: meta.id });
        return res.status(200).json({
          success: true,
          message: "Login successful!",
          token,
          user: { ...userObj, provider: "local" },
        });
      } else {
        securityLog("DELIVERY_LOGIN_FAIL", { email: normalizedEmail, reason: "wrong_password" });
        return res.status(401).json({ success: false, message: "Invalid email or password." });
      }
    }

    // ── Customer login via MongoDB ──
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      securityLog("CUSTOMER_LOGIN_FAIL", { email: normalizedEmail, reason: "user_not_found" });
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    if (user.provider === "google" && !user.password) {
      return res.status(401).json({
        success: false,
        message: "This account uses Google Sign-In. Please log in with Google.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      securityLog("CUSTOMER_LOGIN_FAIL", { email: normalizedEmail, reason: "wrong_password" });
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    const token = generateToken(user);
    securityLog("CUSTOMER_LOGIN_SUCCESS", { email: normalizedEmail, id: user._id });

    return res.status(200).json({
      success: true,
      message: "Login successful!",
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error("Login error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Server error. Please try again later.",
    });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/signup
// ══════════════════════════════════════════════════════════════════════════════
exports.signup = async (req, res) => {
  try {
    const { name, email, phone, password, confirmPassword } = req.body;

    if (!name || !email || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "All fields are required (name, email, password, confirmPassword).",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address." });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: "Passwords do not match." });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Prevent using admin/delivery email slots for customer accounts
    if (ADMIN_CREDENTIALS[normalizedEmail] || DELIVERY_CREDENTIALS[normalizedEmail]) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }

    const salt = await bcrypt.genSalt(12);  // Increased from 10 to 12 rounds
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: name.trim().slice(0, 100),  // Max 100 chars
      email: normalizedEmail,
      phone: phone ? phone.trim().slice(0, 20) : "",
      password: hashedPassword,
      provider: "local",
      role: "customer",  // NEVER trust role from frontend
    });

    securityLog("CUSTOMER_SIGNUP", { email: normalizedEmail, id: user._id });

    return res.status(201).json({ success: true, message: "Account created successfully!" });
  } catch (err) {
    console.error("Signup error:", err.message);
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }
    return res.status(500).json({ success: false, message: "Server error. Please try again later." });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/google
// ══════════════════════════════════════════════════════════════════════════════
exports.googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({ success: false, message: "Google credential is required." });
    }

    const client = getGoogleClient();
    if (!client) {
      return res.status(500).json({ success: false, message: "Google Sign-In is not configured on the server." });
    }

    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
    } catch (verifyErr) {
      console.error("Google token verification failed:", verifyErr.message);
      return res.status(401).json({ success: false, message: "Invalid Google token." });
    }

    const payload = ticket.getPayload();
    const { sub: googleId, email, name } = payload;
    const normalizedEmail = email.toLowerCase();

    // Prevent Google login hijacking admin/delivery emails
    if (ADMIN_CREDENTIALS[normalizedEmail] || DELIVERY_CREDENTIALS[normalizedEmail]) {
      return res.status(403).json({
        success: false,
        message: "This account cannot use Google Sign-In.",
      });
    }

    let user = await User.findOne({ $or: [{ googleId }, { email: normalizedEmail }] });

    if (user) {
      if (!user.googleId) {
        user.googleId = googleId;
        user.provider = "google";
        await user.save();
      }
    } else {
      user = await User.create({
        name: (name || "").trim().slice(0, 100),
        email: normalizedEmail,
        googleId,
        provider: "google",
        role: "customer",  // ALWAYS customer for Google OAuth
      });
      securityLog("GOOGLE_SIGNUP", { email: normalizedEmail, id: user._id });
    }

    const token = generateToken(user);
    securityLog("GOOGLE_LOGIN_SUCCESS", { email: normalizedEmail, id: user._id });

    return res.status(200).json({
      success: true,
      message: "Google login successful!",
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error("Google login error:", err.message);
    return res.status(500).json({ success: false, message: "Server error. Please try again later." });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/google-token
// Accepts access_token + userinfo from useGoogleLogin (implicit flow) custom button
// ══════════════════════════════════════════════════════════════════════════════
exports.googleTokenLogin = async (req, res) => {
  try {
    const { access_token, email, name, sub, email_verified } = req.body;

    if (!access_token || !email || !sub) {
      return res.status(400).json({ success: false, message: "Google token, email and sub are required." });
    }

    // Verify the access token is valid by calling Google's userinfo endpoint server-side
    let verifiedInfo;
    try {
      const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${access_token}` },
      });
      if (!infoRes.ok) throw new Error("Invalid access token");
      verifiedInfo = await infoRes.json();
    } catch (err) {
      console.error("Google access token verification failed:", err.message);
      return res.status(401).json({ success: false, message: "Invalid Google token." });
    }

    if (!verifiedInfo || !verifiedInfo.email) {
      return res.status(401).json({ success: false, message: "Could not retrieve email from Google." });
    }

    // Cross-check that the email matches what was sent from the frontend
    const normalizedEmail = verifiedInfo.email.toLowerCase();
    if (normalizedEmail !== email.toLowerCase()) {
      return res.status(401).json({ success: false, message: "Token mismatch. Please try again." });
    }

    const googleId = verifiedInfo.sub || sub;

    // Prevent Google login hijacking admin/delivery emails
    if (ADMIN_CREDENTIALS[normalizedEmail] || DELIVERY_CREDENTIALS[normalizedEmail]) {
      return res.status(403).json({
        success: false,
        message: "This account cannot use Google Sign-In.",
      });
    }

    let user = await User.findOne({ $or: [{ googleId }, { email: normalizedEmail }] });

    if (user) {
      if (!user.googleId) {
        user.googleId = googleId;
        user.provider = "google";
        await user.save();
      }
    } else {
      user = await User.create({
        name: (verifiedInfo.name || name || "").trim().slice(0, 100),
        email: normalizedEmail,
        googleId,
        provider: "google",
        role: "customer",
      });
      securityLog("GOOGLE_SIGNUP", { email: normalizedEmail, id: user._id });
    }

    const token = generateToken(user);
    securityLog("GOOGLE_LOGIN_SUCCESS", { email: normalizedEmail, id: user._id });

    return res.status(200).json({
      success: true,
      message: "Google login successful!",
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error("Google token login error:", err.message);
    return res.status(500).json({ success: false, message: "Server error. Please try again later." });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// GET /api/auth/me
// ══════════════════════════════════════════════════════════════════════════════
exports.getMe = async (req, res) => {
  try {
    const { role, id, email } = req.user;

    // For admin/delivery (env-var accounts), return the JWT payload info
    if (role === "admin" || role === "delivery") {
      return res.status(200).json({
        success: true,
        user: { id, email, role, provider: "local" },
      });
    }

    // For customers, look up from DB to get latest data
    const user = await User.findById(id).select("-password -__v");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    return res.status(200).json({ success: true, user: sanitizeUser(user) });
  } catch (err) {
    console.error("GetMe error:", err.message);
    return res.status(500).json({ success: false, message: "Server error." });
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/logout
// ══════════════════════════════════════════════════════════════════════════════
exports.logout = async (req, res) => {
  return res.status(200).json({ success: true, message: "Logged out successfully." });
};
