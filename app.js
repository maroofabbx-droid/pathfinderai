/* ================================================================
   app.js — Pathfinder-AI  |  Complete Frontend Application
   Architecture: Module pattern with clear separation of concerns
================================================================ */

"use strict";

/* ──────────────────────────────────────────
   CONSTANTS
────────────────────────────────────────── */
const KEYS = {
  USERS:   "pf_users",
  SESSION: "pf_session",
  ROLE:    "pf_role",
  PROFILE: (email) => `pf_profile_${email}`,
};

/* ──────────────────────────────────────────
   APPLICATION STATE
────────────────────────────────────────── */
const App = {
  currentPage:    "page-home",
  session:        null,   // { name, email }
  role:           null,   // 'student' | 'jobseeker'
  profile:        null,   // profile object
  activeDashNav:  null,
  chatHistory:    [],
  chatBusy:       false,
  onboardingStep: 1,
  searchQuery:    "",
};

/* ──────────────────────────────────────────
   INITIALISATION
────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
  initScrollAnimations();
  initCounterAnimations();
  initNavbarScroll();
  restoreSession();
});

function restoreSession() {
  const raw = Storage.get(KEYS.SESSION);
  if (!raw) return;
  try {
    App.session = JSON.parse(raw);
    App.role    = localStorage.getItem(KEYS.ROLE) || null;
    const profileRaw = Storage.get(KEYS.PROFILE(App.session.email));
    App.profile = profileRaw ? JSON.parse(profileRaw) : null;

    if (App.profile && App.role) {
      initDashboard();
      showPage("page-dashboard");
    } else {
      startOnboarding(App.role ? 2 : 1);
      if (App.role) {
        renderProfileForm(App.role);
        setTimeout(() => prefillProfileForm(App.profile, App.role), 30);
      }
    }
  } catch (e) {
    localStorage.removeItem(KEYS.SESSION);
  }
}

/* ──────────────────────────────────────────
   LOCAL STORAGE HELPERS
────────────────────────────────────────── */
const Storage = {
  get(key)        { try { return localStorage.getItem(key); }      catch { return null; } },
  set(key, val)   { try { localStorage.setItem(key, val); }        catch {} },
  remove(key)     { try { localStorage.removeItem(key); }          catch {} },
  getJson(key)    { try { return JSON.parse(this.get(key) || "null"); } catch { return null; } },
  setJson(key, v) { this.set(key, JSON.stringify(v)); },
};

function getUsers()       { return Storage.getJson(KEYS.USERS) || {}; }
function saveUsers(users) { Storage.setJson(KEYS.USERS, users); }

/* ──────────────────────────────────────────
   PAGE NAVIGATION
────────────────────────────────────────── */
function showPage(id) {
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  const target = document.getElementById(id);
  if (target) {
    target.classList.add("active");
    App.currentPage = id;
    window.scrollTo({ top: 0, behavior: "instant" });
  }
}

function smoothScroll(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const offset = 80;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top, behavior: "smooth" });
  closeMobileNav();
}

/* ──────────────────────────────────────────
   NAVBAR SCROLL BEHAVIOUR
────────────────────────────────────────── */
function initNavbarScroll() {
  const nav = document.getElementById("navbar");
  if (!nav) return;
  const handler = () => nav.classList.toggle("scrolled", window.scrollY > 20);
  window.addEventListener("scroll", handler, { passive: true });
}

/* ──────────────────────────────────────────
   SCROLL ANIMATIONS (INTERSECTION OBSERVER)
────────────────────────────────────────── */
function initScrollAnimations() {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
    }),
    { threshold: 0.1 }
  );
  document.querySelectorAll(".fade-in").forEach((el) => io.observe(el));
}

/* ──────────────────────────────────────────
   ANIMATED COUNTERS
────────────────────────────────────────── */
function initCounterAnimations() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        animateCounter(e.target);
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.5 });
  document.querySelectorAll(".counter").forEach((el) => io.observe(el));
}

function animateCounter(el) {
  const target  = parseInt(el.dataset.target, 10);
  const suffix  = el.dataset.suffix || "";
  const addPlus = target >= 10000;
  const duration = 1800;
  const start    = performance.now();

  const step = (now) => {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased    = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
    let value = Math.floor(eased * target);
    if (target >= 1000) {
      el.textContent = (value >= 1000 ? (value / 1000).toFixed(value < 10000 ? 1 : 0) + "K" : value) + (addPlus ? "+" : "") + suffix;
    } else {
      el.textContent = value + suffix;
    }
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ──────────────────────────────────────────
   TOAST NOTIFICATIONS
────────────────────────────────────────── */
const Toast = {
  show(msg, type = "info", title = "") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const icons = { success: "✅", error: "❌", info: "ℹ️" };
    const titles = { success: "Success", error: "Error", info: "Notice" };

    const t = document.createElement("div");
    t.className = `toast ${type}`;
    t.setAttribute("role", "alert");
    t.innerHTML = `
      <span class="toast-icon" aria-hidden="true">${icons[type]}</span>
      <div class="toast-body">
        <div class="toast-title">${title || titles[type]}</div>
        <div class="toast-msg">${msg}</div>
      </div>
      <button class="toast-close" onclick="Toast.dismiss(this.parentElement)" aria-label="Dismiss notification">×</button>`;

    container.appendChild(t);
    setTimeout(() => Toast.dismiss(t), 4000);
  },
  dismiss(el) {
    if (!el || !el.parentElement) return;
    el.classList.add("removing");
    setTimeout(() => el.remove(), 260);
  },
  success(msg, title) { this.show(msg, "success", title); },
  error(msg, title)   { this.show(msg, "error",   title); },
  info(msg, title)    { this.show(msg, "info",     title); },
};

/* ──────────────────────────────────────────
   MOBILE NAV (LANDING PAGE)
────────────────────────────────────────── */
function toggleMobileNav() {
  const menu      = document.getElementById("mobile-menu");
  const hamburger = document.getElementById("hamburger");
  const isOpen    = menu?.classList.contains("open");
  menu?.classList.toggle("open");
  hamburger?.classList.toggle("open");
  hamburger?.setAttribute("aria-expanded", String(!isOpen));
  menu?.setAttribute("aria-hidden", String(isOpen));
}
function closeMobileNav() {
  document.getElementById("mobile-menu")?.classList.remove("open");
  const h = document.getElementById("hamburger");
  h?.classList.remove("open");
  h?.setAttribute("aria-expanded", "false");
}

/* ──────────────────────────────────────────
   SIDEBAR (DASHBOARD)
────────────────────────────────────────── */
function toggleSidebar() {
  const sidebar   = document.getElementById("sidebar");
  const overlay   = document.getElementById("sidebar-overlay");
  const hamburger = document.getElementById("sidebar-hamburger");
  const isOpen    = sidebar?.classList.contains("open");
  sidebar?.classList.toggle("open");
  overlay?.classList.toggle("hidden");
  hamburger?.classList.toggle("open");
  hamburger?.setAttribute("aria-expanded", String(!isOpen));
}
function closeSidebar() {
  document.getElementById("sidebar")?.classList.remove("open");
  document.getElementById("sidebar-overlay")?.classList.add("hidden");
  const h = document.getElementById("sidebar-hamburger");
  h?.classList.remove("open");
  h?.setAttribute("aria-expanded", "false");
}

/* ──────────────────────────────────────────
   PROFILE DROPDOWN
────────────────────────────────────────── */
function toggleProfileDropdown() {
  const dd  = document.getElementById("profile-dropdown");
  const btn = document.getElementById("sidebar-user-info");
  const isOpen = !dd?.classList.contains("hidden");
  dd?.classList.toggle("hidden");
  btn?.setAttribute("aria-expanded", String(!isOpen));

  // Close when clicking outside
  if (!isOpen) {
    setTimeout(() => {
      document.addEventListener("click", closeDropdownOutside, { once: true });
    }, 0);
  }
}
function closeDropdownOutside(e) {
  const wrap = document.getElementById("sidebar-user-wrap");
  if (!wrap?.contains(e.target)) {
    document.getElementById("profile-dropdown")?.classList.add("hidden");
    document.getElementById("sidebar-user-info")?.setAttribute("aria-expanded", "false");
  }
}

/* ──────────────────────────────────────────
   PASSWORD TOGGLE (SVG version)
────────────────────────────────────────── */
function togglePass(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPassword = input.type === "password";
  input.type = isPassword ? "text" : "password";
  btn.querySelector(".eye-open")?.classList.toggle("hidden",  isPassword);
  btn.querySelector(".eye-closed")?.classList.toggle("hidden", !isPassword);
  btn.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
}

/* ──────────────────────────────────────────
   PASSWORD STRENGTH METER
────────────────────────────────────────── */
function initPasswordStrength() {
  const input = document.getElementById("signup-password");
  if (!input) return;
  input.addEventListener("input", () => {
    const val = input.value;
    const fill  = document.getElementById("pw-fill");
    const label = document.getElementById("pw-label");
    if (!fill || !label) return;

    let score = 0;
    if (val.length >= 6)  score++;
    if (val.length >= 10) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;

    const levels = [
      { pct: 0,   color: "transparent", text: "" },
      { pct: 20,  color: "#ef4444", text: "Weak" },
      { pct: 40,  color: "#f97316", text: "Fair" },
      { pct: 65,  color: "#eab308", text: "Good" },
      { pct: 85,  color: "#22c55e", text: "Strong" },
      { pct: 100, color: "#10b981", text: "Very Strong" },
    ];
    const level = levels[score] || levels[0];
    fill.style.width      = level.pct + "%";
    fill.style.background = level.color;
    label.textContent     = level.text;
  });
}

/* ──────────────────────────────────────────
   AUTH HELPERS
────────────────────────────────────────── */
function switchAuthTab(tab) {
  const loginForm  = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const tabLogin   = document.getElementById("tab-login");
  const tabSignup  = document.getElementById("tab-signup");

  if (tab === "login") {
    loginForm?.classList.remove("hidden");
    signupForm?.classList.add("hidden");
    tabLogin?.classList.add("active");
    tabSignup?.classList.remove("active");
    tabLogin?.setAttribute("aria-selected", "true");
    tabSignup?.setAttribute("aria-selected", "false");
  } else {
    loginForm?.classList.add("hidden");
    signupForm?.classList.remove("hidden");
    tabLogin?.classList.remove("active");
    tabSignup?.classList.add("active");
    tabLogin?.setAttribute("aria-selected", "false");
    tabSignup?.setAttribute("aria-selected", "true");
    initPasswordStrength();
  }
  clearAuthAlert();
}

function showAuthAlert(msg, type = "error") {
  const el = document.getElementById("auth-alert");
  if (!el) return;
  el.textContent = (type === "error" ? "⚠ " : "✓ ") + msg;
  el.className = `auth-alert ${type}`;
}
function clearAuthAlert() {
  const el = document.getElementById("auth-alert");
  if (!el) return;
  el.className  = "auth-alert hidden";
  el.textContent = "";
}

function setButtonLoading(btnId, loading) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  const text    = btn.querySelector(".btn-text");
  const spinner = btn.querySelector(".btn-spinner");
  btn.disabled  = loading;
  text?.classList.toggle("hidden", loading);
  spinner?.classList.toggle("hidden", !loading);
}

