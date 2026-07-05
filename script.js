
// ===========================
// SMART BIODATA BUILDER
// ===========================


console.log("Smart Biodata Builder Loaded");

window.saveLocalHistory = function (type, data) {
    const user = window.currentUser;
    if (!user) return; // Must be logged in

    const historyKey = type + 'History_' + user.uid;
    let history = JSON.parse(localStorage.getItem(historyKey) || '[]');
    const existingIndex = history.findIndex(item => item.docId === data.docId);

    const histEntry = {
        docId: data.docId || (Date.now().toString(36) + Math.random().toString(36).substr(2, 5)).toUpperCase(),
        name: data.name || data.fullName || (type.charAt(0).toUpperCase() + type.slice(1)),
        email: data.email || "",
        mobile: data.mobile || data.phone || "",
        theme: data.theme || "",
        border: data.border || "none",
        type: type,
        savedAt: new Date().toISOString()
    };

    // Ensure `data` has docId for subsequent updates
    data.docId = histEntry.docId;

    if (existingIndex > -1) {
        history[existingIndex] = histEntry;
    } else {
        history.push(histEntry);
    }

    localStorage.setItem(historyKey, JSON.stringify(history));
    localStorage.setItem(type + 'Count_' + user.uid, history.length);
    window.dispatchEvent(new Event('localHistoryUpdated'));
};

window.migrateGenericHistory = function () {
    const user = window.currentUser;
    if (!user) return;
    const types = ['resume', 'biodata', 'cv', 'company', 'marriage'];
    let migrated = false;
    types.forEach(type => {
        const oldKey = type + 'History';
        const newKey = oldKey + '_' + user.uid;
        const oldData = localStorage.getItem(oldKey);
        if (oldData && oldData !== '[]') {
            const oldArr = JSON.parse(oldData);
            const newArr = JSON.parse(localStorage.getItem(newKey) || '[]');
            const map = new Map();
            newArr.forEach(i => map.set(i.docId, i));
            oldArr.forEach(i => map.set(i.docId, i));
            localStorage.setItem(newKey, JSON.stringify(Array.from(map.values())));
            localStorage.removeItem(oldKey);
            migrated = true;
        }
    });
    if (migrated) window.dispatchEvent(new Event('localHistoryUpdated'));
};

window.deleteLocalHistory = function (type, docId) {
    const user = window.currentUser;
    if (!user) return;
    if (!confirm('Are you sure you want to delete this document?')) return;
    const historyKey = type + 'History_' + user.uid;
    let history = JSON.parse(localStorage.getItem(historyKey) || '[]');
    history = history.filter(item => item.docId !== docId);
    localStorage.setItem(historyKey, JSON.stringify(history));
    window.dispatchEvent(new Event('localHistoryUpdated'));
};

window.duplicateLocalHistory = function (type, docId) {
    const user = window.currentUser;
    if (!user) return;
    const historyKey = type + 'History_' + user.uid;
    let history = JSON.parse(localStorage.getItem(historyKey) || '[]');
    const itemToCopy = history.find(item => item.docId === docId);
    if (!itemToCopy) return;

    const newDocId = (Date.now().toString(36) + Math.random().toString(36).substr(2, 5)).toUpperCase();
    const newItem = { ...itemToCopy, docId: newDocId, name: itemToCopy.name + ' (Copy)', savedAt: new Date().toISOString() };
    history.push(newItem);
    localStorage.setItem(historyKey, JSON.stringify(history));
    window.dispatchEvent(new Event('localHistoryUpdated'));
};


// ===========================
// PREMIUM STATE
// ===========================

function getPremiumSnapshot() {
    return {
        premium: localStorage.getItem("premium") === "true",
        premiumExpiry: localStorage.getItem("premiumExpiry") || "",
        showRenewalOption: localStorage.getItem("showRenewalOption") === "true"
    };
}

window.isPremium = function () {
    return getPremiumSnapshot().premium;
};

function isRenewalSoon() {
    const { premium, premiumExpiry, showRenewalOption } = getPremiumSnapshot();
    if (!premium || !premiumExpiry) return showRenewalOption;
    const now = new Date();
    const expiry = new Date(premiumExpiry);
    const daysRemaining = (expiry - now) / (1000 * 60 * 60 * 24);
    return daysRemaining <= 2 && daysRemaining >= 0;
}


// ===========================
// PREMIUM BAND
// ===========================

function updatePremiumBand() {
    const band = document.getElementById("premiumBand");
    if (!band) return;

    const { premium, premiumExpiry } = getPremiumSnapshot();

    // Hide band completely if premium is active (no upgrade needed)
    if (premium) {
        const expiryText = premiumExpiry
            ? new Date(premiumExpiry).toLocaleDateString()
            : "this month";
        const text = document.getElementById("premiumBandText");
        const button = document.getElementById("premiumBandBtn");

        band.style.display = "flex";
        band.style.background = "linear-gradient(135deg,#11cb6a,#0fad5c)";
        document.body.classList.add("has-premium-band");

        if (text) text.textContent = `⭐ Premium Active — Expires ${expiryText}`;
        if (button) {
            button.textContent = "Manage";
            button.href = "payment.html";
            button.style.color = "#064020";
        }
        return;
    }

    // Show renewal option if about to expire
    if (isRenewalSoon()) {
        band.style.display = "flex";
        band.style.background = "";
        document.body.classList.add("has-premium-band");
        const text = document.getElementById("premiumBandText");
        const button = document.getElementById("premiumBandBtn");
        if (text) text.textContent = "Renew premium before expiry to keep access";
        if (button) { button.textContent = "Upgrade"; button.href = "payment.html"; }
        return;
    }

    // Not premium, not renewing soon — hide band
    band.style.display = "none";
    document.body.classList.remove("has-premium-band");
}


// ===========================
// FREE LIMIT SYSTEM
// ===========================

window.getTotalUsageCount = function () {
    // If Firebase data is available and we are logged in, use it
    if (window._dashData && window.isUserLoggedIn && window.isUserLoggedIn()) {
        return (window._dashData.resumeCount || 0) +
            (window._dashData.biodataCount || 0) +
            (window._dashData.cvCount || 0);
    }
    // Fallback to local counts
    const r = Number(localStorage.getItem('resumeCount') || 0);
    const b = Number(localStorage.getItem('biodataCount') || 0);
    const c = Number(localStorage.getItem('cvCount') || 0);

    // Also consider legacy 'count' if somehow it's higher (to be safe)
    const legacy = Number(localStorage.getItem('count') || 0);

    return Math.max(r + b + c, legacy);
};

window.increaseCount = function () {
    if (window.isPremium()) return true;

    let count = window.getTotalUsageCount();
    // We check >= 5 because if they already have 5, this new one makes it 6, which is > 5.
    if (count >= 5) {
        showToast("⚠️ Free limit over. Upgrade to Premium.", "error");
        setTimeout(() => window.location.href = "payment.html", 1500);
        return false;
    }

    // Maintain legacy count for older logic if any
    localStorage.setItem("count", count + 1);
    return true;
};


// ===========================
// GLOBAL SETUP & AUTH
// ===========================

// Intercept localStorage.setItem to globally inject QR Checkbox state into all saved documents
const originalSetItem = localStorage.setItem;
localStorage.setItem = function(key, value) {
    if (key === 'pdfData' || (typeof key === 'string' && key.startsWith('saved'))) {
        try {
            const dataObj = JSON.parse(value);
            if (typeof dataObj === 'object' && dataObj !== null) {
                const cb = document.getElementById('includeQrCode');
                dataObj.includeQrCode = cb ? cb.checked : true;
                value = JSON.stringify(dataObj);
            }
        } catch(e) {}
    }
    return originalSetItem.call(this, key, value);
};

// ===========================
// AUTH GUARDS
// ===========================

function isLoggedIn() {
    return Boolean(window.currentUser) || localStorage.getItem("userLoggedIn") === "true";
}

window.ensureAuth = function () {
    if (!isLoggedIn()) {
        showToast("⚠️ Please login first!", "error");
        setTimeout(() => window.location.href = "login.html", 1200);
        return false;
    }
    return true;
};

window.openProtectedPage = function (page) {
    if (!isLoggedIn()) {
        showToast("⚠️ Please login to access this feature.", "error");
        setTimeout(() => window.location.href = "login.html", 1200);
        return false;
    }

    if (!window.isPremium()) {
        const allowedFreePages = ['company.html', 'cv.html', 'marriage.html'];
        const basePage = page.split('?')[0].split('#')[0];

        // 1. Block access to premium-only tools
        if (!allowedFreePages.includes(basePage)) {
            showToast("🚫 This feature is for Premium members only!", "error");
            setTimeout(() => window.location.href = "payment.html", 1500);
            return false;
        }

        // 2. Enforce 5-document limit on free tools
        const count = window.getTotalUsageCount();
        if (count >= 5) {
            showToast("🚫 Free limit reached (5 max)! Upgrade to Premium to continue.", "error");
            setTimeout(() => window.location.href = "payment.html", 1500);
            return false;
        }
    }

    window.location.href = page;
    return true;
};

