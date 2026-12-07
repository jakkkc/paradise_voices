// ==========================================================
// Paradise Voices - dashboard-trends.js
// The Analytics "Trends" tab: Rating Trend (one line per rating area if
// wanted), Feedback Volume, NPS Trend and Busy times. Points by day, week or
// month, with a dashed line for the previous period and one line per branch.
// ==========================================================

const TREND_UNITS = { day: "Day", week: "Week", month: "Month" };
const TREND_PREV_COLOR = "#B9A89A";

// "overall" is the pooled average of every rating; the rest are RATING_FIELDS.
const TREND_AREAS = [
  { key: "overall", label: "Overall avg", color: "#B76542" },
  { key: "front_office_rating", label: "Front Office", color: "#2F6B5E" },
  { key: "housekeeping_rating", label: "Housekeeping", color: "#3F5E8C" },
  { key: "room_comfort_rating", label: "Room Comfort", color: "#8A5A9E" },
  { key: "facilities_rating", label: "Facilities", color: "#C49A2C" },
  { key: "wifi_rating", label: "Wifi & Speed", color: "#4F9A8A" },
  { key: "value_rating", label: "Value for Money", color: "#A2486A" },
  { key: "overall_rating", label: "Overall Stay", color: "#432A17" },
];

// unit: null = chosen automatically from the length of the period.
const trendState = { unit: null, previous: false, split: false, areas: ["overall"] };

let volumeChartInstance = null;
let busyDayChartInstance = null;
let busyHourChartInstance = null;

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

