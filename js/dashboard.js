// ==========================================================
// Paradise Voices — dashboard.js
// Step 8b: icons, all-time overview with branch/outlet
// breakdown, rating trend chart, CSAT, and Good/Bad comment
// grouping with "Served by" staff attribution.
// ==========================================================

const mgmtState = {
  pinDigits: "",
  pin: null,
  feedback: [],
  branches: [],
  rooms: [],
  roomCategories: [],
  mentions: [],
  teamMembers: [],
};

let branchChartInstance = null;
let categoryChartInstance = null;
let trendChartInstance = null;
let npsBreakdownChartInstance = null;
let npsTrendChartInstance = null;

const BRANCH_NAMES = {
  HPC: "Hunters Paradise Cottages",
  HPT: "Hunters Paradise Tuuti",
};

const RATING_FIELDS = [
  { key: "front_office_rating", label: "Front Office" },
  { key: "housekeeping_rating", label: "Housekeeping" },
  { key: "room_comfort_rating", label: "Room Comfort" },
  { key: "facilities_rating", label: "Facilities" },
  { key: "wifi_rating", label: "Wifi & Speed" },
  { key: "value_rating", label: "Value for Money" },
  { key: "overall_rating", label: "Overall Stay" },
];

const BRAND_COLORS = { hpc: "#B76542", hpt: "#432A17" };

const ICONS = {
  chat: '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-8.4 8.4H12l-5 2 .9-3.6A8.4 8.4 0 1 1 21 11.5z"/></svg>',
  star: '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15 9 22 9.5 17 14.5 18.5 22 12 18 5.5 22 7 14.5 2 9.5 9 9"/></svg>',
  thumbsUp: '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.3a2 2 0 0 0 2-1.7l1.4-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>',
  smiley: '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
  users: '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  trend: '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 17 9 11 13 15 21 6"/><polyline points="14 6 21 6 21 13"/></svg>',
};

// YYYY-MM-DD in the viewer's own time zone. toISOString() is UTC, which put
// late-evening Kenyan responses (after 21:00) on the next day's chart point.
function localDayKey(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function showView(id) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  onMgmtView(id); // dashboard-nav.js
}

// ---------- PIN gate ----------

function renderMgmtPinDots() {
  const dots = document.querySelectorAll("#mgmt-pin-dots .dot");
  dots.forEach((d, i) => d.classList.toggle("filled", i < mgmtState.pinDigits.length));
}

function showMgmtPinError(message) {
  const errEl = document.getElementById("mgmt-pin-error");
  errEl.textContent = message;
  errEl.style.display = "block";
  mgmtState.pinDigits = "";
  renderMgmtPinDots();
}

async function handleMgmtPinComplete() {
  const { data, error } = await db.rpc("verify_pin", { input_pin: mgmtState.pinDigits });

  if (error) {
    showMgmtPinError("Something went wrong. Check your connection.");
    return;
  }
  if (!data || data.length === 0 || data[0].role_key !== "management") {
    showMgmtPinError("Incorrect PIN.");
    return;
  }

  mgmtState.pin = mgmtState.pinDigits;
  mgmtState.pinDigits = "";
  renderMgmtPinDots();

  await loadDashboard();
  showView("view-dashboard");
  renderDashboard();
}

function setupMgmtPinPad() {
  document.querySelectorAll("#mgmt-pin-keypad .pin-key[data-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (mgmtState.pinDigits.length >= 4) return;
      document.getElementById("mgmt-pin-error").style.display = "none";
      mgmtState.pinDigits += btn.dataset.key;
      renderMgmtPinDots();
      if (mgmtState.pinDigits.length === 4) handleMgmtPinComplete();
    });
  });

  document.getElementById("mgmt-pin-backspace").addEventListener("click", () => {
    mgmtState.pinDigits = mgmtState.pinDigits.slice(0, -1);
    renderMgmtPinDots();
  });
}

// ---------- Data loading ----------

// Supabase caps every response at 1000 rows, so a long-running property would
// silently lose its oldest feedback. This reads page after page until done.
async function fetchAllRows(makeQuery, keyOf) {
  const PAGE = 1000;
  const rows = [];
  const seen = new Set();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await makeQuery().range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    (data || []).forEach((row) => {
      const key = keyOf(row);
      if (!seen.has(key)) {
        seen.add(key);
        rows.push(row);
      }
    });
    if (!data || data.length < PAGE) break;
  }
  return { data: rows, error: null };
}

// Returns false if the feedback could not be loaded; whatever was already on
// screen is then kept.
async function loadDashboard() {
  const [
    { data: feedback, error: fbError },
    { data: branches },
    { data: rooms },
    { data: roomCategories },
    { data: mentions, error: mentionsError },
    { data: teamMembers },
  ] = await Promise.all([
    fetchAllRows(() => db.rpc("get_management_feedback", { input_pin: mgmtState.pin }), (r) => r.id),
    db.from("branches").select("id, code, name"),
    db.from("rooms").select("id, room_number, category_id, branch_id"),
    db.from("room_categories").select("id, name, branch_id"),
    fetchAllRows(
      () => db.rpc("get_management_mentions", { input_pin: mgmtState.pin }),
      (m) => m.feedback_id + "|" + m.team_member_id
    ),
    db.from("team_members").select("id, name, department"),
  ]);

  // A failed load used to show an empty dashboard with no explanation.
  setMgmtAlert(fbError ? "Couldn't load the latest feedback. Check your connection and press Refresh." : "");

  if (!fbError) mgmtState.feedback = feedback || [];
  if (branches) mgmtState.branches = branches;
  if (rooms) mgmtState.rooms = rooms;
  if (roomCategories) mgmtState.roomCategories = roomCategories;
  if (!mentionsError) mgmtState.mentions = mentions || [];
  if (teamMembers) mgmtState.teamMembers = teamMembers;

  populateBranchFilter();
  updateAttention();
  if (!fbError) markUpdated();
  return !fbError;
}

function populateBranchFilter() {
  const select = document.getElementById("branch-filter");
  const previous = select.value;
  select.innerHTML = '<option value="all">All Branches</option>';
  mgmtState.branches.forEach((b) => {
    const opt = document.createElement("option");
    opt.value = b.id;
    opt.textContent = BRANCH_NAMES[b.code] || b.name;
    select.appendChild(opt);
  });
  select.value = mgmtState.branches.some((b) => b.id === previous) ? previous : "all";
}

// ---------- Filtering ----------

