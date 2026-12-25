// ==========================================================
// Paradise Voices - occasions.js
// Dresses the guest screens and the voucher page for special days.
// To add a day, add an entry to OCCASIONS. Preview any of them with
// ?theme=valentine (or another key below); ?theme=none turns it off.
// ==========================================================

// ---------- Drawings ----------

// Things that hang from the garland. Each hangs from (0,0) on the string.
const HANG = {
  bulb: (c) => `<path d="M-3-1h6v5h-6z" fill="#432A17"/><ellipse cy="10" rx="5" ry="7" fill="${c}"/>`,
  flag: (c) => `<path d="M-9-1h18L0 16z" fill="${c}"/>`,
  star: (c) => `<path d="M0 0l2.6 5.8 6.4.7-4.8 4.2 1.4 6.3L0 13.7-5.6 17l1.4-6.3L-9 6.5l6.4-.7z" fill="${c}"/>`,
  heart: (c) => `<path d="M0 17C-13 8-9-1-4.5-1-2-1 0 1 0 3 0 1 2-1 4.5-1 9-1 13 8 0 17z" fill="${c}"/>`,
  egg: (c) =>
    `<path d="M0 0C4.5 0 7 7 7 11A7 7 0 0 1-7 11C-7 7-4.5 0 0 0z" fill="${c}"/><path d="M-6.5 10l3.25 3L0 10l3.25 3 3.25-3" fill="none" stroke="#FFFDFB" stroke-width="1.6"/>`,
  flower: (c) =>
    `<g fill="${c}"><circle cy="4" r="4"/><circle cx="4.8" cy="7.5" r="4"/><circle cx="3" cy="13" r="4"/><circle cx="-3" cy="13" r="4"/><circle cx="-4.8" cy="7.5" r="4"/></g><circle cy="9" r="3" fill="#E0A94A"/>`,
  moon: (c) => `<path d="M5 0A8.5 8.5 0 1 0 5 16A9 9 0 0 1 5 0z" fill="${c}"/>`,
  // A pennant with the bands of the Kenyan flag.
  kenya: () =>
    '<path d="M-10-1h20L0 21z" fill="#2F6B3F"/><path d="M-10-1h20L4.5 11h-9z" fill="#FFFDFB"/><path d="M-10-1h20L5 10H-5z" fill="#A8322B"/><path d="M-10-1h20L7.7 4H-7.7z" fill="#FFFDFB"/><path d="M-10-1h20L8.2 3H-8.2z" fill="#1E1712"/>',
};

// Things that drift behind the card, in the colour they are given.
const PIECE = {
  snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.4 10.4l3.4-.9-.9-3.4M20.6 13.6l-3.4.9.9 3.4M20.6 10.4l-3.4-.9.9-3.4M3.4 13.6l3.4.9-.9 3.4"/></svg>',
  confetti: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="8" y="3" width="8" height="18" rx="2"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21C-3 11 3 3 7.5 3 10 3 12 5 12 7c0-2 2-4 4.5-4C21 3 27 11 12 21z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3 6.7 7.3.8-5.5 4.9 1.6 7.2L12 17.9l-6.4 3.7 1.6-7.2L1.7 9.5 9 8.7z"/></svg>',
  petal: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c7 6 7 14 0 20C5 16 5 8 12 2z"/></svg>',
  flower:
    '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="6" r="4.5"/><circle cx="17.7" cy="10.2" r="4.5"/><circle cx="15.5" cy="17" r="4.5"/><circle cx="8.5" cy="17" r="4.5"/><circle cx="6.3" cy="10.2" r="4.5"/></svg>',
};

// ---------- Dates that move ----------

// "MM-DD" of a day, plus or minus some days.
function occasionDay(year, month, day, plus = 0) {
  return new Date(Date.UTC(year, month - 1, day + plus)).toISOString().slice(5, 10);
}

// The nth Sunday of a month, as a day number.
function nthSunday(year, month, n) {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((7 - firstWeekday) % 7) + (n - 1) * 7;
}

// Easter Sunday (Western churches) as [month, day].
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return [Math.floor(f / 31), (f % 31) + 1];
}

// EDIT ME each year: Idd-ul-Fitr follows the moon, so set the first and last
// day to show once it is announced. A year that is missing shows nothing.
const IDD_DATES = {
  2027: ["03-10", "03-11"], // expected, not yet confirmed
};