/* ──────────────────────────────────────────
   FORM VALIDATION HELPERS
────────────────────────────────────────── */
function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function showFieldError(inputId, errId, msg) {
  const input = document.getElementById(inputId);
  const err   = document.getElementById(errId);
  if (input) input.classList.add("error-state");
  if (err)   err.textContent = msg;
}
function clearFieldErrors(...ids) {
  ids.forEach((id) => {
    document.getElementById(id)?.classList.remove("error-state");
  });
  ["login-email-err","login-pass-err","signup-name-err","signup-email-err","signup-pass-err"]
    .forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = ""; });
}

/* ──────────────────────────────────────────
   SIGNUP
────────────────────────────────────────── */
function doSignup(e) {
  e.preventDefault();
  clearFieldErrors();
  clearAuthAlert();

  const name  = document.getElementById("signup-name")?.value.trim();
  const email = document.getElementById("signup-email")?.value.trim().toLowerCase();
  const pass  = document.getElementById("signup-password")?.value;

  let valid = true;
  if (!name)  { showFieldError("signup-name", "signup-name-err", "Name is required."); valid = false; }
  if (!validateEmail(email)) { showFieldError("signup-email","signup-email-err","Enter a valid email."); valid = false; }
  if (!pass || pass.length < 6) { showFieldError("signup-password","signup-pass-err","Min. 6 characters."); valid = false; }
  if (!valid) return;

  const users = getUsers();
  if (users[email]) {
    showFieldError("signup-email","signup-email-err","An account already exists with this email.");
    return;
  }

  setButtonLoading("signup-submit-btn", true);

  // Simulate async (ready for real API)
  setTimeout(() => {
    users[email] = { name, email, password: pass, createdAt: new Date().toISOString() };
    saveUsers(users);

    // Clear form
    ["signup-name","signup-email","signup-password"].forEach((id) => {
      const el = document.getElementById(id); if (el) el.value = "";
    });
    setButtonLoading("signup-submit-btn", false);
    showAuthAlert("Account created successfully! Please log in.", "success");
    setTimeout(() => switchAuthTab("login"), 1800);
  }, 600);
}

/* ──────────────────────────────────────────
   LOGIN
────────────────────────────────────────── */
function doLogin(e) {
  e.preventDefault();
  clearFieldErrors();
  clearAuthAlert();

  const email = document.getElementById("login-email")?.value.trim().toLowerCase();
  const pass  = document.getElementById("login-password")?.value;

  let valid = true;
  if (!validateEmail(email)) { showFieldError("login-email","login-email-err","Enter a valid email."); valid = false; }
  if (!pass) { showFieldError("login-password","login-pass-err","Password is required."); valid = false; }
  if (!valid) return;

  setButtonLoading("login-submit-btn", true);

  setTimeout(() => {
    const users = getUsers();
    if (!users[email] || users[email].password !== pass) {
      setButtonLoading("login-submit-btn", false);
      showAuthAlert("Invalid email or password. Please try again.");
      return;
    }

    App.session = { name: users[email].name, email };
    Storage.setJson(KEYS.SESSION, App.session);

    ["login-email","login-password"].forEach((id) => {
      const el = document.getElementById(id); if (el) el.value = "";
    });
    clearAuthAlert();
    setButtonLoading("login-submit-btn", false);

    App.role = localStorage.getItem(KEYS.ROLE);
    App.profile = Storage.getJson(KEYS.PROFILE(email));

    if (App.profile && App.role) {
      initDashboard();
      showPage("page-dashboard");
      Toast.success(`Welcome back, ${App.session.name.split(" ")[0]}!`);
    } else {
      startOnboarding(App.role ? 2 : 1);
      if (App.role) {
        renderProfileForm(App.role);
        setTimeout(() => prefillProfileForm(App.profile, App.role), 30);
      }
    }
  }, 700);
}

/* ──────────────────────────────────────────
   LOGOUT
────────────────────────────────────────── */
function doLogout() {
  const name = App.session?.name?.split(" ")[0] || "";
  App.session   = null;
  App.role      = null;
  App.profile   = null;
  App.chatHistory = [];
  Storage.remove(KEYS.SESSION);
  Storage.remove(KEYS.ROLE);
  closeSidebar();
  showPage("page-home");
  Toast.info(`See you soon, ${name}!`);
}

/* ──────────────────────────────────────────
   ONBOARDING
────────────────────────────────────────── */
function startOnboarding(step = 1) {
  showPage("page-onboarding");
  setOnboardingStep(step);
}

function setOnboardingStep(step) {
  App.onboardingStep = step;
  const roleStep    = document.getElementById("onboarding-step-role");
  const profileStep = document.getElementById("onboarding-step-profile");
  const progress    = document.getElementById("pf-progress");
  const indicator   = document.getElementById("pf-step-indicator");
  const backBtn     = document.getElementById("onboarding-back-btn");

  roleStep?.classList.toggle("hidden", step !== 1);
  profileStep?.classList.toggle("hidden", step !== 2);
  if (progress) {
    progress.style.width = step === 1 ? "50%" : "100%";
    progress.parentElement?.setAttribute("aria-valuenow", step === 1 ? "50" : "100");
  }
  if (indicator) indicator.textContent = `Step ${step} of 2`;
  backBtn?.classList.toggle("hidden", step === 1);
}

function goBackOnboarding() { setOnboardingStep(1); }

function selectRole(role) {
  App.role = role;
  Storage.set(KEYS.ROLE, role);
  renderProfileForm(role);
  setOnboardingStep(2);
}

