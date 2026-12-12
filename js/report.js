// INITIALIZE SUPABASE (v2 syntax)
const SUPABASE_URL = 'https://jxrcwlrhslvnensjuguc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VgqXILKX-W4SLAsojQWNGw_ngHksJCU';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Spam prevention cooldown (admin-configurable)
let COOLDOWN_MS = 10 * 60 * 1000;
const COOLDOWN_KEY = "umrfr_last_report_time";
let cooldownInterval = null;

function getRemainingCooldown() {
  const last = parseInt(localStorage.getItem(COOLDOWN_KEY) || "0", 10);
  const remaining = COOLDOWN_MS - (Date.now() - last);
  return remaining > 0 ? remaining : 0;
}

function formatTime(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function startCooldown() {
  const notice = document.getElementById("cooldownNotice");
  const form = document.getElementById("faultForm");
  const timerEl = document.getElementById("cooldownTimer");
  const subEl = document.getElementById("cooldownSub");

  if (subEl) {
    const mins = Math.round(COOLDOWN_MS / 60000);
    subEl.textContent = `To prevent spam, only one report is allowed every ${mins} minute${mins === 1 ? "" : "s"} per account.`;
  }

  notice.style.display = "block";
  form.style.display = "none";

  const tick = () => {
    const remaining = getRemainingCooldown();
    if (remaining <= 0) {
      clearInterval(cooldownInterval);
      notice.style.display = "none";
      form.style.display = "block";
      return;
    }
    timerEl.textContent = formatTime(remaining);
  };

  tick();
  if (cooldownInterval) clearInterval(cooldownInterval);
  cooldownInterval = setInterval(tick, 1000);
}

// ============================================================
// GUIDED CAMERA & ANNOTATION FLOW STATE
// ============================================================
let mediaStream = null;
let capturedCanvas = null;
let arrows = [];
let referencePoint = null;
let flashOn = false;
let pendingReportCode = null;
let studentProfile = null;
let currentSession = null;

const STEP_LABELS = {
  camStepInstruction: "Step 1 of 3 · Position",
  camStepReference: "Step 1 of 3 · Reference Point",
  camStepLive: "Step 2 of 3 · Capture Photo",
  camStepReview: "Step 2 of 3 · Review Photo",
  camStepAnnotate: "Step 3 of 3 · Mark Fault"
};

function showCamStep(id) {
  ["camStepInstruction", "camStepReference", "camStepLive", "camStepReview", "camStepAnnotate"]
    .forEach(s => {
      const el = document.getElementById(s);
      if (el) el.style.display = (s === id ? "flex" : "none");
    });
  const pill = document.getElementById("camStepPill");
  if (pill && STEP_LABELS[id]) pill.textContent = STEP_LABELS[id];
}

function openCameraOverlay() {
  const overlay = document.getElementById("cameraOverlay");
  overlay.hidden = false;
  overlay.style.display = "flex";
  document.body.style.overflow = "hidden";
  showCamStep("camStepInstruction");
}

function closeCameraOverlay() {
  stopStream();
  const overlay = document.getElementById("cameraOverlay");
  overlay.style.display = "none";
  document.body.style.overflow = "";
}

function stopStream() {
  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }
}

async function startCamera() {
  const badge = document.getElementById("camLiveRefBadge");
  if (badge) badge.textContent = `Standing near: ${referencePoint || "Reference"}`;

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1200 } },
      audio: false
    });
    const video = document.getElementById("camVideo");
    video.srcObject = mediaStream;
    await video.play();

    const track = mediaStream.getVideoTracks()[0];
    const flashBtn = document.getElementById("camFlashBtn");
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    flashBtn.style.display = caps.torch ? "inline-flex" : "none";
    flashOn = false;
    flashBtn.classList.remove("active");
    flashBtn.setAttribute("aria-pressed", "false");
  } catch (err) {
    console.error("Camera error:", err);
    UMRFR.toast("Camera unavailable or permission denied. You can choose an image file instead.", "error", 4500);
    const fallbackInput = document.getElementById("camFallbackFile");
    if (fallbackInput) fallbackInput.click();
  }
}

