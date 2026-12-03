/**
 * Azeroth Character Creator — the animated title-screen scene (original art).
 * Honor's End: Durotar at dusk, on the eve of the new warchief. A red sky and rolling storm, lightning,
 * mesas and canyons, a spiked war-fortress with a burning gate, banners in the wind, braziers, wind riders,
 * and smoke from burning caravans on the horizon (the false-flag raids). Drawn in SVG; the embers, sand and
 * lightning run on a canvas (SplashFX).
 */

const VB_W = 1600, VB_H = 900;

/* banner cloth: a few wave shapes for SMIL to morph between */
const bannerPaths = (x, y, w, h) => {
  const wave = (a, b, c) => `M${x} ${y} C${x + w * 0.35} ${y + a} ${x + w * 0.65} ${y - a} ${x + w} ${y + b} L${x + w - 6} ${y + h * 0.55 + c} L${x + w * 0.8} ${y + h * 0.42 + c} L${x + w * 0.7} ${y + h + c} L${x + w * 0.5} ${y + h * 0.8 + b} L${x + w * 0.32} ${y + h - a} L${x + w * 0.18} ${y + h * 0.78} L${x} ${y + h} Z`;
  return [wave(10, 6, 4), wave(-8, 12, -6), wave(14, -4, 8), wave(10, 6, 4)].join(";");
};
const banner = (x, y, w, h, dur, id) => `
  <g class="sc-banner">
    <path d="${bannerPaths(x, y, w, h).split(";")[0]}" fill="url(#sc-cloth)" stroke="#1a0503" stroke-width="2"><animate attributeName="d" dur="${dur}s" repeatCount="indefinite" values="${bannerPaths(x, y, w, h)}" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1"/></path>
    <g class="sc-crest" transform="translate(${x + w * 0.42} ${y + h * 0.42}) scale(${w / 120})">
      <circle r="18" fill="none" stroke="#2a0a05" stroke-width="4"/>
      <path d="M-20 -20 L20 20 M20 -20 L-20 20" stroke="#2a0a05" stroke-width="5" stroke-linecap="round"/>
      <path d="M-24 -16 Q-22 -26 -12 -24 L-18 -18 Z M24 -16 Q22 -26 12 -24 L18 -18 Z" fill="#2a0a05"/>
    </g>
  </g>`;

/* a brazier: tripod, bowl, flickering flames and a pulsing glow */
const brazier = (x, y, s, delay) => `
  <g transform="translate(${x} ${y}) scale(${s})">
    <circle class="sc-glow" cy="-40" r="120" fill="url(#sc-fireglow)" style="animation-delay:-${delay}s"/>
    <path d="M-22 0 L-6 -38 M22 0 L6 -38 M0 0 L0 -38" stroke="#0b0504" stroke-width="5"/>
    <path d="M-30 -40 Q0 -22 30 -40 L26 -48 L-26 -48 Z" fill="#120806" stroke="#3a1c0c" stroke-width="2"/>
    <g class="sc-flames" style="animation-delay:-${delay}s">
      <path class="f1" d="M-20 -46 C-24 -70 -8 -84 -4 -110 C6 -86 22 -76 18 -46 Z" fill="url(#sc-flame)"/>
      <path class="f2" d="M-10 -46 C-14 -66 4 -76 6 -100 C14 -78 22 -66 12 -46 Z" fill="url(#sc-flame2)"/>
      <path class="f3" d="M-6 -46 C-8 -58 2 -64 2 -78 C8 -64 12 -58 8 -46 Z" fill="#fff3b0"/>
    </g>
  </g>`;

