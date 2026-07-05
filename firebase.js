// ======================
// FIREBASE IMPORTS
// ======================

// ======================
// AUTH GATE — injected immediately
// Blocks the entire page until Firebase confirms auth.
// Redirects to login.html if user is not signed in.
// ======================

(function () {
    // Pages that DON'T need auth (allow public access)
    const PUBLIC_PAGES = ['login.html', 'payment.html', 'view.html', 'pdf.html'];
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const isPublic = PUBLIC_PAGES.some(p => currentPage === p || currentPage === '');

    if (isPublic) return; // No gate needed on public pages

    // ── Inject gate styles ──
    const style = document.createElement('style');
    style.textContent = `
        #__auth-gate {
            position: fixed; inset: 0; z-index: 999999;
            background: #0a0818;
            display: flex; flex-direction: column;
            align-items: center; justify-content: center;
            gap: 0;
            transition: opacity .4s ease;
        }
        #__auth-gate .ag-glow {
            position: absolute; inset: 0; pointer-events: none;
            background:
                radial-gradient(ellipse 60% 45% at 20% 10%, rgba(124,111,255,.22) 0%, transparent 70%),
                radial-gradient(ellipse 45% 40% at 85% 85%, rgba(34,211,238,.15) 0%, transparent 65%);
            animation: agPulse 4s ease-in-out infinite alternate;
        }
        @keyframes agPulse { from{opacity:.8} to{opacity:1} }
        #__auth-gate .ag-icon {
            font-size: 56px; margin-bottom: 20px;
            animation: agBounce 2.2s ease-in-out infinite;
            position: relative; z-index: 1;
        }
        @keyframes agBounce {
            0%,100%{transform:translateY(0) scale(1)}
            50%{transform:translateY(-10px) scale(1.05)}
        }
        #__auth-gate .ag-title {
            font-size: 20px; font-weight: 800; letter-spacing: -.4px;
            background: linear-gradient(90deg,#fff 10%,#c4b5fd 55%,#67e8f9);
            -webkit-background-clip: text; -webkit-text-fill-color: transparent;
            background-clip: text; margin-bottom: 8px;
            position: relative; z-index: 1;
        }
        #__auth-gate .ag-sub {
            font-size: 13px; color: rgba(240,237,255,.45);
            margin-bottom: 28px; position: relative; z-index: 1;
        }
        #__auth-gate .ag-spinner {
            width: 36px; height: 36px;
            border: 3px solid rgba(124,111,255,.2);
            border-top-color: #7c6fff;
            border-radius: 50%;
            animation: agSpin .75s linear infinite;
            position: relative; z-index: 1;
        }
        @keyframes agSpin { to{transform:rotate(360deg)} }
        #__auth-gate .ag-dots {
            display: flex; gap: 7px; margin-top: 22px;
            position: relative; z-index: 1;
        }
        #__auth-gate .ag-dot {
            width: 7px; height: 7px; border-radius: 50%;
            background: rgba(124,111,255,.5);
            animation: agDot 1.2s ease-in-out infinite;
        }
        #__auth-gate .ag-dot:nth-child(2){animation-delay:.2s}
        #__auth-gate .ag-dot:nth-child(3){animation-delay:.4s}
        @keyframes agDot{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}
        #__auth-gate.fade-out { opacity: 0; pointer-events: none; }
    `;
    document.head.appendChild(style);

    // ── Inject gate HTML ──
    const gate = document.createElement('div');
    gate.id = '__auth-gate';
    gate.setAttribute('aria-label', 'Checking authentication');
    gate.setAttribute('role', 'status');
    gate.innerHTML = `
        <div class="ag-glow"></div>
        <div class="ag-icon">🔐</div>
        <div class="ag-title">Smart Biodata Builder</div>
        <div class="ag-sub">Checking your account…</div>
        <div class="ag-spinner"></div>
        <div class="ag-dots">
            <div class="ag-dot"></div>
            <div class="ag-dot"></div>
            <div class="ag-dot"></div>
        </div>
    `;
    // Append immediately (before body fully loads)
    if (document.body) {
        document.body.appendChild(gate);
    } else {
        document.addEventListener('DOMContentLoaded', () => document.body.appendChild(gate));
    }

    // ── Expose gate dismiss function (called by onAuthStateChanged) ──
    window.__dismissAuthGate = function () {
        gate.classList.add('fade-out');
        setTimeout(() => gate.remove(), 450);
    };

    // ── Expose gate redirect function ──
    window.__gateRedirectToLogin = function () {
        gate.querySelector('.ag-icon').textContent = '🚫';
        gate.querySelector('.ag-sub').textContent = 'You must be logged in. Redirecting…';
        gate.querySelector('.ag-spinner').style.borderTopColor = '#f87171';
        setTimeout(() => { window.location.href = 'login.html'; }, 1200);
    };

    // ── Safety fallback: if Firebase takes > 8s, redirect ──
    window.__authGateTimer = setTimeout(() => {
        if (document.getElementById('__auth-gate')) {
            window.__gateRedirectToLogin();
        }
    }, 8000);
})();

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    sendEmailVerification,
    RecaptchaVerifier,
    signInWithPhoneNumber
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    onSnapshot,
    increment,
    arrayUnion
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
    getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


