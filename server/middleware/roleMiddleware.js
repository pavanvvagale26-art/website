/**
 * roleMiddleware — Role-Based Access Control (RBAC) middleware factory.
 *
 * Usage:
 *   router.patch("/orders/:id", authMiddleware, requireRole("admin"), handler);
 *   router.post("/orders/:id/reject", authMiddleware, requireRole("admin", "delivery"), handler);
 *
 * Must be used AFTER authMiddleware (which sets req.user).
 * Returns 403 Forbidden if the authenticated user's role is not in the allowed list.
 */
function requireRole(...roles) {
  return function (req, res, next) {
    if (!req.user || !req.user.role) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. Role information missing.",
      });
    }

    if (!roles.includes(req.user.role)) {
      // Log unauthorized role-escalation attempt
      console.warn(
        `[SECURITY] Role escalation attempt: user ${req.user.id} (role: ${req.user.role}) tried to access a ${roles.join("/")} endpoint`
      );
      return res.status(403).json({
        success: false,
        message: "Access forbidden. Insufficient permissions.",
      });
    }

    next();
  };
}

module.exports = requireRole;
