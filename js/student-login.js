// INITIALIZE SUPABASE
const SUPABASE_URL = 'https://jxrcwlrhslvnensjuguc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VgqXILKX-W4SLAsojQWNGw_ngHksJCU';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentStudent = null;
let pendingStudentId = "";
let verifiedResetEmail = null;

const STEPS = ["stepFind", "stepLogin", "stepForgotOtp", "stepActivate", "stepRegister"];

function showStep(id) {
  STEPS.forEach(s => {
    const el = document.getElementById(s);
    if (!el) return;
    el.hidden = (s !== id);
    el.style.display = (s === id) ? "flex" : "none";
  });
  const startOver = document.getElementById("startOverBtn");
  if (startOver) {
    startOver.style.display = (id === "stepFind") ? "none" : "inline-block";
  }
}

function showError(elId, message) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = message;
  el.classList.add("visible");
}

function clearError(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = "";
  el.classList.remove("visible");
}

function showBanner(type, message) {
  const banner = document.getElementById("findResultBanner");
  if (!banner) return;
  const icon = type === "success" ? "✓" : "!";
  banner.className = `status-banner ${type}`;
  banner.innerHTML = `<span class="status-banner-icon" aria-hidden="true">${icon}</span><span>${UMRFR.escapeHtml(message)}</span>`;
  banner.style.display = "flex";
}

function hideBanner() {
  const banner = document.getElementById("findResultBanner");
  if (banner) banner.style.display = "none";
}

function showEmailSentModal() {
  UMRFR.openModal("emailSentModal");
}

function formatPasswordError(err) {
  const msg = (err && err.message) ? err.message.toLowerCase() : "";
  if (msg.includes("different from the old") || msg.includes("same password")) {
    return "You cannot reuse your old password. Please choose a new, stronger password.";
  }
  if (msg.includes("password")) {
    return err.message;
  }
  return "That code is invalid or has expired. Try sending a new one.";
}

async function sendOtp(email, shouldCreateUser) {
  verifiedResetEmail = null;
  return await supabaseClient.auth.signInWithOtp({
    email,
    options: { shouldCreateUser }
  });
}

async function verifyOtpAndSetPassword(email, code, password) {
  let data = null;
  if (verifiedResetEmail !== email) {
    const res = await supabaseClient.auth.verifyOtp({ email, token: code, type: "email" });
    if (res.error) throw res.error;
    data = res.data;
    verifiedResetEmail = email;
  }

  const { error: pwError } = await supabaseClient.auth.updateUser({ password });
  if (pwError) throw pwError;

  verifiedResetEmail = null;
  return data;
}

function namesMatchEmail(lastName, firstName, email) {
  const cleanPart = (s) => s.toLowerCase().replace(/[^a-z]/g, "");
  const expectedLocal = `${cleanPart(lastName)}.${cleanPart(firstName)}`;
  const actualLocal = email.split("@")[0].toLowerCase();
  return actualLocal === expectedLocal;
}

