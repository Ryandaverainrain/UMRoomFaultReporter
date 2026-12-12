// ============================================================
// SHARED HELPERS — UMRoomFaultReporter
// ============================================================
document.documentElement.classList.add("js");

window.UMRFR = {
  setButtonLoading(btn, isLoading, loadingText) {
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.originalHtml) {
        btn.dataset.originalHtml = btn.innerHTML;
      }
      btn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>${this.escapeHtml(loadingText || "Please wait...")}</span>`;
      btn.disabled = true;
    } else {
      if (btn.dataset.originalHtml) {
        btn.innerHTML = btn.dataset.originalHtml;
      }
      btn.disabled = false;
    }
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  formatDate(isoString) {
    if (!isoString) return "—";
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      }).format(new Date(isoString));
    } catch (_) {
      return new Date(isoString).toLocaleString();
    }
  },

  fallbackImageDataUri() {
    return "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='400' viewBox='0 0 640 400'%3E%3Crect width='640' height='400' fill='%23F2EDE6'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-size='18' fill='%236B635C'%3EPhoto unavailable%3C/text%3E%3C/svg%3E";
  },

  pinIconSvg() {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;
  },

  // Unified Modal Controller
  _lastFocusedEl: null,

  openModal(idOrEl) {
    const modal = typeof idOrEl === "string" ? document.getElementById(idOrEl) : idOrEl;
    if (!modal) return;
    this._lastFocusedEl = document.activeElement;
    modal.hidden = false;
    modal.classList.add("active");
    modal.style.display = "flex";
    document.body.style.overflow = "hidden";

    const focusTarget = modal.querySelector("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
    if (focusTarget) {
      setTimeout(() => focusTarget.focus(), 30);
    }
  },

  closeModal(idOrEl) {
    const modal = typeof idOrEl === "string" ? document.getElementById(idOrEl) : idOrEl;
    if (!modal) return;
    modal.classList.remove("active");
    modal.style.display = "none";
    document.body.style.overflow = "";
    if (this._lastFocusedEl && typeof this._lastFocusedEl.focus === "function") {
      this._lastFocusedEl.focus();
      this._lastFocusedEl = null;
    }
  },

  // Accessible Toast Notifications
  toast(message, type = "info", durationMs = 3400) {
    let container = document.getElementById("umrfrToastContainer");
    if (!container) {
      container = document.createElement("div");
      container.id = "umrfrToastContainer";
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      document.body.appendChild(container);
    }
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.setAttribute("role", "status");
    el.textContent = message;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "opacity 180ms ease, transform 180ms ease";
      setTimeout(() => el.remove(), 200);
    }, durationMs);
  },

  // 60-second resend cooldown on OTP buttons
  startSendCooldown(btn, storageKey, seconds = 60) {
    const key = "umrfr_cooldown_" + storageKey;
    localStorage.setItem(key, Date.now().toString());
    this._tickCooldown(btn, key, seconds);
  },

  checkExistingCooldown(btn, storageKey, seconds = 60) {
    const key = "umrfr_cooldown_" + storageKey;
    const last = parseInt(localStorage.getItem(key) || "0", 10);
    const remaining = seconds - Math.floor((Date.now() - last) / 1000);
    if (remaining > 0) {
      this._tickCooldown(btn, key, seconds);
      return true;
    }
    return false;
  },

  _tickCooldown(btn, key, seconds) {
    if (!btn) return;
    btn.dataset.originalText = btn.dataset.originalText || btn.textContent;
    const interval = setInterval(() => {
      const last = parseInt(localStorage.getItem(key) || "0", 10);
      const remaining = seconds - Math.floor((Date.now() - last) / 1000);
      if (remaining <= 0) {
        clearInterval(interval);
        btn.disabled = false;
        btn.textContent = btn.dataset.originalText;
      } else {
        btn.disabled = true;
        btn.textContent = `Resend in ${remaining}s`;
      }
    }, 500);
  },

  // Auto-logout after inactivity
  startInactivityGuard(supabaseClient, thresholdMs, redirectUrl, storageKey) {
    const key = "umrfr_last_activity_" + storageKey;
    const markActive = () => localStorage.setItem(key, Date.now().toString());
    markActive();

    ["click", "keydown", "scroll", "touchstart"].forEach(evt => {
      document.addEventListener(evt, markActive, { passive: true });
    });

    setInterval(async () => {
      const last = parseInt(localStorage.getItem(key) || "0", 10);
      if (Date.now() - last > thresholdMs) {
        await supabaseClient.auth.signOut();
        window.location.href = redirectUrl;
      }
    }, 30000);
  }
};

document.addEventListener("DOMContentLoaded", () => {
  // 1. Mobile Navigation Drawer
  const menuToggle = document.getElementById("menuToggle");
  const navDrawer = document.getElementById("navDrawer");
  const navOverlay = document.getElementById("navDrawerOverlay");
  const drawerClose = document.getElementById("drawerClose");

  function openDrawer() {
    if (!navDrawer) return;
    navDrawer.classList.add("active");
    if (navOverlay) navOverlay.classList.add("active");
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    if (drawerClose) setTimeout(() => drawerClose.focus(), 40);
  }

  function closeDrawer() {
    if (!navDrawer) return;
    navDrawer.classList.remove("active");
    if (navOverlay) navOverlay.classList.remove("active");
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }

  if (menuToggle && navDrawer) {
    menuToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = navDrawer.classList.contains("active");
      isOpen ? closeDrawer() : openDrawer();
    });
  }

  if (drawerClose) drawerClose.addEventListener("click", closeDrawer);
  if (navOverlay) navOverlay.addEventListener("click", closeDrawer);

  if (navDrawer) {
    navDrawer.querySelectorAll("a.drawer-item").forEach(link => {
      link.addEventListener("click", closeDrawer);
    });
  }

  // Close drawer or active modals on Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (navDrawer && navDrawer.classList.contains("active")) {
        closeDrawer();
      }
      document.querySelectorAll(".modal-overlay.active").forEach(m => {
        if (m.id !== "disclaimerModal") {
          UMRFR.closeModal(m);
        }
      });
    }
  });

  // Backdrop click closes non-blocking modals
  document.querySelectorAll(".modal-overlay").forEach(overlay => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay && overlay.id !== "disclaimerModal") {
        UMRFR.closeModal(overlay);
      }
    });
  });

  // 2. First-Time Visitor Academic Project Disclaimer Modal
  const disclaimerModal = document.getElementById("disclaimerModal");
  const closeModalBtn = document.getElementById("closeModalBtn");

  if (disclaimerModal && closeModalBtn) {
    const hasAcknowledged = localStorage.getItem("umdcDisclaimerAcknowledged");
    if (!hasAcknowledged) {
      UMRFR.openModal(disclaimerModal);
    }

    closeModalBtn.addEventListener("click", () => {
      UMRFR.closeModal(disclaimerModal);
      localStorage.setItem("umdcDisclaimerAcknowledged", "true");
    });
  }

  // 3. Progressive Scroll Reveals with Guaranteed Fallback
  const revealEls = document.querySelectorAll(".reveal");
  if (revealEls.length > 0) {
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
        });
      }, { rootMargin: "0px 0px -40px 0px", threshold: 0.05 });

      revealEls.forEach(el => observer.observe(el));
    } else {
      revealEls.forEach(el => el.classList.add("revealed"));
    }

    // Safety fallback so no element ever stays invisible
    setTimeout(() => {
      revealEls.forEach(el => el.classList.add("revealed"));
    }, 650);
  }
});

// Secret Easter egg listener on About page (CSP-compliant, ignores inputs)
document.addEventListener("DOMContentLoaded", () => {
  if (!window.location.pathname.includes("about")) return;
  let typedKeys = "";
  const secretCode = "devryan";
  document.addEventListener("keydown", (event) => {
    const tag = (event.target && event.target.tagName) ? event.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (event.key.length !== 1) return;
    typedKeys = (typedKeys + event.key.toLowerCase()).slice(-secretCode.length);
    if (typedKeys === secretCode) {
      window.location.href = "dev.html";
    }
  });
});