// Global direct-URL access gate
document.addEventListener("DOMContentLoaded", () => {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    // Pages that do not require premium
    const unrestrictedPages = [
        'index.html', '', 'login.html', 'payment.html', 'dashboard.html',
        'chill.html', 'about.html', 'howto.html', 'view.html', 'pdf.html',
        'profile.html', 'company.html', 'cv.html', 'marriage.html'
    ];

    if (!unrestrictedPages.includes(currentPage)) {
        // Must be a premium-only tool. Check if premium.
        // We use localStorage as a synchronous check to prevent flash of UI
        const isPremiumLocal = localStorage.getItem("premium") === "true";
        if (!isPremiumLocal) {
            // They are not premium, redirect to payment
            showToast("🚫 Premium feature! Redirecting...", "error");
            window.location.href = "payment.html";
        }
    }

    // Inject QR Checkbox globally before action buttons
    const generateBtn = document.querySelector('button[onclick*="generate"], button[onclick*="openPDF"]');
    if(generateBtn && generateBtn.parentElement && generateBtn.parentElement.tagName.toLowerCase() === 'div') {
        const btnContainer = generateBtn.parentElement;
        const checkboxDiv = document.createElement("div");
        checkboxDiv.style = "text-align: center; margin-top: 15px; margin-bottom: 15px; width: 100%; display: flex; justify-content: center;";
        checkboxDiv.innerHTML = `
            <label style="display: inline-flex; align-items: center; gap: 8px; cursor: pointer; color: white; background: rgba(255,255,255,0.1); padding: 8px 16px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.2);">
                <input type="checkbox" id="includeQrCode" checked style="width: 16px; height: 16px; margin: 0; cursor: pointer;">
                <span style="font-size: 14px; font-weight: 500;">Include Smart QR Code in PDF</span>
            </label>
        `;
        btnContainer.parentNode.insertBefore(checkboxDiv, btnContainer);
    }
});

function updateAuthUI() {
    const loginLink = document.getElementById("loginLink");
    const logoutLink = document.getElementById("logoutLink");
    const loginNavLink = document.getElementById("loginNavLink");
    const authNotice = document.getElementById("authNotice");
    const iconWrapper = document.getElementById("userIconWrapper");
    const loggedIn = isLoggedIn();

    // Old-style login/logout links (legacy pages)
    if (loginLink && logoutLink) {
        loginLink.style.display = loggedIn ? "none" : "inline-block";
        logoutLink.style.display = loggedIn ? "inline-block" : "none";
    }

    // New Google-style profile icon nav
    if (iconWrapper) iconWrapper.style.display = loggedIn ? "inline-flex" : "none";
    if (loginNavLink) loginNavLink.style.display = loggedIn ? "none" : "inline";

    if (authNotice) {
        authNotice.style.display = loggedIn ? "none" : "block";
    }
}

function attachProtectedLinks() {
    document.querySelectorAll("[data-protected='true']").forEach((link) => {
        link.addEventListener("click", function (event) {
            event.preventDefault();
            window.openProtectedPage(link.getAttribute("data-page") || "login.html");
        });
    });
}


// ===========================
// TOAST NOTIFICATION
// ===========================

function showToast(message, type = "success") {
    const existing = document.getElementById("sbb-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "sbb-toast";
    toast.textContent = message;

    const bg = type === "success"
        ? "linear-gradient(135deg, #11cb6a, #25fc75)"
        : "linear-gradient(135deg, #fc4511, #fc2575)";

    Object.assign(toast.style, {
        position: "fixed",
        bottom: "30px",
        left: "50%",
        transform: "translateX(-50%) translateY(80px)",
        background: bg,
        color: type === "success" ? "#064020" : "#fff",
        padding: "14px 30px",
        borderRadius: "50px",
        fontSize: "15px",
        fontWeight: "700",
        boxShadow: "0 8px 30px rgba(0,0,0,0.3)",
        zIndex: "99999",
        transition: "transform 0.4s cubic-bezier(.175,.885,.32,1.275)",
        whiteSpace: "nowrap",
        fontFamily: "'Poppins', sans-serif"
    });

    document.body.appendChild(toast);
    requestAnimationFrame(() => requestAnimationFrame(() => {
        toast.style.transform = "translateX(-50%) translateY(0)";
    }));
    setTimeout(() => {
        toast.style.transform = "translateX(-50%) translateY(80px)";
        setTimeout(() => toast.remove(), 400);
    }, 3200);
}

window.showToast = showToast;

async function installAppDirectly() {
    // If PWA install prompt is available, use it
    if (window.deferredPrompt) {
        try {
            window.deferredPrompt.prompt();
            const choice = await window.deferredPrompt.userChoice;
            window.deferredPrompt = null;
            if (choice.outcome === "accepted") {
                showToast("✅ App installed successfully!");
                hideInstallBanner();
            } else {
                showToast("Install cancelled.", "error");
            }
            return true;
        } catch (error) {
            console.error("Install prompt failed", error);
        }
    }

    // No PWA prompt available — show instructions
    showInstallInstructionsToast();
    return false;
}

function showInstallInstructionsToast() {
    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const isAndroid = /Android/.test(navigator.userAgent);

    let msg = "📲 To install: open in Chrome → ⋮ menu → Add to Home Screen";
    if (isIOS) msg = "📲 To install: tap Share (□↑) → Add to Home Screen";
    else if (isAndroid) msg = "📲 To install: tap ⋮ menu → Add to Home Screen";

    showToast(msg, "success");
}

function hideInstallBanner() {
    const banner = document.getElementById("sbbInstallBanner");
    if (banner) { banner.style.transform = "translateY(120%)"; setTimeout(() => banner.remove(), 400); }
}

function showInstallBanner() {
    if (document.getElementById("sbbInstallBanner")) return;
    const banner = document.createElement("div");
    banner.id = "sbbInstallBanner";
    banner.innerHTML = `
        <div class="install-banner-content">
            <div class="install-banner-icon">📲</div>
            <div class="install-banner-text">
                <strong>Install Smart Biodata Builder</strong>
                <span>Add to home screen for the best experience</span>
            </div>
        </div>
        <div class="install-banner-actions">
            <button class="install-banner-btn primary" onclick="installAppDirectly()">Install</button>
            <button class="install-banner-btn ghost" onclick="hideInstallBanner()">✕</button>
        </div>
    `;
    document.body.appendChild(banner);
    // Animate in
    requestAnimationFrame(() => requestAnimationFrame(() => {
        banner.style.transform = "translateY(0)";
    }));
}

window.installAppDirectly = installAppDirectly;
window.shareApp = function () { window.showShareModal(); };
window.hideInstallBanner = hideInstallBanner;
window.showInstallBanner = showInstallBanner;


// ===========================
// CONSTANTS (shared by AI Theme Search)
// ===========================

const GEMINI_API_KEY_STORAGE = "geminiApiKey";
const GEMINI_MODEL = "gemini-2.0-flash";
const AI_THEME_STORAGE = "aiGeneratedTheme";

/** Returns stored Gemini API key from localStorage */
function getStoredGeminiApiKey() {
    return localStorage.getItem(GEMINI_API_KEY_STORAGE) || "";
}

/** Save Gemini key from the homepage key input */
window.saveGeminiKey = function () {
    const input = document.getElementById("geminiApiKeyInput");
    const status = document.getElementById("geminiKeyStatus");
    if (!input) return;
    const key = input.value.trim();
    if (key) {
        localStorage.setItem(GEMINI_API_KEY_STORAGE, key);
        if (status) {
            status.textContent = "✅ Key saved! AI Theme Search is now powered by Google Gemini.";
            setTimeout(() => { status.textContent = ""; }, 3000);
        }
        showToast("✅ Gemini API key saved!");
    } else {
        localStorage.removeItem(GEMINI_API_KEY_STORAGE);
        if (status) status.textContent = "Key cleared. AI themes will use local library.";
        showToast("Key cleared. Using local themes.", "error");
    }
};

document.addEventListener("DOMContentLoaded", () => {
    attachAIThemeSearchUI();
    attachAIBorderUI();
    updateMobileNavActiveState();
    updatePremiumBand();

    // Restore saved Gemini key into homepage input (if present)
    const keyInput = document.getElementById("geminiApiKeyInput");
    if (keyInput) {
        const saved = localStorage.getItem(GEMINI_API_KEY_STORAGE) || "";
        if (saved) {
            keyInput.value = saved;
            const statusEl = document.getElementById("geminiKeyStatus");
            if (statusEl) statusEl.textContent = "✅ API key loaded from storage";
        }
    }

    // Photo preview on file select
    const photoInput = document.getElementById("photo");
    const previewImg = document.getElementById("preview");
    if (photoInput && previewImg) {
        photoInput.addEventListener("change", () => {
            const file = photoInput.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = e => {
                previewImg.src = e.target.result;
                previewImg.style.display = "block";
            };
            reader.readAsDataURL(file);
        });
    }
});





// ===========================
// AI THEME SEARCH (GEMINI)
// ===========================

/**
 * Calls Google Gemini to generate 3 related themes based on user's description.
 * Returns an ARRAY of 3 theme objects: { themeName, primaryColor, accentColor, gradient, textColor, mood, description }
 */
async function searchAITheme(prompt, apiKey = getStoredGeminiApiKey()) {
    const trimmedPrompt = (prompt || "").trim();
    if (!trimmedPrompt) throw new Error("Please describe the theme you want.");

    // Local keyword-based fallback (always returns 3)
    const fallback = buildLocalThemes(trimmedPrompt);

    if (!apiKey) return fallback;

    try {
        const systemInstruction = `You are a professional UI/UX designer specializing in resume and biodata themes.
The user will describe a style or mood. Generate EXACTLY 3 different, unique theme variations that match the user's description.
Return ONLY a valid JSON array (no markdown, no extra text) in this EXACT format:
[
  {
    "themeName": "Short Name 1",
    "primaryColor": "#hexcode",
    "accentColor": "#hexcode",
    "gradient": "linear-gradient(135deg, #hex1, #hex2)",
    "textColor": "#hexcode",
    "mood": "one-word",
    "description": "One sentence describing this theme"
  },
  {
    "themeName": "Short Name 2",
    "primaryColor": "#hexcode",
    "accentColor": "#hexcode",
    "gradient": "linear-gradient(135deg, #hex1, #hex2)",
    "textColor": "#hexcode",
    "mood": "one-word",
    "description": "One sentence describing this theme"
  },
  {
    "themeName": "Short Name 3",
    "primaryColor": "#hexcode",
    "accentColor": "#hexcode",
    "gradient": "linear-gradient(135deg, #hex1, #hex2)",
    "textColor": "#hexcode",
    "mood": "one-word",
    "description": "One sentence describing this theme"
  }
]
Rules:
- All 3 themes must be visually distinct from each other
- Use beautiful, professional colors suitable for resumes and biodatas
- Each gradient must be a valid CSS linear-gradient
- Each themeName must be unique and descriptive`;

        const requestBody = {
            contents: [{ parts: [{ text: `${systemInstruction}\n\nUser wants themes that feel: "${trimmedPrompt}"` }] }],
            generationConfig: { temperature: 0.9, maxOutputTokens: 800 }
        };

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
            { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestBody) }
        );

        if (!response.ok) {
            console.warn(`Gemini API error: ${response.status}`);
            return fallback;
        }

        const data = await response.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";

        // Extract JSON array from response
        const jsonText = raw.match(/\[[\s\S]*\]/)?.[0] || raw;
        const parsed = JSON.parse(jsonText);

        if (Array.isArray(parsed) && parsed.length >= 1 && parsed[0]?.primaryColor) {
            // Ensure we always have exactly 3 (pad with fallback if Gemini returns fewer)
            while (parsed.length < 3) parsed.push(fallback[parsed.length] || fallback[0]);
            return parsed.slice(0, 3);
        }
        return fallback;
    } catch (err) {
        console.warn("AI Theme Gemini error, using local fallback:", err);
        return fallback;
    }
}