// One line per branch only with one rating area: more would be a tangle.
function trendCanSplit() {
  return document.getElementById("branch-filter").value === "all" && mgmtState.branches.length > 1 && trendState.areas.length === 1;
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

function trendArea(key) {
  return TREND_AREAS.find((a) => a.key === key);
}

function trendAreaValue(key) {
  return key === "overall" ? pooledAverage : (rows) => average(rows, key);
}

// One entry per line to draw: { label, rows, color, dashed, valueOf }.
// With several rating areas there is a line per area, and the previous
// period is drawn for "Overall avg" only.
function trendSeries(rows, mainColor, valueOf, areas) {
  const previous = trendPreviousRows();
  const groups = [];
  if (areas && areas.length > 1) {
    areas.forEach((key) => {
      const a = trendArea(key);
      groups.push({ label: a.label, rows, color: a.color, dashed: false, valueOf: trendAreaValue(key) });
      if (previous && key === "overall") {
        groups.push({ label: `${a.label}, previous`, rows: previous, color: TREND_PREV_COLOR, dashed: true, valueOf: trendAreaValue(key) });
      }
    });
  } else if (trendState.split && trendCanSplit()) {
    mgmtState.branches.forEach((b) => {
      const color = BRAND_COLORS[(b.code || "").toLowerCase()] || mainColor;
      groups.push({ label: b.code || b.name, rows: rows.filter((r) => r.branch_id === b.id), color, dashed: false, valueOf });
      if (previous) {
        groups.push({ label: `${b.code || b.name} previous`, rows: previous.filter((r) => r.branch_id === b.id), color, dashed: true, valueOf });
      }
    });
  } else {
    groups.push({ label: previous ? "This period" : "All", rows, color: mainColor, dashed: false, valueOf });
    if (previous) groups.push({ label: "Previous period", rows: previous, color: TREND_PREV_COLOR, dashed: true, valueOf });
  }
  return groups;
}

// ---------- Drawing ----------

function trendDataset(series, buckets, unit) {
  const byKey = {};
  series.rows.forEach((r) => {
    const key = trendKey(new Date(r.created_at), unit);
    (byKey[key] = byKey[key] || []).push(r);
  });
  const many = buckets.length > 40;
  return {
    label: series.label,
    data: buckets.map((b) => (byKey[b.key] ? series.valueOf(byKey[b.key]) : null)),
    counts: buckets.map((b) => (byKey[b.key] ? byKey[b.key].length : 0)),
    rowsAt: buckets.map((b) => byKey[b.key] || []), // for the hover card
    // The real dates of the previous period, for the tooltip.
    realDates: series.dashed
      ? buckets.map((b) => {
          const rs = byKey[b.key];
          if (!rs) return "";
          const first = new Date(Math.min(...rs.map((r) => new Date(r.original_at).getTime())));
          return first.toLocaleDateString(undefined, { month: "short", day: "numeric" });
        })
      : null,
    dashed: series.dashed,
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

function trendShowChart(wrapId, emptyId, hasData) {
  document.getElementById(wrapId).style.display = hasData ? "block" : "none";
  document.getElementById(emptyId).style.display = hasData ? "none" : "block";
}

function trendTooltipWhen(ds, i) {
  return ds.realDates && ds.realDates[i] ? `, from ${ds.realDates[i]}` : "";
}

// Each solid line with the dashed "previous" line drawn just after it.
function trendPairs(datasets) {
  const pairs = [];
  datasets.forEach((ds, i) => {
    if (ds.dashed) return;
    const next = datasets[i + 1];
    pairs.push({ now: ds, before: next && next.dashed ? next : null });
  });
  return pairs;
}

// The hover card for one point of the Rating or NPS trend.
function trendTip(points, chart, nps) {
  const i = points[0].dataIndex;
  const datasets = chart.data.datasets;
  const fmt = (v) => (nps ? String(Math.round(v)) : `${fmt1(v)} / 5`);
  const rows = datasets
    .filter((ds) => ds.data[i] !== null)
    .map((ds) => ({ label: ds.realDates && ds.realDates[i] ? `${ds.label} (from ${ds.realDates[i]})` : ds.label === "All" ? (nps ? "NPS" : "Average") : ds.label, value: fmt(ds.data[i]), color: ds.borderColor, hollow: ds.dashed }));
  const pairs = trendPairs(datasets);
  const solid = pairs.map((p) => p.now);
  const notes = [];
  // One line on its own: say how many responses, and for NPS the groups.
  if (solid.length === 1) {
    const at = solid[0].rowsAt[i];
    if (nps && at.length) {
      const { promoters, passives, detractors } = classifyNps(at);
      rows.push(
        { label: "Promoters", value: promoters.length, color: TIP_GOOD },
        { label: "Passives", value: passives.length, color: TIP_MID },
        { label: "Detractors", value: detractors.length, color: TIP_LOW }
      );
    }
    notes.push(at.length ? `From ${tipPlural(at.length, "response")}.` : "No responses here.");
  } else {
    notes.push(solid.map((ds) => `${ds.label}: ${tipPlural(ds.counts[i], "response")}`).join(", ") + ".");
  }
  pairs
    .filter((p) => p.before)
    .forEach((p) => {
      const ch = tipChange(p.now.data[i], p.before.data[i], "the same point before", nps ? 0 : 1, nps ? " points" : "");
      if (ch) notes.push(pairs.length > 1 && solid.length > 1 ? `${p.now.label}: ${ch.charAt(0).toLowerCase()}${ch.slice(1)}` : ch);
    });
  if (nps && solid.length === 1 && solid[0].data[i] !== null) notes.push(`${npsBand(solid[0].data[i])[0].toUpperCase()}${npsBand(solid[0].data[i]).slice(1)}.`);
  return { title: chart.data.labels[i], rows, note: notes.join(" ") };
}

function drawTrendChart({ canvasId, wrapId, emptyId, rows, mainColor, valueOf, areas, range, previousChart }) {
  if (previousChart) previousChart.destroy();
  trendShowChart(wrapId, emptyId, rows.length > 0);
  if (rows.length === 0) return null;

  const span = trendSpan(rows);
  const unit = trendUnit(span);
  const buckets = trendBuckets(span, unit);
  const datasets = trendSeries(rows, mainColor, valueOf, areas).map((s) => trendDataset(s, buckets, unit));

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
        tooltip: chartTip((points, chart) => trendTip(points, chart, range.hi !== 5)),
      },
    },
  });
}

// ---------- Rating Trend ----------