// ======================
// FIREBASE CONFIG
// ======================

const firebaseConfig = {
  apiKey: "AIzaSyDRG6d22pCRO5OUAxo9IIWFzLJnHenNF5o",
  authDomain: "smart-biodata-builder-f0cb0.firebaseapp.com",
  projectId: "smart-biodata-builder-f0cb0",
  storageBucket: "smart-biodata-builder-f0cb0.firebasestorage.app",
  messagingSenderId: "401488987598",
  appId: "1:401488987598:web:dc2d565346455b32a2979f"
};


// ======================
// INIT
// ======================

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);


// ======================
// GLOBAL USER STATE
// ======================

window.currentUser = null;


// ======================
// GLOBAL PROFILE CARD HELPERS
// ======================

window.toggleProfileCard = function () {
    const card = document.getElementById("userProfileCard");
    if (card) card.classList.toggle("open");
};

// Close card when clicking outside
document.addEventListener("click", (e) => {
    const wrapper = document.getElementById("userIconWrapper");
    const card = document.getElementById("userProfileCard");
    if (wrapper && card && !wrapper.contains(e.target)) {
        card.classList.remove("open");
    }
});

window.handlePhotoChange = function (input) {
    if (!input.files || !input.files[0]) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        const dataUrl = e.target.result;
        const ni = document.getElementById("navAvatarImg");
        const ui = document.getElementById("upcAvatarImg");
        if (ni) ni.src = dataUrl;
        if (ui) ui.src = dataUrl;
        localStorage.setItem("profilePhoto", dataUrl);
    };
    reader.readAsDataURL(input.files[0]);
};

// Expose saveUserDoc publicly for profile.html
window._saveUserDocPublic = async function(user, extraData) {
    if (extraData.phone) {
        localStorage.setItem('userPhone_' + user.uid, extraData.phone);
    }
    try {
        await setDoc(doc(db, 'users', user.uid), {
            uid:         user.uid,
            email:       user.email || '',
            displayName: extraData.displayName || extraData.name || user.displayName || '',
            photoURL:    user.photoURL || '',
            phone:       extraData.phone || '',
            name:        extraData.name || extraData.displayName || user.displayName || '',
        }, { merge: true });
    } catch (err) {
        console.error('Firestore save error:', err);
        // Don't throw — localStorage already saved
    }
};

// Expose updateDisplayName for profile.html
window._updateDisplayName = async function(newName) {
    const { updateProfile } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
    if (window.currentUser) {
        await updateProfile(window.currentUser, { displayName: newName });
        window.currentUser.displayName = newName;
    }
};


// ======================
// AUTH STATE LISTENER
// ======================

