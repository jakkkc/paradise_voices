// ==========================================================
// Paradise Voices - dashboard-charts.js
// Analytics charts outside the trend lines: Branch Comparison, Room
// Category Performance, NPS Breakdown, Spread of stars, What drives NPS,
// and the rating/NPS of each channel. Loaded after dashboard-trends.js.
// ==========================================================

let starSpreadChartInstance = null;

const STAR_COLORS = ["#B3423A", "#D9774E", "#D9A44E", "#8DB07A", "#4F7A5B"]; // 1★ … 5★
const FEW_COLOR = "#D8CFC7";
const DRIVER_MIN_PAIRS = 30; // responses with both a rating and an NPS answer
const DRIVER_MIN_AREA = 10;

// ---------- Shared bits ----------

// Writes each bar's value at its end, or in its middle for stacked bars.
// options.plugins.valueLabels: { format(value, datasetIndex, index), inside, minValue }
const valueLabelsPlugin = {
  id: "valueLabels",
  afterDatasetsDraw(chart, args, opts) {
    if (!opts || !opts.format) return;
    const { ctx } = chart;
    const horizontal = chart.options.indexAxis === "y";
    ctx.save();
    ctx.font = "600 11px system-ui, sans-serif";
    chart.data.datasets.forEach((ds, di) => {
      const meta = chart.getDatasetMeta(di);
      if (!chart.isDatasetVisible(di)) return;
      meta.data.forEach((bar, i) => {
        const value = ds.data[i];
        if (value === null || value === undefined) return;
        if (opts.minValue !== undefined && value < opts.minValue) return;
        const text = opts.format(value, di, i);
        if (!text) return;
        if (opts.inside) {
          ctx.fillStyle = "#fff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const { x, y, base } = bar.getProps(["x", "y", "base"], true);
          ctx.fillText(text, horizontal ? (x + base) / 2 : x, horizontal ? y : (y + base) / 2);
        } else if (horizontal) {
          ctx.fillStyle = "#3E2723";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(text, bar.x + 6, bar.y);
        } else {
          ctx.fillStyle = "#3E2723";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText(text, bar.x, bar.y - 4);
        }
      });
    });
    ctx.restore();
  },
};

// The NPS score and its band in the middle of the donut.
const centreTextPlugin = {
  id: "centreText",
  afterDraw(chart, args, opts) {
    if (!opts || !opts.lines) return;
    const meta = chart.getDatasetMeta(0);
    if (!meta.data.length) return;
    const { x, y } = meta.data[0];
    const { ctx } = chart;
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#3E2723";
    ctx.textBaseline = "bottom";
    ctx.font = "700 26px system-ui, sans-serif";
    ctx.fillText(opts.lines[0], x, y + 6);
    ctx.textBaseline = "top";
    ctx.font = "500 12px system-ui, sans-serif";
    ctx.fillStyle = "#7A6A5E";
    ctx.fillText(opts.lines[1], x, y + 8);
    ctx.restore();
  },
};

function chartSummary(id, text) {
  const el = document.getElementById(id);
  el.textContent = text || "";
  el.style.display = text ? "" : "none";
}

function fmt1(v) {
  return Number(v).toFixed(1);
}

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function pointerCursor(evt, active) {
  evt.native.target.style.cursor = active.length ? "pointer" : "default";
}

// ---------- Branch Comparison ----------

