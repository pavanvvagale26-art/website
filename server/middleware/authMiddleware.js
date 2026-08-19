const jwt = require("jsonwebtoken");

/**
 * authMiddleware — Verifies a JWT token from the Authorization header.
 * Attaches the decoded user payload to req.user.
 *
 * Works for ALL user types:
 *   - Customers: JWT issued after MongoDB login
 *   - Admins: JWT issued after env-var credential verification
 *   - Delivery partners: JWT issued after env-var credential verification
 *
 * Returns 401 if the token is missing, invalid, or expired.
 * Never leaks token details or stack traces.
 */
function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access denied. Authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access denied. Token is empty.",
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "sgs_restaurant_jwt_secret_change_in_production_2024"
    );

    // Attach necessary user fields — never the full JWT payload
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      name: decoded.name || "",
    };

    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please log in again.",
      });
    }
    // Do NOT expose err.message to the client — it may contain JWT internals
    return res.status(401).json({
      success: false,
      message: "Invalid authentication token.",
    });
  }
}

module.exports = authMiddleware;
