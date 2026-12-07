// ==========================================================
// Paradise Voices - dashboard-tips.js
// The hover card used across Analytics: a title, a few named numbers with a
// colour dot matching the chart, and one plain sentence. Shown on charts
// (instead of Chart.js's own tooltip) and on any element with data-tip.
//
// Mouse: hover. Keyboard: focus. Touch: the first tap shows the card and a
// second tap does what the element normally does (opens the feedback).
// Esc, scrolling or tapping elsewhere closes it.
// ==========================================================

const TIP_GOOD = "#4F7A5B";
const TIP_MID = "#D9A44E";
const TIP_LOW = "#B3423A";
const TIP_PREV = "#B9A89A";
const TIP_ORANGE = "#D68A52";

const TAP = window.matchMedia("(hover: none)").matches ? "Tap" : "Click";

let tipLayer = null;
let tipOwner = null; // the element or chart canvas the card belongs to
let tipChart = null;

// ---------- Wording helpers ----------

const tipPlural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const tipPct = (n, total) => (total ? Math.round((n / total) * 100) : 0);
const tipStars = (v) => (v === null || v === undefined ? "–" : `${fmt1(v)} / 5`);
const tipSentences = (...parts) => parts.filter(Boolean).join(" ");

// "0.3 higher than the period before." or "" when there's nothing to compare.
function tipChange(now, before, than = "the period before", dp = 1, unit = "") {
  if (now === null || now === undefined || before === null || before === undefined) return "";
  const d = Number((now - before).toFixed(dp));
  if (d === 0) return `The same as ${than}.`;
  return `${Math.abs(d).toFixed(dp)}${unit} ${d > 0 ? "higher" : "lower"} than ${than}.`;
}

function tipNpsMeaning(score) {
  if (score === null || score === undefined) return "No recommend scores here.";
  if (score > 0) return "More guests would recommend you than not.";
  if (score < 0) return "More guests are unlikely to recommend you than would.";
  return "As many guests are unlikely to recommend you as would.";
}

const NPS_GROUPS = {
  promoter: { label: "Promoters (9–10)", color: TIP_GOOD, note: "Likely to recommend you. They raise the score." },
  passive: { label: "Passives (7–8)", color: TIP_MID, note: "Satisfied but not keen. They count in the total only." },
  detractor: { label: "Detractors (0–6)", color: TIP_LOW, note: "Unlikely to recommend you. They lower the score." },
};

// ---------- The card ----------

function tipCardHtml({ title, rows = [], note }) {
  const rowHtml = rows
    .map(
      (r) => `<div class="tip-row"><span class="tip-label"><i class="tip-dot${r.hollow ? " hollow" : ""}" style="${
        r.color ? `--dot:${escHtml(r.color)}` : "visibility:hidden"
      }"></i>${escHtml(r.label)}</span><b>${escHtml(r.value)}</b></div>`
    )
    .join("");
  return `<div class="tip-card"><div class="tip-title">${escHtml(title)}</div>${rowHtml ? `<div class="tip-rows">${rowHtml}</div>` : ""}${
    note ? `<p class="tip-note">${escHtml(note)}</p>` : ""
  }</div>`;
}

// ` data-tip="…"` for an element's HTML.
function tipAttr(tip) {
  return tip ? ` data-tip="${escHtml(JSON.stringify(tip))}"` : "";
}

// Puts the card on screen. `at` is either an element's box (card goes under
// it, or above when there's no room) or a chart point {x, y} (card goes
// beside it, so it doesn't cover the point).
function showTip(tip, owner, at, chart = null) {
  if (!tipLayer) return;
  if (tipOwner && tipOwner !== owner) hideTip();
  tipLayer.innerHTML = tipCardHtml(tip);
  tipLayer.style.visibility = "hidden";
  tipLayer.style.display = "block";
  const w = tipLayer.offsetWidth;
  const h = tipLayer.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  let left;
  let top;
  if (at.width !== undefined) {
    left = at.left + at.width / 2 - w / 2;
    top = vh - at.bottom >= h + 12 || at.top < h + 12 ? at.bottom + 8 : at.top - h - 8;
  } else if (vw < 600) {
    // Phones: above the finger, centred.
    left = at.x - w / 2;
    top = at.y - h - 16 < 8 ? at.y + 20 : at.y - h - 16;
  } else {
    left = at.x + 16 + w <= vw - 8 ? at.x + 16 : at.x - 16 - w;
    top = at.y - h / 2;
  }
  tipLayer.style.left = clamp(left, 8, vw - w - 8) + "px";
  tipLayer.style.top = clamp(top, 8, vh - h - 8) + "px";
  tipLayer.style.visibility = "";
  tipOwner = owner;
  tipChart = chart;
  if (!chart) owner.setAttribute("aria-describedby", "tip-layer");
}

