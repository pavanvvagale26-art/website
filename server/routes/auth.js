const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");

// Public routes
router.post("/signup", authController.signup);
router.post("/login", authController.login);
router.post("/google", authController.googleLogin);           // ID token flow
router.post("/google-token", authController.googleTokenLogin); // access token flow (custom button)
router.post("/logout", authController.logout);

// Protected routes
router.get("/me", authMiddleware, authController.getMe);

module.exports = router;