function getDateBounds() {
  const filter = document.getElementById("date-filter").value;
  const now = new Date();
  let from = null;
  let to = null;

  if (filter === "7") {
    from = new Date(now);
    from.setDate(from.getDate() - 7);
  } else if (filter === "30") {
    from = new Date(now);
    from.setDate(from.getDate() - 30);
  } else if (filter === "month") {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (filter === "custom") {
    const fromVal = document.getElementById("date-from").value;
    const toVal = document.getElementById("date-to").value;
    from = fromVal ? new Date(fromVal + "T00:00:00") : null;
    to = toVal ? new Date(toVal + "T23:59:59") : null;
  }

  return { from, to };
}

function branchFilteredRows() {
  const filterValue = document.getElementById("branch-filter").value;
  return filterValue === "all" ? mgmtState.feedback : mgmtState.feedback.filter((r) => r.branch_id === filterValue);
}

function applyDateBounds(rows) {
  const { from, to } = getDateBounds();
  return rows.filter((r) => {
    const created = new Date(r.created_at);
    if (from && created < from) return false;
    if (to && created > to) return false;
    return true;
  });
}

function periodFilteredRows() {
  return applyDateBounds(branchFilteredRows());
}

function dateOnlyFilteredRows() {
  return applyDateBounds(mgmtState.feedback);
}

// The period just before the chosen one, or null when there is nothing to
// compare with (all time, or an unfinished custom range). `to` is exclusive.
function getPreviousPeriod(now = new Date()) {
  const filter = document.getElementById("date-filter").value;
  const DAY = 24 * 60 * 60 * 1000;

  if (filter === "7" || filter === "30") {
    const days = Number(filter);
    const to = new Date(now);
    to.setDate(to.getDate() - days);
    const from = new Date(now);
    from.setDate(from.getDate() - 2 * days);
    return { from, to, label: `vs previous ${days} days` };
  }
  if (filter === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const to = new Date(Math.min(from.getTime() + (now - start), start.getTime()));
    return { from, to, label: "vs same days last month" };
  }
  if (filter === "custom") {
    const { from: start, to: end } = getDateBounds();
    if (!start || !end || end < start) return null;
    const days = Math.round((end - start) / DAY);
    const from = new Date(start);
    from.setDate(from.getDate() - days);
    return { from, to: start, label: `vs previous ${days === 1 ? "day" : days + " days"}` };
  }
  return null;
}

function previousPeriodRows() {
  const period = getPreviousPeriod();
  if (!period) return null;
  const rows = branchFilteredRows().filter((r) => {
    const created = new Date(r.created_at);
    return created >= period.from && created < period.to;
  });
  return { rows, label: period.label };
}

// "▲ 0.2 vs previous 7 days". `previous` is what previousPeriodRows() returned
// and `valueOf` reads the same figure from a set of rows (null = no answers).
function deltaHtml(rows, previous, valueOf, decimals) {
  if (!previous) return "";
  const now = valueOf(rows);
  const before = previous.rows.length ? valueOf(previous.rows) : null;
  if (before === null) return '<div class="stat-delta">no earlier data</div>';
  if (now === null) return "";
  const diff = Number(now.toFixed(decimals)) - Number(before.toFixed(decimals));
  const text = Math.abs(diff).toFixed(decimals);
  const same = Number(text) === 0;
  const cls = same ? "" : diff > 0 ? " up" : " down";
  return `<div class="stat-delta${cls}">${same ? "no change" : (diff > 0 ? "▲ " : "▼ ") + text} ${previous.label}</div>`;
}

// ---------- Stats ----------

function average(rows, key) {
  const vals = rows.map((r) => r[key]).filter((v) => v !== null && v !== undefined);
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function formatAvg(val) {
  return val === null ? "–" : val.toFixed(1);
}

function pooledRatingValues(rows) {
  const vals = [];
  rows.forEach((r) => RATING_FIELDS.forEach((f) => {
    const v = r[f.key];
    if (v !== null && v !== undefined) vals.push(v);
  }));
  return vals;
}

function pooledAverage(rows) {
  const vals = pooledRatingValues(rows);
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function computeCsat(rows) {
  const vals = pooledRatingValues(rows);
  if (vals.length === 0) return null;
  const satisfied = vals.filter((v) => v >= 4).length;
  return { pct: Math.round((satisfied / vals.length) * 1000) / 10, count: vals.length };
}

function computeNps(rows) {
  const answered = rows.filter((r) => r.nps !== null && r.nps !== undefined);
  if (answered.length === 0) return null;
  const promoters = answered.filter((r) => r.nps >= 9).length;
  const detractors = answered.filter((r) => r.nps <= 6).length;
  return { score: Math.round(((promoters - detractors) / answered.length) * 100), count: answered.length };
}

function computeReferralBreakdown(rows) {
  const counts = { online: 0, referral: 0, repeat_guest: 0, other: 0 };
  rows.forEach((r) => {
    if (r.referral_source in counts) counts[r.referral_source]++;
  });
  const total = rows.length || 1;
  return Object.entries(counts).map(([key, count]) => ({
    key: key.replace("_", " "),
    count,
    pct: Math.round((count / total) * 100),
  }));
}

// ---------- Render: main flow ----------

function renderDashboard() {
  const allTime = branchFilteredRows();
  const period = periodFilteredRows();

  renderIconStatRow(period);
  renderStatGrid(period);
  renderAllTimeOverview(allTime);
  renderTrendChart(period);
  renderNpsBreakdownChart(period);
  renderNpsTrendChart(period);
  renderDetractorList(period);
  renderReferralBreakdown(period);
  renderSourceBreakdown(period);
  renderBranchComparisonChart();
  renderCategoryChart(period);
  renderLeaderboard(period);
  renderCommentGroups(period);
  renderCompareSummaries(period); // dashboard-compare.js
  renderCompare();
}

function renderIconStatRow(rows) {
  const container = document.getElementById("icon-stat-row");
  const previous = previousPeriodRows();
  const nps = computeNps(rows);
  const csat = computeCsat(rows);
  const repeatCount = rows.filter((r) => r.referral_source === "repeat_guest").length;
  const overallAvg = pooledAverage(rows);

  const cards = [
    { icon: ICONS.chat, value: rows.length, label: "Total Feedback", go: "period", of: (r) => r.length, dp: 0 },
    { icon: ICONS.star, value: formatAvg(overallAvg), label: "Overall Avg", go: "period", of: pooledAverage, dp: 1 },
    { icon: ICONS.thumbsUp, value: nps ? nps.score : "–", label: `NPS (${nps ? nps.count : 0} resp.)`, go: "lowest", of: (r) => computeNps(r)?.score ?? null, dp: 0 },
    { icon: ICONS.smiley, value: csat ? csat.pct + "%" : "–", label: `CSAT (${csat ? csat.count : 0} ratings)`, go: "lowest", of: (r) => computeCsat(r)?.pct ?? null, dp: 1 },
    { icon: ICONS.users, value: repeatCount, label: "Repeat Guests", of: (r) => r.filter((x) => x.referral_source === "repeat_guest").length, dp: 0 },
  ];

  container.innerHTML = cards
    .map(
      (c) => `
      <div class="icon-stat-card"${c.go ? ` data-go="${c.go}" role="button" tabindex="0"` : ""}>
        ${c.icon}
        <div class="icon-stat-value">${c.value}</div>
        <div class="icon-stat-label">${c.label}</div>
        ${deltaHtml(rows, previous, c.of, c.dp)}
      </div>
    `
    )
    .join("");
}

function renderStatGrid(rows) {
  const grid = document.getElementById("stat-grid");
  grid.innerHTML = "";
  const previous = previousPeriodRows();

  RATING_FIELDS.forEach((f) => {
    const card = document.createElement("div");
    card.className = "stat-card";
    card.innerHTML = `<div class="stat-value">${formatAvg(average(rows, f.key))}</div><div class="stat-label">${f.label}</div>${deltaHtml(rows, previous, (r) => average(r, f.key), 1)}`;
    card.dataset.go = "field";
    card.dataset.value = f.key;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    grid.appendChild(card);
  });
}

function roomCategoryMaps() {
  const roomCatMap = {};
  mgmtState.rooms.forEach((r) => (roomCatMap[r.id] = r.category_id));
  const catNameMap = {};
  mgmtState.roomCategories.forEach((c) => (catNameMap[c.id] = c.name));
  return { roomCatMap, catNameMap };
}

function renderAllTimeOverview(rows) {
  const panel = document.getElementById("alltime-panel");
  const overallAvg = pooledAverage(rows);

  const byBranch = {};
  rows.forEach((r) => {
    if (!byBranch[r.branch_id]) byBranch[r.branch_id] = [];
    byBranch[r.branch_id].push(r);
  });

  const branchRowsHtml = mgmtState.branches
    .map((b) => {
      const branchRows = byBranch[b.id] || [];
      if (branchRows.length === 0) return "";
      const avg = pooledAverage(branchRows);
      return `<div class="overview-row"><span>${escHtml(BRANCH_NAMES[b.code] || b.name)}</span><span>${formatAvg(avg)} <span class="count">(${branchRows.length})</span></span></div>`;
    })
    .join("");

  const { roomCatMap, catNameMap } = roomCategoryMaps();
  const byCat = {};
  rows.forEach((r) => {
    const catId = roomCatMap[r.room_id];
    const catName = catNameMap[catId] || "Unknown";
    if (!byCat[catName]) byCat[catName] = [];
    byCat[catName].push(r);
  });

  const catRowsHtml = Object.keys(byCat)
    .map((name) => {
      const catRows = byCat[name];
      const avg = pooledAverage(catRows);
      return `<div class="overview-row"><span>${escHtml(name)}</span><span>${formatAvg(avg)} <span class="count">(${catRows.length})</span></span></div>`;
    })
    .join("");

  panel.innerHTML = `
    <h3>All-Time Overall Experience</h3>
    <p class="overview-desc">Combines all ${RATING_FIELDS.length} rating categories, across every submission ever received. Not affected by the filters above.</p>
    <div>
      <span class="overview-big">${formatAvg(overallAvg)}</span>
      <span class="overview-big-sub">/ 5 — ${rows.length} review${rows.length === 1 ? "" : "s"}</span>
    </div>
    <div class="overview-columns">
      <div>
        <div class="overview-col-title">By Branch</div>
        ${branchRowsHtml || '<p class="overview-desc">No data yet.</p>'}
      </div>
      <div>
        <div class="overview-col-title">By Room Category</div>
        ${catRowsHtml || '<p class="overview-desc">No data yet.</p>'}
      </div>
    </div>
  `;
}

function renderReferralBreakdown(rows) {
  const container = document.getElementById("referral-breakdown");
  container.innerHTML = "";

  if (rows.length === 0) {
    container.innerHTML = '<p class="empty-note">No responses in this period.</p>';
    return;
  }

  computeReferralBreakdown(rows).forEach((item) => {
    const row = document.createElement("div");
    row.className = "referral-bar-row";
    row.innerHTML = `
      <div class="referral-bar-name">${item.key}</div>
      <div class="referral-bar-track"><div class="referral-bar-fill" style="width:${item.pct}%"></div></div>
      <div class="referral-bar-pct">${item.count}</div>
    `;
    container.appendChild(row);
  });
}

// ---------- Charts ----------

function renderBranchComparisonChart() {
  const rows = dateOnlyFilteredRows();
  const hpc = mgmtState.branches.find((b) => b.code === "HPC");
  const hpt = mgmtState.branches.find((b) => b.code === "HPT");
  const hpcRows = hpc ? rows.filter((r) => r.branch_id === hpc.id) : [];
  const hptRows = hpt ? rows.filter((r) => r.branch_id === hpt.id) : [];

  const labels = RATING_FIELDS.map((f) => f.label);
  const hpcData = RATING_FIELDS.map((f) => average(hpcRows, f.key) || 0);
  const hptData = RATING_FIELDS.map((f) => average(hptRows, f.key) || 0);

  if (branchChartInstance) branchChartInstance.destroy();

  const ctx = document.getElementById("branch-comparison-chart").getContext("2d");
  branchChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: `HPC (${hpcRows.length})`, data: hpcData, backgroundColor: BRAND_COLORS.hpc, borderRadius: 4 },
        { label: `HPT (${hptRows.length})`, data: hptData, backgroundColor: BRAND_COLORS.hpt, borderRadius: 4 },
      ],
    },
    options: {
      responsive: true,
      scales: { y: { beginAtZero: true, max: 5 } },
      plugins: { legend: { position: "bottom" } },
    },
  });
}