/** Local keyword-based theme library — always returns 3 related variants */
function buildLocalThemes(prompt) {
    const text = (prompt || "").toLowerCase();

    // Helper to build a theme object
    const t = (name, p, a, g, tc, mood, desc) =>
        ({ themeName: name, primaryColor: p, accentColor: a, gradient: g, textColor: tc, mood, description: desc });

    if (text.includes("dark") || text.includes("night") || text.includes("black") || text.includes("charcoal")) {
        return [
            t("Dark Executive", "#1e2329", "#4fc3f7", "linear-gradient(135deg,#1e2329,#2d3748)", "#ffffff", "powerful", "Dark charcoal with electric blue accents"),
            t("Midnight Pro", "#0f172a", "#818cf8", "linear-gradient(135deg,#0f172a,#1e3a5f)", "#ffffff", "deep", "Navy midnight with indigo highlights"),
            t("Carbon Slate", "#18181b", "#a1a1aa", "linear-gradient(135deg,#18181b,#3f3f46)", "#f4f4f5", "sleek", "Pure carbon with cool zinc accents"),
        ];
    } else if (text.includes("gold") || text.includes("wedding") || text.includes("royal") || text.includes("elegant") || text.includes("shaadi")) {
        return [
            t("Royal Gold", "#b8860b", "#d4af37", "linear-gradient(135deg,#2a0a18,#3d1121)", "#d4af37", "regal", "Royal maroon with shimmering golden accents"),
            t("Golden Elegance", "#d4af37", "#f5e27a", "linear-gradient(135deg,#78450f,#c8813a)", "#ffffff", "luxurious", "Warm amber tones with golden elegance"),
            t("Pearl Wedding", "#c8a96e", "#f0e6c8", "linear-gradient(135deg,#4a3728,#8b6914)", "#fff8e7", "divine", "Cream and pearl with classic gold borders"),
        ];
    } else if (text.includes("green") || text.includes("nature") || text.includes("eco") || text.includes("fresh") || text.includes("hara")) {
        return [
            t("Fresh Green", "#11cb6a", "#0fad5c", "linear-gradient(135deg,#0f5c30,#11cb6a)", "#ffffff", "vibrant", "Energetic green for modern professionals"),
            t("Forest Executive", "#166534", "#4ade80", "linear-gradient(135deg,#052e16,#166534)", "#ffffff", "grounded", "Deep forest green with mint accents"),
            t("Emerald Minimal", "#059669", "#6ee7b7", "linear-gradient(135deg,#064e3b,#059669)", "#ffffff", "fresh", "Emerald teal for a clean, modern look"),
        ];
    } else if (text.includes("pink") || text.includes("rose") || text.includes("romantic") || text.includes("dulhan") || text.includes("bride")) {
        return [
            t("Soft Rose", "#e91e8c", "#f472b6", "linear-gradient(135deg,#be185d,#f472b6)", "#ffffff", "gentle", "Soft rose pink for elegant biodata"),
            t("Blush Bloom", "#f43f5e", "#fda4af", "linear-gradient(135deg,#9f1239,#f43f5e)", "#ffffff", "romantic", "Warm blush with a delicate bloom finish"),
            t("Pastel Bride", "#ec4899", "#fbcfe8", "linear-gradient(135deg,#831843,#db2777)", "#ffffff", "dreamy", "Pastel fuchsia and pink for bridal profiles"),
        ];
    } else if (text.includes("blue") || text.includes("ocean") || text.includes("navy") || text.includes("corporate") || text.includes("nila")) {
        return [
            t("Corporate Blue", "#2575fc", "#6a11cb", "linear-gradient(135deg,#6a11cb,#2575fc)", "#ffffff", "professional", "Bold blue-purple for corporate resumes"),
            t("Navy Commander", "#1e40af", "#60a5fa", "linear-gradient(135deg,#1e3a8a,#1e40af)", "#ffffff", "authoritative", "Deep navy with sky blue highlights"),
            t("Ocean Breeze", "#0891b2", "#67e8f9", "linear-gradient(135deg,#0c4a6e,#0891b2)", "#ffffff", "calm", "Ocean cyan for a refreshing, calm profile"),
        ];
    } else if (text.includes("red") || text.includes("crimson") || text.includes("bold") || text.includes("strong") || text.includes("lal")) {
        return [
            t("Bold Crimson", "#dc2626", "#f87171", "linear-gradient(135deg,#7f1d1d,#dc2626)", "#ffffff", "confident", "Crimson red for bold, confident profiles"),
            t("Scarlet Power", "#e11d48", "#fda4af", "linear-gradient(135deg,#881337,#e11d48)", "#ffffff", "fierce", "Scarlet rose for impactful first impressions"),
            t("Ruby Executive", "#b91c1c", "#ef4444", "linear-gradient(135deg,#450a0a,#b91c1c)", "#fff1f2", "strong", "Deep ruby for a commanding, strong profile"),
        ];
    } else if (text.includes("purple") || text.includes("violet") || text.includes("creative") || text.includes("artist") || text.includes("rangeen")) {
        return [
            t("Creative Purple", "#7c3aed", "#a78bfa", "linear-gradient(135deg,#4c1d95,#7c3aed)", "#ffffff", "creative", "Vibrant purple for creative professionals"),
            t("Violet Dreams", "#6d28d9", "#c4b5fd", "linear-gradient(135deg,#2e1065,#6d28d9)", "#ffffff", "mystical", "Deep violet with lavender for dreamers"),
            t("Amethyst Studio", "#9333ea", "#d8b4fe", "linear-gradient(135deg,#3b0764,#9333ea)", "#ffffff", "artistic", "Rich amethyst for artistic portfolios"),
        ];
    } else if (text.includes("minimal") || text.includes("white") || text.includes("clean") || text.includes("simple") || text.includes("sada")) {
        return [
            t("Clean Minimal", "#374151", "#6b7280", "linear-gradient(135deg,#f9fafb,#e5e7eb)", "#1f2937", "clean", "Clean minimalist for refined professionals"),
            t("Snow White", "#1f2937", "#9ca3af", "linear-gradient(135deg,#ffffff,#f3f4f6)", "#111827", "pure", "Pure white background with dark charcoal text"),
            t("Ash Executive", "#4b5563", "#d1d5db", "linear-gradient(135deg,#e5e7eb,#d1d5db)", "#1f2937", "refined", "Soft ash grey for a refined, modern look"),
        ];
    } else if (text.includes("orange") || text.includes("sunset") || text.includes("warm") || text.includes("naranga")) {
        return [
            t("Sunset Warm", "#ea580c", "#fb923c", "linear-gradient(135deg,#7c2d12,#ea580c)", "#ffffff", "warm", "Warm orange sunset for energetic profiles"),
            t("Amber Glow", "#d97706", "#fcd34d", "linear-gradient(135deg,#78350f,#d97706)", "#ffffff", "glowing", "Amber honey tones for a warm impression"),
            t("Coral Breeze", "#f97316", "#fdba74", "linear-gradient(135deg,#c2410c,#f97316)", "#ffffff", "cheerful", "Coral orange for a fresh, approachable style"),
        ];
    } else {
        return [
            t("Modern Gradient", "#6a11cb", "#2575fc", "linear-gradient(135deg,#6a11cb,#2575fc)", "#ffffff", "modern", "Classic purple-blue modern gradient"),
            t("Teal Horizon", "#0f766e", "#2dd4bf", "linear-gradient(135deg,#134e4a,#0f766e)", "#ffffff", "fresh", "Teal to green for a fresh, forward look"),
            t("Indigo Spark", "#4f46e5", "#818cf8", "linear-gradient(135deg,#312e81,#4f46e5)", "#ffffff", "vibrant", "Electric indigo for a standout profile"),
        ];
    }
}