/* a smoke column rising from a burning caravan on the horizon */
const smoke = (x, y, scale, delay) => `
  <g class="sc-smoke" transform="translate(${x} ${y}) scale(${scale})">
    <circle cy="4" r="16" fill="url(#sc-fireglow)" class="sc-glow" style="animation-delay:-${delay}s"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<circle class="puff" r="${26 + i * 4}" fill="url(#sc-smokepuff)" style="animation-delay:-${(delay + i * 1.6).toFixed(1)}s"/>`).join("")}
  </g>`;

/* a storm cloud: overlapping puffs, dark on top and lit by the sunset underneath */
const cloud = (x, y, k, op) => {
  const puffs = [[-150, 18, 120, 46], [-70, -10, 110, 58], [20, -24, 130, 66], [120, -6, 115, 54], [200, 16, 100, 40], [40, 22, 220, 38]];
  return `<g opacity="${op}">${puffs.map(([dx, dy, rx, ry]) => `<ellipse cx="${x + dx * k}" cy="${y + dy * k}" rx="${rx * k}" ry="${ry * k}" fill="url(#sc-cloud)"/>`).join("")}`
    + `${puffs.slice(0, 5).map(([dx, dy, rx, ry]) => `<ellipse cx="${x + dx * k}" cy="${y + (dy + ry * 0.55) * k}" rx="${rx * 0.75 * k}" ry="${ry * 0.32 * k}" fill="url(#sc-cloudlit)"/>`).join("")}</g>`;
};

/* a fallen soldier (silhouette), lying on the ground; flip = -1 faces the other way */
const fallen = (x, y, k, flip = 1, pose = 0, fill = "#0e0605") => {
  const arm = pose === 0 ? "M6 -3 L13 -13 L15.5 -12 L9 -2 Z" : pose === 1 ? "M4 2 L16 6 L16 8.5 L4 5 Z" : "M2 -4 L-6 -12 L-4 -13.5 L4 -5 Z";
  return `<g transform="translate(${x} ${y}) scale(${k * flip} ${k})" fill="${fill}">
    <ellipse cx="0" cy="0" rx="15" ry="5"/><circle cx="18.5" cy="-1.5" r="4.6"/>
    <path d="M-13 1 L-29 5 L-30 2 L-13 -1 Z M-13 -2 L-27 -7 L-29 -5 L-13 0 Z"/><path d="${arm}"/>
  </g>`;
};
const shield = (x, y, k, fill = "#0e0605") => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="9" ry="3.6" fill="${fill}"/><ellipse rx="9" ry="3.6" fill="none" stroke="#5a2a14" stroke-opacity=".6" stroke-width="1"/></g>`;
const spear = (x, y, k, angle, fill = "#0e0605") => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${k})"><path d="M0 0 L0 -46" stroke="${fill}" stroke-width="2.2"/><path d="M-3 -46 L0 -56 L3 -46 Z" fill="${fill}"/></g>`;
const sword = (x, y, k, fill = "#0e0605") => `<g transform="translate(${x} ${y}) rotate(8) scale(${k})" fill="${fill}"><path d="M-1.5 0 L-1.5 -26 L1.5 -26 L1.5 0 Z M-6 -26 L6 -26 L6 -28.5 L-6 -28.5 Z M-1.2 -28.5 L1.2 -28.5 L1.2 -34 L-1.2 -34 Z"/></g>`;
const brokenSpear = (x, y, k, fill = "#0e0605") => `<g transform="translate(${x} ${y}) scale(${k})" fill="${fill}"><path d="M0 0 L22 -2 L22 0.5 L0 2.5 Z M24 -3 L34 -4 L33 -1 Z"/></g>`;

function battlefield() {
  // the gate and the ridge below the walls (y ≈ 600-650), then a few on the near ground
  const far = [
    fallen(1120, 624, 1.01, 1, 0), fallen(1285, 628, 1.01, -1, 1), shield(1300, 634, 1.01), spear(1150, 630, 1.01, 22),
    fallen(1015, 640, 1.09, -1, 2), sword(1050, 640, 1.01), fallen(1370, 646, 1.09, 1, 1), spear(1395, 650, 1.04, -28),
    fallen(905, 632, 0.99, 1, 2), shield(930, 640, 0.94), brokenSpear(860, 640, 1.01),
    fallen(1225, 652, 1.16, -1, 0), shield(1190, 656, 1.09), fallen(1480, 640, 1.01, -1, 2), spear(1455, 646, 1.01, 34),
    fallen(780, 612, 0.87, 1, 1), sword(820, 612, 0.87),
  ];
  const near = [
    fallen(690, 812, 1.7, -1, 1, "#090303"), shield(740, 822, 1.6, "#090303"), spear(650, 820, 1.6, -18, "#090303"),
    fallen(905, 806, 1.6, 1, 2, "#090303"), brokenSpear(960, 812, 1.5, "#090303"),
    fallen(330, 820, 1.8, 1, 0, "#080303"), sword(380, 826, 1.6, "#080303"),
  ];
  return { far: far.join(""), near: near.join("") };
}