document.addEventListener("DOMContentLoaded", async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    window.location.href = "student-dashboard.html";
    return;
  }

  // Password show/hide toggles
  document.querySelectorAll(".password-toggle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.textContent = isHidden ? "HIDE" : "SHOW";
      btn.setAttribute("aria-pressed", String(isHidden));
      btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
    });
  });

  const emailOkBtn = document.getElementById("emailSentOkBtn");
  if (emailOkBtn) {
    emailOkBtn.addEventListener("click", () => UMRFR.closeModal("emailSentModal"));
  }
  const emailCloseBtn = document.getElementById("emailSentCloseBtn");
  if (emailCloseBtn) {
    emailCloseBtn.addEventListener("click", () => UMRFR.closeModal("emailSentModal"));
  }

  // Numeric-only filters
  const findInput = document.getElementById("findStudentId");
  findInput.addEventListener("input", (e) => {
    e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 5);
  });
  findInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.getElementById("findBtn").click();
    }
  });

  const loginPwInput = document.getElementById("loginPassword");
  if (loginPwInput) {
    loginPwInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        document.getElementById("loginBtn").click();
      }
    });
  }

  ["forgotCode", "activateCode", "registerCode"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", (e) => {
        e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
      });
    }
  });

  document.getElementById("startOverBtn").addEventListener("click", () => {
    currentStudent = null;
    pendingStudentId = "";
    verifiedResetEmail = null;
    findInput.value = "";
    clearError("findError");
    hideBanner();
    showStep("stepFind");
    findInput.focus();
  });

  // STEP 1: FIND
  document.getElementById("findBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    clearError("findError");
    const studentId = findInput.value.trim();

    if (studentId.length === 0) {
      showError("findError", "Please enter your Student ID.");
      findInput.focus();
      return;
    }

    pendingStudentId = studentId;
    UMRFR.setButtonLoading(btn, true, "Searching...");

    try {
      const { data, error } = await supabaseClient
        .from("students")
        .select("*")
        .eq("student_id", studentId)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        currentStudent = null;
        clearError("registerError");
        showBanner("error", "Account not found. Fill in your details below to create one.");
        document.getElementById("regLastName").value = "";
        document.getElementById("regFirstName").value = "";
        document.getElementById("regProgram").value = "";
        document.getElementById("regEmail").value = "";
        const regOtp = document.getElementById("registerOtpFields");
        regOtp.hidden = true;
        regOtp.style.display = "none";
        showStep("stepRegister");
        return;
      }

      currentStudent = data;
      const fullName = `${data.first_name} ${data.last_name}`;

      if (data.user_id) {
        showBanner("success", "Account found! Enter your password to log in.");
        document.getElementById("loginName").textContent = fullName;
        document.getElementById("loginProgram").textContent = data.year_program;
        document.getElementById("loginEmail").textContent = data.umdc_email;
        document.getElementById("loginPassword").value = "";
        clearError("loginError");
        showStep("stepLogin");
        setTimeout(() => document.getElementById("loginPassword").focus(), 40);
      } else {
        showBanner("success", "Account found! Set up a password to activate it.");
        document.getElementById("activateName").textContent = fullName;
        document.getElementById("activateProgram").textContent = data.year_program;
        document.getElementById("activateEmail").textContent = data.umdc_email;
        const actOtp = document.getElementById("activateOtpFields");
        actOtp.hidden = true;
        actOtp.style.display = "none";
        clearError("activateError");
        showStep("stepActivate");
        UMRFR.checkExistingCooldown(document.getElementById("activateSendCodeBtn"), "activate_" + data.umdc_email);
      }
    } catch (err) {
      console.error(err);
      showError("findError", "Something went wrong looking that up. Please try again.");
    } finally {
      UMRFR.setButtonLoading(btn, false);
    }
  });

  // BRANCH A: LOG IN
  document.getElementById("loginBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    clearError("loginError");
    const password = document.getElementById("loginPassword").value;

    if (!password) {
      showError("loginError", "Please enter your password.");
      return;
    }

    UMRFR.setButtonLoading(btn, true, "Logging in...");
    try {
      const { error } = await supabaseClient.auth.signInWithPassword({
        email: currentStudent.umdc_email,
        password
      });
      if (error) throw error;
      window.location.href = "student-dashboard.html";
    } catch (err) {
      console.error(err);
      showError("loginError", "Incorrect password. Please try again.");
      UMRFR.setButtonLoading(btn, false);
    }
  });

  document.getElementById("forgotPasswordLink").addEventListener("click", () => {
    verifiedResetEmail = null;
    document.getElementById("forgotEmailDisplay").textContent = currentStudent.umdc_email;
    const forgotOtp = document.getElementById("forgotOtpFields");
    forgotOtp.hidden = true;
    forgotOtp.style.display = "none";
    clearError("forgotError");
    showStep("stepForgotOtp");
    UMRFR.checkExistingCooldown(document.getElementById("forgotSendCodeBtn"), "forgot_" + currentStudent.umdc_email);
  });

  // BRANCH A2: FORGOT PASSWORD
  document.getElementById("forgotSendCodeBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    clearError("forgotError");
    UMRFR.setButtonLoading(btn, true, "Sending...");
    try {
      const { error } = await sendOtp(currentStudent.umdc_email, false);
      if (error) throw error;
      const forgotOtp = document.getElementById("forgotOtpFields");
      forgotOtp.hidden = false;
      forgotOtp.style.display = "flex";
      UMRFR.setButtonLoading(btn, false);
      UMRFR.startSendCooldown(btn, "forgot_" + currentStudent.umdc_email);
      showEmailSentModal();
    } catch (err) {
      console.error(err);
      showError("forgotError", "Couldn't send the code. Please try again in a moment.");
      UMRFR.setButtonLoading(btn, false);
    }
  });

  document.getElementById("forgotResetBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    clearError("forgotError");
    const code = document.getElementById("forgotCode").value.trim();
    const pw = document.getElementById("forgotNewPassword").value;
    const confirmPw = document.getElementById("forgotConfirmPassword").value;

    if (code.length < 6 || code.length > 10) { showError("forgotError", "Enter the code from your email."); return; }
    if (pw.length < 6) { showError("forgotError", "Password must be at least 6 characters."); return; }
    if (pw !== confirmPw) { showError("forgotError", "Passwords don't match."); return; }

    UMRFR.setButtonLoading(btn, true, "Verifying...");
    try {
      await verifyOtpAndSetPassword(currentStudent.umdc_email, code, pw);
      window.location.href = "student-dashboard.html";
    } catch (err) {
      console.error(err);
      showError("forgotError", formatPasswordError(err));
      UMRFR.setButtonLoading(btn, false);
    }
  });

  // BRANCH B: ACTIVATE EXISTING ROSTER ROW
  document.getElementById("activateSendCodeBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    clearError("activateError");
    UMRFR.setButtonLoading(btn, true, "Sending...");
    try {
      const { error } = await sendOtp(currentStudent.umdc_email, true);
      if (error) throw error;
      const actOtp = document.getElementById("activateOtpFields");
      actOtp.hidden = false;
      actOtp.style.display = "flex";
      UMRFR.setButtonLoading(btn, false);
      UMRFR.startSendCooldown(btn, "activate_" + currentStudent.umdc_email);
      showEmailSentModal();
    } catch (err) {
      console.error(err);
      showError("activateError", "Couldn't send the code. Please try again in a moment.");
      UMRFR.setButtonLoading(btn, false);
    }
  });

  document.getElementById("activateBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    clearError("activateError");
    const code = document.getElementById("activateCode").value.trim();
    const pw = document.getElementById("activatePassword").value;
    const confirmPw = document.getElementById("activateConfirmPassword").value;

    if (code.length < 6 || code.length > 10) { showError("activateError", "Enter the code from your email."); return; }
    if (pw.length < 6) { showError("activateError", "Password must be at least 6 characters."); return; }
    if (pw !== confirmPw) { showError("activateError", "Passwords don't match."); return; }

    UMRFR.setButtonLoading(btn, true, "Verifying...");
    try {
      const authData = await verifyOtpAndSetPassword(currentStudent.umdc_email, code, pw);
      const userId = authData.user.id;

      const { error: claimError } = await supabaseClient
        .from("students")
        .update({ user_id: userId })
        .eq("id", currentStudent.id);

      if (claimError) throw claimError;
      window.location.href = "student-dashboard.html";
    } catch (err) {
      console.error(err);
      showError("activateError", "That code is invalid or has expired. Try sending a new one.");
      UMRFR.setButtonLoading(btn, false);
    }
  });

  // BRANCH C: SELF-REGISTER
  document.getElementById("registerSendCodeBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    clearError("registerError");
    const lastName = document.getElementById("regLastName").value.trim();
    const firstName = document.getElementById("regFirstName").value.trim();
    const program = document.getElementById("regProgram").value.trim();
    const email = document.getElementById("regEmail").value.trim().toLowerCase();

    if (!lastName || !firstName || !program || !email) {
      showError("registerError", "Please fill in all fields.");
      return;
    }
    if (!email.endsWith("@umindanao.edu.ph")) {
      showError("registerError", "Please use your @umindanao.edu.ph email — no Gmail, iCloud, or other providers.");
      return;
    }
    if (!namesMatchEmail(lastName, firstName, email)) {
      const clean = (s) => s.toLowerCase().replace(/[^a-z]/g, "");
      showError(
        "registerError",
        `That email doesn't match your name. Expected format: ${clean(lastName)}.${clean(firstName)}@umindanao.edu.ph`
      );
      return;
    }

    UMRFR.setButtonLoading(btn, true, "Sending...");
    try {
      const { error } = await sendOtp(email, true);
      if (error) throw error;
      const regOtp = document.getElementById("registerOtpFields");
      regOtp.hidden = false;
      regOtp.style.display = "flex";
      UMRFR.setButtonLoading(btn, false);
      UMRFR.startSendCooldown(btn, "register_" + email);
      showEmailSentModal();
    } catch (err) {
      console.error(err);
      showError("registerError", "Couldn't send the code. Please try again in a moment.");
      UMRFR.setButtonLoading(btn, false);
    }
  });

  document.getElementById("registerCreateBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    clearError("registerOtpError");
    const code = document.getElementById("registerCode").value.trim();
    const pw = document.getElementById("registerPassword").value;
    const confirmPw = document.getElementById("registerConfirmPassword").value;
    const email = document.getElementById("regEmail").value.trim().toLowerCase();

    if (code.length < 6 || code.length > 10) { showError("registerOtpError", "Enter the code from your email."); return; }
    if (pw.length < 6) { showError("registerOtpError", "Password must be at least 6 characters."); return; }
    if (pw !== confirmPw) { showError("registerOtpError", "Passwords don't match."); return; }

    UMRFR.setButtonLoading(btn, true, "Creating account...");
    try {
      const authData = await verifyOtpAndSetPassword(email, code, pw);
      const userId = authData.user.id;

      const { error: insertError } = await supabaseClient
        .from("students")
        .insert([{
          student_id: pendingStudentId,
          last_name: document.getElementById("regLastName").value.trim(),
          first_name: document.getElementById("regFirstName").value.trim(),
          year_program: document.getElementById("regProgram").value.trim(),
          umdc_email: email,
          user_id: userId
        }]);

      if (insertError) throw insertError;
      window.location.href = "student-dashboard.html";
    } catch (err) {
      console.error(err);
      showError("registerOtpError", "That code is invalid or has expired. Try sending a new one.");
      UMRFR.setButtonLoading(btn, false);
    }
  });
});