/* ──────────────────────────────────────────
   PROFILE FORM BUILDER
────────────────────────────────────────── */
function renderProfileForm(role) {
  const titleEl    = document.getElementById("pf-title");
  const subtitleEl = document.getElementById("pf-subtitle");
  const fieldsEl   = document.getElementById("pf-fields");

  if (role === "student") {
    if (titleEl)    titleEl.textContent    = "🎓 Student Profile";
    if (subtitleEl) subtitleEl.textContent = "Help us match you with the best career paths and universities";
    if (fieldsEl)   fieldsEl.innerHTML = `
      <div class="form-grid">
        <div class="form-group">
          <label for="pf-name">Full Name <span aria-hidden="true">*</span></label>
          <input type="text" id="pf-name" placeholder="Your full name" required aria-required="true"/>
        </div>
        <div class="form-group">
          <label for="pf-age">Age <span aria-hidden="true">*</span></label>
          <input type="number" id="pf-age" placeholder="e.g. 21" min="14" max="40" required aria-required="true"/>
        </div>
        <div class="form-group full">
          <label for="pf-edu">Education Level <span aria-hidden="true">*</span></label>
          <select id="pf-edu" required aria-required="true">
            <option value="">Select level</option>
            <option>High School</option>
            <option>Diploma / Associate</option>
            <option>Bachelor's Degree</option>
            <option>Master's Degree</option>
            <option>PhD</option>
          </select>
        </div>
        <div class="form-group full">
          <label for="pf-skills">Current Skills <span aria-hidden="true">*</span> <span style="color:var(--text-subtle);text-transform:none;font-weight:400;">(comma separated)</span></label>
          <input type="text" id="pf-skills" placeholder="e.g. Python, Communication, Design, Problem Solving" required aria-required="true"/>
        </div>
        <div class="form-group full">
          <label for="pf-interests">Interests <span style="color:var(--text-subtle);text-transform:none;font-weight:400;">(comma separated)</span></label>
          <input type="text" id="pf-interests" placeholder="e.g. Technology, Healthcare, Art, Business"/>
        </div>
        <div class="form-group full">
          <label for="pf-goals">Career Goals</label>
          <textarea id="pf-goals" placeholder="Describe what you want to achieve in your career in 2–5 years..."></textarea>
        </div>
        <div class="form-group full">
          <label for="pf-country">Preferred Country for Study</label>
          <select id="pf-country">
            <option value="">Select country (optional)</option>
            <option>Pakistan</option><option>United States</option>
            <option>United Kingdom</option><option>Canada</option>
            <option>Australia</option><option>Germany</option>
            <option>UAE</option><option>Other</option>
          </select>
        </div>
      </div>`;
  } else {
    if (titleEl)    titleEl.textContent    = "💼 Job Seeker Profile";
    if (subtitleEl) subtitleEl.textContent = "Tell us about your experience so we can match you with the right jobs";
    if (fieldsEl)   fieldsEl.innerHTML = `
      <div class="form-grid">
        <div class="form-group">
          <label for="pf-name">Full Name <span aria-hidden="true">*</span></label>
          <input type="text" id="pf-name" placeholder="Your full name" required aria-required="true"/>
        </div>
        <div class="form-group">
          <label for="pf-age">Age <span aria-hidden="true">*</span></label>
          <input type="number" id="pf-age" placeholder="e.g. 28" min="18" max="70" required aria-required="true"/>
        </div>
        <div class="form-group full">
          <label for="pf-edu">Education Level <span aria-hidden="true">*</span></label>
          <select id="pf-edu" required aria-required="true">
            <option value="">Select level</option>
            <option>High School</option><option>Diploma / Associate</option>
            <option>Bachelor's Degree</option><option>Master's Degree</option><option>PhD</option>
          </select>
        </div>
        <div class="form-group full">
          <label for="pf-exp">Experience Level <span aria-hidden="true">*</span></label>
          <select id="pf-exp" required aria-required="true">
            <option value="">Select level</option>
            <option>Fresher (0–1 years)</option><option>Junior (1–3 years)</option>
            <option>Mid-level (3–6 years)</option><option>Senior (6+ years)</option>
          </select>
        </div>
        <div class="form-group full">
          <label for="pf-skills">Skills <span aria-hidden="true">*</span> <span style="color:var(--text-subtle);text-transform:none;font-weight:400;">(comma separated)</span></label>
          <input type="text" id="pf-skills" placeholder="e.g. React, Project Management, Data Analysis, SQL" required aria-required="true"/>
        </div>
        <div class="form-group full">
          <label for="pf-role">Desired Job Role <span aria-hidden="true">*</span></label>
          <input type="text" id="pf-role" placeholder="e.g. Frontend Developer, Product Manager, Data Scientist" required aria-required="true"/>
        </div>
        <div class="form-group full">
          <label for="pf-industry">Preferred Industry</label>
          <select id="pf-industry">
            <option value="">Select industry</option>
            <option>Technology</option><option>Finance</option><option>Healthcare</option>
            <option>Education</option><option>Marketing</option>
            <option>Design / Creative</option><option>Engineering</option><option>Other</option>
          </select>
        </div>
        <div class="form-group full">
          <label for="pf-location">Location / City</label>
          <input type="text" id="pf-location" placeholder="e.g. Karachi, London, Remote"/>
        </div>
        <div class="form-group full">
          <label>Upload CV (PDF)</label>
          <label class="form-file-label">
            <span class="file-icon" aria-hidden="true">📄</span>
            <span id="cv-file-name">Click to select your CV (PDF only)</span>
            <input type="file" id="pf-cv" accept=".pdf" onchange="updateFileName(this)" aria-label="Upload CV PDF"/>
          </label>
        </div>
      </div>`;
  }
}

function updateFileName(input) {
  const label = document.getElementById("cv-file-name");
  if (input.files?.[0] && label) {
    label.textContent = "✓ " + input.files[0].name;
    label.style.color = "var(--accent3)";
  }
}

function saveProfile(e) {
  e.preventDefault();
  const name   = document.getElementById("pf-name")?.value.trim();
  const age    = document.getElementById("pf-age")?.value;
  const skills = document.getElementById("pf-skills")?.value.trim();

  if (!name || !age || !skills) {
    Toast.error("Please fill in all required fields (marked with *).");
    return;
  }

  const role = App.role;
  const data = { name, age, skills, role };

  if (role === "student") {
    data.education = document.getElementById("pf-edu")?.value;
    data.interests = document.getElementById("pf-interests")?.value;
    data.goals     = document.getElementById("pf-goals")?.value;
    data.country   = document.getElementById("pf-country")?.value;
  } else {
    data.education = document.getElementById("pf-edu")?.value;
    data.experience= document.getElementById("pf-exp")?.value;
    data.jobRole   = document.getElementById("pf-role")?.value;
    data.industry  = document.getElementById("pf-industry")?.value;
    data.location  = document.getElementById("pf-location")?.value;
  }

  const submitBtn = document.getElementById("pf-submit");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.querySelector(".btn-text")?.classList.add("hidden");
    submitBtn.querySelector(".btn-spinner")?.classList.remove("hidden");
  }

  App.profile = data;
  Storage.setJson(KEYS.PROFILE(App.session.email), data);

  setTimeout(() => {
    initDashboard();
    showPage("page-dashboard");
    Toast.success("Profile saved! Your dashboard is ready.");
  }, 600);
}

/* ──────────────────────────────────────────
   DASHBOARD INITIALISATION
────────────────────────────────────────── */
function initDashboard() {
  const p    = App.profile;
  const name = p?.name || App.session?.name || "User";

  // Sidebar user info
  setEl("user-av-initial",   name[0].toUpperCase());
  setEl("user-display-name", name);
  setEl("user-role-tag",     App.role === "student" ? "🎓 Student" : "💼 Job Seeker");

  // Build sidebar nav
  const navItems = App.role === "student" ? STUDENT_NAV : JOBSEEKER_NAV;
  const navEl    = document.getElementById("sidebar-nav-items");
  if (navEl) {
    navEl.innerHTML = navItems.map((item) =>
      `<button class="sidebar-nav-item" id="snav-${item.id}"
        onclick="loadDashSection('${item.id}')"
        aria-label="${item.label}">
        <span class="nav-icon" aria-hidden="true">${item.icon}</span>
        ${item.label}
      </button>`
    ).join("");
  }

  loadDashSection("overview");
}