/** Renders an array of AI themes as selectable cards, first one auto-selected */
function renderAIThemeCards(themesArray, containerEl) {
    if (!containerEl || !Array.isArray(themesArray) || themesArray.length === 0) return;

    // Remove all previously generated AI cards
    containerEl.querySelectorAll(".ai-theme-card-generated").forEach(el => el.remove());

    // Render each theme card
    themesArray.forEach((themeData, index) => {
        if (!themeData?.primaryColor) return;

        const card = document.createElement("div");
        card.className = "theme-card ai-theme-card-generated";
        card.dataset.theme = `ai-custom-${index}`;
        card.innerHTML = `
            <div class="ai-theme-badge">✨ AI</div>
            <div class="theme-preview" style="background:${themeData.gradient}; display:flex; align-items:center; justify-content:center; position:relative; overflow:hidden;">
                <div style="position:absolute;inset:0;background:linear-gradient(180deg,transparent 40%,rgba(0,0,0,0.18));pointer-events:none;"></div>
                <div style="background:rgba(255,255,255,0.14); border-radius:7px; width:82%; height:54%; display:flex; flex-direction:column; gap:5px; padding:7px; backdrop-filter:blur(2px);">
                    <div style="height:5px; background:rgba(255,255,255,0.85); border-radius:3px;"></div>
                    <div style="height:4px; background:rgba(255,255,255,0.55); border-radius:3px; width:72%;"></div>
                    <div style="height:3px; background:rgba(255,255,255,0.35); border-radius:3px; width:50%;"></div>
                </div>
            </div>
            <div class="theme-card-name">${themeData.themeName}</div>
            <div class="theme-card-desc">${themeData.description || themeData.mood}</div>
        `;

        card.addEventListener("click", () => {
            document.querySelectorAll(".theme-card").forEach(c => c.classList.remove("active"));
            card.classList.add("active");
            applyAITheme(themeData);
            localStorage.setItem("selectedTheme", `ai-custom-${index}`);
            showToast(`✨ "${themeData.themeName}" applied!`);
        });

        containerEl.appendChild(card);

        // Auto-select the first card
        if (index === 0) {
            document.querySelectorAll(".theme-card").forEach(c => c.classList.remove("active"));
            card.classList.add("active");
            applyAITheme(themeData);
            localStorage.setItem("selectedTheme", "ai-custom-0");
        }
    });
}

/** Backward-compat wrapper for single card renders */
function renderAIThemeCard(themeData, containerEl) {
    renderAIThemeCards([themeData], containerEl);
}

/** Stores and applies AI theme data */
function applyAITheme(themeData) {
    localStorage.setItem(AI_THEME_STORAGE, JSON.stringify(themeData));
}

/** Gets stored AI theme */
function getStoredAITheme() {
    try {
        const stored = localStorage.getItem(AI_THEME_STORAGE);
        return stored ? JSON.parse(stored) : null;
    } catch { return null; }
}

/** Attaches the AI Theme Search UI event listeners */
function attachAIThemeSearchUI() {
    const searchBtn = document.getElementById("aiThemeSearchBtn");
    const promptInput = document.getElementById("aiThemePrompt");
    const themeGrid = document.getElementById("themeGrid") || document.querySelector(".theme-grid");
    const statusEl = document.getElementById("aiThemeStatus");
    const apiKeyInput = document.getElementById("geminiApiKeyInput") || document.getElementById("aiThemeApiKey");

    if (!searchBtn || !promptInput) return;

    searchBtn.addEventListener("click", async () => {
        const prompt = promptInput.value.trim();
        if (!prompt) {
            showToast("⚠️ Please describe your theme first!", "error");
            promptInput.focus();
            return;
        }

        const apiKey = (apiKeyInput ? apiKeyInput.value.trim() : "") || getStoredGeminiApiKey();

        searchBtn.disabled = true;
        searchBtn.innerHTML = `<span class="ai-spinner"></span> Asking Gemini...`;
        if (statusEl) {
            statusEl.innerHTML = apiKey
                ? `<span class="ai-spinner" style="width:10px;height:10px;border-width:1.5px;"></span> &nbsp;Asking Google Gemini for 3 unique themes...`
                : `🎨 Generating 3 themes from library...`;
        }

        try {
            const themes = await searchAITheme(prompt, apiKey);
            if (apiKey) localStorage.setItem(GEMINI_API_KEY_STORAGE, apiKey);

            renderAIThemeCards(themes, themeGrid);

            const count = Array.isArray(themes) ? themes.length : 1;
            const source = apiKey ? "Google Gemini AI" : "local library";
            if (statusEl) statusEl.textContent = `✅ ${count} themes generated via ${source} — click any to apply!`;
            showToast(`✨ ${count} AI themes ready! Click one to apply.`);
        } catch (err) {
            if (statusEl) statusEl.textContent = "⚠️ " + (err.message || "Could not generate themes.");
            showToast("⚠️ Theme search failed.", "error");
        } finally {
            searchBtn.disabled = false;
            searchBtn.innerHTML = `<span>✨</span> Search Theme`;
        }
    });

    // Enter key support
    promptInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") searchBtn.click();
    });
}


// ===========================
// THEME SELECTION
// ===========================

window.selectTheme = function (card, theme) {
    document.querySelectorAll(".theme-card").forEach(c => c.classList.remove("active"));
    card.classList.add("active");
    localStorage.setItem("selectedTheme", theme);
};

function getSelectedTheme(defaultTheme) {
    const active = document.querySelector(".theme-card.active");
    if (active) return active.dataset.theme;
    return localStorage.getItem("selectedTheme") || defaultTheme;
}


// ===========================
// PHOTO → BASE64
// ===========================

function getPhotoBase64() {
    return new Promise((resolve) => {
        const photoInput = document.getElementById("photo");
        const previewImg = document.getElementById("preview");

        if (photoInput && photoInput.files && photoInput.files[0]) {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.readAsDataURL(photoInput.files[0]);
        } else if (previewImg && previewImg.src && previewImg.src.startsWith("data:")) {
            resolve(previewImg.src);
        } else {
            resolve(null);
        }
    });
}


// ===========================
// SHOW PREVIEW SECTION AFTER SAVE
// ===========================

function showPreviewSection(type) {
    const section = document.getElementById("previewSection");
    if (!section) return;
    section.style.display = "flex";
    section.style.animation = "sbbFadeUp 0.5s ease";
}


// ===========================
// SAVE ACTIONS
// ===========================

