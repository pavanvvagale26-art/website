// ── Notification Sound & Background Alert Manager ──
// Uses strictly /order.mp3 with continuous looping, Web Worker background ticks,
// native OS desktop notifications, and tab title flashing so alerts trigger
// even when the user is on Gmail, other websites, or different apps.

let audioInstance = null;
let isRinging = false;
let currentReasonId = null;
let titleFlashTimer = null;
let originalTitle = typeof document !== "undefined" ? document.title : "SGS Restaurant";
let activeDesktopNotification = null;

// ── Cancel Sound (separate audio instance, plays once) ──────────────────────
let cancelAudioInstance = null;
let isCancelRinging = false;
let cancelTitleFlashTimer = null;
let cancelDesktopNotification = null;

// Initialize or get the order notification audio element (ONLY /order.mp3)
function getAudio() {
  if (!audioInstance && typeof window !== "undefined") {
    audioInstance = new Audio("/order.mp3");
    audioInstance.loop = true;
    audioInstance.preload = "auto";
    audioInstance.volume = 1.0;
  }
  return audioInstance;
}

// Initialize or get the cancel audio element (ONLY /cancel.mp3)
function getCancelAudio() {
  if (!cancelAudioInstance && typeof window !== "undefined") {
    cancelAudioInstance = new Audio("/cancel.mp3");
    cancelAudioInstance.loop = false; // plays once by default
    cancelAudioInstance.preload = "auto";
    cancelAudioInstance.volume = 1.0;
  }
  return cancelAudioInstance;
}

// Request Desktop OS Notification permission
export function requestNotificationPermission() {
  if (typeof window !== "undefined" && "Notification" in window) {
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }
}

// User interaction handler to unlock and play /order.mp3 if autoplay was blocked
function attachGestureUnlock() {
  if (typeof window === "undefined") return;

  const onUserGesture = () => {
    requestNotificationPermission();
    if (isRinging) {
      const audio = getAudio();
      if (audio) {
        audio.loop = true;
        audio.volume = 1.0;
        audio.play().catch(() => {});
      }
    }
    if (isCancelRinging) {
      const ca = getCancelAudio();
      if (ca) {
        ca.volume = 1.0;
        ca.play().catch(() => {});
      }
    }
  };

  window.addEventListener("click", onUserGesture, { passive: true });
  window.addEventListener("touchstart", onUserGesture, { passive: true });
  window.addEventListener("keydown", onUserGesture, { passive: true });
}

if (typeof window !== "undefined") {
  attachGestureUnlock();
  if (document.title) originalTitle = document.title;
}

/**
 * Prime audio playback on user interaction (e.g. login/accept).
 */
export function primeAudio() {
  const audio = getAudio();
  if (audio) {
    audio.load();
  }
  const ca = getCancelAudio();
  if (ca) {
    ca.load();
  }
  requestNotificationPermission();
}

/**
 * Start looping ONLY /order.mp3 notification sound and show background alerts.
 * @param {string|number} reasonId - Optional ID/tag
 * @param {string} customTitle - Notification title
 * @param {string} customBody - Notification body
 */
export function startNotificationSound(
  reasonId = "general",
  customTitle = "🔔 New Order Notification!",
  customBody = "You have a new pending order / delivery awaiting your response."
) {
  const audio = getAudio();
  isRinging = true;
  currentReasonId = reasonId;

  if (audio) {
    audio.loop = true;
    audio.volume = 1.0;
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn("Audio autoplay blocked by browser policy:", err.message);
      });
    }
  }

  // Trigger mobile vibration if supported
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate([300, 150, 300, 150, 300]);
    } catch {}
  }

  // 1. Native Desktop / Mobile Notification (Pops up over other apps/tabs)
  if (typeof window !== "undefined" && "Notification" in window) {
    if (Notification.permission === "granted") {
      try {
        if (activeDesktopNotification) {
          activeDesktopNotification.close();
        }
        activeDesktopNotification = new Notification(customTitle, {
          body: customBody,
          icon: "/logo.png",
          requireInteraction: true,
          vibrate: [300, 150, 300, 150, 300],
          tag: "sgs-live-order-alert",
        });
        activeDesktopNotification.onclick = () => {
          window.focus();
          activeDesktopNotification.close();
        };
      } catch {
        // ignore
      }
    } else if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }

  // 2. Tab title oscillation (Flashing title visible in tab bar)
  if (typeof document !== "undefined" && !titleFlashTimer) {
    let state = false;
    titleFlashTimer = setInterval(() => {
      document.title = state ? "🔔 (1) NEW DELIVERY ORDER!" : "⚡ ACTION REQUIRED - SGS";
      state = !state;
    }, 800);
  }
}

