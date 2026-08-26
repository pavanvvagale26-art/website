import React, { createContext, useState, useEffect, useCallback, useMemo, useContext } from "react";
import { AuthContext } from "./AuthContext";
import { startNotificationSound, stopNotificationSound, startCancellationSound, stopCancellationSound } from "../utils/notificationSound";

export const OrderContext = createContext();

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

// Helper to get today's date string in local time (not UTC)
const getLocalToday = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export function OrderProvider({ children }) {
  const [orders, setOrders] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [serverOnline, setServerOnline] = useState(true);
  const [activeDeliveryPartners, setActiveDeliveryPartners] = useState([]);

  // Track orders that were just cancelled (for alert banners)
  const [cancelledAlertOrders, setCancelledAlertOrders] = useState([]);
  const [acknowledgedCancelIds, setAcknowledgedCancelIds] = useState([]);
  const prevOrdersRef = React.useRef([]);

  // Access token from AuthContext for authenticated requests
  const { token, user } = useContext(AuthContext);

  // Helper to build auth headers
  const authHeaders = useCallback(() => {
    const headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  }, [token]);

  // ── Fetch orders — admin sees all, delivery sees assigned, customers see theirs ──
  const fetchOrders = useCallback(async () => {
    if (!token || !user) {
      setOrders([]);
      return;
    }

    try {
      const endpoint = user.role === "admin"
        ? `${API_URL}/orders`
        : user.role === "delivery"
        ? `${API_URL}/orders/my?partnerName=${encodeURIComponent(user.name || "")}`
        : `${API_URL}/orders/my`;
      const res = await fetch(endpoint, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          // Auth expired or insufficient — don't spam errors
          return;
        }
        throw new Error("Server error");
      }
      const data = await res.json();
      setOrders(data);
      setServerOnline(true);
    } catch {
      setServerOnline(false);
    }
  }, [token, user]);

  // Load on mount
  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Poll every 2 seconds via Web Worker to ensure uninterrupted polling even when tab is in background (Gmail, other websites, apps)
  useEffect(() => {
    let worker = null;
    let fallbackInterval = null;

    try {
      const workerBlob = new Blob(
        [
          `let timer = null;
           self.onmessage = function(e) {
             if (e.data === 'start') {
               if (timer) clearInterval(timer);
               timer = setInterval(() => self.postMessage('tick'), 2000);
             } else if (e.data === 'stop') {
               if (timer) clearInterval(timer);
               timer = null;
             }
           };`
        ],
        { type: "application/javascript" }
      );
      const workerUrl = URL.createObjectURL(workerBlob);
      worker = new Worker(workerUrl);
      worker.onmessage = () => {
        fetchOrders();
      };
      worker.postMessage("start");
    } catch {
      fallbackInterval = setInterval(fetchOrders, 2000);
    }

    return () => {
      if (worker) {
        try {
          worker.postMessage("stop");
          worker.terminate();
        } catch {
          // ignore
        }
      }
      if (fallbackInterval) {
        clearInterval(fallbackInterval);
      }
    };
  }, [fetchOrders]);

  // ── Fetch active delivery partners list (admin only) ───────────────────────
  const fetchDeliveryPartners = useCallback(async () => {
    if (!token || !user || user.role !== "admin") return;
    try {
      const res = await fetch(`${API_URL}/delivery-partners`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setActiveDeliveryPartners(data);
    } catch {
      // silently ignore
    }
  }, [token, user]);

  // Poll delivery partners every 5 seconds (admin only)
  useEffect(() => {
    fetchDeliveryPartners();
    const id = setInterval(fetchDeliveryPartners, 5000);
    return () => clearInterval(id);
  }, [fetchDeliveryPartners]);

  // ── Toast helpers ───────────────────────────────────────────────────────────
  const addToast = useCallback((message, type = "info") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  // ── Add a new order (customer checkout) ────────────────────────────────────
  // NOTE: Prices are NOT sent — backend recalculates from DB menu
  const addOrder = useCallback(async (orderData) => {
    try {
      const res = await fetch(`${API_URL}/orders`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(orderData),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to save order");
      }
      const saved = await res.json();
      setOrders((prev) => [saved, ...prev]);
      addToast("New order placed!", "info");
      return saved;
    } catch (err) {
      console.error("addOrder error:", err.message);
      // Fallback: store locally so the customer's session still works
      const fallback = {
        id: `ORD-${Date.now()}`,
        ...orderData,
        items: orderData.items || [],
        status: "pending",
        deliveryPartner: null,
        createdAt: new Date().toISOString(),
        date: getLocalToday(),
      };
      setOrders((prev) => [fallback, ...prev]);
      addToast("Order placed (offline mode)", "warning");
      return fallback;
    }
  }, [addToast, authHeaders]);

  // ── Update order status (admin action) ─────────────────────────────────────
  const updateOrderStatus = useCallback(async (orderId, newStatus) => {
    stopNotificationSound();
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
    try {
      const isCancel = newStatus === "cancelled";
      const endpoint = isCancel
        ? `${API_URL}/orders/${orderId}/cancel`
        : `${API_URL}/orders/${orderId}`;
      const method = isCancel ? "POST" : "PATCH";
      const res = await fetch(endpoint, {
        method,
        headers: authHeaders(),
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok && newStatus === "out_for_delivery") {
        const updated = await res.json();
        setOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
        );
      }
    } catch (err) {
      console.error("updateOrderStatus error:", err.message);
    }
    const statusLabels = {
      accepted: "Order Accepted",
      preparing: "Order is being Prepared",
      out_for_delivery: "Order is Out for Delivery",
      delivered: "Order Delivered",
      cancelled: "Order Cancelled / Rejected",
    };
    const toastType = newStatus === "cancelled" ? "error" : "success";
    addToast(statusLabels[newStatus] || `Status: ${newStatus}`, toastType);
  }, [addToast, authHeaders]);

  // ── Cancel order (customer/guest/admin action) ──────────────────────────────
  const cancelOrder = useCallback(async (orderId, phone) => {
    stopNotificationSound();
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: "cancelled" } : o))
    );
    try {
      const headers = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${API_URL}/orders/${orderId}/cancel`, {
        method: "POST",
        headers,
        body: JSON.stringify({ phone }),
      });
      if (res.ok) {
        const updated = await res.json();
        setOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
        );
      }
    } catch (err) {
      console.error("cancelOrder error:", err.message);
    }
    addToast("Order Cancelled", "error");
  }, [addToast, token]);

  // ── Accept delivery ─────────────────────────────────────────────────────────────
  const acceptDelivery = useCallback(async (orderId, partnerName, partnerPhone) => {
    stopNotificationSound();
    const nameToUse = (partnerName || user?.name || "Delivery Partner").trim();
    const phoneToUse = (partnerPhone || user?.phone || "").trim() || null;
    const partnerId = user?.id || user?._id || null;
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              deliveryPartner: nameToUse,
              deliveryPartnerName: nameToUse,
              deliveryPartnerPhone: phoneToUse,
              deliveryPartnerId: partnerId,
              assignedTo: null,
              status: "out_for_delivery",
            }
          : o
      )
    );
    try {
      const res = await fetch(`${API_URL}/orders/${orderId}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({
          deliveryPartner: nameToUse,
          deliveryPartnerName: nameToUse,
          deliveryPartnerPhone: phoneToUse,
          assignedTo: null,
          status: "out_for_delivery"
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
        );
      }
    } catch (err) {
      console.error("acceptDelivery error:", err.message);
    }
    addToast("Delivery accepted! Live GPS tracking starting...", "success");
  }, [addToast, authHeaders, user]);

  // ── Reject delivery ─────────────────────────────────────────────────────────────
  const rejectDelivery = useCallback(async (orderId, partnerName) => {
    stopNotificationSound();
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              assignedTo: null,
              deliveryPartner: null,
              rejectedBy: [...(o.rejectedBy || []), partnerName],
            }
          : o
      )
    );
    try {
      const res = await fetch(`${API_URL}/orders/${orderId}/reject`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ partnerName }),
      });
      if (res.ok) {
        const updated = await res.json();
        setOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
        );
      }
    } catch (err) {
      console.error("rejectDelivery error:", err.message);
    }
    addToast("Delivery rejected. Order moved to next partner.", "warning");
  }, [addToast, authHeaders]);

  // ── Mark delivered ──────────────────────────────────────────────────────────
  const markDelivered = useCallback(async (orderId) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: "delivered" } : o))
    );
    try {
      await fetch(`${API_URL}/orders/${orderId}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ status: "delivered" }),
      });
    } catch (err) {
      console.error("markDelivered error:", err.message);
    }
    addToast("Order delivered successfully!", "success");
  }, [addToast, authHeaders]);

  // ── Mark COD payment collected ──────────────────────────────────────────────
  const markCodCollected = useCallback(async (orderId, method) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, codPaymentReceived: true, codCollectionMethod: method }
          : o
      )
    );
    try {
      await fetch(`${API_URL}/orders/${orderId}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ codPaymentReceived: true, codCollectionMethod: method }),
      });
    } catch (err) {
      console.error("markCodCollected error:", err.message);
    }
    const label = method === "cash" ? "Cash received" : "UPI payment scanned";
    addToast(`${label} — ready to mark delivered!`, "success");
  }, [addToast, authHeaders]);

  // ── Derived data ────────────────────────────────────────────────────────────
  const [acknowledgedOrderIds, setAcknowledgedOrderIds] = useState([]);

  // ── Detect newly-cancelled orders and ring cancel sound ─────────────────────
  useEffect(() => {
    if (!user || !token) return;

    const prev = prevOrdersRef.current;
    if (!prev || prev.length === 0) {
      prevOrdersRef.current = orders;
      return;
    }

    // Find orders that just flipped to 'cancelled'
    const newlyCancelled = orders.filter((o) => {
      if (o.status !== "cancelled") return false;
      const prevOrder = prev.find((p) => p.id === o.id);
      // Was NOT cancelled before, IS cancelled now
      return prevOrder && prevOrder.status !== "cancelled";
    });

    if (newlyCancelled.length > 0) {
      // For admin: always alert
      // For delivery: only alert if this partner had accepted the order
      const relevantCancels = newlyCancelled.filter((o) => {
        if (user.role === "admin") return true;
        if (user.role === "delivery") {
          const myName = (user.name || "").trim().toLowerCase();
          const myId = (user.id || user._id || "").toString();
          const partnerName = (o.deliveryPartner || o.deliveryPartnerName || "").trim().toLowerCase();
          const partnerId = (o.deliveryPartnerId || "").toString();
          return partnerName === myName || (myId && partnerId === myId);
        }
        return false;
      });

      if (relevantCancels.length > 0) {
        const notAcknowledged = relevantCancels.filter(
          (o) => !acknowledgedCancelIds.includes(o.id)
        );
        if (notAcknowledged.length > 0) {
          setCancelledAlertOrders((prev) => {
            const existingIds = prev.map((o) => o.id);
            const fresh = notAcknowledged.filter((o) => !existingIds.includes(o.id));
            return [...prev, ...fresh];
          });
          const orderLabel =
            notAcknowledged.length === 1
              ? `Order ${notAcknowledged[0].id}`
              : `${notAcknowledged.length} orders`;
          startCancellationSound(
            "❌ Order Cancelled!",
            user.role === "delivery"
              ? `Customer cancelled ${orderLabel}. Stop the delivery!`
              : `Customer cancelled ${orderLabel}.`
          );
        }
      }
    }

    prevOrdersRef.current = orders;
  }, [orders, user, token, acknowledgedCancelIds]);

  const acknowledgeCancelAlert = useCallback((orderIds) => {
    const ids = Array.isArray(orderIds) ? orderIds : [orderIds];
    setAcknowledgedCancelIds((prev) => [...prev, ...ids]);
    setCancelledAlertOrders((prev) => prev.filter((o) => !ids.includes(o.id)));
    stopCancellationSound();
  }, []);

  const todayOrders = useMemo(
    () => {
      const today = getLocalToday();
      return orders.filter(
        (o) =>
          o.date === today ||
          o.status === "pending" ||
          o.status === "out_for_delivery" ||
          o.status === "preparing" ||
          o.status === "accepted"
      );
    },
    [orders]
  );

  // Admin pending orders awaiting response
  const adminPendingOrders = useMemo(() => {
    if (!user || user.role !== "admin") return [];
    return (todayOrders || []).filter(
      (o) => o.status === "pending" && !acknowledgedOrderIds.includes(o.id)
    );
  }, [todayOrders, user, acknowledgedOrderIds]);

  // Delivery available/assigned orders awaiting response
  const deliveryPendingOrders = useMemo(() => {
    if (!user || user.role !== "delivery") return [];
    const myName = (user.name || "").trim().toLowerCase();
    return (todayOrders || []).filter((o) => {
      // Must be out for delivery
      if (o.status !== "out_for_delivery") return false;
      // If already accepted by a partner, stop ringing
      if (o.deliveryPartner) return false;

      // Check if rejected by this user
      const rejectedList = (o.rejectedBy || []).map((n) => (n || "").trim().toLowerCase());
      if (myName && rejectedList.includes(myName)) return false;

      // If assigned specifically to another partner, do not ring for this partner
      if (o.assignedTo) {
        const assignedName = o.assignedTo.trim().toLowerCase();
        if (myName && assignedName !== myName) return false;
      }

      // Check if silenced by user in current session
      if (acknowledgedOrderIds.includes(o.id)) return false;

      return true;
    });
  }, [todayOrders, user, acknowledgedOrderIds]);

  // ── Global Sound Ringing Controller across entire app / all pages ──────────
  useEffect(() => {
    // If logged out or no token, NEVER ring
    if (!user || !token) {
      stopNotificationSound();
      return;
    }

    if (user.role === "admin") {
      if (adminPendingOrders.length > 0) {
        startNotificationSound(
          "admin_pending",
          "🔔 New Order Received!",
          `You have ${adminPendingOrders.length} new customer order(s) awaiting your response.`
        );
      } else {
        stopNotificationSound();
      }
    } else if (user.role === "delivery") {
      if (deliveryPendingOrders.length > 0) {
        startNotificationSound(
          "delivery_pending",
          "🛵 New Delivery Order Assigned!",
          `You have ${deliveryPendingOrders.length} delivery order(s) out for delivery. Click to accept or reject.`
        );
      } else {
        stopNotificationSound();
      }
    } else {
      stopNotificationSound();
    }
  }, [user, token, adminPendingOrders.length, deliveryPendingOrders.length]);

  const silenceNotification = useCallback((orderIds) => {
    if (Array.isArray(orderIds)) {
      setAcknowledgedOrderIds((prev) => [...prev, ...orderIds]);
    } else if (orderIds) {
      setAcknowledgedOrderIds((prev) => [...prev, orderIds]);
    }
    stopNotificationSound();
  }, []);

  const analytics = useMemo(
    () => ({
      totalOrders: todayOrders.length,
      revenue: todayOrders.reduce((sum, o) => sum + (o.total || 0), 0),
      activeDeliveries: 0,
      pending: todayOrders.filter((o) => o.status === "pending").length,
      preparing: todayOrders.filter((o) => o.status === "preparing").length,
      delivered: todayOrders.filter((o) => o.status === "delivered").length,
    }),
    [todayOrders]
  );

  // ── Get orders for a specific customer (by phone, for MyOrders page) ───────
  // NOTE: Since customers now only receive their own orders from the API,
  // this client-side filter is an extra UX helper only — not a security boundary.
  const getCustomerOrders = useCallback(
    (phone) => {
      if (!phone) return [];
      return orders.filter((o) => o.phone === phone);
    },
    [orders]
  );

  return (
    <OrderContext.Provider
      value={{
        orders,
        todayOrders,
        analytics,
        toasts,
        serverOnline,
        activeDeliveryPartners,
        acknowledgedOrderIds,
        adminPendingOrders,
        deliveryPendingOrders,
        cancelledAlertOrders,
        silenceNotification,
        acknowledgeCancelAlert,
        addToast,
        updateOrderStatus,
        cancelOrder,
        acceptDelivery,
        rejectDelivery,
        markDelivered,
        markCodCollected,
        addOrder,
        getCustomerOrders,
        refreshOrders: fetchOrders,
      }}
    >
      {children}
    </OrderContext.Provider>
  );
}