// `fromChart` = the chart itself said its tooltip ended, so don't tell it.
function hideTip(fromChart = false) {
  if (!tipLayer || !tipOwner) return;
  tipLayer.style.display = "none";
  tipOwner.removeAttribute("aria-describedby");
  const chart = tipChart;
  tipOwner = tipChart = null;
  if (chart && !fromChart && chart.tooltip) {
    chart.tooltip.setActiveElements([], { x: 0, y: 0 });
    chart.update("none");
  }
}

// Chart.js tooltip options that draw this card instead of the default one.
// build(points, chart) returns {title, rows, note} or null.
function chartTip(build) {
  return {
    enabled: false,
    external: ({ chart, tooltip }) => {
      if (!tooltip.opacity || !tooltip.dataPoints || !tooltip.dataPoints.length) {
        if (tipOwner === chart.canvas) hideTip(true);
        return;
      }
      const tip = build(tooltip.dataPoints, chart);
      if (!tip) {
        if (tipOwner === chart.canvas) hideTip(true);
        return;
      }
      const box = chart.canvas.getBoundingClientRect();
      showTip(tip, chart.canvas, { x: box.left + tooltip.caretX, y: box.top + tooltip.caretY }, chart);
    },
  };
}

// ---------- Element hover cards (data-tip) ----------

function tipFor(el) {
  try {
    return JSON.parse(el.dataset.tip);
  } catch (e) {
    return null;
  }
}

function showElementTip(el) {
  const tip = tipFor(el);
  if (tip) showTip(tip, el, el.getBoundingClientRect());
}

document.addEventListener("DOMContentLoaded", () => {
  tipLayer = document.createElement("div");
  tipLayer.id = "tip-layer";
  tipLayer.setAttribute("role", "tooltip");
  tipLayer.style.display = "none";
  document.body.appendChild(tipLayer);

  let lastPointer = "mouse";
  document.addEventListener("pointerdown", (e) => {
    lastPointer = e.pointerType || "mouse";
    if (tipOwner && !tipOwner.contains(e.target)) hideTip();
  }, true);

  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const el = e.target.closest("[data-tip]");
    if (el && el !== tipOwner) showElementTip(el);
  });
  document.addEventListener("pointerout", (e) => {
    if (e.pointerType !== "mouse" || !tipOwner || tipChart) return;
    if (!tipOwner.contains(e.relatedTarget)) hideTip();
  });

  document.addEventListener("focusin", (e) => {
    const el = e.target.closest && e.target.closest("[data-tip]");
    if (el && el.matches(":focus-visible")) showElementTip(el);
  });
  document.addEventListener("focusout", (e) => {
    if (tipOwner && !tipChart && tipOwner.contains(e.target)) hideTip();
  });

  // Touch: the first tap only shows the card; a second tap goes through.
  document.addEventListener(
    "click",
    (e) => {
      if (e.detail === 0) return; // keyboard
      const kind = e.pointerType || lastPointer;
      if (kind === "mouse") return;
      const el = e.target.closest("[data-tip]");
      if (!el) return;
      if (tipOwner === el) {
        hideTip();
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      showElementTip(el);
    },
    true
  );

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideTip();
  });
  window.addEventListener("scroll", () => hideTip(), true);
  window.addEventListener("resize", () => hideTip());
});

// ---------- What each card says ----------
// Wording only: every number comes from the same helpers the dashboard uses.