const STUDENT_NAV = [
  { id: "overview",     icon: "📊", label: "Dashboard" },
  { id: "careers",      icon: "🎯", label: "Career Recommendations" },
  { id: "roadmap",      icon: "🗺️", label: "Career Roadmap" },
  { id: "degrees",      icon: "🎓", label: "Degree Recommendations" },
  { id: "universities", icon: "🏛️", label: "University Finder" },
  { id: "ai",           icon: "🤖", label: "AI Advisor" },
  { id: "profile",      icon: "👤", label: "My Profile" },
];
const JOBSEEKER_NAV = [
  { id: "overview",  icon: "📊", label: "Dashboard" },
  { id: "matching",  icon: "💼", label: "Job Matching" },
  { id: "linkedin",  icon: "🔗", label: "LinkedIn Jobs" },
  { id: "local",     icon: "📍", label: "Local Jobs" },
  { id: "remote",    icon: "🌍", label: "Remote Jobs" },
  { id: "resume",    icon: "📄", label: "Resume Analyzer" },
  { id: "roadmap",   icon: "🗺️", label: "Career Roadmap" },
  { id: "ai",        icon: "🤖", label: "AI Advisor" },
  { id: "profile",   icon: "👤", label: "My Profile" },
];

/* ──────────────────────────────────────────
   LOAD DASHBOARD SECTION
────────────────────────────────────────── */
function loadDashSection(sectionId) {
  App.activeDashNav = sectionId;
  closeSidebar();

  // Active nav state
  document.querySelectorAll(".sidebar-nav-item").forEach((btn) => btn.classList.remove("active"));
  document.getElementById("snav-" + sectionId)?.classList.add("active");

  const p    = App.profile;
  const role = App.role;

  const TITLES = {
    overview:     "Dashboard",
    careers:      "Career Recommendations",
    roadmap:      "Career Roadmap",
    degrees:      "Degree Recommendations",
    universities: "University Finder",
    matching:     "Job Matching",
    linkedin:     "LinkedIn Jobs",
    local:        "Local Jobs",
    remote:       "Remote Jobs",
    resume:       "Resume Analyzer",
    ai:           "AI Career Advisor",
    profile:      "My Profile",
  };
  const firstName = (p?.name || App.session?.name || "there").split(" ")[0];
  const SUBS = {
    overview:     `Good day, ${firstName}! Here's your personalized overview.`,
    careers:      "AI-curated career paths matched to your skills and interests.",
    roadmap:      "Your step-by-step personalized career roadmap.",
    degrees:      "Degree programs matched to your career goals.",
    universities: "Top universities based on your preferred country and goals.",
    matching:     "Jobs matched precisely to your skills and experience.",
    linkedin:     "Curated LinkedIn opportunities for your target role.",
    local:        `Job listings near ${p?.location || "your area"}.`,
    remote:       "Remote-first roles from top global companies.",
    resume:       "Upload your CV for AI-powered analysis and feedback.",
    ai:           "Chat with your personal AI career advisor — powered by Claude.",
    profile:      "Your profile information and settings.",
  };

  setEl("dash-page-title", TITLES[sectionId] || sectionId);
  setEl("dash-page-sub",   SUBS[sectionId]   || "");

  // Show search bar on searchable sections
  const searchable = ["matching","linkedin","local","remote","careers"];
  const searchBar  = document.getElementById("topbar-search");
  if (searchBar) searchBar.style.display = searchable.includes(sectionId) ? "flex" : "none";

  const content = document.getElementById("dash-content-area");
  if (!content) return;

  // Show loading skeleton briefly for realism
  content.innerHTML = renderSkeleton();

  setTimeout(() => {
    switch (sectionId) {
      case "overview":     content.innerHTML = role === "student" ? renderStudentOverview(p) : renderJobseekerOverview(p); setTimeout(animateProgress, 80); break;
      case "careers":      content.innerHTML = renderCareerRec(p);   break;
      case "roadmap":      content.innerHTML = renderRoadmap(p, role); break;
      case "degrees":      content.innerHTML = renderDegreeRec(p);   break;
      case "universities": content.innerHTML = renderUniversities(p); break;
      case "matching":     content.innerHTML = renderJobMatching(p);  break;
      case "linkedin":     content.innerHTML = renderLinkedIn(p);     break;
      case "local":        content.innerHTML = renderLocalJobs(p);    break;
      case "remote":       content.innerHTML = renderRemoteJobs(p);   break;
      case "resume":       content.innerHTML = renderResumeAnalyzer(); break;
      case "ai":           content.innerHTML = renderAIChat(); initChat(); break;
      case "profile":      content.innerHTML = renderProfileView(p, role); break;
      default:             content.innerHTML = renderEmptyState("🔍","Page not found","This section doesn't exist.");
    }
  }, 200);
}

function renderSkeleton() {
  return `
    <div class="dash-stats">
      ${[1,2,3,4].map(() => `<div class="skeleton skeleton-card" style="height:100px;"></div>`).join("")}
    </div>
    <div class="skeleton skeleton-title"></div>
    ${[1,2,3].map(() => `<div class="skeleton skeleton-text"></div>`).join("")}`;
}

/* ──────────────────────────────────────────
   SECTION RENDERERS
────────────────────────────────────────── */

/* STUDENT OVERVIEW */
function renderStudentOverview(p) {
  const skills = parseSkills(p?.skills);
  return `
    <div class="dash-stats">
      ${statCard("⚡", skills.length,  "purple", "Skills Listed")}
      ${statCard("🎯", "5",            "green",  "Careers Matched")}
      ${statCard("🏛️", "12",           "pink",   "Universities Found")}
      ${statCard("📚", "8",            "blue",   "Degrees Matched")}
    </div>
    <div class="dash-section">
      <div class="dash-section-title">Your Skills <span class="badge">${skills.length} total</span></div>
      <div class="skill-chips">${skills.map((s) => `<div class="skill-chip">${escapeHtml(s)}</div>`).join("")}</div>
    </div>
    <div class="dash-section">
      <div class="dash-section-title">Learning Progress</div>
      ${progressBar("Communication",   72)}
      ${progressBar("Technical Skills",58)}
      ${progressBar("Problem Solving", 84)}
      ${progressBar("Leadership",      45)}
      ${progressBar("Research",        65)}
    </div>
    <div class="dash-section">
      <div class="dash-section-title">Quick Actions</div>
      <div class="cards-grid">
        ${quickActionCard("🎯","View Career Paths",  "See AI-matched careers for your profile",  "careers")}
        ${quickActionCard("🗺️","Career Roadmap",     "Your step-by-step path forward",           "roadmap")}
        ${quickActionCard("🏛️","Find Universities",  "Local & global university recommendations", "universities")}
        ${quickActionCard("🤖","Ask AI Advisor",     "Get personalized guidance instantly",       "ai")}
      </div>
    </div>`;
}

/* JOBSEEKER OVERVIEW */
function renderJobseekerOverview(p) {
  const skills = parseSkills(p?.skills);
  return `
    <div class="dash-stats">
      ${statCard("📬", "24",    "purple", "Jobs Matched")}
      ${statCard("👁️", "9",     "green",  "Profile Views")}
      ${statCard("💬", "4",     "pink",   "Interviews")}
      ${statCard("🎯", "92%",   "blue",   "Match Rate")}
    </div>
    <div class="dash-section">
      <div class="dash-section-title">Application Pipeline</div>
      ${progressBar("Applications Sent", 100)}
      ${progressBar("Shortlisted",        42)}
      ${progressBar("Interview Stage",    18)}
      ${progressBar("Offer Stage",         7)}
    </div>
    <div class="dash-section">
      <div class="dash-section-title">Your Skills <span class="badge">${skills.length} listed</span></div>
      <div class="skill-chips">${skills.map((s) => `<div class="skill-chip">${escapeHtml(s)}</div>`).join("")}</div>
    </div>
    <div class="dash-section">
      <div class="dash-section-title">Quick Actions</div>
      <div class="cards-grid">
        ${quickActionCard("💼","Browse Matched Jobs",  "Jobs calibrated to your skills",     "matching")}
        ${quickActionCard("🌍","Remote Opportunities", "Work from anywhere roles",            "remote")}
        ${quickActionCard("📄","Resume Analyzer",      "Get AI feedback on your CV",          "resume")}
        ${quickActionCard("🤖","Ask AI Advisor",       "Interview tips and career guidance",  "ai")}
      </div>
    </div>`;
}

