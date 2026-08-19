import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  FaMotorcycle,
  FaClock,
  FaCrosshairs,
  FaExternalLinkAlt,
  FaPhone,
} from "react-icons/fa";
import "../App.css";

// SGS Restaurant coordinates (Bengaluru)
const RESTAURANT_COORDS = { lat: 12.9754, lng: 77.575 };

// Haversine distance in km
const getDistanceKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Fetch actual road-following route coordinates from OSRM
 * (free, no API key required, returns real road paths)
 */
const fetchRoadRoute = async (fromLat, fromLng, toLat, toLng) => {
  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${fromLng},${fromLat};${toLng},${toLat}` +
      `?overview=full&geometries=geojson&steps=false`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.code !== "Ok" || !data.routes?.length) return null;
    return data.routes[0].geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  } catch (e) {
    console.warn("OSRM route fetch failed:", e);
    return null;
  }
};

// Scooter marker SVG (purple circle + scooter emoji)
const SCOOTER_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="58" height="58" viewBox="0 0 58 58">
    <defs><filter id="g"><feDropShadow dx="0" dy="2" stdDeviation="5" flood-color="rgba(124,58,237,0.65)"/></filter></defs>
    <circle cx="29" cy="29" r="27" fill="#fff" filter="url(#g)"/>
    <circle cx="29" cy="29" r="23" fill="#7c3aed"/>
    <text x="29" y="37" text-anchor="middle" font-size="24">🛵</text>
  </svg>`
);

// Customer pin SVG (blue drop pin)
const CUSTOMER_PIN_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="42" height="54" viewBox="0 0 42 54">
    <defs><filter id="cs"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="rgba(37,99,235,0.45)"/></filter></defs>
    <path fill="#2563eb" filter="url(#cs)" d="M21 2C12 2 4 9.8 4 19c0 12 17 33 17 33S38 31 38 19C38 9.8 30 2 21 2z"/>
    <circle cx="21" cy="18" r="10" fill="white" opacity="0.95"/>
    <text x="21" y="23" text-anchor="middle" font-size="13">🏠</text>
  </svg>`
);

// Restaurant pin SVG (red drop pin)
const RESTAURANT_PIN_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="42" height="54" viewBox="0 0 42 54">
    <defs><filter id="rs"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="rgba(220,38,38,0.45)"/></filter></defs>
    <path fill="#dc2626" filter="url(#rs)" d="M21 2C12 2 4 9.8 4 19c0 12 17 33 17 33S38 31 38 19C38 9.8 30 2 21 2z"/>
    <circle cx="21" cy="18" r="10" fill="white" opacity="0.95"/>
    <text x="21" y="23" text-anchor="middle" font-size="13">🍽️</text>
  </svg>`
);

