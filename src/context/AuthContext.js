import React, { createContext, useState, useEffect, useCallback } from "react";
import { stopNotificationSound } from "../utils/notificationSound";
import { API_URL } from "../utils/api";

export const AuthContext = createContext();

// ─── STATIC_USERS has been REMOVED ───────────────────────────────────────────
// Admin/delivery credentials are now validated server-side via env variables.
// Authentication for ALL roles (admin, delivery, customer) goes through the
// backend API which issues a signed JWT. No passwords in frontend source.
// ─────────────────────────────────────────────────────────────────────────────

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("sgs_auth_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => {
    return localStorage.getItem("sgs_auth_token") || null;
  });
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginModalRole, setLoginModalRole] = useState("admin");
  const [showCustomerAuthModal, setShowCustomerAuthModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  // Delivery setup state (preserved from original)
  const [showDeliverySetup, setShowDeliverySetup] = useState(false);
  const [pendingDeliveryLogin, setPendingDeliveryLogin] = useState(null);

  // ─── Persist auth state ───
  useEffect(() => {
    if (user && token) {
      localStorage.setItem("sgs_auth_user", JSON.stringify(user));
      localStorage.setItem("sgs_auth_token", token);
    } else {
      localStorage.removeItem("sgs_auth_user");
      localStorage.removeItem("sgs_auth_token");
    }
  }, [user, token]);

  // ─── Verify session on mount (page refresh) ───
  useEffect(() => {
    const verifySession = async () => {
      const savedUser = localStorage.getItem("sgs_auth_user");
      const savedToken = localStorage.getItem("sgs_auth_token");

      if (!savedUser || !savedToken) {
        setAuthLoading(false);
        return;
      }

      const parsed = JSON.parse(savedUser);

      // All roles (admin, delivery, customer) now verify via backend JWT
      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${savedToken}` },
        });

        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user) {
            // Use server-returned user data — never trust client-stored role
            setUser(data.user);
          } else {
            setUser(null);
            setToken(null);
          }
        } else {
          // Token invalid/expired — clear auth
          setUser(null);
          setToken(null);
        }
      } catch {
        // Network error — keep cached user for offline browsing
        // Role is still valid from JWT — they'll need re-login for protected actions
        if (parsed) setUser(parsed);
      }

      setAuthLoading(false);
    };

    verifySession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Re-register delivery partner on page load + keepalive every 60s ───
  useEffect(() => {
    if (!user || user.role !== "delivery" || !user.name || !token) return;

    const register = () => {
      fetch(`${API_URL}/delivery-partners/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: user.name, phone: user.phone || "" }),
      }).catch(() => {});
    };

    // Register immediately on mount / token change
    register();

    // Keepalive: re-register every 60 seconds so the server's in-memory
    // partner list is refreshed even after a server restart or cold wake.
    const keepaliveId = setInterval(register, 60_000);

    return () => clearInterval(keepaliveId);
  }, [user, token]); // eslint-disable-line react-hooks/exhaustive-deps

  // ═══════════════════════════════════════════════════════════════════════════
  // LOGIN — all roles now go through backend API
  // Backend validates admin/delivery against env vars, customers against MongoDB
  // ═══════════════════════════════════════════════════════════════════════════
  const login = async (email, password) => {
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      setLoading(false);

      if (!res.ok || !data.success) {
        return { success: false, message: data.message || data.error || "Invalid email or password." };
      }

      const loggedInUser = data.user;

      // If delivery role, show setup screen first (same UX as before)
      if (loggedInUser.role === "delivery") {
        setPendingDeliveryLogin({ ...loggedInUser, token: data.token });
        setShowDeliverySetup(true);
        setShowLoginModal(false);
        return { success: true, needsSetup: true };
      }

      // Admin or customer — set immediately
      setUser(loggedInUser);
      setToken(data.token);
      setShowLoginModal(false);
      return { success: true, user: loggedInUser };
    } catch (err) {
      setLoading(false);
      return { success: false, message: "Server is unreachable. Please try again later." };
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // SIGNUP — creates a new customer account via backend
  // ═══════════════════════════════════════════════════════════════════════════
  const signup = async (name, email, phone, password, confirmPassword) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password, confirmPassword }),
      });

      const data = await res.json();
      setLoading(false);

      if (res.ok && data.success) {
        return { success: true, message: data.message || "Account created successfully!" };
      }

      return { success: false, message: data.message || "Signup failed." };
    } catch (err) {
      setLoading(false);
      return { success: false, message: "Server is unreachable. Please try again later." };
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // GOOGLE LOGIN — verifies Google credential with backend
  // ═══════════════════════════════════════════════════════════════════════════
  const googleLogin = async (credential) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
      });

      const data = await res.json();
      setLoading(false);

      if (res.ok && data.success) {
        setUser(data.user);
        setToken(data.token);
        return { success: true, user: data.user };
      }

      return { success: false, message: data.message || "Google login failed." };
    } catch (err) {
      setLoading(false);
      return { success: false, message: "Server is unreachable. Please try again later." };
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // GOOGLE TOKEN LOGIN — verifies Google access_token with backend (custom button flow)
  // ═══════════════════════════════════════════════════════════════════════════
  const googleTokenLogin = async (accessToken, userInfo) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/google-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_token: accessToken,
          email: userInfo.email,
          name: userInfo.name,
          sub: userInfo.sub,
          email_verified: userInfo.email_verified,
        }),
      });

      const data = await res.json();
      setLoading(false);

      if (res.ok && data.success) {
        setUser(data.user);
        setToken(data.token);
        return { success: true, user: data.user };
      }

      return { success: false, message: data.message || "Google login failed." };
    } catch (err) {
      setLoading(false);
      return { success: false, message: "Server is unreachable. Please try again later." };
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPLETE DELIVERY SETUP (preserved from original — same UX)
  // ═══════════════════════════════════════════════════════════════════════════
  const completeDeliveryLogin = useCallback(
    (name, phone, location) => {
      if (!pendingDeliveryLogin) return;
      const deliveryUser = {
        ...pendingDeliveryLogin,
        name,
        phone,
        locationCoords: location,
      };
      const deliveryToken = pendingDeliveryLogin.token;
      delete deliveryUser.token;

      setUser(deliveryUser);
      setToken(deliveryToken);
      setShowDeliverySetup(false);
      setPendingDeliveryLogin(null);

      const locationData = {
        partnerName: name,
        phone,
        lat: location?.lat || null,
        lng: location?.lng || null,
        timestamp: Date.now(),
      };
      localStorage.setItem("sgs_delivery_location", JSON.stringify(locationData));

      // Register with server — now includes JWT
      fetch(`${API_URL}/delivery-partners/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${deliveryToken}`,
        },
        body: JSON.stringify({ name, phone }),
      }).catch((err) => console.error("Partner register error:", err));
    },
    [pendingDeliveryLogin]
  );

  // Cancel delivery setup
  const cancelDeliverySetup = useCallback(() => {
    setShowDeliverySetup(false);
    setPendingDeliveryLogin(null);
  }, []);

  // Update delivery location (stored in localStorage for real-time tracking)
  const updateDeliveryLocation = useCallback(
    (lat, lng) => {
      if (!user || user.role !== "delivery") return;
      const locationData = {
        partnerName: user.name,
        phone: user.phone,
        lat,
        lng,
        timestamp: Date.now(),
      };
      localStorage.setItem("sgs_delivery_location", JSON.stringify(locationData));
    },
    [user]
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // LOGOUT
  // ═══════════════════════════════════════════════════════════════════════════
  const logout = () => {
    stopNotificationSound();
    if (user && user.role === "delivery" && token) {
      localStorage.removeItem("sgs_delivery_location");
      fetch(`${API_URL}/delivery-partners/unregister`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: user.name }),
      }).catch((err) => console.error("Partner unregister error:", err));
    }
    setUser(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        authLoading,
        login,
        signup,
        googleLogin,
        googleTokenLogin,
        logout,
        showLoginModal,
        setShowLoginModal,
        loginModalRole,
        setLoginModalRole,
        showCustomerAuthModal,
        setShowCustomerAuthModal,
        showDeliverySetup,
        pendingDeliveryLogin,
        completeDeliveryLogin,
        cancelDeliverySetup,
        updateDeliveryLocation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
