import React, { useContext, useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FaShoppingCart, FaChevronRight } from "react-icons/fa";
import { CartContext } from "../context/CartContext";
import "../App.css";

export default function FloatingCartBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { cart } = useContext(CartContext);

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  const prevCount = useRef(totalItems);
  const [bump, setBump] = useState(false);

  // Trigger bump animation whenever item count increases
  useEffect(() => {
    if (totalItems > prevCount.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 400);
      return () => clearTimeout(t);
    }
    prevCount.current = totalItems;
  }, [totalItems]);

  // Hide on these pages
  const excludedPaths = ["/cart", "/admin", "/delivery", "/login", "/signup"];
  if (excludedPaths.includes(location.pathname) || totalItems === 0) {
    return null;
  }

  const itemLabel = totalItems === 1 ? "1 item added" : `${totalItems} items added`;

  return (
    <div
      className={`floating-cart-bar${bump ? " floating-cart-bar--bump" : ""}`}
      onClick={() => navigate("/cart")}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && navigate("/cart")}
      aria-label={`View cart - ${itemLabel}`}
    >
      {/* Left: icon + count pill */}
      <div className="fcb-left">
        <div className="fcb-icon-wrap">
          <FaShoppingCart className="fcb-cart-icon" />
          <span className="fcb-count-pill">{totalItems}</span>
        </div>
        <span className="fcb-label">{itemLabel}</span>
      </div>

      {/* Right: price + arrow */}
      <div className="fcb-right">
        <span className="fcb-price">₹{totalPrice.toFixed(2)}</span>
        <span className="fcb-view-text">View Cart</span>
        <FaChevronRight className="fcb-arrow" />
      </div>
    </div>
  );
}
