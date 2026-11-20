import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FaChevronRight, FaMapMarkerAlt } from "react-icons/fa";
import "../App.css";

const menuHighlights = [
  { name: "Chicken Donne Palav", desc: "Signature rice dish in traditional leaf bowl", img: "/menu/chicken-palav.jpg" },
  { name: "Mutton Palav", desc: "Tender mutton with aromatic spice blend", img: "/mutton-palav.png" },
  { name: "Chicken Kshatriya", desc: "Spiced special chicken — a true classic", img: "/menu/kshatriya.jpg" },
  { name: "Chicken Kabab", desc: "Authentic South Indian kebab, masterfully marinated", img: "/menu/sgs-chicken-kebab.jpg" },
];

export default function Home() {
  const navigate = useNavigate();

  useEffect(() => {
    const targets = document.querySelectorAll(".fade-up");
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("visible"); }),
      { threshold: 0.12 }
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const btn = document.getElementById("scroll-top-btn");
    const handleScroll = () => {
      if (btn) btn.classList.toggle("visible", window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div>
      {/* ===== HERO ===== */}
      <section className="hero-section">
        <div className="hero-bg-dots" />
        <div className="hero-bg-glow" />
        <div className="hero-inner">
          <div className="hero-content">
            <div className="hero-badge">Established 1989 · Bengaluru</div>
            <h1 className="hero-tagline">
              <span className="hero-tagline-sub">The Taste</span>
              Every One Needs
            </h1>
            <p className="hero-sub">
              SGS Nonveg Gundu Palav — Bengaluru's beloved donne palav restaurant, rooted in authentic South Indian tradition since 1989. Serving over 300 happy customers daily.
            </p>
            <div className="hero-actions">
              <button className="btn-primary" onClick={() => navigate("/menu")}>
                View Our Menu <FaChevronRight style={{ fontSize: "0.7rem" }} />
              </button>
              <button className="btn-outline" onClick={() => navigate("/locations")}>
                <FaMapMarkerAlt /> Find Us
              </button>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <span className="hero-stat-num">1989</span>
                <span className="hero-stat-label">Est. Year</span>
              </div>
              <div className="hero-stat-sep" />
              <div className="hero-stat">
                <span className="hero-stat-num">300+</span>
                <span className="hero-stat-label">Daily Customers</span>
              </div>
              <div className="hero-stat-sep" />
              <div className="hero-stat">
                <span className="hero-stat-num">35+</span>
                <span className="hero-stat-label">Years of Legacy</span>
              </div>
            </div>
          </div>

          <div className="hero-image-col">
            <div className="hero-ornament-ring" />
            <div className="hero-img-wrap">
              <img src="/gallery/img1.jpg" alt="SGS Chicken Donne Palav" />
              <div className="hero-img-badge">
                <div className="hero-img-badge-icon">🍛</div>
                <div>
                  <div className="hero-img-badge-title">Chicken Donne Palav</div>
                  <div className="hero-img-badge-sub">Our signature dish — served fresh daily</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== HIGHLIGHTS ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Why SGS?</div>
            <h2 className="section-title">A Legacy of <span>Authentic Flavour</span></h2>
            <div className="section-divider" />
            <p className="section-desc" style={{ marginTop: 16 }}>
              Built on passion, carried forward by family — SGS Gundu Palav has been Bengaluru's trusted destination for real South Indian taste.
            </p>
          </div>
          <div className="highlights-grid">
            <div className="highlight-card">
              <div className="highlight-icon">🏺</div>
              <h3>35 Years of Heritage</h3>
              <p>Since 1989, our recipes have stood the test of time. Every dish is prepared with the same authentic methods passed down through generations.</p>
            </div>
            <div className="highlight-card">
              <div className="highlight-icon">🍃</div>
              <h3>Traditional Donne Service</h3>
              <p>Palav served in the iconic leaf bowl (donne) — preserving warmth, aroma, and the authentic South Indian dining experience.</p>
            </div>
            <div className="highlight-card">
              <div className="highlight-icon">👨‍👩‍👧‍👦</div>
              <h3>Family Run, Family Loved</h3>
              <p>From founder Gundu Muneshwara to his four sons today — every meal carries the warmth, care, and pride of a true family restaurant.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== MENU PREVIEW ===== */}
      <section className="page-section mid">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Our Specialities</div>
            <h2 className="section-title">Taste the <span>Signature Dishes</span></h2>
            <div className="section-divider" />
          </div>
          <div className="menu-preview-grid">
            {menuHighlights.map((item) => (
              <div className="menu-preview-card" key={item.name} onClick={() => navigate("/menu")}>
                <img src={item.img} alt={item.name} />
                <div className="menu-preview-body">
                  <h4>{item.name}</h4>
                  <p>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="section-cta">
            <button className="btn-primary" onClick={() => navigate("/menu")}>
              Full Menu <FaChevronRight style={{ fontSize: "0.7rem" }} />
            </button>
          </div>
        </div>
      </section>

      {/* ===== COOK AT HOME BANNER ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="pack-banner">
            <div className="pack-banner-text">
              <h3>Cook Gundu Palav at Home</h3>
              <p>
                Craving SGS flavours without leaving home? Our authentic Palav Masala pack brings the restaurant's signature taste straight to your kitchen — just add fresh ingredients and cook!
              </p>
              <button className="btn-primary" style={{ marginTop: 20 }} onClick={() => navigate("/menu")}>
                Explore Cook-at-Home Packs
              </button>
            </div>
            <div className="pack-banner-img">
              <img src="/gallery/client1.jpg" alt="SGS Palav Masala Pack" />
            </div>
          </div>
        </div>
      </section>

      {/* ===== GALLERY PREVIEW ===== */}
      <section className="page-section navy">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Gallery</div>
            <h2 className="section-title">A Glimpse of <span>Our World</span></h2>
            <div className="section-divider" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px,1fr))", gap: 14 }}>
            {[1,2,3,4,5,6].map((n) => (
              <div
                key={n}
                style={{ borderRadius: 14, overflow: "hidden", cursor: "pointer" }}
                onClick={() => navigate("/gallery")}
              >
                <img
                  src={`/gallery/client${n}.jpg`}
                  alt={`SGS Gallery ${n}`}
                  style={{ width: "100%", height: 180, objectFit: "cover", display: "block", transition: "transform 0.4s ease" }}
                  onMouseEnter={(e) => (e.target.style.transform = "scale(1.05)")}
                  onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}
                />
              </div>
            ))}
          </div>
          <div className="section-cta">
            <button className="btn-gold-outline" onClick={() => navigate("/gallery")}>
              View Full Gallery
            </button>
          </div>
        </div>
      </section>

      {/* ===== LOCATION TEASER ===== */}
      <section className="page-section mid">
        <div className="section-inner">
          <div style={{ textAlign: "center" }}>
            <div className="section-label">Visit Us</div>
            <h2 className="section-title">Find Your <span>Nearest SGS</span></h2>
            <div className="section-divider" />
            <p className="section-desc" style={{ marginTop: 16 }}>
              With our flagship Balepet branch and IT campus outlets across Bengaluru, great Palav is always nearby.
            </p>
            <button className="btn-primary" style={{ marginTop: 32 }} onClick={() => navigate("/locations")}>
              View All Locations
            </button>
          </div>
        </div>
      </section>

      {/* Scroll to top */}
      <button
        id="scroll-top-btn"
        className="scroll-top-btn"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Scroll to top"
      >
        ↑
      </button>
    </div>
  );
}