/* crows circling above the walls */
const crows = () => `<g class="sc-crows">${[[0, 0, 1], [70, -18, 0.8], [-60, 14, 0.9], [30, 30, 0.7], [-20, -34, 0.75]].map(([dx, dy, k], i) =>
  `<g class="sc-crow" style="animation-delay:-${(i * 2.3).toFixed(1)}s"><g transform="translate(${1210 + dx} ${330 + dy}) scale(${k})"><path class="cw" d="M0 0 C-5 -5 -10 -6 -15 -3 C-10 -3 -5 -1 0 2 C5 -1 10 -3 15 -3 C10 -6 5 -5 0 0 Z" fill="#0c0406"/></g></g>`).join("")}</g>`;

/* a wind rider crossing the sky */
const windRider = (cls) => `
  <g class="sc-rider ${cls}"><g class="sc-rider-body">
    <path class="wing" d="M0 0 C-14 -10 -30 -14 -46 -6 C-34 -6 -24 -2 -16 4 Z"/>
    <path class="wing" d="M4 0 C18 -10 34 -14 50 -6 C38 -6 28 -2 20 4 Z"/>
    <path d="M-16 2 C-6 -2 8 -2 20 2 C10 6 -6 6 -16 2 Z M18 0 L30 -3 L26 3 Z M-14 2 L-30 8 L-14 5 Z M2 -2 L4 -9 L7 -2 Z"/>
  </g></g>`;

const DEFS = `
    <defs>
      <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1a0614"/><stop offset=".28" stop-color="#4a0c18"/><stop offset=".5" stop-color="#9a2414"/>
        <stop offset=".62" stop-color="#e0561a"/><stop offset=".68" stop-color="#ffb04a"/><stop offset="1" stop-color="#3a0e08"/>
      </linearGradient>
      <radialGradient id="sc-sun"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#ffcf5a"/><stop offset=".7" stop-color="#ff7a1a" stop-opacity=".7"/><stop offset="1" stop-color="#ff5a10" stop-opacity="0"/></radialGradient>
      <linearGradient id="sc-ray" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd27a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient>
      <radialGradient id="sc-cloud" cy=".35"><stop offset="0" stop-color="#3a0c1c" stop-opacity=".95"/><stop offset=".6" stop-color="#2a0814" stop-opacity=".8"/><stop offset="1" stop-color="#1a040c" stop-opacity="0"/></radialGradient>
      <radialGradient id="sc-cloudlit" cy=".8"><stop offset="0" stop-color="#ff7a3a" stop-opacity=".55"/><stop offset="1" stop-color="#ff5a20" stop-opacity="0"/></radialGradient>
      <linearGradient id="sc-mesa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a2a1e"/><stop offset="1" stop-color="#3e130e"/></linearGradient>
      <linearGradient id="sc-ridge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a120c"/><stop offset="1" stop-color="#1a0806"/></linearGradient>
      <linearGradient id="sc-cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c41e1e"/><stop offset=".6" stop-color="#8a1010"/><stop offset="1" stop-color="#4a0808"/></linearGradient>
      <radialGradient id="sc-fireglow"><stop offset="0" stop-color="#ffb347" stop-opacity=".75"/><stop offset=".45" stop-color="#ff6a1a" stop-opacity=".3"/><stop offset="1" stop-color="#ff4a10" stop-opacity="0"/></radialGradient>
      <linearGradient id="sc-flame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff3a0a"/><stop offset=".6" stop-color="#ff8a1a"/><stop offset="1" stop-color="#ffcf4a" stop-opacity=".1"/></linearGradient>
      <linearGradient id="sc-flame2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffb02a"/><stop offset="1" stop-color="#fff0a0" stop-opacity=".2"/></linearGradient>
      <radialGradient id="sc-smokepuff"><stop offset="0" stop-color="#1a0e0c" stop-opacity=".9"/><stop offset=".6" stop-color="#160c0a" stop-opacity=".5"/><stop offset="1" stop-color="#140c0a" stop-opacity="0"/></radialGradient>
      <linearGradient id="sc-gate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a2a"/><stop offset="1" stop-color="#ff3a0a"/></linearGradient>
      <linearGradient id="sc-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a3a" stop-opacity="0"/><stop offset="1" stop-color="#ff7a2a" stop-opacity=".35"/></linearGradient>
    </defs>`;

