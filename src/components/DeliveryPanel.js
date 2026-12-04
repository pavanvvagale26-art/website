import React, { useContext, useEffect, useRef, useState, useMemo, useCallback } from "react";
import { AuthContext } from "../context/AuthContext";
import { OrderContext } from "../context/OrderContext";
import { useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  FaSignOutAlt, FaCheck, FaTimes, FaMapMarkerAlt,
  FaMotorcycle, FaCheckCircle, FaBox, FaTruck,
  FaExternalLinkAlt, FaDirections, FaPhone, FaCommentAlt,
  FaSatelliteDish, FaMoneyBillWave, FaQrcode, FaMobileAlt,
  FaUser, FaBell, FaVolumeMute, FaLock
} from "react-icons/fa";
import { stopNotificationSound, primeAudio, requestNotificationPermission } from "../utils/notificationSound";
import { API_URL } from "../utils/api";
import "../App.css";

// ——— UPI CONFIG (same as customer checkout) ———
const UPI_ID = "8431656808@axl";
const MERCHANT_NAME = "SGS Restaurant";

function buildUpiUrl(amount, orderId) {
  const params = new URLSearchParams({
    pa: UPI_ID,
    pn: MERCHANT_NAME,
    am: amount.toFixed(2),
    cu: "INR",
    tn: `Order ${orderId}`,
  });
  return `upi://pay?${params.toString()}`;
}