/* CAREER RECOMMENDATIONS */
function renderCareerRec(p) {
  const careers = [
    { title:"Software Engineer",      match:"96%", icon:"💻", desc:"Design, build, and maintain software systems. Strong alignment with technical skills on your profile.", tags:["Coding","Problem Solving","Teamwork"] },
    { title:"Data Scientist",         match:"89%", icon:"📊", desc:"Extract insights from data using ML and statistics. Great fit if you enjoy analytical thinking and research.", tags:["Analytics","Python","Statistics"] },
    { title:"UX/UI Designer",         match:"78%", icon:"🎨", desc:"Create intuitive, beautiful digital experiences. Ideal if you combine creativity with user empathy.", tags:["Creativity","Figma","Empathy"] },
    { title:"Product Manager",        match:"72%", icon:"🗺️", desc:"Lead product strategy and roadmap. Perfect blend of tech, business, and communication skills.", tags:["Strategy","Communication","Agile"] },
    { title:"Cybersecurity Analyst",  match:"65%", icon:"🔒", desc:"Protect systems from digital threats. Growing field with high demand and excellent compensation.", tags:["Security","Networking","Analysis"] },
    { title:"Cloud Solutions Architect", match:"60%", icon:"☁️", desc:"Design and manage cloud infrastructure at scale. AWS/Azure expertise opens global opportunities.", tags:["AWS","Architecture","DevOps"] },
  ];
  return `
    <div class="cards-grid">
      ${careers.map((c) => `
        <div class="content-card">
          <div style="font-size:2rem;margin-bottom:12px;">${c.icon}</div>
          <div class="match-badge">✓ ${c.match} Match</div>
          <h4>${c.title}</h4>
          <p>${c.desc}</p>
          <div class="skill-chips" style="margin-top:14px;">
            ${c.tags.map((t) => `<div class="skill-chip" style="font-size:.72rem;padding:3px 10px;">${t}</div>`).join("")}
          </div>
        </div>`).join("")}
    </div>
    <div class="dash-section" style="margin-top:32px;">
      <div class="dash-section-title">Skill Gap Analysis</div>
      <div class="info-banner purple" style="margin-bottom:18px;">
        💡 These are skills recommended for your top matched careers. Focus on the top 1–2 for maximum impact.
      </div>
      ${[
        { icon:"📘", title:"Python Programming",  desc:"Recommended for 3 of your matched careers. Consider Coursera's Python for Everybody." },
        { icon:"🎤", title:"Public Speaking",      desc:"Boosts your Product Manager match rate. Try Toastmasters or LinkedIn Learning." },
        { icon:"📐", title:"System Design",        desc:"Critical for Software Engineer roles. Study Grokking the System Design Interview." },
        { icon:"☁️", title:"Cloud Basics (AWS)",  desc:"Opens roles in DevOps and architecture. AWS Cloud Practitioner is the entry cert." },
      ].map((r) => `
        <div class="resource-item">
          <span class="resource-icon">${r.icon}</span>
          <div><h4>${r.title}</h4><p>${r.desc}</p></div>
        </div>`).join("")}
    </div>`;
}

/* CAREER ROADMAP */
function renderRoadmap(p, role) {
  const isStudent = role === "student";
  const steps = isStudent ? [
    { title:"Identify Your Strengths",          status:"completed", desc:"Complete your profile and skills assessment. Understanding your starting point is the foundation." },
    { title:"Learn Core Technical Skills",       status:"completed", desc:"Focus on the top 2 skills for your target career. Build something visible — a project, portfolio, or GitHub profile." },
    { title:"Build Your First Portfolio Project",status:"current",  desc:"Apply your skills in a real project. This is what gets you interviews. Don't wait until you feel \"ready\"." },
    { title:"Apply to Internships / Entry Roles",status:"next",     desc:"Start applying even if you don't meet 100% of requirements. 70% match is enough to apply." },
    { title:"Network & Grow",                    status:"next",     desc:"LinkedIn, local meetups, open source contributions. Your network is your net worth." },
    { title:"Land Your First Role",              status:"next",     desc:"The job offer is the beginning, not the goal. Stay curious and keep building." },
  ] : [
    { title:"Polish Your Resume & LinkedIn",     status:"completed", desc:"Your resume is your first impression. Tailor it to the role. Quantify every bullet point." },
    { title:"Define Your Target Role & Company", status:"completed", desc:"Be specific. Spray-and-pray applications have a 0.5% reply rate. Targeted applications get 10x more results." },
    { title:"Build Skill Gaps",                  status:"current",  desc:"Identify the top 3 skills in job descriptions you're targeting. Learn them one by one." },
    { title:"Apply with a System",               status:"next",     desc:"5 quality applications per week + 2 outreach messages to people at target companies." },
    { title:"Prepare for Interviews",            status:"next",     desc:"Practice STAR stories, company research, and role-specific technical questions." },
    { title:"Negotiate & Accept an Offer",       status:"next",     desc:"Always counter. The first offer is rarely the best offer." },
  ];

  const statusLabel = { completed:"✓ Done", current:"⚡ In Progress", next:"Upcoming" };
  const badgeClass  = { completed:"badge-done", current:"badge-active", next:"badge-next" };

  return `
    <div class="info-banner purple" style="margin-bottom:28px;">
      🗺️ This roadmap is personalized based on your profile. Mark steps as complete as you progress.
    </div>
    <div class="roadmap-timeline">
      ${steps.map((s) => `
        <div class="roadmap-step ${s.status}">
          <div class="roadmap-step-header">
            <div class="roadmap-step-title">${s.title}</div>
            <span class="roadmap-step-badge ${badgeClass[s.status]}">${statusLabel[s.status]}</span>
          </div>
          <p>${s.desc}</p>
        </div>`).join("")}
    </div>`;
}

/* DEGREE RECOMMENDATIONS */
function renderDegreeRec(p) {
  const degrees = [
    { field:"Computer Science",                 icon:"💻", level:"Bachelor's / Master's", desc:"Foundational degree covering algorithms, systems, and software engineering. Opens doors to most tech careers.", match:"95%" },
    { field:"Data Science & Analytics",         icon:"📊", level:"Bachelor's / Master's", desc:"Specialised program combining statistics, programming, and machine learning for data-driven roles.", match:"88%" },
    { field:"Business Administration (MBA)",    icon:"📋", level:"Master's",              desc:"Ideal for transitioning into product management, strategy, or entrepreneurship after a technical degree.", match:"74%" },
    { field:"Design & Human-Computer Interaction", icon:"🎨", level:"Bachelor's / Master's", desc:"Focus on user experience research, interaction design, and visual communication.", match:"70%" },
    { field:"Cybersecurity",                    icon:"🔒", level:"Bachelor's / Certificate", desc:"Specialized degree in network security, ethical hacking, and digital forensics.", match:"65%" },
    { field:"Electrical Engineering",           icon:"⚡", level:"Bachelor's",             desc:"Bridges hardware and software. Strong base for embedded systems, IoT, and robotics.", match:"60%" },
  ];
  return `
    <div class="cards-grid">
      ${degrees.map((d) => `
        <div class="content-card">
          <div style="font-size:2rem;margin-bottom:12px;">${d.icon}</div>
          <div class="match-badge">✓ ${d.match} Match</div>
          <h4>${d.field}</h4>
          <p style="color:var(--accent);font-size:.78rem;font-weight:600;margin-bottom:8px;">${d.level}</p>
          <p>${d.desc}</p>
        </div>`).join("")}
    </div>`;
}

/* UNIVERSITIES */
function renderUniversities(p) {
  const local = [
    { name:"NUST – National University of Sciences & Technology", loc:"Islamabad, Pakistan",     rank:"#1 Pakistan",  icon:"🏛️", focus:"Engineering, CS, Business" },
    { name:"LUMS – Lahore University of Management Sciences",     loc:"Lahore, Pakistan",         rank:"#2 Pakistan",  icon:"🎓", focus:"Management, CS, Law" },
    { name:"FAST NUCES",                                           loc:"Multiple Cities, Pakistan", rank:"Top 5 Pakistan",icon:"🏫", focus:"Computer Science, Electrical Eng." },
  ];
  const global = [
    { name:"Massachusetts Institute of Technology (MIT)", loc:"Cambridge, USA",     rank:"#1 World (QS 2025)",icon:"🇺🇸", focus:"STEM, Engineering, AI" },
    { name:"University of Toronto",                       loc:"Toronto, Canada",    rank:"#21 World",         icon:"🇨🇦", focus:"CS, Medicine, Research" },
    { name:"University of Melbourne",                     loc:"Melbourne, Australia",rank:"#33 World",        icon:"🇦🇺", focus:"Business, Engineering, Law" },
    { name:"Technical University of Munich",              loc:"Munich, Germany",    rank:"#37 World",         icon:"🇩🇪", focus:"Engineering, CS, Science" },
    { name:"University College London (UCL)",             loc:"London, UK",         rank:"#9 World",          icon:"🇬🇧", focus:"Social Sciences, Engineering" },
    { name:"National University of Singapore",            loc:"Singapore",          rank:"#8 World",          icon:"🇸🇬", focus:"Business, CS, Architecture" },
  ];
  const uniCard = (u) => `
    <div class="job-card">
      <div class="job-card-left">
        <div class="job-company-row">${u.icon} ${u.rank}</div>
        <h4>${u.name}</h4>
        <p class="job-card-desc">📍 ${u.loc} &nbsp;·&nbsp; ${u.focus}</p>
      </div>
      <button class="job-apply-btn" onclick="Toast.info('Visit the university website for admissions info.', '${u.name.substring(0,30)}')">Learn More</button>
    </div>`;

  return `
    <div class="dash-section">
      <div class="dash-section-title">🇵🇰 Local Universities</div>
      <div class="job-cards">${local.map(uniCard).join("")}</div>
    </div>
    <div class="dash-section">
      <div class="dash-section-title">🌍 Global Universities</div>
      <div class="job-cards">${global.map(uniCard).join("")}</div>
    </div>`;
}