function renderBranchComparisonChart() {
  const rows = dateOnlyFilteredRows(); // compares branches, so ignores the branch filter
  const branches = mgmtState.branches.filter((b) => b.code === "HPC" || b.code === "HPT");
  const groups = branches.map((b) => ({ branch: b, rows: rows.filter((r) => r.branch_id === b.id) }));

  if (branchChartInstance) branchChartInstance.destroy();

  const datasets = groups.map((g) => ({
    label: `${g.branch.code} (${g.rows.length})`,
    data: RATING_FIELDS.map((f) => {
      const v = average(g.rows, f.key);
      return v === null ? null : Math.round(v * 10) / 10;
    }),
    backgroundColor: BRAND_COLORS[g.branch.code.toLowerCase()],
    borderRadius: 4,
    branchId: g.branch.id,
  }));

  // "HPC ahead on 5 of 7 areas · biggest gap: Wifi & Speed (0.6)"
  let summary = "";
  if (datasets.length === 2) {
    const [a, b] = datasets;
    let aWins = 0;
    let compared = 0;
    let gap = null;
    RATING_FIELDS.forEach((f, i) => {
      if (a.data[i] === null || b.data[i] === null) return;
      compared++;
      if (a.data[i] > b.data[i]) aWins++;
      const d = Math.abs(a.data[i] - b.data[i]);
      if (!gap || d > gap.d) gap = { d, label: f.label, ahead: a.data[i] >= b.data[i] ? groups[0].branch.code : groups[1].branch.code };
    });
    const bWins = RATING_FIELDS.filter((f, i) => a.data[i] !== null && b.data[i] !== null && b.data[i] > a.data[i]).length;
    if (compared) {
      const leader = aWins >= bWins ? groups[0].branch.code : groups[1].branch.code;
      const wins = Math.max(aWins, bWins);
      summary = wins
        ? `${leader} ahead on ${wins} of ${compared} area${compared === 1 ? "" : "s"}`
        : `${groups[0].branch.code} and ${groups[1].branch.code} level on all ${compared} area${compared === 1 ? "" : "s"}`;
      if (gap && gap.d > 0) summary += ` · biggest gap: ${gap.label} (${fmt1(gap.d)}, ${gap.ahead} ahead)`;
      summary += ".";
      const small = groups.filter((g) => g.rows.length < CMP_MIN).map((g) => `${g.branch.code} has only ${g.rows.length} response${g.rows.length === 1 ? "" : "s"}`);
      if (small.length) summary += ` Careful: ${small.join(" and ")}, so its averages can swing a lot.`;
      summary += " Click a bar to read that branch's feedback.";
    }
  }
  chartSummary("branch-summary", summary);

  branchChartInstance = new Chart(document.getElementById("branch-comparison-chart").getContext("2d"), {
    type: "bar",
    data: { labels: RATING_FIELDS.map((f) => f.label), datasets },
    plugins: [valueLabelsPlugin],
    options: {
      responsive: true,
      layout: { padding: { top: 16 } },
      scales: { y: trendYScale(datasets, { lo: 1, hi: 5, minSpan: 1 }), x: { ticks: { autoSkip: false, maxRotation: 0, font: { size: 11 } } } },
      plugins: {
        legend: { position: "bottom" },
        valueLabels: { format: (v) => fmt1(v) },
        tooltip: chartTip(([p]) => {
          const g = groups[p.datasetIndex];
          const f = RATING_FIELDS[p.dataIndex];
          return TIPS.place(`${g.branch.name || g.branch.code} · ${tipPlural(g.rows.length, "response")}`, g.rows, f.key, datasets[p.datasetIndex].backgroundColor, `${TAP} to read its ${f.label} feedback, lowest first.`);
        }),
      },
      onHover: pointerCursor,
      onClick: (evt, els) => {
        if (!els.length) return;
        const ds = datasets[els[0].datasetIndex];
        openFeedbackWith({ "fb-branch": ds.branchId, "fb-field": RATING_FIELDS[els[0].index].key, "fb-sort": "lowest" }, true);
      },
    },
  });
}

// ---------- Room Category Performance ----------

