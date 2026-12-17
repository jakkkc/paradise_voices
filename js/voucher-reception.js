// ==========================================================
// Paradise Voices - voucher-reception.js
// Gift vouchers, part 2: reception finds a voucher (typed code or a
// scanned QR code) and takes an amount off, or marks an item voucher
// used. Vouchers are gifts, separate from loyalty points.
// Loaded after app.js and loyalty-reception.js (uses state, db,
// showView, BRANCH_NAMES and deskPin).
// ==========================================================

const vr = { voucher: null, code: "", confirming: false, stream: null, scanTimer: null, detector: null };

function vrEl(id) {
  return document.getElementById(id);
}

function vrEsc(text) {
  return String(text === null || text === undefined ? "" : text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function vrMoney(n) {
  const v = Number(n) || 0;
  return v.toLocaleString("en-US", { maximumFractionDigits: v % 1 ? 2 : 0 });
}

function vrDate(iso, withTime) {
  if (!iso) return "";
  if (!withTime) {
    const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function vrPin() {
  return typeof deskPin === "function" ? deskPin() : null;
}

function vrFriendly(error) {
  const text = (error && error.message) || "Something went wrong.";
  if (/could not find the function/i.test(text)) return "Gift vouchers aren't set up yet. Please tell management.";
  if (/Invalid reception PIN/i.test(text)) return "Your PIN was not accepted. Go back and enter it again.";
  if (/fetch|network/i.test(text)) return "No connection. Check the internet and try again.";
  return text;
}

function vrMsg(text, kind) {
  const el = vrEl("vr-msg");
  el.textContent = text || "";
  el.className = "status-line" + (kind ? " " + kind : "");
  el.style.display = text ? "block" : "none";
}

// A scanned QR holds the voucher link; we send its secret. A typed code goes as it is.
function vrCodeFrom(text) {
  const raw = String(text || "").trim();
  try {
    const url = new URL(raw);
    const token = url.searchParams.get("v");
    if (token) return token;
  } catch (e) {
    // not a link
  }
  return raw;
}

// ---------- Screens ----------

function ensureVoucherDesk() {
  if (vrEl("view-voucher-desk")) return;
  const view = document.createElement("div");
  view.id = "view-voucher-desk";
  view.className = "view card";
  view.innerHTML = `
    <h2>Gift Voucher</h2>
    <p class="subtitle" id="vr-branch"></p>

    <div id="vr-lookup">
      <button type="button" class="btn btn-primary vr-scan-btn" id="vr-scan-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"></path><path d="M7 12h10"></path></svg>
        Scan the guest's QR code
      </button>
      <div class="vr-or"><span>or type the code</span></div>
      <label for="vr-code" class="sr-only">Voucher code</label>
      <input type="text" id="vr-code" placeholder="HPV-7K2Q-9D4M" autocomplete="off" autocapitalize="characters" spellcheck="false" />
      <button type="button" class="btn btn-secondary" id="vr-find-btn">Find voucher</button>
    </div>

    <div class="vr-camera" id="vr-camera" hidden>
      <video id="vr-video" playsinline muted></video>
      <div class="vr-frame" aria-hidden="true"></div>
      <p class="vr-camera-hint">Point the camera at the QR code on the guest's phone</p>
      <button type="button" class="btn btn-secondary" id="vr-scan-stop">Cancel</button>
    </div>

    <div id="vr-msg" class="status-line" role="status" style="display:none;"></div>
    <div id="vr-result"></div>
    <button type="button" class="btn-link" id="vr-back-btn">Back</button>
  `;
  document.querySelector(".app-main").appendChild(view);
}

function openVoucherDesk() {
  if (!vrPin()) return;
  ensureVoucherDesk();
  vrReset();
  vrEl("vr-branch").textContent = BRANCH_NAMES[state.branchCode] || "";
  showView("view-voucher-desk");
}

function vrReset() {
  vrStopScan();
  vr.voucher = null;
  vr.code = "";
  vr.confirming = false;
  vrEl("vr-code").value = "";
  vrEl("vr-result").innerHTML = "";
  vrEl("vr-lookup").hidden = false;
  vrMsg("");
}

async function vrFind(input) {
  const pin = vrPin();
  if (!pin) return;
  const code = vrCodeFrom(input !== undefined ? input : vrEl("vr-code").value);
  if (code.replace(/[^A-Za-z0-9]/g, "").length < 8) {
    vrMsg("Type the code on the guest's voucher, e.g. HPV-7K2Q-9D4M.", "error");
    vrEl("vr-code").focus();
    return;
  }
  vrMsg("Looking up the voucher…");
  vrEl("vr-result").innerHTML = "";
  const { data, error } = await db.rpc("find_voucher", { input_pin: pin, input_code: code });
  if (error) {
    vrMsg(vrFriendly(error), "error");
    return;
  }
  if (!data) {
    vrMsg("No voucher has that code. Check it with the guest and try again.", "error");
    return;
  }
  vr.voucher = data;
  vr.code = data.code;
  vr.confirming = false;
  vrMsg("");
  vrEl("vr-code").value = data.code;
  vrRender();
}

// Why this voucher can't be used here, or "" if it can.
function vrBlocked(v) {
  if (v.state === "used") return "This voucher has already been used in full.";
  if (v.state === "expired") return `This voucher expired on ${vrDate(v.expires_on)}.`;
  if (v.state === "void") return "This voucher was cancelled. Please don't accept it.";
  if (!v.branch_ok) return `This voucher is only valid at ${v.branch_name}.`;
  return "";
}

function vrRender(done) {
  const v = vr.voucher;
  const blocked = vrBlocked(v);
  const badge = {
    active: ["Ready to use", "ok"],
    used: ["Used", "off"],
    expired: ["Expired", "bad"],
    void: ["Cancelled", "bad"],
  }[v.state] || ["", ""];

  const valueLine =
    v.kind === "amount"
      ? `<div class="vr-value">KES ${vrMoney(v.balance_kes)}</div><div class="vr-sub">left of KES ${vrMoney(v.value_kes)}</div>`
      : `<div class="vr-value vr-value-item">${vrEsc(v.item_label)}</div><div class="vr-sub">Used once, in full</div>`;

  const uses = (v.uses || [])
    .map(
      (u) => `
      <div class="desk-activity-row">
        <span>${vrEsc(vrDate(u.created_at, true))}${u.branch_name ? ` · ${vrEsc(u.branch_name.replace(/^Hunters Paradise\s*/i, ""))}` : ""}${u.note ? `<br><span class="loyalty-muted">${vrEsc(u.note)}</span>` : ""}</span>
        <span class="desk-minus">${u.amount_kes ? `−KES ${vrMoney(u.amount_kes)}` : "Used"}</span>
      </div>`
    )
    .join("");

  // After a use, only "Find another voucher" shows, so it can't be taken twice by mistake.
  let action = "";
  if (done) {
    action = "";
  } else if (!blocked && v.kind === "amount") {
    action = `
      <label for="vr-amount">Amount to take off the bill (KES)</label>
      <div class="vr-amount-row">
        <input type="text" inputmode="decimal" id="vr-amount" autocomplete="off" placeholder="0" />
        <button type="button" class="btn btn-secondary vr-all" id="vr-all">All KES ${vrMoney(v.balance_kes)}</button>
      </div>
      <label for="vr-note">Bill or room <span class="loyalty-muted">(optional)</span></label>
      <input type="text" id="vr-note" maxlength="120" placeholder="e.g. Room K5, bill 1043" autocomplete="off" />
      <div class="loyalty-preview" id="vr-preview" style="margin-bottom:16px;" hidden></div>
      <button type="button" class="btn btn-primary" id="vr-redeem-btn">Take off the bill</button>`;
  } else if (!blocked) {
    action = `
      <label for="vr-note">Bill or room <span class="loyalty-muted">(optional)</span></label>
      <input type="text" id="vr-note" maxlength="120" placeholder="e.g. Room K5, bill 1043" autocomplete="off" />
      <div class="loyalty-preview" id="vr-preview" style="margin-bottom:16px;" hidden></div>
      <button type="button" class="btn btn-primary" id="vr-redeem-btn">Mark as used</button>`;
  }

  vrEl("vr-lookup").hidden = true;
  vrEl("vr-result").innerHTML = `
    <div class="desk-card vr-card">
      <div class="vr-card-top">
        <span class="vr-code-text">${vrEsc(v.code)}</span>
        <span class="vr-badge ${badge[1]}">${badge[0]}</span>
      </div>
      ${valueLine}
      <div class="vr-facts">
        <div><span>For</span><b>${vrEsc(v.recipient_name)}</b></div>
        ${v.from_name ? `<div><span>From</span><b>${vrEsc(v.from_name)}</b></div>` : ""}
        <div><span>Valid until</span><b>${vrEsc(vrDate(v.expires_on))}</b></div>
        <div><span>Valid at</span><b>${vrEsc(v.branch_name || "Both branches")}</b></div>
      </div>
      ${uses ? `<div class="desk-activity-title">Used so far</div>${uses}` : ""}
    </div>
    ${done ? `<div class="status-line ok vr-done" role="status">${vrEsc(done)}</div>` : ""}
    ${blocked ? `<div class="vr-blocked" role="alert">${vrEsc(blocked)}</div>` : ""}
    ${action}
    <button type="button" class="btn btn-secondary" id="vr-another" style="margin-top:10px;">${done || blocked ? "Find another voucher" : "Cancel"}</button>
  `;

  vrEl("vr-another").addEventListener("click", () => {
    vrReset();
    vrEl("vr-code").focus();
  });
  if (blocked || done) return;

  const btn = vrEl("vr-redeem-btn");
  btn.addEventListener("click", vrRedeemClick);
  const amount = vrEl("vr-amount");
  if (amount) {
    amount.addEventListener("input", vrUnconfirm);
    vrEl("vr-all").addEventListener("click", () => {
      amount.value = vrMoney(v.balance_kes);
      vrUnconfirm();
    });
    amount.focus();
  }
  vrEl("vr-note").addEventListener("input", vrUnconfirm);
}

function vrAmount() {
  const el = vrEl("vr-amount");
  if (!el) return null;
  const text = el.value.replace(/,/g, "").trim();
  return text === "" ? NaN : Number(text);
}

// Any change after "Take off the bill" asks for the confirmation again.
function vrUnconfirm() {
  if (!vr.confirming) return;
  vr.confirming = false;
  vrEl("vr-preview").hidden = true;
  vrEl("vr-redeem-btn").textContent = vr.voucher.kind === "amount" ? "Take off the bill" : "Mark as used";
}

// First click shows what will happen; the second click does it.
async function vrRedeemClick() {
  const v = vr.voucher;
  const preview = vrEl("vr-preview");
  const btn = vrEl("vr-redeem-btn");
  vrMsg("");
  let amount = null;
  if (v.kind === "amount") {
    amount = vrAmount();
    if (!Number.isFinite(amount) || amount <= 0) {
      vrMsg("Enter the amount to take off the bill.", "error");
      vrEl("vr-amount").focus();
      return;
    }
    amount = Math.round(amount * 100) / 100;
    if (amount > Number(v.balance_kes)) {
      vrMsg(`Only KES ${vrMoney(v.balance_kes)} is left on this voucher.`, "error");
      vrEl("vr-amount").focus();
      return;
    }
  }

  if (!vr.confirming) {
    vr.confirming = true;
    const first = v.recipient_name.split(/\s+/)[0];
    preview.innerHTML =
      v.kind === "amount"
        ? `Take <b>KES ${vrMoney(amount)}</b> off ${vrEsc(first)}'s voucher. <b>KES ${vrMoney(v.balance_kes - amount)}</b> will be left.`
        : `Mark ${vrEsc(first)}'s voucher for <b>${vrEsc(v.item_label)}</b> as used. It can't be used again.`;
    preview.hidden = false;
    btn.textContent = "Confirm";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Saving…";
  const { data, error } = await db.rpc("redeem_voucher", {
    input_pin: vrPin(),
    input_code: v.code,
    input_amount: amount,
    input_note: vrEl("vr-note").value.trim() || null,
  });
  if (error || !data) {
    btn.disabled = false;
    vr.confirming = false;
    btn.textContent = v.kind === "amount" ? "Take off the bill" : "Mark as used";
    preview.hidden = true;
    vrMsg(vrFriendly(error), "error");
    return;
  }
  vr.voucher = data;
  vr.confirming = false;
  const done =
    v.kind === "amount"
      ? `Done. KES ${vrMoney(amount)} taken off. KES ${vrMoney(data.balance_kes)} left on the voucher.`
      : "Done. The voucher is now used.";
  vrRender(done);
}

// ---------- Scanning the QR code ----------

function vrLoadJsQr() {
  if (window.jsQR) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js";
    s.onload = () => resolve(!!window.jsQR);
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

async function vrStartScan() {
  vrMsg("");
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    vrMsg("This device can't use its camera here. Type the code instead.", "error");
    return;
  }

  // The phone's built-in QR reader where there is one, otherwise a small library.
  vr.detector = null;
  if ("BarcodeDetector" in window) {
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      if (formats.includes("qr_code")) vr.detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    } catch (e) {
      vr.detector = null;
    }
  }
  if (!vr.detector && !(await vrLoadJsQr())) {
    vrMsg("The QR reader didn't load. Check the internet, or type the code instead.", "error");
    return;
  }

  try {
    vr.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  } catch (e) {
    const denied = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
    vrMsg(denied ? "Camera permission was refused. Allow the camera for this site, or type the code instead." : "Couldn't start the camera. Type the code instead.", "error");
    return;
  }

  const video = vrEl("vr-video");
  video.srcObject = vr.stream;
  vrEl("vr-lookup").hidden = true;
  vrEl("vr-camera").hidden = false;
  try {
    await video.play();
  } catch (e) {
    // play() can reject if scanning was cancelled straight away
  }
  vrScanLoop();
}

function vrScanLoop() {
  const video = vrEl("vr-video");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let busy = false;

  const tick = async () => {
    if (!vr.stream || busy) return;
    if (video.readyState < 2 || !video.videoWidth) return;
    busy = true;
    let text = "";
    try {
      if (vr.detector) {
        const codes = await vr.detector.detect(video);
        text = codes.length ? codes[0].rawValue : "";
      } else {
        const scale = Math.min(1, 640 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = window.jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        text = found ? found.data : "";
      }
    } catch (e) {
      text = "";
    }
    busy = false;
    if (text && vr.stream) {
      vrStopScan();
      if (navigator.vibrate) navigator.vibrate(60);
      vrEl("vr-lookup").hidden = false;
      vrFind(text);
    }
  };
  vr.scanTimer = setInterval(tick, 200);
}

function vrStopScan() {
  clearInterval(vr.scanTimer);
  vr.scanTimer = null;
  if (vr.stream) {
    vr.stream.getTracks().forEach((t) => t.stop());
    vr.stream = null;
  }
  const video = vrEl("vr-video");
  if (video) video.srcObject = null;
  const camera = vrEl("vr-camera");
  if (camera) camera.hidden = true;
}

// ---------- Wiring ----------

document.addEventListener("DOMContentLoaded", () => {
  ensureVoucherDesk();
  vrEl("voucher-open-btn").addEventListener("click", openVoucherDesk);
  vrEl("vr-find-btn").addEventListener("click", () => vrFind());
  vrEl("vr-code").addEventListener("keydown", (e) => {
    if (e.key === "Enter") vrFind();
  });
  vrEl("vr-scan-btn").addEventListener("click", vrStartScan);
  vrEl("vr-scan-stop").addEventListener("click", () => {
    vrStopScan();
    vrEl("vr-lookup").hidden = false;
  });
  vrEl("vr-back-btn").addEventListener("click", () => {
    vrReset();
    showView("view-room");
  });
  // Never leave the camera on when the tablet goes to sleep or the page is hidden.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && vr.stream) {
      vrStopScan();
      vrEl("vr-lookup").hidden = false;
    }
  });
});
