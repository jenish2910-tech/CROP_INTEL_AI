// register.js — CropIntel Registration Page Handler
// Change from original: handleRegister is async + removed fake setTimeout

const ALLOWED_ROLES = ["buyer", "farmer", "equipment", "grocery", "expert"];

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password)
  );
}

function isValidFullName(fullname) {
  return /^[A-Za-z\s.'-]+$/.test(fullname);
}

function setFieldState(input, isValid) {
  if (!input) return;
  input.classList.toggle("error", !isValid);
  input.setAttribute("aria-invalid", String(!isValid));
}

function isValidPhone(phone) {
  if (!phone) return true; // Phone is optional
  const clean = phone.replace(/[\s\-\(\)\+]/g, "");
  return /^\d{10,12}$/.test(clean);
}

function validateRegisterFields(formData) {
  const roleInput = document.getElementById("role");
  const fullnameInput = document.getElementById("fullname");
  const emailInput = document.getElementById("email");
  const phoneInput = document.getElementById("phone");
  const passwordInput = document.getElementById("password");
  const confirmPasswordInput = document.getElementById("confirm_password");
  const termsCheckbox = document.getElementById("terms");

  if (!ALLOWED_ROLES.includes(formData.role)) {
    if (roleInput) setFieldState(roleInput, false);
    return "Please select a valid account role";
  }

  if (!formData.fullname || formData.fullname.length < 2) {
    if (fullnameInput) setFieldState(fullnameInput, false);
    return "Please enter your full name (at least 2 characters)";
  }

  if (!isValidFullName(formData.fullname)) {
    if (fullnameInput) setFieldState(fullnameInput, false);
    return "Full name can only contain letters and spaces";
  }

  if (!formData.email) {
    if (emailInput) setFieldState(emailInput, false);
    return "Please enter your email address";
  }

  if (!isValidEmail(formData.email)) {
    if (emailInput) setFieldState(emailInput, false);
    return "Please enter a valid email address (e.g., name@example.com)";
  }

  if (formData.phone && !isValidPhone(formData.phone)) {
    if (phoneInput) setFieldState(phoneInput, false);
    return "Please enter a valid 10-digit phone number";
  }

  if (!formData.password) {
    if (passwordInput) setFieldState(passwordInput, false);
    return "Please create a password";
  }

  if (!isValidPassword(formData.password)) {
    if (passwordInput) setFieldState(passwordInput, false);
    return "Password must be at least 8 characters and include uppercase, lowercase, and a number";
  }

  if (confirmPasswordInput && confirmPasswordInput.value !== formData.password) {
    setFieldState(confirmPasswordInput, false);
    return "Passwords do not match. Please verify your password.";
  }

  if (termsCheckbox && !termsCheckbox.checked) {
    return "Please agree to the Terms of Service & Privacy Policy to continue";
  }

  if (roleInput) setFieldState(roleInput, true);
  if (fullnameInput) setFieldState(fullnameInput, true);
  if (emailInput) setFieldState(emailInput, true);
  if (phoneInput) setFieldState(phoneInput, true);
  if (passwordInput) setFieldState(passwordInput, true);
  if (confirmPasswordInput) setFieldState(confirmPasswordInput, true);
  return "";
}

function togglePassword() {
  const passwordInput = document.getElementById("password");
  const eyeIcon = document.getElementById("password-eye");
  if (!passwordInput || !eyeIcon) return;
  if (passwordInput.type === "password") {
    passwordInput.type = "text";
    eyeIcon.className = "fas fa-eye-slash";
  } else {
    passwordInput.type = "password";
    eyeIcon.className = "fas fa-eye";
  }
}

function handleBack() {
  if (window.history.length > 1) {
    window.history.back();
  } else {
    window.location.href = "index.html";
  }
}

function updateRoleIcon() {
  const roleSelect = document.getElementById("role");
  const roleIcon = document.getElementById("role-icon");
  if (!roleSelect || !roleIcon) return;
  const value = roleSelect.value;

  const iconMap = {
    buyer: "fas fa-shopping-cart role-buyer",
    farmer: "fas fa-tractor role-farmer",
    equipment: "fas fa-tools role-equipment",
    grocery: "fas fa-store role-grocery",
    expert: "fas fa-user-graduate role-expert",
  };
  roleIcon.className = iconMap[value] || "fas fa-user-tag";
}

function checkPasswordStrength() {
  const passwordInput = document.getElementById("password");
  const strengthBar = document.getElementById("strength-bar");
  const strengthText = document.getElementById("strength-text");
  
  if (!passwordInput || !strengthBar || !strengthText) return;
  const password = passwordInput.value;

  if (password.length === 0) {
    strengthBar.className = "strength-bar";
    strengthBar.style.width = "0%";
    strengthText.textContent = "";
    return;
  }

  let strength = 0;
  if (password.length >= 8) strength += 25;
  if (/[a-z]/.test(password)) strength += 25;
  if (/[A-Z]/.test(password)) strength += 25;
  if (/[\d\W]/.test(password)) strength += 25;

  strengthBar.className = "strength-bar";

  if (password.length >= 16) strength = Math.min(strength + 10, 100);

  strengthBar.className = "strength-bar";
  strengthBar.style.width = strength + "%";

  if (strength <= 25) {
    strengthBar.classList.add("strength-weak");
    strengthText.textContent = "Weak password";
  } else if (strength <= 50) {
    strengthBar.classList.add("strength-fair");
    strengthText.textContent = "Fair password";
  } else if (strength <= 75) {
    strengthBar.classList.add("strength-good");
    strengthText.textContent = "Good password";
  } else {
    strengthBar.classList.add("strength-strong");
    strengthText.textContent = "Strong password";
  }
}

function updateProgress() {
  const fields = ["role", "fullname", "email", "password"];
  fields.forEach((fieldId, index) => {
    const field = document.getElementById(fieldId);
    const step = document.getElementById(`step-${index + 1}`);
    if (field && field.value && field.value.trim() !== "") {
      if (step) step.classList.add("completed");
    } else if (step) {
      step.classList.remove("completed");
    }
  });

  const passwordField = document.getElementById("password");
  if (!passwordField) return;
  const password = passwordField.value;
  const finalStep = document.getElementById("step-5");
  if (finalStep) {
    if (
      password.length >= 8 &&
      /[a-z]/.test(password) &&
      /[A-Z]/.test(password) &&
      /[\d\W]/.test(password)
    ) {
      finalStep.classList.add("completed");
    } else {
      finalStep.classList.remove("completed");
    }
  }
}

// ── Main register handler ────────────────────────────────────────
async function handleRegister(event) {
  if (event) event.preventDefault();

  const registerBtn = document.getElementById("register-btn");
  const registerText = document.getElementById("register-text");
  const inputs = document.querySelectorAll("input, select");

  if (registerBtn) {
    registerBtn.classList.add("loading");
    if (registerText) registerText.textContent = "Creating Account...";
    registerBtn.disabled = true;
  }

  inputs.forEach((input) => input.classList.remove("error", "success"));

  const roleEl = document.getElementById("role");
  const fullnameEl = document.getElementById("fullname");
  const emailEl = document.getElementById("email");
  const phoneEl = document.getElementById("phone");
  const stateEl = document.getElementById("state");
  const passwordEl = document.getElementById("password");

  const formData = {
    role: roleEl ? roleEl.value : "farmer",
    fullname: fullnameEl ? fullnameEl.value.trim() : "",
    email: emailEl ? emailEl.value.trim() : "",
    phone: phoneEl ? phoneEl.value.trim() : "",
    location: stateEl ? stateEl.value : "",
    password: passwordEl ? passwordEl.value : "",
  };

  const validationMessage = validateRegisterFields(formData);
  if (validationMessage) {
    if (typeof showAuthMessage === "function") {
      showAuthMessage(validationMessage, "error");
    } else {
      alert(validationMessage);
    }
    if (registerBtn) {
      registerBtn.classList.remove("loading");
      if (registerText) registerText.textContent = "CREATE MY ACCOUNT";
      registerBtn.disabled = false;
    }
    return;
  }

  try {
    const result = await window.authManager.register(formData);

    if (result && result.success) {
      inputs.forEach((input) => input.classList.add("success"));
      if (registerText) registerText.textContent = "Account Created!";
      if (typeof showAuthMessage === "function") {
        showAuthMessage(result.message || "Account created successfully!", "success");
      }
      const userRole = (result && result.user && result.user.role) ? result.user.role : formData.role;
      const redirectUrl = (window.authManager && typeof window.authManager.getHomePageForRole === "function") 
        ? window.authManager.getHomePageForRole(userRole) 
        : "index.html";
      setTimeout(() => {
        window.location.href = redirectUrl;
      }, 1200);
    } else {
      const errorMsg = (result && result.message) ? result.message : "Registration failed";
      if (typeof showAuthMessage === "function") {
        showAuthMessage(errorMsg, "error");
      } else {
        alert(errorMsg);
      }
      if (registerBtn) {
        registerBtn.classList.remove("loading");
        if (registerText) registerText.textContent = "CREATE MY ACCOUNT";
        registerBtn.disabled = false;
      }
    }
  } catch (err) {
    console.error("Registration error:", err);
    alert("An error occurred during registration. Please try again.");
    if (registerBtn) {
      registerBtn.classList.remove("loading");
      if (registerText) registerText.textContent = "CREATE MY ACCOUNT";
      registerBtn.disabled = false;
    }
  }
}

  if (result.success) {
    inputs.forEach((input) => input.classList.add("success"));
    registerText.textContent = "Account Created!";
    showAuthMessage(result.message, "success");
    setTimeout(() => {
      // Redirect to the role-specific home page
      window.location.href = window.authManager.getHomePageForRole(result.user.role);
    }, 1500);
  } else {
    showAuthMessage(result.message, "error");

    const msg = result.message.toLowerCase();
    if (msg.includes("email") || msg.includes("gmail")) document.getElementById("email").classList.add("error");
    if (msg.includes("fullname") || msg.includes("full name")) document.getElementById("fullname").classList.add("error");
    if (msg.includes("password")) document.getElementById("password").classList.add("error");

    registerBtn.classList.remove("loading");
    registerText.textContent = "Create Account";
    registerBtn.disabled = false;
  }
}

