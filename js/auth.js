// INITIALIZE SUPABASE CREDENTIALS
const SUPABASE_URL = 'https://jxrcwlrhslvnensjuguc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VgqXILKX-W4SLAsojQWNGw_ngHksJCU';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function isUserAnAdmin(userId) {
  const { data, error } = await supabaseClient
    .from("admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("Admin check failed:", error);
    return false;
  }
  return !!data;
}

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");
  const loginBtn = document.getElementById("loginBtn");
  const errorMessage = document.getElementById("errorMessage");

  // Password show/hide toggle
  document.querySelectorAll(".password-toggle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.textContent = isHidden ? "HIDE" : "SHOW";
      btn.setAttribute("aria-pressed", String(isHidden));
    });
  });

  checkSession();

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const email = document.getElementById("adminEmail").value.trim();
      const password = document.getElementById("adminPassword").value;

      UMRFR.setButtonLoading(loginBtn, true, "Authenticating...");
      errorMessage.hidden = true;
      errorMessage.style.display = "none";

      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        const admin = await isUserAnAdmin(data.user.id);
        if (!admin) {
          await supabaseClient.auth.signOut();
          errorMessage.textContent = "This account is not authorized for admin access.";
          errorMessage.hidden = false;
          errorMessage.style.display = "flex";
          UMRFR.setButtonLoading(loginBtn, false);
          return;
        }

        window.location.href = "admin.html";
      } catch (error) {
        console.error("Login error:", error.message);
        errorMessage.textContent = "Invalid email or password.";
        errorMessage.hidden = false;
        errorMessage.style.display = "flex";
        UMRFR.setButtonLoading(loginBtn, false);
      }
    });
  }
});

async function checkSession() {
  const { data: { session } } = await supabaseClient.auth.getSession();

  if (session && window.location.pathname.includes('login.html')) {
    const admin = await isUserAnAdmin(session.user.id);
    if (admin) {
      window.location.href = "admin.html";
    } else {
      await supabaseClient.auth.signOut();
    }
  }
}
