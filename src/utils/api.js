const rawApiUrl = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

// In local dev, if opened from another device (e.g. phone via LAN IP),
// replace localhost with the current host so API calls reach the dev server.
export const API_URL =
  typeof window !== "undefined" &&
  rawApiUrl.includes("localhost") &&
  window.location.hostname &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1"
    ? rawApiUrl.replace("localhost", window.location.hostname)
    : rawApiUrl;
