import React from "react";
import { FaMapMarkerAlt, FaPhoneAlt, FaClock, FaBuilding } from "react-icons/fa";
import "../App.css";

const bengaluruOutlets = [
  {
    id: 1,
    name: "Balepet – Flagship Branch",
    address: "21, K.V. Temple Street, 2nd Cross, Sowrastrapet Circle, near Balepet, Bengaluru – 560053",
    phone: "9341246466",
    timings: "Sun: 8 AM – 3 PM | Mon & Sat: Closed | Tue–Fri: 10 AM–3 PM, 6–9:30 PM",
    badge: "Main Branch",
    featured: true,
  },
  {
    id: 2,
    name: "Jayanagar",
    address: "Jayanagar, Bengaluru",
    phone: "9380395670",
    timings: "Tue–Sun: 10 AM – 3 PM, 6 – 9:30 PM",
    badge: "",
    featured: false,
  },
  {
    id: 3,
    name: "Malleshwaram",
    address: "Malleshwaram, Bengaluru",
    phone: "6362745605",
    timings: "Tue–Sun: 10 AM – 3 PM, 6 – 9:30 PM",
    badge: "",
    featured: false,
  },
  {
    id: 4,
    name: "Hessarghatta",
    address: "Hessarghatta, Bengaluru",
    phone: "9008383988",
    timings: "Tue–Sun: 10 AM – 3 PM, 6 – 9:30 PM",
    badge: "",
    featured: false,
  },
  {
    id: 5,
    name: "Vajarahalli",
    address: "Vajarahalli, Bengaluru",
    phone: "9008383988",
    timings: "Tue–Sun: 10 AM – 3 PM, 6 – 9:30 PM",
    badge: "",
    featured: false,
  },
  {
    id: 6,
    name: "Ullal",
    address: "Ullal, Bengaluru",
    phone: "8792909688",
    timings: "Tue–Sun: 10 AM – 3 PM, 6 – 9:30 PM",
    badge: "",
    featured: false,
  },
  {
    id: 7,
    name: "Sahakarnagar",
    address: "Sahakarnagar, Bengaluru",
    phone: "8197067418",
    timings: "Tue–Sun: 10 AM – 3 PM, 6 – 9:30 PM",
    badge: "",
    featured: false,
  },
  {
    id: 8,
    name: "Nagarbhavi",
    address: "Nagarbhavi, Bengaluru",
    phone: "9071298032",
    timings: "Tue–Sun: 10 AM – 3 PM, 6 – 9:30 PM",
    badge: "",
    featured: false,
  },
];

const otherCityOutlets = [
  { id: "c1", name: "Hosur", address: "Hosur, Tamil Nadu", phone: "9042934595" },
  { id: "c2", name: "Mysore", address: "Mysore, Karnataka", phone: "7760913222" },
  { id: "c3", name: "Tumkur", address: "Tumkur, Karnataka", phone: "9945216483" },
  { id: "c4", name: "Hubballi", address: "Hubballi, Karnataka", phone: "7483169331" },
];

const itCampusOutlets = [
  { id: "it1", name: "Karle IT Park", address: "Karle IT Park, Bengaluru" },
  { id: "it2", name: "Embassy Golf Links", address: "Embassy Golf Links Business Park, Bengaluru" },
  { id: "it3", name: "Embassy Tech Village", address: "Embassy Tech Village, Outer Ring Road, Bengaluru" },
  { id: "it4", name: "Ecospace", address: "RMZ Ecospace, Bellandur, Bengaluru" },
];

const comingSoon = [
  { name: "Yelahanka" },
  { name: "Udupi" },
  { name: "RR Nagar" },
];

function OutletCard({ outlet }) {
  return (
    <div className={`location-card ${outlet.featured ? "featured" : ""}`}>
      {outlet.badge && <div className="location-badge">{outlet.badge}</div>}
      <div className="location-name">{outlet.name}</div>

      <div className="location-detail">
        <FaMapMarkerAlt className="location-detail-icon" />
        <span className="location-detail-text">{outlet.address}</span>
      </div>

      {outlet.timings && (
        <div className="location-detail">
          <FaClock className="location-detail-icon" />
          <span className="location-detail-text">{outlet.timings}</span>
        </div>
      )}

      {outlet.phone && (
        <a href={`tel:${outlet.phone}`} className="location-phone-link">
          <FaPhoneAlt style={{ fontSize: "0.78rem" }} />
          +91 {outlet.phone}
        </a>
      )}
    </div>
  );
}

function ITCampusCard({ outlet }) {
  return (
    <div className="location-card">
      <div className="location-badge" style={{ background: "rgba(8,191,208,0.15)", color: "var(--cyan)", border: "1px solid rgba(8,191,208,0.35)" }}>
        IT Campus
      </div>
      <div className="location-name">{outlet.name}</div>
      <div className="location-detail">
        <FaBuilding className="location-detail-icon" />
        <span className="location-detail-text">{outlet.address}</span>
      </div>
      <div style={{ marginTop: 12, fontSize: "0.78rem", color: "var(--text-muted)" }}>
        Lunch hours · Mon–Fri
      </div>
    </div>
  );
}

