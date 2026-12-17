// ==========================================================
// Paradise Voices - dashboard-vouchers.js
// Gift vouchers, part 1: management issues a voucher (sold to a guest or
// given free by the hotel; an amount or an item), then sends the guest
// their link on WhatsApp. The guest's page is voucher.html.
// Loaded after dashboard-qr.js (uses currentQrBaseUrl/defaultQrBaseUrl).
// ==========================================================

const VCH_METHODS = { cash: "Cash", mpesa: "M-Pesa", card: "Card", bank: "Bank transfer" };
const VCH_REASONS = { birthday: "Birthday or celebration", apology: "Apology", promotion: "Promotion or prize", other: "Other" };

const vch = { issued: null, paidTouched: false };

function vchEl(id) {
  return document.getElementById(id);
}

function vchMoney(n) {
  const v = Number(n) || 0;
  return v.toLocaleString("en-US", { maximumFractionDigits: v % 1 ? 2 : 0 });
}

// "0712 345 678", "712345678", "254712345678", "+254 712…" -> "+254712345678".
// Other countries must start with + and their code.
function vchPhone(text) {
  const raw = String(text || "").replace(/[\s\-().]/g, "");
  if (!raw) return "";
  let digits;
  if (raw.startsWith("+")) digits = raw.slice(1);
  else if (/^0[17]\d{8}$/.test(raw)) digits = "254" + raw.slice(1);
  else if (/^[17]\d{8}$/.test(raw)) digits = "254" + raw;
  else digits = raw;
  return /^\d{9,15}$/.test(digits) ? `+${digits}` : null;
}

function vchIsoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function vchLink(token) {
  const base = (typeof currentQrBaseUrl === "function" && currentQrBaseUrl()) || defaultQrBaseUrl();
  return `${base}voucher.html?v=${encodeURIComponent(token)}`;
}

function vchValueText(v) {
  return v.kind === "amount" ? `KES ${vchMoney(v.value_kes)}` : v.item_label;
}

function vchFriendly(error) {
  const text = (error && error.message) || "Something went wrong.";
  if (/could not find the function/i.test(text)) return "Vouchers aren't set up in the database yet. Run the “Gift vouchers” block from sql/schema.sql in Supabase.";
  if (/Invalid management PIN/i.test(text)) return "Your management PIN was not accepted. Log out and in again.";
  return text;
}

// ---------- The page ----------

