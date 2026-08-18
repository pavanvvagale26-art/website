import React, { createContext, useState, useEffect, useContext, useCallback } from "react";
import { AuthContext } from "./AuthContext";

export const GalleryContext = createContext();

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

// Pre-seeded with existing gallery images from public/gallery/
const initialGallery = Array.from({ length: 16 }, (_, i) => ({
  id: `g${i + 1}`,
  src: `/gallery/img${i + 1}.jpg`,
  caption: "",
  dateAdded: "2025-01-01",
}));

export function GalleryProvider({ children }) {
  const { token, user } = useContext(AuthContext);

  const [gallery, setGallery] = useState(() => {
    const saved = localStorage.getItem("sgs_gallery");
    if (saved) {
      try { return JSON.parse(saved); } catch { return initialGallery; }
    }
    return initialGallery;
  });

  // Sync with backend API
  const fetchGallery = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/gallery`, { cache: "no-store" });
      if (!res.ok) return;
      const serverGallery = await res.json();
      if (Array.isArray(serverGallery) && serverGallery.length > 0) {
        setGallery((prev) => {
          // Avoid re-rendering if unchanged
          if (JSON.stringify(prev) === JSON.stringify(serverGallery)) {
            return prev;
          }
          localStorage.setItem("sgs_gallery", JSON.stringify(serverGallery));
          return serverGallery;
        });
      }
    } catch {
      // Offline fallback
    }
  }, []);

  // Real-time live polling every 2 seconds for immediate auto-updates without refresh
  useEffect(() => {
    fetchGallery();
    const timer = setInterval(() => {
      fetchGallery();
    }, 2000);
    return () => clearInterval(timer);
  }, [fetchGallery]);

  const addImage = async (image) => {
    const tempId = `g-${Date.now()}`;
    const newImg = { ...image, id: tempId, dateAdded: new Date().toISOString().split("T")[0] };

    // Update local state immediately
    setGallery((prev) => {
      const updated = [...prev, newImg];
      localStorage.setItem("sgs_gallery", JSON.stringify(updated));
      return updated;
    });

    if (!token || !user || user.role !== "admin") {
      return;
    }

    try {
      const res = await fetch(`${API_URL}/gallery`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(image),
      });

      if (res.ok) {
        await fetchGallery();
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("addImage error:", err.error || "Unknown error");
      }
    } catch (err) {
      console.error("addImage network error:", err.message);
    }
  };

  const removeImage = async (id) => {
    setGallery((prev) => {
      const updated = prev.filter((img) => img.id !== id);
      localStorage.setItem("sgs_gallery", JSON.stringify(updated));
      return updated;
    });

    if (!token || !user || user.role !== "admin") {
      return;
    }

    try {
      const res = await fetch(`${API_URL}/gallery/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        await fetchGallery();
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("removeImage error:", err.error || "Unknown error");
      }
    } catch (err) {
      console.error("removeImage network error:", err.message);
    }
  };

  return (
    <GalleryContext.Provider value={{ gallery, addImage, removeImage, fetchGallery }}>
      {children}
    </GalleryContext.Provider>
  );
}
