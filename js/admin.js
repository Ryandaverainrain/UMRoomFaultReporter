// INITIALIZE SUPABASE
const SUPABASE_URL = 'https://jxrcwlrhslvnensjuguc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VgqXILKX-W4SLAsojQWNGw_ngHksJCU';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STATUSES = ["Reported", "Processing", "Completed"];
const SECTIONS = [
  { status: "Reported", label: "Active (Not Yet Processed)", cls: "reported" },
  { status: "Processing", label: "Processing", cls: "processing" },
  { status: "Completed", label: "Completed", cls: "completed" }
];

let adminTicketsCache = [];
let adminSearchQuery = "";
let adminStatusFilter = "";

document.addEventListener("DOMContentLoaded", async () => {
  const isAdmin = await checkAdminSession();
  if (!isAdmin) return;

  const checkingEl = document.getElementById("adminCheckingMessage");
  const contentEl = document.getElementById("adminContent");
  if (checkingEl) checkingEl.style.display = "none";
  if (contentEl) {
    contentEl.hidden = false;
    contentEl.style.display = "block";
  }

  // Auto-logout after 10 minutes of inactivity
  UMRFR.startInactivityGuard(supabaseClient, 10 * 60 * 1000, "login.html", "admin");

  await Promise.all([loadAdminTickets(), loadRoster(), initCooldownSettings()]);
  initRosterToggle();
  initSectionNavigation();
  initSearchAndFilters();
  initPhotoLightbox();
  initRealtimeUpdates();

  const handleLogout = async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  };

  ["logoutBtn", "logoutBtnMenu", "logoutBtnMenuDrawer"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        handleLogout();
      });
    }
  });
});

async function checkAdminSession() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    window.location.href = "login.html";
    return false;
  }

  const { data, error } = await supabaseClient
    .from("admins")
    .select("user_id")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error || !data) {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
    return false;
  }

  return true;
}

// Section Navigation (supports "all" overview or focused section)
function initSectionNavigation() {
  const links = document.querySelectorAll("[data-section]");
  const sections = document.querySelectorAll(".admin-section");

  function setSection(target) {
    links.forEach(l => l.classList.toggle("active", l.dataset.section === target));

    if (target === "all" || target === "dashboard") {
      sections.forEach(sec => {
        sec.hidden = false;
        sec.style.display = "block";
      });
    } else {
      sections.forEach(sec => {
        const match = sec.id === target;
        sec.hidden = !match;
        sec.style.display = match ? "block" : "none";
      });
    }
  }

  links.forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const target = link.dataset.section;
      setSection(target);
      if (target !== "all" && target !== "dashboard") {
        const el = document.getElementById(target);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // Show all sections on initial load so stats, reports, roster, and settings are immediately reachable
  setSection("dashboard");
}

function initSearchAndFilters() {
  const searchInput = document.getElementById("reportsSearch");
  const statusSelect = document.getElementById("statusFilter");

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      adminSearchQuery = e.target.value.trim().toLowerCase();
      renderAdminTickets();
    });
  }

  if (statusSelect) {
    statusSelect.addEventListener("change", (e) => {
      adminStatusFilter = e.target.value;
      renderAdminTickets();
    });
  }
}

function initPhotoLightbox() {
  const closeBtn = document.getElementById("photoModalCloseBtn");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => UMRFR.closeModal("photoModal"));
  }
}

window.openPhotoLightbox = function(imageUrl, captionText) {
  const img = document.getElementById("photoModalImg");
  const cap = document.getElementById("photoModalCaption");
  const extLink = document.getElementById("photoModalExternal");
  if (img) {
    img.src = imageUrl;
    img.onerror = () => { img.src = UMRFR.fallbackImageDataUri(); };
  }
  if (cap) cap.textContent = captionText || "";
  if (extLink) extLink.href = imageUrl;
  UMRFR.openModal("photoModal");
};

function initRealtimeUpdates() {
  try {
    supabaseClient
      .channel("admin-fault-tickets")
      .on("postgres_changes", { event: "*", schema: "public", table: "fault_tickets" }, () => {
        loadAdminTickets();
      })
      .subscribe();
  } catch (err) {
    console.warn("Realtime subscription unavailable:", err);
  }
}

// Report Cooldown Settings
async function initCooldownSettings() {
  const row = document.getElementById("cooldownSelectRow");
  if (!row) return;
  const buttons = row.querySelectorAll(".cooldown-option-btn");

  try {
    const { data } = await supabaseClient
      .from("app_settings")
      .select("value")
      .eq("key", "report_cooldown_minutes")
      .maybeSingle();

    const current = data ? data.value : "10";
    buttons.forEach(btn => btn.classList.toggle("active", btn.dataset.minutes === current));
  } catch (err) {
    console.error("Error loading cooldown setting:", err);
  }

  buttons.forEach(btn => {
    btn.addEventListener("click", async () => {
      UMRFR.setButtonLoading(btn, true, "Saving...");
      try {
        const { error } = await supabaseClient
          .from("app_settings")
          .update({ value: btn.dataset.minutes, updated_at: new Date().toISOString() })
          .eq("key", "report_cooldown_minutes");
        if (error) throw error;
        buttons.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        UMRFR.toast(`Cooldown updated to ${btn.dataset.minutes} min.`, "success");
      } catch (err) {
        console.error("Error saving cooldown setting:", err);
        UMRFR.toast("Couldn't save cooldown setting. Please try again.", "error");
      } finally {
        UMRFR.setButtonLoading(btn, false);
      }
    });
  });
}

