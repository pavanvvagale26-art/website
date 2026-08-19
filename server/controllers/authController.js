const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");

// ── Security logger (never logs passwords, tokens, or secrets) ───────────────
function securityLog(event, details = {}) {
  const safe = { ...details };
  delete safe.password;
  delete safe.passwordHash;
  delete safe.token;
  delete safe.secret;
  delete safe.credential;
  console.log(`[SECURITY] ${event}`, JSON.stringify(safe));
}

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
  const userId = (user._id || user.id).toString();
  return jwt.sign(
    { id: userId, email: user.email, role: user.role, name: user.name || "" },
    process.env.JWT_SECRET || "sgs_restaurant_jwt_secret_change_in_production_2024",
    { expiresIn: "7d" }
  );
}

// ── Helper: sanitize user for response (never returns passwordHash or password) ─
function sanitizeUser(user) {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.passwordHash;
  delete obj.__v;
  const id = obj._id || obj.id;
  return {
    _id: id,
    id: id,
    name: obj.name,
    email: obj.email,
    phone: obj.phone || "",
    provider: obj.provider || "local",
    role: obj.role,
    googleId: obj.googleId || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/login
// Authenticates all roles (customer, admin, delivery) through MongoDB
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

    // Find user by normalized email in MongoDB
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      securityLog("LOGIN_FAIL", { email: normalizedEmail, reason: "user_not_found" });
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    // Check if account only has Google auth (no local password set)
    const storedHash = user.passwordHash || user.password;
    if (user.provider === "google" && !storedHash) {
      return res.status(401).json({
        success: false,
        message: "This account uses Google Sign-In. Please log in with Google.",
      });
    }

    if (!storedHash) {
      securityLog("LOGIN_FAIL", { email: normalizedEmail, reason: "no_password_set" });
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    // Compare password with bcrypt hash
    const isMatch = await bcrypt.compare(password, storedHash);
    if (!isMatch) {
      securityLog("LOGIN_FAIL", { email: normalizedEmail, role: user.role, reason: "wrong_password" });
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    // Generate JWT token containing user id, email, role, and name
    const token = generateToken(user);
    securityLog("LOGIN_SUCCESS", { email: normalizedEmail, role: user.role, id: user._id });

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
// Customer signup only — never allows elevation to admin or delivery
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

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: name.trim().slice(0, 100),
      email: normalizedEmail,
      phone: phone ? phone.trim().slice(0, 20) : "",
      passwordHash,
      provider: "local",
      role: "customer", // NEVER trust role from frontend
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
    const normalizedEmail = email.toLowerCase().trim();

    let user = await User.findOne({ $or: [{ googleId }, { email: normalizedEmail }] });

    // Block Google login from accessing Admin or Delivery accounts
    if (user && (user.role === "admin" || user.role === "delivery")) {
      return res.status(403).json({
        success: false,
        message: "Admin and Delivery Partner accounts must authenticate using their credentials.",
      });
    }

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
        role: "customer", // ALWAYS customer for Google OAuth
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
// Accepts access_token + userinfo from useGoogleLogin (implicit flow)
// ══════════════════════════════════════════════════════════════════════════════
exports.googleTokenLogin = async (req, res) => {
  try {
    const { access_token, email, name, sub } = req.body;

    if (!access_token || !email || !sub) {
      return res.status(400).json({ success: false, message: "Google token, email and sub are required." });
    }

    // Verify the access token server-side with Google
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

    const normalizedEmail = verifiedInfo.email.toLowerCase().trim();
    if (normalizedEmail !== email.toLowerCase().trim()) {
      return res.status(401).json({ success: false, message: "Token mismatch. Please try again." });
    }

    const googleId = verifiedInfo.sub || sub;

    let user = await User.findOne({ $or: [{ googleId }, { email: normalizedEmail }] });

    // Block Google login from accessing Admin or Delivery accounts
    if (user && (user.role === "admin" || user.role === "delivery")) {
      return res.status(403).json({
        success: false,
        message: "Admin and Delivery Partner accounts must authenticate using their credentials.",
      });
    }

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
// Returns authenticated user details from MongoDB using JWT user id
// ══════════════════════════════════════════════════════════════════════════════
exports.getMe = async (req, res) => {
  try {
    const { id } = req.user;

    const user = await User.findById(id).select("-password -passwordHash -__v");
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
