const SUPABASE_URL = 'https://jxrcwlrhslvnensjuguc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VgqXILKX-W4SLAsojQWNGw_ngHksJCU';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentSession = null;
let editingTicketId = null;

function badgeClassFor(status) {
  if (status === "Processing") return "badge-processing";
  if (status === "Completed") return "badge-completed";
  return "badge-reported";
}

document.addEventListener("DOMContentLoaded", async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    window.location.href = "student-login.html";
    return;
  }
  currentSession = session;

  UMRFR.startInactivityGuard(supabaseClient, 12 * 60 * 60 * 1000, "student-login.html", "student");

  loadMyReports();

  document.getElementById("editCancelBtn").addEventListener("click", closeEditModal);
  const editCloseBtn = document.getElementById("editCloseBtn");
  if (editCloseBtn) editCloseBtn.addEventListener("click", closeEditModal);
  document.getElementById("editSaveBtn").addEventListener("click", saveEdit);

  const editRoomInput = document.getElementById("editClassroomName");
  if (editRoomInput) {
    editRoomInput.addEventListener("input", (e) => {
      e.target.value = e.target.value.toUpperCase();
    });
  }
});

function closeEditModal() {
  UMRFR.closeModal("editModal");
  editingTicketId = null;
}

async function loadMyReports() {
  const grid = document.getElementById("myReportsGrid");
  try {
    const { data: tickets, error } = await supabaseClient
      .from("fault_tickets")
      .select("*")
      .eq("student_user_id", currentSession.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!tickets || tickets.length === 0) {
      grid.innerHTML = `<p class="no-results">You haven't submitted any reports yet. Head to <strong>Report a Fault</strong> to submit one.</p>`;
      return;
    }

    grid.innerHTML = "";
    tickets.forEach(ticket => {
      const badgeClass = badgeClassFor(ticket.status);
      const submittedDate = UMRFR.formatDate(ticket.created_at);
      const editedNote = ticket.edited_at
        ? `<div class="ticket-edited-note">Edited: ${UMRFR.formatDate(ticket.edited_at)}</div>`
        : "";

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
            ${ticket.reference_point ? `<div class="ticket-ref-point">${UMRFR.pinIconSvg()}<span>Photo shot at: ${ticket.reference_point === "Whiteboard" ? "Near Whiteboard" : "Near Entrance/Exit"}</span></div>` : ""}
          </div>
          <div class="ticket-description">"${UMRFR.escapeHtml(ticket.issue_description)}"</div>
          <div class="ticket-date">Submitted: ${submittedDate}</div>
          ${editedNote}
          <div class="ticket-actions-row">
            <button type="button" class="btn btn-secondary btn-sm ticket-edit-btn">Edit Details</button>
          </div>
        </div>
      `;

      const img = card.querySelector(".ticket-image");
      img.addEventListener("error", () => {
        img.src = UMRFR.fallbackImageDataUri();
      }, { once: true });

      card.querySelector(".ticket-edit-btn").addEventListener("click", () => openEditModal(ticket));
      grid.appendChild(card);
    });
  } catch (err) {
    console.error("Error loading your reports:", err);
    grid.innerHTML = `<p class="no-results" style="color: var(--color-error);">Failed to load your reports.</p>`;
  }
}

function openEditModal(ticket) {
  editingTicketId = ticket.id;
  document.getElementById("editClassroomName").value = ticket.classroom_name;
  document.getElementById("editEquipmentName").value = ticket.equipment_name;
  document.getElementById("editLocationInRoom").value = ticket.location_in_room || "";
  document.getElementById("editDescription").value = ticket.issue_description;
  const errEl = document.getElementById("editError");
  errEl.textContent = "";
  errEl.classList.remove("visible");
  UMRFR.openModal("editModal");
}

async function saveEdit() {
  const saveBtn = document.getElementById("editSaveBtn");
  const classroomName = document.getElementById("editClassroomName").value.trim().toUpperCase();
  const equipmentName = document.getElementById("editEquipmentName").value.trim();
  const locationInRoom = document.getElementById("editLocationInRoom").value.trim();
  const description = document.getElementById("editDescription").value.trim();
  const errEl = document.getElementById("editError");

  if (!classroomName || !equipmentName || !locationInRoom || !description) {
    errEl.textContent = "Please fill in every field.";
    errEl.classList.add("visible");
    return;
  }

  UMRFR.setButtonLoading(saveBtn, true, "Saving...");
  try {
    const { error } = await supabaseClient
      .from("fault_tickets")
      .update({
        classroom_name: classroomName,
        equipment_name: equipmentName,
        location_in_room: locationInRoom,
        issue_description: description,
        edited_at: new Date().toISOString()
      })
      .eq("id", editingTicketId)
      .eq("student_user_id", currentSession.user.id);

    if (error) throw error;

    closeEditModal();
    UMRFR.toast("Report updated successfully.", "success");
    loadMyReports();
  } catch (err) {
    console.error("Error saving edit:", err);
    errEl.textContent = "Couldn't save your changes. Please try again.";
    errEl.classList.add("visible");
  } finally {
    UMRFR.setButtonLoading(saveBtn, false);
  }
}
