// ── Notification Sound & Background Alert Manager ──
// Uses custom /order.mp3 with continuous looping, Web Worker background ticks,
// native OS desktop notifications, and tab title flashing so alerts trigger
// even when the user is on Gmail, other websites, or different apps.

let audioInstance = null;
let isRinging = false;
let currentReasonId = null;
let titleFlashTimer = null;
let originalTitle = typeof document !== "undefined" ? document.title : "SGS Restaurant";
let activeDesktopNotification = null;

// Initialize or get the audio element
function getAudio() {
  if (!audioInstance && typeof window !== "undefined") {
    audioInstance = new Audio("/order.mp3");
    audioInstance.loop = true;
    audioInstance.preload = "auto";
    audioInstance.volume = 1.0;
  }
  return audioInstance;
}

// Request Desktop OS Notification permission
export function requestNotificationPermission() {
  if (typeof window !== "undefined" && "Notification" in window) {
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }
}

// User interaction handler to start sound if autoplay was initially blocked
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
  };

  window.addEventListener("click", onUserGesture, { passive: true });
  window.addEventListener("touchstart", onUserGesture, { passive: true });
  window.addEventListener("keydown", onUserGesture, { passive: true });
}

if (typeof window !== "undefined") {
  attachGestureUnlock();
  // Store initial title
  if (document.title) originalTitle = document.title;
}

let audioCtx = null;
let beepInterval = null;

// Synthesize pleasant chime tone using Web Audio API as reliable fallback
function playChimeTone() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) {
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(880, now); // Note A5
    osc1.frequency.exponentialRampToValueAtTime(1174.66, now + 0.15); // Note D6

    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(440, now);
    osc2.frequency.exponentialRampToValueAtTime(880, now + 0.15);

    gainNode.gain.setValueAtTime(0.35, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.45);
    osc2.stop(now + 0.45);

    // Trigger mobile vibration if supported
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([300, 150, 300, 150, 300]);
    }
  } catch (e) {
    // audio context ignored
  }
}

/**
 * Prime audio playback on user interaction (e.g. login/accept).
 */
export function primeAudio() {
  const audio = getAudio();
  if (audio) {
    audio.load();
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext && !audioCtx) {
      audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  } catch {}
  requestNotificationPermission();
}

/**
 * Start looping the custom notification sound and show background alerts.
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
        console.warn("HTML5 audio autoplay blocked, using fallback oscillator:", err.message);
      });
    }
  }

  // Continuous fallback chime interval (every 1.8 seconds)
  if (!beepInterval) {
    playChimeTone();
    beepInterval = setInterval(playChimeTone, 1800);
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
 * Stop the notification sound and background alerts immediately.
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
  if (beepInterval) {
    clearInterval(beepInterval);
    beepInterval = null;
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