onAuthStateChanged(auth, async (user) => {
    // Clear safety fallback timer
    if (window.__authGateTimer) clearTimeout(window.__authGateTimer);

    if (user) {
        window.currentUser = user;
        localStorage.setItem("userLoggedIn", "true");

        // ── Dismiss the auth gate (let user see the page) ──
        if (typeof window.__dismissAuthGate === 'function') window.__dismissAuthGate();

        let userData = null;
        try {
            const ref = doc(db, "users", user.uid);
            const snap = await getDoc(ref);

            if (snap.exists()) {
                userData = snap.data();
                const now = new Date();
                const expiryDate = userData?.expiry ? new Date(userData.expiry) : null;
                const isPremiumFS = Boolean(userData?.premium) && expiryDate && expiryDate > now;

                const isPremium = isPremiumFS;

                const daysRemaining = expiryDate ? (expiryDate - now) / (1000 * 60 * 60 * 24) : null;
                const showRenewal = isPremium && daysRemaining !== null && daysRemaining <= 2 && daysRemaining >= 0;

                localStorage.setItem("premium", isPremium ? "true" : "false");
                if (expiryDate) localStorage.setItem("premiumExpiry", expiryDate.toISOString());
                localStorage.setItem("showRenewalOption", showRenewal ? "true" : "false");

                // Update profile card phone if stored in Firestore
                if (userData.phone) {
                    const phoneEl = document.getElementById("upcContactPhone");
                    if (phoneEl) {
                        const p = String(userData.phone);
                        phoneEl.textContent = p.length > 4 ? "x".repeat(p.length - 4) + p.slice(-4) : p;
                    }
                } else if (!user.phoneNumber && !window.location.pathname.includes('login.html')) {
                    if (!window.__phonePromptShown) {
                        window.__phonePromptShown = true;
                        showPhonePrompt(user.uid);
                    }
                }

                // Autofill builder forms if fields exist
                const nameInput = document.getElementById("name");
                if (nameInput && !nameInput.value) nameInput.value = userData.displayName || user.displayName || '';

                const emailInput = document.getElementById("email");
                if (emailInput && !emailInput.value) emailInput.value = user.email || '';

                const mobileInput = document.getElementById("mobile");
                const localPhone2 = localStorage.getItem('userPhone_' + user.uid);
                if (mobileInput && !mobileInput.value) mobileInput.value = userData.phone || user.phoneNumber || localPhone2 || '';

            } else {
                // If doc doesn't exist, preserve local premium state if active
                const localPremium = localStorage.getItem("premium") === "true";
                const localExpiryStr = localStorage.getItem("premiumExpiry");
                const localExpiry = localExpiryStr ? new Date(localExpiryStr) : null;
                const isPremiumLocal = localPremium && localExpiry && localExpiry > new Date();

                if (!user.phoneNumber && !window.location.pathname.includes('login.html')) {
                    if (!window.__phonePromptShown) {
                        window.__phonePromptShown = true;
                        showPhonePrompt(user.uid);
                    }
                }

                if (!isPremiumLocal) {
                    localStorage.setItem("premium", "false");
                    localStorage.setItem("premiumExpiry", "");
                    localStorage.setItem("showRenewalOption", "false");
                }

                // Autofill builder forms if fields exist (fallback)
                const nameInput = document.getElementById("name");
                if (nameInput && !nameInput.value) nameInput.value = user.displayName || '';

                const emailInput = document.getElementById("email");
                if (emailInput && !emailInput.value) emailInput.value = user.email || '';

                const mobileInput = document.getElementById("mobile");
                const localPhone3 = localStorage.getItem('userPhone_' + user.uid);
                if (mobileInput && !mobileInput.value) mobileInput.value = user.phoneNumber || localPhone3 || '';
            }
        } catch (err) {
            // Silencing Auth state error (e.g. FirebaseError: Missing or insufficient permissions)
            // DO NOT ERASE local premium here if the DB read fails (e.g. permission error)
            const localPremium = localStorage.getItem("premium") === "true";
            const localExpiryStr = localStorage.getItem("premiumExpiry");
            const localExpiry = localExpiryStr ? new Date(localExpiryStr) : null;
            const isPremiumLocal = localPremium && localExpiry && localExpiry > new Date();

            if (!isPremiumLocal) {
                localStorage.setItem("premium", "false");
                localStorage.setItem("premiumExpiry", "");
                localStorage.setItem("showRenewalOption", "false");
            }
        }

        // ---- Show profile icon, hide login link ----
        const iconWrapper = document.getElementById("userIconWrapper");
        const loginNavLink = document.getElementById("loginNavLink");
        if (iconWrapper) iconWrapper.style.display = "inline-flex";
        if (loginNavLink) loginNavLink.style.display = "none";

        // ---- Restore saved avatar photo ----
        const savedPhoto = localStorage.getItem("profilePhoto");
        if (savedPhoto) {
            const ni = document.getElementById("navAvatarImg");
            const ui = document.getElementById("upcAvatarImg");
            if (ni) ni.src = savedPhoto;
            if (ui) ui.src = savedPhoto;
        }

        // ---- Populate profile card fields ----
        function emailToUsername(email) {
            if (!email) return "User";
            const part = email.split("@")[0];
            return part.charAt(0).toUpperCase() + part.slice(1).replace(/[._]/g, " ");
        }
        function formatDate(rawDate) {
            if (!rawDate) return "—";
            return new Date(rawDate).toLocaleDateString("en-IN", {
                year: "numeric", month: "short", day: "numeric"
            });
        }

        const fallbackEmail = user.email || (user.providerData && user.providerData.length > 0 ? user.providerData[0].email : null) || userData?.email || "Not added";
        const username = userData?.displayName || user.displayName || emailToUsername(fallbackEmail === "Not added" ? null : fallbackEmail);
        const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || "Not added"; };
        const localPhone = localStorage.getItem('userPhone_' + user.uid);

        setEl("upcUsername", username);
        setEl("upcEmail", fallbackEmail);
        setEl("upcContactEmail", fallbackEmail);
        setEl("upcContactPhone", user.phoneNumber || userData?.phone || localPhone || "Not added");
        setEl("upcMemberSince", formatDate(user.metadata?.creationTime));
        setEl("upcUserId", user.uid.substring(0, 14) + "…");

        // Greet name on dashboard
        setEl("dashGreetName", username);

        const phoneVal = userData?.phone || user.phoneNumber || localPhone;
        if (phoneVal) {
            setEl("upcContactPhone", phoneVal);
        }

        // ---- Plan badge ----
        const premium = localStorage.getItem("premium") === "true";
        const badge = document.getElementById("upcPlanBadge");
        if (badge) {
            if (premium) {
                badge.innerHTML = '<span class="yt-premium-badge">Premium</span>';
                badge.className = "upc-plan-badge premium";
            } else {
                badge.textContent = "⭐ Free Plan";
                badge.className = "upc-plan-badge free";
            }
        }

        // ---- Dashboard-specific stats (real-time via onSnapshot) ----
        const statusBox = document.getElementById("premiumStatus");
        const planBox = document.getElementById("plan");
        if (statusBox) {
            statusBox.innerHTML = premium ? '<span class="yt-premium-badge" style="margin-right:6px">Premium</span> Active' : "🆓 Free Plan – Upgrade for more!";
        }
        if (planBox) {
            if (premium) {
                planBox.innerHTML = '<span class="yt-premium-badge" style="font-size:16px; padding:4px 10px;">Premium</span>';
            } else {
                planBox.textContent = "Free";
            }
        }

        // Start real-time dashboard listener
        listenToDashboardStats(user.uid);

    } else {
        window.currentUser = null;
        localStorage.removeItem("premium");
        localStorage.removeItem("premiumExpiry");
        localStorage.removeItem("showRenewalOption");
        localStorage.removeItem("userLoggedIn");

        // ---- Hide profile icon, show login link ----
        const iconWrapper = document.getElementById("userIconWrapper");
        const loginNavLink = document.getElementById("loginNavLink");
        if (iconWrapper) iconWrapper.style.display = "none";
        if (loginNavLink) loginNavLink.style.display = "inline";

        // ── Gate: redirect all non-public pages to login ──
        const PUBLIC_PAGES = ['login.html', 'payment.html', '', 'index.html', 'about.html', 'howto.html', 'view.html', 'pdf.html'];
        const page = window.location.pathname.split('/').pop() || '';
        
        if (PUBLIC_PAGES.includes(page)) {
            // It's a public page, just dismiss the gate and let them browse
            if (typeof window.__dismissAuthGate === 'function') window.__dismissAuthGate();
        } else {
            // It's a protected page, force redirect
            if (typeof window.__gateRedirectToLogin === 'function') {
                window.__gateRedirectToLogin();
            } else {
                window.location.href = 'login.html';
            }
        }
    }

    window.dispatchEvent(new Event("authStateUpdated"));
});



