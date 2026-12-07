// ==========================================================
// Paradise Voices - dashboard-trends.js
// Rating Trend and NPS Trend charts on the Analytics "Trends" tab, with
// comparisons: points by day, week or month, a dashed line for the
// previous period, and one line per branch.
// ==========================================================

const TREND_UNITS = { day: "Day", week: "Week", month: "Month" };
const TREND_PREV_COLOR = "#B9A89A";

// unit: null = chosen automatically from the length of the period.
const trendState = { unit: null, previous: false, split: false };

// ---------- Buckets ----------

function trendStartOf(date, unit) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  if (unit === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  if (unit === "month") d.setDate(1);
  return d;
}

function trendNext(date, unit) {
  const d = new Date(date);
  if (unit === "day") d.setDate(d.getDate() + 1);
  else if (unit === "week") d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

function trendKey(date, unit) {
  return localDayKey(trendStartOf(date, unit).toISOString());
}

function trendLabel(start, unit, manyYears) {
  if (unit === "month") return start.toLocaleDateString(undefined, manyYears ? { month: "short", year: "numeric" } : { month: "short" });
  const text = start.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return unit === "week" ? "w/c " + text : text;
}

// The dates the charts cover: the date filter, or the first response to now.
function trendSpan(rows) {
  const { from, to } = getDateBounds();
  const end = to && to < new Date() ? to : new Date();
  let start = from;
  if (!start) {
    const times = rows.map((r) => new Date(r.created_at).getTime());
    start = times.length ? new Date(Math.min(...times)) : end;
  }
  return { start, end };
}

function trendAutoUnit(span) {
  const days = (span.end - span.start) / 86400000;
  if (days <= 45) return "day";
  if (days <= 210) return "week";
  return "month";
}

function trendUnit(span) {
  return trendState.unit || trendAutoUnit(span);
}

// Every bucket from start to end, so quiet days show as gaps.
function trendBuckets(span, unit) {
  const buckets = [];
  const manyYears = span.start.getFullYear() !== span.end.getFullYear();
  for (let d = trendStartOf(span.start, unit); d <= span.end && buckets.length < 1000; d = trendNext(d, unit)) {
    buckets.push({ key: localDayKey(d.toISOString()), label: trendLabel(d, unit, manyYears), start: d });
  }
  return buckets;
}

// ---------- Comparisons ----------

function trendCanCompare() {
  return getPreviousPeriod() !== null;
}

function trendCanSplit() {
  return document.getElementById("branch-filter").value === "all" && mgmtState.branches.length > 1;
}

// The previous period's rows, each moved forward onto the matching date of
// the current period so both lines share one axis.
function trendPreviousRows() {
  if (!trendState.previous) return null;
  const period = getPreviousPeriod();
  if (!period) return null;
  const monthly = document.getElementById("date-filter").value === "month";
  const shift = getDateBounds().from - period.from;
  return branchFilteredRows()
    .filter((r) => {
      const created = new Date(r.created_at);
      return created >= period.from && created < period.to;
    })
    .map((r) => {
      const d = new Date(r.created_at);
      if (monthly) d.setMonth(d.getMonth() + 1);
      else d.setTime(d.getTime() + shift);
      return { ...r, created_at: d.toISOString(), original_at: r.created_at };
    });
}

// One entry per line to draw: { label, rows, color, dashed }.
function trendSeries(rows, mainColor) {
  const previous = trendPreviousRows();
  const groups = [];
  if (trendState.split && trendCanSplit()) {
    mgmtState.branches.forEach((b) => {
      const color = BRAND_COLORS[(b.code || "").toLowerCase()] || mainColor;
      groups.push({ label: b.code || b.name, rows: rows.filter((r) => r.branch_id === b.id), color, dashed: false });
      if (previous) {
        groups.push({ label: `${b.code || b.name} previous`, rows: previous.filter((r) => r.branch_id === b.id), color, dashed: true });
      }
    });
  } else {
    groups.push({ label: previous ? "This period" : "All", rows, color: mainColor, dashed: false });
    if (previous) groups.push({ label: "Previous period", rows: previous, color: TREND_PREV_COLOR, dashed: true });
  }
  return groups;
}

// ---------- Drawing ----------

function trendDataset(series, buckets, unit, valueOf) {
  const byKey = {};
  series.rows.forEach((r) => {
    const key = trendKey(new Date(r.created_at), unit);
    (byKey[key] = byKey[key] || []).push(r);
  });
  const many = buckets.length > 40;
  return {
    label: series.label,
    data: buckets.map((b) => (byKey[b.key] ? valueOf(byKey[b.key]) : null)),
    counts: buckets.map((b) => (byKey[b.key] ? byKey[b.key].length : 0)),
    // The real dates of the previous period, for the tooltip.
    realDates: series.dashed
      ? buckets.map((b) => {
          const rs = byKey[b.key];
          if (!rs) return "";
          const first = new Date(Math.min(...rs.map((r) => new Date(r.original_at).getTime())));
          return first.toLocaleDateString(undefined, { month: "short", day: "numeric" });
        })
      : null,
    borderColor: series.color,
    backgroundColor: series.color,
    pointBackgroundColor: series.dashed ? "#fff" : series.color,
    borderDash: series.dashed ? [6, 4] : [],
    borderWidth: series.dashed ? 2 : 2.5,
    tension: 0.35,
    pointRadius: many ? 2 : series.dashed ? 3 : 4,
    spanGaps: true,
    clip: false, // points at the edge are drawn whole
  };
}

// A y-axis fitted to the lines so they sit in the middle of the chart, not
// squashed against the top. The scale's own limits (1-5 stars, -100 to 100
// NPS) are the only numbers labelled; the axis may run a little past them so
// a line at the limit isn't cut off.
function trendYScale(datasets, { lo, hi, minSpan }) {
  const vals = datasets.flatMap((d) => d.data).filter((v) => v !== null);
  if (!vals.length) return { min: lo, max: hi };
  const dMin = Math.min(...vals);
  const dMax = Math.max(...vals);
  const span = Math.max(dMax - dMin, minSpan);
  const mid = (dMin + dMax) / 2;
  // The lines take up about the middle half of the chart. Near a limit the
  // axis runs past it a little (unlabelled) so the lines stay off the edge.
  const over = Math.min(span * 0.4, (hi - lo) * 0.1);
  const min = Math.max(lo - over, mid - span);
  const max = Math.min(hi + over, mid + span);

  const range = max - min;
  const step = hi === 5 ? (range <= 1.5 ? 0.25 : range <= 3 ? 0.5 : 1) : range <= 60 ? 10 : range <= 120 ? 20 : 50;
  return {
    min,
    max,
    ticks: { stepSize: step },
    afterBuildTicks: (axis) => {
      axis.ticks = axis.ticks.filter((t) => t.value >= lo && t.value <= hi && Math.abs(t.value / step - Math.round(t.value / step)) < 1e-6);
    },
  };
}

function drawTrendChart({ canvasId, wrapId, emptyId, rows, mainColor, valueOf, range, previousChart }) {
  if (previousChart) previousChart.destroy();
  const wrap = document.getElementById(wrapId);
  const empty = document.getElementById(emptyId);
  if (rows.length === 0) {
    wrap.style.display = "none";
    empty.style.display = "block";
    return null;
  }
  wrap.style.display = "block";
  empty.style.display = "none";

  const span = trendSpan(rows);
  const unit = trendUnit(span);
  const buckets = trendBuckets(span, unit);
  const datasets = trendSeries(rows, mainColor).map((s) => trendDataset(s, buckets, unit, valueOf));

  return new Chart(document.getElementById(canvasId).getContext("2d"), {
    type: "line",
    data: { labels: buckets.map((b) => b.label), datasets },
    options: {
      responsive: true,
      layout: { padding: { top: 8 } },
      interaction: { mode: "index", intersect: false },
      scales: { y: trendYScale(datasets, range), x: { ticks: { autoSkip: true, maxRotation: 0 } } },
      plugins: {
        legend: { display: datasets.length > 1, position: "bottom", labels: { usePointStyle: true, boxHeight: 8 } },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              if (ctx.raw === null) return null;
              const ds = ctx.dataset;
              const n = ds.counts[ctx.dataIndex];
              const when = ds.realDates && ds.realDates[ctx.dataIndex] ? `, from ${ds.realDates[ctx.dataIndex]}` : "";
              return `${ds.label}: ${Number(ctx.raw).toFixed(range.hi === 5 ? 1 : 0)} (${n} response${n === 1 ? "" : "s"}${when})`;
            },
          },
        },
      },
    },
  });
}

