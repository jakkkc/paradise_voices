// ==========================================================
// Paradise Voices - dashboard-help.js
// "How is this worked out?" explanations. Any element with
// data-help="key" gets an ⓘ button; tapping it opens a panel under it
// that says what the section shows, where the data comes from and how
// each number is calculated. Works the same with mouse, finger and
// keyboard. The PDF report gets the same text as an appendix.
// Loaded last. The text below is plain HTML and can be edited freely.
// ==========================================================

// scope says which filters apply, for the "Right now" line:
//   period   = branch and dates
//   dates    = dates only (both branches)
//   branch   = branch only (every date)
//   nps      = branch and dates, guests who answered the recommend question
const HELP = {
  periodCards: {
    title: "Selected Period",
    scope: "period",
    shows: "The headline numbers for the branch and dates chosen at the top.",
    from: "Every feedback response in the chosen branch and dates: the star ratings (1–5) for the seven areas, the 0–10 “would you recommend us” answer, and “how did you hear about us”.",
    how: `<ul>
      <li><b>Total Feedback</b>: how many responses there are.</li>
      <li><b>Overall Avg</b>: every star given in every area, all added up and divided by how many stars were given. Areas a guest skipped don't count. <i>Example: guest A gives 5, 4 and 4, guest B gives 3 → (5+4+4+3) ÷ 4 = 4.0.</i></li>
      <li><b>NPS</b>: of guests who answered the recommend question, the % who gave 9–10 (promoters) minus the % who gave 0–6 (detractors). 7–8 (passives) only count in the total. Runs from −100 to 100. <i>Example: 10 answers, 6 promoters, 3 passives, 1 detractor → 60% − 10% = 50.</i></li>
      <li><b>CSAT</b>: the share of all star ratings that are 4★ or 5★.</li>
      <li><b>Repeat Guests</b>: responses where the guest said they had stayed before.</li>
      <li><b>▲ / ▼ line</b>: the same number for the period just before: last 7 days vs the 7 days before; last 30 vs the 30 before; this month vs the same days of last month; a custom range vs the same number of days before it. “All time” has nothing before it, so no change is shown. “no earlier data” means there were no responses then.</li>
    </ul>`,
    careful: "A small number of responses can swing these a lot. Check Total Feedback first.",
  },
  categoryRatings: {
    title: "Category Ratings",
    scope: "period",
    shows: "The average star rating for each of the seven areas on its own.",
    from: "The 1–5 star answer for each area, in the chosen branch and dates.",
    how: "For each area: add up its stars and divide by how many guests rated it. The ▲ / ▼ line compares with the period just before (see Selected Period). Tap a card to read that area's lowest-rated feedback.",
    careful: "Guests can skip an area, so each area may be based on a different number of answers.",
  },
  starSpread: {
    title: "Spread of Stars",
    scope: "period",
    shows: "For each area, what share of guests gave 1, 2, 3, 4 and 5 stars. An average of 4.0 can hide a lot of 1★ ratings, and this shows it.",
    from: "The 1–5 star answer for each area, in the chosen branch and dates.",
    how: "For each area: count the 1★, 2★, 3★, 4★ and 5★ answers and turn each into a share of that area's answers (so each bar adds up to 100%). Shares under 8% aren't labelled inside the bar, but show when you hover or tap. The line above names the area with the biggest share of 1–2★, among areas with at least 5 answers. Tap a colour to read those responses (1–2★ opens “under 3”, 3★ opens “3 to under 4”, 4–5★ opens “4 and above”).",
    careful: "Areas with no answers in the period are left out.",
  },
  drivers: {
    title: "What Drives NPS",
    scope: "nps",
    shows: "Which part of the stay has the biggest effect on whether guests recommend you.",
    from: "For each area, two answers from the same guest: the star rating for that area (1–5) and their “would you recommend us” answer (0–10). Only responses in the chosen branch and dates that have both are used.",
    how: `<p>For each area it checks whether those two answers go up and down together across all guests:</p>
      <table class="help-example">
        <tr><th>Guest</th><th>Housekeeping</th><th>Recommend</th></tr>
        <tr><td>A</td><td>2★</td><td>3</td></tr>
        <tr><td>B</td><td>3★</td><td>5</td></tr>
        <tr><td>C</td><td>5★</td><td>10</td></tr>
        <tr><td>D</td><td>4★</td><td>8</td></tr>
      </table>
      <p>Low Housekeeping comes with a low recommend score and high with high, so they move together: a long bar, <b>Strong link</b>. If Wifi scores went up and down with no pattern in the recommend scores, the bar would be short: <b>No clear link</b>.</p>
      <p>The number behind the bar is a correlation, from 0 (no pattern) to 1 (always move exactly together). Hover or tap the bar to see it. <b>Strong link</b> 0.5+, <b>Some link</b> 0.3–0.5, <b>Weak link</b> 0.1–0.3, <b>No clear link</b> under 0.1.</p>
      <p><b>Fix first</b>: links more strongly than most areas and sits in the weaker half by score. <b>Keep it up</b>: links strongly and sits in the stronger half. <b>Lower priority</b>: weaker link. Tap a row to read that area's lowest-rated feedback.</p>`,
    careful: "Needs at least 30 responses with both answers. An area is left out if it has fewer than 10 answers, or if almost everyone gave it the same score (nothing to compare). It shows a link, not proof that one causes the other.",
  },
  allTime: {
    title: "All-Time Overall Experience",
    scope: "branch",
    shows: "How guests have rated you since the very first response.",
    from: "Every response ever received for the branch chosen at the top. The date filter is ignored.",
    how: "The big number is the Overall Avg (every star in every area, added up and divided by how many stars were given). By Branch and By Room Category use the same sum for just those responses. The number in brackets is how many responses.",
    careful: "Responses for rooms with no category show as “Unknown”.",
  },
  summaryLines: {
    title: "Comparison lines",
    scope: "period",
    shows: "Short comparisons, each with a link to the full view on the Compare tab.",
    from: "The chosen branch and dates, except “Best month / weakest”, which always looks at the last 12 months.",
    how: `<ul>
      <li><b>Best month / weakest</b>: the Overall Avg of each of the last 12 months; highest and lowest.</li>
      <li><b>Weekends vs weekdays</b>: Overall Avg of Saturday–Sunday responses vs Monday–Friday.</li>
      <li><b>Repeat vs first-time</b>: guests who said they'd stayed before vs everyone else.</li>
      <li><b>Overall by method</b>: Overall Avg for each way feedback was collected.</li>
      <li><b>Weakest room</b>: the room with the lowest Overall Avg.</li>
    </ul>`,
    careful: "Any group with fewer than 5 responses is left out, and a line is hidden when there's nothing to compare.",
  },
  ratingTrend: {
    title: "Rating Trend",
    scope: "period",
    shows: "How the average rating has moved over time.",
    from: "The star ratings in the chosen branch and dates, placed on the day each response was sent (in your own time zone).",
    how: `<ul>
      <li>Each point is the Overall Avg (all stars ÷ number of stars) of the responses in that day, week (Monday to Sunday) or month. Days with no responses are gaps.</li>
      <li><b>Day / Week / Month</b> is picked for you from the length of the dates (up to about 6 weeks: days; up to about 7 months: weeks; longer: months) until you choose.</li>
      <li><b>Rating lines</b>: each area's own average instead of the overall one.</li>
      <li><b>Compare with previous period</b>: the period just before (see Selected Period) is moved forward onto the same dates and drawn dashed, so day 1 sits on day 1. Hover or tap to see its real date.</li>
      <li><b>One line per branch</b>: the same sums for each branch separately.</li>
      <li>The scale fits the lines so they sit mid-chart, and may run a little past 5★ (unlabelled) so a line at 5 isn't cut off.</li>
    </ul>`,
    careful: "A point from one or two responses can jump; hover or tap a point to see how many responses it's based on.",
  },
  volume: {
    title: "Feedback Volume",
    scope: "period",
    shows: "How many responses came in per day, week or month.",
    from: "Every response in the chosen branch and dates, placed on the day it was sent.",
    how: "Each bar is a count of responses, grouped the same way as the Rating Trend. With “Compare with previous period” on, lighter bars show the period before on matching dates; with “One line per branch” on, each branch has its own bar.",
    careful: "Paper forms are placed on the date written on the paper, not the day reception typed them in.",
  },
  npsBreakdown: {
    title: "NPS Breakdown",
    scope: "nps",
    shows: "How guests answered “how likely are you to recommend us?” (0–10).",
    from: "The recommend answer from every response in the chosen branch and dates that answered it.",
    how: "Promoters gave 9–10, passives 7–8, detractors 0–6. The middle number is NPS: % promoters minus % detractors (−100 to 100). The ▲ / ▼ line compares with the period just before. Tap a colour to read those guests' feedback.",
    careful: "Responses that skipped the question aren't counted at all.",
  },
  npsTrend: {
    title: "NPS Trend",
    scope: "nps",
    shows: "How NPS has moved over time.",
    from: "The recommend answer (0–10), placed on the day each response was sent.",
    how: "Each point is NPS (% 9–10 minus % 0–6) for the responses in that day, week or month, with the same Day / Week / Month, previous period and branch options as the Rating Trend. Bands in the line above: below 0 needs work, 0–29 good, 30–69 great, 70+ excellent.",
    careful: "NPS from a handful of answers swings a lot (one detractor out of three is −33). Hover or tap a point to see how many answers it's based on.",
  },
  branchComparison: {
    title: "Branch Comparison",
    scope: "dates",
    shows: "Cottages (HPC) and Tuuti (HPT) side by side, area by area.",
    from: "The star ratings from both branches for the chosen dates. The branch filter is ignored here, so both always show.",
    how: "For each area: each branch's average stars. The line above counts in how many areas each branch is ahead (ties don't count) and names the biggest gap. A missing bar means that branch had no ratings for that area. Tap a bar to read that branch's lowest-rated feedback for that area.",
    careful: "If a branch has fewer than 5 responses the line warns you, as its averages can swing a lot.",
  },
  roomCategory: {
    title: "Room Category Performance",
    scope: "period",
    shows: "Which room categories guests rate highest and lowest.",
    from: "Each response belongs to the category of the room it was given for. Chosen branch and dates.",
    how: "For each category: the Overall Avg of its responses (all stars ÷ number of stars), sorted weakest first. The number in brackets is how many responses. Tap a bar to read that category's lowest-rated feedback.",
    careful: "Categories with fewer than 5 responses are grey, marked “(few)” and placed last, as they can't be trusted yet. Responses without a room show as “Unknown”.",
  },
  busyTimes: {
    title: "Busy Times",
    scope: "period",
    shows: "Which days of the week and hours of the day feedback comes in, and how those guests rate you.",
    from: "The time each response was sent, in your own time zone, in the chosen branch and dates.",
    how: "Bars count the responses on each day (Mon–Sun) or in each hour (only hours with responses are shown). The line is the Overall Avg for that day or hour. The line above names the busiest day and hour and the best-rated day.",
    careful: "The rating line only shows where there are at least 5 responses. Paper forms are left out of the hours because the paper only has a date, so they are stored at midday; they still count in the days (using the date written on the paper).",
  },
  leaderboard: {
    title: "Staff Leaderboard",
    scope: "period",
    shows: "Which staff guests mention most on the feedback form.",
    from: "The staff each guest named on their form, in the chosen branch and dates.",
    how: "Staff are ranked by how many responses named them (top 10). The ★ avg is worked out per response first (that guest's average across the areas they rated), then averaged across every response that named the person. Tap a name to read those responses.",
    careful: "Being named a lot usually means good service, but check the average: a name can come up in complaints too. “Unknown” means the staff member has since been removed.",
  },
  referral: {
    title: "How Guests Heard About Us",
    scope: "period",
    shows: "Where guests found you, and how happy each group is.",
    from: "The guest's answer to “how did you hear about us” (online, referral, repeat guest, other), in the chosen branch and dates.",
    how: "The bar and number count the responses in each group, with their share of the total. Under each name: that group's Overall Avg and NPS. “▼ lowest” marks the group with the lowest average.",
    careful: "Groups with fewer than 5 responses show “few responses” instead of an average.",
  },
  source: {
    title: "How Feedback Was Collected",
    scope: "period",
    shows: "How responses reached you (reception tablet, room QR code, reception QR code or paper), and how happy each group is.",
    from: "How each response was submitted, in the chosen branch and dates. Paper forms are the ones reception typed in.",
    how: "The bar and number count the responses collected each way, with their share of the total. Under each name: that group's Overall Avg and NPS. “▼ lowest” marks the lowest average. Tap a row to read those responses.",
    careful: "Responses from before this was recorded count as reception tablet. Groups with fewer than 5 responses show “few responses”.",
  },
  compare: {
    title: "Compare",
    scope: "period",
    shows: "Side-by-side groups: two date ranges, month by month, day of week, room, how it was collected, or repeat vs first-time guests.",
    from: "The chosen branch always applies. Day of week, room, collection method and guest type use the chosen dates; two date ranges uses its own two ranges; month by month always shows the last 12 months.",
    how: "Each row is a group, with its number of responses, Overall Avg, NPS, CSAT and each area's average (the same sums as the Overview). ▲ marks the best and ▼ the weakest value in each column. In “two date ranges” the change column is A minus B. The chart shows one measure across the groups.",
    careful: "Groups with fewer than 5 responses are greyed and never marked best or weakest.",
  },
  themes: {
    title: "Comment Themes",
    scope: "period",
    shows: "What guests write about most (hot water, wifi, noise, food…), and whether it's unhappy or happy guests saying it.",
    from: "The written comments in the chosen branch and dates. Responses without a comment aren't counted.",
    how: `<ul>
      <li>Each theme has a list of keywords (English and some Swahili). A comment counts for a theme if it contains any of them; <i>“clean”</i> also finds <i>“cleaning”</i> and <i>“cleanliness”</i>. One comment can count for several themes.</li>
      <li><b>Mentions</b>: how many comments matched. The ▲ / ▼ compares with the period just before (see Selected Period); it isn't coloured, because more mentions can be praise or complaints.</li>
      <li><b>Unhappy · happy</b>: split by that guest's own scores, not the words. Unhappy means any area got 3★ or less or the recommend answer was 0–6 (the same rule as Needs Attention); everyone else is happy. The red part of the bar is unhappy, green is happy.</li>
      <li>Themes are sorted by unhappy guests first. Tap a theme to read its newest ${THEME_SHOW} comments, with the matching words highlighted.</li>
    </ul>`,
    careful: "Keyword matching is simple: it can miss misspellings and slang, and can't tell “not clean” from “clean”. That's why happy/unhappy comes from the scores. The summary under the title says how many comments matched a theme; the keyword lists are at the top of js/dashboard-themes.js and can be extended.",
  },
  needsAttention: {
    title: "Needs Attention",
    scope: "period",
    shows: "Comments from unhappy guests that nobody has resolved yet.",
    from: "Responses in the chosen branch and dates that have a written comment.",
    how: "A response needs attention if any area got 3★ or less, or the recommend answer was 0–6, and management hasn't marked it resolved. The newest 20 are shown; the low scores are highlighted.",
    careful: "The red count on the Feedback button and the banner on Overview count every unresolved low-scoring response ever, for both branches, with or without a comment, so they can be higher than this list.",
  },
  detractors: {
    title: "Detractors",
    scope: "nps",
    shows: "Every guest who answered 0–6 to “would you recommend us”.",
    from: "Responses in the chosen branch and dates, with or without a comment.",
    how: "All responses with a recommend answer of 6 or below, newest first.",
    careful: "This includes guests who left no comment, so it can be longer than Needs Attention.",
  },
  bestFeedback: {
    title: "Best Feedback",
    scope: "period",
    shows: "Comments from guests who had nothing to complain about.",
    from: "Responses in the chosen branch and dates that have a written comment.",
    how: "Comments where no area got 3★ or less and the recommend answer (if given) was 7 or more. The newest 20 are shown.",
    careful: "A short “thanks” with high scores counts too, so this isn't only glowing reviews.",
  },
  resolved: {
    title: "Resolved",
    scope: "period",
    shows: "Flagged comments that management has dealt with.",
    from: "Responses in the chosen branch and dates that were marked resolved.",
    how: "Shown with the note left when resolving, most recently resolved first (newest 20).",
    careful: "Reopening an item moves it back to Needs Attention.",
  },
};

