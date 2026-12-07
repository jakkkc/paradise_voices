// ==========================================================
// Paradise Voices - dashboard-compare.js
// The Analytics "Compare" tab (two date ranges, month by month,
// day of week, room, how collected, guest type) and the short
// comparison lines on the Trends and Guests & Staff tabs.
// Loaded last: uses dashboard.js, dashboard-qr.js (SOURCE_LABELS,
// naturalRoomSort), dashboard-loyalty-overview.js (CSV helpers)
// and dashboard-nav.js (openFeedbackWith, selectTab).
// ==========================================================

// Groups with fewer responses than this are greyed and never called best or worst.
const CMP_MIN = 5;

const CMP_VIEWS = {
  ranges: "Two date ranges",
  month: "Month by month",
  weekday: "Day of week",
  room: "Room",
  source: "How collected",
  guest: "Guest type",
};

// The figures compared. `scale` is the chart's y-axis.
const CMP_MEASURES = [
  { key: "n", label: "Responses", dp: 0, count: true },
  { key: "overall", label: "Overall", dp: 1, scale: { min: 0, max: 5 } },
  { key: "nps", label: "NPS", dp: 0, scale: { min: -100, max: 100 } },
  { key: "csat", label: "CSAT", dp: 1, suffix: "%", scale: { min: 0, max: 100 } },
  ...RATING_FIELDS.map((f) => ({ key: f.key, label: f.label, dp: 1, scale: { min: 0, max: 5 } })),
];

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

let cmpChartInstance = null;
const cmpSort = { key: "overall", dir: 1 }; // room view: weakest first

function cmpEl(id) {
  return document.getElementById(id);
}

// ---------- Figures ----------

function cmpStats(rows) {
  const stats = {
    n: rows.length,
    overall: pooledAverage(rows),
    nps: computeNps(rows)?.score ?? null,
    csat: computeCsat(rows)?.pct ?? null,
  };
  RATING_FIELDS.forEach((f) => (stats[f.key] = average(rows, f.key)));
  return stats;
}

function cmpFormat(measure, value) {
  if (value === null || value === undefined) return "–";
  return value.toFixed(measure.dp) + (measure.suffix || "");
}

// ---------- Dates (local, whole days; `to` is exclusive) ----------

function cmpDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function cmpAddDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function cmpInputDate(value) {
  return value ? new Date(value + "T00:00:00") : null;
}

function cmpIso(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function cmpRangeLabel(from, to) {
  const last = cmpAddDays(to, -1);
  const opts = { day: "numeric", month: "short", year: "numeric" };
  if (cmpIso(from) === cmpIso(last)) return from.toLocaleDateString("en-GB", opts);
  return `${from.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${last.toLocaleDateString("en-GB", opts)}`;
}

function cmpInRange(rows, from, to) {
  return rows.filter((r) => {
    const created = new Date(r.created_at);
    return created >= from && created < to;
  });
}

// Day 1 to `day` of a month, never past its last day.
function cmpMonthStart(year, month, day, now) {
  const from = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0).getDate();
  return { from, to: cmpAddDays(new Date(year, month, Math.min(day, lastDay)), 1) };
}

// The two periods of the "Two date ranges" view, or an error message.
function cmpRanges(now = new Date()) {
  const today = cmpDay(now);
  const tomorrow = cmpAddDays(today, 1);
  const preset = cmpEl("cmp-preset").value;
  const day = today.getDate();

  if (preset === "month") {
    return {
      a: { from: new Date(today.getFullYear(), today.getMonth(), 1), to: tomorrow, name: "This month" },
      b: { ...cmpMonthStart(today.getFullYear(), today.getMonth() - 1, day, now), name: "Same days last month" },
    };
  }
  if (preset === "year") {
    return {
      a: { from: new Date(today.getFullYear(), today.getMonth(), 1), to: tomorrow, name: "This month" },
      b: { ...cmpMonthStart(today.getFullYear() - 1, today.getMonth(), day, now), name: "Same days last year" },
    };
  }
  if (preset === "30") {
    return {
      a: { from: cmpAddDays(today, -29), to: tomorrow, name: "Last 30 days" },
      b: { from: cmpAddDays(today, -59), to: cmpAddDays(today, -29), name: "The 30 days before" },
    };
  }

  const read = (fromId, toId, name) => {
    const from = cmpInputDate(cmpEl(fromId).value);
    const last = cmpInputDate(cmpEl(toId).value);
    if (!from || !last) return { error: `Choose both dates for ${name}.` };
    if (last < from) return { error: `${name} ends before it starts.` };
    return { from, to: cmpAddDays(last, 1), name };
  };
  const a = read("cmp-a-from", "cmp-a-to", "Period A");
  const b = read("cmp-b-from", "cmp-b-to", "Period B");
  return a.error || b.error ? { error: a.error || b.error } : { a, b };
}