// ======================
// SECURITY GUARD HELPERS
// ======================

window.isUserLoggedIn = function () {
    return window.currentUser !== null || localStorage.getItem("userLoggedIn") === "true";
};

window.checkAuthAndRedirect = function () {
    if (!window.isUserLoggedIn()) {
        alert("Access Denied. You must be logged in to build Biodatas or Resumes.");
        window.location.href = "login.html";
        return false;
    }
    return true;
};


// ======================
// REGISTER (Email + Password)
// ======================

window.register = async function () {
    const email = document.getElementById("email")?.value?.trim();
    const password = document.getElementById("password")?.value;
    if (!email || !password) { showAuthMsg("Enter email & password", "error"); return; }
    await registerEmail();
};

window.registerEmail = async function () {
    const email = document.getElementById("email")?.value?.trim();
    const password = document.getElementById("password")?.value;
    if (!email || !password) { showAuthMsg("Please enter email and password", "error"); return; }
    if (password.length < 6) { showAuthMsg("Password must be at least 6 characters", "error"); return; }

    try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(cred.user);
        if (typeof showVerifyScreen === "function") showVerifyScreen(email);
        showAuthMsg("✅ Account created! Verification email sent.", "success");
    } catch (err) {
        showAuthMsg(err.message, "error");
    }
};