window.generateResume = async function () {
    if (!window.ensureAuth()) return;

    // —— Validate mandatory fields ——
    const nameVal = document.getElementById("name")?.value?.trim();
    const mobileVal = document.getElementById("mobile")?.value?.trim();
    if (!nameVal) {
        shakeField("name");
        showToast("⚠️ Please enter your Full Name!", "error");
        document.getElementById("name")?.focus();
        return;
    }
    if (!mobileVal) {
        shakeField("mobile");
        showToast("⚠️ Please enter your Mobile Number!", "error");
        document.getElementById("mobile")?.focus();
        return;
    }

    if (!window.increaseCount()) return;

    const data = {
        type: "resume",
        name: nameVal,
        email: document.getElementById("email")?.value || "",
        mobile: mobileVal,
        address: document.getElementById("address")?.value || "",
        aadhaar: document.getElementById("aadhaar")?.value || "",
        roll: document.getElementById("roll")?.value || "",
        skills: document.getElementById("skills")?.value || "",
        salary: document.getElementById("salary")?.value || "",
        company: document.getElementById("company")?.value || "",
        theme: getSelectedTheme("resume-modern"),
        fontFamily: document.getElementById("fontFamily")?.value || "'Poppins', sans-serif",
        border: localStorage.getItem("selectedBorder") || "none"
    };

    const photoBase64 = await getPhotoBase64();
    if (photoBase64) data.photoURL = photoBase64;

    localStorage.setItem("savedResume", JSON.stringify(data));
    localStorage.setItem("pdfData", JSON.stringify(data));

    window.saveLocalHistory("resume", data);

    // Push to Firestore — increments counter + updates last-resume snapshot
    if (typeof window.incrementDocCount === "function") {
        window.incrementDocCount("resume", data);
    }

    showToast("✅ Resume saved! Click Preview to see it.");
    showPreviewSection("resume");
};

window.generateMarriage = async function () {
    if (!window.ensureAuth()) return;

    // —— Validate mandatory fields ——
    const nameVal = document.getElementById("name")?.value?.trim();
    const mobileVal = document.getElementById("mobile")?.value?.trim();
    if (!nameVal) {
        shakeField("name");
        showToast("⚠️ Please enter your Full Name!", "error");
        document.getElementById("name")?.focus();
        return;
    }
    if (!mobileVal) {
        shakeField("mobile");
        showToast("⚠️ Please enter your Mobile Number!", "error");
        document.getElementById("mobile")?.focus();
        return;
    }

    if (!window.increaseCount()) return;

    const data = {
        type: "marriage",
        name: nameVal,
        gender: document.getElementById("gender")?.value || "",
        dob: document.getElementById("dob")?.value || "",
        occupation: document.getElementById("occupation")?.value || "",
        salary: document.getElementById("salary")?.value || "",
        father: document.getElementById("father")?.value || "",
        mother: document.getElementById("mother")?.value || "",
        familyDesc: document.getElementById("familyDesc")?.value || "",
        mobile: mobileVal,
        address: document.getElementById("address")?.value || "",
        theme: getSelectedTheme("biodata-classic"),
        border: localStorage.getItem("selectedBorder") || "none"
    };

    const photoBase64 = await getPhotoBase64();
    if (photoBase64) data.photoURL = photoBase64;

    localStorage.setItem("savedBiodata", JSON.stringify(data));
    localStorage.setItem("pdfData", JSON.stringify(data));

    window.saveLocalHistory("biodata", data);

    // Push to Firestore — increments counter + updates last-biodata snapshot
    if (typeof window.incrementDocCount === "function") {
        window.incrementDocCount("biodata", data);
    }

    showToast("✅ Biodata saved! Click Preview to see it.");
    showPreviewSection("marriage");
};

/** Shake a field to highlight missing input */
function shakeField(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("field-shake");
    void el.offsetWidth; // reflow
    el.classList.add("field-shake");
    el.addEventListener("animationend", () => el.classList.remove("field-shake"), { once: true });
}



// ===========================
// AI BORDER / FRAME SELECTOR
// ===========================

/**
 * Built-in border presets — each produces a CSS box-shadow / outline / border
 * that wraps the entire PDF page as an overlay layer.
 */
const BORDER_PRESETS = [
    { id: "none", label: "None", preview: "transparent", css: "" },
    { id: "simple-black", label: "Classic Black", preview: "#222", css: "border: 8px solid #222;" },
    { id: "gold-double", label: "Gold Double", preview: "linear-gradient(135deg,#b8860b,#f0c040)", css: "border: 6px double #b8860b; outline: 2px solid #daa520; outline-offset: -12px;" },
    { id: "rose-floral", label: "Floral Rose", preview: "linear-gradient(135deg,#e91e8c,#f472b6)", css: "border: 10px solid #e91e8c; border-image: repeating-linear-gradient(45deg,#e91e8c,#f472b6 10px,#e91e8c 20px) 10;" },
    { id: "royal-blue", label: "Royal Blue", preview: "linear-gradient(135deg,#1e40af,#60a5fa)", css: "border: 8px solid #1e40af; box-shadow: inset 0 0 0 4px #60a5fa;" },
    { id: "maroon-gold", label: "Maroon & Gold", preview: "linear-gradient(135deg,#7f1d1d,#d4af37)", css: "border: 10px solid #7f1d1d; box-shadow: inset 0 0 0 3px #d4af37, inset 0 0 0 6px #7f1d1d;" },
    { id: "green-nature", label: "Nature Green", preview: "linear-gradient(135deg,#166534,#4ade80)", css: "border: 8px solid #166534; border-image: repeating-linear-gradient(0deg,#166534,#4ade80 8px,#166534 16px) 8;" },
    { id: "purple-glow", label: "Purple Glow", preview: "linear-gradient(135deg,#4c1d95,#a78bfa)", css: "border: 8px solid #7c3aed; box-shadow: 0 0 20px rgba(124,58,237,0.55), inset 0 0 0 4px #c4b5fd;" },
    { id: "dots-border", label: "Dotted Classic", preview: "#555", css: "border: 6px dotted #555; outline: 3px dotted #aaa; outline-offset: -14px;" },
];

/** Select a border preset and save to localStorage */
window.selectBorder = function (id) {
    localStorage.setItem("selectedBorder", id);
    document.querySelectorAll(".border-card").forEach(c => {
        c.classList.toggle("active", c.dataset.borderId === id);
    });
    const preset = BORDER_PRESETS.find(b => b.id === id);
    showToast(`🖼️ Border: ${preset?.label || id} selected!`);
};

/** Build the border selector HTML and inject it after #aiThemeSection */
function attachAIBorderUI() {
    const target = document.getElementById("aiThemeSection");
    if (!target || document.getElementById("aiBorderSection")) return;

    const savedBorder = localStorage.getItem("selectedBorder") || "none";

    const presetCards = BORDER_PRESETS.map(b => {
        const isGradient = b.preview.startsWith("linear-gradient");
        const bgStyle = isGradient ? `background:${b.preview};` : `background:${b.preview};`;
        return `<div class="border-card${b.id === savedBorder ? " active" : ""}" data-border-id="${b.id}" onclick="selectBorder('${b.id}')">
            <div class="border-preview-swatch" style="${bgStyle} ${b.id === 'none' ? 'border:2px dashed rgba(255,255,255,0.25);' : ''}"></div>
            <div class="border-card-name">${b.label}</div>
        </div>`;
    }).join("");

    const panel = document.createElement("div");
    panel.id = "aiBorderSection";
    panel.className = "ai-border-panel";
    panel.innerHTML = `
        <div class="ai-theme-label">🖼️ Border &amp; Frame <span style="font-size:11px;background:linear-gradient(135deg,#6a11cb,#2575fc);padding:2px 8px;border-radius:20px;font-weight:600;">AI + Presets</span></div>
        <div class="ai-theme-sublabel">Pick a preset or describe a custom border — AI will design it instantly</div>
        <div class="border-grid" id="borderPresetGrid">${presetCards}</div>
        <div class="ai-theme-input-row" style="margin-top:14px;">
            <input type="text" id="aiBorderPrompt" placeholder="e.g. flowery gold border, dotted pink, double maroon royal frame..." autocomplete="off">
            <button type="button" class="ai-theme-search-btn" id="aiBorderSearchBtn">
                <span>✨</span> AI Border
            </button>
        </div>
        <div class="ai-theme-status" id="aiBorderStatus">Choose a preset above or describe your own border</div>
    `;

    target.insertAdjacentElement("afterend", panel);

    // Wire up AI border search
    const btn = document.getElementById("aiBorderSearchBtn");
    const input = document.getElementById("aiBorderPrompt");
    const status = document.getElementById("aiBorderStatus");

    btn.addEventListener("click", async () => {
        const prompt = input.value.trim();
        if (!prompt) { showToast("⚠️ Describe the border first!", "error"); return; }

        btn.disabled = true;
        btn.innerHTML = `<span class="ai-spinner"></span> Asking Gemini...`;
        if (status) status.innerHTML = `<span class="ai-spinner" style="width:10px;height:10px;border-width:1.5px;"></span> &nbsp;Generating border...`;

        const cssResult = await searchAIBorder(prompt);
        const customId = "ai-custom-border";

        // Store and mark active
        localStorage.setItem("selectedBorder", customId);
        localStorage.setItem("aiBorderCss", cssResult.css);
        localStorage.setItem("aiBorderLabel", cssResult.label || "AI Border");

        // Remove old AI custom card if present
        document.getElementById("aiBorderCustomCard")?.remove();

        // Add AI card to grid
        const grid = document.getElementById("borderPresetGrid");
        const card = document.createElement("div");
        card.id = "aiBorderCustomCard";
        card.className = "border-card active ai-theme-card-generated";
        card.dataset.borderId = customId;
        card.innerHTML = `
            <div class="ai-theme-badge">✨ AI</div>
            <div class="border-preview-swatch" style="background:linear-gradient(135deg,#6a11cb,#2575fc);"></div>
            <div class="border-card-name">${cssResult.label || "AI Border"}</div>
        `;
        card.onclick = () => {
            localStorage.setItem("selectedBorder", customId);
            document.querySelectorAll(".border-card").forEach(c => c.classList.remove("active"));
            card.classList.add("active");
            showToast(`🖼️ AI Border applied!`);
        };
        grid.appendChild(card);

        // Deactivate all others
        document.querySelectorAll(".border-card").forEach(c => c.classList.remove("active"));
        card.classList.add("active");

        if (status) status.textContent = `✅ "${cssResult.label}" border ready — click Save to apply to PDF!`;
        showToast(`✨ AI Border: ${cssResult.label}`);

        btn.disabled = false;
        btn.innerHTML = `<span>✨</span> AI Border`;
    });

    input.addEventListener("keydown", e => { if (e.key === "Enter") btn.click(); });
}

