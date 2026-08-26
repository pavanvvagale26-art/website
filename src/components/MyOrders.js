import React, { useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { OrderContext } from "../context/OrderContext";
import OrderTrackingSection from "./OrderTrackingSection";
import {
  FaArrowLeft,
  FaPhone,
  FaShoppingBag,
  FaSearch,
  FaMotorcycle,
  FaBan,
  FaCheck,
  FaReceipt,
  FaUtensils,
  FaRegDotCircle,
  FaChevronDown,
  FaChevronUp,
} from "react-icons/fa";
import "../App.css";

const STATUS_LABELS = {
  pending: "Pending",
  accepted: "Accepted",
  preparing: "Preparing",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled / Rejected",
};

const STATUS_BADGE_CLASSES = {
  pending: "status-badge-pending",
  accepted: "status-badge-accepted",
  preparing: "status-badge-preparing",
  out_for_delivery: "status-badge-out-for-delivery",
  delivered: "status-badge-delivered",
  cancelled: "status-badge-cancelled",
};

const formatDateFull = (isoStr) => {
  if (!isoStr) return "Just now";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "Recently";
  const day = d.getDate();
  const month = d.toLocaleString("en-US", { month: "short" });
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${day} ${month} ${year} • ${hours}:${minutes} ${ampm}`;
};

const formatDateShort = (isoStr) => {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "";
  const day = d.getDate();
  const month = d.toLocaleString("en-US", { month: "short" });
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${day} ${month} • ${hours}:${minutes} ${ampm}`;
};

export default function MyOrders() {
  const navigate = useNavigate();
  const { updateOrderStatus, cancelOrder } = useContext(OrderContext);
  const [phone, setPhone] = useState("");
  const [searchedPhone, setSearchedPhone] = useState("");
  const [customerOrders, setCustomerOrders] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // Track which order cards have their items expanded
  const [expandedItems, setExpandedItems] = useState({});

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

  // Auto-load if phone was previously saved
  useEffect(() => {
    const savedPhone = localStorage.getItem("sgs_customer_phone");
    if (savedPhone) {
      setPhone(savedPhone);
      setSearchedPhone(savedPhone);
      setHasSearched(true);
    }
  }, []);

  // Fetch orders from backend by phone number — never clears existing orders during polling
  useEffect(() => {
    if (!searchedPhone) return;

    let isMounted = true;
    let isFirstLoad = true;

    const fetchOrdersByPhone = async () => {
      // Only show loading spinner on first fetch, not on background polls
      if (isFirstLoad && isMounted) setIsLoading(true);

      try {
        const res = await fetch(
          `${API_URL}/orders/by-phone/${encodeURIComponent(searchedPhone)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const remoteOrders = await res.json();
          if (Array.isArray(remoteOrders) && isMounted) {
            // Always replace with fresh data from server — server is source of truth
            // Never show another customer's data: we query strictly by this phone number
            setCustomerOrders(remoteOrders);
          }
        }
      } catch (err) {
        console.warn("Could not fetch orders by phone:", err.message);
        // Do NOT clear existing orders on network error — keep showing last known state
      } finally {
        if (isFirstLoad && isMounted) {
          setIsLoading(false);
          isFirstLoad = false;
        }
      }
    };

    fetchOrdersByPhone();
    // Poll every 5 seconds to pick up status updates (reduced from 3s to ease server load)
    const interval = setInterval(fetchOrdersByPhone, 5000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  // Only re-run when the searched phone changes — NOT on every context update
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchedPhone, API_URL]);

  const handleSearch = () => {
    if (!phone.trim() || !/^[6-9]\d{9}$/.test(phone.trim())) return;
    const trimmed = phone.trim();
    localStorage.setItem("sgs_customer_phone", trimmed);
    setSearchedPhone(trimmed);
    setHasSearched(true);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const toggleItems = (idx) => {
    setExpandedItems((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Group orders by order batch (same createdAt timestamp within 3 seconds = same batch)
  const groupedOrders = useCallback(() => {
    const groups = [];
    const used = new Set();

    customerOrders.forEach((order) => {
      const orderIdentifier = order.id || order.orderId;
      if (used.has(orderIdentifier)) return;
      const batch = [order];
      used.add(orderIdentifier);

      customerOrders.forEach((other) => {
        const otherIdentifier = other.id || other.orderId;
        if (used.has(otherIdentifier)) return;
        const timeDiff = Math.abs(
          new Date(order.createdAt).getTime() - new Date(other.createdAt).getTime()
        );
        if (timeDiff < 3000) {
          batch.push(other);
          used.add(otherIdentifier);
        }
      });

      groups.push(batch);
    });

    return groups;
  }, [customerOrders]);

  const grouped = groupedOrders();

  const getCustomerInfo = (batch) => {
    const first = batch[0] || {};
    return {
      id: first.id || first.orderId,
      orderId: first.orderId || first.id,
      name: first.customer || "Customer",
      email: first.email || "",
      phone: first.phone || "",
      location: first.location || "Not provided",
      coords: first.coords || null,
      paymentMethod: first.paymentMethod || "cod",
      paymentReceived: first.paymentReceived || first.codPaymentReceived || false,
    };
  };

  const getBatchStatus = (batch) => {
    if (batch.some((o) => o.status === "cancelled")) return "cancelled";
    const statusPriority = ["pending", "accepted", "preparing", "out_for_delivery", "delivered"];
    let worstIdx = 999;
    batch.forEach((o) => {
      const idx = statusPriority.indexOf(o.status);
      if (idx !== -1 && idx < worstIdx) worstIdx = idx;
    });
    return statusPriority[worstIdx] || "pending";
  };

  const getDeliveryPartner = (batch) => {
    const withPartner = batch.find(
      (o) => o.deliveryPartner || o.deliveryPartnerName
    );
    return withPartner
      ? withPartner.deliveryPartnerName || withPartner.deliveryPartner
      : null;
  };

  const getDeliveryPartnerPhone = (batch) => {
    const withPartner = batch.find((o) => o.deliveryPartnerPhone);
    return withPartner ? withPartner.deliveryPartnerPhone : null;
  };

  const getBatchTotal = (batch) => {
    return batch.reduce((sum, o) => sum + (o.total || 0), 0);
  };

  // Count total items in batch
  const getTotalItemCount = (batch) => {
    let count = 0;
    batch.forEach((order) => {
      const displayItems = order.items && order.items.length > 0
        ? order.items
        : [{ name: order.item, qty: order.qty, total: order.total, img: order.img }];
      displayItems.forEach((it) => { count += (it.qty || 1); });
    });
    return count;
  };

  return (
    <div className="img-orders-page-wrapper fade-in">
      <div className="img-orders-page-container">
        {/* Header */}
        <div className="img-orders-top-header">
          <button className="img-back-nav-btn" onClick={() => navigate("/")}>
            <FaArrowLeft />
          </button>
          <h1 className="img-page-title">My Orders</h1>
        </div>

        {/* Phone Search Screen */}
        {!hasSearched && (
          <div className="myorders-search-card">
            <div className="myorders-search-icon">
              <FaShoppingBag />
            </div>
            <h2>Track Your Orders</h2>
            <p>Enter the phone number used during checkout to view your orders</p>
            <div className="myorders-search-input-wrap">
              <FaPhone className="myorders-search-phone-icon" />
              <input
                type="tel"
                placeholder="Enter your 10-digit phone number"
                value={phone}
                maxLength={10}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                onKeyDown={handleKeyDown}
                className="myorders-search-input"
              />
              <button
                className="myorders-search-btn"
                onClick={handleSearch}
                disabled={!/^[6-9]\d{9}$/.test(phone.trim())}
              >
                <FaSearch /> Find Orders
              </button>
            </div>
          </div>
        )}

        {/* Results Screen */}
        {hasSearched && (
          <>
            {isLoading ? (
              <div className="myorders-empty">
                <div style={{ fontSize: "2.5rem", marginBottom: "16px", animation: "spin 1s linear infinite", display: "inline-block" }}>⏳</div>
                <h3 style={{ marginBottom: "8px" }}>Loading Your Orders…</h3>
                <p>Fetching your order history, please wait.</p>
              </div>
            ) : customerOrders.length === 0 ? (
              <div className="myorders-empty">
                <FaShoppingBag />
                <h3>No Orders Found</h3>
                <p>No orders found for this phone number. Place your first order from the menu!</p>
                <button onClick={() => navigate("/menu")} className="myorders-goto-menu-btn">
                  Browse Menu
                </button>
              </div>
            ) : (
              <div className="img-orders-cards-list">
                {grouped.map((batch, idx) => {
                  const info = getCustomerInfo(batch);
                  const batchStatus = getBatchStatus(batch);
                  const deliveryPartner = getDeliveryPartner(batch);
                  const deliveryPartnerPhone = getDeliveryPartnerPhone(batch);
                  const batchTotal = getBatchTotal(batch);
                  const firstOrder = batch[0] || {};
                  const displayId = firstOrder.id || `SGS${7824 + idx}`;
                  const createdTime = firstOrder.createdAt;
                  const totalItemCount = getTotalItemCount(batch);
                  const isItemsExpanded = !!expandedItems[idx];

                  // Stepper logic
                  const stepIndexMap = {
                    pending: 0,
                    accepted: 1,
                    preparing: 1,
                    out_for_delivery: 2,
                    delivered: 3,
                    cancelled: -1,
                  };
                  const currentStepIdx = stepIndexMap[batchStatus] ?? 0;
                  // Only show delivery partner card & map when a partner is actually assigned
                  const isAcceptedOrBeyond = !!deliveryPartner;
                  const showMap = deliveryPartner && (batchStatus === "out_for_delivery" || batchStatus === "preparing" || batchStatus === "accepted");

                  return (
                    <div key={idx} className="img-single-order-card">

                      {/* ── MAP SECTION (top, full-width, like Zomato) ── */}
                      {showMap && (
                        <div className="img-card-section img-live-map-card-section img-map-top-section">
                          <OrderTrackingSection
                            info={info}
                            deliveryPartner={deliveryPartner}
                          />
                        </div>
                      )}

                      {/* ── HEADER + ORDER ITEMS (Unified single section, no extra gaps) ── */}
                      <div className="img-card-section img-header-summary-card">
                        <div className="img-summary-top-bar">
                          <div className="img-summary-left">
                            <div className="img-icon-badge orange-badge">
                              <FaReceipt />
                            </div>
                            <div className="img-summary-id-group">
                              <div className="img-id-pill-row">
                                <span className="img-order-id-title">Order #{displayId}</span>
                                <span className={`img-status-pill-badge ${STATUS_BADGE_CLASSES[batchStatus]}`}>
                                  {STATUS_LABELS[batchStatus] || batchStatus}
                                </span>
                              </div>
                              <span className="img-summary-datetime">
                                {formatDateFull(createdTime)}
                              </span>
                            </div>
                          </div>
                          <button
                            className="img-need-help-btn"
                            onClick={() => window.open("tel:+919876543210")}
                          >
                            <FaPhone className="img-help-phone-icon" /> Need Help?
                          </button>
                        </div>

                        {/* ORDER ITEMS COLLAPSED BOX (Integrated cleanly directly below header) */}
                        <button
                          className="zomato-items-summary-bar"
                          onClick={() => toggleItems(idx)}
                          aria-expanded={isItemsExpanded}
                          id={`order-items-toggle-${idx}`}
                        >
                          <div className="zomato-items-left">
                            <div className="zomato-items-icon-wrap">
                              <img
                                src={
                                  (() => {
                                    const firstBatch = batch[0];
                                    const items = firstBatch?.items && firstBatch.items.length > 0 ? firstBatch.items : [{ img: firstBatch?.img }];
                                    return items[0]?.img || "/menu/chicken-palav.jpg";
                                  })()
                                }
                                alt="item"
                                className="zomato-items-thumb"
                                onError={(e) => { e.target.src = "/menu/chicken-palav.jpg"; }}
                              />
                            </div>
                            <div className="zomato-items-text">
                              <span className="zomato-items-count">
                                {totalItemCount} {totalItemCount === 1 ? "Item" : "Items"}
                              </span>
                              <span className="zomato-items-address">
                                Delivering to: {info.location.length > 40 ? `${info.location.slice(0, 40)}…` : info.location}
                              </span>
                            </div>
                          </div>
                          <div className="zomato-items-right">
                            <span className="zomato-items-total">₹{batchTotal}</span>
                            <span className="zomato-items-chevron">
                              {isItemsExpanded ? <FaChevronUp /> : <FaChevronDown />}
                            </span>
                          </div>
                        </button>

                        {/* Expanded items panel */}
                        {isItemsExpanded && (
                          <div className="zomato-items-expanded-panel">
                            <div className="img-items-list-container">
                              {batch.map((order) => {
                                const displayItems = order.items && order.items.length > 0
                                  ? order.items
                                  : [{ name: order.item, qty: order.qty, total: order.total, img: order.img }];
                                return displayItems.map((it, itIdx) => (
                                  <div key={`${order.id}-${itIdx}`} className="img-item-row-card">
                                    <div className="img-item-left">
                                      <img
                                        src={it.img || "/menu/chicken-palav.jpg"}
                                        alt={it.name}
                                        className="img-item-thumb-img"
                                        onError={(e) => { e.target.src = "/menu/chicken-palav.jpg"; }}
                                      />
                                      <span className="img-item-name-text">{it.name}</span>
                                      <span className="img-item-qty-pill">x {it.qty}</span>
                                    </div>
                                    <span className="img-item-price-text">₹{it.total ?? (it.price * it.qty)}</span>
                                  </div>
                                ));
                              })}
                            </div>

                            {/* Total Amount Bar */}
                            <div className="img-items-total-highlight-bar">
                              <div className="img-highlight-left">
                                <div className="img-orange-bag-icon">
                                  <FaShoppingBag />
                                </div>
                                <span className="img-highlight-label">Total Amount</span>
                              </div>
                              <span className="img-highlight-price">₹{batchTotal}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* ── ORDER STATUS TIMELINE ── */}
                      {batchStatus !== "cancelled" && (
                        <div className="img-card-section img-order-status-card">
                          <div className="img-card-header">
                            <div className="img-card-title-wrap">
                              <div className="img-icon-badge purple-icon-badge">
                                <FaUtensils />
                              </div>
                              <span className="img-card-title-text">Order Status</span>
                            </div>
                          </div>

                          {/* 4-Step Responsive Timeline Stepper */}
                          <div className="img-timeline-stepper-wrap">
                            <div className="img-stepper-line-track">
                              <div
                                className="img-stepper-line-fill"
                                style={{
                                  width: `${currentStepIdx === 0 ? "0%" : currentStepIdx === 1 ? "33%" : currentStepIdx === 2 ? "66%" : "100%"}`,
                                }}
                              ></div>
                            </div>

                            {/* Step 1: Order Placed */}
                            <div className={`img-step-col ${currentStepIdx >= 0 ? "step-done" : ""}`}>
                              <div className="img-step-circle-icon">
                                <FaCheck />
                              </div>
                              <div className="img-step-text-wrap">
                                <span className="img-step-title">Order Placed</span>
                                <span className="img-step-time">{formatDateShort(createdTime)}</span>
                              </div>
                            </div>

                            {/* Step 2: Preparing */}
                            <div className={`img-step-col ${currentStepIdx >= 1 ? "step-done" : currentStepIdx === 0 ? "step-current" : ""}`}>
                              <div className="img-step-circle-icon">
                                {currentStepIdx >= 1 ? <FaCheck /> : <FaRegDotCircle />}
                              </div>
                              <div className="img-step-text-wrap">
                                <span className="img-step-title">Preparing</span>
                                <span className="img-step-time">
                                  {currentStepIdx >= 1 ? (createdTime ? formatDateShort(new Date(new Date(createdTime).getTime() + 2 * 60000)) : "Completed") : "Pending"}
                                </span>
                              </div>
                            </div>

                            {/* Step 3: Out for Delivery */}
                            <div className={`img-step-col ${currentStepIdx >= 2 ? "step-done" : currentStepIdx === 1 ? "step-current" : ""}`}>
                              <div className="img-step-circle-icon orange-step-icon">
                                {currentStepIdx >= 3 ? <FaCheck /> : <FaMotorcycle />}
                              </div>
                              <div className="img-step-text-wrap">
                                <span className="img-step-title">Out for Delivery</span>
                                <span className="img-step-time">
                                  {currentStepIdx >= 2 ? (createdTime ? formatDateShort(new Date(new Date(createdTime).getTime() + 20 * 60000)) : "On the way") : "Pending"}
                                </span>
                              </div>
                            </div>

                            {/* Step 4: Delivered */}
                            <div className={`img-step-col ${currentStepIdx >= 3 ? "step-done" : ""}`}>
                              <div className="img-step-circle-icon">
                                {currentStepIdx >= 3 ? <FaCheck /> : <FaRegDotCircle />}
                              </div>
                              <div className="img-step-text-wrap">
                                <span className="img-step-title">Delivered</span>
                                <span className="img-step-time">
                                  {currentStepIdx >= 3 ? "Completed" : "Pending"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* ── DELIVERY PARTNER ROW (Zomato Style) ── */}
                      {isAcceptedOrBeyond && deliveryPartner && (
                        <div className="img-card-section zomato-dp-section">
                          <div className="zomato-dp-card">
                            <div className="zomato-dp-left">
                              <div className="zomato-dp-avatar-wrap">
                                <img
                                  src="/delivery-partner.svg"
                                  alt="Delivery Partner"
                                  className="zomato-dp-avatar"
                                  onError={(e) => { e.target.src = "/delivery-partner.svg"; }}
                                />
                              </div>
                              <div className="zomato-dp-info">
                                <h4 className="zomato-dp-name">
                                  {deliveryPartner.toUpperCase()}
                                </h4>
                                <span className="zomato-dp-sub">
                                  Delivery Partner
                                </span>
                              </div>
                            </div>
                            <a
                              href={`tel:${deliveryPartnerPhone || "9876543210"}`}
                              className="zomato-dp-call-circle"
                              title={deliveryPartnerPhone ? `Call ${deliveryPartner} (${deliveryPartnerPhone})` : `Call ${deliveryPartner}`}
                            >
                              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path
                                  d="M19.05 14.86c-1.12 0-2.2-.18-3.21-.51a.886.886 0 00-.92.22l-2 2a13.68 13.68 0 01-5.99-5.99l2-2a.872.872 0 00.23-.91A10.33 10.33 0 018.65 4.45c0-.49-.4-.9-.9-.9H4.57c-.5 0-.91.41-.91.91 0 8.54 6.92 15.46 15.46 15.46.5 0 .91-.41.91-.91v-3.18c0-.5-.41-.91-.91-.91z"
                                  fill="#ff2e56"
                                />
                                <path
                                  d="M15.5 4c1.7.6 3.1 2 3.7 3.7"
                                  stroke="#ff2e56"
                                  strokeWidth="2.2"
                                  strokeLinecap="round"
                                />
                                <path
                                  d="M18 1.8c2.6 1 4.4 3 5.2 5.6"
                                  stroke="#ff2e56"
                                  strokeWidth="2.2"
                                  strokeLinecap="round"
                                />
                              </svg>
                            </a>
                          </div>
                        </div>
                      )}

                      {/* ── CANCEL ORDER BUTTON ── */}
                      {batchStatus !== "delivered" && batchStatus !== "cancelled" && (
                        <div className="img-cancel-action-wrapper">
                          <button
                            className="img-cancel-order-full-btn"
                            onClick={async () => {
                              if (window.confirm("Are you sure you want to cancel this order?")) {
                                setCustomerOrders((prev) =>
                                  prev.map((o) =>
                                    batch.some((b) => b.id === o.id)
                                      ? { ...o, status: "cancelled" }
                                      : o
                                  )
                                );
                                for (const order of batch) {
                                  if (cancelOrder) {
                                    await cancelOrder(order.id, order.phone || searchedPhone);
                                  } else {
                                    await updateOrderStatus(order.id, "cancelled");
                                  }
                                }
                              }
                            }}
                          >
                            <FaBan /> Cancel Order
                          </button>
                        </div>
                      )}

                      {/* Cancelled Alert Banner */}
                      {batchStatus === "cancelled" && (
                        <div className="myorders-cancelled-alert">
                          ❌ Order Cancelled / Rejected by Restaurant. If you have any questions, please contact our support team or place a new order.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