// The last 12 months, newest first, each with its rows.
function cmpMonths(rows, now = new Date()) {
  return Array.from({ length: 12 }, (_, i) => {
    const from = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const to = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    return {
      label: from.toLocaleDateString("en-GB", { month: "short", year: "numeric" }),
      short: from.toLocaleDateString("en-GB", { month: "short", year: "numeric" }),
      rows: cmpInRange(rows, from, to),
      from,
      to,
    };
  });
}

// ---------- Groups for each view ----------

// Each group: { label, rows, link? (filters for Feedback), extra? (summary rows
// that are not ranked) }.
function cmpGroups(view) {
  const periodRows = periodFilteredRows();

  if (view === "month") {
    return cmpMonths(branchFilteredRows()).map((m) => ({ label: m.label, rows: m.rows, range: m }));
  }

  if (view === "weekday") {
    const order = [1, 2, 3, 4, 5, 6, 0];
    const groups = order.map((d) => ({
      label: DAY_NAMES[d],
      rows: periodRows.filter((r) => new Date(r.created_at).getDay() === d),
    }));
    const weekend = (r) => [0, 6].includes(new Date(r.created_at).getDay());
    groups.push({ label: "Weekdays (Mon–Fri)", rows: periodRows.filter((r) => !weekend(r)), extra: true });
    groups.push({ label: "Weekends (Sat–Sun)", rows: periodRows.filter(weekend), extra: true });
    return groups;
  }

  if (view === "room") {
    const { roomCatMap, catNameMap } = roomCategoryMaps();
    const allBranches = document.getElementById("branch-filter").value === "all";
    const codeOf = {};
    mgmtState.branches.forEach((b) => (codeOf[b.id] = b.code));
    const byRoom = {};
    periodRows.forEach((r) => (byRoom[r.room_id] = byRoom[r.room_id] || []).push(r));
    return Object.keys(byRoom).map((id) => {
      const room = mgmtState.rooms.find((x) => x.id === id);
      const name = room ? room.room_number : "Unknown room";
      const cat = catNameMap[roomCatMap[id]];
      const code = room && allBranches ? codeOf[room.branch_id] + " " : "";
      return {
        label: `${code}${name}${cat ? " · " + cat : ""}`,
        rows: byRoom[id],
        link: room ? { "fb-room": id } : null,
        room,
      };
    });
  }

  if (view === "source") {
    return Object.keys(SOURCE_LABELS).map((key) => ({
      label: SOURCE_LABELS[key],
      rows: periodRows.filter((r) => fbSourceOf(r) === key),
      link: { "fb-source": key },
    }));
  }

  // guest
  const repeat = (r) => r.referral_source === "repeat_guest";
  return [
    { label: "Repeat guests", rows: periodRows.filter(repeat) },
    { label: "First-time guests", rows: periodRows.filter((r) => !repeat(r)) },
  ];
}

// Best and worst value of each measure among groups with enough responses.
function cmpExtremes(groups) {
  const ranked = groups.filter((g) => !g.extra && g.stats.n >= CMP_MIN);
  const out = {};
  CMP_MEASURES.forEach((m) => {
    if (m.count) return;
    const values = ranked.map((g) => g.stats[m.key]).filter((v) => v !== null);
    if (values.length < 2) return;
    const round = (v) => Number(v.toFixed(m.dp));
    const max = Math.max(...values.map(round));
    const min = Math.min(...values.map(round));
    if (max !== min) out[m.key] = { max, min, round };
  });
  return out;
}

// ---------- Rendering ----------

function cmpCurrentView() {
  return cmpEl("cmp-view").value;
}