// ======================
// LOGIN (Email + Password)
// ======================

window.login = async function () {
    await loginEmail();
};

window.loginEmail = async function () {
    const email = document.getElementById("email")?.value?.trim();
    const password = document.getElementById("password")?.value;
    if (!email || !password) { showAuthMsg("Enter email & password", "error"); return; }

    try {
        const cred = await signInWithEmailAndPassword(auth, email, password);

        if (!cred.user.emailVerified) {
            showAuthMsg("⚠️ Please verify your email before logging in.", "error");
            if (typeof showVerifyScreen === "function") showVerifyScreen(email);
            await signOut(auth);
            return;
        }

        showAuthMsg("✅ Login Successful!", "success");
        setTimeout(() => { window.location.href = "index.html"; }, 800);
    } catch (err) {
        showAuthMsg(err.message, "error");
    }
};


// ======================
// RESEND VERIFICATION
// ======================

window.resendVerification = async function () {
    const user = auth.currentUser;
    if (user) {
        try {
            await sendEmailVerification(user);
            showAuthMsg("📧 Verification email resent! Check your inbox.", "success");
        } catch (err) {
            showAuthMsg(err.message, "error");
        }
        return;
    }
    // If not signed in, sign in silently to get the user object
    const email = document.getElementById("email")?.value?.trim();
    const password = document.getElementById("password")?.value;
    if (!email || !password) { showAuthMsg("Enter your email and password first to resend", "error"); return; }
    try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(cred.user);
        await signOut(auth);
        showAuthMsg("📧 Verification email resent!", "success");
    } catch (err) {
        showAuthMsg(err.message, "error");
    }
};


// ======================
// CHECK EMAIL VERIFIED
// ======================

window.checkEmailVerified = async function () {
    const email = document.getElementById("email")?.value?.trim();
    const password = document.getElementById("password")?.value;
    if (!email || !password) {
        showAuthMsg("Please enter your email and password below and try again.", "error");
        if (typeof showEmailForm === "function") showEmailForm();
        return;
    }
    try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        await cred.user.reload();
        if (cred.user.emailVerified) {
            showAuthMsg("✅ Email verified! Redirecting...", "success");
            setTimeout(() => { window.location.href = "index.html"; }, 900);
        } else {
            showAuthMsg("⏳ Not verified yet. Please check your inbox.", "error");
            await signOut(auth);
        }
    } catch (err) {
        showAuthMsg(err.message, "error");
    }
};


// ======================
// PHONE OTP
// ======================

let confirmationResult = null;

