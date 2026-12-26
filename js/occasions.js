// ==========================================================
// Paradise Voices - occasions.js
// Dresses the guest screens and the voucher page for special days.
// To add a day, add an entry to OCCASIONS. Preview any of them with
// ?theme=valentine (or another key below); ?theme=none turns it off.
// ==========================================================

// ---------- Drawings ----------

// Shared fills: gold, and round ornaments with a highlight.
const GARLAND_DEFS = (() => {
  const ball = (id, light, mid, dark) =>
    `<radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
  return `<defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6E6B8"/><stop offset=".45" stop-color="#CFA052"/><stop offset="1" stop-color="#8F6427"/></linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".28"/><stop offset=".7" stop-color="#000" stop-opacity=".12"/></linearGradient>
    ${ball("goldBall", "#FFF6DA", "#D5A656", "#84591F")}${ball("wineBall", "#D98074", "#8E2B26", "#451210")}
    ${ball("wine", "#C4594F", "#8E2B26", "#5A1816")}${ball("blush", "#FFF3EC", "#EDC3B4", "#CC917F")}${ball("ivory", "#FFFFFF", "#F8EDE0", "#D9C2A8")}
    ${ball("sageEgg", "#EDF2E6", "#B5C4A8", "#7E9275")}${ball("clayEgg", "#F6DCCB", "#D39C7F", "#9C6044")}
  </defs>`;
})();

// Things that hang from the garland, centred on (0,0).
const HANG = {
  ball: (fill, r = 6.5) =>
    `<path d="M-1.6 ${-r - 2.4}h3.2v3h-3.2z" fill="url(#gold)"/><circle r="${r}" fill="url(#${fill})"/><ellipse cx="${-r * 0.36}" cy="${-r * 0.42}" rx="${r * 0.2}" ry="${r * 0.3}" fill="#fff" opacity=".55" transform="rotate(35)"/>`,
  star: (fill, r = 9) => {
    const k = r * 0.13;
    const m = r * 0.52;
    return `<path d="M0 ${-r}L${k} ${-k}L${r} 0L${k} ${k}L0 ${r}L${-k} ${k}L${-r} 0L${-k} ${-k}z" fill="url(#gold)"/><path d="M0 ${-m}L${k} ${-k}L${m} 0L${k} ${k}L0 ${m}L${-k} ${k}L${-m} 0L${-k} ${-k}z" fill="url(#gold)" transform="rotate(45)"/>`;
  },
  rose: (fill, r = 9) => {
    const petals = [0, 72, 144, 216, 288]
      .map((a) => `<ellipse cy="${-r * 0.5}" rx="${r * 0.56}" ry="${r * 0.5}" fill="url(#${fill})" transform="rotate(${a})"/>`)
      .join("");
    return `${petals}<circle r="${r * 0.52}" fill="url(#${fill})"/><g fill="none" stroke="#fff" stroke-opacity=".38" stroke-width=".7" stroke-linecap="round" transform="scale(${r / 9})"><path d="M-3.4 1.6A3.9 3.9 0 0 1 2.6-2.8M3.5-.9A3.7 3.7 0 0 1-1.6 3.3M-1.6.6A1.8 1.8 0 0 1 1.5-1M1.7.3A1.7 1.7 0 0 1-.6 1.6"/></g>`;
  },
  blossom: (fill, r = 8) => {
    const petals = [0, 72, 144, 216, 288]
      .map((a) => `<path d="M0 0C${-r * 0.75} ${-r * 0.35} ${-r * 0.5} ${-r} 0 ${-r * 0.9}C${r * 0.5} ${-r} ${r * 0.75} ${-r * 0.35} 0 0z" fill="url(#${fill})" stroke="#B98A73" stroke-opacity=".35" stroke-width=".4" transform="rotate(${a})"/>`)
      .join("");
    const stamens = [20, 92, 164, 236, 308].map((a) => `<circle cy="${-r * 0.32}" r=".7" fill="#B98534" transform="rotate(${a})"/>`).join("");
    return `${petals}${stamens}<circle r="1.3" fill="url(#gold)"/>`;
  },
  egg: (fill) =>
    `<path d="M0-9C4.2-9 6.8-2 6.8 2A6.8 6.8 0 0 1-6.8 2C-6.8-2-4.2-9 0-9z" fill="url(#${fill})"/><path d="M-6.6 0Q0 3.2 6.6 0M-6.7 2.6Q0 5.8 6.7 2.6" fill="none" stroke="url(#gold)" stroke-width=".9"/><ellipse cx="-2.2" cy="-3.6" rx="1.1" ry="2" fill="#fff" opacity=".5" transform="rotate(20)"/>`,
  // A silk pennant in the bands of the Kenyan flag, edged in gold.
  kenya: () =>
    '<g transform="translate(0 -2)"><path d="M-11 0h22L0 28z" fill="#1F4D2E"/><path d="M-11 0h22L4.7 16h-9.4z" fill="#F7EFE3"/><path d="M-11 0h22L5.3 14.5H-5.3z" fill="#8E241F"/><path d="M-11 0h22L7.8 8H-7.8z" fill="#F7EFE3"/><path d="M-11 0h22L8.4 6.5H-8.4z" fill="#1B1512"/><path d="M-11 0h22L0 28z" fill="url(#sheen)" stroke="url(#gold)" stroke-width="1"/><circle cy="29.5" r="1.5" fill="url(#goldBall)"/></g>',
};

// Things that drift behind the card, in the colour they are given.
const PIECE = {
  snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.4 10.4l3.4-.9-.9-3.4M20.6 13.6l-3.4.9.9 3.4M20.6 10.4l-3.4-.9.9-3.4M3.4 13.6l3.4.9-.9 3.4"/></svg>',
  confetti: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="8" y="3" width="8" height="18" rx="2"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3 6.7 7.3.8-5.5 4.9 1.6 7.2L12 17.9l-6.4 3.7 1.6-7.2L1.7 9.5 9 8.7z"/></svg>',
  petal: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c7 6 7 14 0 20C5 16 5 8 12 2z"/></svg>',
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

// ---------- The calendar ----------

// days(year) gives the first and last day as "MM-DD", both included; it may run
// over the new year. garland: what it is made of (see GARLAND_LEAVES below).
// hang: [drawing, where along the garland 0-1, how far down, fill, size].
// piece and colors: what drifts behind the card. light: the soft glows.
// If two overlap, the first in this list wins.
const KENYA_LOOK = {
  garland: "beads",
  hang: [["star", 0, 14, "", 8], ["kenya", 0.17, 3], ["ball", 0.335, 9, "goldBall", 4], ["kenya", 0.5, 3], ["ball", 0.665, 9, "goldBall", 4], ["kenya", 0.83, 3]],
  piece: "confetti",
  colors: ["#C99A4B", "#A8554C", "#6E8F75", "#D9B56E"],
  light: ["#F2D9A6", "#E6C0A8"],
};

const OCCASIONS = [
  {
    key: "christmas",
    days: () => ["12-18", "12-26"],
    welcome: "Merry Christmas from all of us",
    thanks: "Merry Christmas! We hope to see you again soon.",
    garland: "fir",
    hang: [["ball", 0.04, 6, "goldBall", 5], ["ball", 0.2, 9, "wineBall", 6], ["star", 0.35, 14, "", 7], ["ball", 0.5, 10, "goldBall", 7.5], ["star", 0.65, 14, "", 7], ["ball", 0.8, 9, "wineBall", 6]],
    piece: "snow",
    colors: ["#C9A468", "#D9C3A4"],
    light: ["#F2D9A6", "#E3B79C"],
  },
  {
    key: "newyear",
    days: () => ["12-31", "01-02"],
    welcome: "Happy New Year from all of us",
    thanks: "Happy New Year! We hope to see you again soon.",
    garland: "beads",
    hang: [["star", 0, 16, "", 9], ["ball", 0.14, 11, "goldBall", 4], ["star", 0.28, 20, "", 7], ["ball", 0.4, 13, "goldBall", 5], ["star", 0.5, 26, "", 11], ["ball", 0.6, 13, "goldBall", 5], ["star", 0.72, 20, "", 7], ["ball", 0.86, 11, "goldBall", 4]],
    piece: "confetti",
    colors: ["#D9B56E", "#C99A4B", "#E8D3A6"],
    light: ["#F4DCA4", "#EBCB92"],
  },
  {
    key: "valentine",
    days: () => ["02-12", "02-14"],
    welcome: "Happy Valentine's from all of us",
    thanks: "Happy Valentine's! We hope to see you again soon.",
    garland: "roseleaf",
    hang: [["rose", 0.02, 4, "blush", 8], ["rose", 0.16, 3, "wine", 6.5], ["rose", 0.36, 3, "blush", 7], ["rose", 0.47, 3, "wine", 10], ["rose", 0.58, 4, "blush", 7.5], ["rose", 0.82, 3, "wine", 7]],
    piece: "petal",
    colors: ["#D9A093", "#B9615A", "#E8C2B4"],
    light: ["#F3CFC2", "#F0DDB4"],
  },
  {
    key: "easter", // Good Friday to Easter Monday
    days: (year) => {
      const [month, day] = easterSunday(year);
      return [occasionDay(year, month, day, -2), occasionDay(year, month, day, 1)];
    },
    welcome: "Happy Easter from all of us",
    thanks: "Happy Easter! We hope to see you again soon.",
    garland: "eucalyptus",
    hang: [["blossom", 0.02, 3, "ivory", 8], ["egg", 0.17, 19, "clayEgg"], ["blossom", 0.32, 2, "ivory", 7], ["egg", 0.5, 21, "sageEgg"], ["blossom", 0.42, 3, "ivory", 8.5], ["blossom", 0.58, 2, "ivory", 7], ["egg", 0.83, 19, "clayEgg"]],
    piece: "petal",
    colors: ["#E3CDB2", "#C9D2BC", "#E8D3A6"],
    light: ["#F4E3BC", "#D9E0C9"],
  },
  {
    key: "mothersday", // second Sunday of May, and the Saturday before
    days: (year) => {
      const day = nthSunday(year, 5, 2);
      return [occasionDay(year, 5, day, -1), occasionDay(year, 5, day)];
    },
    welcome: "Happy Mother's Day to every mum",
    thanks: "Happy Mother's Day! We hope to see you again soon.",
    garland: "eucalyptus",
    hang: [["blossom", 0.01, 4, "blush", 10], ["blossom", 0.12, 3, "ivory", 7], ["blossom", 0.32, 2, "ivory", 7], ["blossom", 0.42, 4, "blush", 9], ["rose", 0.52, 4, "blush", 9.5], ["blossom", 0.62, 3, "ivory", 8], ["blossom", 0.88, 3, "ivory", 7.5]],
    piece: "petal",
    colors: ["#E8C2B4", "#E3CDB2", "#D9A093"],
    light: ["#F5D6CB", "#F2DFBA"],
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
    garland: "laurel",
    hang: [["ball", 0, 7, "goldBall", 4.5], ["star", 0.25, 17, "", 7], ["star", 0.5, 19, "", 10], ["star", 0.75, 17, "", 7]],
    piece: "star",
    colors: ["#CDA868", "#B8946A"],
    light: ["#EBCF9C", "#D9BC9A"],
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
      const [from, to] = o.days(year);
      return from <= to ? day >= from && day <= to : day >= from || day <= to;
    }) || null
  );
}

// ---------- Drawing ----------

const GARLAND_W = 240;
const GARLAND_H = 72;

// Where the garland is at t (0-1 along one swag), and its slope in degrees.
function garlandPoint(t, sag = 18) {
  return {
    x: GARLAND_W * t,
    y: 4 + sag * 4 * t * (1 - t),
    angle: (Math.atan((sag * 4 * (1 - 2 * t)) / GARLAND_W) * 180) / Math.PI,
  };
}

// Steady "random" numbers, so the garland is drawn the same way every time.
function garlandNoise(i) {
  const n = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return n - Math.floor(n);
}

// Anything near an edge is drawn on both sides, so the repeats join up.
function garlandPlace(x, y, angle, body) {
  return [x, x < 36 ? x + GARLAND_W : null, x > GARLAND_W - 36 ? x - GARLAND_W : null]
    .filter((at) => at !== null)
    .map((at) => `<g transform="translate(${at.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(0)})">${body}</g>`)
    .join("");
}

// Leaves in pairs along the garland: count, length, width, how open, colours.
const GARLAND_LEAVES = {
  roseleaf: { count: 21, length: 13, width: 4.2, open: 48, colors: ["#3F5238", "#5B6F4C", "#4A5E40", "#7C8A62"], vein: "#C9B37E" },
  eucalyptus: { count: 25, length: 12, width: 5, open: 56, colors: ["#8FA287", "#A9B89D", "#748A6F", "#BCC7AC"], vein: "#EFE6CF" },
  laurel: { count: 27, length: 15, width: 3.6, open: 30, colors: ["#7A5A32", "#A98149", "#5C4026", "#C6A163"], vein: "#F0DDB0" },
};

function garlandBase(kind) {
  let out = "";
  if (kind === "beads") {
    // Two fine strands of gold beads, one hanging lower.
    [[18, 40, 1.35], [31, 46, 0.95]].forEach(([sag, count, r]) => {
      for (let i = 0; i < count; i++) {
        const p = garlandPoint(i / count, sag);
        out += garlandPlace(p.x, p.y, 0, `<circle r="${i % 5 ? r : r * 1.6}" fill="url(#goldBall)"/>`);
      }
    });
    return out;
  }
  if (kind === "fir") {
    // Layers of fine needles, dark underneath and lighter on top.
    ["#22382A", "#2F4D38", "#466850", "#7E9670"].forEach((color, layer) => {
      let needles = "";
      for (let i = 0; i < 74; i++) {
        const n = garlandNoise(i + layer * 100);
        const p = garlandPoint((i + n) / 74);
        const side = i % 2 ? 1 : -1;
        const a = ((p.angle + side * (22 + garlandNoise(i * 3 + layer) * 50)) * Math.PI) / 180;
        const len = (13 - layer * 1.6) * (0.65 + n * 0.5);
        [0, p.x < 36 ? GARLAND_W : 0, p.x > GARLAND_W - 36 ? -GARLAND_W : 0].forEach((dx, copy) => {
          if (copy && !dx) return;
          needles += `M${(p.x + dx).toFixed(1)} ${p.y.toFixed(1)}l${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len).toFixed(1)}`;
        });
      }
      out += `<path d="${needles}" stroke="${color}" stroke-width="${layer === 3 ? 0.7 : 1.15}" stroke-linecap="round" fill="none"/>`;
    });
    return out;
  }
  const leaf = GARLAND_LEAVES[kind];
  out += `<path d="M0 4Q120 40 240 4" fill="none" stroke="${leaf.colors[2]}" stroke-width="1.1"/>`;
  for (let i = 0; i < leaf.count; i++) {
    const p = garlandPoint((i + 0.3) / leaf.count);
    [-1, 1].forEach((side) => {
      const n = garlandNoise(i * 2 + side);
      const l = leaf.length * (0.75 + n * 0.45);
      const w = leaf.width * (0.8 + n * 0.35);
      const shape = `<path d="M0 0C${(l * 0.25).toFixed(1)} ${-w.toFixed(1)} ${(l * 0.7).toFixed(1)} ${(-w * 0.8).toFixed(1)} ${l.toFixed(1)} 0C${(l * 0.7).toFixed(1)} ${(w * 0.8).toFixed(1)} ${(l * 0.25).toFixed(1)} ${w.toFixed(1)} 0 0z" fill="${leaf.colors[(i * 2 + (side > 0 ? 1 : 0) + (n > 0.6 ? 1 : 0)) % leaf.colors.length]}"/><path d="M1 0H${(l * 0.8).toFixed(1)}" stroke="${leaf.vein}" stroke-opacity=".5" stroke-width=".4"/>`;
      out += garlandPlace(p.x, p.y, p.angle + side * leaf.open * (0.7 + n * 0.5), shape);
    });
  }
  return out;
}

// One stretch of the garland as a repeating background. With glint 0 or 1 it is
// only the small sparkles on every other ornament, which take turns to shine.
function garlandImage(occasion, glint) {
  let body = glint === undefined ? garlandBase(occasion.garland) : "";
  occasion.hang.forEach(([shape, t, drop, fill, size], i) => {
    const p = garlandPoint(t);
    if (glint !== undefined) {
      if (i % 2 !== glint) return;
      body += garlandPlace(p.x - 2, p.y + drop - 3, 0, '<circle r="7" fill="url(#shine)"/><path d="M0-6L.6-.6 6 0 .6.6 0 6-.6.6-6 0-.6-.6z" fill="#FFFBEF"/>');
      return;
    }
    // Ornaments that hang clear of the garland get a fine gold thread.
    const thread = ["ball", "star", "egg"].includes(shape) ? `<path d="M0 0V${-drop}" stroke="#B98A42" stroke-width=".6"/>` : "";
    body += garlandPlace(p.x, p.y + drop, 0, thread + HANG[shape](fill, size));
  });
  const defs =
    glint === undefined
      ? GARLAND_DEFS
      : '<defs><radialGradient id="shine"><stop offset="0" stop-color="#FFF3CF" stop-opacity=".9"/><stop offset="1" stop-color="#FFE9B0" stop-opacity="0"/></radialGradient></defs>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GARLAND_W} ${GARLAND_H}">${defs}${body}</svg>`;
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
  const sky = occasionLayer("occ-sky", main);
  // Soft pools of light, kept to the edges so the card stays the focus.
  [[-12, 6, 260], [78, 0, 220], [86, 46, 280], [-18, 58, 300], [30, 86, 240]].forEach(([x, y, size], i) => {
    const light = document.createElement("i");
    light.style.cssText = `left:${x}%; top:${y}%; width:${size}px; height:${size}px; --light:${occasion.light[i % 2]}; animation-delay:-${i * 3}s;`;
    sky.append(light);
  });
  for (let i = 0; i < 12; i++) {
    const piece = document.createElement("span");
    // Spread evenly but not in rows.
    piece.style.cssText = `--x:${(i * 37 + 4) % 100}%; --y:${(i * 61 + 8) % 96}%; --size:${6 + ((i * 5) % 8)}px; --time:${24 + ((i * 5) % 16)}s; --delay:-${(i * 11) % 40}s;`;
    piece.style.color = occasion.colors[i % occasion.colors.length];
    piece.innerHTML = PIECE[occasion.piece];
    sky.append(piece);
  }
  const garland = occasionLayer("occ-garland", main);
  garland.style.backgroundImage = garlandImage(occasion);
  garland.style.setProperty("--glow-a", garlandImage(occasion, 0));
  garland.style.setProperty("--glow-b", garlandImage(occasion, 1));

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