function compositeScore(row) {
  const vals = RATING_FIELDS.map((f) => row[f.key]).filter((v) => v !== null && v !== undefined);
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function renderCategoryChart(rows) {
  const { roomCatMap, catNameMap } = roomCategoryMaps();

  const byCategory = {};
  rows.forEach((r) => {
    const catId = roomCatMap[r.room_id];
    const catName = catNameMap[catId] || "Unknown";
    if (!byCategory[catName]) byCategory[catName] = [];
    byCategory[catName].push(r);
  });

  const names = Object.keys(byCategory);
  const labels = names.map((n) => `${n} (${byCategory[n].length})`);
  const data = names.map((n) => {
    const scores = byCategory[n].map(compositeScore).filter((v) => v !== null);
    return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  });

  if (categoryChartInstance) categoryChartInstance.destroy();

  const ctx = document.getElementById("category-chart").getContext("2d");
  categoryChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Avg Score", data, backgroundColor: BRAND_COLORS.hpc, borderRadius: 4 }],
    },
    options: {
      responsive: true,
      scales: { y: { beginAtZero: true, max: 5 } },
      plugins: { legend: { display: false } },
    },
  });
}

function renderTrendChart(rows) {
  const byDay = {};
  rows.forEach((r) => {
    const day = localDayKey(r.created_at);
    if (!byDay[day]) byDay[day] = [];
    byDay[day].push(r);
  });

  const days = Object.keys(byDay).sort();
  const titleHtml = `${ICONS.trend} Rating Trend`;
  document.getElementById("trend-title").innerHTML = titleHtml;

  if (trendChartInstance) trendChartInstance.destroy();

  if (days.length === 0) {
    document.getElementById("trend-chart-canvas-wrap").style.display = "none";
    document.getElementById("trend-chart-empty").style.display = "block";
    return;
  }
  document.getElementById("trend-chart-canvas-wrap").style.display = "block";
  document.getElementById("trend-chart-empty").style.display = "none";

  const labels = days.map((d) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }));
  const data = days.map((d) => pooledAverage(byDay[d]) || 0);

  const ctx = document.getElementById("trend-chart").getContext("2d");
  trendChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Avg Rating",
          data,
          borderColor: BRAND_COLORS.hpc,
          backgroundColor: BRAND_COLORS.hpc,
          tension: 0.35,
          pointRadius: 4,
          pointBackgroundColor: BRAND_COLORS.hpc,
        },
      ],
    },
    options: {
      responsive: true,
      scales: { y: { min: 0, max: 5 } },
      plugins: { legend: { display: false } },
    },
  });
}