// ---------- The "Right now" line ----------

function helpFilterLabels() {
  const branchSel = document.getElementById("branch-filter");
  const branch = branchSel.options[branchSel.selectedIndex]?.textContent || "All branches";
  const dateSel = document.getElementById("date-filter");
  let dates = dateSel.options[dateSel.selectedIndex]?.textContent || "";
  if (dateSel.value === "custom") {
    const f = document.getElementById("date-from").value;
    const t = document.getElementById("date-to").value;
    dates = `${f || "start"} to ${t || "today"}`;
  }
  return { branch, dates };
}

function helpNowLine(scope) {
  if (typeof mgmtState === "undefined" || !mgmtState.feedback.length) return "";
  const { branch, dates } = helpFilterLabels();
  const n = (rows) => `${rows.length} response${rows.length === 1 ? "" : "s"}`;
  if (scope === "dates") return `Right now: ${n(dateOnlyFilteredRows())} across both branches · ${dates} (branch filter ignored)`;
  if (scope === "branch") return `Right now: ${n(branchFilteredRows())} ever · ${branch} (date filter ignored)`;
  const rows = periodFilteredRows();
  if (scope === "nps") {
    const answered = rows.filter((r) => r.nps !== null && r.nps !== undefined).length;
    return `Right now: ${n(rows)}, ${answered} answered the recommend question · ${branch} · ${dates}`;
  }
  return `Right now: ${n(rows)} · ${branch} · ${dates}`;
}