const svg = (cls, body) => `<svg class="sc-svg ${cls}" viewBox="0 0 ${VB_W} ${VB_H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${DEFS}${body}</svg>`;

/** The sky: sunset, light rays, storm clouds, wind riders. */
export function sceneBack() {
  return svg("sc-back", `
    <!-- sky, sun, light rays -->
    <rect width="${VB_W}" height="${VB_H}" fill="url(#sc-sky)"/>
    <g class="sc-rays">${Array.from({ length: 9 }, (_, i) => {
      const a = -160 + i * 17;
      return `<polygon points="1060,520 ${1060 + Math.cos((a * Math.PI) / 180) * 1400},${520 + Math.sin((a * Math.PI) / 180) * 1400} ${1060 + Math.cos(((a + 5) * Math.PI) / 180) * 1400},${520 + Math.sin(((a + 5) * Math.PI) / 180) * 1400}" fill="url(#sc-ray)" opacity="${(0.35 + (i % 3) * 0.15).toFixed(2)}"/>`;
    }).join("")}</g>
    <circle class="sc-sun" cx="1060" cy="520" r="190" fill="url(#sc-sun)"/>

    <!-- storm clouds, drifting (lit from below by the sunset) -->
    <g class="sc-clouds back">${[[60, 140, 1.1], [420, 100, 1.2], [800, 160, 1.0], [1160, 110, 1.15], [1520, 150, 1.05], [1900, 120, 1.1]].map(([x, y, k]) => cloud(x, y, k, 0.95)).join("")}</g>
    <g class="sc-clouds front">${[[250, 255, .8], [640, 225, .9], [1060, 270, .8], [1460, 240, .85], [1860, 260, .8]].map(([x, y, k]) => cloud(x, y, k, 0.85)).join("")}</g>

    <!-- wind riders -->
    ${windRider("r1")}${windRider("r2")}`);
}