// ---------- The calendar ----------

// days(year) gives the first and last day as "MM-DD", both included; it may run
// over the new year. hang: five things on the garland as [drawing, colour, glow].
// If two overlap, the first in this list wins.
const KENYA_LOOK = {
  hang: [["kenya"], ["star", "#D99A3A", "#FFCB6B"], ["kenya"], ["star", "#D99A3A", "#FFCB6B"], ["kenya"]],
  piece: "confetti",
  colors: ["#5B524B", "#C9685F", "#7FA98A"],
};

const OCCASIONS = [
  {
    key: "christmas",
    days: () => ["12-18", "12-26"],
    welcome: "Merry Christmas from all of us",
    thanks: "Merry Christmas! We hope to see you again soon.",
    hang: [
      ["bulb", "#B23A2E", "#F0705F"],
      ["bulb", "#D99A3A", "#FFCB6B"],
      ["bulb", "#4F7A5B", "#7DB78C"],
      ["bulb", "#B23A2E", "#F0705F"],
      ["bulb", "#D99A3A", "#FFCB6B"],
    ],
    piece: "snow",
    colors: ["#D3AE98"],
  },
  {
    key: "newyear",
    days: () => ["12-31", "01-02"],
    welcome: "Happy New Year from all of us",
    thanks: "Happy New Year! We hope to see you again soon.",
    hang: [["flag", "#B76542"], ["star", "#D99A3A", "#FFCB6B"], ["flag", "#432A17"], ["star", "#D99A3A", "#FFCB6B"], ["flag", "#B76542"]],
    piece: "confetti",
    colors: ["#E0AC55", "#E0AC55", "#C98666", "#8FAE97"],
  },
  {
    key: "idd",
    days: (year) => IDD_DATES[year],
    welcome: "Idd Mubarak from all of us",
    thanks: "Idd Mubarak! We hope to see you again soon.",
    hang: [["star", "#D99A3A", "#FFCB6B"], ["moon", "#4F7A5B", "#7DB78C"], ["star", "#D99A3A", "#FFCB6B"], ["moon", "#4F7A5B", "#7DB78C"], ["star", "#D99A3A", "#FFCB6B"]],
    piece: "star",
    colors: ["#E3BE7E", "#A9C4AF"],
  },
  {
    key: "valentine",
    days: () => ["02-12", "02-14"],
    welcome: "Happy Valentine's from all of us",
    thanks: "Happy Valentine's! We hope to see you again soon.",
    hang: [["heart", "#B23A2E", "#E8695C"], ["heart", "#DE9A92", "#F3B9B2"], ["heart", "#B23A2E", "#E8695C"], ["heart", "#DE9A92", "#F3B9B2"], ["heart", "#B76542", "#E08F6C"]],
    piece: "heart",
    colors: ["#E3AAA2", "#D58B80", "#EBC6B8"],
    rise: true,
    spin: 24,
  },
  {
    key: "easter", // Good Friday to Easter Monday
    days: (year) => {
      const [month, day] = easterSunday(year);
      return [occasionDay(year, month, day, -2), occasionDay(year, month, day, 1)];
    },
    welcome: "Happy Easter from all of us",
    thanks: "Happy Easter! We hope to see you again soon.",
    hang: [["egg", "#B76542"], ["flower", "#EBC6B8"], ["egg", "#6F9A7C"], ["flower", "#EBC6B8"], ["egg", "#D99A3A"]],
    piece: "flower",
    colors: ["#E8C9B8", "#E9CF9E", "#BFD3C3"],
  },
  {
    key: "mothersday", // second Sunday of May, and the Saturday before
    days: (year) => {
      const day = nthSunday(year, 5, 2);
      return [occasionDay(year, 5, day, -1), occasionDay(year, 5, day)];
    },
    welcome: "Happy Mother's Day to every mum",
    thanks: "Happy Mother's Day! We hope to see you again soon.",
    hang: [["flower", "#C9685F"], ["flower", "#E3AAA2"], ["flower", "#B76542"], ["flower", "#E3AAA2"], ["flower", "#C9685F"]],
    piece: "petal",
    colors: ["#E3AAA2", "#EBC6B8", "#D9A08A"],
  },
  {
    key: "madaraka",
    days: () => ["06-01", "06-01"],
    welcome: "Happy Madaraka Day from all of us",
    thanks: "Happy Madaraka Day! We hope to see you again soon.",
    ...KENYA_LOOK,
  },
  {
    key: "fathersday", // third Sunday of June, and the Saturday before
    days: (year) => {
      const day = nthSunday(year, 6, 3);
      return [occasionDay(year, 6, day, -1), occasionDay(year, 6, day)];
    },
    welcome: "Happy Father's Day to every dad",
    thanks: "Happy Father's Day! We hope to see you again soon.",
    hang: [["flag", "#432A17"], ["flag", "#B76542"], ["star", "#D99A3A", "#FFCB6B"], ["flag", "#4F7A5B"], ["flag", "#B76542"]],
    piece: "star",
    colors: ["#D9B08F", "#E3BE7E", "#B9A698"],
  },
  {
    key: "mashujaa",
    days: () => ["10-20", "10-20"],
    welcome: "Happy Mashujaa Day from all of us",
    thanks: "Happy Mashujaa Day! We hope to see you again soon.",
    ...KENYA_LOOK,
  },
  {
    key: "jamhuri",
    days: () => ["12-12", "12-12"],
    welcome: "Happy Jamhuri Day from all of us",
    thanks: "Happy Jamhuri Day! We hope to see you again soon.",
    ...KENYA_LOOK,
  },
];