export default function Locations() {
  return (
    <div className="locations-page">
      {/* ===== HERO ===== */}
      <div className="page-hero">
        <div className="page-hero-inner">
          <div className="section-label">Our Locations</div>
          <h1>Find Your Nearest{" "}
            <span style={{ color: "var(--white)", fontFamily: "Playfair Display, serif", fontStyle: "italic", fontWeight: 400 }}>
              SGS Outlet
            </span>
          </h1>
          <div className="section-divider" style={{ marginTop: 16 }} />
          <p style={{ color: "var(--text-light)", marginTop: 14 }}>
            From our iconic Balepet flagship to outlets across Bengaluru, Karnataka and beyond — great Palav is always nearby.
          </p>
        </div>
      </div>

      {/* ===== BENGALURU OUTLETS ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Bengaluru</div>
            <h2 className="section-title">Outlets Across <span>Bengaluru</span></h2>
            <div className="section-divider" />
          </div>
          <div className="locations-grid">
            {bengaluruOutlets.map((outlet) => (
              <OutletCard key={outlet.id} outlet={outlet} />
            ))}
          </div>
        </div>
      </section>

      {/* ===== IT CAMPUS OUTLETS ===== */}
      <section className="page-section navy">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Corporate</div>
            <h2 className="section-title">Outlets @ <span>IT Campuses</span></h2>
            <div className="section-divider" />
            <p className="section-desc" style={{ marginTop: 14 }}>
              Bringing authentic SGS flavours to tech professionals — available at leading IT parks across Bengaluru.
            </p>
          </div>
          <div className="locations-grid">
            {itCampusOutlets.map((outlet) => (
              <ITCampusCard key={outlet.id} outlet={outlet} />
            ))}
          </div>
        </div>
      </section>

      {/* ===== OTHER CITIES ===== */}
      <section className="page-section mid">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Beyond Bengaluru</div>
            <h2 className="section-title">Also Available <span>Near You</span></h2>
            <div className="section-divider" />
          </div>
          <div className="locations-grid">
            {otherCityOutlets.map((outlet) => (
              <div className="location-card" key={outlet.id}>
                <div className="location-badge" style={{ background: "rgba(216,180,90,0.12)", color: "var(--gold)", border: "1px solid rgba(216,180,90,0.3)" }}>
                  Outside Bengaluru
                </div>
                <div className="location-name">{outlet.name}</div>
                <div className="location-detail">
                  <FaMapMarkerAlt className="location-detail-icon" />
                  <span className="location-detail-text">{outlet.address}</span>
                </div>
                <a href={`tel:${outlet.phone}`} className="location-phone-link">
                  <FaPhoneAlt style={{ fontSize: "0.78rem" }} />
                  +91 {outlet.phone}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== COMING SOON ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Expanding Soon</div>
            <h2 className="section-title">Coming <span>Soon</span></h2>
            <div className="section-divider" />
            <p className="section-desc" style={{ marginTop: 14 }}>
              SGS Gundu Palav is growing fast. Watch this space — we're coming to more cities soon!
            </p>
          </div>
          <div className="locations-grid">
            {comingSoon.map((branch) => (
              <div className="location-card coming-soon-card" key={branch.name}>
                <div className="coming-soon-icon">🏗️</div>
                <h4>{branch.name}</h4>
                <p>Opening soon — stay tuned!</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== MAP ===== */}
      <section className="page-section navy">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Flagship Location</div>
            <h2 className="section-title">Visit <span>Balepet Branch</span></h2>
            <div className="section-divider" />
            <p className="section-desc" style={{ marginTop: 14 }}>
              21, K.V. Temple Street, 2nd Cross, Sowrastrapet Circle, Bengaluru – 560053
            </p>
          </div>
          <div className="contact-map-section">
            <iframe
              title="SGS Balepet Location"
              src="https://www.google.com/maps?q=Sowrastrapet+Circle,+Bengaluru&output=embed"
              width="100%"
              height="380"
              style={{ border: 0 }}
              allowFullScreen=""
              loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* ===== FRANCHISE NUDGE ===== */}
      <section className="page-section mid">
        <div className="section-inner" style={{ textAlign: "center" }}>
          <div className="section-label">Expand With Us</div>
          <h2 className="section-title">Want SGS in <span>Your Area?</span></h2>
          <div className="section-divider" />
          <p className="section-desc" style={{ marginTop: 16 }}>
            We're actively expanding across India. Interested in a franchise? Get in touch with us today.
          </p>
          <a href="/franchise" style={{ display: "inline-block", marginTop: 32 }}>
            <button className="btn-primary">Learn About Franchise</button>
          </a>
        </div>
      </section>
    </div>
  );
}
