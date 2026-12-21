// ==========================================================
// Paradise Voices - voucher.js
// The guest's gift voucher page: voucher.html?v=<secret token>.
// No login: the long token in the link is what proves it's theirs.
// Share opens the phone's share sheet; Save downloads the voucher as a
// picture. Loaded after supabase-client.js and qrcode.min.js.
// ==========================================================

const vc = { voucher: null, token: "" };

const VC_STATES = {
  active: { badge: "Ready to use", cls: "" },
  used: { badge: "Used", cls: "off", stamp: "USED" },
  expired: { badge: "Expired", cls: "bad", stamp: "EXPIRED" },
  void: { badge: "Cancelled", cls: "bad", stamp: "CANCELLED" },
};

function vcEl(id) {
  return document.getElementById(id);
}

function vcMoney(n) {
  const v = Number(n) || 0;
  return v.toLocaleString("en-US", { maximumFractionDigits: v % 1 ? 2 : 0 });
}

function vcDate(iso) {
  if (!iso) return "";
  // A plain date ("2027-06-30"): read it as a local date, not UTC midnight.
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function vcLink() {
  return `${window.location.origin}${window.location.pathname}?v=${encodeURIComponent(vc.token)}`;
}

function vcWhere(v) {
  return v.branch_name ? `Hunters Paradise ${v.branch_name.replace(/^Hunters Paradise\s*/i, "")}` : "Hunters Paradise Cottages and Tuuti";
}

function vcValueText(v) {
  return v.kind === "amount" ? `KES ${vcMoney(v.value_kes)}` : v.item_label;
}

function vcTerms(v) {
  const use = v.kind === "amount" ? "Use it in parts; the balance stays on the voucher." : "Used once, in full.";
  return `Valid at ${vcWhere(v)}. ${use} Not exchangeable for cash.`;
}

function vcShowState(text, canRetry) {
  vcEl("vc-state").hidden = false;
  vcEl("vc-state-text").textContent = text;
  vcEl("vc-retry").hidden = !canRetry;
  vcEl("vc-ticket").hidden = true;
  vcEl("vc-actions").hidden = true;
  vcEl("vc-badge").hidden = true;
}

// ---------- Drawing the voucher ----------

function vcRender(v) {
  const state = VC_STATES[v.state] || VC_STATES.active;
  document.title = `${vcValueText(v)} gift voucher — Hunters Paradise`;

  const badge = vcEl("vc-badge");
  badge.textContent = state.badge;
  badge.className = `vc-badge ${state.cls}`;
  badge.hidden = false;

  const value = vcEl("vc-value");
  if (v.kind === "amount") {
    value.innerHTML = `<span class="cur">KES</span><span class="num"></span>`;
    value.querySelector(".num").textContent = vcMoney(v.value_kes);
    vcEl("vc-sub").textContent = "towards your next stay or meal";
  } else {
    value.innerHTML = `<span class="item"></span>`;
    value.querySelector(".item").textContent = v.item_label;
    vcEl("vc-sub").textContent = "to enjoy at Hunters Paradise";
  }

  const msg = vcEl("vc-message");
  msg.textContent = "";
  if (v.message) {
    msg.append(`“${v.message}”`);
    if (v.from_name) {
      const from = document.createElement("span");
      from.className = "from";
      from.textContent = ` — from ${v.from_name}`;
      msg.append(from);
    }
  } else if (v.from_name) {
    msg.textContent = `A gift from ${v.from_name}`;
  }
  msg.hidden = !msg.textContent;

  vcEl("vc-to").textContent = v.recipient_name;
  vcEl("vc-expires").textContent = vcDate(v.expires_on);

  const balance = vcEl("vc-balance");
  balance.hidden = v.kind !== "amount";
  if (v.kind === "amount") {
    const left = Number(v.balance_kes) || 0;
    vcEl("vc-balance-text").innerHTML = `<b>KES ${vcMoney(left)}</b> of ${vcMoney(v.value_kes)}`;
    vcEl("vc-bar-fill").style.width = `${Math.max(0, Math.min(100, (left / v.value_kes) * 100))}%`;
  }

  vcEl("vc-scan-sub").textContent =
    v.kind === "amount" ? "We scan it and take the amount off your bill." : "We scan it and it's yours to enjoy.";
  vcEl("vc-code").textContent = v.code;
  vcEl("vc-copy").setAttribute("aria-label", `Copy voucher code ${v.code}`);
  vcEl("vc-terms").textContent = vcTerms(v);

  const qr = vcEl("vc-qr");
  qr.innerHTML = "";
  // Drawn large so it stays sharp; CSS shows it at 88px.
  new QRCode(qr, { text: vcLink(), width: 264, height: 264, colorDark: "#2B1B0F", colorLight: "#FFFFFF", correctLevel: QRCode.CorrectLevel.M });

  const zoomable = v.state === "active";
  vcEl("vc-qr-btn").disabled = !zoomable;
  vcEl("vc-qr-btn").setAttribute("aria-label", zoomable ? "Enlarge the QR code" : "QR code");
  vcEl("vc-qr-hint").hidden = !zoomable;

  const ticket = vcEl("vc-ticket");
  ticket.classList.toggle("off", v.state !== "active");
  const stamp = vcEl("vc-stamp");
  stamp.hidden = !state.stamp;
  stamp.textContent = state.stamp || "";

  vcEl("vc-state").hidden = true;
  ticket.hidden = false;
  vcEl("vc-actions").hidden = v.state !== "active";
}

async function vcLoad() {
  vc.token = (new URLSearchParams(window.location.search).get("v") || "").trim();
  if (!vc.token) {
    vcShowState("This voucher link isn't complete. Please open the full link you were sent, or ask reception for help.", false);
    return;
  }
  vcShowState("Opening your voucher…", false);
  const { data, error } = await db.rpc("get_voucher", { input_token: vc.token });
  if (error) {
    vcShowState("We couldn't open your voucher. Check your connection and try again.", true);
    return;
  }
  if (!data) {
    vcShowState("We couldn't find this voucher. Please check the link you were sent, or ask reception for help.", false);
    return;
  }
  vc.voucher = data;
  vcRender(data);
}

// ---------- Buttons ----------

function vcNote(text) {
  const note = vcEl("vc-note");
  note.textContent = text;
  clearTimeout(vcNote.timer);
  vcNote.timer = setTimeout(() => (note.textContent = ""), 4000);
}

// Fills the screen with the QR code so the reception tablet can read it.
function vcZoom() {
  const box = vcEl("vc-zoom-qr");
  box.innerHTML = "";
  new QRCode(box, { text: vcLink(), width: 800, height: 800, colorDark: "#000000", colorLight: "#FFFFFF", correctLevel: QRCode.CorrectLevel.M });
  box.removeAttribute("title"); // the library puts the secret link in a tooltip
  vcEl("vc-zoom-code").textContent = vc.voucher.code;
  vcEl("vc-zoom").showModal();
}

async function vcCopy() {
  const code = vc.voucher.code;
  try {
    await navigator.clipboard.writeText(code);
    vcNote(`Code ${code} copied.`);
  } catch (e) {
    vcNote(`Your code is ${code}.`);
  }
}

async function vcShare() {
  const v = vc.voucher;
  const text = `A Hunters Paradise gift voucher for ${v.recipient_name}: ${vcValueText(v)}.`;
  if (navigator.share) {
    try {
      await navigator.share({ title: "Hunters Paradise gift voucher", text, url: vcLink() });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return; // they closed the share sheet
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${vcLink()}`)}`, "_blank", "noopener");
}

// ---------- Save as a picture ----------

function vcLoadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function vcRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Writes text inside maxWidth, wrapping on spaces; returns the y after it.
function vcWrap(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text).split(/\s+/);
  let line = "";
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(lines === maxLines - 1 ? `${line}…` : line, x, y);
      y += lineHeight;
      lines++;
      if (lines >= maxLines) return y;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

// The wide shareable card, drawn at 2x so it stays sharp.
async function vcDrawCard() {
  const v = vc.voucher;
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const [silk, logo] = await Promise.all([vcLoadImage("assets/voucher-silk.jpg"), vcLoadImage("assets/logo.png")]);
  const qrCanvas = vcEl("vc-qr").querySelector("canvas");

  const S = 2;
  const W = 880;
  const H = 420;
  const canvas = document.createElement("canvas");
  canvas.width = W * S;
  canvas.height = H * S;
  const ctx = canvas.getContext("2d");
  ctx.scale(S, S);

  ctx.fillStyle = "#F3EAE1";
  ctx.fillRect(0, 0, W, H);

  // Card with its shadow.
  const cx = 40;
  const cy = 40;
  const cw = W - 80;
  const ch = H - 80;
  ctx.save();
  ctx.shadowColor = "rgba(67, 42, 23, 0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  vcRoundRect(ctx, cx, cy, cw, ch, 24);
  ctx.fillStyle = "#FFFDFB";
  ctx.fill();
  ctx.restore();

  // Brown silk panel on the left.
  const pw = 360;
  ctx.save();
  vcRoundRect(ctx, cx, cy, cw, ch, 24);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(cx, cy, pw, ch);
  ctx.clip();
  ctx.fillStyle = "#432A17";
  ctx.fillRect(cx, cy, pw, ch);
  ctx.globalCompositeOperation = "lighten";
  if (silk) {
    const scale = Math.max(pw / silk.width, ch / silk.height);
    const sw = silk.width * scale;
    const sh = silk.height * scale;
    ctx.filter = "brightness(1.9) saturate(1.15)";
    ctx.drawImage(silk, cx + (pw - sw) / 2, cy + (ch - sh) / 2, sw, sh);
    ctx.filter = "none";
  }
  if (logo) ctx.drawImage(logo, cx + pw / 2 - 42, cy + 30, 84, 105);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = "#E2BFAD";
  ctx.font = "600 11px 'Work Sans', sans-serif";
  if ("letterSpacing" in ctx) ctx.letterSpacing = "3.5px";
  ctx.fillText("GIFT VOUCHER", cx + pw / 2, cy + 160);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  ctx.fillStyle = "#FBF6F1";
  if (v.kind === "amount") {
    ctx.font = "600 54px 'Fraunces', Georgia, serif";
    const num = vcMoney(v.value_kes);
    const numW = ctx.measureText(num).width;
    ctx.font = "500 18px 'Fraunces', Georgia, serif";
    const curW = ctx.measureText("KES").width;
    const start = cx + pw / 2 - (numW + curW + 6) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = "#E7D6C8";
    ctx.fillText("KES", start, cy + 192);
    ctx.fillStyle = "#FBF6F1";
    ctx.font = "600 54px 'Fraunces', Georgia, serif";
    ctx.fillText(num, start + curW + 6, cy + 222);
    ctx.textAlign = "center";
  } else {
    ctx.font = "600 28px 'Fraunces', Georgia, serif";
    vcWrap(ctx, v.item_label, cx + pw / 2, cy + 200, pw - 60, 32, 2);
  }
  ctx.fillStyle = "#E7D6C8";
  ctx.font = "14px 'Work Sans', sans-serif";
  ctx.fillText(v.kind === "amount" ? "towards your next stay or meal" : "to enjoy at Hunters Paradise", cx + pw / 2, cy + 260);

  // Perforation.
  const px = cx + pw + 11;
  ctx.fillStyle = "#F3EAE1";
  [cy, cy + ch].forEach((y) => {
    ctx.beginPath();
    ctx.arc(px, y, 11, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = "#E2D3C6";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(px, cy + 22);
  ctx.lineTo(px, cy + ch - 22);
  ctx.stroke();
  ctx.setLineDash([]);

  // Details on the right.
  const rx = cx + pw + 36;
  const rw = cx + cw - 30 - rx;
  let y = cy + 44;
  ctx.textAlign = "left";
  if (v.message || v.from_name) {
    ctx.fillStyle = "#5C3A22";
    ctx.font = "italic 400 16px 'Fraunces', Georgia, serif";
    const quote = v.message ? `“${v.message}”${v.from_name ? ` — from ${v.from_name}` : ""}` : `A gift from ${v.from_name}`;
    y = vcWrap(ctx, quote, rx, y, rw, 23, 3) + 6;
  }
  const fields = [
    ["ISSUED TO", v.recipient_name],
    ["VALID UNTIL", vcDate(v.expires_on)],
  ];
  if (v.kind === "amount") fields.push(["BALANCE", `KES ${vcMoney(v.balance_kes)}`]);
  const col = rw / fields.length;
  fields.forEach(([k, val], i) => {
    ctx.fillStyle = "#7A6A5C";
    ctx.font = "600 11px 'Work Sans', sans-serif";
    ctx.fillText(k, rx + i * col, y + 8);
    ctx.fillStyle = "#2B1B0F";
    ctx.font = "600 15px 'Work Sans', sans-serif";
    ctx.fillText(val, rx + i * col, y + 28, col - 10);
  });

  // QR panel.
  const qy = cy + ch - 24 - 112;
  ctx.fillStyle = "#FBF6F1";
  vcRoundRect(ctx, rx - 12, qy, rw + 12, 112, 16);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  vcRoundRect(ctx, rx, qy + 12, 88, 88, 10);
  ctx.fill();
  if (qrCanvas) ctx.drawImage(qrCanvas, rx + 6, qy + 18, 76, 76);
  const tx = rx + 104;
  ctx.fillStyle = "#7A6A5C";
  ctx.font = "600 11px 'Work Sans', sans-serif";
  ctx.fillText("VOUCHER CODE", tx, qy + 32);
  ctx.fillStyle = "#96502F";
  ctx.font = "600 20px 'Fraunces', Georgia, serif";
  ctx.fillText(v.code, tx, qy + 58);
  ctx.fillStyle = "#7A6A5C";
  ctx.font = "12px 'Work Sans', sans-serif";
  vcWrap(ctx, `Show at reception. ${v.kind === "amount" ? "Use it in parts." : "Used once, in full."} Not exchangeable for cash.`, tx, qy + 80, rx + rw - tx - 4, 16, 2);

  return canvas;
}

async function vcSave() {
  const btn = vcEl("vc-save");
  btn.disabled = true;
  try {
    const canvas = await vcDrawCard();
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `hunters-paradise-voucher-${vc.voucher.code}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    vcNote("Saved as a picture.");
  } catch (e) {
    vcNote("Couldn't save the picture. Take a screenshot instead.");
  } finally {
    btn.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  vcEl("vc-retry").addEventListener("click", vcLoad);
  vcEl("vc-copy").addEventListener("click", vcCopy);
  vcEl("vc-qr-btn").addEventListener("click", vcZoom);
  vcEl("vc-zoom-close").addEventListener("click", () => vcEl("vc-zoom").close());
  vcEl("vc-share").addEventListener("click", vcShare);
  vcEl("vc-save").addEventListener("click", vcSave);
  vcLoad();
});
