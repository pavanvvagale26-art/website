import React, { useState, useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useGoogleLogin } from "@react-oauth/google";
import { AuthContext } from "../context/AuthContext";
import {
  FaUser,
  FaEnvelope,
  FaPhone,
  FaLock,
  FaEye,
  FaEyeSlash,
  FaUserPlus,
  FaGoogle,
} from "react-icons/fa";
import "../App.css";

// Detect if an email belongs to a Google-managed domain
function isGoogleEmail(email) {
  const lower = (email || "").toLowerCase().trim();
  return lower.endsWith("@gmail.com") || lower.endsWith("@googlemail.com");
}

export default function Signup() {
  const { signup, googleTokenLogin } = useContext(AuthContext);
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleHint, setGoogleHint] = useState(false);

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setEmail(val);
    setGoogleHint(isGoogleEmail(val));
  };

  // ─── Client-side validation ───
  const validate = () => {
    if (!name.trim()) return "Full name is required.";
    if (!email.trim()) return "Email is required.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return "Please enter a valid email address.";
    if (!password) return "Password is required.";
    if (password.length < 6) return "Password must be at least 6 characters.";
    if (password !== confirmPassword) return "Passwords do not match.";
    return null;
  };

  // ─── Email/Password Signup ───
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }
    setLoading(true);
    const result = await signup(name, email, phone, password, confirmPassword);
    setLoading(false);
    if (result.success) {
      navigate("/");
    } else {
      // If account uses Google Sign-In, show hint
      if (
        result.message &&
        result.message.toLowerCase().includes("google sign-in")
      ) {
        setGoogleHint(true);
        setError("");
      } else {
        setError(result.message || "Signup failed.");
      }
    }
  };

  // ─── Google Sign-Up (custom button — always renders) ───
  const handleGoogleSignup = useGoogleLogin({
    flow: "implicit",
    onSuccess: async (tokenResponse) => {
      setGoogleLoading(true);
      setError("");
      try {
        const infoRes = await fetch(
          "https://www.googleapis.com/oauth2/v3/userinfo",
          { headers: { Authorization: `Bearer ${tokenResponse.access_token}` } }
        );
        const userInfo = await infoRes.json();
        const result = await googleTokenLogin(tokenResponse.access_token, userInfo);
        if (result.success) {
          navigate("/");
        } else {
          setError(result.message || "Google signup failed.");
        }
      } catch {
        setError("Google Sign-In failed. Please try again.");
      }
      setGoogleLoading(false);
    },
    onError: () => {
      setError("Google Sign-In was cancelled or failed.");
    },
  });

  return (
    <div className="auth-page">
      <div className="auth-container">
        {/* Left side — branding */}
        <div className="auth-brand-section">
          <div className="auth-brand-content">
            <img
              src="/logo.png"
              alt="SGS Restaurant"
              className="auth-brand-logo"
            />
            <h1 className="auth-brand-title">SGS Gundu Palav</h1>
            <p className="auth-brand-subtitle">Since 1989</p>
            <p className="auth-brand-desc">
              Join us and experience the finest South Indian cuisine delivered to
              your doorstep.
            </p>
          </div>
          <div className="auth-brand-overlay" />
        </div>

        {/* Right side — form */}
        <div className="auth-form-section">
          <div className="auth-form-wrapper">
            <div className="auth-form-header">
              <h2>Create Account</h2>
              <p>Sign up to start ordering</p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {/* Full Name */}
              <div className="auth-input-group">
                <FaUser className="auth-input-icon" />
                <input
                  id="signup-name"
                  type="text"
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  autoFocus
                />
              </div>

              {/* Email */}
              <div className="auth-input-group">
                <FaEnvelope className="auth-input-icon" />
                <input
                  id="signup-email"
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={handleEmailChange}
                  autoComplete="email"
                />
              </div>

              {/* Gmail hint */}
              {googleHint && (
                <div className="auth-google-hint">
                  <FaGoogle className="auth-google-hint-icon" />
                  <span>
                    Looks like a Google email!{" "}
                    <button
                      type="button"
                      className="auth-google-hint-link"
                      onClick={() => handleGoogleSignup()}
                    >
                      Sign up with Google
                    </button>{" "}
                    for a faster, easier experience.
                  </span>
                </div>
              )}

              {/* Phone */}
              <div className="auth-input-group">
                <FaPhone className="auth-input-icon" />
                <input
                  id="signup-phone"
                  type="tel"
                  placeholder="Phone Number (optional)"
                  value={phone}
                  maxLength={10}
                  onChange={(e) =>
                    setPhone(e.target.value.replace(/\D/g, ""))
                  }
                  autoComplete="tel"
                />
              </div>

              {/* Password */}
              <div className="auth-input-group">
                <FaLock className="auth-input-icon" />
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Password (min 6 characters)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>

              {/* Confirm Password */}
              <div className="auth-input-group">
                <FaLock className="auth-input-icon" />
                <input
                  id="signup-confirm-password"
                  type={showConfirm ? "text" : "password"}
                  placeholder="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowConfirm(!showConfirm)}
                  tabIndex={-1}
                >
                  {showConfirm ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>

              {error && <div className="auth-error">{error}</div>}

              {/* Divider */}
              <div className="auth-divider">
                <span>OR</span>
              </div>

              {/* Google Sign-Up button */}
              <div id="signup-google-btn">
                <button
                  type="button"
                  className="auth-google-custom-btn"
                  onClick={() => handleGoogleSignup()}
                  disabled={googleLoading}
                >
                  <svg
                    className="auth-google-svg"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  {googleLoading ? "Signing up..." : "Sign up with Google"}
                </button>
              </div>

              {/* Red Create Account Submit button — at the end after Google button */}
              <button
                id="signup-submit"
                type="submit"
                className="auth-submit-btn"
                disabled={loading}
              >
                {loading ? (
                  <span className="auth-btn-spinner" />
                ) : (
                  <>
                    <FaUserPlus /> Create Account
                  </>
                )}
              </button>
            </form>

            {/* Login link */}
            <p className="auth-switch-text">
              Already have an account?{" "}
              <Link to="/login" className="auth-switch-link">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