/** The land: mesas, smoke, the ridge and fortress, the foreground. */
export function sceneFront() {
  return svg("sc-front", `
    <!-- far mesas of Durotar -->
    <path d="M0 520 L60 520 L80 478 L210 470 L232 520 L330 522 L352 455 L520 448 L548 522 L640 525 L700 500 L760 500 L790 530 L900 532 L930 470 L1110 462 L1140 534 L1250 536 L1268 492 L1400 486 L1428 538 L1600 540 L1600 900 L0 900 Z" fill="url(#sc-mesa)"/>
    <path d="M80 478 L210 470 L214 480 L84 488 Z M352 455 L520 448 L524 460 L356 466 Z M930 470 L1110 462 L1114 474 L934 480 Z M1268 492 L1400 486 L1403 496 L1271 500 Z" fill="#c45a2e" opacity=".55"/>

    <!-- smoke from burning caravans on the horizon -->
    ${smoke(470, 540, 1, 0)}${smoke(700, 548, 0.8, 2.4)}${smoke(1480, 545, 0.9, 4.1)}

    <!-- the ridge -->
    <path d="M0 640 C140 610 260 625 380 600 C520 572 640 600 760 590 C880 580 960 560 1040 600 L1600 600 L1600 900 L0 900 Z" fill="url(#sc-ridge)"/>

    <!-- the war-fortress: spiked walls, two towers, a burning gate -->
    <g class="sc-fortress">
      <path d="M960 610 L960 500 L1460 500 L1460 610 Z" fill="#1c0b08"/>
      <path d="M960 500 ${Array.from({ length: 25 }, (_, i) => `L${972 + i * 20} ${i % 2 ? 500 : 474}`).join(" ")} L1460 500" fill="#1c0b08" stroke="#ff7a2a" stroke-opacity=".45" stroke-width="2"/>
      <path d="M990 610 L1000 430 L1080 430 L1090 610 Z M1330 610 L1340 430 L1420 430 L1430 610 Z" fill="#160806"/>
      <path d="M988 432 L1040 352 L1092 432 Z M1328 432 L1380 352 L1432 432 Z" fill="#160806" stroke="#ff7a2a" stroke-opacity=".5" stroke-width="2"/>
      <path d="M994 440 L970 420 L1000 446 Z M1086 440 L1110 420 L1080 446 Z M1334 440 L1310 420 L1340 446 Z M1426 440 L1450 420 L1420 446 Z" fill="#160806"/>
      <path class="sc-gate" d="M1170 610 L1170 545 Q1210 505 1250 545 L1250 610 Z" fill="url(#sc-gate)"/>
      <circle class="sc-glow" cx="1210" cy="580" r="130" fill="url(#sc-fireglow)"/>
      <rect x="1018" y="470" width="10" height="14" fill="#ffb347" class="sc-window"/><rect x="1052" y="470" width="10" height="14" fill="#ffb347" class="sc-window w2"/>
      <rect x="1358" y="470" width="10" height="14" fill="#ffb347" class="sc-window w3"/><rect x="1392" y="470" width="10" height="14" fill="#ffb347" class="sc-window"/>
      ${[1040, 1380].map((x) => `<path d="M${x} 356 L${x} 226" stroke="#120604" stroke-width="5" stroke-linecap="round"/><path d="M${x - 5} 226 L${x} 214 L${x + 5} 226 Z" fill="#120604" stroke="#ff7a2a" stroke-opacity=".5" stroke-width="1"/>`).join("")}
      ${banner(1043, 230, 70, 48, 2.6)}${banner(1383, 230, 70, 48, 3.1)}
    </g>
    ${crows()}
    <!-- the fallen, outside the gate -->
    <g class="sc-fallen">${battlefield().far}</g>

    <!-- dust haze over the ground -->
    <rect y="560" width="${VB_W}" height="160" fill="url(#sc-haze)" class="sc-haze"/>

    <!-- foreground: rocks, a war banner, a weapon rack, braziers -->
    <path d="M0 900 L0 700 C60 690 120 720 170 705 C240 684 300 720 360 740 C420 760 520 770 640 790 C800 812 1000 800 1160 780 C1300 762 1440 760 1600 740 L1600 900 Z" fill="#0d0504"/>
    <path d="M0 720 C50 700 90 690 130 700 L150 760 L0 800 Z" fill="#160806"/>
    <path d="M1480 760 L1520 690 L1560 700 L1600 680 L1600 800 Z" fill="#160806"/>
    <path d="M240 860 L246 380" stroke="#0a0403" stroke-width="9"/><path d="M228 380 L264 380 L246 352 Z" fill="#0a0403"/>
    ${banner(250, 392, 170, 230, 3.4)}
    <g fill="none" stroke="#0a0403" stroke-width="6">
      <path d="M1250 800 L1262 620 M1290 800 L1296 610 M1330 800 L1330 618"/><path d="M1240 700 L1350 690"/>
    </g>
    <path d="M1262 620 L1256 596 L1270 600 Z M1296 610 L1290 584 L1304 588 Z M1330 618 L1324 592 L1338 596 Z" fill="#0a0403"/>
    <g class="sc-fallen near">${battlefield().near}</g>
    ${brazier(520, 800, 1.15, 0)}${brazier(1120, 790, 1.0, 0.7)}`);
}