// Student Roster
function initRosterToggle() {
  const btn = document.getElementById("rosterToggleBtn");
  const grid = document.getElementById("rosterGrid");
  if (!btn || !grid) return;

  btn.addEventListener("click", () => {
    const isHidden = grid.hidden || grid.style.display === "none";
    grid.hidden = !isHidden;
    grid.style.display = isHidden ? "grid" : "none";
    btn.textContent = isHidden ? "Hide Roster" : (btn.dataset.showLabel || "Show Roster");
  });
}

async function loadRoster() {
  const grid = document.getElementById("rosterGrid");
  const toggleBtn = document.getElementById("rosterToggleBtn");
  if (!grid || !toggleBtn) return;

  try {
    const { data: students, error } = await supabaseClient
      .from("students")
      .select("student_id, last_name, first_name, year_program, user_id")
      .order("last_name", { ascending: true });

    if (error) throw error;

    const label = `Show Roster (${students ? students.length : 0})`;
    toggleBtn.dataset.showLabel = label;
    if (grid.hidden || grid.style.display === "none") {
      toggleBtn.textContent = label;
    }

    if (!students || students.length === 0) {
      grid.innerHTML = "<p class='admin-empty-note'>No students in the database yet.</p>";
      return;
    }

    grid.innerHTML = "";
    students.forEach(s => {
      const activated = !!s.user_id;
      const card = document.createElement("div");
      card.className = `roster-card ${activated ? "activated" : "pending"}`;
      card.innerHTML = `
        <div class="roster-card-name">${UMRFR.escapeHtml(s.first_name)} ${UMRFR.escapeHtml(s.last_name)}</div>
        <div class="roster-card-detail">ID: ${UMRFR.escapeHtml(s.student_id)} · ${UMRFR.escapeHtml(s.year_program)}</div>
        <span class="roster-status-badge ${activated ? "activated" : "pending"}">${activated ? "Activated" : "Not Activated"}</span>
      `;
      grid.appendChild(card);
    });
  } catch (err) {
    console.error("Error loading roster:", err);
    grid.innerHTML = "<p class='admin-empty-note' style='color: var(--color-error);'>Failed to load student roster.</p>";
  }
}

// Tickets
function updateDashboardStats(tickets) {
  const total = tickets.length;
  const activeCount = tickets.filter(t => t.status === "Reported").length;
  const processingCount = tickets.filter(t => t.status === "Processing").length;
  const completedCount = tickets.filter(t => t.status === "Completed").length;

  const map = {
    statSubmitted: total,
    statActive: activeCount,
    statProcessing: processingCount,
    statCompleted: completedCount,
    reportsBadge: activeCount
  };

  Object.entries(map).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  });
}

function buildAdminCard(ticket) {
  const card = document.createElement("article");
  card.className = "admin-ticket-card";

  const statusButtons = STATUSES.map(s => {
    const activeClass = ticket.status === s ? `active-${s.toLowerCase()}` : "";
    return `<button type="button" class="status-btn ${activeClass}" data-status="${s}">${s}</button>`;
  }).join("");

  const safeCaption = `${ticket.classroom_name} — ${ticket.equipment_name} (${ticket.report_code})`;
  const imageControls = ticket.image_url
    ? `<div class="admin-photo-actions">
         <button type="button" class="admin-image-link inspect-photo-btn">Inspect Photo Proof</button>
         <a href="${UMRFR.escapeHtml(ticket.image_url)}" target="_blank" rel="noopener" class="admin-image-link">Open Full Tab ↗</a>
       </div>`
    : "";

  card.innerHTML = `
    <div class="admin-ticket-top">
      <div>
        <div class="admin-ticket-title">${UMRFR.escapeHtml(ticket.classroom_name)} — ${UMRFR.escapeHtml(ticket.equipment_name)}</div>
        <div class="admin-ticket-code">${UMRFR.escapeHtml(ticket.report_code)} · ${UMRFR.formatDate(ticket.created_at)}</div>
      </div>
    </div>
    <p class="admin-ticket-details"><strong>Reported by:</strong> ${UMRFR.escapeHtml(ticket.reporter_name)} (${UMRFR.escapeHtml(ticket.reporter_type)})</p>
    <p class="admin-ticket-details"><strong>Spot in room:</strong> ${UMRFR.escapeHtml(ticket.location_in_room || "—")}</p>
    ${ticket.reference_point ? `<div class="ticket-ref-point">${UMRFR.pinIconSvg()}<span>Photo shot at: ${ticket.reference_point === "Whiteboard" ? "Near Whiteboard" : "Near Entrance/Exit"}</span></div>` : ""}
    <div class="admin-ticket-desc">"${UMRFR.escapeHtml(ticket.issue_description)}"</div>
    ${imageControls}
    <div class="status-toggle-row">${statusButtons}</div>
    <div class="card-actions-row">
      <button type="button" class="delete-btn">Delete Report</button>
    </div>
  `;

  card.querySelectorAll(".status-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (ticket.status === btn.dataset.status) return;
      updateTicketStatus(ticket.id, btn.dataset.status, btn);
    });
  });

  const inspectBtn = card.querySelector(".inspect-photo-btn");
  if (inspectBtn) {
    inspectBtn.addEventListener("click", () => openPhotoLightbox(ticket.image_url, safeCaption));
  }

  card.querySelector(".delete-btn").addEventListener("click", (e) => {
    deleteTicket(ticket.id, ticket.report_code, e.currentTarget);
  });

  return card;
}