// Replaces the one-line charts that used to live in dashboard.js.
function renderTrendChart(rows) {
  document.getElementById("trend-title").innerHTML = `${ICONS.trend} Rating Trend`;
  renderTrendControls(rows);
  trendChartInstance = drawTrendChart({
    canvasId: "trend-chart",
    wrapId: "trend-chart-canvas-wrap",
    emptyId: "trend-chart-empty",
    rows,
    mainColor: BRAND_COLORS.hpc,
    valueOf: pooledAverage,
    range: { lo: 1, hi: 5, minSpan: 1 },
    previousChart: trendChartInstance,
  });
}

function renderNpsTrendChart(rows) {
  document.getElementById("nps-trend-title").innerHTML = `${ICONS.trend} NPS Trend`;
  const answered = rows.filter((r) => r.nps !== null && r.nps !== undefined);
  npsTrendChartInstance = drawTrendChart({
    canvasId: "nps-trend-chart",
    wrapId: "nps-trend-canvas-wrap",
    emptyId: "nps-trend-empty",
    rows: answered,
    mainColor: BRAND_COLORS.hpt,
    valueOf: (rs) => {
      const nps = computeNps(rs);
      return nps ? nps.score : null;
    },
    range: { lo: -100, hi: 100, minSpan: 40 },
    previousChart: npsTrendChartInstance,
  });
}

