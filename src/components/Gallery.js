import React, { useState } from "react";
import "../App.css";

// Use all the client photos + existing gallery images
const galleryImages = [
  ...Array.from({ length: 43 }, (_, i) => ({ id: `c${i+1}`, src: `/gallery/client${i+1}.jpg`, alt: `SGS Restaurant Photo ${i+1}` })),
  ...Array.from({ length: 16 }, (_, i) => ({ id: `g${i+1}`, src: `/gallery/img${i+1}.jpg`, alt: `SGS Food Photo ${i+1}` })),
];

export default function Gallery() {
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const [erroredImages, setErroredImages] = useState(new Set());

  const visibleImages = galleryImages.filter((img) => !erroredImages.has(img.id));

  return (
    <div className="gallery-page">
      {/* ===== HERO ===== */}
      <div className="page-hero">
        <div className="page-hero-inner">
          <div className="section-label">Gallery</div>
          <h1>A Taste of <br /><span style={{ color: "var(--white)", fontFamily: "Playfair Display, serif", fontStyle: "italic", fontWeight: 400 }}>Our World</span></h1>
          <div className="section-divider" style={{ marginTop: 16 }} />
          <p style={{ color: "var(--text-light)", marginTop: 14 }}>
            Moments from our kitchen, our dishes, and our happy customers — all captured in one place.
          </p>
        </div>
      </div>

      {/* ===== MASONRY GALLERY ===== */}
      <div className="gallery-grid-section">
        <div className="gallery-masonry">
          {visibleImages.map((img) => (
            <div
              key={img.id}
              className="gallery-masonry-item"
              onClick={() => setLightboxSrc(img.src)}
            >
              <img
                src={img.src}
                alt={img.alt}
                loading="lazy"
                onError={() => setErroredImages((prev) => new Set([...prev, img.id]))}
              />
            </div>
          ))}
        </div>

        {visibleImages.length === 0 && (
          <p style={{ textAlign: "center", color: "var(--text-muted)", padding: "60px 0" }}>
            No gallery images found.
          </p>
        )}
      </div>

      {/* ===== LIGHTBOX ===== */}
      {lightboxSrc && (
        <div
          className="lightbox-overlay"
          onClick={() => setLightboxSrc(null)}
        >
          <img
            src={lightboxSrc}
            alt="SGS Gallery Enlarged"
            className="lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            className="lightbox-close"
            onClick={() => setLightboxSrc(null)}
            aria-label="Close lightbox"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