window.sendOTP = async function () {
    const phone = document.getElementById("phoneInput")?.value?.trim();
    if (!phone || phone.length < 8) { showAuthMsg("⚠️ Enter a valid phone number with country code (+91...)", "error"); return; }

    const btn = document.getElementById("sendOtpBtn");
    if (btn) btn.disabled = true;
    showAuthMsg("⏳ Sending OTP...", "info");

    try {
        if (!window._recaptchaVerifier) {
            window._recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", {
                size: "invisible",
                callback: () => { }
            });
        }
        confirmationResult = await signInWithPhoneNumber(auth, phone, window._recaptchaVerifier);

        // Move to Step 2
        document.getElementById("phoneStep1").style.display = "none";
        document.getElementById("phoneStep2").style.display = "block";
        const sentTo = document.getElementById("sentToNum");
        if (sentTo) sentTo.textContent = phone;
        showAuthMsg("📱 OTP sent! Check your messages.", "success");

        // 60-second countdown
        let secs = 60;
        const countdown = document.getElementById("otpCountdown");
        const timer = setInterval(() => {
            secs--;
            if (countdown) countdown.textContent = `Resend OTP in ${secs}s`;
            if (secs <= 0) {
                clearInterval(timer);
                if (countdown) countdown.textContent = "";
                if (typeof backToPhone === "function") backToPhone();
                if (btn) btn.disabled = false;
            }
        }, 1000);
    } catch (err) {
        showAuthMsg(err.message, "error");
        if (btn) btn.disabled = false;
    }
};

window.verifyOTP = async function () {
    const code = document.getElementById("otpInput")?.value?.trim();
    if (!code || code.length < 6) { showAuthMsg("⚠️ Enter the 6-digit OTP", "error"); return; }
    if (!confirmationResult) { showAuthMsg("⚠️ Please request OTP first", "error"); return; }

    try {
        showAuthMsg("⏳ Verifying...", "info");
        await confirmationResult.confirm(code);
        showAuthMsg("✅ Phone verified! Logging in...", "success");
        setTimeout(() => { window.location.href = "index.html"; }, 900);
    } catch (err) {
        showAuthMsg(err.message.includes("invalid") ? "❌ Wrong OTP. Please try again." : err.message, "error");
    }
};


// ======================
// AUTH MESSAGE HELPER (login page)
// ======================

function showAuthMsg(text, type = "info") {
    if (typeof window.showMsg === "function") {
        window.showMsg(text, type);
        return;
    }
    // Fallback for non-login pages
    const el = document.getElementById("authMsg");
    if (el) {
        el.textContent = text;
        el.className = "auth-msg " + type;
        el.style.display = "block";
    } else {
        alert(text);
    }
}



// ======================
// LOGOUT
// ======================

window.logout = async function () {
    try {
        await signOut(auth);
        localStorage.removeItem("userLoggedIn");
        localStorage.removeItem("premium");
        localStorage.removeItem("premiumExpiry");
        alert("Logged Out");
        window.location.href = "login.html";
    } catch (err) {
        alert(err.message);
    }
};


// ======================
// ACTIVATE PREMIUM
// ======================

window.activatePremium = async function () {
    const user = auth.currentUser;

    if (!user) {
        alert("Login first");
        return;
    }

    try {
        let currentExpiry = null;
        try {
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (userDoc.exists()) {
                const data = userDoc.data();
                if (data.premium && data.expiry) {
                    const d = new Date(data.expiry);
                    if (!isNaN(d.getTime()) && d > new Date()) {
                        currentExpiry = d;
                    }
                }
            }
        } catch(e) {
            console.warn("Failed to get current expiry:", e);
        }
        
        const expiry = currentExpiry ? new Date(currentExpiry) : new Date();
        expiry.setDate(expiry.getDate() + 30); // Use exactly 30 days instead of setMonth to avoid edge case bugs

        try {
            await setDoc(
                doc(db, "users", user.uid),
                {
                    premium: true,
                    expiry: expiry.toISOString()
                },
                { merge: true }
            );
        } catch(e) {
            console.error("Firestore setDoc failed, but continuing locally:", e);
        }

        localStorage.setItem("premium", "true");
        localStorage.setItem("premiumExpiry", expiry.toISOString());
        localStorage.setItem("showRenewalOption", "false");
        
        // Broadcast custom event so UI updates immediately
        window.dispatchEvent(new Event("premiumActivated"));
    } catch (err) {
        console.error("Premium activation error:", err);
        // Fallback local storage
        const expiry = new Date();
        expiry.setDate(expiry.getDate() + 30);
        localStorage.setItem("premium", "true");
        localStorage.setItem("premiumExpiry", expiry.toISOString());
        window.dispatchEvent(new Event("premiumActivated"));
    }
};