/* ------------------------------------------------------------------ canvas: embers, sand, lightning */

/** The motion level to use: "full", "gentle" or "still". "auto" is full, or gentle when the system asks for reduced motion. */
export function splashMotion(setting = "auto") {
  if (["full", "gentle", "still"].includes(setting)) return setting;
  return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "gentle" : "full";
}

export class SplashFX {
  constructor(root, { motion = "full" } = {}) {
    this.root = root;
    this.sky = root.querySelector(".sc-canvas-sky");
    this.front = root.querySelector(".sc-canvas-front");
    this.flash = root.querySelector(".sc-flash");
    this.running = false;
    this.embers = [];
    this.sand = [];
    this.bolts = [];
    this.nextBolt = 2.5;
    this.last = 0;
    this.motion = motion;
    this.reduced = motion === "still";
    this.allowBolts = motion === "full";
    this.sprite = SplashFX.emberSprite();
  }

  /** One soft glowing dot, drawn once and reused for every ember. */
  static emberSprite() {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, "rgba(255,225,150,1)"); grd.addColorStop(0.35, "rgba(255,150,50,.75)"); grd.addColorStop(1, "rgba(255,80,20,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
    return c;
  }

  /** Map scene (viewBox) coordinates to canvas pixels, matching xMidYMax slice. */
  map(x, y) {
    const k = Math.max(this.W / VB_W, this.H / VB_H);
    return [(this.W - VB_W * k) / 2 + x * k, this.H - VB_H * k + y * k, k];
  }