// ---------- Panels ----------

let helpPanelCount = 0;

function helpBodyHtml(h) {
  return `
    <p><b>What it shows.</b> ${h.shows}</p>
    <p><b>Where the data comes from.</b> ${h.from}</p>
    <div class="help-how"><b>How it's worked out.</b> ${h.how}</div>
    ${h.careful ? `<p><b>Watch out for.</b> ${h.careful}</p>` : ""}`;
}

function helpPanelFor(target) {
  const next = target.nextElementSibling;
  return next && next.classList.contains("help-panel") && next.dataset.for === target.dataset.help ? next : null;
}

function openHelp(target, btn) {
  const key = target.dataset.help;
  const h = HELP[key];
  let panel = helpPanelFor(target);
  if (panel) {
    panel.remove();
    btn.setAttribute("aria-expanded", "false");
    return;
  }
  panel = document.createElement("div");
  panel.className = "help-panel";
  panel.dataset.for = key;
  panel.id = `help-panel-${key}-${++helpPanelCount}`; // a key can appear twice (comparison lines)
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", `How ${h.title} is worked out`);
  panel.innerHTML = `
    <button type="button" class="help-close" aria-label="Close explanation">✕</button>
    <div class="help-panel-title">How “${h.title}” is worked out</div>
    ${helpBodyHtml(h)}
    <p class="help-hover">${TAP === "Tap" ? "Tap" : "Hover over"} any bar, point, card or row for its exact numbers.</p>
    <p class="help-now"></p>`;
  panel.querySelector(".help-now").textContent = helpNowLine(h.scope);
  panel.querySelector(".help-close").addEventListener("click", () => {
    panel.remove();
    target.querySelector(".help-btn")?.setAttribute("aria-expanded", "false");
    target.querySelector(".help-btn")?.focus();
  });
  target.insertAdjacentElement("afterend", panel);
  btn.setAttribute("aria-expanded", "true");
  btn.setAttribute("aria-controls", panel.id);
}