/**
 * Ask Gemini for a CSS border description, or fall back to keyword matching.
 * Returns { label, css }
 */
async function searchAIBorder(prompt) {
    const text = (prompt || "").toLowerCase();
    const apiKey = getStoredGeminiApiKey();

    // Local keyword fallback
    const localResult = buildLocalBorder(text);

    if (!apiKey) return localResult;

    try {
        const instruction = `You are a CSS expert designing borders for a printed PDF biodata/resume.
Return ONLY valid JSON in this exact format, no markdown:
{"label":"Border Name","css":"valid CSS border/outline/box-shadow rules as a single string"}
Rules:
- CSS must be one of: border, outline, box-shadow, border-image (can combine)
- CSS values must be print-safe and look great on white paper
- label should be a short, descriptive name
- No background, no padding, no size changes`;

        const requestBody = {
            contents: [{ parts: [{ text: `${instruction}\n\nUser wants: "${prompt}"` }] }],
            generationConfig: { temperature: 0.85, maxOutputTokens: 200 }
        };

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
            { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestBody) }
        );

        if (!response.ok) return localResult;

        const data = await response.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const json = raw.match(/\{[\s\S]*\}/)?.[0] || raw;
        const parsed = JSON.parse(json);
        return parsed?.css ? parsed : localResult;
    } catch (err) {
        console.warn("AI border fallback:", err);
        return localResult;
    }
}

/** Local keyword-based border fallback */
function buildLocalBorder(text) {
    if (text.includes("floral") || text.includes("flower") || text.includes("flowery") || text.includes("phool")) {
        return { label: "Floral Pink", css: "border: 10px solid #e91e8c; border-image: repeating-linear-gradient(45deg,#e91e8c,#f472b6 10px,#e91e8c 20px) 10;" };
    } else if (text.includes("gold") || text.includes("sona") || text.includes("royal") || text.includes("elegant")) {
        return { label: "Royal Gold", css: "border: 6px double #b8860b; outline: 2px solid #daa520; outline-offset: -12px;" };
    } else if (text.includes("maroon") || text.includes("dark red") || text.includes("wedding")) {
        return { label: "Maroon Wedding", css: "border: 10px solid #7f1d1d; box-shadow: inset 0 0 0 3px #d4af37, inset 0 0 0 6px #7f1d1d;" };
    } else if (text.includes("blue") || text.includes("navy") || text.includes("nila")) {
        return { label: "Royal Blue", css: "border: 8px solid #1e40af; box-shadow: inset 0 0 0 4px #60a5fa;" };
    } else if (text.includes("green") || text.includes("nature") || text.includes("hara")) {
        return { label: "Nature Green", css: "border: 8px solid #166534; border-image: repeating-linear-gradient(0deg,#166534,#4ade80 8px,#166534 16px) 8;" };
    } else if (text.includes("purple") || text.includes("violet") || text.includes("glow")) {
        return { label: "Purple Glow", css: "border: 8px solid #7c3aed; box-shadow: 0 0 20px rgba(124,58,237,0.55), inset 0 0 0 4px #c4b5fd;" };
    } else if (text.includes("dot") || text.includes("simple") || text.includes("clean")) {
        return { label: "Dotted Classic", css: "border: 6px dotted #555; outline: 3px dotted #aaa; outline-offset: -14px;" };
    } else if (text.includes("black") || text.includes("bold") || text.includes("classic")) {
        return { label: "Classic Black", css: "border: 8px solid #222;" };
    } else {
        return { label: "Elegant Frame", css: "border: 6px double #b8860b; outline: 2px solid #daa520; outline-offset: -12px;" };
    }
}



// ===========================
// COLLECT ALL FORM DATA
// ===========================

function collectFormData(type) {
    return {
        type,
        theme: getSelectedTheme(type === "resume" ? "resume-modern" : "biodata-classic"),
        border: localStorage.getItem("selectedBorder") || "none",
        name: document.getElementById("name")?.value || "",
        email: document.getElementById("email")?.value || "",
        mobile: document.getElementById("mobile")?.value || "",
        address: document.getElementById("address")?.value || "",
        aadhaar: document.getElementById("aadhaar")?.value || "",
        roll: document.getElementById("roll")?.value || "",
        skills: document.getElementById("skills")?.value || "",
        salary: document.getElementById("salary")?.value || "",
        company: document.getElementById("company")?.value || "",
        gender: document.getElementById("gender")?.value || "",
        dob: document.getElementById("dob")?.value || "",
        occupation: document.getElementById("occupation")?.value || "",
        father: document.getElementById("father")?.value || "",
        mother: document.getElementById("mother")?.value || "",
        familyDesc: document.getElementById("familyDesc")?.value || "",
        includeQrCode: document.getElementById("includeQrCode") ? document.getElementById("includeQrCode").checked : true
    };
}


// ===========================
// OPEN DESIGNED PDF
// ===========================

window.openPDF = async function (type, isPreview = false) {
    if (!window.ensureAuth()) return;

    const data = collectFormData(type);

    if (!data.name.trim()) {
        showToast("⚠️ Please enter your name first!", "error");
        document.getElementById("name")?.focus();
        return;
    }

    const photoBase64 = await getPhotoBase64();
    if (photoBase64) data.photoURL = photoBase64;

    localStorage.setItem("pdfData", JSON.stringify(data));

    const url = isPreview ? "pdf.html?preview=1" : "pdf.html";
    window.open(url, "_blank");
};

// Preview — skip auto-print
window.previewPDF = async function (type) {
    await window.openPDF(type, true);
};

// Download — auto-print
window.downloadPDF = function () {
    const type = document.getElementById("marriageForm") ? "marriage" : "resume";
    window.openPDF(type, false);
};


// ===========================
// SHARE APP MODAL
// ===========================

window.showShareModal = function () {
    let modal = document.getElementById("sbbShareModal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "sbbShareModal";
        modal.innerHTML = `
            <div class="share-modal-backdrop" onclick="closeShareModal()"></div>
            <div class="share-modal-card">
                <button class="share-modal-close" onclick="closeShareModal()">✕</button>
                <div class="share-modal-icon">📲</div>
                <h3 class="share-modal-title">Share Smart Biodata Builder</h3>
                <p class="share-modal-subtitle">Help your friends create amazing resumes & biodata!</p>
                <div class="share-modal-url" id="shareModalUrl">https://sitarama6699.github.io/Smart-Resume-Builder/</div>
                <div class="share-modal-actions">
                    <button class="share-btn native-share" id="shareNativeBtn" onclick="doNativeShare()">
                        <span>🔗</span> Share
                    </button>
                    <button class="share-btn copy-link" id="shareCopyBtn" onclick="doCopyLink()">
                        <span>📋</span> Copy Link
                    </button>
                    <a class="share-btn whatsapp-share" id="shareWhatsappBtn" href="" target="_blank" rel="noopener">
                        <span>💬</span> WhatsApp
                    </a>
                </div>
                <div class="share-modal-hint" id="shareModalHint"></div>
            </div>
        `;
        document.body.appendChild(modal);

        // Set WhatsApp link
        const appUrl = "https://sitarama6699.github.io/Smart-Resume-Builder/";
        const waText = `Check out Smart Biodata Builder — create professional resumes & biodata in minutes! ${appUrl}`;
        modal.querySelector("#shareWhatsappBtn").href = `https://wa.me/?text=${encodeURIComponent(waText)}`;
    }

    // Show/hide native share based on support
    const nativeBtn = modal.querySelector("#shareNativeBtn");
    if (!navigator.share) nativeBtn.style.display = "none";

    requestAnimationFrame(() => {
        modal.classList.add("open");
    });
};

window.closeShareModal = function () {
    const modal = document.getElementById("sbbShareModal");
    if (modal) {
        modal.classList.remove("open");
    }
};

window.doNativeShare = async function () {
    const shareData = {
        title: "Smart Biodata Builder",
        text: "Create professional resumes & biodata instantly!",
        url: "https://sitarama6699.github.io/Smart-Resume-Builder/"
    };
    try {
        await navigator.share(shareData);
        showToast("✅ Shared successfully!");
    } catch (err) {
        if (err.name !== "AbortError") showToast("⚠️ Could not share.", "error");
    }
};