  resize() {
    const r = this.root.getBoundingClientRect();
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    for (const c of [this.sky, this.front]) {
      if (!c) continue;
      c.width = this.W * dpr; c.height = this.H * dpr;
      c.style.width = `${this.W}px`; c.style.height = `${this.H}px`;
      c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  start() {
    if (this.running || !this.front) return;
    this.running = true;
    this.resize();
    this._onResize = () => this.resize();
    globalThis.addEventListener?.("resize", this._onResize);
    this._ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(this._onResize) : null;
    this._ro?.observe(this.root);
    if (this.reduced) {
      for (const el of this.root.querySelectorAll("svg")) el.pauseAnimations?.();
      this.drawStill();
      return;
    }
    const tick = (t) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (t - (this.last || t)) / 1000);
      this.last = t;
      this.step(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    globalThis.removeEventListener?.("resize", this._onResize);
    this._ro?.disconnect();
  }

  drawStill() {
    const g = this.front.getContext("2d");
    g.clearRect(0, 0, this.W, this.H);
    for (let i = 0; i < 40; i++) {
      const [x, y] = this.map(Math.random() * VB_W, 300 + Math.random() * 500);
      g.fillStyle = "rgba(255,170,70,.6)"; g.beginPath(); g.arc(x, y, 1.5, 0, Math.PI * 2); g.fill();
    }
  }

  spawnEmber() {
    // from the braziers, the burning gate, or anywhere along the ground
    const src = Math.random();
    const [bx, by] = src < 0.35 ? [520 + (Math.random() - 0.5) * 30, 700] : src < 0.6 ? [1120 + (Math.random() - 0.5) * 26, 700] : src < 0.72 ? [1210 + (Math.random() - 0.5) * 60, 560] : [Math.random() * VB_W, 780 + Math.random() * 100];
    this.embers.push({ x: bx, y: by, vx: 18 + Math.random() * 40, vy: -(40 + Math.random() * 70), life: 0, max: 3 + Math.random() * 4, r: 0.8 + Math.random() * 1.8, wob: Math.random() * 6 });
  }

  spawnSand() {
    this.sand.push({ x: -60, y: 600 + Math.random() * 280, v: 260 + Math.random() * 320, len: 30 + Math.random() * 90, a: 0.05 + Math.random() * 0.12 });
  }

  /** A forked lightning bolt in the clouds, ending behind the mesas. */
  spawnBolt() {
    const x0 = 120 + Math.random() * 1360;
    const pts = [[x0, 160 + Math.random() * 80]];
    const branches = [];
    let [x, y] = pts[0];
    const end = 470 + Math.random() * 40;
    while (y < end) {
      x += (Math.random() - 0.5) * 60; y += 18 + Math.random() * 26;
      pts.push([x, y]);
      if (Math.random() < 0.18) {
        const br = [[x, y]]; let bx = x, by = y;
        for (let k = 0; k < 3 + Math.random() * 4; k++) { bx += (Math.random() - 0.3) * 50 * (Math.random() < 0.5 ? -1 : 1); by += 14 + Math.random() * 20; br.push([bx, by]); }
        branches.push(br);
      }
    }
    this.bolts.push({ pts, branches, life: 0, max: 0.45 });
    if (this.flash) {
      this.flash.style.transition = "none"; this.flash.style.opacity = String(0.35 + Math.random() * 0.3);
      requestAnimationFrame(() => { this.flash.style.transition = "opacity .6s ease-out"; this.flash.style.opacity = "0"; });
    }
    this.root.classList.add("sc-lit");
    setTimeout(() => this.root.classList.remove("sc-lit"), 160);
  }

  step(dt) {
    // spawn
    for (let i = 0; i < 2; i++) if (Math.random() < dt * 28) this.spawnEmber();
    if (Math.random() < dt * 9) this.spawnSand();
    this.nextBolt -= dt;
    if (this.allowBolts && this.nextBolt <= 0) {
      this.spawnBolt();
      if (Math.random() < 0.35) setTimeout(() => this.running && this.spawnBolt(), 180 + Math.random() * 220);
      this.nextBolt = 4 + Math.random() * 8;
    }

    // sky canvas: lightning
    const s = this.sky.getContext("2d");
    s.clearRect(0, 0, this.W, this.H);
    this.bolts = this.bolts.filter((b) => (b.life += dt) < b.max);
    for (const b of this.bolts) {
      const a = 1 - b.life / b.max;
      const k = this.map(0, 0)[2];
      const line = (pts, w) => { s.beginPath(); pts.forEach(([px, py], i) => { const [cx, cy] = this.map(px, py); i ? s.lineTo(cx, cy) : s.moveTo(cx, cy); }); s.lineWidth = w * k; s.stroke(); };
      s.save();
      s.strokeStyle = `rgba(255,230,255,${a})`; s.shadowColor = "rgba(200,170,255,.9)"; s.shadowBlur = 18 * k;
      line(b.pts, 3); b.branches.forEach((br) => line(br, 1.4));
      s.strokeStyle = `rgba(255,255,255,${a})`; s.shadowBlur = 0; line(b.pts, 1.2);
      s.restore();
    }

    // front canvas: sand streaks and embers
    const g = this.front.getContext("2d");
    g.clearRect(0, 0, this.W, this.H);
    this.sand = this.sand.filter((p) => (p.x += p.v * dt) < VB_W + 100);
    for (const p of this.sand) {
      const [x, y, k] = this.map(p.x, p.y);
      g.strokeStyle = `rgba(230,160,100,${p.a})`; g.lineWidth = 1.2 * k;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.len * k, y + 2 * k); g.stroke();
    }
    g.globalCompositeOperation = "lighter";
    this.embers = this.embers.filter((e) => (e.life += dt) < e.max);
    for (const e of this.embers) {
      e.x += (e.vx + Math.sin(e.life * 3 + e.wob) * 20) * dt; e.y += e.vy * dt; e.vy *= 0.995;
      const [x, y, k] = this.map(e.x, e.y);
      const a = Math.min(1, e.life * 3) * (1 - e.life / e.max);
      const r = e.r * k * 3;
      g.globalAlpha = a;
      g.drawImage(this.sprite, x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }
}

export const TAGLINE = "A new warchief rises over Durotar. Not every fire on the horizon was lit by the Alliance.";