// Called by renderDashboard() in dashboard.js. Also draws Feedback Volume
// and Busy times, which use the same rows.
function renderTrendChart(rows) {
  document.getElementById("trend-title").innerHTML = `${ICONS.trend} Rating Trend`;
  renderTrendControls(rows);
  const areas = trendState.areas;
  const single = areas.length === 1 ? trendArea(areas[0]) : null;
  trendChartInstance = drawTrendChart({
    canvasId: "trend-chart",
    wrapId: "trend-chart-canvas-wrap",
    emptyId: "trend-chart-empty",
    rows,
    mainColor: single ? single.color : BRAND_COLORS.hpc,
    valueOf: single ? trendAreaValue(single.key) : pooledAverage,
    areas,
    range: { lo: 1, hi: 5, minSpan: 1 },
    previousChart: trendChartInstance,
  });
  renderVolumeChart(rows);
  renderBusyTimes(rows);
}

// ---------- Feedback Volume ----------

function renderVolumeChart(rows) {
  if (volumeChartInstance) volumeChartInstance.destroy();
  volumeChartInstance = null;
  trendShowChart("volume-chart-wrap", "volume-chart-empty", rows.length > 0);
  if (rows.length === 0) return;

  const span = trendSpan(rows);
  const unit = trendUnit(span);
  const buckets = trendBuckets(span, unit);
  const count = (rs) => rs.length;
  const datasets = trendSeries(rows, "#D68A52", count).map((s) => {
    const ds = trendDataset(s, buckets, unit);
    return {
      label: ds.label,
      data: ds.data.map((v) => v || 0),
      realDates: ds.realDates,
      dashed: ds.dashed,
      backgroundColor: s.dashed ? s.color + "66" : s.color,
      borderColor: s.color,
      borderWidth: s.dashed ? 1.5 : 0,
      borderDash: s.dashed ? [4, 3] : [],
      borderRadius: 4,
    };
  });

  volumeChartInstance = new Chart(document.getElementById("volume-chart").getContext("2d"), {
    type: "bar",
    data: { labels: buckets.map((b) => b.label), datasets },
    options: {
      responsive: true,
      interaction: { mode: "index", intersect: false },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 }, grace: "10%" },
        x: { ticks: { autoSkip: true, maxRotation: 0 } },
      },
      plugins: {
        legend: { display: datasets.length > 1, position: "bottom", labels: { usePointStyle: true, boxHeight: 8 } },
        tooltip: chartTip((points, chart) => {
          const i = points[0].dataIndex;
          const ds = chart.data.datasets;
          const notes = trendPairs(ds)
            .filter((p) => p.before)
            .map((p) => {
              const d = p.now.data[i] - p.before.data[i];
              const who = ds.length > 2 ? `${p.now.label}: ` : "";
              return who + (d === 0 ? "the same as the same point before." : `${Math.abs(d)} ${d > 0 ? "more" : "fewer"} than the same point before.`);
            });
          return {
            title: chart.data.labels[i],
            rows: ds.map((d) => ({
              label: d.realDates && d.realDates[i] ? `${d.label} (from ${d.realDates[i]})` : d.label === "All" ? "Responses" : d.label,
              value: d.data[i],
              color: d.borderColor,
              hollow: d.dashed,
            })),
            note: notes.map((n) => n.charAt(0).toUpperCase() + n.slice(1)).join(" "),
          };
        }),
      },
    },
  });
}

// ---------- NPS Trend ----------

function npsBand(score) {
  if (score < 0) return "needs work";
  if (score < 30) return "good";
  if (score < 70) return "great";
  return "excellent";
}

function renderNpsTrendChart(rows) {
  document.getElementById("nps-trend-title").innerHTML = `${ICONS.trend} NPS Trend`;
  const answered = rows.filter((r) => r.nps !== null && r.nps !== undefined);

  const sub = document.getElementById("nps-trend-sub");
  const nps = computeNps(answered);
  sub.style.display = nps ? "" : "none";
  if (nps) sub.textContent = `Currently ${nps.score} — ${npsBand(nps.score)} (${nps.count} response${nps.count === 1 ? "" : "s"}). Below 0 needs work, 0–29 good, 30–69 great, 70+ excellent.`;

  npsTrendChartInstance = drawTrendChart({
    canvasId: "nps-trend-chart",
    wrapId: "nps-trend-canvas-wrap",
    emptyId: "nps-trend-empty",
    rows: answered,
    mainColor: BRAND_COLORS.hpt,
    valueOf: (rs) => {
      const n = computeNps(rs);
      return n ? n.score : null;
    },
    range: { lo: -100, hi: 100, minSpan: 40 },
    previousChart: npsTrendChartInstance,
  });
}