function ensureVouchersView() {
  if (vchEl("view-vouchers")) return;
  const view = document.createElement("div");
  view.id = "view-vouchers";
  view.className = "view dashboard-wrap";
  const options = (map) => Object.entries(map).map(([k, label]) => `<option value="${k}">${label}</option>`).join("");
  view.innerHTML = `
    <div class="dashboard-header">
      <h2 style="margin:0;">Gift Vouchers</h2>
    </div>
    <div class="tab-bar"></div>

    <section class="tab-panel" data-tab="issue" data-label="Issue">
    <p class="empty-note" style="margin-bottom:16px;">A voucher is a gift, separate from loyalty points. The guest gets a link to their voucher on WhatsApp and shows it at reception.</p>

    <form id="vch-form" class="vch-form" novalidate>
      <div class="card vch-card">
        <h3>What is it for?</h3>
        <div class="vch-seg" role="radiogroup" aria-label="Voucher type">
          <label><input type="radio" name="vch-kind" value="amount" checked /><span>An amount</span></label>
          <label><input type="radio" name="vch-kind" value="item" /><span>A specific item</span></label>
        </div>
        <div data-for-kind="amount">
          <label for="vch-value">Amount (KES)</label>
          <input type="text" inputmode="decimal" id="vch-value" placeholder="5,000" autocomplete="off" />
        </div>
        <div data-for-kind="item" hidden>
          <label for="vch-item">What the guest gets</label>
          <input type="text" id="vch-item" maxlength="80" placeholder="One night in a Deluxe Cottage" />
          <label for="vch-item-value">Worth (KES) <span class="loyalty-muted">(optional, for the books)</span></label>
          <input type="text" inputmode="decimal" id="vch-item-value" autocomplete="off" />
        </div>
      </div>

      <div class="card vch-card">
        <h3>Who is it for?</h3>
        <div class="vch-grid">
          <div>
            <label for="vch-to-name">Their name</label>
            <input type="text" id="vch-to-name" maxlength="60" placeholder="Wanjiku Mwangi" autocomplete="off" />
          </div>
          <div>
            <label for="vch-to-phone">Their WhatsApp number <span class="loyalty-muted">(optional)</span></label>
            <input type="tel" id="vch-to-phone" placeholder="0712 345 678" autocomplete="off" />
          </div>
        </div>
        <label for="vch-from">From <span class="loyalty-muted">(who is giving it, optional)</span></label>
        <input type="text" id="vch-from" maxlength="60" placeholder="Grace" autocomplete="off" />
        <label for="vch-message">Personal message <span class="loyalty-muted">(optional)</span></label>
        <textarea id="vch-message" rows="3" maxlength="300" placeholder="Happy birthday! Enjoy a slow morning on us."></textarea>
        <div class="vch-count" id="vch-message-count">0 / 300</div>
      </div>

      <div class="card vch-card">
        <h3>How did it come about?</h3>
        <div class="vch-seg" role="radiogroup" aria-label="Sold or given">
          <label><input type="radio" name="vch-origin" value="sold" checked /><span>Sold to a guest</span></label>
          <label><input type="radio" name="vch-origin" value="gift" /><span>A gift from the hotel</span></label>
        </div>
        <div data-for-origin="sold">
          <div class="vch-grid">
            <div>
              <label for="vch-paid">Amount paid (KES)</label>
              <input type="text" inputmode="decimal" id="vch-paid" autocomplete="off" />
            </div>
            <div>
              <label for="vch-method">Paid by</label>
              <select id="vch-method"><option value="">Choose…</option>${options(VCH_METHODS)}</select>
            </div>
          </div>
          <label for="vch-ref">Receipt or reference <span class="loyalty-muted">(optional)</span></label>
          <input type="text" id="vch-ref" maxlength="60" placeholder="M-Pesa code or receipt number" autocomplete="off" />
        </div>
        <div data-for-origin="gift" hidden>
          <label for="vch-reason">Reason</label>
          <select id="vch-reason"><option value="">Choose…</option>${options(VCH_REASONS)}</select>
        </div>
      </div>

      <div class="card vch-card">
        <h3>Where and until when?</h3>
        <div class="vch-grid">
          <div>
            <label for="vch-branch">Valid at</label>
            <select id="vch-branch"></select>
          </div>
          <div>
            <label for="vch-expires">Valid until</label>
            <input type="date" id="vch-expires" />
          </div>
        </div>
      </div>

      <div id="vch-error" class="status-line error" role="alert" style="display:none;"></div>
      <button type="submit" class="btn btn-primary vch-submit" id="vch-submit">Issue voucher</button>
    </form>

    <div id="vch-done" class="card vch-done" hidden>
      <div class="vch-done-tick" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>
      </div>
      <h3 id="vch-done-title">Voucher issued</h3>
      <p class="vch-done-sum" id="vch-done-sum"></p>
      <div class="vch-done-code" id="vch-done-code"></div>
      <label for="vch-done-link">The guest's link</label>
      <input type="text" id="vch-done-link" readonly />
      <div class="vch-done-actions">
        <a class="btn btn-primary" id="vch-whatsapp" target="_blank" rel="noopener">Send on WhatsApp</a>
        <button type="button" class="btn btn-secondary" id="vch-copy">Copy link</button>
        <a class="btn btn-secondary" id="vch-open" target="_blank" rel="noopener">Open voucher</a>
      </div>
      <div id="vch-done-msg" class="status-line" role="status" style="display:none;"></div>
      <button type="button" class="btn-link" id="vch-another">Issue another voucher</button>
    </div>
    </section>

    <section class="tab-panel" data-tab="list" data-label="All vouchers">
      <div class="stat-grid" id="vl-stats"></div>
      <p class="empty-note" id="vl-note" style="margin:8px 0 16px;"></p>
      <div class="filter-bar vl-filters">
        <label for="vl-search" class="sr-only">Search vouchers</label>
        <input type="search" id="vl-search" placeholder="Name, phone or code" autocomplete="off" />
        <label for="vl-status" class="sr-only">Status</label>
        <select id="vl-status">
          <option value="">Every status</option>
          <option value="active">Ready to use</option>
          <option value="used">Used</option>
          <option value="expired">Expired</option>
          <option value="void">Cancelled</option>
        </select>
        <label for="vl-origin" class="sr-only">Sold or gift</label>
        <select id="vl-origin">
          <option value="">Sold and gifts</option>
          <option value="sold">Sold</option>
          <option value="gift">Gifts from the hotel</option>
        </select>
        <button type="button" class="btn btn-secondary vl-csv" id="vl-csv">Download (CSV)</button>
      </div>
      <div id="vl-msg" class="status-line" role="status" style="display:none;"></div>
      <div id="vl-list"></div>
    </section>
  `;
  document.querySelector(".app-main").appendChild(view);
}