function cmpNote() {
  const branchSelect = document.getElementById("branch-filter");
  const branch = branchSelect.options[branchSelect.selectedIndex].textContent;
  const dateSelect = document.getElementById("date-filter");
  const view = cmpCurrentView();
  const dates =
    view === "ranges" ? "the two periods below" : view === "month" ? "the last 12 months" : dateSelect.options[dateSelect.selectedIndex].textContent.toLowerCase();
  return `${CMP_VIEWS[view]} · ${branch} · ${dates}. Groups with fewer than ${CMP_MIN} responses are greyed and not ranked.`;
}

function renderCompare() {
  const panel = document.querySelector('#view-dashboard .tab-panel[data-tab="compare"]');
  if (!panel || !panel.classList.contains("active")) return;

  const view = cmpCurrentView();
  cmpEl("cmp-range-controls").style.display = view === "ranges" ? "" : "none";
  cmpEl("cmp-own").style.display = view === "ranges" && cmpEl("cmp-preset").value === "own" ? "" : "none";
  cmpEl("cmp-measure-wrap").style.display = view === "ranges" ? "none" : "";
  cmpEl("cmp-note").textContent = cmpNote();

  if (view === "ranges") renderCompareRanges();
  else renderCompareGroups(view);
}

function cmpShowEmpty(message) {
  cmpEl("cmp-table").innerHTML = `<tbody><tr><td class="empty-note">${escHtml(message)}</td></tr></tbody>`;
  cmpEl("cmp-chart-wrap").style.display = "none";
  cmpSetDownloads(false);
  if (cmpChartInstance) cmpChartInstance.destroy();
  cmpChartInstance = null;
  cmp.csv = null;
}

// Kept for the CSV download: what is on screen, as plain values.
const cmp = { csv: null, groups: [] };

function renderCompareGroups(view) {
  const groups = cmpGroups(view);
  groups.forEach((g) => (g.stats = cmpStats(g.rows)));

  if (view === "room") {
    const m = CMP_MEASURES.find((x) => x.key === cmpSort.key);
    groups.sort((a, b) => {
      const va = a.stats[m.key];
      const vb = b.stats[m.key];
      if (va === null && vb === null) return naturalRoomSort(a.room || { room_number: "" }, b.room || { room_number: "" });
      if (va === null) return 1; // no score: always last
      if (vb === null) return -1;
      return (va - vb) * cmpSort.dir || b.stats.n - a.stats.n;
    });
  }
  cmp.groups = groups;

  if (!groups.length || groups.every((g) => g.stats.n === 0)) {
    cmpShowEmpty("No responses to compare for these filters.");
    return;
  }

  const extremes = cmpExtremes(groups);
  const sortable = view === "room";
  const headCell = (m) => {
    if (!sortable) return `<th scope="col">${escHtml(m.label)}</th>`;
    const on = cmpSort.key === m.key;
    const arrow = on ? (cmpSort.dir === 1 ? " ↑" : " ↓") : "";
    const sort = on ? (cmpSort.dir === 1 ? "ascending" : "descending") : "none";
    return `<th scope="col" aria-sort="${sort}"><button type="button" class="cmp-sort" data-sort="${m.key}">${escHtml(m.label)}${arrow}</button></th>`;
  };

  const bodyRows = groups
    .map((g, i) => {
      const few = g.stats.n < CMP_MIN;
      const cells = CMP_MEASURES.map((m) => {
        const v = g.stats[m.key];
        const e = extremes[m.key];
        let cls = "";
        let mark = "";
        if (e && !few && !g.extra && v !== null) {
          if (e.round(v) === e.max) {
            cls = "cmp-best";
            mark = "▲ ";
          } else if (e.round(v) === e.min) {
            cls = "cmp-worst";
            mark = "▼ ";
          }
        }
        return `<td class="${cls}">${mark}${escHtml(cmpFormat(m, v))}</td>`;
      }).join("");
      const linkable = (g.link || g.range) && g.stats.n > 0;
      const name = linkable
        ? `<button type="button" class="cmp-link" data-group="${i}" title="View this feedback">${escHtml(g.label)}</button>`
        : escHtml(g.label);
      const tag = g.stats.n === 0 ? " <span class=\"cmp-few\">no responses</span>" : few ? ' <span class="cmp-few">few responses</span>' : "";
      return `<tr class="${few ? "cmp-faint" : ""}${g.extra ? " cmp-extra" : ""}"><th scope="row">${name}${tag}</th>${cells}</tr>`;
    })
    .join("");

  const groupHead = { month: "Month", weekday: "Day", room: "Room", source: "Collected via", guest: "Guest type" }[view];
  cmpEl("cmp-table").innerHTML = `
    <thead><tr><th scope="col">${groupHead}</th>${CMP_MEASURES.map(headCell).join("")}</tr></thead>
    <tbody>${bodyRows}</tbody>`;

  cmp.csv = [
    [groupHead, ...CMP_MEASURES.map((m) => m.label)],
    ...groups.map((g) => [csvText(g.label), ...CMP_MEASURES.map((m) => csvNum(g.stats[m.key] === null ? null : Number(g.stats[m.key].toFixed(m.dp))))]),
  ];
  cmpSetDownloads(true);

  const measure = CMP_MEASURES.find((m) => m.key === cmpEl("cmp-measure").value) || CMP_MEASURES[1];
  const charted = groups.filter((g) => !g.extra);
  cmpDrawChart({
    labels: charted.map((g) => g.label),
    datasets: [
      {
        label: measure.label,
        data: charted.map((g) => g.stats[measure.key]),
        backgroundColor: charted.map((g) => (g.stats.n < CMP_MIN ? "#D9CDC2" : BRAND_COLORS.hpc)),
        borderRadius: 4,
      },
    ],
    scale: measure.scale,
    legend: false,
    tip: ([p]) => {
      const g = charted[p.dataIndex];
      return {
        title: g.label,
        rows: [
          { label: measure.label, value: cmpFormat(measure, g.stats[measure.key]), color: BRAND_COLORS.hpc },
          { label: "Responses", value: g.stats.n },
        ],
        note: g.stats.n < CMP_MIN ? `Fewer than ${CMP_MIN} responses, so this isn't ranked.` : "",
      };
    },
  });
}

