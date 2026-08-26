import React, { useContext, useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import { OrderContext } from "../context/OrderContext";
import { AuthContext } from "../context/AuthContext";
import {
  FaShoppingBag,
  FaCheckCircle,
  FaTrash,
  FaPlus,
  FaMinus,
  FaShoppingBasket,
  FaTimes,
  FaShieldAlt,
  FaArrowLeft,
  FaMoneyBillWave,
  FaTruck,
  FaMapMarkerAlt,
  FaUser,
  FaPhone,
  FaEnvelope,
  FaSpinner,
  FaCrosshairs,
  FaCreditCard,
  FaHome,
  FaClipboardList,
} from "react-icons/fa";
import "../App.css";

// Bangalore center coordinates (default map location)
const RESTAURANT_COORDS = { lat: 12.9716, lng: 77.5946 };

export default function Cart() {
  const navigate = useNavigate();
  const { cart, removeFromCart, updateQty, clearCart } = useContext(CartContext);
  const { addOrder } = useContext(OrderContext);
  const { user, token, setShowCustomerAuthModal } = useContext(AuthContext);

  // Payment modal state
  const [showPayment, setShowPayment] = useState(false);
  const [paymentStep, setPaymentStep] = useState("details"); // details | choose | qr | cod | confirming | success
  const [orderId, setOrderId] = useState("");
  const [countdown, setCountdown] = useState(300); // 5 minutes
  const [paymentMethod, setPaymentMethod] = useState("");
  const [razorpayError, setRazorpayError] = useState("");
  const [razorpayLoading, setRazorpayLoading] = useState(false);

  // Customer details state - auto-fill from AuthContext user if logged in
  const [custName, setCustName] = useState(user?.name || "");
  const [custPhone, setCustPhone] = useState(user?.phone || "");
  const [custEmail, setCustEmail] = useState(user?.email || "");
  const [custDoorNo, setCustDoorNo] = useState("");
  const [custLocation, setCustLocation] = useState("");
  const [custCoords, setCustCoords] = useState(null); // { lat, lng }
  const [custAreaName, setCustAreaName] = useState(""); // short locality
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [detailsErrors, setDetailsErrors] = useState({});
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [showPinDragHint, setShowPinDragHint] = useState(true);

  // Customer place ID (Google Places) — captured when address is selected from search
  const [custPlaceId, setCustPlaceId] = useState("");

  // Address search & map state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [gmapsLoaded, setGmapsLoaded] = useState(false);
  const searchDebounceRef = useRef(null);
  const placesCache = useRef({});

  // Map refs
  const reverseGeocodeCache = useRef({});
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  // Sync profile details if user state updates
  useEffect(() => {
    if (user) {
      if (user.name) setCustName(user.name);
      if (user.phone) setCustPhone(user.phone);
      if (user.email) setCustEmail(user.email);
    }
  }, [user]);

  // Load Razorpay checkout.js script once
  useEffect(() => {
    if (document.getElementById("razorpay-checkout-script")) return;
    const script = document.createElement("script");
    script.id = "razorpay-checkout-script";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      // Leave script in DOM to avoid re-loading on re-render
    };
  }, []);

  // Load Google Maps JavaScript API + Places (New) library once
  // Handles React StrictMode double-invocation: if script tag exists but hasn't
  // fired onload yet, we attach a listener to it instead of creating a duplicate.
  useEffect(() => {
    const GMAPS_ID = "google-maps-script";

    // Already fully loaded
    if (window.google?.maps) {
      setGmapsLoaded(true);
      return;
    }

    // Script tag exists but is still loading — hook onto its onload
    const existing = document.getElementById(GMAPS_ID);
    if (existing) {
      const handleLoad = () => setGmapsLoaded(true);
      existing.addEventListener("load", handleLoad);
      return () => existing.removeEventListener("load", handleLoad);
    }

    // First mount: create the script tag
    const script = document.createElement("script");
    script.id = GMAPS_ID;
    // Load Google Maps + Places (New) API once
    script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.REACT_APP_GOOGLE_MAPS_KEY}&libraries=places,marker&loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = () => setGmapsLoaded(true);
    document.head.appendChild(script);
  }, []);

  const total = cart.reduce((sum, item) => sum + (item.price || 0) * item.qty, 0);

  const handleCancelPayment = useCallback(() => {
    setShowPayment(false);
    setPaymentStep("details");
    setOrderId("");
    setPaymentMethod("");
    setRazorpayError("");
    setRazorpayLoading(false);
  }, []);

  // Countdown timer for payment window
  useEffect(() => {
    if (!showPayment || paymentStep === "success") return;
    if (countdown <= 0) {
      handleCancelPayment();
      return;
    }
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [showPayment, countdown, paymentStep, handleCancelPayment]);

  // Reverse-geocode coordinates to a readable address.
  // Uses free Nominatim (OpenStreetMap) so no Google billing is required.
  const reverseGeocode = useCallback(async (lat, lng) => {
    const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    if (reverseGeocodeCache.current[key]) return reverseGeocodeCache.current[key];
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`
      );
      if (!res.ok) throw new Error("Reverse geocode failed");
      const data = await res.json();
      if (data?.display_name) {
        const addr = data.address || {};
        const house = addr.house_number || addr.building || "";
        const road = addr.road || addr.street || addr.pedestrian || "";
        const area = addr.suburb || addr.neighbourhood || addr.village || addr.town || addr.city_district || "";
        const city = addr.city || addr.state_district || addr.county || "";
        const state = addr.state || "";
        const pincode = addr.postcode || "";
        const parts = [house, road, area, city, state, pincode].filter(Boolean);
        const displayName = parts.length > 0 ? parts.join(", ") : data.display_name;
        const areaName = area && city ? `${area}, ${city}` : area || city || displayName.split(",")[0];
        const result = { displayName, areaName };
        reverseGeocodeCache.current[key] = result;
        return result;
      }
    } catch (err) {
      console.error("Reverse geocoding error:", err);
    }
    return { displayName: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, areaName: "" };
  }, []);

  // ── ADDRESS SEARCH: Google Places Autocomplete (New) ──────────────────────
  // Uses AutocompleteSuggestion.fetchAutocompleteSuggestions (non-deprecated).
  // The existing styled input + custom dropdown UI is preserved completely.
  const handleSearchInput = (value) => {
    setSearchQuery(value);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (!value || value.trim().length < 3) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }
    // Guard: Google Maps not yet loaded
    if (!gmapsLoaded || !window.google?.maps) {
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    searchDebounceRef.current = setTimeout(async () => {
      const q = value.trim();
      // In-memory cache to avoid duplicate API calls for same query
      if (placesCache.current[q]) {
        setSearchResults(placesCache.current[q]);
        setIsSearching(false);
        return;
      }
      try {
        const placesLib = await window.google.maps.importLibrary("places");
        const AutocompleteSuggestion = placesLib?.AutocompleteSuggestion;
        if (AutocompleteSuggestion) {
          const request = {
            input: q,
            language: "en",
            region: "in",
            // Bias results towards the restaurant / current map location
            locationBias: {
              center: custCoords
                ? new window.google.maps.LatLng(custCoords.lat, custCoords.lng)
                : new window.google.maps.LatLng(RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng),
              radius: 50000,
            },
          };
          const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
          placesCache.current[q] = suggestions || [];
          setSearchResults(suggestions || []);
        } else if (window.google?.maps?.places?.AutocompleteService) {
          const service = new window.google.maps.places.AutocompleteService();
          service.getPlacePredictions(
            { input: q, componentRestrictions: { country: "in" } },
            (preds, status) => {
              if (status === window.google.maps.places.PlacesServiceStatus.OK && preds) {
                const adapted = preds.map((p) => ({
                  placePrediction: {
                    text: p.description,
                    toPlace: () => ({
                      fetchFields: async () => {},
                      formattedAddress: p.description,
                      location: { lat: () => RESTAURANT_COORDS.lat, lng: () => RESTAURANT_COORDS.lng },
                      id: p.place_id,
                    }),
                  },
                }));
                setSearchResults(adapted);
              }
            }
          );
        }
      } catch (err) {
        console.error("Places Autocomplete error:", err);
        setSearchResults([]);
      }
      setIsSearching(false);
    }, 400);
  };

  // When a suggestion is selected: fetch full place details (address, coords, place ID)
  const handleSelectSearchResult = async (suggestion) => {
    try {
      const place = suggestion.placePrediction.toPlace();
      // Fetch formatted address, geometry, and place ID in one call
      await place.fetchFields({ fields: ["formattedAddress", "location", "id"] });

      const lat = place.location.lat();
      const lng = place.location.lng();

      setCustCoords({ lat, lng });
      setCustLocation(place.formattedAddress || suggestion.placePrediction.text.toString());
      setCustPlaceId(place.id || "");

      // Derive a short area name from the formatted address
      const parts = (place.formattedAddress || "").split(",");
      setCustAreaName(parts.slice(0, 2).join(",").trim());
    } catch (err) {
      // Graceful fallback: use plain text from prediction
      console.error("Place detail fetch error:", err);
      const pred = suggestion.placePrediction;
      setCustLocation(pred.text.toString());
      setCustAreaName(pred.text.toString().split(",")[0].trim());
      setCustPlaceId("");
    }
    setSearchResults([]);
    setSearchQuery("");
    setLocationConfirmed(false);
    setDetailsErrors((prev) => ({ ...prev, location: undefined }));
  };

  // Initialize Google Map when payment modal opens on the details step
  useEffect(() => {
    if (paymentStep !== "details" || !showPayment || !gmapsLoaded) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
      return;
    }

    let mapTimer = null;

    mapTimer = setTimeout(async () => {
      if (!mapContainerRef.current || !window.google?.maps) return;

      const initialLat = custCoords?.lat || RESTAURANT_COORDS.lat;
      const initialLng = custCoords?.lng || RESTAURANT_COORDS.lng;

      const map = new window.google.maps.Map(mapContainerRef.current, {
        center: { lat: initialLat, lng: initialLng },
        zoom: custCoords ? 16 : 14,
        mapId: "sgs_cart_map",
        zoomControl: true,
        streetViewControl: false,
        fullscreenControl: false,
        mapTypeControl: false,
      });

      const markerPin = document.createElement("div");
      markerPin.innerHTML = "📍";
      markerPin.style.fontSize = "32px";
      markerPin.style.cursor = "grab";

      // importLibrary("marker") ensures AdvancedMarkerElement is available
      // even when the script uses loading=async.
      const { AdvancedMarkerElement } = await window.google.maps.importLibrary("marker");
      const marker = new AdvancedMarkerElement({
        position: { lat: initialLat, lng: initialLng },
        map,
        gmpDraggable: true,
        title: "Drag to set delivery location",
        content: markerPin,
      });

      markerRef.current = marker;
      mapInstanceRef.current = map;

      // gmp-dragend — reverse-geocode to get address
      marker.addListener("dragend", async (event) => {
        const lat = event.latLng.lat();
        const lng = event.latLng.lng();
        setCustCoords({ lat, lng });
        setLocationConfirmed(false);
        const geoResult = await reverseGeocode(lat, lng);
        setCustLocation(geoResult.displayName);
        setCustAreaName(geoResult.areaName || geoResult.displayName.split(",")[0]);
        setDetailsErrors((prev) => ({ ...prev, location: undefined }));
      });

      // Map click — move marker and reverse-geocode
      map.addListener("click", async (e) => {
        const lat = e.latLng.lat();
        const lng = e.latLng.lng();
        marker.position = e.latLng;
        setCustCoords({ lat, lng });
        setLocationConfirmed(false);
        const geoResult = await reverseGeocode(lat, lng);
        setCustLocation(geoResult.displayName);
        setCustAreaName(geoResult.areaName || geoResult.displayName.split(",")[0]);
        setDetailsErrors((prev) => ({ ...prev, location: undefined }));
      });
    }, 150);

    return () => {
      if (mapTimer) clearTimeout(mapTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentStep, showPayment, gmapsLoaded, reverseGeocode]);

  // Sync Google Map view & marker when custCoords change externally (e.g. GPS detect)
  useEffect(() => {
    if (
      mapInstanceRef.current &&
      markerRef.current &&
      custCoords?.lat &&
      custCoords?.lng &&
      window.google?.maps
    ) {
      try {
        const latLng = new window.google.maps.LatLng(custCoords.lat, custCoords.lng);
        if (typeof markerRef.current.setPosition === "function") {
          markerRef.current.setPosition(latLng);
        } else {
          markerRef.current.position = latLng;
        }
        mapInstanceRef.current.panTo(latLng);
        mapInstanceRef.current.setZoom(16);
      } catch (e) {
        // Marker not yet ready — coords will be applied on map init
      }
    }
  }, [custCoords]);

  // Detect location using browser Geolocation API
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setDetailsErrors((prev) => ({ ...prev, location: "Geolocation is not supported by your browser." }));
      return;
    }
    setDetectingLocation(true);
    setLocationConfirmed(false);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const coordsObj = { lat: latitude, lng: longitude };
        setCustCoords(coordsObj);

        const geoResult = await reverseGeocode(latitude, longitude);
        setCustLocation(geoResult.displayName);
        setCustAreaName(geoResult.areaName || geoResult.displayName.split(',')[0]);

        setDetectingLocation(false);
        setDetailsErrors((prev) => ({ ...prev, location: undefined }));
      },
      (err) => {
        setDetectingLocation(false);
        let errMsg = "Could not detect location. Please search address or pick on map.";
        if (err.code === 1) {
          errMsg = "Location permission denied. Please allow access or search address below.";
        } else if (err.code === 2) {
          errMsg = "GPS position unavailable. Please search address or pick on map.";
        } else if (err.code === 3) {
          errMsg = "Location request timed out. Please try again or search address.";
        }
        setDetailsErrors((prev) => ({ ...prev, location: errMsg }));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleConfirmLocation = () => {
    const effectiveLoc = (custLocation || searchQuery).trim();
    if (!effectiveLoc) {
      setDetailsErrors((prev) => ({ ...prev, location: "Please enter your delivery location (door No., floor, street) or pick on map first." }));
      return;
    }
    if (!custLocation) {
      setCustLocation(effectiveLoc);
      setCustAreaName(effectiveLoc.split(',')[0]);
    }
    if (!custCoords) {
      setCustCoords(RESTAURANT_COORDS);
    }
    setLocationConfirmed(true);
    setDetailsErrors((prev) => ({ ...prev, location: undefined }));
  };

  const handleClearLocation = () => {
    setCustCoords(null);
    setCustLocation("");
    setCustAreaName("");
    setCustPlaceId("");
    setLocationConfirmed(false);
  };

  // Validate customer details
  const validateDetails = () => {
    const errs = {};
    if (!custName.trim()) errs.name = "Full name is required";
    if (!custPhone.trim()) errs.phone = "Phone number is required";
    else if (!/^[6-9]\d{9}$/.test(custPhone.trim())) errs.phone = "Enter a valid 10-digit mobile number";
    if (!custEmail.trim()) errs.email = "Email address is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(custEmail.trim())) errs.email = "Enter a valid email address";

    if (!custDoorNo.trim()) {
      errs.doorNo = "Door No. and Floor details are required";
    }

    const effectiveLoc = (custLocation || searchQuery).trim();
    if (!effectiveLoc) {
      errs.location = "Delivery location is required. Please search or pick a location on map.";
    } else if (!locationConfirmed) {
      errs.location = "Please click 'Confirm Delivery Location' to confirm your address before proceeding to payment.";
    }
    setDetailsErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleProceedToPayment = () => {
    if (!validateDetails()) return;
    setPaymentStep("choose");
  };

  const handleInitiatePayment = () => {
    if (cart.length === 0) return;
    if (!user) {
      setShowCustomerAuthModal(true);
      return;
    }
    if (user) {
      if (user.name) setCustName(user.name);
      if (user.phone) setCustPhone(user.phone);
      if (user.email) setCustEmail(user.email);
    }
    const id = `ORD-${Date.now()}`;
    setOrderId(id);
    setCountdown(300);
    setPaymentStep("details");
    setShowPayment(true);
  };

  // ── Razorpay Standard Checkout ──────────────────────────────────────────────
  const handlePayWithRazorpay = async () => {
    setRazorpayError("");
    setRazorpayLoading(true);

    if (!token) {
      setRazorpayLoading(false);
      setShowCustomerAuthModal(true);
      return;
    }

    try {
      const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

      // Step 1: Create order on backend — send items for server-side price recalculation from DB
      const orderRes = await fetch(`${API_URL}/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: cart.map((i) => ({ name: i.name, qty: i.qty })),
          currency: "INR",
          receipt: orderId,
        }),
      });

      if (!orderRes.ok) {
        const err = await orderRes.json().catch(() => ({}));
        throw new Error(err.error || "Failed to create payment order. Is the server running?");
      }

      const { order_id, amount, currency } = await orderRes.json();

      // Step 2: Open Razorpay modal
      if (!window.Razorpay) {
        throw new Error("Razorpay script not loaded. Please refresh and try again.");
      }

      const rzpOptions = {
        key: process.env.REACT_APP_RAZORPAY_KEY_ID,
        amount,
        currency,
        name: "SGS Restaurant",
        description: `Order ${orderId}`,
        order_id,
        prefill: {
          name: custName,
          email: custEmail,
          contact: custPhone,
        },
        theme: { color: "#e8a33d" },
        modal: {
          ondismiss: () => {
            setRazorpayLoading(false);
            setRazorpayError("Payment was cancelled. Please try again.");
          },
        },
        handler: async (response) => {
          // Step 3: Verify signature on backend — requires Bearer token
          try {
            const verifyRes = await fetch(`${API_URL}/verify-payment`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();

            if (verifyRes.ok && verifyData.success) {
              // Payment verified — confirm order
              setRazorpayLoading(false);
              handleConfirmPayment("razorpay", response.razorpay_payment_id);
            } else {
              setRazorpayLoading(false);
              setRazorpayError("Payment verification failed. Please contact support with your payment ID: " + response.razorpay_payment_id);
            }
          } catch (verifyErr) {
            setRazorpayLoading(false);
            setRazorpayError("Could not verify payment. Please contact support.");
          }
        },
      };

      // Listen for payment failure
      const rzp = new window.Razorpay(rzpOptions);
      rzp.on("payment.failed", (response) => {
        setRazorpayLoading(false);
        setRazorpayError(
          `Payment failed: ${response.error.description || "Unknown error"}. Code: ${response.error.code}`
        );
      });

      setRazorpayLoading(false);
      rzp.open();
    } catch (err) {
      setRazorpayLoading(false);
      setRazorpayError(err.message || "Something went wrong. Please try again.");
    }
  };

  const handleConfirmPayment = async (method = "upi", paymentReferenceNumber = null) => {
    setPaymentMethod(method);
    setPaymentStep("confirming");
    // Brief delay for non-Razorpay methods to show confirming state
    await new Promise((r) => setTimeout(r, method === "cod" ? 1200 : method === "razorpay" ? 500 : 1800));

    // Place ONE combined order with all cart items bundled together
    // NOTE: We do NOT send prices — the backend recalculates from the DB menu
    // to prevent price tampering attacks.
    addOrder({
      items: cart.map((i) => ({
        name: i.name,
        qty: i.qty,
        img: i.img,  // img is display-only, not used for pricing
      })),
      item: cart.length > 1 ? `${cart.length} items` : cart[0].name,
      img: cart[0].img,
      customer: custName.trim() || "Guest User",
      phone: custPhone.trim(),
      email: custEmail.trim(),
      location: custDoorNo.trim() ? `${custDoorNo.trim()}, ${custLocation.trim()}` : (custLocation.trim() || "Not provided"),
      deliveryInstructions: deliveryInstructions.trim(),
      coords: custCoords || null,
      placeId: custPlaceId || null,
      paymentMethod: method,
      ...(paymentReferenceNumber ? { paymentReferenceNumber } : {}),
      ...(method === "razorpay" ? { paymentReceived: true } : {}),
    });

    setPaymentStep("success");

    // Save customer phone for My Orders page auto-lookup
    if (custPhone.trim()) {
      localStorage.setItem("sgs_customer_phone", custPhone.trim());
    }

    // Auto-close after 3 seconds
    setTimeout(() => {
      clearCart();
      setShowPayment(false);
      setPaymentStep("details");
      setOrderId("");
      setPaymentMethod("");
      setRazorpayError("");
      setCustName("");
      setCustPhone("");
      setCustEmail("");
      setCustDoorNo("");
      setCustLocation("");
      setCustCoords(null);
      setCustAreaName("");
      setCustPlaceId("");
      setLocationConfirmed(false);
      setDeliveryInstructions("");
    }, 3000);
  };

  return (
    <div className="cart-page-wrapper fade-in">
      <div className="cart-page">
        <h1 className="cart-title">
          <FaShoppingBasket /> Your Cart
        </h1>
        {cart.length === 0 ? (
          <div className="empty-cart-state">
            <FaShoppingBag />
            <p>Your cart is empty. Add items from the menu.</p>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {cart.map((item) => (
                <div key={item.name} className="cart-item">
                  <div className="cart-item-left">
                    <img src={item.img} alt={item.name} className="cart-item-img" />
                    <div className="cart-info">
                      <h3>{item.name}</h3>
                      <p className="cart-item-price">₹{item.price}</p>
                    </div>
                  </div>
                  <div className="cart-item-right">
                    <div className="qty-controls">
                      <button onClick={() => updateQty(item.name, item.qty - 1)}>
                        <FaMinus />
                      </button>
                      <span>{item.qty}</span>
                      <button onClick={() => updateQty(item.name, item.qty + 1)}>
                        <FaPlus />
                      </button>
                    </div>
                    <button className="remove-btn" onClick={() => removeFromCart(item.name)} title="Remove item">
                      <FaTrash />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-summary-section">
              <div className="summary-row">
                <span>Subtotal</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
              <div className="summary-row">
                <span>Delivery Fee</span>
                <span>₹0.00</span>
              </div>
              <div className="summary-divider"></div>
              <div className="summary-row total-row">
                <span>Total Amount</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
              <div className="cart-actions">
                <button className="checkout-btn" onClick={handleInitiatePayment}>
                  <FaCheckCircle /> Pay ₹{total.toFixed(2)}
                </button>
                <button className="clear-btn" onClick={clearCart} title="Clear whole cart">
                  Clear All
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ═══════ UPI PAYMENT MODAL ═══════ */}
      {showPayment && (
        <div className="upi-overlay" onClick={handleCancelPayment}>
          <div className="upi-modal" onClick={(e) => e.stopPropagation()}>
            {/* CLOSE BTN */}
            {paymentStep !== "success" && paymentStep !== "confirming" && (
              <button className="upi-close-btn" onClick={handleCancelPayment}>
                <FaTimes />
              </button>
            )}

            {/* ────── STEP: CUSTOMER DETAILS ────── */}
            {paymentStep === "details" && (
              <div className="dd-page">
                {/* Page Header */}
                <div className="dd-page-header">
                  <div className="dd-header-title">
                    <FaMapMarkerAlt className="dd-header-icon" />
                    <div>
                      <h2>Delivery Details</h2>
                      <p>Enter your address and contact details</p>
                    </div>
                  </div>
                </div>

                {/* ── SECTION 1: DELIVERY ADDRESS ── */}
                <div className="dd-section">
                  <div className="dd-section-header">
                    <span className="dd-section-icon"><FaMapMarkerAlt /></span>
                    <span className="dd-section-title">Delivery Address</span>
                    <button
                      type="button"
                      className="dd-use-location-btn"
                      onClick={handleDetectLocation}
                      disabled={detectingLocation}
                    >
                      <FaCrosshairs className={detectingLocation ? 'spin-icon' : ''} />
                      {detectingLocation ? 'Detecting...' : 'Use My Location'}
                    </button>
                  </div>

                  {/* Search Bar — Google Places Autocomplete (New) */}
                  <div className="dd-search-bar-wrap">
                    <FaMapMarkerAlt className="dd-search-icon" />
                    <input
                      type="text"
                      className="dd-search-input"
                      placeholder="Search for area, street, landmark..."
                      value={searchQuery}
                      onChange={(e) => handleSearchInput(e.target.value)}
                      autoComplete="off"
                    />
                    {isSearching && <FaSpinner className="dd-search-spinner spin-icon" />}
                  </div>

                  {/* Search Results Dropdown — Google Places predictions */}
                  {searchResults.length > 0 && (
                    <div className="dd-search-results">
                      {searchResults.map((suggestion, idx) => {
                        const pred = suggestion.placePrediction;
                        const mainText = pred.mainText?.text || pred.text.toString().split(",")[0];
                        const secondaryText = pred.secondaryText?.text || pred.text.toString().split(",").slice(1).join(",").trim();
                        return (
                          <div
                            key={idx}
                            className="dd-search-result-item"
                            onClick={() => handleSelectSearchResult(suggestion)}
                          >
                            <FaMapMarkerAlt className="dd-result-pin" />
                            <span>
                              <strong className="dd-result-main">{mainText}</strong>
                              {secondaryText && <span className="dd-result-secondary">{secondaryText}</span>}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Interactive Map — Google Maps */}
                  <div className="dd-map-wrap">
                    <div ref={mapContainerRef} className="dd-map-container" id="checkout-location-map"></div>
                    {showPinDragHint && (
                      <div className="dd-map-hint-toast">
                        <FaMapMarkerAlt className="dd-hint-pin" />
                        <div>
                          <strong>Search, drag the pin or tap the map to set your exact delivery location</strong>
                          <p>This helps us deliver your order more accurately.</p>
                        </div>
                        <button className="dd-hint-close" onClick={() => setShowPinDragHint(false)}>✕</button>
                      </div>
                    )}
                  </div>

                  {/* Selected Address Card */}
                  {custLocation ? (
                    <div className="dd-selected-address">
                      <div className="dd-selected-label">Selected Address</div>
                      <div className="dd-selected-card">
                        <div className="dd-selected-card-left">
                          <FaMapMarkerAlt className="dd-selected-pin" />
                          <div className="dd-selected-text">
                            <strong>{custAreaName || custLocation.split(',')[0]}</strong>
                            <span>{custLocation}</span>
                          </div>
                        </div>
                        <button type="button" className="dd-change-btn" onClick={handleClearLocation}>Change</button>
                      </div>
                      {!locationConfirmed ? (
                        <button type="button" className="dd-confirm-loc-btn" onClick={handleConfirmLocation}>
                          <FaCheckCircle /> Confirm Delivery Location
                        </button>
                      ) : (
                        <div className="dd-loc-confirmed">
                          <FaCheckCircle /> Delivery Location Confirmed ✓
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="dd-no-address-hint">
                      <FaMapMarkerAlt /> Search address, use current location, or tap on the map
                    </div>
                  )}

                  {detailsErrors.location && <span className="cust-error dd-error">{detailsErrors.location}</span>}
                </div>

                {/* ── SECTION 2: CONTACT DETAILS ── */}
                <div className="dd-section">
                  <div className="dd-section-header">
                    <span className="dd-section-icon"><FaPhone /></span>
                    <span className="dd-section-title">Contact Details</span>
                  </div>

                  <div className="dd-contact-fields">
                    <div className={`dd-field-group ${detailsErrors.name ? 'dd-field-error' : ''}`}>
                      <label className="dd-field-label">Full Name</label>
                      <div className="dd-field-input-wrap">
                        <FaUser className="dd-field-icon" />
                        <input
                          type="text"
                          className="dd-field-input"
                          placeholder="Pavan V Vagale"
                          value={custName}
                          onChange={(e) => { setCustName(e.target.value); setDetailsErrors(p => ({ ...p, name: undefined })); }}
                        />
                      </div>
                      {detailsErrors.name && <span className="cust-error dd-error">{detailsErrors.name}</span>}
                    </div>

                    <div className={`dd-field-group ${detailsErrors.phone ? 'dd-field-error' : ''}`}>
                      <label className="dd-field-label">Phone Number</label>
                      <div className="dd-field-input-wrap">
                        <FaPhone className="dd-field-icon" />
                        <input
                          type="tel"
                          className="dd-field-input"
                          placeholder="+91 98765 43210"
                          value={custPhone}
                          maxLength={10}
                          onChange={(e) => { setCustPhone(e.target.value.replace(/\D/g, '')); setDetailsErrors(p => ({ ...p, phone: undefined })); }}
                        />
                      </div>
                      {detailsErrors.phone && <span className="cust-error dd-error">{detailsErrors.phone}</span>}
                    </div>

                    <div className={`dd-field-group ${detailsErrors.email ? 'dd-field-error' : ''}`}>
                      <label className="dd-field-label">Email Address</label>
                      <div className="dd-field-input-wrap">
                        <FaEnvelope className="dd-field-icon" />
                        <input
                          type="email"
                          className="dd-field-input"
                          placeholder="your@email.com"
                          value={custEmail}
                          onChange={(e) => { setCustEmail(e.target.value); setDetailsErrors(p => ({ ...p, email: undefined })); }}
                        />
                      </div>
                      {detailsErrors.email && <span className="cust-error dd-error">{detailsErrors.email}</span>}
                    </div>

                    <div className={`dd-field-group ${detailsErrors.doorNo ? 'dd-field-error' : ''}`}>
                      <label className="dd-field-label">Door No., Floor & Building</label>
                      <div className="dd-field-input-wrap">
                        <FaHome className="dd-field-icon" />
                        <input
                          type="text"
                          className="dd-field-input"
                          placeholder="e.g. 12, 3rd Floor, HSR Layout"
                          value={custDoorNo}
                          onChange={(e) => { setCustDoorNo(e.target.value); setDetailsErrors(p => ({ ...p, doorNo: undefined })); }}
                        />
                      </div>
                      {detailsErrors.doorNo && <span className="cust-error dd-error">{detailsErrors.doorNo}</span>}
                    </div>

                    <div className="dd-field-group">
                      <label className="dd-field-label">Delivery Instructions <span className="dd-optional">(Optional)</span></label>
                      <div className="dd-textarea-wrap">
                        <textarea
                          className="dd-field-textarea"
                          placeholder="E.g. Please call before arriving, Leave at the gate, etc."
                          value={deliveryInstructions}
                          maxLength={100}
                          rows={3}
                          onChange={(e) => setDeliveryInstructions(e.target.value)}
                        />
                        <span className="dd-char-counter">{deliveryInstructions.length}/100</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Continue Button */}
                <div className="dd-footer">
                  <button className="dd-continue-btn" onClick={handleProceedToPayment}>
                    Continue to Payment <span className="dd-btn-arrow">→</span>
                  </button>
                  <div className="dd-secure-note">
                    <FaShieldAlt /> Your details are safe and secure with us
                  </div>
                </div>
              </div>
            )}

            {/* ────── STEP: CHOOSE ────── */}
            {paymentStep === "choose" && (
              <div className="upi-choose-step">
                <button className="upi-back-btn" onClick={() => setPaymentStep("details")}>
                  <FaArrowLeft /> Back
                </button>

                <div className="upi-modal-header">
                  <div className="upi-amount-badge">₹{total.toFixed(2)}</div>
                  <h2>Choose Payment Method</h2>
                  <p className="upi-order-id">{orderId}</p>
                </div>

                <div className="cust-summary-strip">
                  <span><FaUser /> {custName}</span>
                  <span><FaPhone /> {custPhone}</span>
                  <span><FaMapMarkerAlt /> {custLocation.length > 35 ? custLocation.slice(0, 35) + '…' : custLocation}</span>
                </div>

                <div className="upi-options">
                  {/* ── Razorpay (Card / UPI / Netbanking / Wallet) ── */}
                  <button
                    className="upi-option-btn razorpay-btn"
                    onClick={handlePayWithRazorpay}
                    disabled={razorpayLoading}
                  >
                    {razorpayLoading ? <FaSpinner className="spin-icon" /> : <FaCreditCard />}
                    <div>
                      <span className="upi-opt-title">
                        {razorpayLoading ? "Opening payment…" : "Pay Online with Razorpay"}
                      </span>
                      <span className="upi-opt-desc">Card · UPI · Netbanking · Wallets</span>
                    </div>
                  </button>

                  {razorpayError && (
                    <div className="razorpay-error-msg">
                      ⚠️ {razorpayError}
                    </div>
                  )}

                  <div className="upi-divider-row">
                    <span className="upi-divider-line"></span>
                    <span className="upi-divider-text">OR</span>
                    <span className="upi-divider-line"></span>
                  </div>

                  <button className="upi-option-btn upi-cod-btn" onClick={() => setPaymentStep("cod")}>
                    <FaMoneyBillWave />
                    <div>
                      <span className="upi-opt-title">Cash on Delivery</span>
                      <span className="upi-opt-desc">Pay when your order arrives</span>
                    </div>
                  </button>
                </div>

                <div className="upi-secure-badge">
                  <FaShieldAlt /> 100% Safe & Secure Payment
                </div>
              </div>
            )}

            {/* ────── STEP: COD ────── */}
            {paymentStep === "cod" && (
              <div className="upi-cod-step">
                <button className="upi-back-btn" onClick={() => setPaymentStep("choose")}>
                  <FaArrowLeft /> Back
                </button>

                <div className="upi-modal-header">
                  <div className="upi-amount-badge cod-badge">₹{total.toFixed(2)}</div>
                  <h2>Cash on Delivery</h2>
                  <p className="upi-order-id">{orderId}</p>
                </div>

                <div className="cod-info-card">
                  <div className="cod-info-row">
                    <FaTruck className="cod-info-icon" />
                    <div>
                      <span className="cod-info-title">Free Delivery</span>
                      <span className="cod-info-desc">Estimated 30–45 minutes</span>
                    </div>
                  </div>
                  <div className="cod-info-row">
                    <FaMapMarkerAlt className="cod-info-icon" />
                    <div>
                      <span className="cod-info-title">Delivery Address</span>
                      <span className="cod-info-desc">{custLocation || 'Not provided'}</span>
                    </div>
                  </div>
                  <div className="cod-info-row">
                    <FaMoneyBillWave className="cod-info-icon" />
                    <div>
                      <span className="cod-info-title">Pay ₹{total.toFixed(2)}</span>
                      <span className="cod-info-desc">Cash or UPI at doorstep</span>
                    </div>
                  </div>
                </div>

                <div className="cod-note">
                  <p>💡 Please keep exact change ready for a smooth delivery experience.</p>
                </div>

                <button className="upi-confirm-btn cod-confirm-btn" onClick={() => handleConfirmPayment("cod")}>
                  <FaCheckCircle /> Confirm Order
                </button>

                <div className="upi-secure-badge">
                  <FaShieldAlt /> Pay safely at your doorstep
                </div>
              </div>
            )}

            {/* ────── STEP: CONFIRMING ────── */}
            {paymentStep === "confirming" && (
              <div className="upi-confirming-step">
                <div className="upi-spinner-ring"></div>
                <h2>{paymentMethod === "cod" ? "Placing Your Order..." : "Verifying Payment..."}</h2>
                <p>{paymentMethod === "cod" ? "Please wait while we confirm your order" : "Please wait while we confirm your payment"}</p>
                <p className="upi-order-id">{orderId}</p>
              </div>
            )}

            {/* ────── STEP: SUCCESS ────── */}
            {paymentStep === "success" && (
              <div className="upi-success-step">
                <div className={`upi-success-icon ${paymentMethod === "cod" ? "cod-success-icon" : ""}`}>
                  <FaCheckCircle />
                </div>
                <h2>{paymentMethod === "cod" ? "Order Confirmed!" : "Payment Successful!"}</h2>
                <p className="upi-success-amount">₹{total.toFixed(2)}</p>
                <p>{paymentMethod === "cod" ? "Your order will be delivered soon. Pay at your doorstep." : "Your order has been placed successfully."}</p>
                <p className="upi-order-id">{orderId}</p>

                {/* View My Orders hint */}
                <div className="cart-success-orders-hint">
                  <FaClipboardList className="cart-hint-icon" />
                  <div className="cart-hint-text">
                    <strong>View your order details</strong>
                    <span>Track your order status in real-time from the Orders section.</span>
                  </div>
                  <button
                    className="cart-goto-orders-btn"
                    onClick={() => {
                      clearCart();
                      setShowPayment(false);
                      setPaymentStep("details");
                      navigate("/my-orders");
                    }}
                  >
                    My Orders →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
