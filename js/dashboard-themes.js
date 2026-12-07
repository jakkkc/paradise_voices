// ==========================================================
// Paradise Voices - dashboard-themes.js
// "Comment Themes" on the Analytics Comments tab: groups written comments
// by what they talk about (hot water, wifi, noise…) using keyword lists,
// counts them, compares with the period before and splits each theme into
// unhappy and happy guests. Tap a theme to read its latest comments.
// ==========================================================

// Each keyword matches at the start of a word, so "clean" also finds
// "cleaning" and "cleanliness". End a keyword with \\b to match the whole
// word only ("fan\\b" finds "fan" but not "fantastic"). Swahili words are
// included where guests are likely to use them. Edit freely.
const COMMENT_THEMES = [
  { key: "water", label: "Hot water & shower", words: ["hot water", "cold water", "warm water", "water pressure", "no water", "shower", "geyser", "heater", "maji"] },
  { key: "wifi", label: "Wifi & internet", words: ["wifi", "wi-fi", "wi fi", "internet", "network", "signal", "connection", "connectivity"] },
  { key: "clean", label: "Cleanliness", words: ["clean", "dirt", "dust", "smell", "stain", "filth", "mould", "mold", "hygien", "chafu", "usafi"] },
  { key: "noise", label: "Noise", words: ["nois", "loud", "music", "quiet", "disturb", "kelele"] },
  { key: "bed", label: "Bed & sleep", words: ["bed\\b", "beds\\b", "bedding", "mattress", "pillow", "sheet", "blanket", "sleep", "kitanda"] },
  { key: "food", label: "Food & drinks", words: ["food", "breakfast", "lunch", "dinner", "meal", "menu", "chef", "restaurant", "drink", "coffee", "tea\\b", "chakula"] },
  { key: "staff", label: "Staff & service", words: ["staff", "service", "friendly", "rude", "helpful", "welcom", "hospitab", "hospitality", "reception", "waiter", "waitress", "polite", "attitude", "karibu"] },
  { key: "fittings", label: "Repairs & fittings", words: ["broken", "not working", "repair", "fix", "tv\\b", "television", "toilet", "flush", "sink", "tap\\b", "taps\\b", "fan\\b", "air con", "aircon", "socket", "bulb", "light", "door", "lock", "leak"] },
  { key: "power", label: "Power & electricity", words: ["power", "electric", "blackout", "outage", "generator", "stima"] },
  { key: "insects", label: "Mosquitoes & insects", words: ["mosquito", "insect", "bug", "cockroach", "ants\\b", "flies\\b", "bedbug", "net\\b", "nets\\b"] },
  { key: "value", label: "Price & value", words: ["price", "expensive", "cheap", "value", "cost", "overpriced", "afford", "bei\\b", "ghali"] },
  { key: "waiting", label: "Check-in & waiting", words: ["check in\\b", "check-in\\b", "checkin\\b", "check out\\b", "check-out\\b", "checkout\\b", "wait\\b", "waited", "waiting", "slow", "delay", "late\\b", "queue"] },
  { key: "grounds", label: "Grounds, views & location", words: ["garden", "compound", "view", "location", "parking", "security", "road", "pool", "scenery", "environment", "mazingira"] },
];

const THEME_SHOW = 5; // comments shown when a theme is opened

function themeRegex(words) {
  const parts = words.map((w) => {
    const whole = w.endsWith("\\b");
    const text = (whole ? w.slice(0, -2) : w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[ -]/g, "[ -]?");
    return text + (whole ? "\\b" : "");
  });
  return new RegExp(`\\b(?:${parts.join("|")})`, "i");
}

const THEME_PATTERNS = COMMENT_THEMES.map((t) => ({ ...t, re: themeRegex(t.words) }));

function themesOf(comment) {
  return THEME_PATTERNS.filter((t) => t.re.test(comment)).map((t) => t.key);
}

// An unhappy guest gave any area 3★ or less, or 0–6 to the recommend
// question: the same rule as Needs Attention.
function isUnhappy(row) {
  return getBadTriggers(row).length > 0;
}

function countThemes(rows) {
  const counts = {};
  THEME_PATTERNS.forEach((t) => (counts[t.key] = { rows: [], unhappy: 0 }));
  let matched = 0;
  rows.forEach((r) => {
    if (!r.comment) return;
    const keys = themesOf(r.comment);
    if (keys.length) matched++;
    keys.forEach((k) => {
      counts[k].rows.push(r);
      if (isUnhappy(r)) counts[k].unhappy++;
    });
  });
  return { counts, matched };
}

// The comment with the theme's words highlighted.
function themeHighlight(comment, theme) {
  const re = new RegExp(theme.re.source + "\\w*", "gi");
  let out = "";
  let last = 0;
  comment.replace(re, (m, offset) => {
    out += escHtml(comment.slice(last, offset)) + `<mark>${escHtml(m)}</mark>`;
    last = offset + m.length;
    return m;
  });
  return out + escHtml(comment.slice(last));
}