function loadImageFileToCanvas(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      capturedCanvas = canvas;
      document.getElementById("camReviewImg").src = canvas.toDataURL("image/jpeg", 0.9);
      stopStream();
      showCamStep("camStepReview");
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function capturePhoto() {
  const video = document.getElementById("camVideo");
  if (!video.videoWidth) return;

  const flashEl = document.getElementById("camShutterFlash");
  if (flashEl) {
    flashEl.classList.remove("active");
    void flashEl.offsetWidth;
    flashEl.classList.add("active");
  }

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  capturedCanvas = canvas;

  document.getElementById("camReviewImg").src = canvas.toDataURL("image/jpeg", 0.9);
  stopStream();
  showCamStep("camStepReview");
}

function initAnnotateCanvas() {
  arrows = [];
  document.getElementById("camArrowCount").textContent = "0";

  const canvas = document.getElementById("camAnnotateCanvas");
  canvas.width = capturedCanvas.width;
  canvas.height = capturedCanvas.height;
  redrawAnnotateCanvas();

  showCamStep("camStepAnnotate");
}

function redrawAnnotateCanvas() {
  const canvas = document.getElementById("camAnnotateCanvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(capturedCanvas, 0, 0);

  arrows.forEach(a => drawArrow(ctx, a.x1, a.y1, a.x2, a.y2));
}

function drawArrow(ctx, x1, y1, x2, y2) {
  const scale = Math.max(0.75, canvasScaleFactor());
  const headLength = Math.max(22, scale * 26);
  const angle = Math.atan2(y2 - y1, x2 - x1);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // White outer halo for legibility on dark surfaces
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = Math.max(8, scale * 9);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // High-contrast crimson/red shaft
  ctx.strokeStyle = "#E11D48";
  ctx.fillStyle = "#E11D48";
  ctx.lineWidth = Math.max(4.5, scale * 5.5);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Arrowhead
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLength * Math.cos(angle - Math.PI / 6.5), y2 - headLength * Math.sin(angle - Math.PI / 6.5));
  ctx.lineTo(x2 - headLength * Math.cos(angle + Math.PI / 6.5), y2 - headLength * Math.sin(angle + Math.PI / 6.5));
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();
  ctx.restore();
}

function canvasScaleFactor() {
  const canvas = document.getElementById("camAnnotateCanvas");
  return canvas.width / 1000;
}

function getCanvasPoint(e) {
  const canvas = document.getElementById("camAnnotateCanvas");
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY
  };
}

function setupAnnotateDrawing() {
  const canvas = document.getElementById("camAnnotateCanvas");
  let drawing = false;
  let activePointerId = null;
  let start = null;

  const onDown = (e) => {
    if (drawing || arrows.length >= 2) {
      if (arrows.length >= 2) {
        UMRFR.toast("Maximum of 2 pointers reached. Tap Undo to redraw.", "info", 2200);
      }
      return;
    }
    drawing = true;
    activePointerId = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    start = getCanvasPoint(e);
  };

  const onMove = (e) => {
    if (!drawing || e.pointerId !== activePointerId) return;
    const point = getCanvasPoint(e);
    redrawAnnotateCanvas();
    drawArrow(canvas.getContext("2d"), start.x, start.y, point.x, point.y);
  };

  const finishDraw = (e) => {
    if (!drawing || e.pointerId !== activePointerId) return;
    drawing = false;
    activePointerId = null;
    if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    const point = getCanvasPoint(e);
    const dist = Math.hypot(point.x - start.x, point.y - start.y);
    if (dist > 20) {
      arrows.push({ x1: start.x, y1: start.y, x2: point.x, y2: point.y });
      document.getElementById("camArrowCount").textContent = arrows.length;
    }
    redrawAnnotateCanvas();
  };

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", finishDraw);
  canvas.addEventListener("pointercancel", finishDraw);
}

function getResolvedEquipmentName() {
  const select = document.getElementById("equipmentSelect");
  const customInput = document.getElementById("equipmentName");
  if (!select) return customInput ? customInput.value.trim() : "";
  if (select.value === "Other") {
    return customInput ? customInput.value.trim() : "";
  }
  return select.value.trim();
}

