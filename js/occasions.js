// ==========================================================
// Paradise Voices - occasions.js
// Dresses the guest screens and the voucher page for special days.
// To add one: add an entry to OCCASIONS and its look in css/occasions.css.
// Preview any day with ?theme=christmas or ?theme=newyear (?theme=none = off).
// ==========================================================

// from/to are "MM-DD", both included. A range may run over the new year.
const OCCASIONS = [
  {
    key: "christmas",
    from: "12-18",
    to: "12-26",
    welcome: "Merry Christmas from all of us",
    thanks: "Merry Christmas! We hope to see you again soon.",
    piece:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.4 10.4l3.4-.9-.9-3.4M20.6 13.6l-3.4.9.9 3.4M20.6 10.4l-3.4-.9.9-3.4M3.4 13.6l3.4.9-.9 3.4"/></svg>',
  },
  {
    key: "newyear",
    from: "12-31",
    to: "01-02",
    welcome: "Happy New Year from all of us",
    thanks: "Happy New Year! We hope to see you again soon.",
    piece: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="8" y="3" width="8" height="18" rx="2"/></svg>',
  },
];

// Which guest screens are decorated. Rating screens only get the header
// garland, so nothing distracts from the scores. Screens not listed here
// (PIN, reception desks) stay plain.
const OCCASION_FULL = ["view-welcome", "view-thankyou"];
const OCCASION_QUIET = ["view-ratings", "view-recommend", "view-mentions", "view-comments", "view-review-prompt"];

// Today in Kenya as "MM-DD", whatever the phone's own time zone.
function occasionToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("month")}-${get("day")}`;
}

function currentOccasion(now) {
  const preview = new URLSearchParams(window.location.search).get("theme");
  if (preview) return OCCASIONS.find((o) => o.key === preview) || null;
  const day = occasionToday(now);
  return (
    OCCASIONS.find((o) => (o.from <= o.to ? day >= o.from && day <= o.to : day >= o.from || day <= o.to)) || null
  );
}

function occasionLayer(className, parent) {
  const el = document.createElement("div");
  el.className = className;
  el.setAttribute("aria-hidden", "true");
  parent.prepend(el);
  return el;
}

function occasionGreeting(viewId, text) {
  const heading = document.querySelector(`#${viewId} h2`);
  if (!heading) return;
  const el = document.createElement("p");
  el.className = "occ-greeting";
  el.textContent = text;
  heading.before(el);
}

// Draws the decorations once; redraws only when the occasion changes, because
// the reception tablet can stay open for days.
function drawOccasion(occasion) {
  const key = occasion ? occasion.key : "";
  if ((document.body.dataset.occasion || "") === key) return;
  document.querySelectorAll(".occ-garland, .occ-sky, .occ-greeting").forEach((el) => el.remove());
  if (!occasion) {
    delete document.body.dataset.occasion;
    return;
  }
  document.body.dataset.occasion = key;

  const main = document.querySelector(".app-main") || document.body;
  const sky = occasionLayer("occ-sky", main);
  for (let i = 0; i < 16; i++) {
    const piece = document.createElement("span");
    // Spread evenly but not in rows.
    piece.style.cssText = `--x:${(i * 37 + 4) % 100}%; --y:${(i * 61 + 8) % 96}%; --size:${10 + ((i * 7) % 12)}px; --time:${16 + ((i * 5) % 12)}s; --delay:-${(i * 11) % 28}s;`;
    piece.innerHTML = occasion.piece;
    sky.append(piece);
  }
  occasionLayer("occ-garland", main);

  occasionGreeting("view-welcome", occasion.welcome);
  occasionGreeting("view-thankyou", occasion.thanks);
}

// Called by showView() in app.js each time the screen changes.
function onGuestScreen(viewId) {
  // On a QR link the guest picks their own room; on the tablet reception does.
  const guestRoom = viewId === "view-room" && typeof guestSelfMode !== "undefined" && guestSelfMode;
  const mode = OCCASION_FULL.includes(viewId) || guestRoom ? "full" : OCCASION_QUIET.includes(viewId) ? "quiet" : "off";
  drawOccasion(mode === "off" ? null : currentOccasion());
  document.body.dataset.occasionMode = mode;
}

// The voucher page is a single guest screen, so it is decorated straight away.
if (document.querySelector(".vc-page")) {
  drawOccasion(currentOccasion());
  document.body.dataset.occasionMode = "full";
}
