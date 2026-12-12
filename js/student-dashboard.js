// INITIALIZE SUPABASE
const SUPABASE_URL = 'https://jxrcwlrhslvnensjuguc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VgqXILKX-W4SLAsojQWNGw_ngHksJCU';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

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

  UMRFR.startInactivityGuard(supabaseClient, 12 * 60 * 60 * 1000, "student-login.html", "student");

  try {
    const { data, error } = await supabaseClient
      .from("students")
      .select("*")
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (error) throw error;

    if (data) {
      document.getElementById("dashboardWelcome").textContent = `Welcome, ${data.first_name}!`;
      document.getElementById("dashboardSub").textContent = `${data.year_program} · ID ${data.student_id}`;
      document.getElementById("dashboardAvatar").textContent = data.first_name.charAt(0).toUpperCase();
    }
  } catch (err) {
    console.error("Error loading profile:", err);
  }

  // Load Student Ticket Stats & Recent Submissions
  try {
    const { data: tickets, error } = await supabaseClient
      .from("fault_tickets")
      .select("*")
      .eq("student_user_id", session.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const list = tickets || [];
    const total = list.length;
    const inProgress = list.filter(t => t.status === "Reported" || t.status === "Processing").length;
    const resolved = list.filter(t => t.status === "Completed").length;

    const subEl = document.getElementById("statSubmitted");
    const actEl = document.getElementById("statActive");
    const compEl = document.getElementById("statCompleted");
    if (subEl) subEl.textContent = total;
    if (actEl) actEl.textContent = inProgress;
    if (compEl) compEl.textContent = resolved;

    const recentWrap = document.getElementById("recentReportsList");
    if (recentWrap) {
      if (list.length === 0) {
        recentWrap.innerHTML = `<p class="no-results">No fault reports submitted yet. Tap <strong>Report a Fault</strong> above when you spot a classroom issue.</p>`;
      } else {
        recentWrap.innerHTML = "";
        const grid = document.createElement("div");
        grid.className = "tickets-grid";
        list.slice(0, 3).forEach(ticket => {
          const card = document.createElement("article");
          card.className = "ticket-card";
          card.innerHTML = `
            <div class="ticket-content">
              <div class="ticket-header-row">
                <span class="report-code">${UMRFR.escapeHtml(ticket.report_code)}</span>
                <span class="badge ${badgeClassFor(ticket.status)}">${UMRFR.escapeHtml(ticket.status)}</span>
              </div>
              <div class="ticket-details">
                <p><strong>Room:</strong> ${UMRFR.escapeHtml(ticket.classroom_name)}${ticket.location_in_room ? " — " + UMRFR.escapeHtml(ticket.location_in_room) : ""}</p>
                <p><strong>Equipment:</strong> ${UMRFR.escapeHtml(ticket.equipment_name)}</p>
              </div>
              <div class="ticket-date">Submitted ${UMRFR.formatDate(ticket.created_at)}</div>
            </div>
          `;
          grid.appendChild(card);
        });
        recentWrap.appendChild(grid);
      }
    }
  } catch (err) {
    console.error("Error loading student ticket stats:", err);
  }

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "index.html";
  });
});