document.addEventListener("DOMContentLoaded", async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    window.location.href = "student-login.html";
    return;
  }
  currentSession = session;

  UMRFR.startInactivityGuard(supabaseClient, 12 * 60 * 60 * 1000, "student-login.html", "student");

  try {
    const { data: settingRow } = await supabaseClient
      .from("app_settings")
      .select("value")
      .eq("key", "report_cooldown_minutes")
      .maybeSingle();
    if (settingRow) COOLDOWN_MS = parseInt(settingRow.value, 10) * 60 * 1000;
  } catch (err) {
    console.error("Could not load cooldown setting, using default:", err);
  }

  try {
    const { data, error } = await supabaseClient
      .from("students")
      .select("*")
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (error) throw error;
    studentProfile = data;
  } catch (err) {
    console.error("Error loading student profile:", err);
  }

  if (studentProfile) {
    document.getElementById("sessionBar").style.display = "flex";
    document.getElementById("sessionInfo").textContent =
      `Signed in as ${studentProfile.first_name} ${studentProfile.last_name} (${studentProfile.student_id})`;
  }

  // Sync cooldown from database
  async function syncCooldownFromServer() {
    try {
      const { data: tickets, error } = await supabaseClient
        .from("fault_tickets")
        .select("created_at")
        .eq("student_user_id", currentSession.user.id)
        .order("created_at", { ascending: false })
        .limit(1);

      if (error) throw error;

      if (tickets && tickets.length > 0 && tickets[0].created_at) {
        const lastSubmit = new Date(tickets[0].created_at).getTime();
        const remaining = COOLDOWN_MS - (Date.now() - lastSubmit);

        if (remaining > 0) {
          localStorage.setItem(COOLDOWN_KEY, lastSubmit.toString());
          startCooldown();
        } else {
          localStorage.removeItem(COOLDOWN_KEY);
        }
      }
    } catch (err) {
      console.warn("Could not sync cooldown from server:", err.message);
      if (getRemainingCooldown() > 0) startCooldown();
    }
  }

  await syncCooldownFromServer();

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "index.html";
  });

  // Equipment select <-> custom input toggle
  const equipmentSelect = document.getElementById("equipmentSelect");
  const customEquipmentWrap = document.getElementById("customEquipmentWrap");
  const equipmentNameInput = document.getElementById("equipmentName");

  if (equipmentSelect && customEquipmentWrap && equipmentNameInput) {
    equipmentSelect.addEventListener("change", () => {
      const isOther = equipmentSelect.value === "Other";
      customEquipmentWrap.style.display = isOther ? "flex" : "none";
      equipmentNameInput.required = isOther;
      if (isOther) {
        equipmentNameInput.focus();
      } else {
        equipmentNameInput.value = "";
      }
    });
  }

  // Character counter for problemDescription
  const problemDesc = document.getElementById("problemDescription");
  const descCounter = document.getElementById("descCounter");
  const descCountNum = document.getElementById("desc-count");
  if (problemDesc && descCountNum) {
    problemDesc.addEventListener("input", () => {
      const len = problemDesc.value.length;
      descCountNum.textContent = len;
      if (descCounter) {
        descCounter.classList.toggle("warning", len >= 420 && len < 490);
        descCounter.classList.toggle("error", len >= 490);
      }
    });
  }

  const classroomName = document.getElementById("classroomName");
  const consentCheck = document.getElementById("consentCheck");
  const submitBtn = document.getElementById("submitBtn");
  const faultForm = document.getElementById("faultForm");

  classroomName.addEventListener("input", (event) => {
    event.target.value = event.target.value.toUpperCase();
  });

  consentCheck.addEventListener("change", (event) => {
    submitBtn.disabled = !event.target.checked;
  });

  faultForm.addEventListener("submit", (e) => {
    e.preventDefault();
    submitBtn.click();
  });

  submitBtn.addEventListener("click", () => {
    if (!faultForm.checkValidity()) {
      faultForm.reportValidity();
      return;
    }
    if (!getResolvedEquipmentName()) {
      UMRFR.toast("Please select or specify the affected equipment.", "error");
      return;
    }
    pendingReportCode = "UM-" + Math.random().toString(36).substring(2, 7).toUpperCase();
    referencePoint = null;
    openCameraOverlay();
  });

  // Camera flow controls
  ["camCancelBtn1", "camCancelBtn2", "camTopCloseBtn", "camCloseLiveBtn"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("click", closeCameraOverlay);
  });

  document.getElementById("camProceedBtn").addEventListener("click", () => {
    showCamStep("camStepReference");
  });

  document.querySelectorAll(".cam-ref-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      referencePoint = btn.dataset.ref;
      showCamStep("camStepLive");
      startCamera();
    });
  });

  const fallbackFile = document.getElementById("camFallbackFile");
  if (fallbackFile) {
    fallbackFile.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) {
        loadImageFileToCanvas(e.target.files[0]);
      }
    });
  }

  const camUploadFallbackBtn = document.getElementById("camUploadFallbackBtn");
  if (camUploadFallbackBtn && fallbackFile) {
    camUploadFallbackBtn.addEventListener("click", () => fallbackFile.click());
  }

  document.getElementById("camFlashBtn").addEventListener("click", async () => {
    if (!mediaStream) return;
    const track = mediaStream.getVideoTracks()[0];
    flashOn = !flashOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: flashOn }] });
      const btn = document.getElementById("camFlashBtn");
      btn.classList.toggle("active", flashOn);
      btn.setAttribute("aria-pressed", String(flashOn));
    } catch (err) {
      console.error("Flash not supported:", err);
    }
  });

  document.getElementById("camShutterBtn").addEventListener("click", capturePhoto);

  document.getElementById("camRetakeBtn").addEventListener("click", () => {
    showCamStep("camStepLive");
    startCamera();
  });

  document.getElementById("camUsePhotoBtn").addEventListener("click", () => {
    initAnnotateCanvas();
  });

  document.getElementById("camUndoBtn").addEventListener("click", () => {
    arrows.pop();
    document.getElementById("camArrowCount").textContent = arrows.length;
    redrawAnnotateCanvas();
  });

  setupAnnotateDrawing();

  document.getElementById("camSubmitBtn").addEventListener("click", submitFinalReport);

  document.getElementById("successOkBtn").addEventListener("click", () => {
    window.location.href = "student-dashboard.html";
  });
});