/* JOB MATCHING */
function renderJobMatching(p) {
  const jobs = [
    { company:"Google",    role:"Frontend Engineer",  match:"97%", desc:"Build next-gen web experiences at scale.",             tags:["React","TypeScript","Remote"] },
    { company:"Microsoft", role:"Product Manager",    match:"91%", desc:"Drive product strategy for Azure cloud platform.",      tags:["Agile","Strategy","Hybrid"] },
    { company:"Amazon",    role:"Data Analyst",       match:"88%", desc:"Deliver actionable insights from massive datasets.",    tags:["SQL","Python","Full-time"] },
    { company:"Meta",      role:"UX Designer",        match:"82%", desc:"Design seamless experiences for 3B+ users.",            tags:["Figma","Research","Remote"] },
    { company:"Stripe",    role:"Backend Developer",  match:"79%", desc:"Build robust payment infrastructure APIs.",             tags:["Node.js","APIs","Full-time"] },
    { company:"Notion",    role:"Growth Marketer",    match:"74%", desc:"Drive user acquisition through creative campaigns.",    tags:["SEO","Analytics","Remote"] },
  ];
  return `
    <div class="job-cards">
      ${jobs.map((j) => `
        <div class="job-card">
          <div class="job-card-left">
            <div class="job-company-row">🏢 ${j.company} &nbsp;<span class="match-badge" style="font-size:.68rem;">${j.match}</span></div>
            <h4>${j.role}</h4>
            <p class="job-card-desc">${j.desc}</p>
            <div class="job-tags">${j.tags.map((t) => `<span class="job-tag">${t}</span>`).join("")}</div>
          </div>
          <button class="job-apply-btn" onclick="applyToJob('${j.role}','${j.company}')">Apply Now</button>
        </div>`).join("")}
    </div>`;
}

/* LINKEDIN JOBS */
function renderLinkedIn(p) {
  const links = [
    { title:"Software Engineer at Spotify",      loc:"Remote — Worldwide",   type:"Full-time" },
    { title:"Frontend Developer at Airbnb",      loc:"San Francisco, CA",    type:"Hybrid" },
    { title:"Data Scientist at Netflix",          loc:"Los Angeles, CA",      type:"Full-time" },
    { title:"Product Designer at Figma",          loc:"Remote — US Only",     type:"Contract" },
    { title:"Marketing Lead at Notion",           loc:"New York, NY",         type:"Full-time" },
    { title:"Backend Engineer at Stripe",         loc:"Remote — Worldwide",   type:"Full-time" },
    { title:"ML Engineer at OpenAI",              loc:"San Francisco, CA",    type:"Full-time" },
  ];
  return `
    <div class="info-banner blue" style="margin-bottom:20px;">
      🔗 These listings are curated from LinkedIn based on your profile. Click to view the full job posting.
    </div>
    <div style="display:flex;flex-direction:column;gap:12px;">
      ${links.map((l) => `
        <div class="li-card">
          <div class="li-logo" aria-hidden="true">in</div>
          <div>
            <h4>${l.title}</h4>
            <p>📍 ${l.loc} &nbsp;·&nbsp; ${l.type}</p>
          </div>
          <a href="https://linkedin.com/jobs" target="_blank" rel="noopener noreferrer">View on LinkedIn →</a>
        </div>`).join("")}
    </div>`;
}

/* LOCAL JOBS */
function renderLocalJobs(p) {
  const location = p?.location || "your city";
  const jobs = [
    { company:"Systems Ltd",                  role:"Junior Developer",         loc:"Karachi",    type:"Full-time", tags:["Java","Spring Boot"] },
    { company:"Netsol Technologies",          role:"Business Analyst",         loc:"Lahore",     type:"Full-time", tags:["Excel","SQL","Finance"] },
    { company:"Arpatech",                     role:"React Developer",          loc:"Karachi",    type:"Hybrid",    tags:["React","Redux","TypeScript"] },
    { company:"TPS Pakistan",                 role:"Database Administrator",   loc:"Karachi",    type:"Full-time", tags:["Oracle","SQL","DBA"] },
    { company:"Inbox Business Technologies", role:"Cloud Engineer",           loc:"Islamabad",  type:"Full-time", tags:["AWS","Azure","DevOps"] },
  ];
  return `
    <div class="dash-section">
      <div class="dash-section-title">📍 Opportunities near ${escapeHtml(location)}</div>
      <div class="job-cards">
        ${jobs.map((j) => `
          <div class="job-card">
            <div class="job-card-left">
              <div class="job-company-row">🏢 ${j.company}</div>
              <h4>${j.role}</h4>
              <p class="job-card-desc">📍 ${j.loc} &nbsp;·&nbsp; ${j.type}</p>
              <div class="job-tags">${j.tags.map((t) => `<span class="job-tag">${t}</span>`).join("")}</div>
            </div>
            <button class="job-apply-btn" onclick="applyToJob('${j.role}','${j.company}')">Apply →</button>
          </div>`).join("")}
      </div>
    </div>`;
}

/* REMOTE JOBS */
function renderRemoteJobs(p) {
  const jobs = [
    { company:"Toptal",      role:"Remote Fullstack Developer", pay:"$80–120K/yr", tags:["Node.js","React","Remote-First"] },
    { company:"GitLab",      role:"Remote DevOps Engineer",     pay:"$90–130K/yr", tags:["CI/CD","Kubernetes","Remote-First"] },
    { company:"Automattic",  role:"Remote PHP Developer",       pay:"$70–100K/yr", tags:["PHP","WordPress","Remote-First"] },
    { company:"Zapier",      role:"Remote Product Designer",    pay:"$85–115K/yr", tags:["Figma","UX","Remote-First"] },
    { company:"Buffer",      role:"Remote Marketing Manager",   pay:"$65–90K/yr",  tags:["Content","SEO","Remote-First"] },
    { company:"Doist",       role:"Remote iOS Developer",       pay:"$80–110K/yr", tags:["Swift","iOS","Remote-First"] },
  ];
  return `
    <div class="info-banner green" style="margin-bottom:22px;">
      🌍 These are remote-first companies known for strong remote work culture and competitive compensation.
    </div>
    <div class="job-cards">
      ${jobs.map((j) => `
        <div class="job-card">
          <div class="job-card-left">
            <div class="job-company-row">🏢 ${j.company} &nbsp;<span class="job-tag" style="color:var(--accent3);border-color:rgba(62,232,139,.3);background:rgba(62,232,139,.07);">🌍 Remote</span></div>
            <h4>${j.role}</h4>
            <p class="job-card-desc">💰 ${j.pay}</p>
            <div class="job-tags">${j.tags.map((t) => `<span class="job-tag">${t}</span>`).join("")}</div>
          </div>
          <button class="job-apply-btn" onclick="applyToJob('${j.role}','${j.company}')">Apply →</button>
        </div>`).join("")}
    </div>`;
}

/* RESUME ANALYZER */
function renderResumeAnalyzer() {
  return `
    <div class="resume-upload-zone" id="resume-drop-zone"
      ondragover="handleDragOver(event)" ondragleave="handleDragLeave(event)" ondrop="handleDrop(event)">
      <input type="file" accept=".pdf,.doc,.docx" onchange="analyzeResume(this)" aria-label="Upload resume for analysis"/>
      <span class="upload-icon" aria-hidden="true">📄</span>
      <div class="upload-title">Drop your resume here or click to upload</div>
      <p class="upload-sub" style="margin-top:8px;">Supports PDF, DOC, DOCX · Max 5MB</p>
    </div>
    <div id="resume-analysis-result" class="hidden"></div>`;
}

