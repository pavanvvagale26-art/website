import React, { createContext, useState, useEffect, useContext, useCallback } from "react";
import { AuthContext } from "./AuthContext";

export const MenuContext = createContext();

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

// Initial menu data as fallback (used when server is unreachable)
const initialMenu = {
  brunch: [
    { id: "b1", name: "Chicken Palav", price: 180, desc: "[3 Pieces]. SGS signature Chicken Palav served with half egg, onion cucumber salad, and lime.", img: "/menu/chicken-palav.jpg" },
    { id: "b2", name: "Mutton Palav", price: 220, desc: "Served with three tender mutton pieces, half-boiled egg, fresh onion and cucumber salad, and a slice of lime for added flavor.", img: "/menu/mutton.jpg" },
    { id: "b3", name: "Plain Palav", price: 150, desc: "Served with half egg, onion cucumber salad, and lime.", img: "/menu/plain-palav.jpg" },
    { id: "b4", name: "Extra Chicken Pieces", price: 120, desc: "3 pieces with lemon & onion.", img: "/menu/extra.jpg" },
    { id: "b5", name: "Extra Boiled Egg", price: 35, desc: "Fresh half boiled egg.", img: "/menu/egg.jpg" },
  ],
  evening: [
    { id: "e1", name: "Chicken Kshatriya (5 pcs)", price: 270, desc: "Spicy special chicken preparation.", img: "/menu/kshatriya.jpg" },
    { id: "e2", name: "Chicken Kabab (5 pcs)", price: 240, desc: "Authentic south Indian kabab, marinated with tender spices and permitted ingredients, Master piece of gundu pulav.", img: "/menu/sgs-chicken-kebab.jpg" },
    { id: "e3", name: "Chilly Chicken (5 pcs)", price: 260, desc: "Special chilly chicken.", img: "/menu/chilly.jpg" },
    { id: "e4", name: "Pepper Chicken (5 pcs)", price: 250, desc: "Spicy pepper chicken pieces.", img: "/menu/pep.jpg" },
    { id: "e5", name: "Kabab Donne Palav", price: 299, desc: "Plain palav/biriyani rice served with juicy kebab [3 pieces], half egg, lime and raita.", img: "/menu/kabab-donne-palav.jpg" },
    { id: "e6", name: "Kshatriya Donne Palav", price: 329, desc: "Plain pulao/biryani rice served with juicy Kshatriya kebab [3 pieces], half egg, lime and raita.", img: "/menu/kshatriya-donne-palav-combo.jpg" },
    { id: "e7", name: "Pepper Chicken Donne Palav", price: 320, desc: "Pepper chicken with donne palav.", img: "/menu/pepper.jpg" },
  ],
  beverages: [
    { id: "bev1", name: "Coke (200 ml)", price: 40, img: "/menu/coke.jpg" },
    { id: "bev2", name: "Limca (200 ml)", price: 40, img: "/menu/limca.jpg" },
    { id: "bev3", name: "Sprite (200 ml)", price: 40, img: "/menu/sprite.jpg" },
    { id: "bev4", name: "Thums Up (200 ml)", price: 40, img: "/menu/thumbs.jpg" },
    { id: "bev5", name: "Mineral Water (1 Litre)", price: 25, img: "/menu/water.jpg" },
  ],
};