const TIPS = {
  total(rows, prev) {
    const comments = rows.filter((r) => r.comment).length;
    return {
      title: "Total Feedback",
      rows: [
        { label: "Responses", value: rows.length },
        { label: "With a written comment", value: comments },
        ...(prev ? [{ label: "Period before", value: prev.rows.length, color: TIP_PREV }] : []),
      ],
      note: tipSentences(prev && tipChange(rows.length, prev.rows.length, "the period before", 0), `${TAP} to read them all.`),
    };
  },

  overall(rows, prev) {
    const now = pooledAverage(rows);
    const before = prev ? pooledAverage(prev.rows) : null;
    return {
      title: "Overall average",
      rows: [
        ...RATING_FIELDS.map((f) => ({ label: f.label, value: tipStars(average(rows, f.key)) })),
        ...(before !== null ? [{ label: "Period before", value: tipStars(before), color: TIP_PREV }] : []),
      ],
      note: tipSentences("The average of every star given in these dates.", tipChange(now, before), `${TAP} to read them.`),
    };
  },

  nps(rows, prev) {
    const { promoters, passives, detractors } = classifyNps(rows);
    const nps = computeNps(rows);
    const before = prev ? computeNps(prev.rows) : null;
    if (!nps) return { title: "Net Promoter Score", note: "Nobody answered the recommend question in these dates." };
    return {
      title: "Net Promoter Score",
      rows: [
        { label: NPS_GROUPS.promoter.label, value: promoters.length, color: TIP_GOOD },
        { label: NPS_GROUPS.passive.label, value: passives.length, color: TIP_MID },
        { label: NPS_GROUPS.detractor.label, value: detractors.length, color: TIP_LOW },
        ...(before ? [{ label: "Period before", value: before.score, color: TIP_PREV }] : []),
      ],
      note: tipSentences(
        `% promoters minus % detractors = ${nps.score}.`,
        tipNpsMeaning(nps.score),
        before && tipChange(nps.score, before.score, "the period before", 0, " points"),
        `${TAP} to read them, lowest first.`
      ),
    };
  },

  csat(rows, prev) {
    const vals = pooledRatingValues(rows);
    const good = vals.filter((v) => v >= 4).length;
    const now = computeCsat(rows);
    const before = prev ? computeCsat(prev.rows) : null;
    if (!now) return { title: "Satisfaction (CSAT)", note: "No star ratings in these dates." };
    return {
      title: "Satisfaction (CSAT)",
      rows: [
        { label: "4–5★ ratings", value: good, color: TIP_GOOD },
        { label: "1–3★ ratings", value: vals.length - good, color: TIP_LOW },
        ...(before ? [{ label: "Period before", value: before.pct + "%", color: TIP_PREV }] : []),
      ],
      note: tipSentences(
        `${good} of ${vals.length} star ratings were 4 or 5.`,
        before && tipChange(now.pct, before.pct, "the period before", 1, " points"),
        `${TAP} to read them, lowest first.`
      ),
    };
  },

  repeat(rows, prev) {
    const n = rows.filter((r) => r.referral_source === "repeat_guest").length;
    const before = prev ? prev.rows.filter((r) => r.referral_source === "repeat_guest").length : null;
    return {
      title: "Repeat Guests",
      rows: [
        { label: "Said they'd stayed before", value: n },
        { label: "Share of responses", value: tipPct(n, rows.length) + "%" },
        ...(before !== null ? [{ label: "Period before", value: before, color: TIP_PREV }] : []),
      ],
      note: "From the “How did you hear about us?” answer on the form.",
    };
  },

  area(rows, prev, field) {
    const counts = [0, 0, 0, 0, 0];
    rows.forEach((r) => {
      const v = r[field.key];
      if (v >= 1 && v <= 5) counts[Math.round(v) - 1]++;
    });
    const total = counts.reduce((a, b) => a + b, 0);
    if (!total) return { title: field.label, note: "Nobody rated this in these dates." };
    const now = average(rows, field.key);
    const before = prev ? average(prev.rows, field.key) : null;
    const low = counts[0] + counts[1];
    return {
      title: field.label,
      rows: [
        { label: "Average", value: tipStars(now) },
        { label: "Ratings", value: total },
        { label: "4–5★", value: tipPct(counts[3] + counts[4], total) + "%", color: TIP_GOOD },
        { label: "1–2★", value: tipPct(low, total) + "%", color: TIP_LOW },
        ...(before !== null ? [{ label: "Period before", value: tipStars(before), color: TIP_PREV }] : []),
      ],
      note: tipSentences(
        tipChange(now, before),
        low ? `${tipPlural(low, "rating was", "ratings were")} 1–2★. ${TAP} to read them, lowest first.` : `No low ratings. ${TAP} to read them.`
      ),
    };
  },

  staff(entry, rank) {
    return {
      title: `${entry.name} · ${entry.department}`,
      rows: [
        { label: "Rank", value: ordinal(rank) },
        { label: "Mentions", value: entry.mentions },
        { label: "Average of those guests", value: tipStars(entry.avgScore) },
      ],
      note: tipSentences(
        "Guests named them on the feedback form.",
        entry.known ? `${TAP} to read those responses.` : "Not on the team list, so their responses can't be filtered."
      ),
    };
  },

  channel(s, total, clickable) {
    const n = s.rows.length;
    const rows = [
      { label: "Responses", value: n, color: TIP_ORANGE },
      { label: "Share of all", value: tipPct(n, total) + "%" },
    ];
    if (n >= CMP_MIN) {
      const avg = pooledAverage(s.rows);
      const nps = computeNps(s.rows);
      if (avg !== null) rows.push({ label: "Average rating", value: tipStars(avg) });
      if (nps) rows.push({ label: "NPS", value: nps.score });
    }
    return {
      title: s.label,
      rows,
      note: tipSentences(
        n && n < CMP_MIN && `Too few to show averages (needs ${CMP_MIN}).`,
        clickable && n && `${TAP} to read them.`
      ),
    };
  },

  driver(d, count) {
    const strength = driverStrength(d.r);
    return {
      title: d.field.label,
      rows: [
        { label: "Link with recommending", value: `${strength.label.replace(" link", "")} (${d.r.toFixed(2)})` },
        { label: "Score now", value: tipStars(d.avg) },
        { label: "Rank by score", value: d.weakRank === 1 ? "weakest" : d.weakRank === count ? "strongest" : `${ordinal(d.weakRank)} weakest of ${count}` },
        { label: "Answers compared", value: d.n },
      ],
      note: tipSentences(`${DRIVER_TAGS[d.tag].label}: ${DRIVER_TAGS[d.tag].help}`, `${TAP} to read its feedback, lowest first.`),
    };
  },

  theme(t, show) {
    return {
      title: t.theme.label,
      rows: [
        { label: "Mentions", value: t.n },
        { label: "Unhappy guests", value: t.unhappy, color: TIP_LOW },
        { label: "Happy guests", value: t.n - t.unhappy, color: TIP_GOOD },
        ...(t.before !== null ? [{ label: "Period before", value: t.before, color: TIP_PREV }] : []),
      ],
      note: tipSentences(
        t.n ? `${tipPct(t.unhappy, t.n)}% of these guests were unhappy.` : "No mentions in these dates.",
        t.n && `${TAP} to read the newest ${Math.min(show, t.n)}.`
      ),
    };
  },

  // A branch or room category: every area, best first.
  place(title, rows, chartedKey, chartedColor, extraNote) {
    const rated = RATING_FIELDS.map((f) => ({ f, v: average(rows, f.key) }))
      .filter((a) => a.v !== null)
      .sort((a, b) => b.v - a.v);
    const best = rated[0];
    const worst = rated[rated.length - 1];
    return {
      title,
      rows: rated.map((a) => ({ label: a.f.label, value: tipStars(a.v), color: a.f.key === chartedKey ? chartedColor : null })),
      note: tipSentences(
        best && worst && best.v !== worst.v && `Strongest: ${best.f.label}. Weakest: ${worst.f.label}.`,
        rows.length < CMP_MIN && `Only ${tipPlural(rows.length, "response")}, so these can swing a lot.`,
        extraNote
      ),
    };
  },
};