// ---------- Busy times ----------

const BUSY_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Responses and average rating per group. The average is left out under
// CMP_MIN responses (dashboard-compare.js), as it isn't trustworthy.
function busyGroups(rows, count, keyOf) {
  const groups = Array.from({ length: count }, () => []);
  rows.forEach((r) => groups[keyOf(new Date(r.created_at))].push(r));
  return groups.map((rs) => ({ count: rs.length, avg: rs.length >= CMP_MIN ? pooledAverage(rs) : null }));
}

function drawBusyChart(canvasId, labels, groups, previousChart, titles = labels) {
  if (previousChart) previousChart.destroy();
  const line = { data: groups.map((g) => (g.avg === null ? null : Math.round(g.avg * 10) / 10)) };
  return new Chart(document.getElementById(canvasId).getContext("2d"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        { type: "line", label: "Avg rating", data: line.data, yAxisID: "yAvg", borderColor: BRAND_COLORS.hpt, backgroundColor: BRAND_COLORS.hpt, tension: 0.3, pointRadius: 3, spanGaps: true, clip: false, order: 0 },
        { type: "bar", label: "Responses", data: groups.map((g) => g.count), yAxisID: "yCount", backgroundColor: "#D68A52", borderRadius: 4, order: 1 },
      ],
    },
    options: {
      responsive: true,
      interaction: { mode: "index", intersect: false },
      scales: {
        // Ids must not start with "r", which Chart.js reads as a radial axis.
        yCount: { type: "linear", axis: "y", position: "left", beginAtZero: true, ticks: { precision: 0 }, grace: "10%" },
        yAvg: { type: "linear", axis: "y", position: "right", grid: { drawOnChartArea: false }, ...trendYScale([line], { lo: 1, hi: 5, minSpan: 1 }) },
        x: { ticks: { autoSkip: true, maxRotation: 0 } },
      },
      plugins: {
        legend: { position: "bottom", labels: { usePointStyle: true, boxHeight: 8 } },
        tooltip: chartTip((points) => {
          const i = points[0].dataIndex;
          const g = groups[i];
          const total = groups.reduce((a, x) => a + x.count, 0);
          return {
            title: titles[i],
            rows: [
              { label: "Responses", value: g.count, color: "#D68A52" },
              { label: "Share of all", value: tipPct(g.count, total) + "%" },
              ...(g.avg !== null ? [{ label: "Average rating", value: tipStars(g.avg), color: BRAND_COLORS.hpt }] : []),
            ],
            note: g.count && g.avg === null ? `Too few to show a rating (needs ${CMP_MIN}).` : "",
          };
        }),
      },
    },
  });
}