function renderCompareRanges() {
  const ranges = cmpRanges();
  if (ranges.error) {
    cmpShowEmpty(ranges.error);
    return;
  }
  const base = branchFilteredRows();
  const periods = [ranges.a, ranges.b].map((p) => {
    const rows = cmpInRange(base, p.from, p.to);
    return { ...p, rows, stats: cmpStats(rows), dates: cmpRangeLabel(p.from, p.to) };
  });
  cmp.groups = periods.map((p) => ({ label: p.name, rows: p.rows, range: p }));

  if (periods.every((p) => p.stats.n === 0)) {
    cmpShowEmpty("No responses in either period for these filters.");
    return;
  }

  const [a, b] = periods;
  const head = (p, i) => {
    const few = p.stats.n < CMP_MIN ? `<span class="cmp-few">${p.stats.n ? "few responses" : "no responses"}</span>` : "";
    const name = p.stats.n
      ? `<button type="button" class="cmp-link" data-group="${i}" title="View this feedback">${escHtml(p.name)}</button>`
      : escHtml(p.name);
    return `<th scope="col">${name}<span class="cmp-dates">${escHtml(p.dates)}</span>${few}</th>`;
  };
  const change = (m) => {
    const va = a.stats[m.key];
    const vb = b.stats[m.key];
    if (va === null || vb === null) return { text: "–", cls: "" };
    const diff = Number(va.toFixed(m.dp)) - Number(vb.toFixed(m.dp));
    const text = Math.abs(diff).toFixed(m.dp);
    if (Number(text) === 0) return { text: "no change", cls: "" };
    const unit = m.suffix ? " pts" : "";
    return {
      text: (diff > 0 ? "▲ " : "▼ ") + text + unit,
      cls: m.count ? "" : diff > 0 ? "cmp-best" : "cmp-worst",
      value: Number(diff.toFixed(m.dp)),
    };
  };

  cmpEl("cmp-table").innerHTML = `
    <thead><tr><th scope="col">Measure</th>${head(a, 0)}${head(b, 1)}<th scope="col">Change<span class="cmp-dates">A compared with B</span></th></tr></thead>
    <tbody>${CMP_MEASURES.map((m) => {
      const c = change(m);
      return `<tr><th scope="row">${escHtml(m.label)}</th><td>${escHtml(cmpFormat(m, a.stats[m.key]))}</td><td>${escHtml(cmpFormat(m, b.stats[m.key]))}</td><td class="${c.cls}">${escHtml(c.text)}</td></tr>`;
    }).join("")}</tbody>`;

  cmp.csv = [
    ["Measure", `${a.name} (${a.dates})`, `${b.name} (${b.dates})`, "Change"],
    ...CMP_MEASURES.map((m) => {
      const num = (v) => csvNum(v === null ? null : Number(v.toFixed(m.dp)));
      const c = change(m);
      return [csvText(m.label), num(a.stats[m.key]), num(b.stats[m.key]), csvNum(c.value ?? (c.text === "no change" ? 0 : null))];
    }),
  ];
  cmpSetDownloads(true);

  const rated = CMP_MEASURES.filter((m) => m.key === "overall" || RATING_FIELDS.some((f) => f.key === m.key));
  cmpDrawChart({
    labels: rated.map((m) => m.label),
    datasets: [
      { label: `A: ${a.dates}`, data: rated.map((m) => a.stats[m.key]), backgroundColor: BRAND_COLORS.hpc, borderRadius: 4 },
      { label: `B: ${b.dates}`, data: rated.map((m) => b.stats[m.key]), backgroundColor: BRAND_COLORS.hpt, borderRadius: 4 },
    ],
    scale: { min: 0, max: 5 },
    legend: true,
    index: true,
    tip: ([p]) => {
      const m = rated[p.dataIndex];
      const va = a.stats[m.key];
      const vb = b.stats[m.key];
      return {
        title: m.label,
        rows: [
          { label: `A: ${a.name}`, value: cmpFormat(m, va), color: BRAND_COLORS.hpc },
          { label: `B: ${b.name}`, value: cmpFormat(m, vb), color: BRAND_COLORS.hpt },
        ],
        note: va === null || vb === null ? "One of the periods has no ratings here." : tipChange(va, vb, "B").replace(/^The same as B\./, "A and B are the same.").replace(/^(\S+) (higher|lower) than B/, "A is $1 $2 than B"),
      };
    },
  });
}