function renderAdminTickets() {
  const container = document.getElementById("adminSections");
  if (!container) return;

  if (!adminTicketsCache || adminTicketsCache.length === 0) {
    container.innerHTML = "<p class='admin-empty-note'>No active reports found.</p>";
    return;
  }

  const filtered = adminTicketsCache.filter(t => {
    if (adminStatusFilter && t.status !== adminStatusFilter) return false;
    if (!adminSearchQuery) return true;
    const haystack = [
      t.report_code,
      t.classroom_name,
      t.equipment_name,
      t.location_in_room,
      t.reporter_name,
      t.issue_description
    ].join(" ").toLowerCase();
    return haystack.includes(adminSearchQuery);
  });

  if (filtered.length === 0) {
    container.innerHTML = "<p class='admin-empty-note'>No reports match your search or status filter.</p>";
    return;
  }

  container.innerHTML = "";
  const visibleSections = adminStatusFilter
    ? SECTIONS.filter(s => s.status === adminStatusFilter)
    : SECTIONS;

  visibleSections.forEach(section => {
    const sectionTickets = filtered.filter(t => t.status === section.status);

    const sectionEl = document.createElement("div");
    sectionEl.className = "admin-status-section";

    const title = document.createElement("h3");
    title.className = `admin-status-section-title section-${section.cls}`;
    title.innerHTML = `<span>${section.label}</span><span class="admin-status-section-count">${sectionTickets.length}</span>`;
    sectionEl.appendChild(title);

    if (sectionTickets.length === 0) {
      const empty = document.createElement("p");
      empty.className = "admin-empty-note";
      empty.textContent = `Nothing in "${section.label}" right now.`;
      sectionEl.appendChild(empty);
    } else {
      const grid = document.createElement("div");
      grid.className = "admin-tickets-grid";
      sectionTickets.forEach(ticket => grid.appendChild(buildAdminCard(ticket)));
      sectionEl.appendChild(grid);
    }

    container.appendChild(sectionEl);
  });
}

async function loadAdminTickets() {
  const container = document.getElementById("adminSections");
  if (!container) return;

  try {
    const { data: tickets, error } = await supabaseClient
      .from('fault_tickets')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    adminTicketsCache = tickets || [];
    updateDashboardStats(adminTicketsCache);
    renderAdminTickets();
  } catch (error) {
    console.error("Error loading tickets:", error);
    container.innerHTML = "<p class='admin-empty-note' style='color: var(--color-error);'>Error loading reports. Please check your connection.</p>";
  }
}

window.updateTicketStatus = async function(ticketId, newStatus, btn) {
  if (btn) UMRFR.setButtonLoading(btn, true, "...");
  try {
    const payload = { status: newStatus };
    if (newStatus === "Completed") {
      payload.resolved_at = new Date().toISOString();
    }
    const { error } = await supabaseClient
      .from('fault_tickets')
      .update(payload)
      .eq('id', ticketId);

    if (error) throw error;
    UMRFR.toast(`Status updated to ${newStatus}.`, "success");
    await loadAdminTickets();
  } catch (error) {
    console.error("Error updating status:", error);
    UMRFR.toast("Failed to update status.", "error");
    if (btn) UMRFR.setButtonLoading(btn, false);
  }
};

window.deleteTicket = async function(ticketId, reportCode, btn) {
  const confirmed = confirm(`Permanently delete report ${reportCode}? This cannot be undone.`);
  if (!confirmed) return;

  if (btn) UMRFR.setButtonLoading(btn, true, "Deleting...");
  try {
    const { error } = await supabaseClient
      .from('fault_tickets')
      .delete()
      .eq('id', ticketId);

    if (error) throw error;
    UMRFR.toast(`Report ${reportCode} deleted.`, "info");
    await loadAdminTickets();
  } catch (error) {
    console.error("Error deleting ticket:", error);
    UMRFR.toast("Failed to delete report.", "error");
    if (btn) UMRFR.setButtonLoading(btn, false);
  }
};