export function MenuProvider({ children }) {
  const { token, user } = useContext(AuthContext);

  // Initialize from localStorage for instant display, then sync from server
  const [menu, setMenu] = useState(() => {
    const savedMenu = localStorage.getItem("sgs_menu");
    if (savedMenu) {
      try { return JSON.parse(savedMenu); }
      catch { return initialMenu; }
    }
    return initialMenu;
  });

  // ── Fetch menu from server (source of truth) ────────────────────────────────
  const fetchMenu = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/menu`, { cache: "no-store" });
      if (!res.ok) return; // Server error — keep using local/fallback

      const serverMenu = await res.json();
      // Validate it has the expected shape
      if (serverMenu && (serverMenu.brunch || serverMenu.evening || serverMenu.beverages)) {
        setMenu((prev) => {
          // Avoid re-rendering if unchanged
          if (JSON.stringify(prev) === JSON.stringify(serverMenu)) {
            return prev;
          }
          localStorage.setItem("sgs_menu", JSON.stringify(serverMenu));
          return serverMenu;
        });
      }
    } catch {
      // Network offline — keep existing menu from state/localStorage
    }
  }, []);

  // Real-time live polling every 2 seconds for immediate auto-updates without refresh
  useEffect(() => {
    fetchMenu();
    const timer = setInterval(() => {
      fetchMenu();
    }, 2000);
    return () => clearInterval(timer);
  }, [fetchMenu]);

  // ── Add product (admin only — calls backend, then refreshes) ────────────────
  const addProduct = async (category, product) => {
    const tempId = `custom-${Date.now()}`;
    const newProduct = { ...product, id: tempId, category };
    const authToken = token || localStorage.getItem("sgs_auth_token");

    // Update local state immediately
    setMenu((prev) => {
      const catItems = prev[category] || [];
      const updatedCat = [...catItems, newProduct];
      const updatedMenu = { ...prev, [category]: updatedCat };
      localStorage.setItem("sgs_menu", JSON.stringify(updatedMenu));
      return updatedMenu;
    });

    if (!authToken) {
      return { success: true, item: newProduct };
    }

    try {
      const res = await fetch(`${API_URL}/menu`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ ...product, category }),
      });

      if (res.ok) {
        const data = await res.json();
        await fetchMenu();
        return { success: true, item: data };
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("addProduct error:", err.error || "Unknown error");
        return { success: false, error: err.error || "Failed to add item on server" };
      }
    } catch (err) {
      console.error("addProduct network error:", err.message);
      return { success: true, item: newProduct };
    }
  };

  // ── Remove product (admin only) ─────────────────────────────────────────────
  const removeProduct = async (category, id) => {
    const authToken = token || localStorage.getItem("sgs_auth_token");

    // Update local state immediately
    setMenu((prev) => {
      const catItems = prev[category] || [];
      const updatedCat = catItems.filter((item) => item.id !== id);
      const updatedMenu = { ...prev, [category]: updatedCat };
      localStorage.setItem("sgs_menu", JSON.stringify(updatedMenu));
      return updatedMenu;
    });

    if (!authToken) {
      return { success: true };
    }

    try {
      const res = await fetch(`${API_URL}/menu/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (res.ok) {
        await fetchMenu();
        return { success: true };
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("removeProduct error:", err.error || "Unknown error");
        return { success: false, error: err.error || "Failed to delete item on server" };
      }
    } catch (err) {
      console.error("removeProduct network error:", err.message);
      return { success: true };
    }
  };

  // ── Edit product (admin only) ───────────────────────────────────────────────
  const editProduct = async (category, id, updatedFields) => {
    const authToken = token || localStorage.getItem("sgs_auth_token");

    setMenu((prev) => {
      const catItems = prev[category] || [];
      const updatedCat = catItems.map((item) => (item.id === id ? { ...item, ...updatedFields } : item));
      const updatedMenu = { ...prev, [category]: updatedCat };
      localStorage.setItem("sgs_menu", JSON.stringify(updatedMenu));
      return updatedMenu;
    });

    if (!authToken) {
      return { success: true };
    }

    try {
      const res = await fetch(`${API_URL}/menu/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ ...updatedFields, category }),
      });

      if (res.ok) {
        await fetchMenu();
        return { success: true };
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("editProduct error:", err.error || "Unknown error");
        return { success: false, error: err.error || "Failed to update item on server" };
      }
    } catch (err) {
      console.error("editProduct network error:", err.message);
      return { success: true };
    }
  };

  return (
    <MenuContext.Provider value={{ menu, addProduct, removeProduct, editProduct, fetchMenu }}>
      {children}
    </MenuContext.Provider>
  );
}
