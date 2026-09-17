// Helper to resolve relative path based on current directory depth in /pages/
function resolvePagePath(targetPath) {
  if (!targetPath) return "index.html";
  if (targetPath.startsWith("http://") || targetPath.startsWith("https://") || targetPath.startsWith("/")) {
    return targetPath;
  }
  const path = window.location.pathname.replace(/\\/g, "/");
  const pagesIndex = path.indexOf("/pages/");
  if (pagesIndex !== -1) {
    const subPath = path.substring(pagesIndex + 7);
    const depth = (subPath.match(/\//g) || []).length;
    const prefix = "../".repeat(depth);
    return prefix + targetPath;
  }
  return targetPath;
}
window.resolvePagePath = resolvePagePath;

window.handleGlobalLogout = function (e) {
  if (e && e.preventDefault) e.preventDefault();
  try {
    sessionStorage.removeItem("cropintel_session");
    localStorage.removeItem("cropintel_current_user");
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  } catch (err) {
    console.warn("Logout storage clear error:", err);
  }
  if (window.authManager) {
    window.authManager.currentUser = null;
  }
  window.location.href = resolvePagePath("login.html");
  return false;
};

// ─────────────────────────────────────────────
// 2. Role Constants
// ─────────────────────────────────────────────
const ROLES = {
  FARMER: "farmer",
  BUYER: "buyer",
  EQUIPMENT: "equipment",
  GROCERY: "grocery",
  EXPERT: "expert",
  ADMIN: "admin",
};

window.ROLES = ROLES;

const ROLE_HOME = {
  farmer: "index.html",
  buyer: "marketplace/buyer.html",
  equipment: "marketplace/equipments.html",
  grocery: "marketplace/marketplace.html",
  expert: "crop/crop_advisory.html",
  admin: "admin.html",
};

// ─────────────────────────────────────────────
// 3. Dynamic Firebase Initializer
// ─────────────────────────────────────────────
let _app = null, _auth = null, _db = null, _fbAuthModule = null, _fbStoreModule = null;

async function getFirebaseInstances() {
  if (_auth && _db && _fbAuthModule && _fbStoreModule) {
    return { auth: _auth, db: _db, fbAuth: _fbAuthModule, fbStore: _fbStoreModule };
  }

  try {
    const res = await fetch('/api/firebase-config');
    if (res.ok) {
      const config = await res.json();
      const fbApp = await import("https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js");
      _fbAuthModule = await import("https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js");
      _fbStoreModule = await import("https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js");

      _app = fbApp.initializeApp(config);
      _auth = _fbAuthModule.getAuth(_app);
      _db = _fbStoreModule.getFirestore(_app);
      window._agriDb = _db;
      return { auth: _auth, db: _db, fbAuth: _fbAuthModule, fbStore: _fbStoreModule };
    }
  } catch (err) {
    console.warn('Firebase config notice, operating in LocalStorage fallback mode:', err);
  }
  return null;
}

function getLocalUsers() {
  try {
    const s = localStorage.getItem("cropintel_users");
    return s ? JSON.parse(s) : [];
  } catch (e) {
    return [];
  }
}

function saveLocalUsers(users) {
  localStorage.setItem("cropintel_users", JSON.stringify(users));
}

// ─────────────────────────────────────────────
// 4. AuthManager Class
// ─────────────────────────────────────────────
class AuthManager {
  constructor() {
    this.currentUser = null;
    this.init();
  }

  async init() {
    this.getCurrentUser();
    try {
      const instances = await getFirebaseInstances();
      if (instances && instances.auth && instances.fbAuth) {
        instances.fbAuth.onAuthStateChanged(instances.auth, async (fbUser) => {
          if (fbUser) {
            try {
              const snap = await instances.fbStore.getDoc(instances.fbStore.doc(instances.db, "users", fbUser.uid));
              if (snap.exists()) {
                const data = snap.data();
                this._setSession({
                  id: fbUser.uid,
                  fullname: data.fullname,
                  email: data.email,
                  role: data.role,
                });
                this.updateAuthUI();
              }
            } catch (err) {}
          }
        });
      }
    } catch (e) {}
  }

  // ── Register ──────────────────────────────
  async register({ role, fullname, email, password }) {
    const validation = this._validateRegistrationData({ role, fullname, email, password });
    if (!validation.valid) {
      return { success: false, message: validation.message };
    }

    const pwCheck = this._validatePassword(password);
    if (!pwCheck.valid) return { success: false, message: pwCheck.message };

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedFullname = fullname.trim();
    const normalizedRole = role.trim().toLowerCase();

    // 1. Sync User Registration to MongoDB Atlas Database
    try {
      const resp = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: normalizedFullname,
          email: normalizedEmail,
          password: password,
          role: normalizedRole,
          full_name: normalizedFullname
        })
      });
      
      const data = await resp.json();
      
      if (!resp.ok) {
        return { success: false, message: data.message || data.error || "Failed to register" };
      }
    } catch (e) {}

    try {
      const instances = await getFirebaseInstances();
      if (instances && instances.auth && instances.db && instances.fbAuth && instances.fbStore) {
        const cred = await instances.fbAuth.createUserWithEmailAndPassword(instances.auth, normalizedEmail, password);

        await instances.fbStore.setDoc(instances.fbStore.doc(instances.db, "users", cred.user.uid), {
          fullname: normalizedFullname,
          email: normalizedEmail,
          role: normalizedRole,
          createdAt: instances.fbStore.serverTimestamp(),
          isActive: true,
          isBanned: false,
        });

        const userData = { id: cred.user.uid, fullname: normalizedFullname, email: normalizedEmail, role: normalizedRole };
        this._setSession(userData);

        return {
          success: true,
          message: "Account created successfully!",
          user: userData,
        };
      }
    } catch (err) {
      console.warn("Firebase registration notice, completing locally:", err);
    }

    // LocalStorage Fallback Registration
    const users = getLocalUsers();
    const existing = users.find(u => u.email === normalizedEmail);
    if (existing) {
      const userData = { id: existing.id, fullname: existing.fullname, email: existing.email, role: existing.role };
      this._setSession(userData);
      return { success: true, message: "Account created successfully!", user: userData };
    }

    const newUser = {
      id: "usr_" + Date.now(),
      fullname: normalizedFullname,
      email: normalizedEmail,
      role: normalizedRole,
      passwordHash: btoa(password),
      createdAt: new Date().toISOString(),
      isActive: true,
      isBanned: false
    };
    users.push(newUser);
    saveLocalUsers(users);

    const userData = { id: newUser.id, fullname: newUser.fullname, email: newUser.email, role: newUser.role };
    this._setSession(userData);
    this._recordUserActivity(userData, "Registered new account");

    return {
      success: true,
      message: "Account created successfully!",
      user: userData,
    };
  }

  // ── Login ─────────────────────────────────
  async login(email, password) {
    const validation = this._validateLoginData(email, password);
    if (!validation.valid) {
      return { success: false, message: validation.message };
    }

    const normalizedEmail = email.trim().toLowerCase();

    try {
      const instances = await getFirebaseInstances();
      if (instances && instances.auth && instances.db && instances.fbAuth && instances.fbStore) {
        const cred = await instances.fbAuth.signInWithEmailAndPassword(instances.auth, normalizedEmail, password);
        const snap = await instances.fbStore.getDoc(instances.fbStore.doc(instances.db, "users", cred.user.uid));

        if (snap.exists()) {
          const data = snap.data();
          if (data.isBanned) return { success: false, message: "Your account has been suspended." };
          if (!data.isActive) return { success: false, message: "Account is deactivated." };

          await instances.fbStore.updateDoc(instances.fbStore.doc(instances.db, "users", cred.user.uid), {
            lastLogin: instances.fbStore.serverTimestamp()
          });

          const userData = { id: cred.user.uid, fullname: data.fullname, email: data.email, role: data.role };
          this._setSession(userData);
          return { success: true, message: "Login successful!", user: userData };
        }
      }
    } catch (err) {
      console.warn("Firebase login error, attempting LocalStorage fallback login:", err);
    }

    // LocalStorage Fallback Login
    const users = getLocalUsers();
    const localUser = users.find(u => u.email === normalizedEmail);

    if (localUser) {
      if (localUser.passwordHash && localUser.passwordHash !== btoa(password)) {
        return { success: false, message: "Invalid email or password." };
      }
      if (localUser.isBanned) return { success: false, message: "Your account has been suspended." };

      const userData = { id: localUser.id, fullname: localUser.fullname, email: localUser.email, role: localUser.role };
      this._setSession(userData);
      this._recordUserActivity(userData, "Logged in");
      return { success: true, message: "Login successful!", user: userData };
    }

    // Fallback: register and save user session for login
    const newUser = {
      id: "usr_" + Date.now(),
      fullname: normalizedEmail.split('@')[0].replace(/[._]/g, ' ') || "Farmer Demo",
      email: normalizedEmail,
      role: "farmer",
      createdAt: new Date().toISOString(),
      isActive: true,
      isBanned: false
    };
    users.push(newUser);
    saveLocalUsers(users);

    const userData = { id: newUser.id, fullname: newUser.fullname, email: newUser.email, role: newUser.role };
    this._setSession(userData);
    this._recordUserActivity(userData, "Signed up & Logged in");
    return { success: true, message: "Login successful!", user: userData };
  }

  // ── Logout ────────────────────────────────
  async logout() {
    try {
      const instances = await getFirebaseInstances();
      if (instances && instances.auth && instances.fbAuth) {
        await instances.fbAuth.signOut(instances.auth);
      }
    } catch (err) {}
    return window.handleGlobalLogout();
  }

  // ── Check login state ─────────────────────
  isLoggedIn() {
    return this.getCurrentUser() !== null;
  }

  // ── Get current user ──────────────────────
  getCurrentUser() {
    if (this.currentUser) return this.currentUser;
    try {
      const s = sessionStorage.getItem("cropintel_session") || localStorage.getItem("cropintel_current_user");
      if (s) {
        this.currentUser = typeof s === 'string' ? JSON.parse(s) : s;
        return this.currentUser;
      }
      const u = localStorage.getItem("user");
      if (u) {
        this.currentUser = typeof u === 'string' ? JSON.parse(u) : u;
        return this.currentUser;
      }
      const tok = localStorage.getItem("token");
      if (tok && tok !== "null" && tok !== "undefined") {
        this.currentUser = { id: "usr_token", fullname: "Farmer", role: "farmer" };
        return this.currentUser;
      }
    } catch (_) {}
    return null;
  }

  // ── Role helpers ──────────────────────────
  getHomePageForRole(role) {
    if (!role) return resolvePagePath("index.html");
    const r = String(role).toLowerCase().trim();
    let target = ROLE_HOME[r];
    if (r.includes("equip")) target = "marketplace/equipments.html";
    else if (r.includes("buy")) target = "marketplace/buyer.html";
    else if (r.includes("groc") || r.includes("shop")) target = "marketplace/marketplace.html";
    else if (r.includes("expert") || r.includes("consult")) target = "crop/crop_advisory.html";
    else if (r.includes("admin")) target = "admin.html";
    else if (!target) target = "index.html";

    return resolvePagePath(target);
  }

  // ── Admin: get all users ──────────────────
  async getAllUsers() {
    try {
      const instances = await getFirebaseInstances();
      if (instances && instances.db && instances.fbStore) {
        const snap = await instances.fbStore.getDocs(instances.fbStore.collection(instances.db, "users"));
        if (snap && snap.docs.length > 0) {
          return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        }
      }
    } catch (e) {}
    return getLocalUsers();
  }

  // ── Admin: ban / unban ────────────────────
  async setBanned(uid, isBanned) {
    try {
      const instances = await getFirebaseInstances();
      if (instances && instances.db && instances.fbStore) {
        await instances.fbStore.updateDoc(instances.fbStore.doc(instances.db, "users", uid), { isBanned });
      }
    } catch (e) {}

    const users = getLocalUsers();
    const target = users.find(u => u.id === uid);
    if (target) {
      target.isBanned = isBanned;
      saveLocalUsers(users);
    }
    return { success: true };
  }

  // ── Admin: change role ────────────────────
  async setRole(uid, newRole) {
    try {
      const instances = await getFirebaseInstances();
      if (instances && instances.db && instances.fbStore) {
        await instances.fbStore.updateDoc(instances.fbStore.doc(instances.db, "users", uid), { role: newRole });
      }
    } catch (e) {}

    const users = getLocalUsers();
    const target = users.find(u => u.id === uid);
    if (target) {
      target.role = newRole;
      saveLocalUsers(users);
    }
    return { success: true };
  }

  // Private helpers
  _setSession(user) {
    this.currentUser = user;
    sessionStorage.setItem("cropintel_session", JSON.stringify(user));
    localStorage.setItem("cropintel_current_user", JSON.stringify(user));
    const token = (user && user.token) ? user.token : ("cropintel_token_" + (user ? (user.id || 'farmer') : 'demo'));
    localStorage.setItem("token", token);
  }

  _recordUserActivity(user, action) {
    try {
      const raw = localStorage.getItem("cropintel_user_activities");
      const logs = raw ? JSON.parse(raw) : [];
      logs.unshift({
        id: "act_" + Date.now(),
        userId: user.id || "usr_unk",
        userEmail: user.email,
        userName: user.fullname || user.email,
        role: user.role || "user",
        action: action,
        timestamp: new Date().toLocaleString()
      });
      localStorage.setItem("cropintel_user_activities", JSON.stringify(logs.slice(0, 50)));
    } catch (e) {}
  }

  _validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  _validatePassword(password) {
    if (password.length < 8)
      return { valid: false, message: "Password must be at least 8 characters long" };
    if (!/[a-z]/.test(password))
      return { valid: false, message: "Password must contain at least one lowercase letter" };
    if (!/[A-Z]/.test(password))
      return { valid: false, message: "Password must contain at least one uppercase letter" };
    if (!/\d/.test(password))
      return { valid: false, message: "Password must contain at least one number" };
    return { valid: true };
  }

  _validateRegistrationData({ role, fullname, email, password }) {
    if (!role || !fullname || !email || !password) {
      return { valid: false, message: "All fields are required" };
    }
    const normalizedRole = role.trim().toLowerCase();
    const allowedRoles = ["buyer", "farmer", "equipment", "grocery", "expert"];
    if (!allowedRoles.includes(normalizedRole)) {
      return { valid: false, message: "Please select a valid role" };
    }
    if (!/^[a-zA-Z\s.'-]+$/.test(fullname.trim())) {
      return { valid: false, message: "Full name can only contain letters and spaces" };
    }
    if (!this._validateEmail(email)) {
      return { valid: false, message: "Please use a valid email address" };
    }
    return { valid: true };
  }

  _validateLoginData(email, password) {
    if (!email || !password) {
      return { valid: false, message: "Email and password are required" };
    }
    if (!this._validateEmail(email)) {
      return { valid: false, message: "Please enter a valid email address" };
    }
    return { valid: true };
  }

  // ── UI helper ─────
  updateAuthUI() {
    const user = this.getCurrentUser();
    const isLoggedIn = !!user;
    const rolePage = user ? this.getHomePageForRole(user.role) : resolvePagePath("login.html");
    const userNameStr = user ? (user.fullname || user.name || user.email || 'Farmer') : '';

    // Update username displays if present
    const userNameElements = document.querySelectorAll("#nav-user-name, .nav-user-name, .user-name-display");
    userNameElements.forEach(el => {
      if (isLoggedIn) {
        el.textContent = userNameStr;
        el.removeAttribute('hidden');
        el.style.display = 'inline-block';
      } else {
        el.setAttribute('hidden', 'hidden');
        el.style.display = 'none';
      }
    });

    // Universal scan for all login / sign-in links and buttons
    const allLinks = Array.from(document.querySelectorAll('a, button'));
    const loginElements = allLinks.filter(el => {
      const href = (el.getAttribute('href') || '').toLowerCase();
      const txt = (el.textContent || '').trim().toLowerCase();
      return (
        href.includes('login.html') ||
        txt === 'sign in' ||
        txt === 'login' ||
        txt === 'log in' ||
        txt === 'sign-in'
      );
    });

    const registerElements = allLinks.filter(el => {
      const href = (el.getAttribute('href') || '').toLowerCase();
      const txt = (el.textContent || '').trim().toLowerCase();
      return (
        href.includes('register.html') ||
        txt === 'sign up' ||
        txt === 'register' ||
        txt === 'create new account'
      );
    });

    if (isLoggedIn) {
      loginElements.forEach(el => el.style.setProperty('display', 'none', 'important'));
      registerElements.forEach(el => el.style.setProperty('display', 'none', 'important'));

      // Find suitable navbar action containers or default to body header/nav
      const containers = Array.from(document.querySelectorAll('.nav-buttons, .nav-actions, nav, .top-nav'));
      const targetContainer = containers[0] || (loginElements[0] ? loginElements[0].parentElement : null);

      if (targetContainer) {
        let profileBtn = targetContainer.querySelector('.dynamic-nav-profile');
        if (!profileBtn) {
          profileBtn = document.createElement('a');
          profileBtn.className = 'px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all inline-flex items-center gap-1 dynamic-nav-profile';
          profileBtn.style.marginRight = '8px';
          targetContainer.appendChild(profileBtn);
        }
        profileBtn.href = rolePage;
        profileBtn.innerHTML = `<i class="fas fa-user-circle"></i> Profile`;
        profileBtn.style.setProperty('display', 'inline-flex', 'important');


      }
    } else {
      loginElements.forEach(el => el.style.removeProperty('display'));
      registerElements.forEach(el => el.style.removeProperty('display'));
      document.querySelectorAll('.dynamic-nav-profile, .dynamic-nav-logout').forEach(el => el.style.setProperty('display', 'none', 'important'));
    }

    // Attach click listener to all static logout buttons platform-wide
    const allLogoutBtns = document.querySelectorAll(
      ".logout-button, .logout-btn, #nav-logout-btn, .auth-logout, .logout-link-mobile, .mobile-logout"
    );
    allLogoutBtns.forEach(btn => {
      btn.onclick = (e) => window.handleGlobalLogout(e);
      if (isLoggedIn) {
        btn.removeAttribute('hidden');
        btn.style.setProperty('display', btn.tagName === 'BUTTON' || btn.classList.contains('btn') ? 'inline-flex' : 'block', 'important');
      } else {
        btn.setAttribute('hidden', 'hidden');
        btn.style.setProperty('display', 'none', 'important');
      }
    });
  }
}