function cmpDrawChart({ labels, datasets, scale, legend, tip, index }) {
  cmpEl("cmp-chart-wrap").style.display = "";
  if (cmpChartInstance) cmpChartInstance.destroy();
  cmpChartInstance = new Chart(cmpEl("cmp-chart").getContext("2d"), {
    type: "bar",
    data: { labels, datasets },
    options: {
      responsive: true,
      scales: { y: scale ? { min: scale.min, max: scale.max } : { beginAtZero: true, ticks: { precision: 0 } } },
      ...(index ? { interaction: { mode: "index", intersect: false } } : {}),
      plugins: { legend: { display: legend, position: "bottom" }, tooltip: chartTip(tip) },
    },
  });
}

function cmpSetDownloads(on) {
  cmpEl("cmp-download").disabled = !on;
  cmpEl("cmp-pdf").disabled = !on;
}

// ---------- PDF (printed through the browser's "Save as PDF") ----------

function printCompareReport() {
  if (!cmp.csv) return;
  const view = cmpCurrentView();
  const branchSelect = document.getElementById("branch-filter");
  const branch = branchSelect.options[branchSelect.selectedIndex].textContent;
  const dateSelect = document.getElementById("date-filter");
  let dates;
  if (view === "ranges") {
    dates = cmp.groups.map((g, i) => `${i ? "B" : "A"}: ${g.label} (${cmpRangeLabel(g.range.from, g.range.to)})`).join(" vs ");
  } else if (view === "month") {
    dates = "Last 12 months";
  } else if (dateSelect.value === "custom") {
    const f = document.getElementById("date-from").value;
    const t = document.getElementById("date-to").value;
    dates = `${f || "start"} to ${t || "today"}`;
  } else {
    dates = dateSelect.options[dateSelect.selectedIndex].textContent;
  }
  const generatedAt = new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

  // The on-screen table without its buttons.
  const table = cmpEl("cmp-table").cloneNode(true);
  table.removeAttribute("id");
  table.querySelectorAll("button").forEach((b) => b.replaceWith(document.createTextNode(b.textContent.replace(/ [↑↓]$/, ""))));

  const chart = reportChartHtml(cmpChartInstance, "cmp-chart-wrap", "No chart for this comparison.");
  const measure = (CMP_MEASURES.find((m) => m.key === cmpEl("cmp-measure").value) || CMP_MEASURES[1]).label;
  const by = { month: "month", weekday: "day of week", room: "room", source: "how it was collected", guest: "guest type" }[view];
  const chartTitle = view === "ranges" ? "Ratings: Period A vs Period B" : `${measure} by ${by}`;

  const target = document.getElementById("print-report");
  target.className = "compare-print";
  target.innerHTML = `
    <h1>Paradise Voices — Comparison Report</h1>
    <div class="report-meta">${escHtml(CMP_VIEWS[view])} • ${escHtml(branch)} • ${escHtml(dates)} • Generated ${escHtml(generatedAt)}</div>
    <div class="report-block">${table.outerHTML}</div>
    <p class="compare-legend">▲ best and ▼ weakest in each column${view === "ranges" ? " (change column: A compared with B)" : ""}. Groups with fewer than ${CMP_MIN} responses are greyed and not ranked. NPS runs from −100 to 100; CSAT is the share of ratings that are 4 or 5 stars.</p>
    <div class="report-block">
      <div class="report-section-title">${escHtml(chartTitle)}</div>
      ${chart}
    </div>
    ${helpReportHtml(["compare"])}
  `;
  printWithPageRule("size: A4 landscape; margin: 12mm;");
}

