// INITIALIZE SUPABASE
const SUPABASE_URL = 'https://jxrcwlrhslvnensjuguc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VgqXILKX-W4SLAsojQWNGw_ngHksJCU';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const SECTIONS = [
  { status: "Reported", label: "Active (Not Yet Processed)", cls: "reported" },
  { status: "Processing", label: "Processing", cls: "processing" },
  { status: "Completed", label: "Completed", cls: "completed" }
];

let allTickets = [];
let activeStatusFilter = "ALL";
let searchQuery = "";

document.addEventListener("DOMContentLoaded", async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    window.location.href = "student-login.html";
    return;
  }
  UMRFR.startInactivityGuard(supabaseClient, 12 * 60 * 60 * 1000, "student-login.html", "student");

  await loadTickets();

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderTickets();
    });
  }

  document.querySelectorAll(".status-pill-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".status-pill-btn").forEach(b => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      activeStatusFilter = btn.dataset.status || "ALL";
      renderTickets();
    });
  });
});

function badgeClassFor(status) {
  if (status === "Processing") return "badge-processing";
  if (status === "Completed") return "badge-completed";
  return "badge-reported";
}

function buildCard(ticket) {
  const badgeClass = badgeClassFor(ticket.status);
  const formattedDate = UMRFR.formatDate(ticket.created_at);

  const card = document.createElement("article");
  card.className = "ticket-card";
  card.innerHTML = `
    <div class="ticket-image-wrap">
      <img src="${UMRFR.escapeHtml(ticket.image_url)}" alt="Fault evidence for ${UMRFR.escapeHtml(ticket.classroom_name)}" class="ticket-image" loading="lazy">
    </div>
    <div class="ticket-content">
      <div class="ticket-header-row">
        <span class="report-code">${UMRFR.escapeHtml(ticket.report_code)}</span>
        <span class="badge ${badgeClass}">${UMRFR.escapeHtml(ticket.status)}</span>
      </div>
      <div class="ticket-details">
        <p><strong>Room:</strong> ${UMRFR.escapeHtml(ticket.classroom_name)}${ticket.location_in_room ? " — " + UMRFR.escapeHtml(ticket.location_in_room) : ""}</p>
        <p><strong>Equipment:</strong> ${UMRFR.escapeHtml(ticket.equipment_name)}</p>
        <p><strong>Reporter:</strong> ${UMRFR.escapeHtml(ticket.reporter_name)} (${UMRFR.escapeHtml(ticket.reporter_type)})</p>
        ${ticket.reference_point ? `<div class="ticket-ref-point">${UMRFR.pinIconSvg()}<span>Photo shot at: ${ticket.reference_point === "Whiteboard" ? "Near Whiteboard" : "Near Entrance/Exit"}</span></div>` : ""}
      </div>
      <div class="ticket-description">"${UMRFR.escapeHtml(ticket.issue_description)}"</div>
      <div class="ticket-date">Submitted: ${formattedDate}</div>
    </div>
  `;
  const img = card.querySelector(".ticket-image");
  img.addEventListener("error", () => {
    img.src = UMRFR.fallbackImageDataUri();
  }, { once: true });

  return card;
}

function renderTickets() {
  const container = document.getElementById("reportsSections");
  if (!container) return;

  if (!allTickets || allTickets.length === 0) {
    container.innerHTML = `<p class="no-results">No fault reports have been submitted yet.</p>`;
    return;
  }

  const filtered = allTickets.filter(t => {
    if (activeStatusFilter !== "ALL" && t.status !== activeStatusFilter) return false;
    if (!searchQuery) return true;
    const haystack = [
      t.report_code,
      t.classroom_name,
      t.equipment_name,
      t.location_in_room,
      t.reporter_name,
      t.issue_description
    ].join(" ").toLowerCase();
    return haystack.includes(searchQuery);
  });

  if (filtered.length === 0) {
    container.innerHTML = `<p class="no-results">No matching fault reports found for your current filter.</p>`;
    return;
  }

  container.innerHTML = "";
  const visibleSections = activeStatusFilter === "ALL"
    ? SECTIONS
    : SECTIONS.filter(s => s.status === activeStatusFilter);

  visibleSections.forEach(section => {
    const sectionTickets = filtered.filter(t => t.status === section.status);

    const sectionEl = document.createElement("section");
    sectionEl.className = "status-section";

    const title = document.createElement("h3");
    title.className = `status-section-title section-${section.cls}`;
    title.innerHTML = `<span>${section.label}</span><span class="status-section-count">${sectionTickets.length}</span>`;
    sectionEl.appendChild(title);

    if (sectionTickets.length === 0) {
      const empty = document.createElement("p");
      empty.className = "no-results";
      empty.textContent = `No reports in "${section.label}" right now.`;
      sectionEl.appendChild(empty);
    } else {
      const grid = document.createElement("div");
      grid.className = "tickets-grid";
      sectionTickets.forEach(ticket => grid.appendChild(buildCard(ticket)));
      sectionEl.appendChild(grid);
    }

    container.appendChild(sectionEl);
  });
}

async function loadTickets() {
  const container = document.getElementById("reportsSections");
  try {
    const { data: tickets, error } = await supabaseClient
      .from('fault_tickets')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    allTickets = tickets || [];
    renderTickets();
  } catch (err) {
    console.error("Error loading tickets:", err);
    container.innerHTML = `<p class="no-results" style="color: var(--color-error);">Failed to load reports from database. Please refresh and try again.</p>`;
  }
}