// ---------- NPS deep-dive ----------

function classifyNps(rows) {
  const answered = rows.filter((r) => r.nps !== null && r.nps !== undefined);
  const promoters = answered.filter((r) => r.nps >= 9);
  const passives = answered.filter((r) => r.nps >= 7 && r.nps <= 8);
  const detractors = answered.filter((r) => r.nps <= 6);
  return { answered, promoters, passives, detractors };
}

function renderNpsBreakdownChart(rows) {
  document.getElementById("nps-breakdown-title").innerHTML = `${ICONS.thumbsUp} NPS Breakdown`;

  const { answered, promoters, passives, detractors } = classifyNps(rows);

  if (npsBreakdownChartInstance) npsBreakdownChartInstance.destroy();

  const wrap = document.getElementById("nps-breakdown-wrap");
  const emptyEl = document.getElementById("nps-breakdown-empty");

  if (answered.length === 0) {
    wrap.style.display = "none";
    emptyEl.style.display = "block";
    return;
  }
  wrap.style.display = "block";
  emptyEl.style.display = "none";

  const ctx = document.getElementById("nps-breakdown-chart").getContext("2d");
  npsBreakdownChartInstance = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: [`Promoters (${promoters.length})`, `Passives (${passives.length})`, `Detractors (${detractors.length})`],
      datasets: [
        {
          data: [promoters.length, passives.length, detractors.length],
          backgroundColor: ["#4F7A5B", "#D9A44E", "#B3423A"],
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "right" } },
    },
  });
}

function renderNpsTrendChart(rows) {
  document.getElementById("nps-trend-title").innerHTML = `${ICONS.trend} NPS Trend`;

  const answered = rows.filter((r) => r.nps !== null && r.nps !== undefined);
  const byDay = {};
  answered.forEach((r) => {
    const day = localDayKey(r.created_at);
    if (!byDay[day]) byDay[day] = [];
    byDay[day].push(r.nps);
  });

  const days = Object.keys(byDay).sort();

  if (npsTrendChartInstance) npsTrendChartInstance.destroy();

  const wrap = document.getElementById("nps-trend-canvas-wrap");
  const emptyEl = document.getElementById("nps-trend-empty");

  if (days.length === 0) {
    wrap.style.display = "none";
    emptyEl.style.display = "block";
    return;
  }
  wrap.style.display = "block";
  emptyEl.style.display = "none";

  const labels = days.map((d) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }));
  const data = days.map((d) => {
    const vals = byDay[d];
    const promoters = vals.filter((v) => v >= 9).length;
    const detractors = vals.filter((v) => v <= 6).length;
    return Math.round(((promoters - detractors) / vals.length) * 100);
  });

  const ctx = document.getElementById("nps-trend-chart").getContext("2d");
  npsTrendChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "NPS",
          data,
          borderColor: BRAND_COLORS.hpt,
          backgroundColor: BRAND_COLORS.hpt,
          tension: 0.35,
          pointRadius: 4,
          pointBackgroundColor: BRAND_COLORS.hpt,
        },
      ],
    },
    options: {
      responsive: true,
      scales: { y: { min: -100, max: 100 } },
      plugins: { legend: { display: false } },
    },
  });
}