export default function OrderTrackingSection({ info, deliveryPartner }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const scooterMarkerRef = useRef(null);

  // Road route polyline (actual road path via OSRM)
  const roadRoutePolylineRef = useRef(null);
  // Trail: lighter polyline of positions already visited
  const trailPolylineRef = useRef(null);
  const trailPathRef = useRef([]);

  // Debounce OSRM calls
  const lastRouteFetchRef = useRef(null);
  const routeFetchTimerRef = useRef(null);

  const [dpLocation, setDpLocation] = useState(null);
  const [dpInfo, setDpInfo] = useState({
    name: deliveryPartner || "Delivery Partner",
    phone: "",
  });
  const [distance, setDistance] = useState(null);
  const [etaMins, setEtaMins] = useState(null);
  const [lastUpdatedTime, setLastUpdatedTime] = useState("Just now");
  const [isLive, setIsLive] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  const custLat = info?.coords?.lat ? Number(info.coords.lat) : null;
  const custLng = info?.coords?.lng ? Number(info.coords.lng) : null;
  const hasCustCoords = !!(custLat && custLng);

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
  const orderId = info?.id || info?.orderId || info?._id;

  // ─── Poll delivery partner GPS from Backend API (with local fallback) ─────────
  const pollLocation = useCallback(async () => {
    let gotBackendLocation = false;

    if (orderId) {
      try {
        const res = await fetch(`${API_URL}/orders/${orderId}/tracking`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.deliveryPartner) {
            const partnerName = data.deliveryPartner.name || deliveryPartner || "Delivery Partner";
            const partnerPhone = data.deliveryPartner.phone || "";
            setDpInfo({ name: partnerName, phone: partnerPhone });

            if (data.deliveryPartner.latitude && data.deliveryPartner.longitude) {
              const lat = Number(data.deliveryPartner.latitude);
              const lng = Number(data.deliveryPartner.longitude);
              setDpLocation({ lat, lng });
              setIsLive(true);
              gotBackendLocation = true;

              if (data.deliveryPartner.lastUpdated) {
                const age = Date.now() - new Date(data.deliveryPartner.lastUpdated).getTime();
                const secs = Math.max(0, Math.floor(age / 1000));
                setLastUpdatedTime(secs < 6 ? "Just now" : `${secs}s ago`);
              } else {
                setLastUpdatedTime("Just now");
              }

              if (custLat && custLng) {
                const dist = getDistanceKm(lat, lng, custLat, custLng);
                setDistance(dist);
                setEtaMins(Math.max(2, Math.round((dist / 25) * 60 + 2)));
              }
            }
          }
        }
      } catch (err) {
        // network fallback
      }
    }

    if (!gotBackendLocation) {
      try {
        const saved = localStorage.getItem("sgs_delivery_location");
        if (saved) {
          const data = JSON.parse(saved);
          const age = Date.now() - (data.timestamp || 0);
          if (age < 120000 && data.lat && data.lng) {
            const lat = Number(data.lat);
            const lng = Number(data.lng);
            setDpLocation({ lat, lng });
            setIsLive(true);
            const secs = Math.floor(age / 1000);
            setLastUpdatedTime(secs < 5 ? "Just now" : `${secs}s ago`);
            if (custLat && custLng) {
              const dist = getDistanceKm(lat, lng, custLat, custLng);
              setDistance(dist);
              setEtaMins(Math.max(2, Math.round((dist / 25) * 60 + 2)));
            }
          } else {
            setIsLive(false);
            setLastUpdatedTime("Offline");
          }
        } else {
          if (custLat && custLng) {
            const dist = getDistanceKm(
              RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng, custLat, custLng
            );
            setDistance(dist);
            setEtaMins(Math.max(3, Math.round((dist / 25) * 60 + 3)));
          }
        }
      } catch (e) {
        console.error("Location poll error:", e);
      }
    }
  }, [orderId, custLat, custLng, API_URL, deliveryPartner]);

  useEffect(() => {
    pollLocation();
    const interval = setInterval(pollLocation, 2500);
    return () => clearInterval(interval);
  }, [pollLocation]);

  // ─── Initialise Google Map ─────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const initMap = () => {
      try {
        if (cancelled || !mapRef.current || mapInstanceRef.current) return;

        const google = window.google;
        if (!google || !google.maps) return; // not ready yet

        const center = hasCustCoords
          ? { lat: custLat, lng: custLng }
          : { lat: RESTAURANT_COORDS.lat, lng: RESTAURANT_COORDS.lng };

        const map = new google.maps.Map(mapRef.current, {
          center,
          zoom: 13,
          mapTypeId: "roadmap",
          disableDefaultUI: true,
          zoomControl: true,
          zoomControlOptions: {
            position: google.maps.ControlPosition.RIGHT_BOTTOM,
          },
          fullscreenControl: false,
          gestureHandling: "cooperative",
          styles: [
            { elementType: "geometry", stylers: [{ color: "#f5f5f5" }] },
            { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
            { elementType: "labels.text.fill", stylers: [{ color: "#616161" }] },
            { elementType: "labels.text.stroke", stylers: [{ color: "#f5f5f5" }] },
            { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
            { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#e0e0e0" }] },
            { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#e0e0e0" }] },
            { featureType: "water", elementType: "geometry", stylers: [{ color: "#c9d8e8" }] },
            { featureType: "poi", elementType: "geometry", stylers: [{ color: "#eeeeee" }] },
            { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#e5f3e5" }] },
          ],
        });

        mapInstanceRef.current = map;

        // Restaurant marker
        new google.maps.Marker({
          position: { lat: RESTAURANT_COORDS.lat, lng: RESTAURANT_COORDS.lng },
          map,
          title: "SGS Restaurant",
          icon: {
            url: `data:image/svg+xml;charset=UTF-8,${RESTAURANT_PIN_SVG}`,
            scaledSize: new google.maps.Size(42, 54),
            anchor: new google.maps.Point(21, 54),
          },
          zIndex: 5,
        });

        // Customer marker
        if (hasCustCoords) {
          new google.maps.Marker({
            position: { lat: custLat, lng: custLng },
            map,
            title: "Your Location",
            icon: {
              url: `data:image/svg+xml;charset=UTF-8,${CUSTOMER_PIN_SVG}`,
              scaledSize: new google.maps.Size(42, 54),
              anchor: new google.maps.Point(21, 54),
            },
            zIndex: 5,
          });

          const bounds = new google.maps.LatLngBounds();
          bounds.extend({ lat: RESTAURANT_COORDS.lat, lng: RESTAURANT_COORDS.lng });
          bounds.extend({ lat: custLat, lng: custLng });
          map.fitBounds(bounds, { top: 30, right: 30, bottom: 30, left: 30 });
        }

        // Trail polyline
        trailPolylineRef.current = new google.maps.Polyline({
          path: [],
          strokeColor: "#c4b5fd",
          strokeWeight: 4,
          strokeOpacity: 0.5,
          zIndex: 2,
          map,
        });

        // Road route polyline
        roadRoutePolylineRef.current = new google.maps.Polyline({
          path: [],
          strokeColor: "#7c3aed",
          strokeWeight: 7,
          strokeOpacity: 0.88,
          zIndex: 3,
          map,
        });

        setMapReady(true);
      } catch (err) {
        console.error("Map init error:", err);
        if (!cancelled) setMapError(true);
      }
    };

    // If Google Maps is already loaded, init immediately
    if (window.google && window.google.maps) {
      initMap();
    } else {
      // Wait for the callback set in index.html
      const onReady = () => {
        window.removeEventListener("google-maps-ready", onReady);
        if (!cancelled) initMap();
      };
      window.addEventListener("google-maps-ready", onReady);

      // Also poll as fallback every 300ms
      const poll = setInterval(() => {
        if (window.google && window.google.maps) {
          clearInterval(poll);
          if (!cancelled) initMap();
        }
      }, 300);

      // Give up after 15 seconds
      const timeout = setTimeout(() => {
        clearInterval(poll);
        if (!cancelled && !mapInstanceRef.current) setMapError(true);
      }, 15000);

      return () => {
        cancelled = true;
        clearInterval(poll);
        clearTimeout(timeout);
        window.removeEventListener("google-maps-ready", onReady);
      };
    }

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCustCoords, custLat, custLng]);

  // ─── Cleanup map on unmount ────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        // Google Maps doesn't have a destroy method, just null the ref
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // ─── Update scooter marker & road route when dpLocation changes ───────────
  useEffect(() => {
    if (!mapInstanceRef.current || !mapReady || !dpLocation) return;

    const google = window.google;
    const map = mapInstanceRef.current;
    const dpPos = { lat: dpLocation.lat, lng: dpLocation.lng };

    // Move or create scooter marker
    if (scooterMarkerRef.current) {
      scooterMarkerRef.current.setPosition(dpPos);
    } else {
      scooterMarkerRef.current = new google.maps.Marker({
        position: dpPos,
        map,
        title: deliveryPartner || "Delivery Partner",
        icon: {
          url: `data:image/svg+xml;charset=UTF-8,${SCOOTER_SVG}`,
          scaledSize: new google.maps.Size(58, 58),
          anchor: new google.maps.Point(29, 44),
        },
        zIndex: 20,
        animation: google.maps.Animation.DROP,
      });

      const iw = new google.maps.InfoWindow({
        content: `<div style="font-family:Inter,sans-serif;padding:8px 14px;color:#1e293b;border-radius:10px;font-weight:800;font-size:13px;border-left:4px solid #7c3aed;min-width:150px">
          🛵 <strong>${deliveryPartner || "Delivery Partner"}</strong><br/>
          <span style="font-size:11px;color:#7c3aed;font-weight:700">🟢 GPS Live Location</span>
        </div>`,
      });
      scooterMarkerRef.current.addListener("click", () =>
        iw.open(map, scooterMarkerRef.current)
      );
    }

    // Append to trail
    const newTrail = [...trailPathRef.current, dpPos].slice(-100);
    trailPathRef.current = newTrail;
    if (trailPolylineRef.current) {
      trailPolylineRef.current.setPath(newTrail);
    }

    // Fetch real road route from OSRM (debounced)
    if (hasCustCoords && roadRoutePolylineRef.current) {
      const last = lastRouteFetchRef.current;
      const movedEnough = !last ||
        getDistanceKm(last.lat, last.lng, dpPos.lat, dpPos.lng) > 0.02;

      if (movedEnough) {
        if (routeFetchTimerRef.current) clearTimeout(routeFetchTimerRef.current);
        routeFetchTimerRef.current = setTimeout(async () => {
          lastRouteFetchRef.current = dpPos;
          const routeCoords = await fetchRoadRoute(
            dpPos.lat, dpPos.lng, custLat, custLng
          );
          if (routeCoords && roadRoutePolylineRef.current) {
            roadRoutePolylineRef.current.setPath(routeCoords);
          } else if (roadRoutePolylineRef.current) {
            roadRoutePolylineRef.current.setPath([dpPos, { lat: custLat, lng: custLng }]);
          }
        }, 800);
      }
    }

    // Fit bounds
    if (hasCustCoords) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(dpPos);
      bounds.extend({ lat: custLat, lng: custLng });
      map.fitBounds(bounds, { top: 30, right: 30, bottom: 30, left: 30 });
    } else {
      map.panTo(dpPos);
    }

    return () => {
      if (routeFetchTimerRef.current) clearTimeout(routeFetchTimerRef.current);
    };
  }, [dpLocation, mapReady, custLat, custLng, hasCustCoords, deliveryPartner]);

  // Google Maps nav URL
  const originLat = dpLocation ? dpLocation.lat : RESTAURANT_COORDS.lat;
  const originLng = dpLocation ? dpLocation.lng : RESTAURANT_COORDS.lng;
  const googleMapsUrl =
    custLat && custLng
      ? `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${custLat},${custLng}&travelmode=driving`
      : `https://www.google.com/maps/?q=${RESTAURANT_COORDS.lat},${RESTAURANT_COORDS.lng}`;

  return (
    <div className="img-tracking-card-box">

      {/* ─── Header ──────────────────────────────────────────────── */}
      <div className="img-card-header">
        <div className="img-card-title-wrap">
          <div className="img-icon-badge green-icon-badge">
            <FaMotorcycle />
          </div>
          <div>
            <span className="img-card-title-text">Live</span>
            <div className="track-sub-live-indicator">
              <span className={`img-pulse-dot ${isLive ? "active-pulse" : ""}`}></span>
              <span>
                {isLive ? `GPS Live • ${lastUpdatedTime}` : "Waiting for partner location…"}
              </span>
            </div>
          </div>
        </div>

        <div className="track-header-meta">
          {etaMins && (
            <div className="track-eta-badge">
              <FaClock className="track-meta-icon" />
              <span>~{etaMins} mins</span>
            </div>
          )}
          {distance !== null && (
            <div className="track-distance-pill">
              <FaCrosshairs className="track-meta-icon" />
              <span>{distance.toFixed(1)} km</span>
            </div>
          )}
        </div>
      </div>

      {/* ─── Embedded Google Map ──────────────────────────────────── */}
      <div className="gmap-embed-wrapper">
        <div className="gmap-legend-bar">
          <div className="gmap-legend-item">
            <span className="gmap-legend-dot" style={{ background: "#dc2626" }}></span>
            <span>Restaurant</span>
          </div>
          <div className="gmap-legend-item">
            <span className="gmap-legend-dot" style={{ background: "#2563eb" }}></span>
            <span>Your Location</span>
          </div>
          <div className="gmap-legend-item">
            <span
              className={`gmap-legend-dot ${isLive ? "gmap-legend-pulse" : ""}`}
              style={{ background: "#7c3aed" }}
            ></span>
            <span>{isLive ? "Partner (Live)" : "Partner"}</span>
          </div>
          <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="gmap-open-btn">
            <FaExternalLinkAlt />
            <span>Open in Maps</span>
          </a>
        </div>

        <div className="gmap-canvas-container">
          {mapError ? (
            <div className="gmap-error-box">
              <span>⚠️ Map could not load</span>
              <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
                Open in Google Maps instead
              </a>
            </div>
          ) : (
            /* KEY FIX: explicit inline height so Google Maps renders */
            <div
              ref={mapRef}
              className="gmap-live-canvas"
              id="gmap-order-tracking"
              style={{ width: "100%", height: "280px" }}
            />
          )}

          {!mapReady && !mapError && (
            <div className="gmap-loading-overlay">
              <div className="gmap-loading-spinner"></div>
              <span>Loading map…</span>
            </div>
          )}

          {isLive && mapReady && (
            <div className="gmap-live-badge-overlay">
              <span className="gmap-live-dot"></span>
              <span>GPS Live</span>
            </div>
          )}
        </div>
      </div>

      {/* ─── Delivery Partner Details Strip ─── */}
      {(dpInfo?.name || deliveryPartner) && (
        <div
          className="track-dp-summary-card"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 16px",
            background: "#ffffff",
            borderTop: "1px solid #f1f5f9",
            borderRadius: "0 0 12px 12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: "#eff6ff",
                color: "#2563eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "18px",
              }}
            >
              <FaMotorcycle />
            </div>
            <div>
              <div style={{ fontWeight: "700", color: "#1e293b", fontSize: "15px" }}>
                {dpInfo?.name || deliveryPartner}
              </div>
              <div
                style={{
                  fontSize: "13px",
                  color: "#64748b",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  marginTop: "2px",
                }}
              >
                <span>Delivery Partner</span>
                {dpInfo?.phone && (
                  <span style={{ fontWeight: "600", color: "#0f172a" }}>• 📞 {dpInfo.phone}</span>
                )}
              </div>
            </div>
          </div>

          {dpInfo?.phone && (
            <a
              href={`tel:${dpInfo.phone}`}
              className="zomato-dp-call-circle"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: "#22c55e",
                color: "#ffffff",
                textDecoration: "none",
                fontSize: "16px",
                boxShadow: "0 2px 6px rgba(34,197,94,0.3)",
              }}
              title={`Call ${dpInfo?.name || deliveryPartner}`}
            >
              <FaPhone />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
