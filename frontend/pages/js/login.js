function setFieldState(input, isValid) {
  if (!input) return;
  input.classList.toggle("error", !isValid);
  input.setAttribute("aria-invalid", String(!isValid));
}

function isValidEmailOrUsername(inputVal) {
  if (!inputVal) return false;
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inputVal);
  const isUsername = /^[a-zA-Z0-9._-]{3,30}$/.test(inputVal);
  return isEmail || isUsername;
}

function validateLoginFields(emailOrUsername, password, emailInput, passwordInput) {
  if (!emailOrUsername) {
    setFieldState(emailInput, false);
    return "Please enter your email address or username";
  }

  if (!isValidEmailOrUsername(emailOrUsername)) {
    setFieldState(emailInput, false);
    return "Please enter a valid email address or username";
  }

  if (!password) {
    setFieldState(passwordInput, false);
    return "Please enter your password";
  }

  if (password.length < 8) {
    setFieldState(passwordInput, false);
    return "Password must be at least 8 characters long";
  }

  setFieldState(emailInput, true);
  setFieldState(passwordInput, true);
  return "";
}

async function handleLogin(event) {
  if (event) event.preventDefault();

  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const loginBtn = document.getElementById("btn-signin") || document.querySelector('button[type="submit"]');

  if (!emailInput || !passwordInput) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  const validationMessage = validateLoginFields(email, password, emailInput, passwordInput);
  if (validationMessage) {
    if (typeof showAuthMessage === "function") {
      showAuthMessage(validationMessage, "error");
    } else {
      alert(validationMessage);
    }
    return;
  }

  const pwdErr = document.getElementById('loginPasswordError');
  if (password.length < 8) {
    if (pwdErr) pwdErr.textContent = 'Password must be at least 8 characters long.';
    setFieldState(passwordInput, false);
    return;
  } else if (pwdErr) {
    pwdErr.textContent = '';
  }

  const originalText = loginBtn ? loginBtn.innerText : "SIGN IN TO DASHBOARD";
  if (loginBtn) {
    loginBtn.innerText = "Signing in...";
    loginBtn.disabled = true;
  }

  emailInput.classList.remove("error");
  passwordInput.classList.remove("error");

  try {
    const result = await window.authManager.login(email, password);

    if (result && result.success) {
      if (typeof showAuthMessage === "function") {
        showAuthMessage(result.message || "Logged in successfully!", "success");
      }
      const userRole = (result.user && result.user.role) ? result.user.role : "farmer";
      const redirectUrl = window.authManager.getHomePageForRole(userRole);
      setTimeout(() => {
        window.location.href = redirectUrl;
      }, 1000);
    } else {
      const errorMsg = (result && result.message) ? result.message : "Login failed. Please check your credentials.";
      if (typeof showAuthMessage === "function") {
        showAuthMessage(errorMsg, "error");
      } else {
        alert(errorMsg);
      }

      if (loginBtn) {
        loginBtn.innerText = originalText;
        loginBtn.disabled = false;
      }
    }
  } catch (err) {
    console.error("Login error:", err);
    if (typeof showAuthMessage === "function") {
      showAuthMessage("An error occurred during sign in. Please try again.", "error");
    }
    if (loginBtn) {
      loginBtn.innerText = originalText;
      loginBtn.disabled = false;
    }
  }
}

window.handleLogin = handleLogin;

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", handleLogin);
  }
  document.querySelectorAll("input").forEach((input) => {
    input.addEventListener("input", () => input.classList.remove("error"));
  });
});

function togglePassword() {
  const passwordInput = document.getElementById("password");
  const eyeIcon = document.getElementById("password-eye");
  if (passwordInput.type === "password") {
    passwordInput.type = "text";
    eyeIcon.className  = "fas fa-eye-slash";
  } else {
    passwordInput.type = "password";
    eyeIcon.className  = "fas fa-eye";
  }
}
// Lamp Toggle Feature
document.addEventListener("DOMContentLoaded", () => {
  const lampToggle = document.getElementById("lampToggle");
  const darkOverlay = document.getElementById("darkOverlay");

  if (!lampToggle || !darkOverlay) return;

  const inputs = document.querySelectorAll(
    'input, button[type="submit"]'
  );

  let lampOn = true;

  lampToggle.addEventListener("click", () => {
    lampOn = !lampOn;

    if (lampOn) {
      lampToggle.textContent = "💡 ON";
      darkOverlay.classList.add("hidden");

      inputs.forEach(input => {
        input.disabled = false;
      });

    } else {
      lampToggle.textContent = "💡 OFF";
      darkOverlay.classList.remove("hidden");

      inputs.forEach(input => {
        input.disabled = true;
      });
    }
  });
});