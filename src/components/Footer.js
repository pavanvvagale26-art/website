import React from "react";
import { Link } from "react-router-dom";
import { FaInstagram, FaFacebook, FaWhatsapp, FaMapMarkerAlt, FaPhone } from "react-icons/fa";
import "../App.css";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="sgs-footer">
      <div className="footer-inner">
        {/* Brand Column */}
        <div className="footer-brand">
          <div className="footer-logo">
            <img src="/logo.png" alt="SGS Gundu Palav" />
            <div className="footer-logo-text">
              <span className="footer-logo-name">SGS Gundu Palav</span>
              <span className="footer-logo-sub">Since 1989 · Bengaluru</span>
            </div>
          </div>
          <p className="footer-brand-desc">
            Authentic South Indian flavours served with passion since 1989. Founded by Late Gundu Muneshwara, carried forward by his sons with pride and tradition.
          </p>
          <div className="footer-social">
            <a href="https://instagram.com" target="_blank" rel="noreferrer" className="footer-social-btn" aria-label="Instagram">
              <FaInstagram />
            </a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer" className="footer-social-btn" aria-label="Facebook">
              <FaFacebook />
            </a>
            <a href="https://wa.me/919341246466" target="_blank" rel="noreferrer" className="footer-social-btn" aria-label="WhatsApp">
              <FaWhatsapp />
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <div className="footer-col">
          <h4>Quick Links</h4>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/about">About Us</Link></li>
            <li><Link to="/menu">Menu</Link></li>
            <li><Link to="/locations">Locations</Link></li>
            <li><Link to="/franchise">Franchise</Link></li>
            <li><Link to="/gallery">Gallery</Link></li>
            <li><Link to="/contact">Contact</Link></li>
          </ul>
        </div>

        {/* Timings */}
        <div className="footer-col">
          <h4>Timings</h4>
          <p><strong>Sunday</strong><br />8 AM – 3 PM</p>
          <p><strong>Monday</strong><br />Closed</p>
          <p><strong>Tue – Fri</strong><br />10 AM – 3 PM, 6 – 9:30 PM</p>
          <p><strong>Saturday</strong><br />Closed</p>
        </div>

        {/* Contact */}
        <div className="footer-col">
          <h4>Contact</h4>
          <p>
            <FaMapMarkerAlt style={{ color: "var(--cyan)", marginRight: 6 }} />
            21, K.V. Temple Street, 2nd Cross,<br />
            Sowrastrapet Circle, Balepet,<br />
            Bengaluru – 560053
          </p>
          <p style={{ marginTop: 10 }}>
            <FaPhone style={{ color: "var(--cyan)", marginRight: 6 }} />
            +91 93412 46466
          </p>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© <span>{year}</span> SGS Nonveg Gundu Palav. All rights reserved.</p>
        <p>Made with <span>♥</span> in Bengaluru</p>
      </div>
    </footer>
  );
}
