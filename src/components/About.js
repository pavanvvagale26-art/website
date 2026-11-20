import React from "react";
import "../App.css";

export default function About() {
  return (
    <div className="about-page">
      {/* ===== HERO ===== */}
      <div className="about-hero">
        <div className="about-hero-inner">
          <div className="section-label">Our Story</div>
          <h1>The Legacy of <br /><span style={{ color: "var(--white)" }}>SGS Gundu Palav</span></h1>
          <div className="section-divider" style={{ marginTop: 16 }} />
          <p style={{ marginTop: 20 }}>
            A humble restaurant that grew into Bengaluru's most beloved Donne Palav destination — built on family, tradition, and an unwavering love for authentic South Indian flavours.
          </p>
        </div>
      </div>

      {/* ===== FOUNDING STORY ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="about-story">
            <div className="about-story-img">
              <img src="/about-bg.jpg" alt="SGS Restaurant" />
            </div>
            <div className="about-story-text">
              <h2>How It All Began</h2>
              <p>
                In <strong>1989</strong>, <strong>Late Gundu Muneshwara</strong> and his wife <strong>Savithri</strong> started a small food venture in the heart of Bengaluru's Balepet area. What began as a modest setup driven purely by a passion for authentic South Indian cooking quickly gained a loyal following — not through advertising, but through word of mouth.
              </p>
              <p>
                Locals knew exactly where to find the best Palav in town, and some would walk newcomers straight to the restaurant themselves. SGS has always believed food is the best marketing — and 35 years later, that philosophy holds true.
              </p>
              <p>
                The restaurant opens as early as <strong>8:30 AM</strong> on Sundays, serving approximately <strong>300 customers daily</strong>, with numbers rising significantly during busy days.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== TIMELINE ===== */}
      <section className="page-section navy">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Our Journey</div>
            <h2 className="section-title">Milestones That <span>Shaped Us</span></h2>
            <div className="section-divider" />
          </div>
          <div style={{ maxWidth: 700, margin: "0 auto" }}>
            <div className="timeline">
              <div className="timeline-item">
                <div className="timeline-year">1989</div>
                <h4>SGS is Founded</h4>
                <p>
                  Late Gundu Muneshwara and Savithri establish SGS in Balepet, Bengaluru — a small start with a big dream. The restaurant earns instant loyalty for its authentic Palav.
                </p>
              </div>
              <div className="timeline-item">
                <div className="timeline-year">Early 1990s</div>
                <h4>The "Donne" Identity Emerges</h4>
                <p>
                  Customers began specifically requesting the Palav served in a traditional leaf bowl (donne). Embracing this beloved identity, SGS became synonymous with Donne Palav — a name that would define the brand for decades.
                </p>
              </div>
              <div className="timeline-item">
                <div className="timeline-year">2001</div>
                <h4>Kshatriya Kabab Introduced</h4>
                <p>
                  SGS introduces the now-iconic <strong>Kshatriya Kabab</strong> — a special chicken preparation that immediately earns a devoted fan base and becomes a signature evening dish.
                </p>
              </div>
              <div className="timeline-item">
                <div className="timeline-year">After 2010</div>
                <h4>Sons Take the Helm</h4>
                <p>
                  The four sons — <strong>Vishwanath, Ramesh, Keshav,</strong> and <strong>Mahindra</strong> — take over operations, continuing their father's legacy with the same dedication to quality and taste.
                </p>
              </div>
              <div className="timeline-item">
                <div className="timeline-year">2017</div>
                <h4>Franchise Expansion Begins</h4>
                <p>
                  SGS Gundu Palav opens its doors to franchise partners, expanding beyond Balepet to IT campuses and new locations across Bengaluru.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== FOUNDERS ===== */}
      <section className="page-section dark">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">The Family</div>
            <h2 className="section-title">Carrying the <span>Legacy Forward</span></h2>
            <div className="section-divider" />
            <p className="section-desc" style={{ marginTop: 16 }}>
              Today, SGS Gundu Palav is proudly run by the four sons of Late Gundu Muneshwara, each committed to upholding their father's vision.
            </p>
          </div>
          <div className="about-founders-grid">
            {["Vishwanath", "Ramesh", "Keshav", "Mahindra"].map((name) => (
              <div className="founder-card" key={name}>
                <div className="founder-avatar">{name[0]}</div>
                <h4>{name}</h4>
                <p>Son of Late Gundu Muneshwara</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== WHAT'S IN THE PLATE ===== */}
      <section className="page-section mid">
        <div className="section-inner">
          <div className="section-header">
            <div className="section-label">Our Promise</div>
            <h2 className="section-title">What's in <span>Every Plate</span></h2>
            <div className="section-divider" />
          </div>
          <div className="feature-grid">
            <div className="feature-card">
              <h3>🍚 Premium Portions</h3>
              <p>Generous servings prepared with high-quality ingredients — ensuring every bite is flavorful, satisfying, and worth coming back for.</p>
            </div>
            <div className="feature-card">
              <h3>🌿 Authentic Recipes</h3>
              <p>Recipes perfected over 35 years using traditional South Indian cooking methods. No shortcuts, no compromises — just real, honest food.</p>
            </div>
            <div className="feature-card">
              <h3>🍃 Hygienic & Fresh</h3>
              <p>Served fresh every session. Our kitchen follows strict hygiene practices to ensure every meal is clean, wholesome, and prepared with care.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