function handleDragOver(e) {
  e.preventDefault();
  document.getElementById("resume-drop-zone")?.classList.add("drag-over");
}
function handleDragLeave() {
  document.getElementById("resume-drop-zone")?.classList.remove("drag-over");
}
function handleDrop(e) {
  e.preventDefault();
  handleDragLeave();
  const file = e.dataTransfer?.files?.[0];
  if (file) simulateResumeAnalysis(file.name);
}
function analyzeResume(input) {
  if (input.files?.[0]) simulateResumeAnalysis(input.files[0].name);
}
function simulateResumeAnalysis(fileName) {
  const zone   = document.getElementById("resume-drop-zone");
  const result = document.getElementById("resume-analysis-result");
  if (zone)   { zone.innerHTML = `<span class="upload-icon">⏳</span><div class="upload-title">Analyzing ${escapeHtml(fileName)}...</div>`; }

  setTimeout(() => {
    if (zone)   zone.style.display = "none";
    if (result) {
      result.classList.remove("hidden");
      result.innerHTML = `
        <div class="resume-result">
          <div class="resume-score">
            <div class="score-circle"><span>78</span></div>
            <div class="score-info">
              <h3>Resume Score: 78/100</h3>
              <p>Good foundation — a few key improvements will push this to 90+</p>
            </div>
          </div>
          ${[
            { icon:"✅", title:"Strong Skills Section",        desc:"Your technical skills are clearly listed and well-organized." },
            { icon:"✅", title:"Good Format",                  desc:"Clean, readable layout with consistent spacing." },
            { icon:"⚠️", title:"Add Quantifiable Metrics",    desc:"Convert bullets like 'improved performance' to '40% faster load time'. Numbers stand out." },
            { icon:"⚠️", title:"Missing Summary Statement",   desc:"Add a 2-line professional summary at the top tailored to your target role." },
            { icon:"❌", title:"Weak Action Verbs",           desc:"Replace 'helped with' and 'worked on' with 'Led', 'Built', 'Shipped', 'Reduced'." },
          ].map((item) => `
            <div class="resource-item">
              <span class="resource-icon">${item.icon}</span>
              <div><h4>${item.title}</h4><p>${item.desc}</p></div>
            </div>`).join("")}
        </div>`;
      Toast.success("Resume analysis complete!", "Resume Analyzer");
    }
  }, 2200);
}

/* AI CHAT */
function renderAIChat() {
  const suggestions = App.role === "student"
    ? ["How do I choose a career?", "What skills should I learn?", "How do I find internships?", "Best universities for CS?"]
    : ["How do I improve my resume?", "Interview tips for my role", "How to negotiate salary?", "Find remote jobs faster"];

  return `
    <div class="chat-wrap">
      <div class="chat-header">
        <div class="chat-header-av" aria-hidden="true">🤖</div>
        <div class="chat-header-text">
          <div class="chat-header-name">Pathfinder AI</div>
          <div class="chat-header-status"><span class="chat-status-dot" aria-hidden="true"></span> Online</div>
        </div>
      </div>
      <div class="chat-msgs" id="chat-msgs" role="log" aria-live="polite" aria-label="Chat messages">
        <div class="chat-msg bot">
          <div class="bot-label">Pathfinder AI</div>
          👋 Hello! I'm your personal AI career advisor. Ask me anything about career paths, skills to build, interview prep, resume tips, or job search strategies!
        </div>
      </div>
      <div class="chat-suggestions" id="chat-suggestions">
        ${suggestions.map((s) => `<button class="chat-sug" onclick="sendChatSuggestion(this)">${escapeHtml(s)}</button>`).join("")}
      </div>
      <div class="chat-input-bar">
        <input class="chat-text-input" id="chat-input"
          placeholder="Ask me anything about your career..."
          aria-label="Type your message"
          onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendChat();}"/>
        <button class="chat-send-btn" id="chat-send-btn" onclick="sendChat()" title="Send message" aria-label="Send message">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </div>
    </div>`;
}

function initChat() {
  App.chatHistory = [];
  App.chatBusy    = false;
}

function sendChatSuggestion(btn) {
  const input = document.getElementById("chat-input");
  if (input) { input.value = btn.textContent; }
  document.getElementById("chat-suggestions")?.remove();
  sendChat();
}

async function sendChat() {
  if (App.chatBusy) return;
  const inputEl = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send-btn");
  const msgsEl  = document.getElementById("chat-msgs");
  const text    = inputEl?.value.trim();
  if (!text || !msgsEl || !inputEl) return;

  inputEl.value = "";
  App.chatBusy  = true;
  if (sendBtn) sendBtn.disabled = true;

  // User message
  msgsEl.innerHTML += `<div class="chat-msg user" role="listitem">${escapeHtml(text)}</div>`;
  scrollChat();

  // Typing indicator
  const typingId = "typing-" + Date.now();
  msgsEl.innerHTML += `
    <div class="chat-msg bot" id="${typingId}" role="listitem" aria-label="AI is typing">
      <div class="bot-label">Pathfinder AI</div>
      <div class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></div>
    </div>`;
  scrollChat();

  App.chatHistory.push({ role: "user", content: text });

  // Simulate AI thinking time
  await new Promise((r) => setTimeout(r, 600 + Math.random() * 800));

  const reply = generateSmartReply(text, App.profile, App.role);
  App.chatHistory.push({ role: "assistant", content: reply });

  document.getElementById(typingId)?.remove();
  msgsEl.innerHTML += `
    <div class="chat-msg bot" role="listitem">
      <div class="bot-label">Pathfinder AI</div>
      ${formatChatMessage(reply)}
    </div>`;

  App.chatBusy  = false;
  if (sendBtn) sendBtn.disabled = false;
  scrollChat();
  inputEl.focus();
}

function scrollChat() {
  const el = document.getElementById("chat-msgs");
  if (el) el.scrollTop = el.scrollHeight;
}

function formatChatMessage(text) {
  return escapeHtml(text)
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`(.*?)`/g, '<code style="background:var(--surface3);padding:2px 6px;border-radius:4px;font-size:.85em;">$1</code>')
    .replace(/\n\n/g, "</p><p>")
    .replace(/\n- |\n\* /g, "<br>• ")
    .replace(/\n/g, "<br>");
}

/* PROFILE VIEW */
function renderProfileView(p, role) {
  const fields = role === "student"
    ? [["Full Name",p.name],["Age",p.age],["Education",p.education],["Skills",p.skills],["Interests",p.interests],["Career Goals",p.goals],["Study Country",p.country]]
    : [["Full Name",p.name],["Age",p.age],["Education",p.education],["Experience",p.experience],["Skills",p.skills],["Desired Role",p.jobRole],["Industry",p.industry],["Location",p.location]];

  return `
    <div class="profile-view-card">
      <div class="pv-header">
        <div class="pv-avatar" aria-hidden="true">${(p.name || "U")[0].toUpperCase()}</div>
        <div class="pv-header-info">
          <h2>${escapeHtml(p.name || "User")}</h2>
          <p>${role === "student" ? "🎓 Student" : "💼 Job Seeker"} · Member since ${new Date().getFullYear()}</p>
        </div>
      </div>
      <div class="pv-body">
        ${fields.filter(([,v]) => v).map(([l,v]) => `
          <div class="pv-field">
            <span class="pv-label">${l}</span>
            <span class="pv-value">${escapeHtml(String(v))}</span>
          </div>`).join("")}
        <button class="btn-auth pv-edit-btn" onclick="editProfile()" style="margin-top:28px;">
          ✏️ Edit Profile
        </button>
      </div>
    </div>`;
}

function editProfile() {
  renderProfileForm(App.role);
  startOnboarding(2);
  setTimeout(() => prefillProfileForm(App.profile, App.role), 30);
}

function prefillProfileForm(p, role) {
  if (!p) return;
  const set = (id, val) => { const el = document.getElementById(id); if (el && val != null) el.value = val; };
  set("pf-name", p.name);
  set("pf-age",  p.age);
  set("pf-edu",  p.education);
  set("pf-skills",p.skills);
  if (role === "student") {
    set("pf-interests", p.interests);
    set("pf-goals",     p.goals);
    set("pf-country",   p.country);
  } else {
    set("pf-exp",      p.experience);
    set("pf-role",     p.jobRole);
    set("pf-industry", p.industry);
    set("pf-location", p.location);
  }
}

/* ──────────────────────────────────────────
   SMALL HELPER RENDERERS
────────────────────────────────────────── */
function statCard(icon, val, colorClass, label) {
  return `
    <div class="dash-stat-card">
      <div class="ds-icon" aria-hidden="true">${icon}</div>
      <div class="ds-val ${colorClass}">${val}</div>
      <div class="ds-lbl">${label}</div>
    </div>`;
}