// ---------- Opening feedback for a group ----------

function cmpOpenGroup(index) {
  const g = cmp.groups[index];
  if (!g) return;
  if (g.link) {
    openFeedbackWith(g.link, true);
    return;
  }
  if (g.range) {
    const branch = document.getElementById("branch-filter").value;
    openFeedbackWith(
      {
        "fb-branch": branch === "all" ? "" : branch,
        "fb-date": "custom",
        "fb-from": cmpIso(g.range.from),
        "fb-to": cmpIso(cmpAddDays(g.range.to, -1)),
      },
      false
    );
    fbEl("fb-custom-dates").style.display = "flex";
    fbRender();
  }
}

// ---------- Short lines on Trends and Guests & Staff ----------

// Best and weakest Overall among groups with enough responses, or null.
function cmpBestWorst(groups) {
  const ranked = groups
    .map((g) => ({ ...g, score: pooledAverage(g.rows) }))
    .filter((g) => g.rows.length >= CMP_MIN && g.score !== null);
  if (ranked.length < 2) return null;
  ranked.sort((x, y) => y.score - x.score);
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  return formatAvg(best.score) === formatAvg(worst.score) ? null : { best, worst };
}

function cmpLine(text, view) {
  return `<p class="compare-line">${text} <button type="button" class="compare-go" data-compare-view="${view}">Compare →</button></p>`;
}