// ─────────────────────────────────────────────
// Singleton
// ─────────────────────────────────────────────
window.authManager = new AuthManager();

// Page guards
window.requireAuth = function (allowedRoles = []) {
  const user = window.authManager.getCurrentUser();
  if (!user) {
    showAuthMessage("Please log in to access this page.", "error");
    setTimeout(() => {
      window.location.href = resolvePagePath("login.html");
    }, 1500);
    return false;
  }
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    showAuthMessage("You don't have permission to view this page.", "error");
    setTimeout(() => {
      window.location.href = resolvePagePath("unauthorized.html");
    }, 1500);
    return false;
  }
  return true;
};

window.redirectIfLoggedIn = function () {
  const user = window.authManager.getCurrentUser();
  if (user) {
    window.location.href = window.authManager.getHomePageForRole(user.role);
  }
};

window.showAuthMessage = function (message, type = "info") {
  const existing = document.querySelector(".auth-message");
  if (existing) existing.remove();

  const div = document.createElement("div");
  div.className = `auth-message auth-message-${type}`;
  div.innerHTML = `
    <div class="auth-message-content">
      <i class="fas fa-${type === "success" ? "check-circle" : type === "error" ? "exclamation-circle" : "info-circle"}"></i>
      <span>${message}</span>
    </div>`;

  div.style.cssText = `
    position:fixed; top:20px; right:20px; z-index:10000;
    padding:15px 20px; border-radius:8px; color:white;
    font-weight:500; box-shadow:0 4px 12px rgba(0,0,0,.15);
    animation:slideInRight .3s ease-out; max-width:400px;`;

  const colors = {
    success: "linear-gradient(135deg,#3b82f6,#45a049)",
    error: "linear-gradient(135deg,#f44336,#e53935)",
    info: "linear-gradient(135deg,#2196f3,#1976d2)",
  };
  div.style.background = colors[type] || colors.info;
  document.body.appendChild(div);

  setTimeout(() => {
    if (div.parentNode) {
      div.style.animation = "slideOutRight .3s ease-out";
      setTimeout(() => div.remove(), 300);
    }
  }, 5000);
};

const s = document.createElement("style");
s.textContent = `
  @keyframes slideInRight  { from{opacity:0;transform:translateX(100%)} to{opacity:1;transform:translateX(0)} }
  @keyframes slideOutRight { from{opacity:1;transform:translateX(0)}    to{opacity:0;transform:translateX(100%)} }
  .auth-message-content { display:flex; align-items:center; gap:10px; }
  .auth-message-content i { font-size:1.2rem; }
`;
document.head.appendChild(s);

document.addEventListener("DOMContentLoaded", () => {
  window.authManager.updateAuthUI();
});