// ======================
// DOCUMENT COUNT TRACKER
// ======================

/**
 * Called after user saves a resume or biodata.
 * Increments the Firestore counter for the current user and
 * saves the last-created document snapshot.
 * @param {"resume"|"biodata"} type
 * @param {object} data  The form data object
 */
window.incrementDocCount = async function (type, data = {}) {
    const user = auth.currentUser;
    if (!user) return;

    const fieldMap = { resume: "resumeCount", biodata: "biodataCount", cv: "cvCount" };
    const snapMap = { resume: "lastResume", biodata: "lastBiodata", cv: "lastCV" };
    const histMap = { resume: "resumeHistory", biodata: "biodataHistory", cv: "cvHistory" };

    const field = fieldMap[type] || "resumeCount";
    const snapshotField = snapMap[type] || "lastResume";
    const historyField = histMap[type] || "resumeHistory";
    const now = new Date().toISOString();

    const histEntry = {
        docId: data.docId || (Date.now().toString(36) + Math.random().toString(36).substr(2, 5)).toUpperCase(),
        name: data.name || "",
        email: data.email || "",
        mobile: data.mobile || "",
        theme: data.theme || "",
        border: data.border || "none",
        type: type,
        savedAt: now
    };

    try {
        await setDoc(
            doc(db, "users", user.uid),
            {
                [field]: increment(1),
                [snapshotField]: histEntry,
                [historyField]: arrayUnion(histEntry),
                updatedAt: now
            },
            { merge: true }
        );
        console.log(`✅ ${type} count incremented in Firestore`);
    } catch (err) {
        console.error("Count increment error:", err);
    }
};



// ======================
// REAL-TIME DASHBOARD LISTENER
// ======================

/**
 * Subscribes to real-time Firestore updates for the dashboard.
 * Dashboard counters update the instant a document is saved
 * from any tab or device.
 */
function listenToDashboardStats(uid) {
    const resumeCountEl = document.getElementById("resumeCount");
    const bioCountEl = document.getElementById("bioCount");
    const cvCountEl = document.getElementById("cvCount");
    if (!resumeCountEl && !bioCountEl && !cvCountEl) return;

    const userRef = doc(db, "users", uid);

    function animateCount(el, newVal) {
        if (!el) return;
        const current = parseInt(el.textContent) || 0;
        const target = parseInt(newVal) || 0;
        if (current === target) return;
        el.style.transition = "transform 0.3s ease, opacity 0.3s ease";
        el.style.transform = "scale(1.3)";
        el.style.opacity = "0.4";
        setTimeout(() => {
            el.textContent = target;
            el.style.transform = "scale(1)";
            el.style.opacity = "1";
        }, 300);
    }

    onSnapshot(userRef, (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();

        animateCount(resumeCountEl, d.resumeCount || 0);
        animateCount(bioCountEl, d.biodataCount || 0);
        animateCount(cvCountEl, d.cvCount || 0);

        const planEl = document.getElementById("plan");
        const statusEl = document.getElementById("premiumStatus");
        const now = new Date();
        const expiryDate = d?.expiry ? new Date(d.expiry) : null;

        const isPremium = Boolean(d?.premium) && expiryDate && expiryDate > now;

        if (planEl) {
            if (isPremium) {
                planEl.innerHTML = '<span class="yt-premium-badge" style="font-size:16px; padding:4px 10px;">Premium</span>';
            } else {
                planEl.textContent = "Free";
            }
        }
        if (statusEl) {
            statusEl.innerHTML = isPremium ? '<span class="yt-premium-badge" style="margin-right:6px">Premium</span> Active' : "🆓 Free Plan – Upgrade for more!";
        }

        if (d.phone) {
            const phoneEl = document.getElementById("upcContactPhone");
            if (phoneEl) {
                const p = String(d.phone);
                phoneEl.textContent = p.length > 4 ? "x".repeat(p.length - 4) + p.slice(-4) : p;
            }
        }

        renderLastDocInfo(d);

        // Store history arrays for modal
        window._dashData = d;
        window.dispatchEvent(new Event('dashDataUpdated'));
    }, (err) => {
        // Silenced: Dashboard snapshot error due to insufficient permissions on local setups
        // console.error("Dashboard snapshot error:", err);
    });
}


