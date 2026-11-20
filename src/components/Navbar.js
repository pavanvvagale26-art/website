import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "../App.css";

const navItems = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/menu", label: "Menu" },
  { to: "/locations", label: "Locations" },
  { to: "/franchise", label: "Franchise" },
  { to: "/gallery", label: "Gallery" },
  { to: "/contact", label: "Contact" },
];

function isActive(item, pathname) {
  if (item.to === "/") return pathname === "/";
  return pathname.startsWith(item.to);
}

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => { setDrawerOpen(false); }, [location.pathname]);

  return (
    <header className="sgs-navbar">
      <div className="navbar-inner">
        {/* Logo */}
        <div className="navbar-logo" onClick={() => navigate("/")}>
          <img src="/logo.png" alt="SGS Gundu Palav Logo" />
          <div className="navbar-brand-text">
            <span className="navbar-brand-name">SGS Gundu Palav</span>
            <span className="navbar-brand-sub">Since 1989 · Bengaluru</span>
          </div>
        </div>

        {/* Desktop Nav */}
        <ul className="navbar-links">
          {navItems.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className={isActive(item, location.pathname) ? "active" : ""}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Franchise CTA (desktop only) */}
        <Link
          to="/franchise"
          className="navbar-cta"
          style={{ display: "none" }}
        />

        {/* Mobile toggle */}
        <button
          className={`navbar-mobile-toggle ${drawerOpen ? "open" : ""}`}
          onClick={() => setDrawerOpen(!drawerOpen)}
          aria-label="Toggle menu"
        >
          <span /><span /><span />
        </button>
      </div>

      {/* Mobile Drawer */}
      <nav className={`navbar-drawer ${drawerOpen ? "open" : ""}`}>
        {navItems.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={isActive(item, location.pathname) ? "active" : ""}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