function renderCategoryChart(rows) {
  const { roomCatMap, catNameMap } = roomCategoryMaps();
  const byCategory = {};
  rows.forEach((r) => {
    const name = catNameMap[roomCatMap[r.room_id]] || "Unknown";
    (byCategory[name] = byCategory[name] || []).push(r);
  });

  // Weakest first; groups too small to trust go last.
  const cats = Object.entries(byCategory)
    .map(([name, rs]) => ({ name, rows: rs, n: rs.length, avg: pooledAverage(rs), few: rs.length < CMP_MIN }))
    .filter((c) => c.avg !== null)
    .sort((a, b) => a.few - b.few || a.avg - b.avg);

  if (categoryChartInstance) categoryChartInstance.destroy();

  const trusted = cats.filter((c) => !c.few);
  let summary = "";
  if (trusted.length >= 2) {
    const low = trusted[0];
    const high = trusted[trusted.length - 1];
    summary = `Weakest: ${low.name} (${fmt1(low.avg)}) · strongest: ${high.name} (${fmt1(high.avg)}).`;
  } else if (trusted.length === 1) {
    summary = `${trusted[0].name}: ${fmt1(trusted[0].avg)}.`;
  }
  if (cats.some((c) => c.few)) summary += ` Grey bars have fewer than ${CMP_MIN} responses.`;
  chartSummary("category-summary", summary.trim());

  const data = cats.map((c) => Math.round(c.avg * 10) / 10);
  const datasets = [
    {
      label: "Average rating",
      data,
      backgroundColor: cats.map((c) => (c.few ? FEW_COLOR : BRAND_COLORS.hpc)),
      borderRadius: 4,
    },
  ];
  const wrap = document.getElementById("category-chart").parentElement;
  wrap.style.height = Math.max(160, cats.length * 38 + 60) + "px";

  categoryChartInstance = new Chart(document.getElementById("category-chart").getContext("2d"), {
    type: "bar",
    data: { labels: cats.map((c) => `${c.name} (${c.n})`), datasets },
    plugins: [valueLabelsPlugin],
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 56 } },
      scales: { x: trendYScale(datasets, { lo: 1, hi: 5, minSpan: 1 }) },
      plugins: {
        legend: { display: false },
        valueLabels: { format: (v, di, i) => fmt1(v) + (cats[i].few ? " (few)" : "") },
        tooltip: chartTip(([p]) => {
          const cat = cats[p.dataIndex];
          const tip = TIPS.place(`${cat.name} · ${tipPlural(cat.n, "response")}`, cat.rows, null, null, cat.name === "Unknown" ? "" : `${TAP} to read its feedback, lowest first.`);
          tip.rows.unshift({ label: "Average of every star", value: tipStars(cat.avg), color: datasets[0].backgroundColor[p.dataIndex] });
          return tip;
        }),
      },
      onHover: pointerCursor,
      onClick: (evt, els) => {
        if (!els.length) return;
        const cat = cats[els[0].index];
        if (cat.name === "Unknown") return;
        openFeedbackWith({ "fb-category": cat.name, "fb-sort": "lowest" }, true);
      },
    },
  });
}

// ---------- NPS Breakdown ----------

function renderNpsBreakdownChart(rows) {
  document.getElementById("nps-breakdown-title").innerHTML = `${ICONS.thumbsUp} NPS Breakdown`;
  const { answered, promoters, passives, detractors } = classifyNps(rows);
  if (npsBreakdownChartInstance) npsBreakdownChartInstance.destroy();
  npsBreakdownChartInstance = null;

  const wrap = document.getElementById("nps-breakdown-wrap");
  const emptyEl = document.getElementById("nps-breakdown-empty");
  const deltaEl = document.getElementById("nps-breakdown-delta");
  if (answered.length === 0) {
    wrap.style.display = "none";
    emptyEl.style.display = "block";
    deltaEl.innerHTML = "";
    return;
  }
  wrap.style.display = "block";
  emptyEl.style.display = "none";

  const nps = computeNps(rows);
  deltaEl.innerHTML = deltaHtml(rows, previousPeriodRows(), (r) => computeNps(r)?.score ?? null, 0);

  const groups = ["promoter", "passive", "detractor"];
  npsBreakdownChartInstance = new Chart(document.getElementById("nps-breakdown-chart").getContext("2d"), {
    type: "doughnut",
    data: {
      labels: [`Promoters (${promoters.length})`, `Passives (${passives.length})`, `Detractors (${detractors.length})`],
      datasets: [{ data: [promoters.length, passives.length, detractors.length], backgroundColor: ["#4F7A5B", "#D9A44E", "#B3423A"], borderWidth: 0 }],
    },
    plugins: [centreTextPlugin],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      plugins: {
        legend: { position: "right" },
        centreText: { lines: [String(nps.score), `NPS · ${npsBand(nps.score)}`] },
        tooltip: chartTip(([p]) => {
          const g = NPS_GROUPS[groups[p.dataIndex]];
          return {
            title: g.label,
            rows: [
              { label: "Guests", value: p.raw, color: g.color },
              { label: "Share of answers", value: tipPct(p.raw, answered.length) + "%" },
            ],
            note: tipSentences(g.note, `NPS ${nps.score}: ${npsBand(nps.score)}.`, p.raw && `${TAP} to read them.`),
          };
        }),
      },
      onHover: pointerCursor,
      onClick: (evt, els) => {
        if (els.length) openFeedbackWith({ "fb-nps": groups[els[0].index] }, true);
      },
    },
  });
}