// Opens Google Maps with directions from current position to customer location
const openGoogleMapsRoute = (order) => {
  let destination;
  if (order.coords && order.coords.lat && order.coords.lng) {
    destination = `${order.coords.lat},${order.coords.lng}`;
  } else if (order.location && order.location !== "Not provided") {
    destination = encodeURIComponent(order.location);
  } else {
    alert("No delivery location available for this order.");
    return;
  }
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving`;
  window.open(mapsUrl, "_blank");
};

export default function DeliveryPanel() {
  const { user, token, logout, updateDeliveryLocation, authLoading, setShowLoginModal, setLoginModalRole } = useContext(AuthContext);
  const {
    todayOrders,
    acceptDelivery,
    rejectDelivery,
    markDelivered,
    markCodCollected,
    refreshOrders,
    deliveryPendingOrders,
    silenceNotification,
  } = useContext(OrderContext);
  const navigate = useNavigate();

  const [locationActive, setLocationActive] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [lastLocation, setLastLocation] = useState(null);
  const [showQrFor, setShowQrFor] = useState(null); // orderId for which QR is open
  const [refreshing, setRefreshing] = useState(false);
  const [notifPermission, setNotifPermission] = useState(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "granted"
  );
  const watchIdRef = useRef(null);
  const lastSentTimeRef = useRef(0);
  const isLoggingOutRef = useRef(false);

  // Detect if running on HTTP (geolocation blocked on mobile without HTTPS)
  const isHttp = typeof window !== "undefined" && window.location.protocol === "http:" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1";

  const handleRequestNotification = useCallback(async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    }
  }, []);

  const handleRequestLocation = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setLocationError("Geolocation is not supported by your device or browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationError("");
        setLocationActive(true);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError("Location permission denied. Please allow location access in your browser/device settings, then refresh.");
        } else {
          setLocationError("Could not get location: " + err.message);
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshOrders();
    setTimeout(() => setRefreshing(false), 600);
  };

  useEffect(() => {
    primeAudio();
    requestNotificationPermission();
    if (!authLoading && !isLoggingOutRef.current && (!user || user.role !== "delivery")) {
      setLoginModalRole("delivery");
      setShowLoginModal(true);
    }
    // Update notification permission state on mount
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    }
  }, [user, authLoading, setLoginModalRole, setShowLoginModal]);

  // Orders accepted/being delivered by this delivery partner
  const myOrders = useMemo(() => {
    if (!user) return [];
    const myName = (user.name || "").trim().toLowerCase();
    const myId = (user.id || user._id || "").toString();
    return (todayOrders || []).filter((o) => {
      if (o.deliveryPartnerId && o.deliveryPartnerId === myId) return true;
      if (o.deliveryPartner && o.deliveryPartner.trim().toLowerCase() === myName) return true;
      return false;
    });
  }, [todayOrders, user]);

  const activeDeliveries = useMemo(() => {
    return myOrders.filter((o) => o.status === "out_for_delivery");
  }, [myOrders]);

  const completedDeliveries = useMemo(() => {
    return myOrders.filter((o) => o.status === "delivered");
  }, [myOrders]);

  // ── Continuous Geolocation tracking & streaming to backend ───────────────────
  useEffect(() => {
    if (!user || user.role !== "delivery") return;

    if (!("geolocation" in navigator)) {
      setLocationError("Geolocation is not supported by your device/browser.");
      return;
    }

    const onLocationSuccess = (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setLocationActive(true);
      setLocationError("");
      setLastLocation({ lat, lng });
      updateDeliveryLocation(lat, lng);

      // Throttle backend streaming to every 3 seconds while delivering
      const now = Date.now();
      if (now - lastSentTimeRef.current >= 3000) {
        lastSentTimeRef.current = now;

        // Send latest GPS location to all active delivery orders
        if (activeDeliveries.length > 0 && token) {
          activeDeliveries.forEach((order) => {
            const targetOrderId = order.id || order.orderId;
            if (!targetOrderId) return;
            fetch(`${API_URL}/orders/${targetOrderId}/delivery-location`, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ latitude: lat, longitude: lng }),
            }).catch((err) => {
              console.warn(`Failed to update GPS for ${targetOrderId}:`, err.message);
            });
          });
        }
      }
    };

    const onLocationError = (err) => {
      setLocationActive(false);
      switch (err.code) {
        case err.PERMISSION_DENIED:
          setLocationError("Location permission is required to provide live delivery tracking. Please allow location access in your browser/device settings.");
          break;
        case err.POSITION_UNAVAILABLE:
          setLocationError("GPS location unavailable. Please ensure your device location is turned on.");
          break;
        case err.TIMEOUT:
          setLocationError("GPS request timed out. Retrying...");
          break;
        default:
          setLocationError("Unable to retrieve device GPS coordinates.");
      }
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      onLocationSuccess,
      onLocationError,
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 10000,
      }
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [user, token, activeDeliveries, updateDeliveryLocation]);

  // Orders specifically assigned to THIS partner, OR unassigned out_for_delivery orders (safety net)
  const availableOrders = useMemo(() => {
    const myName = (user?.name || "").trim().toLowerCase();
    return (todayOrders || []).filter((o) => {
      if (o.status !== "out_for_delivery") return false;
      if (o.deliveryPartner) return false;

      const rejectedList = (o.rejectedBy || []).map((n) => (n || "").trim().toLowerCase());
      if (myName && rejectedList.includes(myName)) return false;

      if (o.assignedTo) {
        const assignedName = o.assignedTo.trim().toLowerCase();
        if (myName && assignedName !== myName) {
          return false;
        }
      }

      return true;
    });
  }, [todayOrders, user?.name]);

  // Unhandled available orders awaiting response from global state
  const unhandledAvailableOrders = deliveryPendingOrders || [];

  if (authLoading) return null;

  if (!user || user.role !== "delivery") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", background: "#f8fafc" }}>
        <div style={{ maxWidth: "420px", width: "100%", background: "#fff", borderRadius: "16px", padding: "32px", textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.08)" }}>
          <h2 style={{ marginBottom: "8px", color: "#1e293b" }}>Delivery Partner Panel</h2>
          <p style={{ marginBottom: "20px", color: "#64748b", fontSize: "0.95rem" }}>
            Please sign in with a Delivery Partner account to access this panel.
          </p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => { setLoginModalRole("delivery"); setShowLoginModal(true); }}
              style={{ background: "#e10600", color: "#fff", border: "none", borderRadius: "10px", padding: "10px 20px", fontWeight: 700, cursor: "pointer" }}
            >
              Sign In as Delivery
            </button>
            <button
              type="button"
              onClick={() => navigate("/")}
              style={{ background: "#e2e8f0", color: "#334155", border: "none", borderRadius: "10px", padding: "10px 20px", fontWeight: 600, cursor: "pointer" }}
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    isLoggingOutRef.current = true;
    stopNotificationSound();
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    logout();
    navigate("/");
  };

  return (
    <div className="delivery-panel">
      {/* ── LIVE RINGING ALERT BANNER FOR NEW DELIVERY ASSIGNMENT ── */}
      {unhandledAvailableOrders.length > 0 && (
        <div className="delivery-order-alert-banner">
          <div className="alert-banner-left">
            <span className="alert-bell-pulse"><FaBell /></span>
            <div className="alert-banner-text">
              <strong>New Delivery Assigned! ({unhandledAvailableOrders.length})</strong>
              <p>Audio notification ringing. Respond below to accept or reject.</p>
            </div>
          </div>
          <div className="alert-banner-actions">
            <button
              type="button"
              className="alert-action-btn alert-mute-btn"
              onClick={() => {
                silenceNotification(unhandledAvailableOrders.map((o) => o.id));
              }}
              title="Silence Sound"
            >
              <FaVolumeMute /> Stop Ringing
            </button>
          </div>
        </div>
      )}

      {/* HTTPS warning for mobile geolocation */}
      {isHttp && (
        <div className="delivery-gps-warning-banner" style={{ background: "#fff7ed", borderLeft: "4px solid #f59e0b", padding: "12px 16px", margin: "10px 16px", borderRadius: "8px", color: "#92400e", display: "flex", alignItems: "center", gap: "10px" }}>
          <FaLock style={{ flexShrink: 0 }} />
          <div>
            <strong>⚠️ HTTPS Required on Mobile:</strong> Live GPS tracking requires a secure (HTTPS) connection on mobile browsers. Please use the HTTPS URL for full functionality.
          </div>
        </div>
      )}

      {/* Notification permission prompt */}
      {notifPermission !== "granted" && (
        <div className="delivery-gps-warning-banner" style={{ background: "#eff6ff", borderLeft: "4px solid #3b82f6", padding: "12px 16px", margin: "10px 16px", borderRadius: "8px", color: "#1e40af", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <FaBell />
            <span><strong>Enable Notifications</strong> to receive new delivery alerts even when you are on another app or website.</span>
          </div>
          <button
            onClick={handleRequestNotification}
            style={{ flexShrink: 0, background: "#3b82f6", color: "#fff", border: "none", borderRadius: "8px", padding: "8px 14px", fontWeight: 700, cursor: "pointer", fontSize: "0.85rem" }}
          >
            Enable
          </button>
        </div>
      )}

      {/* GPS Location Warning / Live Banner */}
      {locationError && (
        <div className="delivery-gps-warning-banner" style={{ background: "#fef2f2", borderLeft: "4px solid #ef4444", padding: "12px 16px", margin: "10px 16px", borderRadius: "8px", color: "#991b1b" }}>
          <div style={{ marginBottom: "8px" }}>
            <strong>📍 GPS Warning:</strong> {locationError}
          </div>
          <button
            onClick={handleRequestLocation}
            style={{ background: "#ef4444", color: "#fff", border: "none", borderRadius: "8px", padding: "8px 16px", fontWeight: 700, cursor: "pointer", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "6px" }}
          >
            <FaMapMarkerAlt /> Enable Location Access
          </button>
        </div>
      )}

      {locationActive && activeDeliveries.length > 0 && (
        <div className="delivery-gps-active-banner" style={{ background: "#f0fdf4", borderLeft: "4px solid #22c55e", padding: "10px 16px", margin: "10px 16px", borderRadius: "8px", color: "#166534", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" }}>
          <span style={{ display: "inline-block", width: "10px", height: "10px", borderRadius: "50%", background: "#22c55e" }}></span>
          <strong>Live GPS Active:</strong> Streaming real-time coordinates to customer ({activeDeliveries.length} active {activeDeliveries.length === 1 ? "delivery" : "deliveries"}).
        </div>
      )}

      {/* Top Header */}
      <header className="delivery-header">
        <div className="delivery-header-left">
          <FaMotorcycle className="delivery-header-icon" />
          <div>
            <h2>Delivery Dashboard</h2>
            <p>Welcome, {user.name}</p>
          </div>
        </div>
        <div className="delivery-header-right">
          {/* Location Sharing Indicator */}
          <div className={`location-badge ${locationActive ? "location-active" : "location-inactive"}`}>
            <FaSatelliteDish className={locationActive ? "pulse-icon" : ""} />
            <span>{locationActive ? "GPS Live" : "GPS Idle"}</span>
          </div>
          <button
            className="d-refresh-btn"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh orders"
          >
            <FaSatelliteDish className={refreshing ? "spin-icon" : ""} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
          <button className="delivery-logout-btn" onClick={handleLogout}>
            <FaSignOutAlt /> Sign Out
          </button>
        </div>
      </header>

      {/* Partner Info Strip */}
      <div className="delivery-partner-info-strip">
        <div className="dp-info-item">
          <FaMotorcycle />
          <span>{user.name}</span>
        </div>
        <div className="dp-info-item">
          <FaPhone />
          <span>{user.phone || "N/A"}</span>
        </div>
        <div className="dp-info-item">
          <FaMapMarkerAlt />
          <span>
            {lastLocation
              ? `${lastLocation.lat.toFixed(4)}, ${lastLocation.lng.toFixed(4)}`
              : "Locating..."}
          </span>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="delivery-stats-strip">
        <div className="d-stat">
          <FaBox />
          <div>
            <span className="d-stat-value">{availableOrders.length}</span>
            <span className="d-stat-label">Available</span>
          </div>
        </div>
        <div className="d-stat">
          <FaTruck />
          <div>
            <span className="d-stat-value">{activeDeliveries.length}</span>
            <span className="d-stat-label">In Progress</span>
          </div>
        </div>
        <div className="d-stat">
          <FaCheckCircle />
          <div>
            <span className="d-stat-value">{completedDeliveries.length}</span>
            <span className="d-stat-label">Delivered</span>
          </div>
        </div>
      </div>

      <div className="delivery-content">
        {/* Available Orders */}
        <section className="delivery-section">
          <h3 className="delivery-section-title">
            <FaBox /> Available Orders
            {availableOrders.length > 0 && (
              <span className="section-count">{availableOrders.length}</span>
            )}
          </h3>

          {availableOrders.length === 0 ? (
            <div className="delivery-empty">
              <FaCheckCircle />
              <p>No orders available for pickup right now.</p>
              <small>New orders will appear here automatically.</small>
            </div>
          ) : (
            <div className="delivery-orders-grid">
              {availableOrders.map((order) => {
                const hasMultiItems = order.items && order.items.length > 1;
                const orderItems = order.items && order.items.length > 0 ? order.items : [{ name: order.item, price: order.price, qty: order.qty, total: order.total, img: order.img }];
                return (
                <div key={order.id} className={`delivery-order-card ${hasMultiItems ? 'order-multi-item' : ''}`}>
                  <div className="d-order-top">
                    {!hasMultiItems && (
                      <img src={orderItems[0].img} alt={orderItems[0].name} className="d-order-img" />
                    )}
                    <div className="d-order-info">
                      <span className="d-order-id">{order.id}</span>
                      <h4>{hasMultiItems ? `${orderItems.length} Items` : orderItems[0].name}</h4>
                      <p>Total Qty: {order.qty} &bull; ₹{order.total}</p>
                    </div>
                  </div>
                  {hasMultiItems && (
                    <div className="order-items-list">
                      {orderItems.map((it, idx) => (
                        <div key={idx} className="order-item-row">
                          <img src={it.img} alt={it.name} className="order-item-thumb" />
                          <div className="order-item-info">
                            <span className="order-item-name">{it.name}</span>
                            <span className="order-item-meta">Qty: {it.qty} &bull; ₹{it.total}</span>
                          </div>
                        </div>
                      ))}
                      <div className="order-items-total">
                        <span>Combined Total</span>
                        <span>₹{order.total}</span>
                      </div>
                    </div>
                  )}
                  <div
                    className="d-order-location d-order-location-clickable"
                    onClick={() => openGoogleMapsRoute(order)}
                    title="Open route using saved customer coordinates"
                  >
                    <FaMapMarkerAlt />
                    <span>
                      {order.location}
                      {order.coords?.lat && order.coords?.lng && (
                        <small className="d-coords-badge">📍 ({Number(order.coords.lat).toFixed(4)}, {Number(order.coords.lng).toFixed(4)})</small>
                      )}
                    </span>
                    <FaExternalLinkAlt className="d-location-link-icon" />
                  </div>
                  <div className="d-customer-card-row">
                    <div className="d-customer-left">
                      <div className="d-customer-avatar-wrap">
                        <div className="d-customer-avatar">
                          <FaUser />
                        </div>
                      </div>
                      <div className="d-customer-info">
                        <h4 className="d-customer-name">
                          {(order.customer || "Customer").toUpperCase()}
                        </h4>
                        <span className="d-customer-sub">Customer</span>
                      </div>
                    </div>
                    <a
                      href={`tel:${order.phone || "7892271507"}`}
                      className="d-customer-call-circle"
                      title={`Call ${order.customer || "Customer"}`}
                    >
                      <FaPhone />
                    </a>
                  </div>
                  {order.deliveryInstructions && (
                    <div className="d-order-instructions">
                      <FaCommentAlt className="d-inst-icon" />
                      <span><strong>Instructions:</strong> {order.deliveryInstructions}</span>
                    </div>
                  )}
                  <div className="d-order-actions">
                    <button
                      className="d-accept-btn"
                      onClick={() => acceptDelivery(order.id, user.name, user.phone)}
                    >
                      <FaCheck /> Accept
                    </button>
                    <button
                      className="d-reject-btn"
                      onClick={() => rejectDelivery(order.id, user.name)}
                    >
                      <FaTimes /> Reject
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>

        {/* My Active Deliveries */}
        <section className="delivery-section">
          <h3 className="delivery-section-title">
            <FaTruck /> My Active Deliveries
            {activeDeliveries.length > 0 && (
              <span className="section-count active-count">{activeDeliveries.length}</span>
            )}
          </h3>

          {activeDeliveries.length === 0 ? (
            <div className="delivery-empty">
              <FaMotorcycle />
              <p>No active deliveries.</p>
            </div>
          ) : (
            <div className="delivery-orders-grid">
              {activeDeliveries.map((order) => {
                const hasMultiItems = order.items && order.items.length > 1;
                const orderItems = order.items && order.items.length > 0 ? order.items : [{ name: order.item, price: order.price, qty: order.qty, total: order.total, img: order.img }];
                return (
                <div key={order.id} className={`delivery-order-card active-delivery-card ${hasMultiItems ? 'order-multi-item' : ''}`}>
                  <div className="d-order-top">
                    {!hasMultiItems && (
                      <img src={orderItems[0].img} alt={orderItems[0].name} className="d-order-img" />
                    )}
                    <div className="d-order-info">
                      <span className="d-order-id">{order.id}</span>
                      <h4>{hasMultiItems ? `${orderItems.length} Items` : orderItems[0].name}</h4>
                      <p>Total Qty: {order.qty} &bull; ₹{order.total}</p>
                    </div>
                  </div>
                  {hasMultiItems && (
                    <div className="order-items-list">
                      {orderItems.map((it, idx) => (
                        <div key={idx} className="order-item-row">
                          <img src={it.img} alt={it.name} className="order-item-thumb" />
                          <div className="order-item-info">
                            <span className="order-item-name">{it.name}</span>
                            <span className="order-item-meta">Qty: {it.qty} &bull; ₹{it.total}</span>
                          </div>
                        </div>
                      ))}
                      <div className="order-items-total">
                        <span>Combined Total</span>
                        <span>₹{order.total}</span>
                      </div>
                    </div>
                  )}
                  <div
                    className="d-order-location d-order-location-clickable"
                    onClick={() => openGoogleMapsRoute(order)}
                    title="Open route using saved customer coordinates"
                  >
                    <FaMapMarkerAlt />
                    <span>
                      {order.location}
                      {order.coords?.lat && order.coords?.lng && (
                        <small className="d-coords-badge">📍 ({Number(order.coords.lat).toFixed(4)}, {Number(order.coords.lng).toFixed(4)})</small>
                      )}
                    </span>
                    <FaExternalLinkAlt className="d-location-link-icon" />
                  </div>
                  <div className="d-customer-card-row">
                    <div className="d-customer-left">
                      <div className="d-customer-avatar-wrap">
                        <div className="d-customer-avatar">
                          <FaUser />
                        </div>
                      </div>
                      <div className="d-customer-info">
                        <h4 className="d-customer-name">
                          {(order.customer || "Customer").toUpperCase()}
                        </h4>
                        <span className="d-customer-sub">Customer</span>
                      </div>
                    </div>
                    <a
                      href={`tel:${order.phone || "7892271507"}`}
                      className="d-customer-call-circle"
                      title={`Call ${order.customer || "Customer"}`}
                    >
                      <FaPhone />
                    </a>
                  </div>
                  {order.deliveryInstructions && (
                    <div className="d-order-instructions">
                      <FaCommentAlt className="d-inst-icon" />
                      <span><strong>Instructions:</strong> {order.deliveryInstructions}</span>
                    </div>
                  )}
                  {/* Navigate to Customer button */}
                  <button
                    className="d-navigate-btn"
                    onClick={() => openGoogleMapsRoute(order)}
                  >
                    <FaDirections /> Navigate to Customer
                  </button>

                  {/* ── COD PAYMENT COLLECTION CARD ── */}
                  {order.paymentMethod === "cod" && (
                    <div className={`cod-collect-card ${order.codPaymentReceived ? "cod-collect-card--done" : ""
                      }`}>
                      <div className="cod-collect-header">
                        <FaMoneyBillWave className="cod-collect-icon" />
                        <div>
                          <span className="cod-collect-title">
                            {order.codPaymentReceived
                              ? order.codCollectionMethod === "upi_scan"
                                ? "✅ UPI Payment Received"
                                : "✅ Cash Received"
                              : "Collect Payment"}
                          </span>
                          <span className="cod-collect-amount">₹{order.total?.toFixed(2)}</span>
                        </div>
                      </div>

                      {!order.codPaymentReceived && (
                        <>
                          {/* QR Toggle */}
                          <button
                            className="cod-show-qr-btn"
                            onClick={() =>
                              setShowQrFor(showQrFor === order.id ? null : order.id)
                            }
                          >
                            <FaQrcode />
                            {showQrFor === order.id ? "Hide QR" : "Show UPI QR for Customer"}
                          </button>

                          {/* UPI QR Code */}
                          {showQrFor === order.id && (
                            <div className="cod-qr-section">
                              <p className="cod-qr-hint">Customer scans this to pay ₹{order.total?.toFixed(2)}</p>
                              <div className="cod-qr-wrapper">
                                <QRCodeSVG
                                  value={buildUpiUrl(order.total || 0, order.id)}
                                  size={180}
                                  level="H"
                                  includeMargin={true}
                                  bgColor="#ffffff"
                                  fgColor="#1e293b"
                                />
                              </div>
                              <p className="cod-upi-id">UPI ID: <strong>{UPI_ID}</strong></p>
                              <button
                                className="cod-upi-collected-btn"
                                onClick={() => {
                                  markCodCollected(order.id, "upi_scan");
                                  setShowQrFor(null);
                                }}
                              >
                                <FaMobileAlt /> Customer Scanned & Paid
                              </button>
                            </div>
                          )}

                          {/* Cash Button */}
                          <button
                            className="cod-cash-btn"
                            onClick={() => markCodCollected(order.id, "cash")}
                          >
                            <FaMoneyBillWave /> Cash Received from Customer
                          </button>
                        </>
                      )}

                      {order.codPaymentReceived && (
                        <div className="cod-payment-confirmed-msg">
                          <FaCheckCircle />
                          <span>
                            {order.codCollectionMethod === "upi_scan"
                              ? "UPI payment scanned at doorstep"
                              : "Cash collected from customer"}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="d-order-actions">
                    <button
                      className={`d-delivered-btn ${order.paymentMethod === "cod" && !order.codPaymentReceived
                          ? "d-delivered-btn--disabled"
                          : ""
                        }`}
                      onClick={() => {
                        if (order.paymentMethod === "cod" && !order.codPaymentReceived) {
                          return; // block if COD not yet collected
                        }
                        markDelivered(order.id);
                      }}
                      title={
                        order.paymentMethod === "cod" && !order.codPaymentReceived
                          ? "Collect payment first before marking delivered"
                          : "Mark as Delivered"
                      }
                    >
                      <FaCheckCircle /> Mark as Delivered
                      {order.paymentMethod === "cod" && !order.codPaymentReceived && (
                        <span className="d-delivered-lock-hint"> (Collect payment first)</span>
                      )}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Completed Deliveries */}
        {completedDeliveries.length > 0 && (
          <section className="delivery-section">
            <h3 className="delivery-section-title">
              <FaCheckCircle /> Completed Today
              <span className="section-count completed-count">{completedDeliveries.length}</span>
            </h3>
            <div className="delivery-orders-grid">
              {completedDeliveries.map((order) => {
                const hasMultiItems = order.items && order.items.length > 1;
                const orderItems = order.items && order.items.length > 0 ? order.items : [{ name: order.item, price: order.price, qty: order.qty, total: order.total, img: order.img }];
                return (
                <div key={order.id} className={`delivery-order-card completed-card ${hasMultiItems ? 'order-multi-item' : ''}`}>
                  <div className="d-order-top">
                    {!hasMultiItems && (
                      <img src={orderItems[0].img} alt={orderItems[0].name} className="d-order-img" />
                    )}
                    <div className="d-order-info">
                      <span className="d-order-id">{order.id}</span>
                      <h4>{hasMultiItems ? `${orderItems.length} Items` : orderItems[0].name}</h4>
                      <p>Total Qty: {order.qty} &bull; ₹{order.total}</p>
                    </div>
                  </div>
                  {hasMultiItems && (
                    <div className="order-items-list">
                      {orderItems.map((it, idx) => (
                        <div key={idx} className="order-item-row">
                          <img src={it.img} alt={it.name} className="order-item-thumb" />
                          <div className="order-item-info">
                            <span className="order-item-name">{it.name}</span>
                            <span className="order-item-meta">Qty: {it.qty} &bull; ₹{it.total}</span>
                          </div>
                        </div>
                      ))}
                      <div className="order-items-total">
                        <span>Combined Total</span>
                        <span>₹{order.total}</span>
                      </div>
                    </div>
                  )}
                  <div
                    className="d-order-location d-order-location-clickable"
                    onClick={() => openGoogleMapsRoute(order)}
                    title="Open route using saved customer coordinates"
                  >
                    <FaMapMarkerAlt />
                    <span>
                      {order.location}
                      {order.coords?.lat && order.coords?.lng && (
                        <small className="d-coords-badge">📍 ({Number(order.coords.lat).toFixed(4)}, {Number(order.coords.lng).toFixed(4)})</small>
                      )}
                    </span>
                    <FaExternalLinkAlt className="d-location-link-icon" />
                  </div>
                  {order.deliveryInstructions && (
                    <div className="d-order-instructions">
                      <FaCommentAlt className="d-inst-icon" />
                      <span><strong>Instructions:</strong> {order.deliveryInstructions}</span>
                    </div>
                  )}
                  <div className="completed-badge">
                    <FaCheckCircle /> Delivered
                  </div>
                </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
