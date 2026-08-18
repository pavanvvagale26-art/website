import React, { useContext } from "react";
import { GalleryContext } from "../context/GalleryContext";
import "../App.css";

export default function Gallery() {
  const { gallery } = useContext(GalleryContext);

  const galleryList = Array.isArray(gallery) ? gallery : [];

  return (
    <div className="gallery-wrapper">
      <div className="gallery-hero">
        <h1>SGS Gallery</h1>
        <p>Explore our authentic dishes through curated moments from our restaurant.</p>
      </div>

      {/* ===== IMAGE GRID (CENTER SECTION) ===== */}
      <div className="gallery-grid-container">
        <div className="gallery-grid">
          {galleryList.map((img, index) => (
            <img
              key={img.id || index}
              src={img.src}
              alt={img.caption || "SGS Restaurant Food"}
              title={img.caption || "SGS Gallery"}
            />
          ))}
          {galleryList.length === 0 && (
            <p style={{ textAlign: "center", gridColumn: "1 / -1", color: "#666", padding: "40px" }}>
              No images in gallery yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