/**
 * Stop /order.mp3 notification sound and background alerts immediately.
 */
export function stopNotificationSound() {
  const audio = getAudio();
  if (audio) {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  isRinging = false;
  currentReasonId = null;

  // Clear title flash
  if (titleFlashTimer) {
    clearInterval(titleFlashTimer);
    titleFlashTimer = null;
    if (typeof document !== "undefined") {
      document.title = originalTitle || "SGS Restaurant";
    }
  }

  // Close desktop notification
  if (activeDesktopNotification) {
    try {
      activeDesktopNotification.close();
    } catch {
      // ignore
    }
    activeDesktopNotification = null;
  }
}

/**
 * Play /cancel.mp3 once to alert admin / delivery partner about order cancellation.
 * @param {string} customTitle - Desktop notification title
 * @param {string} customBody - Desktop notification body
 */
export function startCancellationSound(
  customTitle = "❌ Order Cancelled!",
  customBody = "A customer has cancelled their order."
) {
  const ca = getCancelAudio();
  isCancelRinging = true;

  if (ca) {
    ca.loop = false;
    ca.volume = 1.0;
    ca.currentTime = 0;
    const playPromise = ca.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn("Cancel audio autoplay blocked:", err.message);
      });
    }
    // Auto-clear flag when track ends
    ca.onended = () => {
      isCancelRinging = false;
    };
  }

  // Vibration pattern (distinct from new-order vibration)
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate([500, 200, 500]);
    } catch {}
  }

  // Native Desktop Notification
  if (typeof window !== "undefined" && "Notification" in window) {
    if (Notification.permission === "granted") {
      try {
        if (cancelDesktopNotification) {
          cancelDesktopNotification.close();
        }
        cancelDesktopNotification = new Notification(customTitle, {
          body: customBody,
          icon: "/logo.png",
          requireInteraction: true,
          tag: "sgs-cancel-order-alert",
        });
        cancelDesktopNotification.onclick = () => {
          window.focus();
          cancelDesktopNotification.close();
        };
      } catch {
        // ignore
      }
    }
  }

  // Tab title flash (distinct from new-order flash)
  if (typeof document !== "undefined" && !cancelTitleFlashTimer) {
    let state = false;
    cancelTitleFlashTimer = setInterval(() => {
      document.title = state ? "❌ ORDER CANCELLED!" : "⚠️ ACTION REQUIRED - SGS";
      state = !state;
    }, 800);
    // Stop tab flash after 15 seconds automatically
    setTimeout(() => {
      stopCancellationSound();
    }, 15000);
  }
}

/**
 * Stop cancellation sound and alerts.
 */
export function stopCancellationSound() {
  const ca = getCancelAudio();
  if (ca) {
    try {
      ca.pause();
      ca.currentTime = 0;
    } catch {
      // ignore
    }
  }
  isCancelRinging = false;

  if (cancelTitleFlashTimer) {
    clearInterval(cancelTitleFlashTimer);
    cancelTitleFlashTimer = null;
    if (typeof document !== "undefined") {
      document.title = originalTitle || "SGS Restaurant";
    }
  }

  if (cancelDesktopNotification) {
    try {
      cancelDesktopNotification.close();
    } catch {
      // ignore
    }
    cancelDesktopNotification = null;
  }
}

/**
 * Check if the sound is currently playing.
 */
export function isNotificationSoundPlaying() {
  return isRinging;
}

/**
 * Get current reason ID that triggered the sound.
 */
export function getCurrentSoundReasonId() {
  return currentReasonId;
}