function renderDetractorList(rows) {
  const { detractors } = classifyNps(rows);

  document.getElementById("detractor-title").innerHTML = `⚠ Detractors — Needs Follow-up (${detractors.length})`;

  const container = document.getElementById("detractor-list");

  if (detractors.length === 0) {
    container.innerHTML = '<p class="empty-note">No detractors in this period.</p>';
    return;
  }

  const roomMap = {};
  mgmtState.rooms.forEach((r) => (roomMap[r.id] = r.room_number));
  const branchMap = {};
  mgmtState.branches.forEach((b) => (branchMap[b.id] = BRANCH_NAMES[b.code] || b.name));

  const sorted = [...detractors].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  container.innerHTML = sorted
    .map((r) => {
      const date = new Date(r.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const room = roomMap[r.room_id] || "Unknown room";
      const branch = branchMap[r.branch_id] || "";
      const guest = r.guest_name || "Anonymous";
      const contactLine = r.guest_contact
        ? `<div class="feedback-meta">📞 ${escHtml(r.guest_contact)}</div>`
        : `<div class="feedback-meta">No contact info provided</div>`;
      const commentLine = r.comment ? `<div class="feedback-comment-text">${escHtml(r.comment)}</div>` : "";

      return `
        <div class="feedback-card bad">
          <div class="feedback-card-header">
            <span>${escHtml(guest)} — ${escHtml(branch)}, Room ${escHtml(room)}</span>
            <span class="feedback-card-date">${date}</span>
          </div>
          <div class="feedback-ratings"><span class="low">NPS ${r.nps}</span></div>
          ${commentLine}
          ${contactLine}
        </div>
      `;
    })
    .join("");
}

// ---------- Staff Leaderboard ----------

function computeLeaderboard(rows) {
  const feedbackIds = new Set(rows.map((r) => r.id));
  const mentionsInPeriod = mgmtState.mentions.filter((m) => feedbackIds.has(m.feedback_id));

  const rowById = {};
  rows.forEach((r) => (rowById[r.id] = r));

  const byMember = {};
  mentionsInPeriod.forEach((m) => {
    if (!byMember[m.team_member_id]) byMember[m.team_member_id] = [];
    byMember[m.team_member_id].push(m.feedback_id);
  });

  const list = Object.keys(byMember).map((memberId) => {
    const member = mgmtState.teamMembers.find((t) => t.id === memberId);
    const fids = byMember[memberId];
    const scores = fids.map((fid) => compositeScore(rowById[fid])).filter((v) => v !== null);
    const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    return {
      known: !!member,
      name: member ? member.name : "Unknown",
      department: member ? member.department : "",
      mentions: fids.length,
      avgScore: avg,
    };
  });

  list.sort((a, b) => b.mentions - a.mentions);
  return list;
}

function renderLeaderboard(rows) {
  document.getElementById("leaderboard-title").innerHTML = `${ICONS.users} Staff Leaderboard`;

  const container = document.getElementById("leaderboard-list");
  const list = computeLeaderboard(rows);

  if (list.length === 0) {
    container.innerHTML = '<p class="empty-note">No staff mentions in this period.</p>';
    return;
  }

  const medals = ["🥇", "🥈", "🥉"];
  container.innerHTML = list
    .slice(0, 10)
    .map(
      (entry, idx) => `
      <div class="leaderboard-row"${entry.known ? ` data-go="staff" data-value="${escHtml(entry.name)}" role="button" tabindex="0"` : ""}>
        <span class="leaderboard-rank">${medals[idx] || idx + 1}</span>
        <span class="leaderboard-name">${escHtml(entry.name)} <span class="leaderboard-dept">(${escHtml(entry.department)})</span></span>
        <span class="leaderboard-mentions">${entry.mentions} mention${entry.mentions === 1 ? "" : "s"}</span>
        <span class="leaderboard-score">${entry.avgScore !== null ? entry.avgScore.toFixed(1) + "★ avg" : ""}</span>
      </div>
    `
    )
    .join("");
}

// ---------- Good / Bad comment grouping ----------

function getBadTriggers(row) {
  const triggers = [];
  RATING_FIELDS.forEach((f) => {
    const val = row[f.key];
    if (val !== null && val !== undefined && val <= 3) {
      triggers.push({ key: f.key, label: f.label, value: val });
    }
  });
  if (row.nps !== null && row.nps !== undefined && row.nps <= 6) {
    triggers.push({ key: "nps", label: "NPS", value: row.nps });
  }
  return triggers;
}

function getMentionNames(feedbackId) {
  const ids = mgmtState.mentions.filter((m) => m.feedback_id === feedbackId).map((m) => m.team_member_id);
  return ids.map((id) => {
    const t = mgmtState.teamMembers.find((tm) => tm.id === id);
    return t ? t.name : null;
  }).filter(Boolean);
}

function buildRatingsRowHtml(row, badKeys) {
  const parts = [];
  RATING_FIELDS.forEach((f) => {
    const val = row[f.key];
    if (val === null || val === undefined) return;
    const cls = badKeys.has(f.key) ? "low" : "";
    parts.push(`<span class="${cls}">${f.label} ${val}★</span>`);
  });
  if (row.nps !== null && row.nps !== undefined) {
    const cls = badKeys.has("nps") ? "low" : "";
    parts.push(`<span class="${cls}">NPS ${row.nps}</span>`);
  }
  return parts.join("");
}

function escHtml(text) {
  return String(text === null || text === undefined ? "" : text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// A row that needed attention and was marked resolved by management.
function isResolved(row) {
  return !!row.resolved_at;
}

// The "Resolve" button on open items, or the status, note + "Reopen" on resolved ones.
// Both are handled by the click handler in dashboard-feedback.js.
function resolveControlsHtml(row) {
  if (isResolved(row)) {
    const when = new Date(row.resolved_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    return `
      <div class="resolve-row">
        <div class="resolved-note"><span class="resolved-pill">✓ Resolved</span> <strong>${escHtml(when)}:</strong> ${escHtml(row.resolved_note || "")}</div>
        <button type="button" class="btn-resolve btn-reopen" data-reopen-id="${escHtml(row.id)}">Reopen</button>
      </div>`;
  }
  if (getBadTriggers(row).length > 0) {
    return `
      <div class="resolve-row">
        <button type="button" class="btn-resolve" data-resolve-id="${escHtml(row.id)}">Resolve</button>
      </div>`;
  }
  return "";
}

function renderCommentCard(row, badKeys, type, roomMap, branchMap) {
  const date = new Date(row.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const room = roomMap[row.room_id] || "Unknown room";
  const branch = branchMap[row.branch_id] || "";
  const servedBy = getMentionNames(row.id);

  let metaLine = "";
  if (servedBy.length > 0 && row.guest_name) {
    metaLine = `Served by ${servedBy.join(", ")} — ${row.guest_name}`;
  } else if (servedBy.length > 0) {
    metaLine = `Served by ${servedBy.join(", ")}`;
  } else if (row.guest_name) {
    metaLine = row.guest_name;
  }

  return `
    <div class="feedback-card ${type}">
      <div class="feedback-card-header">
        <span>${escHtml(branch)} · Room ${escHtml(room)}</span>
        <span class="feedback-card-date">${date}</span>
      </div>
      <div class="feedback-ratings">${buildRatingsRowHtml(row, badKeys)}</div>
      <div class="feedback-comment-text">${escHtml(row.comment)}</div>
      ${metaLine ? `<div class="feedback-meta">${escHtml(metaLine)}</div>` : ""}
      ${type === "good" ? "" : resolveControlsHtml(row)}
    </div>
  `;
}

function renderCommentGroups(rows) {
  const roomMap = {};
  mgmtState.rooms.forEach((r) => (roomMap[r.id] = r.room_number));
  const branchMap = {};
  mgmtState.branches.forEach((b) => (branchMap[b.id] = BRANCH_NAMES[b.code] || b.name));

  const withComments = rows.filter((r) => r.comment).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const good = [];
  const bad = [];
  const resolved = [];
  withComments.forEach((r) => {
    const triggers = getBadTriggers(r);
    if (isResolved(r)) resolved.push({ row: r, triggers });
    else if (triggers.length === 0) good.push(r);
    else bad.push({ row: r, triggers });
  });
  resolved.sort((a, b) => new Date(b.row.resolved_at) - new Date(a.row.resolved_at));

  document.getElementById("good-comments-title").innerHTML = `✓ Best Feedback (${good.length})`;
  document.getElementById("bad-comments-title").innerHTML = `⚠ Needs Attention (${bad.length})`;
  document.getElementById("resolved-comments-title").innerHTML = `✔ Resolved (${resolved.length})`;

  const goodContainer = document.getElementById("good-comments-list");
  goodContainer.innerHTML =
    good.length === 0
      ? '<p class="empty-note">No standout comments in this period.</p>'
      : good.slice(0, 20).map((r) => renderCommentCard(r, new Set(), "good", roomMap, branchMap)).join("");

  const badContainer = document.getElementById("bad-comments-list");
  badContainer.innerHTML =
    bad.length === 0
      ? '<p class="empty-note">Nothing flagged in this period.</p>'
      : bad
          .slice(0, 20)
          .map(({ row, triggers }) => renderCommentCard(row, new Set(triggers.map((t) => t.key)), "bad", roomMap, branchMap))
          .join("");

  const resolvedContainer = document.getElementById("resolved-comments-list");
  resolvedContainer.innerHTML =
    resolved.length === 0
      ? '<p class="empty-note">Nothing resolved in this period yet.</p>'
      : resolved
          .slice(0, 20)
          .map(({ row, triggers }) => renderCommentCard(row, new Set(triggers.map((t) => t.key)), "resolved", roomMap, branchMap))
          .join("");
}

// ---------- Staff Settings ----------

const STAFF_ROLES_CONFIG = [
  { role_key: "hpc_reception", label: "HPC Reception" },
  { role_key: "hpt_reception", label: "HPT Reception" },
  { role_key: "management", label: "Management" },
];

async function loadStaffRoles() {
  const { data, error } = await db.rpc("get_staff_roles", { input_pin: mgmtState.pin });
  return error ? [] : data;
}

function renderStaffList(staffRows) {
  const container = document.getElementById("staff-list");
  container.innerHTML = "";

  STAFF_ROLES_CONFIG.forEach((cfg) => {
    const row = staffRows.find((s) => s.role_key === cfg.role_key);
    const displayName = row ? row.display_name : cfg.label;

    const card = document.createElement("div");
    card.className = "card";
    card.style.marginBottom = "16px";
    card.style.maxWidth = "100%";
    card.innerHTML = `
      <h3>${cfg.label}</h3>
      <p class="subtitle">Current name: <strong>${escHtml(displayName)}</strong></p>
      <label>New display name <span style="font-weight:400;color:var(--text-muted);">(optional)</span></label>
      <input type="text" class="staff-name-input" placeholder="${escHtml(displayName)}" />
      <label>New PIN <span style="font-weight:400;color:var(--text-muted);">(optional, 4 digits)</span></label>
      <input type="text" inputmode="numeric" maxlength="4" class="staff-pin-input" placeholder="••••" />
      <div class="status-line save-status" style="display:none;"></div>
      <button class="btn btn-primary staff-save-btn">Save</button>
    `;

    const nameInput = card.querySelector(".staff-name-input");
    const pinInput = card.querySelector(".staff-pin-input");
    const statusEl = card.querySelector(".save-status");
    const saveBtn = card.querySelector(".staff-save-btn");

    pinInput.addEventListener("input", () => {
      pinInput.value = pinInput.value.replace(/\D/g, "").slice(0, 4);
    });

    saveBtn.addEventListener("click", async () => {
      const newName = nameInput.value.trim();
      const newPin = pinInput.value.trim();

      if (newPin && newPin.length !== 4) {
        statusEl.textContent = "PIN must be exactly 4 digits.";
        statusEl.className = "status-line save-status error";
        statusEl.style.display = "block";
        return;
      }
      if (!newName && !newPin) {
        statusEl.textContent = "Enter a new name or PIN to save.";
        statusEl.className = "status-line save-status error";
        statusEl.style.display = "block";
        return;
      }

      saveBtn.disabled = true;
      saveBtn.textContent = "Saving…";

      const { error } = await db.rpc("update_staff_credentials", {
        input_mgmt_pin: mgmtState.pin,
        target_role_key: cfg.role_key,
        new_pin: newPin || null,
        new_display_name: newName || null,
      });

      saveBtn.disabled = false;
      saveBtn.textContent = "Save";

      if (error) {
        statusEl.textContent = error.message ? "Couldn't save: " + error.message : "Save failed — try again.";
        statusEl.className = "status-line save-status error";
        statusEl.style.display = "block";
        return;
      }

      statusEl.textContent = "Saved ✓";
      statusEl.className = "status-line save-status ok";
      statusEl.style.display = "block";

      if (cfg.role_key === "management" && newPin) {
        mgmtState.pin = newPin;
      }

      nameInput.value = "";
      pinInput.value = "";

      const rows = await loadStaffRoles();
      renderStaffList(rows);
    });

    container.appendChild(card);
  });
}

// ---------- Paper feedback entry switch (temporary) ----------

function paperToggleMsg(text, kind) {
  const el = document.getElementById("paper-toggle-msg");
  el.textContent = text;
  el.className = "status-line " + kind;
  el.style.display = text ? "block" : "none";
}

// `enabled` is true, false, or null when it isn't known.
function renderPaperToggle(enabled) {
  const btn = document.getElementById("paper-toggle-btn");
  document.getElementById("paper-toggle-state").textContent = enabled === null ? "Unknown" : enabled ? "On" : "Off";
  btn.textContent = enabled ? "Switch off" : "Switch on";
  btn.className = "btn " + (enabled ? "btn-secondary" : "btn-primary");
  btn.dataset.enabled = enabled ? "1" : "";
  btn.disabled = enabled === null;
}

function paperToggleError(error) {
  return /could not find the function/i.test(error.message || "")
    ? "The paper entry database setup hasn't been run in Supabase yet."
    : "Couldn't reach the paper entry setting: " + (error.message || "try again.");
}

async function loadPaperToggle() {
  paperToggleMsg("", "");
  renderPaperToggle(null);
  const { data, error } = await db.rpc("paper_entry_status", { input_pin: mgmtState.pin });
  if (error) return paperToggleMsg(paperToggleError(error), "error");
  renderPaperToggle(data === true);
}

async function togglePaperEntry() {
  const btn = document.getElementById("paper-toggle-btn");
  const wanted = btn.dataset.enabled !== "1";
  btn.disabled = true;
  btn.textContent = "Saving…";
  const { data, error } = await db.rpc("set_paper_entry_enabled", {
    input_mgmt_pin: mgmtState.pin,
    input_enabled: wanted,
  });
  if (error) {
    renderPaperToggle(!wanted);
    paperToggleMsg(paperToggleError(error), "error");
    return;
  }
  renderPaperToggle(data === true);
  paperToggleMsg(data === true ? "Switched on ✓ Reception sees it the next time they enter their PIN." : "Switched off ✓", "ok");
}

async function openStaffView() {
  showView("view-staff"); // first, so a slow load can't pull you back from another page
  loadPaperToggle();
  const rows = await loadStaffRoles();
  renderStaffList(rows);
  await refreshTeamMembersUI();
}

// ---------- Team Members (Front Office / Housekeeping / etc) ----------

async function fetchTeamMembers() {
  const { data, error } = await db
    .from("team_members")
    .select("department, name")
    .order("department")
    .order("name");
  return error ? [] : data || [];
}

function dedupeByDeptName(rows) {
  const seen = new Set();
  const result = [];
  rows.forEach((r) => {
    const key = r.department + "|" + r.name;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ department: r.department, name: r.name });
    }
  });
  return result;
}

async function refreshTeamMembersUI() {
  const rows = dedupeByDeptName(await fetchTeamMembers());
  renderTeamMembersList(rows);
  populateDeptDropdown(rows);
}

function renderTeamMembersList(members) {
  const container = document.getElementById("team-members-list");

  const byDept = {};
  members.forEach((m) => {
    if (!byDept[m.department]) byDept[m.department] = [];
    byDept[m.department].push(m.name);
  });

  const deptNames = Object.keys(byDept);
  container.innerHTML =
    deptNames.length === 0
      ? '<p class="empty-note">No team members yet.</p>'
      : deptNames
          .map(
            (dept) => `
        <div class="card" style="margin-bottom:16px; max-width:100%;">
          <h3>${escHtml(dept)}</h3>
          ${byDept[dept]
            .map(
              (name) => `
            <div class="team-member-row">
              <div class="team-member-display">
                <span>${escHtml(name)}</span>
                <div class="team-member-actions">
                  <button class="btn-edit-member" data-dept="${escHtml(dept)}" data-name="${escHtml(name)}">Edit</button>
                  <button class="btn-remove-member" data-dept="${escHtml(dept)}" data-name="${escHtml(name)}">Remove</button>
                </div>
              </div>
              <div class="team-member-edit-form" style="display:none;">
                <label>Name</label>
                <input type="text" class="edit-name-input" value="${escHtml(name)}" />
                <label>Department</label>
                <select class="edit-dept-select"></select>
                <input type="text" class="edit-dept-new-input" placeholder="New department name" style="display:none;" />
                <div class="team-member-edit-actions">
                  <button class="btn btn-primary btn-save-member" style="width:auto;">Save</button>
                  <button class="btn-link btn-cancel-member" style="width:auto;">Cancel</button>
                </div>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `
          )
          .join("");

  container.querySelectorAll(".btn-edit-member").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = btn.closest(".team-member-row");
      row.querySelector(".team-member-display").style.display = "none";
      const form = row.querySelector(".team-member-edit-form");
      form.style.display = "block";

      const deptSelect = form.querySelector(".edit-dept-select");
      deptSelect.innerHTML =
        deptNames.map((d) => `<option value="${escHtml(d)}" ${d === btn.dataset.dept ? "selected" : ""}>${escHtml(d)}</option>`).join("") +
        '<option value="__new__">+ New Department</option>';

      const newDeptInput = form.querySelector(".edit-dept-new-input");
      deptSelect.addEventListener("change", () => {
        newDeptInput.style.display = deptSelect.value === "__new__" ? "block" : "none";
      });
    });
  });

  container.querySelectorAll(".btn-cancel-member").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = btn.closest(".team-member-row");
      row.querySelector(".team-member-edit-form").style.display = "none";
      row.querySelector(".team-member-display").style.display = "flex";
    });
  });

  container.querySelectorAll(".btn-save-member").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const row = btn.closest(".team-member-row");
      const editBtn = row.querySelector(".btn-edit-member");
      const oldDept = editBtn.dataset.dept;
      const oldName = editBtn.dataset.name;
      const form = row.querySelector(".team-member-edit-form");
      const newName = form.querySelector(".edit-name-input").value.trim();
      const deptSelect = form.querySelector(".edit-dept-select");
      const newDept = deptSelect.value === "__new__" ? form.querySelector(".edit-dept-new-input").value.trim() : deptSelect.value;

      if (!newName || !newDept) {
        alert("Name and department cannot be empty.");
        return;
      }

      btn.disabled = true;
      btn.textContent = "Saving…";

      const { error } = await db.rpc("update_team_member", {
        input_mgmt_pin: mgmtState.pin,
        input_department: oldDept,
        input_name: oldName,
        new_department: newDept,
        new_name: newName,
      });

      btn.disabled = false;
      btn.textContent = "Save";

      if (error) {
        alert("Couldn't save changes: " + error.message);
        return;
      }

      await refreshTeamMembersUI();
    });
  });

  container.querySelectorAll(".btn-remove-member").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const dept = btn.dataset.dept;
      const name = btn.dataset.name;
      if (!confirm(`Remove ${name} from ${dept}? This applies to both branches.`)) return;

      btn.disabled = true;
      btn.textContent = "Removing…";

      const { error } = await db.rpc("remove_team_member", {
        input_mgmt_pin: mgmtState.pin,
        input_department: dept,
        input_name: name,
      });

      if (error) {
        btn.disabled = false;
        btn.textContent = "Remove";
        alert("Couldn't remove: " + error.message);
        return;
      }

      await refreshTeamMembersUI();
    });
  });
}

function populateDeptDropdown(members) {
  const select = document.getElementById("new-member-dept-select");
  const depts = [...new Set(members.map((m) => m.department))];

  select.innerHTML =
    depts.map((d) => `<option value="${escHtml(d)}">${escHtml(d)}</option>`).join("") +
    '<option value="__new__">+ New Department</option>';

  syncNewDeptInputVisibility();
}

function syncNewDeptInputVisibility() {
  const deptSelect = document.getElementById("new-member-dept-select");
  const newDeptInput = document.getElementById("new-member-dept-new");
  const isNew = deptSelect.value === "__new__";
  newDeptInput.style.display = isNew ? "block" : "none";
  if (!isNew) newDeptInput.value = "";
}

function setupAddTeamMember() {
  const deptSelect = document.getElementById("new-member-dept-select");
  const newDeptInput = document.getElementById("new-member-dept-new");
  const nameInput = document.getElementById("new-member-name-input");
  const statusEl = document.getElementById("add-member-status");
  const addBtn = document.getElementById("add-member-btn");

  deptSelect.addEventListener("change", () => {
    syncNewDeptInputVisibility();
  });

  addBtn.addEventListener("click", async () => {
    const dept = deptSelect.value === "__new__" ? newDeptInput.value.trim() : deptSelect.value;
    const name = nameInput.value.trim();

    if (!dept || !name) {
      statusEl.textContent = "Enter both a department and a name.";
      statusEl.className = "status-line error";
      statusEl.style.display = "block";
      return;
    }

    addBtn.disabled = true;
    addBtn.textContent = "Adding…";

    const { error } = await db.rpc("add_team_member", {
      input_mgmt_pin: mgmtState.pin,
      input_department: dept,
      input_name: name,
    });

    addBtn.disabled = false;
    addBtn.textContent = "Add";

    if (error) {
      statusEl.textContent = "Couldn't add — try again.";
      statusEl.className = "status-line error";
      statusEl.style.display = "block";
      return;
    }

    statusEl.textContent = "Added ✓";
    statusEl.className = "status-line ok";
    statusEl.style.display = "block";
    nameInput.value = "";
    newDeptInput.value = "";
    newDeptInput.style.display = "none";

    await refreshTeamMembersUI();
  });
}

// ---------- Downloadable report ----------

function currentFilterLabel() {
  const branchSelect = document.getElementById("branch-filter");
  const branchLabel = branchSelect.options[branchSelect.selectedIndex].textContent;
  const dateSelect = document.getElementById("date-filter");
  const dateLabel = dateSelect.options[dateSelect.selectedIndex].textContent;
  return `${branchLabel} • ${dateLabel}`;
}

// Prints with a one-off @page rule (paper size / margin), then removes it so the
// report and the QR sheet can each use their own page setup.
function printWithPageRule(rule) {
  const style = document.createElement("style");
  style.id = "print-page-rule";
  style.textContent = `@page { ${rule} }`;
  document.head.appendChild(style);
  const cleanup = () => {
    style.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

function cloneForReport(id) {
  const src = document.getElementById(id);
  if (!src) return "";
  const copy = src.cloneNode(true);
  copy.removeAttribute("id");
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  return copy.outerHTML;
}

// A chart as a picture, taken from the live dashboard chart. wrapId is the
// element the dashboard hides when the chart has no data.
function reportChartHtml(chart, wrapId, emptyText) {
  const wrap = wrapId ? document.getElementById(wrapId) : null;
  const hidden = wrap && wrap.style.display === "none";
  if (!chart || hidden) return `<p class="empty-note">${emptyText}</p>`;
  try {
    chart.stop();
    chart.update("none"); // finish any entry animation so the picture is the full chart
    return `<img class="report-chart-img" src="${chart.toBase64Image("image/png", 1)}" alt="" />`;
  } catch (e) {
    return `<p class="empty-note">${emptyText}</p>`;
  }
}

const REPORT_STATUS_LABELS = { open: "Open", resolved: "Resolved", good: "Good" };

// One comment as a print-friendly card with a status tag. No buttons.
function reportCommentHtml(row, status, roomMap, branchMap) {
  const badKeys = new Set(getBadTriggers(row).map((t) => t.key));
  const date = new Date(row.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const servedBy = getMentionNames(row.id);

  const metaParts = [];
  if (servedBy.length) metaParts.push(`Served by ${servedBy.join(", ")}`);
  if (row.guest_name) metaParts.push(row.guest_name);
  if (row.guest_contact) metaParts.push(row.guest_contact);

  let resolvedLine = "";
  if (status === "resolved") {
    const when = new Date(row.resolved_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    resolvedLine = `<div class="report-resolved-line"><strong>Resolved ${escHtml(when)}:</strong> ${escHtml(row.resolved_note || "")}</div>`;
  }

  return `
    <div class="feedback-card ${status === "open" ? "bad" : status} report-feedback">
      <div class="feedback-card-header">
        <span><span class="report-tag ${status}">${REPORT_STATUS_LABELS[status]}</span> ${escHtml(branchMap[row.branch_id] || "")} · Room ${escHtml(roomMap[row.room_id] || "?")}</span>
        <span class="feedback-card-date">${escHtml(date)}</span>
      </div>
      <div class="feedback-ratings">${buildRatingsRowHtml(row, badKeys)}</div>
      <div class="feedback-comment-text">${escHtml(row.comment)}</div>
      ${metaParts.length ? `<div class="feedback-meta">${escHtml(metaParts.join(" · "))}</div>` : ""}
      ${resolvedLine}
    </div>
  `;
}

// Every comment in the chosen period, in three groups: needs attention, resolved, good.
function reportCommentsHtml(rows, roomMap, branchMap) {
  const withComments = rows.filter((r) => r.comment).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const groups = { open: [], resolved: [], good: [] };
  withComments.forEach((r) => {
    if (isResolved(r)) groups.resolved.push(r);
    else if (getBadTriggers(r).length > 0) groups.open.push(r);
    else groups.good.push(r);
  });
  groups.resolved.sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at));

  const section = (key, title, emptyText) => `
    <div class="report-comment-group">
      <div class="report-section-title">${title} (${groups[key].length})</div>
      ${groups[key].length ? groups[key].map((r) => reportCommentHtml(r, key, roomMap, branchMap)).join("") : `<p class="empty-note">${emptyText}</p>`}
    </div>`;

  return `
    <div class="report-comments">
      <h2 class="report-comments-title">Guest Comments (${withComments.length})</h2>
      <p class="report-meta">${groups.open.length} needing attention · ${groups.resolved.length} resolved · ${groups.good.length} good. This section includes guest names and contact details.</p>
      ${section("open", "Needs Attention", "Nothing needs attention in this period.")}
      ${section("resolved", "Resolved", "Nothing resolved in this period.")}
      ${section("good", "Good Feedback", "No other comments in this period.")}
    </div>`;
}

function generateAndPrintReport() {
  const rows = periodFilteredRows();
  const label = currentFilterLabel();
  const generatedAt = new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const noData = "No data in this period.";

  const roomMap = {};
  mgmtState.rooms.forEach((r) => (roomMap[r.id] = r.room_number));
  const branchMap = {};
  mgmtState.branches.forEach((b) => (branchMap[b.id] = BRANCH_NAMES[b.code] || b.name));

  const { detractors } = classifyNps(rows);
  const detractorHtml = detractors.length
    ? `<table>
        <tr><th>Date</th><th>Guest</th><th>Branch · Room</th><th>NPS</th><th>Contact</th></tr>
        ${[...detractors]
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map((r) => {
            const date = new Date(r.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
            const esc = escHtml;
            return `<tr><td>${date}</td><td>${esc(r.guest_name || "Anonymous")}</td><td>${esc(branchMap[r.branch_id] || "")} · ${esc(roomMap[r.room_id] || "?")}</td><td>${r.nps}</td><td>${esc(r.guest_contact || "–")}</td></tr>`;
          })
          .join("")}
      </table>`
    : '<p class="empty-note">No detractors in this period.</p>';

  const html = `
    <h1>Paradise Voices — Guest Feedback Report</h1>
    <div class="report-meta">${label} • Generated ${generatedAt} • ${rows.length} response${rows.length === 1 ? "" : "s"}</div>

    <div class="report-block">
      <div class="report-section-title">Key Numbers</div>
      ${cloneForReport("icon-stat-row")}
    </div>

    <div class="report-block">
      <div class="report-section-title">Category Ratings</div>
      ${cloneForReport("stat-grid")}
    </div>

    <div class="report-block">${cloneForReport("alltime-panel")}</div>

    <div class="report-block">
      <div class="report-section-title">Rating Trend</div>
      ${reportChartHtml(trendChartInstance, "trend-chart-canvas-wrap", noData)}
    </div>

    <div class="report-block">
      <div class="report-section-title">NPS Breakdown</div>
      <div class="report-chart-small">${reportChartHtml(npsBreakdownChartInstance, "nps-breakdown-wrap", "No NPS responses in this period.")}</div>
    </div>

    <div class="report-block">
      <div class="report-section-title">NPS Trend</div>
      ${reportChartHtml(npsTrendChartInstance, "nps-trend-canvas-wrap", "No NPS responses in this period.")}
    </div>

    <div class="report-block">
      <div class="report-section-title">Branch Comparison</div>
      ${reportChartHtml(branchChartInstance, null, noData)}
    </div>

    <div class="report-block">
      <div class="report-section-title">Room Category Performance</div>
      ${reportChartHtml(categoryChartInstance, null, noData)}
    </div>

    <div class="report-block">
      <div class="report-section-title">Staff Leaderboard</div>
      ${cloneForReport("leaderboard-list")}
    </div>

    <div class="report-block">
      <div class="report-section-title">How Guests Heard About Us</div>
      ${cloneForReport("referral-breakdown")}
    </div>

    <div class="report-block">
      <div class="report-section-title">How Feedback Was Collected</div>
      ${cloneForReport("source-breakdown")}
    </div>

    <div class="report-block">
      <div class="report-section-title">Detractors — Needs Follow-up (${detractors.length})</div>
      ${detractorHtml}
    </div>

    ${reportCommentsHtml(rows, roomMap, branchMap)}
  `;

  const target = document.getElementById("print-report");
  target.className = "";
  target.innerHTML = html;
  printWithPageRule("size: A4 portrait; margin: 12mm;");
}

// ---------- Wiring ----------

document.addEventListener("DOMContentLoaded", async () => {
  setupMgmtPinPad();
  setupAddTeamMember();

  document.getElementById("branch-filter").addEventListener("change", renderDashboard);

  document.getElementById("date-filter").addEventListener("change", (e) => {
    document.getElementById("custom-date-range").style.display = e.target.value === "custom" ? "flex" : "none";
    renderDashboard();
  });
  document.getElementById("date-from").addEventListener("change", renderDashboard);
  document.getElementById("date-to").addEventListener("change", renderDashboard);

  // Reloading drops every guest name, comment and the PIN from memory and the page.
  document.getElementById("dashboard-logout-btn").addEventListener("click", () => {
    mgmtState.pin = null;
    window.location.reload();
  });
  document.getElementById("staff-settings-btn").addEventListener("click", openStaffView);
  document.getElementById("paper-toggle-btn").addEventListener("click", togglePaperEntry);
  document.getElementById("download-report-btn").addEventListener("click", generateAndPrintReport);

  // Decide the correct view BEFORE showing anything, so there's no
  // flash of the PIN screen when arriving with a valid handed-off PIN.
  let storedPin = null;
  try {
    storedPin = sessionStorage.getItem("pv_mgmt_pin");
    sessionStorage.removeItem("pv_mgmt_pin");
  } catch (e) {
    storedPin = null;
  }

  if (storedPin) {
    const { data, error } = await db.rpc("verify_pin", { input_pin: storedPin });
    if (!error && data && data.length > 0 && data[0].role_key === "management") {
      mgmtState.pin = storedPin;
      await loadDashboard();
      showView("view-dashboard");
      renderDashboard();
      return;
    }
  }

  showView("view-mgmt-pin");
});