function progressBar(label, value) {
  return `
    <div class="progress-item">
      <div class="progress-hd">
        <span>${label}</span>
        <span>${value}%</span>
      </div>
      <div class="progress-track" role="progressbar" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100" aria-label="${label}">
        <div class="progress-fill" data-width="${value}%" style="width:0%"></div>
      </div>
    </div>`;
}

function quickActionCard(icon, title, desc, section) {
  return `
    <div class="content-card" style="cursor:pointer;" onclick="loadDashSection('${section}')"
      role="button" tabindex="0"
      onkeydown="if(event.key==='Enter')loadDashSection('${section}')"
      aria-label="${title}">
      <div style="font-size:2rem;margin-bottom:12px;" aria-hidden="true">${icon}</div>
      <h4>${title}</h4>
      <p>${desc}</p>
      <div style="margin-top:14px;font-size:.82rem;color:var(--accent);font-weight:600;">Go →</div>
    </div>`;
}

function renderEmptyState(icon, title, desc) {
  return `
    <div class="empty-state">
      <span class="empty-state-icon" aria-hidden="true">${icon}</span>
      <h3>${title}</h3>
      <p>${desc}</p>
    </div>`;
}

function animateProgress() {
  document.querySelectorAll(".progress-fill[data-width]").forEach((el) => {
    setTimeout(() => { el.style.width = el.dataset.width; }, 50);
  });
}

function applyToJob(role, company) {
  Toast.success(`Application sent for ${role} at ${company}!`, "Job Applied");
}

/* ──────────────────────────────────────────
   SHARED UTILS
────────────────────────────────────────── */
function parseSkills(str) {
  if (!str) return ["Communication","Problem Solving"];
  return str.split(",").map((s) => s.trim()).filter(Boolean);
}

function setEl(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function escapeHtml(text) {
  const d = document.createElement("div");
  d.textContent = String(text);
  return d.innerHTML;
}

/* ──────────────────────────────────────────
   SMART OFFLINE AI REPLIES
────────────────────────────────────────── */
function generateSmartReply(question, profile, role) {
  const q         = (question || "").toLowerCase();
  const name      = (profile?.name || "").split(" ")[0] || "there";
  const skills    = parseSkills(profile?.skills);
  const topSkill  = skills[0] || "your strongest skill";
  const isStudent = role === "student";

  const topics = [
    {
      keys: ["resume","cv"],
      reply: `Here's a quick **resume checklist**, ${name}:\n\n• Lead with a 2-line summary tailored to ${isStudent ? "the role you want" : profile?.jobRole || "your target role"}\n• Use action verbs (Built, Led, Shipped, Improved) + a metric for every bullet\n• Put your strongest skill (**${topSkill}**) in the top third of the page\n• Keep it to 1 page if you have under 8 years experience\n• Save as PDF, name it \`FirstName-LastName-Role.pdf\`\n\nWant me to suggest bullet points for a specific project?`,
    },
    {
      keys: ["interview"],
      reply: `Great — interview prep in 4 layers:\n\n1. **Story bank** — prepare 5 STAR stories covering teamwork, conflict, failure, leadership, and impact.\n2. **Role-specific drills** — for ${profile?.jobRole || "your target role"}, practice the 10 most-asked questions out loud.\n3. **Company research** — read their last 3 product announcements; have 2 thoughtful questions ready.\n4. **Mock it** — record yourself answering "Tell me about yourself" in 90 seconds. Watch it. Iterate.\n\nConfidence comes from reps, not talent.`,
    },
    {
      keys: ["skill","learn","study"],
      reply: isStudent
        ? `Based on your profile, ${name}, here's a smart learning order:\n\n• **Core foundation** — go deep on **${topSkill}** before adding more. Depth beats breadth early.\n• **One adjacent skill** — pair it with something complementary (e.g. coding + communication).\n• **Visible proof** — every skill needs a public artifact (GitHub repo, Behance project, blog post).\n• **Feedback loop** — share work weekly with a mentor or community.\n\nPick one skill for the next 90 days and ignore the rest.`
        : `For a job seeker, focus your learning on what unblocks an offer:\n\n• **Skill gap audit** — pick 5 job posts you want, list every skill mentioned 3+ times.\n• **Build, don't just learn** — finish 1 small project per skill. Recruiters trust shipped work.\n• **Showcase publicly** — push to GitHub, write a LinkedIn post, add to your portfolio.\n• Your strongest skill (**${topSkill}**) is your wedge — lead with it everywhere.`,
    },
    {
      keys: ["job","apply","application"],
      reply: `The job search formula that works:\n\n• **Quality > quantity** — 5 tailored applications/week beats 50 generic ones\n• **Reverse outreach** — message 2 people at the company for every application\n• **Track everything** — spreadsheet with company, role, date, contact, status\n• **Follow up** — 7 days after applying, a 2-line nudge to the recruiter triples response rate`,
    },
    {
      keys: ["career","path","direction"],
      reply: isStudent
        ? `Choosing a career path doesn't need to be permanent — pick a **direction**, not a destination:\n\n1. List 3 problems you'd genuinely care to work on for a decade.\n2. Match each to 2-3 roles that solve it (use the Career Recommendations tab).\n3. Pick the one where **${topSkill}** gives you a head start.\n4. Commit for 12 months. Re-evaluate. Iterate.`
        : `Career pivots work best when you bridge, not jump:\n\n• Find roles that use 60% of your current skills + 40% of where you want to go\n• Use side projects to prove the missing 40% before applying\n• Talk to 5 people already doing the role — informational chats, not "can I have a job"\n• Your skill in **${topSkill}** is more transferable than you think`,
    },
    {
      keys: ["salary","pay","negotiate","offer"],
      reply: `Salary negotiation in 4 moves:\n\n1. **Never give the first number.** "I'd like to understand the full package before discussing comp."\n2. **Anchor with research** — Levels.fyi, Glassdoor, Blind. Quote a range, not a point.\n3. **Negotiate the whole package** — base, bonus, equity, signing, PTO, remote flexibility.\n4. **Always counter, even small** — most offers have 10-20% room. Silence after their offer is your friend.`,
    },
    {
      keys: ["remote","work from home"],
      reply: `Remote roles are competitive — to stand out:\n\n• **Async-first portfolio** — written communication is half the job. Show clear writing.\n• **Time-zone honesty** — list your overlap with the team's core hours upfront\n• **Async work samples** — a Loom walkthrough of a project beats any resume bullet\n• Check the Remote Jobs tab for vetted remote-first companies`,
    },
    {
      keys: ["university","college","degree","admission"],
      reply: `A few rules for picking a degree program:\n\n• **Outcome > brand** — check the program's actual graduate placements\n• **Faculty access** — small cohorts > big-name lectures with 400 students\n• **Internship pipeline** — does the program have industry partners?\n• **Cost vs ROI** — borrow only what your first 2 years of salary can repay\n\nOpen the University Finder tab to see local + global options matched to your goals.`,
    },
  ];

  for (const t of topics) {
    if (t.keys.some((k) => q.includes(k))) return t.reply;
  }

  return `Great question, ${name}! Based on your profile as a ${isStudent ? "student" : "job seeker"}${profile?.jobRole ? ` targeting **${profile.jobRole}**` : ""}, here's how I'd think about it:\n\n• **Start with your strength** — **${topSkill}** is your wedge. Use it as the entry point.\n• **One bold action this week** — the biggest career gains come from doing things slightly outside your comfort zone.\n• **Compound, don't sprint** — 30 minutes a day of focused effort beats 8 hours on the weekend.\n\nWant to dig into something specific — resume, interviews, skill-building, salary, or career direction? Just ask 👇`;
}

/* ──────────────────────────────────────────
   GLOBAL EXPOSURE (for inline onclick attrs)
────────────────────────────────────────── */
Object.assign(window, {
  // Navigation
  showPage, smoothScroll,
  // Mobile nav
  toggleMobileNav, closeMobileNav,
  // Sidebar
  toggleSidebar, closeSidebar,
  // Profile dropdown
  toggleProfileDropdown,
  // Auth
  togglePass, switchAuthTab, doSignup, doLogin, doLogout,
  // Onboarding
  startOnboarding, setOnboardingStep, goBackOnboarding, selectRole,
  // Profile
  updateFileName, saveProfile, editProfile,
  // Dashboard
  loadDashSection, initDashboard,
  // Chat
  sendChat, sendChatSuggestion,
  // Resume
  handleDragOver, handleDragLeave, handleDrop, analyzeResume,
  // Toast
  Toast,
  // Utilities
  applyToJob,
  // Init (called by DOMContentLoaded above, but exposed for testing)
  restoreSession, initScrollAnimations,
});