// ---------- Spread of stars ----------

function renderStarSpread(rows) {
  if (starSpreadChartInstance) starSpreadChartInstance.destroy();
  starSpreadChartInstance = null;

  const areas = RATING_FIELDS.map((f) => {
    const counts = [0, 0, 0, 0, 0];
    rows.forEach((r) => {
      const v = r[f.key];
      if (v >= 1 && v <= 5) counts[Math.round(v) - 1]++;
    });
    const total = counts.reduce((a, b) => a + b, 0);
    return { field: f, counts, total };
  }).filter((a) => a.total > 0);

  const wrap = document.getElementById("star-spread-wrap");
  const empty = document.getElementById("star-spread-empty");
  wrap.style.display = areas.length ? "" : "none";
  empty.style.display = areas.length ? "none" : "block";
  if (!areas.length) {
    chartSummary("star-spread-summary", "");
    return;
  }

  const pct = (a, s) => (a.total ? Math.round((a.counts[s] / a.total) * 1000) / 10 : 0);
  const low = areas
    .filter((a) => a.total >= CMP_MIN)
    .map((a) => ({ a, share: ((a.counts[0] + a.counts[1]) / a.total) * 100 }))
    .sort((x, y) => y.share - x.share)[0];
  chartSummary(
    "star-spread-summary",
    low && low.share > 0
      ? `Most 1–2★ ratings: ${low.a.field.label} (${Math.round(low.share)}%). Click a colour to read those responses.`
      : "No 1–2★ ratings in this period. Click a colour to read those responses."
  );

  const datasets = [0, 1, 2, 3, 4].map((s) => ({
    label: `${s + 1}★`,
    data: areas.map((a) => pct(a, s)),
    backgroundColor: STAR_COLORS[s],
    borderWidth: 0,
  }));
  wrap.style.height = Math.max(180, areas.length * 34 + 70) + "px";

  starSpreadChartInstance = new Chart(document.getElementById("star-spread-chart").getContext("2d"), {
    type: "bar",
    data: { labels: areas.map((a) => a.field.label), datasets },
    plugins: [valueLabelsPlugin],
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true, min: 0, max: 100, ticks: { callback: (v) => v + "%" } },
        y: { stacked: true },
      },
      plugins: {
        legend: { position: "bottom", labels: { boxWidth: 12 } },
        valueLabels: { inside: true, minValue: 8, format: (v) => Math.round(v) + "%" },
        tooltip: chartTip(([p]) => {
          const a = areas[p.dataIndex];
          const n = a.counts[p.datasetIndex];
          return {
            title: `${a.field.label}: ${p.datasetIndex + 1}★`,
            rows: [
              { label: "Ratings", value: n, color: STAR_COLORS[p.datasetIndex] },
              { label: "Share", value: tipPct(n, a.total) + "%" },
            ],
            note: tipSentences(`Out of ${tipPlural(a.total, "rating")} for ${a.field.label}.`, n && `${TAP} to read them.`),
          };
        }),
      },
      onHover: pointerCursor,
      onClick: (evt, els) => {
        if (!els.length) return;
        const star = els[0].datasetIndex + 1;
        const band = star <= 2 ? "low" : star === 3 ? "mid" : "high";
        openFeedbackWith({ "fb-field": areas[els[0].index].field.key, "fb-rating": band, "fb-sort": "lowest" }, true);
      },
    },
  });
}

// ---------- What drives NPS ----------