function themeChange(now, before) {
  if (before === null) return "";
  const d = now - before;
  if (d === 0) return `<span class="theme-change">same as before</span>`;
  // More mentions of a theme is neither good nor bad by itself, so no colour.
  return `<span class="theme-change">${d > 0 ? "▲" : "▼"} ${Math.abs(d)} vs before</span>`;
}

const themeOpen = new Set();

function renderCommentThemes(rows) {
  hideTip(); // its rows are about to be redrawn
  const box = document.getElementById("themes-list");
  const withComments = rows.filter((r) => r.comment);
  const { counts, matched } = countThemes(withComments);
  const prev = previousPeriodRows();
  const prevCounts = prev ? countThemes(prev.rows).counts : null;

  if (!withComments.length) {
    chartSummary("themes-summary", "");
    box.innerHTML = '<p class="empty-note">No written comments in this period.</p>';
    return;
  }

  const themes = THEME_PATTERNS.map((t) => ({
    theme: t,
    n: counts[t.key].rows.length,
    unhappy: counts[t.key].unhappy,
    before: prevCounts ? prevCounts[t.key].rows.length : null,
  }))
    .filter((t) => t.n > 0 || (t.before || 0) > 0)
    .sort((a, b) => b.unhappy - a.unhappy || b.n - a.n);

  // "Most complained about: Hot water & shower (7 unhappy guests, up from 2)."
  const worst = themes.find((t) => t.unhappy > 0);
  const praised = [...themes].filter((t) => t.n - t.unhappy > 0).sort((a, b) => b.n - b.unhappy - (a.n - a.unhappy))[0];
  const parts = [];
  if (worst) {
    let s = `Most complained about: ${worst.theme.label} (${worst.unhappy} unhappy guest${worst.unhappy === 1 ? "" : "s"}`;
    if (prevCounts) s += `, ${worst.before} mention${worst.before === 1 ? "" : "s"} in the period before`;
    parts.push(s + ").");
  }
  if (praised) parts.push(`Most praised: ${praised.theme.label} (${praised.n - praised.unhappy} happy guest${praised.n - praised.unhappy === 1 ? "" : "s"}).`);
  parts.push(`${matched} of ${withComments.length} comments matched a theme.`);
  chartSummary("themes-summary", parts.join(" "));

  const max = Math.max(...themes.map((t) => t.n), 1);
  box.innerHTML = themes.length
    ? `<div class="theme-head" aria-hidden="true"><span>Theme</span><span>Mentions</span><span>Unhappy · happy guests</span></div>` +
      themes
        .map((t) => {
          const happy = t.n - t.unhappy;
          const open = themeOpen.has(t.theme.key);
          const latest = [...counts[t.theme.key].rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, THEME_SHOW);
          return `
        <div class="theme-item${open ? " open" : ""}" data-theme="${t.theme.key}">
          <button type="button" class="theme-row" aria-expanded="${open}" ${t.n ? "" : "disabled"}${tipAttr(TIPS.theme(t, THEME_SHOW))}>
            <span class="theme-name">${escHtml(t.theme.label)}</span>
            <span class="theme-count"><b>${t.n}</b> ${themeChange(t.n, t.before)}</span>
            <span class="theme-split">
              <span class="theme-bar"><span class="theme-bad" style="width:${(t.unhappy / max) * 100}%"></span><span class="theme-good" style="width:${(happy / max) * 100}%"></span></span>
              <span class="theme-split-text">${t.unhappy} · ${happy}</span>
            </span>
          </button>
          ${
            open
              ? `<div class="theme-comments">${latest
                  .map((r) => {
                    const date = new Date(r.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
                    const room = (mgmtState.rooms.find((x) => x.id === r.room_id) || {}).room_number || "Unknown room";
                    const avg = pooledAverage([r]);
                    return `<div class="theme-comment${isUnhappy(r) ? " unhappy" : ""}">
                      <div class="theme-comment-meta">${date} · Room ${escHtml(room)}${avg !== null ? ` · ${fmt1(avg)}★` : ""}${
                      r.nps !== null && r.nps !== undefined ? ` · recommend ${r.nps}/10` : ""
                    }</div>
                      <div>${themeHighlight(r.comment, t.theme)}</div>
                    </div>`;
                  })
                  .join("")}${t.n > THEME_SHOW ? `<p class="theme-more">Showing the newest ${THEME_SHOW} of ${t.n}.</p>` : ""}</div>`
              : ""
          }
        </div>`;
        })
        .join("")
    : '<p class="empty-note">No comments in this period matched a theme.</p>';
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("themes-list").addEventListener("click", (e) => {
    const btn = e.target.closest(".theme-row");
    if (!btn || btn.disabled) return;
    const key = btn.parentElement.dataset.theme;
    if (themeOpen.has(key)) themeOpen.delete(key);
    else themeOpen.add(key);
    renderCommentThemes(periodFilteredRows());
    document.querySelector(`.theme-item[data-theme="${key}"] .theme-row`)?.focus();
  });
});