function renderCompareSummaries(period) {
  const bold = (s) => `<strong>${escHtml(s)}</strong>`;
  const trends = [];
  const guests = [];

  const months = cmpBestWorst(cmpMonths(branchFilteredRows()).map((m) => ({ label: m.short, rows: m.rows })));
  if (months) {
    trends.push(
      cmpLine(
        `Best month: ${bold(months.best.label)} (${formatAvg(months.best.score)}) · weakest: ${bold(months.worst.label)} (${formatAvg(months.worst.score)})`,
        "month"
      )
    );
  }

  const isWeekend = (r) => [0, 6].includes(new Date(r.created_at).getDay());
  const weekend = period.filter(isWeekend);
  const weekday = period.filter((r) => !isWeekend(r));
  if (weekend.length >= CMP_MIN && weekday.length >= CMP_MIN) {
    trends.push(
      cmpLine(`Weekends ${bold(formatAvg(pooledAverage(weekend)))} vs weekdays ${bold(formatAvg(pooledAverage(weekday)))} overall`, "weekday")
    );
  }

  const repeat = period.filter((r) => r.referral_source === "repeat_guest");
  const first = period.filter((r) => r.referral_source !== "repeat_guest");
  if (repeat.length >= CMP_MIN && first.length >= CMP_MIN) {
    guests.push(
      cmpLine(`Repeat guests ${bold(formatAvg(pooledAverage(repeat)))} vs first-time ${bold(formatAvg(pooledAverage(first)))} overall`, "guest")
    );
  }

  const methods = Object.keys(SOURCE_LABELS)
    .map((key) => ({ label: SOURCE_LABELS[key], rows: period.filter((r) => fbSourceOf(r) === key) }))
    .filter((m) => m.rows.length >= CMP_MIN && pooledAverage(m.rows) !== null);
  if (methods.length >= 2) {
    guests.push(
      cmpLine(`Overall by method: ${methods.map((m) => `${escHtml(m.label)} ${bold(formatAvg(pooledAverage(m.rows)))}`).join(" · ")}`, "source")
    );
  }

  const byRoom = {};
  period.forEach((r) => (byRoom[r.room_id] = byRoom[r.room_id] || []).push(r));
  const rooms = cmpBestWorst(
    Object.keys(byRoom).map((id) => {
      const room = mgmtState.rooms.find((x) => x.id === id);
      return { label: room ? room.room_number : "Unknown room", rows: byRoom[id] };
    })
  );
  if (rooms) {
    guests.push(
      cmpLine(`Weakest room: ${bold(rooms.worst.label)}, ${formatAvg(rooms.worst.score)} (${rooms.worst.rows.length} responses)`, "room")
    );
  }

  [
    ["trends-compare-summary", trends],
    ["guests-compare-summary", guests],
  ].forEach(([id, lines]) => {
    const el = cmpEl(id);
    el.innerHTML = lines.join("");
    el.style.display = lines.length ? "" : "none";
  });
}

function openCompareView(view) {
  cmpEl("cmp-view").value = view;
  if (view === "room") {
    cmpSort.key = "overall";
    cmpSort.dir = 1;
  }
  selectTab(document.getElementById("view-dashboard"), "compare");
  window.scrollTo(0, 0);
  renderCompare();
}

// ---------- Wiring ----------

document.addEventListener("DOMContentLoaded", () => {
  cmpEl("cmp-view").innerHTML = Object.entries(CMP_VIEWS)
    .map(([key, label]) => `<option value="${key}">${label}</option>`)
    .join("");
  cmpEl("cmp-view").value = "month";
  cmpEl("cmp-measure").innerHTML = CMP_MEASURES.map((m) => `<option value="${m.key}">${escHtml(m.label)}</option>`).join("");
  cmpEl("cmp-measure").value = "overall";

  // Own dates start as this month so far against last month.
  const today = cmpDay(new Date());
  cmpEl("cmp-a-from").value = cmpIso(new Date(today.getFullYear(), today.getMonth(), 1));
  cmpEl("cmp-a-to").value = cmpIso(today);
  cmpEl("cmp-b-from").value = cmpIso(new Date(today.getFullYear(), today.getMonth() - 1, 1));
  cmpEl("cmp-b-to").value = cmpIso(new Date(today.getFullYear(), today.getMonth(), 0));

  ["cmp-view", "cmp-preset", "cmp-measure", "cmp-a-from", "cmp-a-to", "cmp-b-from", "cmp-b-to"].forEach((id) =>
    cmpEl(id).addEventListener("change", renderCompare)
  );

  document.getElementById("view-dashboard").addEventListener("tabchange", (e) => {
    if (e.detail === "compare") renderCompare();
  });

  cmpEl("cmp-table").addEventListener("click", (e) => {
    const sort = e.target.closest(".cmp-sort");
    if (sort) {
      cmpSort.dir = cmpSort.key === sort.dataset.sort ? -cmpSort.dir : sort.dataset.sort === "n" ? -1 : 1;
      cmpSort.key = sort.dataset.sort;
      renderCompare();
      return;
    }
    const link = e.target.closest(".cmp-link");
    if (link) cmpOpenGroup(Number(link.dataset.group));
  });

  document.getElementById("view-dashboard").addEventListener("click", (e) => {
    const go = e.target.closest(".compare-go");
    if (go) openCompareView(go.dataset.compareView);
  });

  cmpEl("cmp-pdf").addEventListener("click", printCompareReport);

  cmpEl("cmp-download").addEventListener("click", () => {
    if (!cmp.csv) return;
    const view = cmpCurrentView();
    downloadCsv(`paradise-voices-compare-${view}-${cmpIso(new Date())}.csv`, cmp.csv);
  });
});