function pearson(pairs) {
  const n = pairs.length;
  const mx = pairs.reduce((a, p) => a + p[0], 0) / n;
  const my = pairs.reduce((a, p) => a + p[1], 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  pairs.forEach(([x, y]) => {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
  });
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// For each area: how closely its rating moves with the NPS answer.
function computeDrivers(rows) {
  const withNps = rows.filter((r) => r.nps !== null && r.nps !== undefined);
  const paired = withNps.filter((r) => RATING_FIELDS.some((f) => r[f.key] !== null && r[f.key] !== undefined));
  if (paired.length < DRIVER_MIN_PAIRS) return { paired: paired.length, drivers: null };

  // Areas that can't be judged are kept with the reason, so they don't just vanish.
  const skipped = { few: [], same: [] };
  const drivers = RATING_FIELDS.map((f) => {
    const pairs = withNps.filter((r) => r[f.key] !== null && r[f.key] !== undefined).map((r) => [r[f.key], r.nps]);
    if (pairs.length < DRIVER_MIN_AREA) {
      skipped.few.push(f.label);
      return null;
    }
    const r = pearson(pairs);
    if (r === null) {
      skipped.same.push(f.label); // everyone gave the same score (or the same recommend score)
      return null;
    }
    return { field: f, r, avg: average(rows, f.key), n: pairs.length };
  })
    .filter(Boolean)
    .sort((a, b) => b.r - a.r);
  if (!drivers.length) return { paired: paired.length, drivers: null, skipped };

  const midR = median(drivers.map((d) => d.r));
  // Weaker half by score (ties keep the stronger link first).
  const weakestFirst = [...drivers].sort((a, b) => a.avg - b.avg);
  const weakHalf = Math.ceil(drivers.length / 2);
  drivers.forEach((d) => {
    d.weakRank = weakestFirst.indexOf(d) + 1;
    d.tag = d.r >= midR && d.r > 0.1 ? (d.weakRank <= weakHalf ? "fix" : "strength") : "lower";
  });
  return { paired: paired.length, drivers, skipped };
}

// Plain words for how closely an area moves with recommending.
function driverStrength(r) {
  if (r >= 0.5) return { label: "Strong link", cls: "strong" };
  if (r >= 0.3) return { label: "Some link", cls: "some" };
  if (r >= 0.1) return { label: "Weak link", cls: "weak" };
  return { label: "No clear link", cls: "none" };
}

const DRIVER_TAGS = {
  fix: { label: "Fix first", help: "Matters a lot to recommending, and scores low. Best place to put effort." },
  strength: { label: "Keep it up", help: "Matters a lot to recommending, and already scores well. Protect it." },
  lower: { label: "Lower priority", help: "Guests' recommendation barely depends on it, so improving it won't move NPS much." },
};

function renderDrivers(rows) {
  const box = document.getElementById("drivers-list");
  const { paired, drivers, skipped } = computeDrivers(rows);
  if (!drivers) {
    const more = Math.max(0, DRIVER_MIN_PAIRS - paired);
    chartSummary("drivers-summary", "");
    box.innerHTML = `<p class="empty-note">Needs at least ${DRIVER_MIN_PAIRS} responses with both ratings and a recommend score in this period${
      more ? ` — ${more} more to go` : ""
    }. Try a longer date range.</p>`;
    return;
  }

  const top = drivers[0];
  const fixFirst = drivers.find((d) => d.tag === "fix");
  let sentence = `${top.field.label} matters most to whether guests recommend you`;
  const weakest = top.weakRank === 1 ? "weakest" : `${ordinal(top.weakRank)} weakest`;
  if (top.tag === "fix") sentence += `, and it's your ${weakest} area (${fmt1(top.avg)}). Improving it is likely to lift NPS most.`;
  else if (top.weakRank === drivers.length) sentence += `, and it's already your strongest area (${fmt1(top.avg)}): protect it.`;
  else sentence += ` (it scores ${fmt1(top.avg)}).`;
  if (fixFirst && fixFirst !== top) sentence += ` Biggest opportunity: ${fixFirst.field.label} (matters a lot, scores ${fmt1(fixFirst.avg)}).`;
  chartSummary("drivers-summary", sentence);

  const row = (d) => {
    const strength = driverStrength(d.r);
    const tag = DRIVER_TAGS[d.tag];
    const width = Math.round(Math.max(0, Math.min(1, d.r)) * 100);
    const why =
      d.tag === "fix"
        ? `Guests who rate ${d.field.label} low usually don't recommend you, and it scores ${fmt1(d.avg)} now.`
        : d.tag === "strength"
        ? `Guests who rate ${d.field.label} high usually recommend you, and it already scores ${fmt1(d.avg)}.`
        : "";
    return `
      <div class="driver-row"${tipAttr(TIPS.driver(d, drivers.length))} data-fb='${escHtml(JSON.stringify({ "fb-field": d.field.key, "fb-sort": "lowest" }))}' role="button" tabindex="0"
        aria-label="${escHtml(`${d.field.label}: ${strength.label}, scores ${fmt1(d.avg)}, ${tag.label}`)}">
        <span class="driver-name">${escHtml(d.field.label)}</span>
        <span class="driver-link">
          <span class="driver-track"><span class="driver-fill ${strength.cls}" style="width:${width}%"></span></span>
          <span class="driver-strength">${strength.label}</span>
        </span>
        <span class="driver-avg">${fmt1(d.avg)}★</span>
        <span class="driver-tag ${d.tag}">${tag.label}</span>
        ${why ? `<span class="driver-why">${escHtml(why)}</span>` : ""}
      </div>`;
  };

  const left = [];
  if (skipped.same.length) left.push(`Not enough difference in scores to judge: ${skipped.same.join(", ")} (almost everyone gave the same rating).`);
  if (skipped.few.length) left.push(`Too few answers to judge: ${skipped.few.join(", ")}.`);

  box.innerHTML = `
    <div class="driver-head" aria-hidden="true">
      <span>Area</span><span>How much it affects recommending</span><span>Score now</span><span>What to do</span>
    </div>
    ${drivers.map(row).join("")}
    ${left.map((t) => `<p class="driver-left">${escHtml(t)}</p>`).join("")}`;
}

// ---------- Channels ----------

function channelStat(rows) {
  if (rows.length < CMP_MIN) return { text: rows.length ? "few responses" : "", avg: null };
  const avg = pooledAverage(rows);
  const nps = computeNps(rows);
  const parts = [];
  if (avg !== null) parts.push(`${fmt1(avg)}★ avg`);
  if (nps) parts.push(`NPS ${nps.score}`);
  return { text: parts.join(" · "), avg };
}

function renderChannelRows(containerId, groups, total, clickKey) {
  const container = document.getElementById(containerId);
  if (total === 0) {
    container.innerHTML = '<p class="empty-note">No responses in this period.</p>';
    return;
  }
  const stats = groups.map((g) => ({ ...g, stat: channelStat(g.rows) }));
  const rated = stats.filter((s) => s.stat.avg !== null);
  const lowest = rated.length > 1 ? rated.reduce((a, b) => (b.stat.avg < a.stat.avg ? b : a)) : null;

  container.innerHTML = stats
    .map((s) => {
      const pct = Math.round((s.rows.length / total) * 100);
      const click = clickKey && s.rows.length ? ` data-fb='${escHtml(JSON.stringify({ [clickKey]: s.key }))}' role="button" tabindex="0"` : "";
      return `
      <div class="referral-bar-row channel-row${click ? " clickable" : ""}"${click}${tipAttr(TIPS.channel(s, total, !!click))}${click ? "" : ' tabindex="0"'}>
        <div class="referral-bar-name">${escHtml(s.label)}<span class="channel-stat">${escHtml(s.stat.text)}${
        s === lowest ? ' <span class="channel-low">▼ lowest</span>' : ""
      }</span></div>
        <div class="referral-bar-track"><div class="referral-bar-fill" style="width:${pct}%"></div></div>
        <div class="referral-bar-pct">${s.rows.length} <span class="channel-pct">${pct}%</span></div>
      </div>`;
    })
    .join("");
}

function renderReferralBreakdown(rows) {
  const keys = ["online", "referral", "repeat_guest", "other"];
  const groups = keys.map((key) => ({
    key,
    label: key.replace("_", " ").replace(/^\w/, (c) => c.toUpperCase()),
    rows: rows.filter((r) => r.referral_source === key),
  }));
  renderChannelRows("referral-breakdown", groups, rows.length, null);
}

function renderSourceBreakdown(rows) {
  const groups = Object.keys(SOURCE_LABELS).map((key) => ({
    key,
    label: SOURCE_LABELS[key],
    rows: rows.filter((r) => (r.source in SOURCE_LABELS ? r.source : "tablet") === key), // older responses have no source: they were tablet
  }));
  renderChannelRows("source-breakdown", groups, rows.length, "fb-source");
}

// ---------- Wiring ----------

document.addEventListener("DOMContentLoaded", () => {
  const dashboard = document.getElementById("view-dashboard");
  const follow = (el) => openFeedbackWith(JSON.parse(el.dataset.fb), true);
  dashboard.addEventListener("click", (e) => {
    const el = e.target.closest("[data-fb]");
    if (el) follow(el);
  });
  dashboard.addEventListener("keydown", (e) => {
    const el = e.target.closest("[data-fb]");
    if (!el || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    follow(el);
  });
});
