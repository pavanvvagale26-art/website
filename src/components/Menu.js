import React, { useContext, useState } from "react";
import "../App.css";
import { CartContext } from "../context/CartContext";
import { MenuContext } from "../context/MenuContext";
import { AuthContext } from "../context/AuthContext";

function MenuItemButton({ item }) {
    const { cart, addToCart } = useContext(CartContext);
    const { user, setShowCustomerAuthModal } = useContext(AuthContext);
    const cartItem = cart.find((i) => i.id === item.id || i.name === item.name); // Check by id, fallback to name
    const isInCart = !!cartItem;

    const handleAddToCart = () => {
        if (!user) {
            setShowCustomerAuthModal(true);
            return;
        }
        addToCart(item);
    };

    if (isInCart) {
        return (
            <div className="added-cart-row">
                <span className="added-label">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Added
                    <span className="added-qty-badge">{cartItem.qty}</span>
                </span>
                <button
                    className="add-more-btn"
                    onClick={handleAddToCart}
                    title="Add one more"
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                </button>
            </div>
        );
    }

    return (
        <button
            className="add-btn"
            onClick={handleAddToCart}
        >
            Add to Cart
        </button>
    );
}

function MenuCard({ item, extraClass = "" }) {
    const [expanded, setExpanded] = useState(false);

    const handleCardClick = (e) => {
        // Don't toggle if user clicked the button
        if (e.target.closest("button")) return;
        if (item.desc) setExpanded((prev) => !prev);
    };

    return (
        <div
            className={`menu-card ${extraClass} ${expanded ? "desc-expanded" : ""}`}
            onClick={handleCardClick}
            style={{ cursor: item.desc ? "pointer" : "default" }}
        >
            <div className="menu-card-img-wrap">
                <img src={item.img} alt={item.name} className={extraClass === "beverages-card" ? "beverage-img" : ""} />
            </div>
            <div className="menu-card-body">
                <h3>{item.name}</h3>
                <div className="price">₹{item.price}</div>
                {item.desc && <p className="desc">{item.desc}</p>}
                <div className="menu-card-footer">
                    <MenuItemButton item={item} />
                </div>
            </div>
        </div>
    );
}

export default function Menu() {
    const { menu } = useContext(MenuContext);

    const brunchItems = menu?.brunch || [];
    const eveningItems = menu?.evening || [];
    const beverageItems = menu?.beverages || [];

    return (
        <div className="menu-page">

            <h2 className="menu-section-title-top">🍽️ BRUNCH MENU (10 AM – 3 PM)</h2>
            <div className="menu-grid">
                {brunchItems.map((item, index) => (
                    <MenuCard key={item.id || index} item={item} />
                ))}
                {brunchItems.length === 0 && (
                    <p style={{ color: "#666", padding: "10px" }}>No items available in Brunch.</p>
                )}
            </div>

            <h2 className="menu-section-title">🌆 EVENING MENU (6 PM TO 10 PM)</h2>
            <div className="menu-grid">
                {eveningItems.map((item, index) => (
                    <MenuCard key={item.id || index} item={item} />
                ))}
                {eveningItems.length === 0 && (
                    <p style={{ color: "#666", padding: "10px" }}>No items available in Evening menu.</p>
                )}
            </div>

            <h2 className="menu-section-title">🥤 BEVERAGES</h2>
            <div className="menu-grid">
                {beverageItems.map((item, index) => (
                    <MenuCard key={item.id || index} item={item} extraClass="beverages-card" />
                ))}
                {beverageItems.length === 0 && (
                    <p style={{ color: "#666", padding: "10px" }}>No beverages available.</p>
                )}
            </div>

        </div>
    );
}
