(function () {
  const storageKey = "wtech-color-theme";
  const root = document.documentElement;
  const validThemes = ["dark", "light"];
  let activeTheme = "dark";
  const controls = [];

  try {
    const savedTheme = window.localStorage.getItem(storageKey);
    if (validThemes.includes(savedTheme)) {
      activeTheme = savedTheme;
    }
  } catch (error) {
    console.warn("Theme preference could not be read from local storage.", error);
  }

  root.dataset.theme = activeTheme;

  function updateControls() {
    const nextTheme = activeTheme === "light" ? "dark" : "light";

    controls.forEach(function (control) {
      control.sun.hidden = activeTheme !== "light";
      control.moon.hidden = activeTheme !== "dark";
      control.label.textContent = activeTheme === "light" ? "Light mode" : "Dark mode";
      control.button.setAttribute("aria-label", "Switch to " + nextTheme + " mode");
      control.button.setAttribute("aria-pressed", String(activeTheme === "light"));
      control.button.title = "Switch to " + nextTheme + " mode";
    });
  }

  function setTheme(theme) {
    activeTheme = theme;
    root.dataset.theme = activeTheme;

    try {
      window.localStorage.setItem(storageKey, activeTheme);
    } catch (error) {
      console.warn("Theme preference could not be saved to local storage.", error);
    }

    updateControls();
  }

  function createControl(placement) {
    const button = document.createElement("button");
    const sun = document.createElement("span");
    const moon = document.createElement("span");
    const label = document.createElement("span");

    button.type = "button";
    button.className = "theme-toggle theme-toggle--" + placement;
    sun.className = "theme-toggle__icon theme-toggle__icon--sun";
    sun.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>';
    sun.setAttribute("aria-hidden", "true");
    moon.className = "theme-toggle__icon theme-toggle__icon--moon";
    moon.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.2 15.8A8.5 8.5 0 0 1 8.2 3.8 8.5 8.5 0 1 0 20.2 15.8Z"></path></svg>';
    moon.setAttribute("aria-hidden", "true");
    label.className = "theme-toggle__label";

    button.appendChild(sun);
    button.appendChild(moon);
    button.appendChild(label);
    button.addEventListener("click", function () {
      setTheme(activeTheme === "light" ? "dark" : "light");
    });

    controls.push({ button: button, sun: sun, moon: moon, label: label });
    return button;
  }

  function initializeControls() {
    const header = document.querySelector(".header");
    const navbar = document.getElementById("navbar");

    if (!header || !navbar) {
      console.error("Theme controls require the shared header and navigation.");
      return;
    }

    const desktopControl = createControl("desktop");
    const mobileControl = createControl("mobile");
    const loginLink = header.querySelector(".header-login-btn");

    if (loginLink) {
      header.insertBefore(desktopControl, loginLink);
    } else {
      header.appendChild(desktopControl);
    }

    navbar.appendChild(mobileControl);
    updateControls();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeControls, { once: true });
  } else {
    initializeControls();
  }
})();