function vchKind() {
  return document.querySelector('input[name="vch-kind"]:checked').value;
}

function vchOrigin() {
  return document.querySelector('input[name="vch-origin"]:checked').value;
}

function vchSync() {
  const kind = vchKind();
  const origin = vchOrigin();
  document.querySelectorAll("[data-for-kind]").forEach((el) => (el.hidden = el.dataset.forKind !== kind));
  document.querySelectorAll("[data-for-origin]").forEach((el) => (el.hidden = el.dataset.forOrigin !== origin));
  // Until someone types a different figure, "paid" follows the voucher's value.
  if (!vch.paidTouched) {
    const value = kind === "amount" ? vchEl("vch-value").value : vchEl("vch-item-value").value;
    vchEl("vch-paid").value = value;
  }
}

function vchFillBranches() {
  const select = vchEl("vch-branch");
  const current = select.value;
  const branches = [...mgmtState.branches].sort((a, b) => String(a.code).localeCompare(String(b.code)));
  select.innerHTML =
    `<option value="">Both branches</option>` +
    branches.map((b) => `<option value="${escHtml(b.id)}">${escHtml(b.name || b.code)}</option>`).join("");
  select.value = current;
}

function vchReset() {
  vchEl("vch-form").reset();
  vch.paidTouched = false;
  const next = new Date();
  next.setFullYear(next.getFullYear() + 1);
  vchEl("vch-expires").value = vchIsoDate(next);
  vchEl("vch-expires").min = vchIsoDate(new Date());
  vchEl("vch-message-count").textContent = "0 / 300";
  vchShowError("");
  vchSync();
}

function vchShowError(text) {
  const el = vchEl("vch-error");
  el.textContent = text;
  el.style.display = text ? "" : "none";
}