// ---------- Controls ----------

function renderTrendControls(rows) {
  const unit = trendUnit(trendSpan(rows));
  document.querySelectorAll("#trend-unit .chip").forEach((c) => {
    const on = c.dataset.unit === unit;
    c.classList.toggle("active", on);
    c.setAttribute("aria-pressed", on);
  });

  const prev = document.getElementById("trend-previous");
  const canCompare = trendCanCompare();
  prev.disabled = !canCompare;
  prev.checked = trendState.previous && canCompare;
  prev.parentElement.title = canCompare ? "" : "Pick a date range other than All time to compare with the period before it.";

  const split = document.getElementById("trend-split");
  const canSplit = trendCanSplit();
  split.disabled = !canSplit;
  split.checked = trendState.split && canSplit;
  split.parentElement.title = canSplit ? "" : "Choose All branches to see one line per branch.";
}

// "weekly, vs previous 7 days, by branch" for the printed report.
function trendDescription() {
  const rows = periodFilteredRows();
  const unit = trendUnit(trendSpan(rows));
  const parts = [{ day: "daily", week: "weekly", month: "monthly" }[unit]];
  const period = getPreviousPeriod();
  if (trendState.previous && period) parts.push(period.label);
  if (trendState.split && trendCanSplit()) parts.push("by branch");
  return parts.join(", ");
}

function redrawTrends() {
  const rows = periodFilteredRows();
  renderTrendChart(rows);
  renderNpsTrendChart(rows);
}

document.addEventListener("DOMContentLoaded", () => {
  const unitGroup = document.getElementById("trend-unit");
  unitGroup.innerHTML = Object.entries(TREND_UNITS)
    .map(([key, label]) => `<button type="button" class="chip" data-unit="${key}">${label}</button>`)
    .join("");
  unitGroup.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    trendState.unit = btn.dataset.unit;
    redrawTrends();
  });
  document.getElementById("trend-previous").addEventListener("change", (e) => {
    trendState.previous = e.target.checked;
    redrawTrends();
  });
  document.getElementById("trend-split").addEventListener("change", (e) => {
    trendState.split = e.target.checked;
    redrawTrends();
  });
  // A new date range picks its own day/week/month again.
  document.getElementById("date-filter").addEventListener("change", () => (trendState.unit = null), true);
});