async function submitFinalReport() {
  const submitBtn = document.getElementById("camSubmitBtn");
  UMRFR.setButtonLoading(submitBtn, true, "Submitting...");

  try {
    const canvas = document.getElementById("camAnnotateCanvas");
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));

    const fileName = `${pendingReportCode}-${Date.now()}.jpg`;
    const { error: uploadError } = await supabaseClient.storage
      .from("fault-images")
      .upload(fileName, blob, { contentType: "image/jpeg" });
    if (uploadError) throw uploadError;

    const { data: publicUrlData } = supabaseClient.storage
      .from("fault-images")
      .getPublicUrl(fileName);

    const newTicket = {
      report_code: pendingReportCode,
      reporter_type: "Student",
      reporter_name: studentProfile ? `${studentProfile.first_name} ${studentProfile.last_name}` : "Unknown",
      reporter_id_number: studentProfile ? studentProfile.student_id : "",
      student_user_id: currentSession.user.id,
      classroom_name: document.getElementById("classroomName").value.trim().toUpperCase(),
      equipment_name: getResolvedEquipmentName(),
      location_in_room: document.getElementById("locationInRoom").value.trim(),
      issue_description: document.getElementById("problemDescription").value.trim(),
      image_url: publicUrlData.publicUrl,
      reference_point: referencePoint,
      status: "Reported"
    };

    // Server-side cooldown check with client fallback
    let serverCooldownOk = true;
    let rpcError = null;

    try {
      const { data: cooldownOk, error } = await supabaseClient.rpc(
        'check_report_cooldown',
        {
          p_student_id: currentSession.user.id,
          p_cooldown_minutes: COOLDOWN_MS / 60000
        }
      );
      rpcError = error;
      serverCooldownOk = cooldownOk;
    } catch (rpcErr) {
      rpcError = rpcErr;
    }

    if (rpcError || !serverCooldownOk) {
      const clientRemaining = getRemainingCooldown();
      if (clientRemaining > 0) {
        throw new Error(`COOLDOWN_ACTIVE: Please wait ${formatTime(clientRemaining)} before submitting another report.`);
      }
    }

    const { error: insertError } = await supabaseClient
      .from("fault_tickets")
      .insert([newTicket]);
    if (insertError) throw insertError;

    localStorage.setItem(COOLDOWN_KEY, Date.now().toString());
    closeCameraOverlay();

    const firstName = studentProfile ? studentProfile.first_name : "there";
    document.getElementById("successTitle").textContent = `Thank you, ${firstName}!`;
    document.getElementById("successCode").textContent = `Report Code: ${pendingReportCode}`;
    UMRFR.openModal("successModal");

    document.getElementById("faultForm").reset();
    if (descCountNum) descCountNum.textContent = "0";
    document.getElementById("submitBtn").disabled = true;
  } catch (error) {
    console.error("Submit error:", error);
    const errorMsg = error.message || String(error);

    if (errorMsg.includes("COOLDOWN_ACTIVE") || errorMsg.includes("cooldown")) {
      const waitMsg = errorMsg.replace("COOLDOWN_ACTIVE: ", "");
      closeCameraOverlay();
      UMRFR.toast(waitMsg || "Please wait before submitting another report.", "error", 4500);
      startCooldown();
    } else if (errorMsg.includes("row-level security") || errorMsg.includes("policy") || errorMsg.includes("permission")) {
      UMRFR.toast("Submission blocked by security policy. Please contact an administrator.", "error", 5000);
    } else {
      UMRFR.toast("Error submitting report: " + errorMsg, "error", 5000);
    }
  } finally {
    UMRFR.setButtonLoading(submitBtn, false);
  }
}