window.doCopyLink = async function () {
    const url = "https://sitarama6699.github.io/Smart-Resume-Builder/";
    const hint = document.getElementById("shareModalHint");
    try {
        await navigator.clipboard.writeText(url);
        if (hint) { hint.textContent = "✅ Link copied!"; setTimeout(() => { hint.textContent = ""; }, 2500); }
        showToast("📋 Link copied to clipboard!");
    } catch {
        if (hint) hint.textContent = url;
    }
};


// ===========================
// MOBILE NAVIGATION
// ===========================

window.toggleMobileNav = function () {
    const overlay = document.getElementById("mobileNavOverlay");
    const hamburger = document.getElementById("hamburgerBtn");
    if (!overlay) return;
    const isOpen = overlay.classList.toggle("open");
    if (hamburger) hamburger.classList.toggle("active", isOpen);
    document.body.classList.toggle("nav-open", isOpen);
};

window.closeMobileNav = function () {
    const overlay = document.getElementById("mobileNavOverlay");
    const hamburger = document.getElementById("hamburgerBtn");
    if (overlay) overlay.classList.remove("open");
    if (hamburger) hamburger.classList.remove("active");
    document.body.classList.remove("nav-open");
};

function updateMobileNavActiveState() {
    const path = window.location.pathname.toLowerCase();
    document.querySelectorAll(".bottom-nav-item").forEach(item => {
        const href = item.getAttribute("href") || item.getAttribute("data-href") || "";
        const isActive =
            (href.includes("index") && (path.includes("index") || path === "/" || path.endsWith("/"))) ||
            (href.includes("company") && path.includes("company")) ||
            (href.includes("marriage") && path.includes("marriage")) ||
            (href.includes("dashboard") && path.includes("dashboard"));
        item.classList.toggle("active", isActive);
    });
}

window.updateMobileNavActiveState = updateMobileNavActiveState;


// ===========================
// DARK MODE
// ===========================

window.toggleDarkMode = function () {
    document.body.classList.toggle("dark-mode");
    localStorage.setItem("darkMode", document.body.classList.contains("dark-mode"));
};


// ===========================
// DOM READY
// ===========================

document.addEventListener("DOMContentLoaded", () => {

    // Restore dark mode
    if (localStorage.getItem("darkMode") === "true") {
        document.body.classList.add("dark-mode");
    }

    // Photo preview
    const photo = document.getElementById("photo");
    const preview = document.getElementById("preview");
    if (photo && preview) {
        photo.addEventListener("change", function () {
            const file = this.files[0];
            if (file) {
                preview.src = URL.createObjectURL(file);
                preview.style.display = "block";
            }
        });
    }

    // Restore selected theme
    const savedTheme = localStorage.getItem("selectedTheme");
    if (savedTheme) {
        const card = document.querySelector(`.theme-card[data-theme="${savedTheme}"]`);
        if (card) {
            document.querySelectorAll(".theme-card").forEach(c => c.classList.remove("active"));
            card.classList.add("active");
        }
    }

    updatePremiumBand();
    updateAuthUI();
    attachProtectedLinks();
});

window.addEventListener("authStateUpdated", () => {
    updatePremiumBand();
    updateAuthUI();
    window.dispatchEvent(new Event('coinBalanceChanged'));
});

window.addEventListener("storage", () => {
    updatePremiumBand();
    updateAuthUI();
    window.dispatchEvent(new Event('coinBalanceChanged'));
});


// ===========================
// PAYMENT (Razorpay)
// ===========================

window.payNow = function () {
    if (!window.ensureAuth()) return;

    const options = {
        key: "rzp_test_T6e8oZtZ8hxluw",
        amount: 9900,
        currency: "INR",
        name: "Smart Biodata Builder",
        description: "Premium Access — Unlimited Resumes & Biodata",
        theme: { color: "#6a11cb" },
        handler: async function (response) {
            if (window.activatePremium) {
                await window.activatePremium();
            }

            // Dispatch event so payment.html can update UI
            window.dispatchEvent(new CustomEvent("premiumActivated"));
            showToast("🎉 Premium Activated Successfully!");

            setTimeout(() => window.location.href = "index.html", 2000);
        },
        modal: {
            ondismiss: function () {
                showToast("Payment cancelled.", "error");
            }
        }
    };

    try {
        const rzp = new Razorpay(options);
        rzp.open();
    } catch (e) {
        showToast("⚠️ Payment gateway unavailable. Try again.", "error");
    }
};

// ===========================
// THEME TOGGLE LOGIC
// ===========================

function toggleThemeMode() {
    const isLight = document.body.classList.contains('light-mode');
    if (isLight) {
        document.body.classList.remove('light-mode');
        document.body.classList.add('dark-mode');
        localStorage.setItem('themeMode', 'dark');
        updateThemeIcon('dark');
    } else {
        document.body.classList.remove('dark-mode');
        document.body.classList.add('light-mode');
        localStorage.setItem('themeMode', 'light');
        updateThemeIcon('light');
    }
}

function updateThemeIcon(mode) {
    const icon = document.getElementById('themeToggleIcon');
    if (icon) {
        icon.textContent = mode === 'light' ? '🌙' : '☀️';
    }
}

function loadSavedTheme() {
    const mode = localStorage.getItem('themeMode');
    if (mode === 'light') {
        document.body.classList.remove('dark-mode');
        document.body.classList.add('light-mode');
        updateThemeIcon('light');
    } else {
        document.body.classList.remove('light-mode');
        document.body.classList.add('dark-mode');
        updateThemeIcon('dark');
    }
}

document.addEventListener('DOMContentLoaded', loadSavedTheme);

// ==========================================
// GLOBAL UI INJECTIONS (AI HELP DESK & GO BACK)
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const currentPath = window.location.pathname;

    // Do not inject if it's the PDF preview window (clean print layout)
    if (currentPath.includes('pdf.html')) return;

    // Inject Go Back Button (except on index.html)
    const isHomePage = currentPath.endsWith('index.html') || currentPath.endsWith('/') || currentPath === '';
    if (!isHomePage) {
        const goBackHTML = `
            <div id="global-go-back-btn" onclick="history.back()" title="Go Back">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                </svg>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', goBackHTML);
    }

    // Inject AI Help Desk HTML
    const helpDeskHTML = `
        <div id="ai-help-btn" onclick="toggleAIHelp()" title="AI Help Desk">💬</div>
        <div id="ai-help-panel">
            <div class="ai-panel-header">
                <div>✨ AI Assistant</div>
                <button class="ai-panel-close" onclick="toggleAIHelp()">×</button>
            </div>
            <div class="ai-chat-body" id="ai-chat-body">
                <div class="ai-msg bot">Hi! I'm your AI assistant for Smart Biodata Builder. Need help building a resume, cover letter, or invoice? Ask me!</div>
                <div class="ai-typing" id="ai-typing"><span></span><span></span><span></span></div>
            </div>
            <div class="ai-input-area">
                <input type="text" id="ai-msg-input" placeholder="Ask me anything..." onkeypress="if(event.key === 'Enter') sendAIMessage()">
                <button id="ai-send-btn" onclick="sendAIMessage()">➤</button>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', helpDeskHTML);
});

window.toggleAIHelp = function () {
    const panel = document.getElementById('ai-help-panel');
    if (panel) panel.classList.toggle('active');
};

window.sendAIMessage = async function () {
    const input = document.getElementById('ai-msg-input');
    const msg = input.value.trim();
    if (!msg) return;

    const chatBody = document.getElementById('ai-chat-body');
    const typing = document.getElementById('ai-typing');

    // Add user msg
    const userBubble = document.createElement('div');
    userBubble.className = 'ai-msg user';
    userBubble.innerText = msg;
    chatBody.insertBefore(userBubble, typing);
    input.value = '';
    chatBody.scrollTop = chatBody.scrollHeight;

    // Check API Key
    let apiKey = getStoredGeminiApiKey();
    if (!apiKey) {
        typing.style.display = 'none';
        addBotMessage("Please set your Gemini API Key first on the Homepage or Dashboard.");
        return;
    }

    typing.style.display = 'block';
    chatBody.scrollTop = chatBody.scrollHeight;

    try {
        const promptText = `You are a helpful AI assistant for the Smart Biodata Builder web app. The app helps users build Resumes, CVs, Invoices, Proposals, Cover Letters, and more. Keep your answer concise, helpful, and friendly. Do not use markdown headers, just plain text and basic formatting. 
User: ${msg}`;

        const requestBody = {
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 500 }
        };

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
            { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestBody) }
        );

        if (!response.ok) throw new Error("API Request failed. Check your API key.");

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I couldn't generate a response.";

        // Basic markdown bold replacement for web view
        const formattedText = text.replace(/\\*\\*(.*?)\\*\\*/g, '<strong>$1</strong>');
        addBotMessage(formattedText);
    } catch (error) {
        addBotMessage("❌ Error: " + error.message);
    } finally {
        typing.style.display = 'none';
        chatBody.scrollTop = chatBody.scrollHeight;
    }
};