function vchNumber(id) {
  const text = vchEl(id).value.replace(/,/g, "").trim();
  if (text === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : NaN;
}

// Checks the form; returns the payload, or shows what's missing and returns null.
function vchPayload() {
  const kind = vchKind();
  const origin = vchOrigin();
  const fail = (text, id) => {
    vchShowError(text);
    if (id) vchEl(id).focus();
    return null;
  };

  let value = null;
  let item = "";
  if (kind === "amount") {
    value = vchNumber("vch-value");
    if (value === null || Number.isNaN(value) || value <= 0) return fail("Enter the voucher amount in KES.", "vch-value");
  } else {
    item = vchEl("vch-item").value.trim();
    if (!item) return fail("Enter what the voucher is for.", "vch-item");
    value = vchNumber("vch-item-value");
    if (Number.isNaN(value) || (value !== null && value <= 0)) return fail("The worth must be a number above 0, or left empty.", "vch-item-value");
  }

  const name = vchEl("vch-to-name").value.trim();
  if (!name) return fail("Enter who the voucher is for.", "vch-to-name");
  const phone = vchPhone(vchEl("vch-to-phone").value);
  if (phone === null) return fail("That WhatsApp number doesn't look right. Use 07… or +country code.", "vch-to-phone");

  let paid = null;
  let method = "";
  let reason = "";
  if (origin === "sold") {
    paid = vchNumber("vch-paid");
    if (paid === null || Number.isNaN(paid) || paid < 0) return fail("Enter how much the guest paid.", "vch-paid");
    method = vchEl("vch-method").value;
    if (!method) return fail("Choose how it was paid.", "vch-method");
  } else {
    reason = vchEl("vch-reason").value;
    if (!reason) return fail("Choose why the hotel is giving it.", "vch-reason");
  }

  const expires = vchEl("vch-expires").value;
  if (!expires) return fail("Choose until when the voucher is valid.", "vch-expires");
  if (expires < vchIsoDate(new Date())) return fail("The expiry date can't be in the past.", "vch-expires");

  vchShowError("");
  return {
    kind,
    value_kes: value,
    item_label: kind === "item" ? item : null,
    recipient_name: name,
    recipient_phone: phone || null,
    from_name: vchEl("vch-from").value.trim() || null,
    message: vchEl("vch-message").value.trim() || null,
    origin,
    paid_kes: origin === "sold" ? paid : null,
    payment_method: origin === "sold" ? method : null,
    payment_ref: origin === "sold" ? vchEl("vch-ref").value.trim() || null : null,
    gift_reason: origin === "gift" ? reason : null,
    branch_id: vchEl("vch-branch").value || null,
    expires_on: expires,
  };
}

async function vchIssue(e) {
  e.preventDefault();
  const payload = vchPayload();
  if (!payload) return;
  const btn = vchEl("vch-submit");
  btn.disabled = true;
  btn.textContent = "Issuing…";
  const { data, error } = await db.rpc("issue_voucher", { input_pin: mgmtState.pin, payload });
  btn.disabled = false;
  btn.textContent = "Issue voucher";
  if (error || !data) {
    vchShowError(vchFriendly(error));
    return;
  }
  vch.issued = { ...data, recipient_phone: payload.recipient_phone };
  vchShowDone();
}

function vchWhatsAppText(v, link) {
  const first = v.recipient_name.split(/\s+/)[0];
  const giver = v.from_name ? `${v.from_name} has` : "Hunters Paradise has";
  const what = v.kind === "amount" ? `a KES ${vchMoney(v.value_kes)} gift voucher` : `a gift voucher for ${v.item_label}`;
  return `Hello ${first}! ${giver} sent you ${what} at Hunters Paradise. Open your voucher here: ${link}`;
}

function vchShowDone() {
  const v = vch.issued;
  const link = vchLink(v.token);
  vchEl("vch-form").hidden = true;
  vchEl("vch-done").hidden = false;
  vchEl("vch-done-title").textContent = `Voucher issued for ${v.recipient_name}`;
  const valid = new Date(`${v.expires_on}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  vchEl("vch-done-sum").textContent = `${vchValueText(v)} · valid until ${valid}${v.branch_name ? ` · ${v.branch_name} only` : ""}`;
  vchEl("vch-done-code").textContent = v.code;
  vchEl("vch-done-link").value = link;
  const to = v.recipient_phone ? v.recipient_phone.replace(/^\+/, "") : "";
  vchEl("vch-whatsapp").href = `https://wa.me/${to}?text=${encodeURIComponent(vchWhatsAppText(v, link))}`;
  vchEl("vch-whatsapp").textContent = to ? "Send on WhatsApp" : "Send on WhatsApp (choose contact)";
  vchEl("vch-open").href = link;
  vchEl("vch-done-msg").style.display = "none";
  window.scrollTo(0, 0);
  vchEl("vch-done").focus();
}

async function vchCopyLink() {
  const input = vchEl("vch-done-link");
  const msg = vchEl("vch-done-msg");
  try {
    await navigator.clipboard.writeText(input.value);
    msg.textContent = "Link copied.";
  } catch (e) {
    input.select();
    msg.textContent = "Select the link above and copy it.";
  }
  msg.className = "status-line";
  msg.style.display = "";
}

function openVouchersView() {
  ensureVouchersView();
  vchFillBranches();
  showView("view-vouchers");
  if (vchEl("view-vouchers").dataset.tab === "list") vlLoad();
}

document.addEventListener("DOMContentLoaded", () => {
  ensureVouchersView();
  vchEl("vch-done").tabIndex = -1;
  vchReset();
  vchEl("vouchers-btn").addEventListener("click", openVouchersView);
  vchEl("vch-form").addEventListener("submit", vchIssue);
  vchEl("vch-form").addEventListener("change", vchSync);
  ["vch-value", "vch-item-value"].forEach((id) => vchEl(id).addEventListener("input", vchSync));
  vchEl("vch-paid").addEventListener("input", () => (vch.paidTouched = true));
  vchEl("vch-message").addEventListener("input", (e) => (vchEl("vch-message-count").textContent = `${e.target.value.length} / 300`));
  vchEl("vch-copy").addEventListener("click", vchCopyLink);
  vchEl("vch-another").addEventListener("click", () => {
    vchEl("vch-done").hidden = true;
    vchEl("vch-form").hidden = false;
    vchReset();
    window.scrollTo(0, 0);
  });
});

// ==========================================================
// Part 3: "All vouchers" tab - every voucher, totals, resend,
// cancel and CSV. Uses csvText/csvNum/csvPhone/downloadCsv from
// dashboard-loyalty-overview.js.
// ==========================================================

const VL_STATES = {
  active: ["Ready to use", "ok"],
  used: ["Used", "off"],
  expired: ["Expired", "bad"],
  void: ["Cancelled", "bad"],
};

const vl = { rows: null, loading: false, cancelling: null };

function vlDate(iso) {
  if (!iso) return "";
  const s = String(iso);
  const d = s.length === 10 ? new Date(`${s}T00:00:00`) : new Date(s);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function vlMsg(text, kind) {
  const el = vchEl("vl-msg");
  el.textContent = text || "";
  el.className = "status-line" + (kind ? " " + kind : "");
  el.style.display = text ? "" : "none";
}

// What a voucher is worth in KES: its amount, or an item's optional worth.
function vlWorth(v) {
  return v.value_kes === null || v.value_kes === undefined ? null : Number(v.value_kes);
}

// Value already used: amounts taken off, or a used item's worth.
function vlUsed(v) {
  if (v.kind === "amount") return Number(v.used_kes) || 0;
  return v.uses > 0 ? vlWorth(v) || 0 : 0;
}

// Value still to be honoured, for vouchers that can still be used.
function vlLeft(v) {
  if (v.kind === "amount") return Number(v.balance_kes) || 0;
  return v.state === "active" ? vlWorth(v) || 0 : 0;
}

async function vlLoad() {
  if (vl.loading) return;
  vl.loading = true;
  vlMsg("Loading vouchers…");
  const { data, error } = await db.rpc("list_vouchers", { input_pin: mgmtState.pin });
  vl.loading = false;
  if (error) {
    vlMsg(vchFriendly(error), "error");
    return;
  }
  vl.rows = data || [];
  vlMsg("");
  vlRenderStats();
  vlRenderList();
}

function vlRenderStats() {
  const rows = vl.rows;
  const sum = (list, fn) => list.reduce((t, v) => t + fn(v), 0);
  const sold = rows.filter((v) => v.origin === "sold");
  const gifts = rows.filter((v) => v.origin === "gift");
  const active = rows.filter((v) => v.state === "active");
  const expired = rows.filter((v) => v.state === "expired");
  const noWorth = active.filter((v) => v.kind === "item" && vlWorth(v) === null).length;

  const cards = [
    { v: `KES ${vchMoney(sum(sold, (v) => Number(v.paid_kes) || 0))}`, l: `Sold · ${sold.length} voucher${sold.length === 1 ? "" : "s"}` },
    { v: `KES ${vchMoney(sum(gifts, (v) => vlWorth(v) || 0))}`, l: `Given free · ${gifts.length} voucher${gifts.length === 1 ? "" : "s"}` },
    { v: `KES ${vchMoney(sum(rows, vlUsed))}`, l: "Used so far" },
    { v: `KES ${vchMoney(sum(active, vlLeft))}`, l: `Still owed · ${active.length} ready to use` },
    { v: `KES ${vchMoney(sum(expired, (v) => (v.kind === "amount" ? Number(v.balance_kes) || 0 : vlWorth(v) || 0)))}`, l: "Expired unused" },
  ];
  vchEl("vl-stats").innerHTML = cards
    .map((c) => `<div class="stat-card"><div class="stat-value">${escHtml(c.v)}</div><div class="stat-label">${escHtml(c.l)}</div></div>`)
    .join("");

  vchEl("vl-note").textContent =
    "All time, both branches. “Still owed” is what guests can still use: balances on amount vouchers plus the worth of unused item vouchers." +
    (noWorth ? ` ${noWorth} ready-to-use item voucher${noWorth === 1 ? " has" : "s have"} no worth set, so ${noWorth === 1 ? "it isn't" : "they aren't"} counted.` : "");
}

function vlFiltered() {
  const q = vchEl("vl-search").value.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "");
  const status = vchEl("vl-status").value;
  const origin = vchEl("vl-origin").value;
  return vl.rows.filter((v) => {
    if (status && v.state !== status) return false;
    if (origin && v.origin !== origin) return false;
    if (!q) return true;
    const text = [v.code, v.recipient_name, v.from_name, v.item_label, v.payment_ref].join(" ").toLowerCase();
    if (text.includes(q) || text.replace(/-/g, "").includes(q.replace(/-/g, ""))) return true;
    return qDigits.length >= 4 && (v.recipient_phone || "").replace(/\D/g, "").includes(qDigits.replace(/^0/, ""));
  });
}

function vlOriginText(v) {
  if (v.origin === "sold") {
    const how = VCH_METHODS[v.payment_method] || v.payment_method || "";
    return `Sold for KES ${vchMoney(v.paid_kes)}${how ? ` · ${how}` : ""}${v.payment_ref ? ` · ${v.payment_ref}` : ""}`;
  }
  return `Gift · ${VCH_REASONS[v.gift_reason] || "Other"}`;
}

function vlRowHtml(v) {
  const [badge, cls] = VL_STATES[v.state] || ["", ""];
  const amount = v.kind === "amount";
  const pct = amount && v.value_kes ? Math.max(0, Math.min(100, (Number(v.balance_kes) / Number(v.value_kes)) * 100)) : 0;
  const value = amount
    ? `KES ${vchMoney(v.balance_kes)} <span class="vl-of">left of ${vchMoney(v.value_kes)}</span>`
    : `${escHtml(v.item_label)}${vlWorth(v) !== null ? ` <span class="vl-of">worth KES ${vchMoney(v.value_kes)}</span>` : ""}`;
  const used = v.uses > 0 ? `Used ${v.uses} time${v.uses === 1 ? "" : "s"}, last on ${vlDate(v.last_used_at)}` : "Not used yet";
  const facts = [
    `For <b>${escHtml(v.recipient_name)}</b>${v.recipient_phone ? ` · ${escHtml(v.recipient_phone)}` : ""}`,
    v.from_name ? `From ${escHtml(v.from_name)}` : "",
    escHtml(vlOriginText(v)),
    `Issued ${vlDate(v.created_at)} · valid until ${vlDate(v.expires_on)} · ${escHtml(v.branch_name || "Both branches")}`,
    escHtml(used),
    v.state === "void" && v.void_reason ? `Cancelled: ${escHtml(v.void_reason)}` : "",
  ].filter(Boolean);

  const canUse = v.state === "active";
  const cancelling = vl.cancelling === v.code;
  return `
    <div class="card vl-row ${canUse ? "" : "vl-row-off"}" data-code="${escHtml(v.code)}">
      <div class="vl-row-top">
        <span class="vl-code">${escHtml(v.code)}</span>
        <span class="vr-badge ${cls}">${badge}</span>
      </div>
      <div class="vl-value">${value}</div>
      ${amount ? `<div class="vl-bar"><div style="width:${pct}%"></div></div>` : ""}
      <div class="vl-facts">${facts.map((f) => `<div>${f}</div>`).join("")}</div>
      <div class="vl-actions">
        ${canUse ? `<button type="button" class="btn btn-secondary" data-act="send">Send on WhatsApp</button>` : ""}
        <button type="button" class="btn btn-secondary" data-act="copy">Copy link</button>
        <a class="btn btn-secondary" href="${escHtml(vchLink(v.token))}" target="_blank" rel="noopener">Open voucher</a>
        ${canUse && !cancelling ? `<button type="button" class="btn btn-secondary vl-danger" data-act="cancel">Cancel voucher</button>` : ""}
      </div>
      ${
        cancelling
          ? `<div class="vl-cancel">
          <label for="vl-reason">Why is it being cancelled? <span class="loyalty-muted">(saved with it)</span></label>
          <input type="text" id="vl-reason" maxlength="200" placeholder="e.g. Refunded to the buyer on 3 Jan" autocomplete="off" />
          <p class="empty-note">The guest will no longer be able to use it. This can't be undone.</p>
          <div class="vl-actions">
            <button type="button" class="btn btn-primary vl-danger-solid" data-act="confirm-cancel">Cancel this voucher</button>
            <button type="button" class="btn btn-secondary" data-act="keep">Keep it</button>
          </div>
        </div>`
          : ""
      }
    </div>`;
}

function vlRenderList() {
  if (!vl.rows) return;
  const rows = vlFiltered();
  const list = vchEl("vl-list");
  if (!vl.rows.length) {
    list.innerHTML = `<p class="empty-note">No vouchers yet. Issue one on the Issue tab.</p>`;
    return;
  }
  if (!rows.length) {
    list.innerHTML = `<p class="empty-note">No vouchers match. Clear the search or filters.</p>`;
    return;
  }
  list.innerHTML = `<p class="empty-note vl-count">Showing ${rows.length} of ${vl.rows.length}</p>` + rows.map(vlRowHtml).join("");
  const reason = vchEl("vl-reason");
  if (reason) reason.focus();
}

async function vlAction(e) {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const code = btn.closest(".vl-row").dataset.code;
  const v = vl.rows.find((r) => r.code === code);
  if (!v) return;
  const act = btn.dataset.act;
  const link = vchLink(v.token);

  if (act === "send") {
    const to = v.recipient_phone ? v.recipient_phone.replace(/^\+/, "") : "";
    window.open(`https://wa.me/${to}?text=${encodeURIComponent(vchWhatsAppText(v, link))}`, "_blank", "noopener");
  } else if (act === "copy") {
    try {
      await navigator.clipboard.writeText(link);
      vlMsg(`Link for ${v.code} copied.`, "ok");
    } catch (err) {
      vlMsg(`Link for ${v.code}: ${link}`);
    }
  } else if (act === "cancel") {
    vl.cancelling = code;
    vlMsg("");
    vlRenderList();
  } else if (act === "keep") {
    vl.cancelling = null;
    vlRenderList();
  } else if (act === "confirm-cancel") {
    const reason = vchEl("vl-reason").value.trim();
    if (!reason) {
      vlMsg("Give a reason for cancelling.", "error");
      vchEl("vl-reason").focus();
      return;
    }
    btn.disabled = true;
    btn.textContent = "Cancelling…";
    const { error } = await db.rpc("void_voucher", { input_pin: mgmtState.pin, input_code: code, input_reason: reason });
    if (error) {
      btn.disabled = false;
      btn.textContent = "Cancel this voucher";
      vlMsg(vchFriendly(error), "error");
      return;
    }
    vl.cancelling = null;
    await vlLoad();
    vlMsg(`${code} is cancelled.`, "ok");
  }
}

function vlDownload() {
  if (!vl.rows || !vl.rows.length) {
    vlMsg("There are no vouchers to download yet.", "error");
    return;
  }
  const rows = [
    ["Code", "Status", "Type", "Amount or item", "Worth (KES)", "Balance (KES)", "Used (KES)", "Times used", "Last used", "For", "Phone", "From", "Sold or gift", "Paid (KES)", "Paid by", "Reference", "Gift reason", "Valid at", "Issued", "Valid until", "Cancel reason"],
  ];
  vlFiltered().forEach((v) =>
    rows.push([
      csvText(v.code),
      csvText((VL_STATES[v.state] || [v.state])[0]),
      v.kind === "amount" ? "Amount" : "Item",
      csvText(v.kind === "amount" ? `KES ${vchMoney(v.value_kes)}` : v.item_label),
      csvNum(v.value_kes),
      v.kind === "amount" ? csvNum(v.balance_kes) : "",
      csvNum(vlUsed(v)),
      csvNum(v.uses),
      v.last_used_at ? String(v.last_used_at).slice(0, 10) : "",
      csvText(v.recipient_name),
      csvPhone(v.recipient_phone),
      csvText(v.from_name),
      v.origin === "sold" ? "Sold" : "Gift",
      csvNum(v.paid_kes),
      csvText(VCH_METHODS[v.payment_method] || v.payment_method),
      csvText(v.payment_ref),
      csvText(VCH_REASONS[v.gift_reason] || v.gift_reason),
      csvText(v.branch_name || "Both branches"),
      String(v.created_at).slice(0, 10),
      csvText(v.expires_on),
      csvText(v.void_reason),
    ])
  );
  downloadCsv(`paradise-voices-gift-vouchers-${vchIsoDate(new Date())}.csv`, rows);
  vlMsg(`Downloaded ${rows.length - 1} voucher${rows.length === 2 ? "" : "s"}.`, "ok");
}

document.addEventListener("DOMContentLoaded", () => {
  const view = vchEl("view-vouchers");
  view.addEventListener("tabchange", (e) => {
    if (e.detail === "list") vlLoad();
  });
  vchEl("vl-list").addEventListener("click", vlAction);
  vchEl("vl-list").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.id === "vl-reason") vchEl("vl-list").querySelector('[data-act="confirm-cancel"]').click();
  });
  ["vl-search", "vl-status", "vl-origin"].forEach((id) => vchEl(id).addEventListener("input", vlRenderList));
  vchEl("vl-csv").addEventListener("click", vlDownload);
});