// Adds the ⓘ to every [data-help] that lacks one. Titles that are rewritten
// on each render lose it, so this runs again whenever the page changes.
function decorateHelp() {
  document.querySelectorAll("[data-help]").forEach((target) => {
    const h = HELP[target.dataset.help];
    if (!h) return;
    if (!target.querySelector(":scope > .help-btn")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "help-btn";
      btn.textContent = "i";
      btn.title = `How is “${h.title}” worked out?`;
      btn.setAttribute("aria-label", `How is ${h.title} worked out?`);
      btn.setAttribute("aria-expanded", helpPanelFor(target) ? "true" : "false");
      btn.addEventListener("click", (e) => {
        e.stopPropagation(); // the heading itself may be clickable
        openHelp(target, btn);
      });
      target.appendChild(btn);
    }
    // Keep the "Right now" line of an open panel up to date.
    const panel = helpPanelFor(target);
    if (panel) {
      const line = helpNowLine(h.scope);
      const el = panel.querySelector(".help-now");
      if (el.textContent !== line) el.textContent = line;
    }
  });
}

// ---------- PDF ----------

// "How these numbers are worked out" for the printed report.
function helpReportHtml(keys) {
  return `
    <div class="report-block help-appendix">
      <div class="report-section-title">How these numbers are worked out</div>
      ${keys
        .filter((k) => HELP[k])
        .map((k) => `<div class="help-appendix-item"><div class="help-panel-title">${HELP[k].title}</div>${helpBodyHtml(HELP[k])}</div>`)
        .join("")}
    </div>`;
}

document.addEventListener("DOMContentLoaded", () => {
  decorateHelp();
  const view = document.getElementById("view-dashboard");
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      decorateHelp();
    });
  }).observe(view, { childList: true, subtree: true });
});