window.addBotMessage = function (text) {
    const chatBody = document.getElementById('ai-chat-body');
    const typing = document.getElementById('ai-typing');
    if (!chatBody || !typing) return;

    const botBubble = document.createElement('div');
    botBubble.className = 'ai-msg bot';
    botBubble.innerHTML = text.replace(/\n/g, '<br>');
    chatBody.insertBefore(botBubble, typing);
    chatBody.scrollTop = chatBody.scrollHeight;
};

// ==========================================
// GLOBAL CHILL COIN MANAGER
// ==========================================
window.getChillCoins = function () {
    const uid = window.currentUser ? window.currentUser.uid : 'anonymous';
    let coins = localStorage.getItem(`chillCoins_${uid}`);
    if (coins === null) {
        // Fallback/migrate from legacy global key
        coins = localStorage.getItem('chillCoins');
        if (coins !== null) {
            localStorage.setItem(`chillCoins_${uid}`, coins);
            localStorage.removeItem('chillCoins');
        }
    }
    
    // Migrate anonymous coins if user is logged in
    if (uid !== 'anonymous') {
        const anonCoins = localStorage.getItem('chillCoins_anonymous');
        if (anonCoins !== null && Number(anonCoins) > 0) {
            coins = Number(coins || 0) + Number(anonCoins);
            localStorage.setItem(`chillCoins_${uid}`, coins);
            localStorage.removeItem('chillCoins_anonymous');
        }
    }
    
    return Number(coins || 0);
};

window.getCoinHistory = function () {
    const uid = window.currentUser ? window.currentUser.uid : 'anonymous';
    let histStr = localStorage.getItem(`coinHistory_${uid}`);
    if (histStr === null) {
        // Fallback/migrate from legacy global key
        histStr = localStorage.getItem('coinHistory');
        if (histStr !== null) {
            localStorage.setItem(`coinHistory_${uid}`, histStr);
            localStorage.removeItem('coinHistory');
        }
    }
    
    // Migrate anonymous coin history if user is logged in
    if (uid !== 'anonymous') {
        const anonHist = localStorage.getItem('coinHistory_anonymous');
        if (anonHist !== null) {
            try {
                let anonParsed = JSON.parse(anonHist);
                let currentParsed = histStr ? JSON.parse(histStr) : [];
                // Merge histories
                let merged = currentParsed.concat(anonParsed).sort((a,b) => new Date(b.date) - new Date(a.date));
                if (merged.length > 50) merged = merged.slice(0, 50); // Keep max 50
                histStr = JSON.stringify(merged);
                localStorage.setItem(`coinHistory_${uid}`, histStr);
                localStorage.removeItem('coinHistory_anonymous');
            } catch(e) {}
        }
    }
    try {
        return JSON.parse(histStr || '[]');
    } catch (e) {
        return [];
    }
};

window.addCoinTransaction = function (amount, reason, type = 'earned') {
    const uid = window.currentUser ? window.currentUser.uid : 'anonymous';
    let currentCoins = window.getChillCoins();
    if (type === 'earned') {
        currentCoins += amount;
    } else if (type === 'used') {
        currentCoins = Math.max(0, currentCoins - amount);
    }

    localStorage.setItem(`chillCoins_${uid}`, currentCoins);

    const history = window.getCoinHistory();
    history.unshift({
        amount: amount,
        reason: reason,
        type: type, // 'earned' or 'used'
        date: new Date().toISOString()
    });

    // Keep max 50 history items
    if (history.length > 50) history.pop();

    localStorage.setItem(`coinHistory_${uid}`, JSON.stringify(history));

    // Dispatch event so UI can update globally
    window.dispatchEvent(new Event('coinBalanceChanged'));

    return currentCoins;
};

// ==========================================
// GLOBAL CONTENT MENU (3-Dots)
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    const nav = document.querySelector('header nav');
    const userWrapper = document.getElementById('userIconWrapper');
    const loginLink = document.getElementById('loginNavLink');

    if (nav && (userWrapper || loginLink)) {
        const tocContainer = document.createElement('div');
        tocContainer.className = 'content-menu-wrapper';

        const btn = document.createElement('div');
        btn.className = 'content-menu-btn';
        btn.innerHTML = '⋮';
        btn.title = 'Content Index';

        const dropdown = document.createElement('div');
        dropdown.className = 'content-dropdown';

        const header = document.createElement('div');
        header.className = 'content-dropdown-header';
        header.innerHTML = `<span>Creation Tools Index</span><span style="font-size:18px;cursor:pointer;" onclick="this.parentElement.parentElement.classList.remove('active')">×</span>`;
        dropdown.appendChild(header);

        const tools = [
            { name: "Resume Builder", url: "company.html", icon: "📄" },
            { name: "Biodata Builder", url: "marriage.html", icon: "💍" },
            { name: "CV Builder", url: "cv.html", icon: "🎓" },
            { name: "Meeting Minutes", url: "meeting-minutes.html", icon: "📝" },
            { name: "Employee Eval", url: "performance-review.html", icon: "📈" },
            { name: "Memo Generator", url: "memo.html", icon: "📄" },
            { name: "Recommendation", url: "recommendation.html", icon: "🎓" },
            { name: "Invoice", url: "invoice.html", icon: "🧾" },
            { name: "Leave Request", url: "leave-request.html", icon: "✉️" },
            { name: "Project Proposal", url: "proposal.html", icon: "🚀" },
            { name: "SOP Builder", url: "sop.html", icon: "🎓" },
            { name: "Certificate", url: "certificate.html", icon: "🏆" },
            { name: "NDA", url: "nda.html", icon: "🤝" },
            { name: "Offer Letter", url: "offer-letter.html", icon: "📝" },
            { name: "Receipt Generator", url: "receipt.html", icon: "🧾" },
            { name: "ID Card Generator", url: "id-card.html", icon: "🪪" },
            { name: "Experience Letter", url: "experience-letter.html", icon: "🏢" },
            { name: "Event Ticket", url: "event-ticket.html", icon: "🎟️" },
            { name: "Business Card", url: "business-card.html", icon: "📱" },
            { name: "AI Cover Letter", url: "cover-letter.html", icon: "✉️" },
            { name: "Resignation Letter", url: "resignation.html", icon: "✍️" },
            { name: "Thank You Email", url: "thankyou.html", icon: "🤝" },
            { name: "LinkedIn Bio", url: "linkedin-bio.html", icon: "🔗" },
            { name: "Passport Photo", url: "passport-photo.html", icon: "📸" },
            { name: "Image Compressor", url: "image-compressor.html", icon: "🗜️" }
        ];

        tools.forEach((tool, index) => {
            const a = document.createElement('a');
            a.href = '#';
            a.className = 'content-dropdown-item';
            a.onclick = function (e) {
                e.preventDefault();
                dropdown.classList.remove('active');
                if (typeof window.openProtectedPage === 'function') {
                    window.openProtectedPage(tool.url);
                } else {
                    window.location.href = tool.url;
                }
            };

            a.innerHTML = `
                <span class="content-item-num">${index + 1}.</span>
                <span class="content-item-icon">${tool.icon}</span>
                <span class="content-item-text">${tool.name}</span>
            `;
            dropdown.appendChild(a);
        });

        btn.onclick = function (e) {
            e.stopPropagation();
            dropdown.classList.toggle('active');
        };

        document.addEventListener('click', function (e) {
            if (!tocContainer.contains(e.target)) {
                dropdown.classList.remove('active');
            }
        });

        tocContainer.appendChild(btn);
        tocContainer.appendChild(dropdown);

        // Insert before user wrapper or login link
        if (userWrapper) {
            nav.insertBefore(tocContainer, userWrapper);
        } else if (loginLink) {
            nav.insertBefore(tocContainer, loginLink);
        } else {
            nav.appendChild(tocContainer);
        }
    }

    // Add Global Go Back Button (except on index.html)
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    if (currentPage !== 'index.html' && currentPage !== '') {
        const goBackBtn = document.createElement('div');
        goBackBtn.id = 'global-go-back-btn';
        goBackBtn.title = 'Go Back';
        goBackBtn.innerHTML = '&#8592;';
        goBackBtn.onclick = () => window.history.back();
        document.body.appendChild(goBackBtn);
    }
});

// ==========================================
// GLOBAL PREMIUM PAYMENT HISTORY
// ==========================================
window.getPaymentHistory = function () {
    try {
        return JSON.parse(localStorage.getItem('premiumPaymentHistory') || '[]');
    } catch (e) {
        return [];
    }
};

window.logPaymentTransaction = function (txId, mode, amount, status) {
    const history = window.getPaymentHistory();
    history.unshift({
        userId: window.currentUser ? window.currentUser.uid : 'anonymous',
        txId: txId,
        mode: mode,
        amount: amount,
        status: status,
        date: new Date().toISOString()
    });

    // Keep max 50 items
    if (history.length > 50) history.pop();

    localStorage.setItem('premiumPaymentHistory', JSON.stringify(history));
    window.dispatchEvent(new Event('paymentHistoryChanged'));
};