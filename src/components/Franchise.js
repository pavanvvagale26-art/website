import React from "react";
import { FaWhatsapp, FaPhoneAlt, FaCheckCircle } from "react-icons/fa";
import "../App.css";

const benefits = [
  { icon: "🏆", title: "35 Years of Brand Trust", desc: "Partner with a brand that has earned deep loyalty across Bengaluru through decades of consistent quality and authentic taste." },
  { icon: "📋", title: "Proven Recipes & Systems", desc: "Access to our proprietary spice blends, cooking processes, and operational standards — refined over 35 years." },
  { icon: "🎓", title: "Complete Training Support", desc: "Full onboarding and kitchen training provided. We ensure every franchise outlet maintains the authentic SGS standard." },
  { icon: "📦", title: "Supply Chain Support", desc: "We supply our signature masala and key ingredients, so your franchise always delivers the true SGS experience." },
  { icon: "📍", title: "Site Selection Guidance", desc: "We help you identify the best location — whether it's a standalone outlet, IT campus, or food court setup." },
  { icon: "📈", title: "Growing Demand", desc: "With SGS expanding across Bengaluru and franchise interest growing rapidly, now is the ideal time to join the family." },
];

const steps = [
  { step: "01", title: "Express Interest", desc: "Call or WhatsApp us at +91 93412 46466 to initiate a conversation about franchise opportunities." },
  { step: "02", title: "Discussion & Site Visit", desc: "We discuss your location, investment capacity, and proposed outlet format. Our team may visit the proposed site." },
  { step: "03", title: "Agreement & Onboarding", desc: "Sign the franchise agreement, complete kitchen setup with our guidance, and receive full training." },
  { step: "04", title: "Launch Your Outlet", desc: "Open your SGS Gundu Palav outlet and start serving the authentic flavours that Bengaluru loves." },
];

export default function Franchise() {
  return (
    <div className="franchise-page">
      {/* ===== HERO ===== */}
      <div className="page-hero">
        <div className="page-hero-inner">
          <div className="section-label">Franchise Opportunity</div>
          <h1>Grow With <br /><span style={{ color: "var(--white)", fontFamily: "Playfair Display, serif", fontStyle: "italic", fontWeight: 400 }}>SGS Gundu Palav</span></h1>
          <div className="section-divider" style={{ marginTop: 16 }} />
          <p style={{ color: "var(--text-light)", marginTop: 14, maxWidth: 560, margin: "14px auto 0" }}>
            Join Bengaluru's most trusted Donne Palav brand and bring authentic South Indian flavours to your community.
          </p>
        </div>
      </div>

      {/* ===== WHY FRANCHISE ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Why Partner With Us?</div>
            <h2 className="section-title">The SGS <span>Advantage</span></h2>
            <div className="section-divider" />
          </div>
          <div className="franchise-benefits">
            {benefits.map((b) => (
              <div className="benefit-card" key={b.title}>
                <div className="benefit-icon">{b.icon}</div>
                <h3>{b.title}</h3>
                <p>{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section className="page-section navy">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">The Process</div>
            <h2 className="section-title">How to <span>Get Started</span></h2>
            <div className="section-divider" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 24 }}>
            {steps.map((s) => (
              <div
                key={s.step}
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(216,180,90,0.18)",
                  borderRadius: 20, padding: "28px 22px",
                }}
              >
                <div style={{
                  fontFamily: "Cinzel, serif",
                  fontSize: "2rem", fontWeight: 700,
                  color: "rgba(216,180,90,0.25)", marginBottom: 12,
                }}>
                  {s.step}
                </div>
                <h4 style={{ fontFamily: "Cinzel, serif", fontSize: "0.92rem", fontWeight: 700, color: "var(--gold)", marginBottom: 8 }}>
                  {s.title}
                </h4>
                <p style={{ fontSize: "0.84rem", color: "var(--text-light)", lineHeight: 1.65 }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== WHAT'S INCLUDED ===== */}
      <section className="page-section mid">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Franchise Package</div>
            <h2 className="section-title">What's <span>Included</span></h2>
            <div className="section-divider" />
          </div>
          <div style={{ maxWidth: 700, margin: "0 auto" }}>
            {[
              "Use of the SGS Gundu Palav brand name and logo",
              "Proprietary masala and spice blend supply",
              "Complete kitchen setup guidance and equipment checklist",
              "Staff training and cooking methodology transfer",
              "Ongoing operational and quality support",
              "Marketing materials and brand assets",
              "Site selection and layout planning assistance",
            ].map((item) => (
              <div key={item} style={{ display: "flex", alignItems: "flex-start", gap: 14, marginBottom: 16 }}>
                <FaCheckCircle style={{ color: "var(--cyan)", flexShrink: 0, marginTop: 3, fontSize: "1rem" }} />
                <span style={{ fontSize: "0.9rem", color: "var(--text-light)", lineHeight: 1.65 }}>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="franchise-cta-box">
            <div className="section-label" style={{ color: "var(--cyan)" }}>Ready to Start?</div>
            <h2>Contact Us to Begin Your<br />Franchise Journey</h2>
            <p>
              Reach out to our franchise team directly via WhatsApp or call. We'll walk you through the next steps and answer all your questions.
            </p>
            <a
              href="https://wa.me/919341246466?text=Hi%20SGS%20Gundu%20Palav%2C%20I'm%20interested%20in%20your%20franchise%20opportunity."
              target="_blank"
              rel="noreferrer"
            >
              <button className="btn-whatsapp">
                <FaWhatsapp style={{ fontSize: "1.2rem" }} />
                WhatsApp Us Now
              </button>
            </a>
            <div className="franchise-phone">
              <FaPhoneAlt style={{ fontSize: "0.9rem", color: "var(--cyan)" }} />
              +91 93412 46466
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