function renderBusyTimes(rows) {
  const summary = document.getElementById("busy-summary");
  const grid = document.getElementById("busy-grid");
  const empty = document.getElementById("busy-empty");
  if (busyDayChartInstance) busyDayChartInstance.destroy();
  if (busyHourChartInstance) busyHourChartInstance.destroy();
  busyDayChartInstance = busyHourChartInstance = null;

  grid.style.display = rows.length ? "" : "none";
  summary.style.display = rows.length ? "" : "none";
  empty.style.display = rows.length ? "none" : "block";
  if (!rows.length) return;

  const days = busyGroups(rows, 7, (d) => (d.getDay() + 6) % 7);
  busyDayChartInstance = drawBusyChart("busy-day-chart", BUSY_DAYS.map((d) => d.slice(0, 3)), days, null, BUSY_DAYS);

  // A paper form only has a date, so it is stored at midday on that date
  // (sql/schema.sql); its hour means nothing, so paper is left out here.
  const timed = rows.filter((r) => r.source !== "paper");
  const hoursAll = busyGroups(timed, 24, (d) => d.getHours());
  const first = hoursAll.findIndex((h) => h.count > 0);
  const last = hoursAll.reduce((l, h, i) => (h.count > 0 ? i : l), -1);
  const hourLabel = (h) => `${String(h).padStart(2, "0")}:00`;
  const hourWrap = document.getElementById("busy-hour-wrap");
  hourWrap.style.display = first === -1 ? "none" : "";
  if (first !== -1) {
    const hours = hoursAll.slice(first, last + 1);
    busyHourChartInstance = drawBusyChart("busy-hour-chart", hours.map((_, i) => hourLabel(first + i)), hours, null, hours.map((_, i) => `${hourLabel(first + i)} to ${String(first + i).padStart(2, "0")}:59 (tablet and QR)`));
  }
  const paper = rows.length - timed.length;
  document.getElementById("busy-hour-note").textContent = paper
    ? `${paper} paper entr${paper === 1 ? "y is" : "ies are"} left out: paper forms only have a date, not a time.`
    : "";

  const most = (list) => list.reduce((best, g, i) => (g.count > (best ? list[best.i].count : 0) ? { i } : best), null);
  const busyDay = most(days);
  const busyHour = most(hoursAll);
  const bestDay = days.reduce((best, g, i) => (g.avg !== null && (best === null || g.avg > days[best].avg) ? i : best), null);
  const parts = [];
  if (busyDay) parts.push(`Most responses on ${BUSY_DAYS[busyDay.i]} (${days[busyDay.i].count}).`);
  if (busyHour) parts.push(`Busiest hour: ${hourLabel(busyHour.i)} (${hoursAll[busyHour.i].count}).`);
  if (bestDay !== null) parts.push(`Best rated day: ${BUSY_DAYS[bestDay]} (${days[bestDay].avg.toFixed(1)}).`);
  parts.push(`The rating line only shows where there are at least ${CMP_MIN} responses.`);
  summary.textContent = parts.join(" ");
}

// ---------- Controls ----------

function renderTrendControls(rows) {
  const unit = trendUnit(trendSpan(rows));
  document.querySelectorAll("#trend-unit .chip").forEach((c) => {
    const on = c.dataset.unit === unit;
    c.classList.toggle("active", on);
    c.setAttribute("aria-pressed", on);
  });
  document.getElementById("trend-unit-note").textContent = `One point per ${unit}${trendState.unit ? "" : " (picked for you)"}`;

  document.querySelectorAll("#trend-areas .chip").forEach((c) => {
    const on = trendState.areas.includes(c.dataset.area);
    c.classList.toggle("on", on);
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
  split.parentElement.title = canSplit
    ? ""
    : trendState.areas.length > 1
    ? "Show one rating area to see one line per branch."
    : "Choose All branches to see one line per branch.";
}

// "weekly, vs previous 7 days, by branch" for the printed report.
function trendDescription(withAreas) {
  const rows = periodFilteredRows();
  const unit = trendUnit(trendSpan(rows));
  const parts = [{ day: "daily", week: "weekly", month: "monthly" }[unit]];
  const period = getPreviousPeriod();
  if (trendState.previous && period) parts.push(period.label);
  if (trendState.split && trendCanSplit()) parts.push("by branch");
  if (withAreas && !(trendState.areas.length === 1 && trendState.areas[0] === "overall")) {
    parts.push(trendState.areas.map((k) => trendArea(k).label).join(", "));
  }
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

  const areaGroup = document.getElementById("trend-areas");
  areaGroup.innerHTML = TREND_AREAS.map(
    (a) => `<button type="button" class="chip area-chip" data-area="${a.key}" style="--area:${a.color}"><span class="area-dot"></span>${a.label}</button>`
  ).join("");
  areaGroup.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    const key = btn.dataset.area;
    const on = trendState.areas.includes(key);
    if (on && trendState.areas.length === 1) return; // always keep one line
    trendState.areas = on
      ? trendState.areas.filter((k) => k !== key)
      : TREND_AREAS.map((a) => a.key).filter((k) => k === key || trendState.areas.includes(k));
    redrawTrends(); // the branch toggle may have switched off for the other charts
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
