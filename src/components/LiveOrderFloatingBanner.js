import React, { useContext, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FaMotorcycle, FaUtensils, FaClock, FaTimesCircle, FaChevronRight } from "react-icons/fa";
import { OrderContext } from "../context/OrderContext";
import { AuthContext } from "../context/AuthContext";
import "../App.css";

export default function LiveOrderFloatingBanner() {
  const navigate = useNavigate();
  const location = useLocation();
  const { orders } = useContext(OrderContext);
  const { user } = useContext(AuthContext);

  const savedPhone = typeof window !== "undefined" ? localStorage.getItem("sgs_customer_phone") : null;

  // Auto-dismiss cancelled orders if customer visits /my-orders
  useEffect(() => {
    if (location.pathname === "/my-orders" && orders && orders.length > 0) {
      try {
        const savedDismissed = JSON.parse(localStorage.getItem("sgs_dismissed_cancelled_orders") || "[]");
        let updated = false;

        orders.forEach((o) => {
          if (o.status === "cancelled" || o.status === "rejected") {
            const isMyOrder = user
              ? o.userId === user.id ||
                (o.email && user.email && o.email.toLowerCase() === user.email.toLowerCase()) ||
                (o.phone && user.phone && o.phone === user.phone) ||
                (savedPhone && o.phone === savedPhone)
              : savedPhone && o.phone === savedPhone;

            if (isMyOrder && o.id) {
              const idStr = o.id.toString();
              if (!savedDismissed.includes(idStr)) {
                savedDismissed.push(idStr);
                updated = true;
              }
            }
          }
        });

        if (updated) {
          localStorage.setItem("sgs_dismissed_cancelled_orders", JSON.stringify(savedDismissed));
        }
      } catch (e) {
        console.error("Error auto-dismissing cancelled orders:", e);
      }
    }
  }, [location.pathname, orders, user, savedPhone]);

  // Find latest active or non-dismissed cancelled order
  const activeOrder = useMemo(() => {
    if (!orders || orders.length === 0) return null;

    let dismissedIds = [];
    try {
      dismissedIds = JSON.parse(localStorage.getItem("sgs_dismissed_cancelled_orders") || "[]");
    } catch (e) {
      dismissedIds = [];
    }

    const activeList = orders.filter((o) => {
      const isCancelled = o.status === "cancelled" || o.status === "rejected";
      if (isCancelled && o.id && dismissedIds.includes(o.id.toString())) {
        return false; // Skip already opened/dismissed cancelled orders
      }

      const isStatusRelevant = [
        "pending",
        "accepted",
        "preparing",
        "out_for_delivery",
        "cancelled",
        "rejected",
      ].includes(o.status);

      if (!isStatusRelevant) return false;

      if (user) {
        return (
          o.userId === user.id ||
          (o.email && user.email && o.email.toLowerCase() === user.email.toLowerCase()) ||
          (o.phone && user.phone && o.phone === user.phone) ||
          (savedPhone && o.phone === savedPhone)
        );
      }
      if (savedPhone) {
        return o.phone === savedPhone;
      }
      return false;
    });

    if (activeList.length === 0) return null;

    return activeList.sort(
      (a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date)
    )[0];
  }, [orders, user, savedPhone, location.pathname]);

  const isMyOrdersPage = location.pathname === "/my-orders";
  const isExcludedPage =
    isMyOrdersPage ||
    location.pathname === "/admin" ||
    location.pathname === "/delivery" ||
    location.pathname === "/login" ||
    location.pathname === "/signup";

  if (isExcludedPage || !activeOrder) {
    return null;
  }

  // Handle banner click: dismiss if cancelled/rejected, then navigate
  const handleBannerClick = () => {
    if (activeOrder && (activeOrder.status === "cancelled" || activeOrder.status === "rejected")) {
      try {
        const savedDismissed = JSON.parse(localStorage.getItem("sgs_dismissed_cancelled_orders") || "[]");
        const orderIdStr = activeOrder.id.toString();
        if (!savedDismissed.includes(orderIdStr)) {
          savedDismissed.push(orderIdStr);
          localStorage.setItem("sgs_dismissed_cancelled_orders", JSON.stringify(savedDismissed));
        }
      } catch (e) {
        console.error("Error dismissing cancelled order on click:", e);
      }
    }
    navigate("/my-orders");
  };

  // Status & Icon mapping
  let statusText = "Your order is on the way";
  let statusIcon = <FaMotorcycle />;
  const isRejected = activeOrder.status === "cancelled" || activeOrder.status === "rejected";

  if (isRejected) {
    statusText = "Order Cancelled / Rejected";
    statusIcon = <FaTimesCircle />;
  } else if (activeOrder.status === "out_for_delivery") {
    statusText = "Your order is on the way";
    statusIcon = <FaMotorcycle />;
  } else if (activeOrder.status === "preparing" || activeOrder.status === "accepted") {
    statusText = "Preparing your food";
    statusIcon = <FaUtensils />;
  } else if (activeOrder.status === "pending") {
    statusText = "Order Placed • Confirming";
    statusIcon = <FaClock />;
  }

  const displayId = activeOrder.id
    ? activeOrder.id.toString().slice(-6).toUpperCase()
    : "";

  return (
    <div
      className={`img-live-floating-banner ${isRejected ? "is-rejected-banner" : ""}`}
      onClick={handleBannerClick}
    >
      <div className="img-live-banner-content">
        <div className="img-live-banner-icon">
          {statusIcon}
        </div>
        <div className="img-live-banner-text-wrap">
          <span className="img-live-banner-title">{statusText}</span>
          <span className="img-live-banner-sub">
            Order #{displayId} • {isRejected ? "Tap to view details" : "Tap to track"}
          </span>
        </div>
      </div>
      <div className="img-live-banner-arrow">
        <FaChevronRight />
      </div>
    </div>
  );
}