/** Renders last resume/biodata info cards on dashboard */
function renderLastDocInfo(data) {
    const container = document.getElementById("lastDocSection");
    if (!container) return;

    const r = data?.lastResume;
    const b = data?.lastBiodata;

    function fmtDate(iso) {
        if (!iso) return "";
        return new Date(iso).toLocaleString("en-IN", {
            day: "numeric", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        });
    }

    container.innerHTML = "";

    if (r?.name) {
        container.innerHTML += `
            <div class="last-doc-card">
                <div class="last-doc-icon">📄</div>
                <div class="last-doc-info">
                    <div class="last-doc-title">Last Resume</div>
                    <div class="last-doc-name">${r.name}</div>
                    <div class="last-doc-meta">${r.email ? r.email + ' • ' : ''}${fmtDate(r.savedAt)}</div>
                </div>
                <a href="company.html" class="last-doc-edit">✏️ Edit</a>
            </div>`;
    }

    if (b?.name) {
        container.innerHTML += `
            <div class="last-doc-card">
                <div class="last-doc-icon">💍</div>
                <div class="last-doc-info">
                    <div class="last-doc-title">Last Biodata</div>
                    <div class="last-doc-name">${b.name}</div>
                    <div class="last-doc-meta">${b.mobile ? b.mobile + ' • ' : ''}${fmtDate(b.savedAt)}</div>
                </div>
                <a href="marriage.html" class="last-doc-edit">✏️ Edit</a>
            </div>`;
    }
}

/** Prompts for phone number if missing */
function showPhonePrompt(uid) {
    if (document.getElementById('__phone-prompt')) return;
    const style = document.createElement('style');
    style.innerHTML = `
        #__phone-prompt {
            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
            background: rgba(10,10,18,0.85); backdrop-filter: blur(8px);
            display: flex; justify-content: center; align-items: center;
            z-index: 999999; font-family: 'Outfit', sans-serif;
        }
        .pp-box {
            background: #1e1e2d; border: 1px solid rgba(255,255,255,0.1);
            border-radius: 16px; padding: 24px; width: 90%; max-width: 360px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.5); text-align: center;
        }
        .pp-title { font-size: 18px; font-weight: 600; color: #fff; margin-bottom: 8px; }
        .pp-sub { font-size: 13px; color: #a1a1aa; margin-bottom: 20px; }
        .pp-btn {
            display: block; text-decoration: none;
            width: 100%; padding: 12px; border-radius: 10px; border: none;
            background: linear-gradient(135deg, #7c3aed, #2575fc); color: #fff; font-size: 15px; font-weight: 600;
            cursor: pointer; transition: transform 0.2s;
        }
        .pp-btn:hover { transform: scale(1.02); }
    `;
    document.head.appendChild(style);

    const div = document.createElement('div');
    div.id = '__phone-prompt';
    div.innerHTML = `
        <div class="pp-box">
            <div class="pp-title">📱 Phone Number Required</div>
            <div class="pp-sub">Please update your phone number in your profile to continue using all features.</div>
            <a href="profile.html" class="pp-btn">Go to Edit Profile</a>
        </div>
    `;
    document.body.appendChild(div);
}

// ======================
// PUBLIC SHARED DOCUMENTS (QR CODE SYSTEM)
// ======================

window.uploadPublicDocument = async function(docId, docData) {
    try {
        const docRef = doc(db, 'shared_documents', docId);
        // Only upload if it doesn't exist to prevent overriding shared docs
        // Actually, we should just overwrite if the user edits their own doc.
        await setDoc(docRef, {
            ...docData,
            docId: docId,
            updatedAt: new Date().toISOString()
        }, { merge: true });
        console.log("Document successfully uploaded to cloud:", docId);
        return true;
    } catch (err) {
        console.error("Failed to upload public document:", err);
        return false;
    }
};

window.getPublicDocument = async function(docId) {
    try {
        const docRef = doc(db, 'shared_documents', docId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            return docSnap.data();
        } else {
            return null;
        }
    } catch (err) {
        console.error("Failed to fetch public document:", err);
        return null;
    }
};