// Input listeners
document.querySelectorAll("input, select").forEach((input) => {
  input.addEventListener("input", updateProgress);
  input.addEventListener("change", updateProgress);
  input.addEventListener("focus", function () { this.parentElement.style.transform = "translateY(-2px)"; });
  input.addEventListener("blur", function () { this.parentElement.style.transform = "translateY(0)"; });
});

document.addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    const form = document.querySelector("form");
    if (
      document.activeElement.tagName === "INPUT" ||
      document.activeElement.tagName === "SELECT"
    ) {
      const inputs = Array.from(form.querySelectorAll("input, select"));
      const idx = inputs.indexOf(document.activeElement);
      if (idx < inputs.length - 1) {
        inputs[idx + 1].focus();
      } else {
        form.dispatchEvent(new Event("submit"));
      }
    }
  }
});

document.addEventListener("DOMContentLoaded", updateProgress);
document.getElementById("password").addEventListener("input", checkPasswordStrength);
// Lamp Toggle Feature
document.addEventListener("DOMContentLoaded", () => {
  const lampToggle = document.getElementById("lampToggle");
  const darkOverlay = document.getElementById("darkOverlay");

  if (!lampToggle || !darkOverlay) return;

  const formInputs = document.querySelectorAll(
    "#role, #fullname, #email, #password, #confirmPassword, #register-btn"
  );

  let lampOn = true;

  lampToggle.addEventListener("click", () => {
    lampOn = !lampOn;

    if (lampOn) {
      lampToggle.textContent = "💡 ON";
      darkOverlay.classList.add("hidden");

      formInputs.forEach(input => {
        input.disabled = false;
      });

    } else {
      lampToggle.textContent = "💡 OFF";
      darkOverlay.classList.remove("hidden");

      formInputs.forEach(input => {
        input.disabled = true;
      });
    }
  });
});

// Strict real-time field input filtering
document.addEventListener("DOMContentLoaded", () => {
  const fullnameInput = document.getElementById("fullname");
  if (fullnameInput) {
    fullnameInput.addEventListener("input", function() {
      this.value = this.value.replace(/[^A-Za-z\s.'-]/g, "");
    });
  }

  const phoneInput = document.getElementById("phone");
  if (phoneInput) {
    phoneInput.addEventListener("input", function() {
      this.value = this.value.replace(/[^\d+]/g, "");
    });
  }
});