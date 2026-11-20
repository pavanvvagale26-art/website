import React from "react";
import "../App.css";

const brunchItems = [
  { name: "Chicken Donne Palav", desc: "Signature rice dish served in a traditional leaf bowl with half egg, lime and raita.", img: "/menu/chicken-palav.jpg", tag: "Bestseller" },
  { name: "Mutton Palav", desc: "Tender mutton slow-cooked with aromatic South Indian spices, served in a donne.", img: "/mutton-palav.png", tag: "Favourite" },
  { name: "Plain Donne Palav", desc: "Fragrant plain palav/biryani rice served in the classic leaf bowl with raita and lime.", img: "/menu/plain-palav.jpg", tag: "" },
  { name: "Egg Palav", desc: "Donne palav with a perfectly cooked egg — simple, hearty, and delicious.", img: "/menu/egg.jpg", tag: "" },
];

const starterItems = [
  { name: "Chicken Kshatriya (5 pcs)", desc: "Spicy special chicken preparation — a signature SGS creation.", img: "/menu/kshatriya.jpg", tag: "Signature" },
  { name: "Chicken Kabab (5 pcs)", desc: "Authentic South Indian kabab, marinated with tender spices. A masterpiece.", img: "/menu/sgs-chicken-kebab.jpg", tag: "Must Try" },
  { name: "Chilly Chicken (5 pcs)", desc: "Bold and spicy chilly chicken pieces, packed with flavour.", img: "/menu/chilly.jpg", tag: "" },
  { name: "Pepper Chicken (5 pcs)", desc: "Succulent chicken pieces tossed in freshly cracked pepper spice blend.", img: "/menu/pep.jpg", tag: "" },
  { name: "Kabab Donne Palav", desc: "Plain palav served with juicy kebab (3 pcs), half egg, lime and raita.", img: "/menu/kabab-donne-palav.jpg", tag: "" },
  { name: "Kshatriya Donne Palav", desc: "Palav served with Kshatriya kebab (3 pcs), half egg, lime and raita.", img: "/menu/kshatriya-donne-palav-combo.jpg", tag: "" },
  { name: "Pepper Chicken Donne Palav", desc: "Pepper chicken paired with aromatic donne palav.", img: "/menu/pepper.jpg", tag: "" },
];

const cookAtHomePacks = [
  { icon: "🧂", name: "Chicken Palav Masala Pack", desc: "Our authentic proprietary spice blend — just add fresh chicken and rice to recreate the SGS magic at home." },
  { icon: "🧂", name: "Mutton Palav Masala Pack", desc: "Rich, slow-cooked mutton masala in a ready-to-use pack. Restaurant taste in your own kitchen." },
  { icon: "📦", name: "Family Value Pack", desc: "A larger quantity masala pack ideal for family gatherings. Serves 6–8 people with full flavour." },
];

function MenuCard({ item }) {
  return (
    <div className="menu-card">
      <img src={item.img} alt={item.name} className="menu-card-img" onError={(e) => { e.target.style.background = "#0a3d82"; e.target.style.minHeight = "175px"; }} />
      <div className="menu-card-body">
        <h3>{item.name}</h3>
        {item.desc && <p>{item.desc}</p>}
        {item.tag && <span className="menu-card-tag">{item.tag}</span>}
      </div>
    </div>
  );
}

export default function Menu() {
  return (
    <div className="menu-page">
      {/* ===== HERO ===== */}
      <div className="menu-hero">
        <div className="menu-hero-inner">
          <div className="section-label">Our Menu</div>
          <h1>Authentic South Indian <br /><span style={{ color: "var(--white)", fontFamily: "Playfair Display, serif", fontStyle: "italic", fontWeight: 400 }}>Flavours</span></h1>
          <div className="section-divider" style={{ marginTop: 16 }} />
          <p style={{ color: "var(--text-light)", marginTop: 14 }}>
            Brunch from 10 AM · Evening starters from 6 PM · Cook-at-home packs available
          </p>
        </div>
      </div>

      {/* ===== BRUNCH MENU ===== */}
      <div className="menu-section">
        <div className="menu-section-inner">
          <h2 className="menu-section-title">🍛 Brunch Menu <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontFamily: "Inter, sans-serif", fontWeight: 400 }}>(10 AM – 3 PM)</span></h2>
          <div className="menu-grid">
            {brunchItems.map((item) => <MenuCard key={item.name} item={item} />)}
          </div>
        </div>
      </div>

      {/* ===== EVENING / STARTERS ===== */}
      <div className="menu-section" style={{ background: "rgba(7,80,165,0.15)", paddingTop: 48, paddingBottom: 48 }}>
        <div className="menu-section-inner">
          <h2 className="menu-section-title">🔥 Chicken &amp; Mutton Starters <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontFamily: "Inter, sans-serif", fontWeight: 400 }}>(6 PM – 10 PM)</span></h2>
          <div className="menu-grid">
            {starterItems.map((item) => <MenuCard key={item.name} item={item} />)}
          </div>
        </div>
      </div>

      {/* ===== COOK AT HOME ===== */}
      <div className="menu-section">
        <div className="menu-section-inner">
          <h2 className="menu-section-title">🏠 Cook-at-Home Packs</h2>
          <p style={{ color: "var(--text-light)", marginBottom: 28, fontSize: "0.9rem" }}>
            Bring the authentic SGS Gundu Palav experience to your kitchen with our ready-to-use masala packs.
          </p>
          <div className="pack-grid">
            {cookAtHomePacks.map((pack) => (
              <div className="pack-card" key={pack.name}>
                <div className="pack-card-icon">{pack.icon}</div>
                <div className="pack-card-text">
                  <h4>{pack.name}</h4>
                  <p>{pack.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 32, padding: "20px 24px", background: "rgba(216,180,90,0.07)", border: "1px solid rgba(216,180,90,0.25)", borderRadius: 16 }}>
            <p style={{ color: "var(--gold-light)", fontSize: "0.88rem" }}>
              📞 To order Cook-at-Home packs or enquire about availability, contact us at <strong style={{ color: "var(--gold)" }}>+91 93412 46466</strong> (Balepet branch).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
