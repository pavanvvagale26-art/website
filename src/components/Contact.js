import React, { useState } from "react";
import { FaInstagram, FaFacebook, FaWhatsapp } from "react-icons/fa";
import "../App.css";

export default function Contact() {
  const [formData, setFormData] = useState({ name: "", phone: "", message: "" });
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // Simple client-side confirmation (no backend)
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 4000);
    setFormData({ name: "", phone: "", message: "" });
  };

  return (
    <div className="contact-page">
      {/* ===== HERO ===== */}
      <div className="page-hero">
        <div className="page-hero-inner">
          <div className="section-label">Get in Touch</div>
          <h1>We'd Love to <br /><span style={{ color: "var(--white)", fontFamily: "Playfair Display, serif", fontStyle: "italic", fontWeight: 400 }}>Hear From You</span></h1>
          <div className="section-divider" style={{ marginTop: 16 }} />
          <p style={{ color: "var(--text-light)", marginTop: 14 }}>
            Questions, franchise enquiries, or just want to say hello — reach out and we'll get back to you.
          </p>
        </div>
      </div>

      {/* ===== MAIN CONTACT GRID ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="contact-grid">
            {/* Info Cards */}
            <div className="contact-info-cards">
              <div className="contact-info-card">
                <div className="contact-info-icon">📍</div>
                <div className="contact-info-content">
                  <h4>Main Branch — Balepet</h4>
                  <p>21, K.V. Temple Street, 2nd Cross,</p>
                  <p>Sowrastrapet Circle, near Balepet,</p>
                  <p>Bengaluru, Karnataka – 560053</p>
                </div>
              </div>

              <div className="contact-info-card">
                <div className="contact-info-icon">📞</div>
                <div className="contact-info-content">
                  <h4>Phone</h4>
                  <p><a href="tel:+919341246466" style={{ color: "var(--cyan)" }}>+91 93412 46466</a></p>
                  <p style={{ marginTop: 6, fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    Also available on WhatsApp
                  </p>
                </div>
              </div>

              <div className="contact-info-card">
                <div className="contact-info-icon">🕐</div>
                <div className="contact-info-content">
                  <h4>Opening Hours</h4>
                  <p><strong style={{ color: "var(--gold-light)" }}>Sunday:</strong> 8 AM – 3 PM</p>
                  <p><strong style={{ color: "var(--gold-light)" }}>Monday:</strong> Closed</p>
                  <p><strong style={{ color: "var(--gold-light)" }}>Tue – Fri:</strong> 10 AM – 3 PM · 6 – 9:30 PM</p>
                  <p><strong style={{ color: "var(--gold-light)" }}>Saturday:</strong> Closed</p>
                </div>
              </div>

              <div className="contact-info-card">
                <div className="contact-info-icon">🌐</div>
                <div className="contact-info-content">
                  <h4>Follow Us</h4>
                  <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
                    <a href="https://instagram.com" target="_blank" rel="noreferrer"
                      style={{ color: "var(--text-muted)", fontSize: "1.3rem", transition: "color 0.2s" }}
                      onMouseEnter={(e) => e.target.style.color = "var(--gold)"}
                      onMouseLeave={(e) => e.target.style.color = "var(--text-muted)"}
                    >
                      <FaInstagram />
                    </a>
                    <a href="https://facebook.com" target="_blank" rel="noreferrer"
                      style={{ color: "var(--text-muted)", fontSize: "1.3rem", transition: "color 0.2s" }}
                      onMouseEnter={(e) => e.target.style.color = "var(--gold)"}
                      onMouseLeave={(e) => e.target.style.color = "var(--text-muted)"}
                    >
                      <FaFacebook />
                    </a>
                    <a href="https://wa.me/919341246466" target="_blank" rel="noreferrer"
                      style={{ color: "var(--text-muted)", fontSize: "1.3rem", transition: "color 0.2s" }}
                      onMouseEnter={(e) => e.target.style.color = "var(--gold)"}
                      onMouseLeave={(e) => e.target.style.color = "var(--text-muted)"}
                    >
                      <FaWhatsapp />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Contact Form */}
            <div className="contact-form-box">
              <h3>Send Us a Message</h3>
              {submitted && (
                <div style={{
                  background: "rgba(8,191,208,0.12)", border: "1px solid rgba(8,191,208,0.35)",
                  borderRadius: 12, padding: "14px 18px", marginBottom: 20,
                  color: "var(--cyan)", fontSize: "0.88rem", fontWeight: 600,
                }}>
                  ✓ Thank you! We'll get back to you shortly.
                </div>
              )}
              <form onSubmit={handleSubmit}>
                <div className="form-field">
                  <label htmlFor="contact-name">Your Name</label>
                  <input
                    id="contact-name"
                    type="text"
                    name="name"
                    placeholder="Enter your name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="contact-phone">Phone Number</label>
                  <input
                    id="contact-phone"
                    type="tel"
                    name="phone"
                    placeholder="+91 XXXXX XXXXX"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="contact-message">Message</label>
                  <textarea
                    id="contact-message"
                    name="message"
                    placeholder="Your message — questions, franchise enquiry, feedback..."
                    value={formData.message}
                    onChange={handleChange}
                    rows="5"
                    required
                  />
                </div>
                <button type="submit" className="contact-submit">
                  Send Message
                </button>
              </form>

              <div style={{ marginTop: 20, paddingTop: 20, borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center" }}>
                  Prefer WhatsApp?{" "}
                  <a
                    href="https://wa.me/919341246466"
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "#25D366", fontWeight: 600 }}
                  >
                    Chat with us directly →
                  </a>
                </p>
              </div>
            </div>
          </div>

          {/* Map */}
          <div className="contact-map-section">
            <iframe
              title="SGS Gundu Palav Location"
              src="https://www.google.com/maps?q=Sowrastrapet+Circle,+Bengaluru&output=embed"
              width="100%"
              height="340"
              style={{ border: 0 }}
              allowFullScreen=""
              loading="lazy"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
