import React, { useState, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useGoogleLogin } from "@react-oauth/google";
import { AuthContext } from "../context/AuthContext";
import {
  FaTimes,
  FaUser,
  FaEnvelope,
  FaPhone,
  FaLock,
  FaEye,
  FaEyeSlash,
  FaSignInAlt,
  FaUserPlus,
  FaCheckCircle,
  FaGoogle,
} from "react-icons/fa";
import "../App.css";

// Detect Gmail / Google-managed email
function isGoogleEmail(email) {
  const lower = (email || "").toLowerCase().trim();
  return lower.endsWith("@gmail.com") || lower.endsWith("@googlemail.com");
}

export default function CustomerAuthModal() {
  const navigate = useNavigate();
  const {
    showCustomerAuthModal,
    setShowCustomerAuthModal,
    login,
    signup,
    googleTokenLogin,
    loading: authLoading,
  } = useContext(AuthContext);

  const [activeTab, setActiveTab] = useState("signin"); // "signin" | "signup"

  // Sign In fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginGoogleHint, setLoginGoogleHint] = useState(false);

  // Sign Up fields
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPhone, setSignupPhone] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupGoogleHint, setSignupGoogleHint] = useState(false);

  // Google loading
  const [googleLoading, setGoogleLoading] = useState(false);

  // Success state
  const [showSuccess, setShowSuccess] = useState(false);

  // Reset all fields when modal opens/closes
  useEffect(() => {
    if (!showCustomerAuthModal) {
      resetAll();
    }
  }, [showCustomerAuthModal]);

  const resetAll = () => {
    setLoginEmail(""); setLoginPassword(""); setShowLoginPassword(false);
    setLoginError(""); setLoginLoading(false); setLoginGoogleHint(false);
    setSignupName(""); setSignupEmail(""); setSignupPhone("");
    setSignupPassword(""); setSignupConfirm(""); setShowSignupPassword(false);
    setShowSignupConfirm(false); setSignupError(""); setSignupLoading(false);
    setSignupGoogleHint(false); setShowSuccess(false); setActiveTab("signin");
    setGoogleLoading(false);
  };

  const handleClose = () => setShowCustomerAuthModal(false);

  // ─── Sign In Submit ───
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError("");
    if (!loginEmail || !loginPassword) {
      setLoginError("Please fill in all fields.");
      return;
    }
    setLoginLoading(true);
    const result = await login(loginEmail, loginPassword);
    setLoginLoading(false);

    if (result.success && !result.needsSetup) {
      handleClose();
      const role = result.user?.role;
      if (role === "admin") navigate("/admin");
      else if (role === "delivery") navigate("/delivery");
    } else if (result.needsSetup) {
      handleClose();
    } else if (!result.success) {
      if (result.message && result.message.toLowerCase().includes("google sign-in")) {
        setLoginGoogleHint(true);
        setLoginError("");
      } else {
        setLoginError(result.message || "Login failed.");
      }
    }
  };

  // ─── Sign Up Validation ───
  const validateSignup = () => {
    if (!signupName.trim()) return "Full name is required.";
    if (!signupEmail.trim()) return "Email is required.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(signupEmail)) return "Please enter a valid email.";
    if (!signupPassword) return "Password is required.";
    if (signupPassword.length < 6) return "Password must be at least 6 characters.";
    if (signupPassword !== signupConfirm) return "Passwords do not match.";
    return null;
  };

  // ─── Sign Up Submit ───
  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setSignupError("");
    const validation = validateSignup();
    if (validation) { setSignupError(validation); return; }

    setSignupLoading(true);
    const result = await signup(signupName, signupEmail, signupPhone, signupPassword, signupConfirm);
    setSignupLoading(false);

    if (result.success) {
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        setActiveTab("signin");
        setLoginEmail(""); setLoginPassword("");
        setSignupName(""); setSignupEmail(""); setSignupPhone("");
        setSignupPassword(""); setSignupConfirm("");
      }, 2500);
    } else {
      if (result.message && result.message.toLowerCase().includes("google sign-in")) {
        setSignupGoogleHint(true);
        setSignupError("");
      } else {
        setSignupError(result.message || "Signup failed.");
      }
    }
  };

  // ─── Google Sign-In / Sign-Up ───
  const handleGoogleAuth = useGoogleLogin({
    flow: "implicit",
    onSuccess: async (tokenResponse) => {
      setGoogleLoading(true);
      setLoginError("");
      setSignupError("");
      try {
        const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        });
        const userInfo = await infoRes.json();
        const result = await googleTokenLogin(tokenResponse.access_token, userInfo);
        if (result.success) {
          handleClose();
          navigate("/");
        } else {
          setLoginError(result.message || "Google Sign-In failed.");
        }
      } catch {
        setLoginError("Google Sign-In failed. Please try again.");
      }
      setGoogleLoading(false);
    },
    onError: () => {
      setLoginError("Google Sign-In was cancelled or failed.");
    },
  });

  if (!showCustomerAuthModal) return null;

  return (
    <div className="cust-auth-overlay" onClick={handleClose}>
      <div className="cust-auth-modal" onClick={(e) => e.stopPropagation()}>

        {/* Close Button */}
        <button className="cust-auth-close" onClick={handleClose}>
          <FaTimes />
        </button>

        {/* Success Overlay */}
        {showSuccess && (
          <div className="cust-auth-success-overlay">
            <div className="cust-auth-success-icon">
              <FaCheckCircle />
            </div>
            <h2>Account Created Successfully!</h2>
            <p>Redirecting to Sign In...</p>
          </div>
        )}

        {/* Header */}
        <div className="cust-auth-header">
          <img src="/logo.png" alt="SGS Restaurant" className="cust-auth-logo" />
          <h2>SGS Gundu Palav</h2>
          <p>Sign in to continue ordering</p>
        </div>

        {/* Tab Switcher */}
        <div className="cust-auth-tabs">
          <button
            className={`cust-auth-tab ${activeTab === "signin" ? "cust-auth-tab-active" : ""}`}
            onClick={() => { setActiveTab("signin"); setLoginError(""); setSignupError(""); }}
          >
            <FaSignInAlt /> Sign In
          </button>
          <button
            className={`cust-auth-tab ${activeTab === "signup" ? "cust-auth-tab-active" : ""}`}
            onClick={() => { setActiveTab("signup"); setLoginError(""); setSignupError(""); }}
          >
            <FaUserPlus /> Sign Up
          </button>
        </div>

        {/* ══ SIGN IN FORM ══ */}
        {activeTab === "signin" && (
          <form onSubmit={handleLoginSubmit} className="cust-auth-form">
            <div className="cust-auth-input-group">
              <FaEnvelope className="cust-auth-input-icon" />
              <input
                type="email"
                placeholder="Email Address"
                value={loginEmail}
                onChange={(e) => {
                  setLoginEmail(e.target.value);
                  setLoginGoogleHint(isGoogleEmail(e.target.value));
                }}
                autoComplete="email"
                autoFocus
              />
            </div>

            {/* Gmail hint for Sign In */}
            {loginGoogleHint && (
              <div className="cust-auth-google-hint">
                <FaGoogle className="cust-auth-google-hint-icon" />
                <span>
                  Looks like a Google email!{" "}
                  <button
                    type="button"
                    className="cust-auth-google-hint-link"
                    onClick={() => handleGoogleAuth()}
                  >
                    Sign in with Google
                  </button>{" "}
                  for a faster experience.
                </span>
              </div>
            )}

            <div className="cust-auth-input-group">
              <FaLock className="cust-auth-input-icon" />
              <input
                type={showLoginPassword ? "text" : "password"}
                placeholder="Password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="cust-auth-pw-toggle"
                onClick={() => setShowLoginPassword(!showLoginPassword)}
                tabIndex={-1}
              >
                {showLoginPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>

            {loginError && <div className="cust-auth-error">{loginError}</div>}

            {/* OR divider */}
            <div className="cust-auth-divider"><span>OR</span></div>

            {/* Google Sign-In button */}
            <button
              type="button"
              className="cust-auth-google-btn"
              onClick={() => handleGoogleAuth()}
              disabled={googleLoading}
            >
              <svg className="cust-auth-google-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              {googleLoading ? "Signing in..." : "Sign in with Google"}
            </button>

            {/* Red Sign In submit button — at the end after Google button */}
            <button
              type="submit"
              className="cust-auth-submit"
              disabled={loginLoading || authLoading}
            >
              {loginLoading || authLoading ? (
                <span className="cust-auth-spinner" />
              ) : (
                <><FaSignInAlt /> Sign In</>
              )}
            </button>

            <p className="cust-auth-switch">
              Don't have an account?{" "}
              <button type="button" onClick={() => { setActiveTab("signup"); setLoginError(""); }}>
                Create Account
              </button>
            </p>
          </form>
        )}

        {/* ══ SIGN UP FORM ══ */}
        {activeTab === "signup" && !showSuccess && (
          <form onSubmit={handleSignupSubmit} className="cust-auth-form">
            <div className="cust-auth-input-group">
              <FaUser className="cust-auth-input-icon" />
              <input
                type="text"
                placeholder="Full Name"
                value={signupName}
                onChange={(e) => setSignupName(e.target.value)}
                autoComplete="name"
                autoFocus
              />
            </div>

            <div className="cust-auth-input-group">
              <FaEnvelope className="cust-auth-input-icon" />
              <input
                type="email"
                placeholder="Email Address"
                value={signupEmail}
                onChange={(e) => {
                  setSignupEmail(e.target.value);
                  setSignupGoogleHint(isGoogleEmail(e.target.value));
                }}
                autoComplete="email"
              />
            </div>

            {/* Gmail hint for Sign Up */}
            {signupGoogleHint && (
              <div className="cust-auth-google-hint">
                <FaGoogle className="cust-auth-google-hint-icon" />
                <span>
                  Looks like a Google email!{" "}
                  <button
                    type="button"
                    className="cust-auth-google-hint-link"
                    onClick={() => handleGoogleAuth()}
                  >
                    Sign up with Google
                  </button>{" "}
                  for a faster, easier experience.
                </span>
              </div>
            )}

            <div className="cust-auth-input-group">
              <FaPhone className="cust-auth-input-icon" />
              <input
                type="tel"
                placeholder="Phone Number (optional)"
                value={signupPhone}
                maxLength={10}
                onChange={(e) => setSignupPhone(e.target.value.replace(/\D/g, ""))}
                autoComplete="tel"
              />
            </div>

            <div className="cust-auth-input-group">
              <FaLock className="cust-auth-input-icon" />
              <input
                type={showSignupPassword ? "text" : "password"}
                placeholder="Password (min 6 characters)"
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                autoComplete="new-password"
              />
              <button
                type="button"
                className="cust-auth-pw-toggle"
                onClick={() => setShowSignupPassword(!showSignupPassword)}
                tabIndex={-1}
              >
                {showSignupPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>

            <div className="cust-auth-input-group">
              <FaLock className="cust-auth-input-icon" />
              <input
                type={showSignupConfirm ? "text" : "password"}
                placeholder="Confirm Password"
                value={signupConfirm}
                onChange={(e) => setSignupConfirm(e.target.value)}
                autoComplete="new-password"
              />
              <button
                type="button"
                className="cust-auth-pw-toggle"
                onClick={() => setShowSignupConfirm(!showSignupConfirm)}
                tabIndex={-1}
              >
                {showSignupConfirm ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>

            {signupError && <div className="cust-auth-error">{signupError}</div>}

            {/* OR divider */}
            <div className="cust-auth-divider"><span>OR</span></div>

            {/* Google Sign-Up button */}
            <button
              type="button"
              className="cust-auth-google-btn"
              onClick={() => handleGoogleAuth()}
              disabled={googleLoading}
            >
              <svg className="cust-auth-google-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              {googleLoading ? "Signing up..." : "Sign up with Google"}
            </button>

            {/* Red Create Account submit button — at the end after Google button */}
            <button
              type="submit"
              className="cust-auth-submit cust-auth-submit-signup"
              disabled={signupLoading || authLoading}
            >
              {signupLoading || authLoading ? (
                <span className="cust-auth-spinner" />
              ) : (
                <><FaUserPlus /> Create Account</>
              )}
            </button>

            <p className="cust-auth-switch">
              Already have an account?{" "}
              <button type="button" onClick={() => { setActiveTab("signin"); setSignupError(""); }}>
                Sign In
              </button>
            </p>
          </form>
        )}

      </div>
    </div>
  );
}