// Which guest screens are decorated. Rating screens only get the header
// garland, so nothing distracts from the scores. Screens not listed here
// (PIN, reception desks) stay plain.
const OCCASION_FULL = ["view-welcome", "view-thankyou"];
const OCCASION_QUIET = ["view-ratings", "view-recommend", "view-mentions", "view-comments", "view-review-prompt"];

// Today in Kenya, whatever the phone's own time zone.
function occasionToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type).value;
  return { year: Number(get("year")), day: `${get("month")}-${get("day")}` };
}

function currentOccasion(now) {
  const preview = new URLSearchParams(window.location.search).get("theme");
  if (preview) return OCCASIONS.find((o) => o.key === preview) || null;
  const { year, day } = occasionToday(now);
  return (
    OCCASIONS.find((o) => {
      const range = o.days(year);
      if (!range) return false;
      const [from, to] = range;
      return from <= to ? day >= from && day <= to : day >= from || day <= to;
    }) || null
  );
}

// ---------- Drawing ----------

// One 160px stretch of the garland as a repeating background. glow: which
// lights are lit in this layer (0 = the odd ones, 1 = the even ones).
function garlandImage(hang, glow) {
  const items = hang.map(([shape, color, glowColor], i) => {
    const t = 0.1 + i * 0.2;
    const lit = glow !== undefined;
    if (lit && (!glowColor || i % 2 !== glow)) return "";
    const tilt = Math.round((Math.atan(0.275 * (1 - 2 * t)) * 180) / Math.PI);
    const halo = lit ? `<circle cy="10" r="12" fill="${glowColor}" opacity=".27"/>` : "";
    return `<g transform="translate(${160 * t} ${1 + 44 * t * (1 - t)}) rotate(${tilt})">${halo}${HANG[shape](lit ? glowColor : color)}</g>`;
  });
  const string = glow === undefined ? '<path d="M0 1Q80 23 160 1" fill="none" stroke="#432A17" stroke-width="1.6"/>' : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40">${string}${items.join("")}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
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
  const sky = occasionLayer(`occ-sky${occasion.rise ? " occ-rise" : ""}`, main);
  sky.style.setProperty("--spin", `${occasion.spin || 260}deg`);
  for (let i = 0; i < 16; i++) {
    const piece = document.createElement("span");
    // Spread evenly but not in rows.
    piece.style.cssText = `--x:${(i * 37 + 4) % 100}%; --y:${(i * 61 + 8) % 96}%; --size:${10 + ((i * 7) % 12)}px; --time:${16 + ((i * 5) % 12)}s; --delay:-${(i * 11) % 28}s;`;
    piece.style.color = occasion.colors[i % occasion.colors.length];
    piece.innerHTML = PIECE[occasion.piece];
    sky.append(piece);
  }
  const garland = occasionLayer("occ-garland", main);
  garland.style.backgroundImage = garlandImage(occasion.hang);
  garland.style.setProperty("--glow-a", garlandImage(occasion.hang, 0));
  garland.style.setProperty("--glow-b", garlandImage(occasion.hang, 1));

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
