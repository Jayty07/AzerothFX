/**
 * Azeroth Character Creator — class demos in the Azeroth Combat style.
 *
 * Each signature move plays the way it would at the table with Azeroth Combat:
 * icon pressed → "Cast X?" → ready stance (weapons behind you, bow in front, spell aura)
 * → banner + reticle → target glows and is selected (or an area is placed) → Confirm
 * → the Azeroth FX hit → damage number and the status aura it leaves (Burning, Poisoned...).
 */
import { CLASSES, ELEMENT_COLORS, beatsFor } from "./data.js";
import { SCENE } from "./render.js";
import { stageShowcase } from "./battlefield.js";

/* Status looks follow Azeroth FX's status-aura presets; custom ones are class debuffs/buffs. */
export const STATUS_LOOK = {
  burning: { name: "Burning", color: "#ff6d00", style: "fire" },
  poisoned: { name: "Poisoned", color: "#3cb043", style: "toxic" },
  bleeding: { name: "Bleeding", color: "#b00020", style: "aura" },
  marked: { name: "Hunter's Mark", color: "#c41e3a", style: "outline", id: "marked" },
  frightened: { name: "Frightened", color: "#7b2cbf", style: "tremble" },
  prone: { name: "Prone", color: "#8b5a2b", style: "glow" },
  stunned: { name: "Stunned", color: "#ffeb3b", style: "electric" },
  chilled: { name: "Chilled", color: "#6fd0ff", style: "aura" },
  frostFever: { name: "Frost Fever", color: "#9fe8ff", style: "fumes" },
  felburn: { name: "Fel Flames", color: "#7dff3a", style: "fire" },
  swpain: { name: "Shadow Word: Pain", color: "#8a4dff", style: "shadow" },
  moonfire: { name: "Moonfire", color: "#d8ecff", style: "fire" },
  judgment: { name: "Judgment", color: "#ffe680", style: "glow" },
  stormstrike: { name: "Stormstrike", color: "#7ec8ff", style: "electric" },
  battleShout: { name: "Battle Shout", color: "#ffd100", style: "glow", self: true },
  vampiric: { name: "Vampiric Embrace", color: "#7b3fe0", style: "shadow", self: true },
  rejuvenation: { name: "Rejuvenation", color: "#6fe36f", style: "glow", self: true },
  regen: { name: "Frenzied Regeneration", color: "#9dffb0", style: "glow", self: true },
  metamorphosis: { name: "Metamorphosis", color: "#7dff3a", style: "aura", self: true },
  dreamBreath: { name: "Dream Breath", color: "#6fe36f", style: "glow", self: true },
  demonSpikes: { name: "Demon Spikes", color: "#7dff3a", style: "outline", self: true },
  renewingMist: { name: "Renewing Mist", color: "#3ff3c0", style: "glow", self: true },
  enrage: { name: "Enrage", color: "#ff3b2f", style: "fire", self: true },
  shieldBlock: { name: "Shield Block", color: "#c9d6e8", style: "outline", self: true },
  consecrated: { name: "Consecration", color: "#ffe680", style: "glow" },
  beacon: { name: "Beacon of Light", color: "#fff2a8", style: "glow", self: true },
  trueshot: { name: "Trueshot", color: "#aad372", style: "aura", self: true },
  pws: { name: "Power Word: Shield", color: "#fff6c8", style: "outline", self: true },
  riptide: { name: "Riptide", color: "#5ab4ff", style: "glow", self: true },
  corruption: { name: "Corruption", color: "#6b3fa0", style: "fumes" },
  unstable: { name: "Unstable Affliction", color: "#9b5cff", style: "shadow" },
  kegSmash: { name: "Keg Smash", color: "#c88a3a", style: "fumes" },
  celestialBrew: { name: "Celestial Brew", color: "#ffd36e", style: "outline", self: true },
  regrowth: { name: "Regrowth", color: "#8cff7a", style: "glow", self: true },
  bloodPlague: { name: "Blood Plague", color: "#d42a3c", style: "fumes" },
  virulentPlague: { name: "Virulent Plague", color: "#a6e35a", style: "fumes" },
  reversion: { name: "Reversion", color: "#7dffb3", style: "glow", self: true },
  ebonMight: { name: "Ebon Might", color: "#b07dff", style: "aura", self: true },
};

/* What each move targets and leaves behind. Defaults: heal/buff → you, burst → an area, else 1 enemy. */
const EXTRAS = {
  "Mortal Strike": { status: "bleeding" },
  "Battle Shout": { status: "battleShout" },
  "Judgment": { status: "judgment" },
  "Aimed Shot": { status: "marked" },
  "Kill Command (critical hit)": { status: "bleeding" },
  "Eviscerate (critical hit)": { status: "bleeding" },
  "Deadly Poison": { status: "poisoned", target: "enemy" },
  "Holy Nova": { area: "circle", size: 10, fromSelf: true },
  "Shadow Word: Pain": { status: "swpain", target: "enemy" },
  "Vampiric Embrace": { status: "vampiric" },
  "Stormstrike": { status: "stormstrike" },
  "Frostbolt": { status: "chilled" },
  "Fireball": { status: "burning" },
  "Pyroblast": { status: "burning" },
  "Arcane Explosion": { area: "circle", size: 10, fromSelf: true },
  "Flamestrike": { status: "burning" },
  "Chaos Bolt": { status: "felburn" },
  "Rain of Fire": { status: "felburn" },
  "Rising Sun Kick (critical hit)": { status: "prone" },
  "Renewing Mist": { status: "renewingMist" },
  "Moonfire": { status: "moonfire", target: "enemy" },
  "Rejuvenation": { status: "rejuvenation" },
  "Shred": { status: "bleeding" },
  "Thrash": { status: "bleeding" },
  "Frenzied Regeneration": { status: "regen" },
  "Death Coil": { status: "frightened" },
  "Howling Blast": { status: "frostFever" },
  "Eye Beam": { target: "area", area: "line", size: 60, fromSelf: true, status: "felburn" },
  "Metamorphosis": { status: "metamorphosis" },
  "Throw Glaive": { status: "felburn" },
  "Demon Spikes": { status: "demonSpikes" },
  "Fire Breath": { area: "cone", size: 30, fromSelf: true, status: "burning" },
  "Dream Breath": { status: "dreamBreath" },
  // warrior
  "Overpower": { status: "bleeding" },
  "Enrage": { status: "enrage" },
  "Thunder Clap": { area: "circle", size: 10, fromSelf: true, status: "stunned" },
  "Shield Block": { status: "shieldBlock" },
  // paladin
  "Beacon of Light": { status: "beacon" },
  "Consecration": { area: "circle", size: 10, fromSelf: true, status: "consecrated" },
  "Templar's Verdict (critical hit)": { status: "judgment" },
  // hunter
  "Barbed Shot": { status: "bleeding" },
  "Trueshot": { status: "trueshot" },
  "Wildfire Bomb": { area: "circle", size: 10, status: "burning" },
  "Serpent Sting": { status: "poisoned" },
  // rogue
  "Envenom (critical hit)": { status: "poisoned" },
  "Between the Eyes (critical hit)": { status: "stunned" },
  "Shuriken Storm": { area: "circle", size: 10, fromSelf: true },
  // priest
  "Power Word: Shield": { status: "pws" },
  // shaman
  "Lava Burst": { status: "burning" },
  "Earthquake": { area: "circle", size: 20, status: "prone" },
  "Lava Lash": { status: "burning" },
  "Crash Lightning": { area: "cone", size: 15, fromSelf: true, status: "stormstrike" },
  "Riptide": { status: "riptide" },
  "Flame Shock": { status: "burning" },
  // mage
  "Ice Lance (critical hit)": { status: "chilled" },
  "Blizzard": { area: "circle", size: 20, status: "chilled" },
  // warlock
  "Corruption": { status: "corruption", target: "enemy" },
  "Unstable Affliction": { status: "unstable" },
  "Hand of Gul'dan": { area: "circle", size: 10, status: "felburn" },
  "Incinerate": { status: "felburn" },
  // monk
  "Keg Smash": { area: "circle", size: 10, status: "kegSmash" },
  "Celestial Brew": { status: "celestialBrew" },
  "Fists of Fury": { area: "cone", size: 15, fromSelf: true, status: "stunned" },
  // druid
  "Starfall": { area: "circle", size: 20, status: "moonfire" },
  "Rake": { status: "bleeding" },
  "Regrowth": { status: "regrowth" },
  // death knight
  "Blood Boil": { area: "circle", size: 10, fromSelf: true, status: "bloodPlague" },
  "Frost Strike (critical hit)": { status: "chilled" },
  "Scourge Strike": { status: "virulentPlague" },
  "Outbreak": { area: "circle", size: 10, status: "virulentPlague" },
  // demon hunter
  "Sigil of Flame": { area: "circle", size: 10, status: "felburn" },
  // evoker
  "Disintegrate": { target: "area", area: "line", size: 60, fromSelf: true },
  "Reversion": { status: "reversion" },
  "Eruption": { area: "circle", size: 10, status: "burning" },
  "Ebon Might": { status: "ebonMight" },
};

/* Dual wielders: every spec, or only the listed ones. */
const DUAL = { rogue: true, demonHunter: true, monk: true, warrior: ["Fury"], deathKnight: ["Frost"], druid: ["Feral", "Guardian"], shaman: ["Enhancement"] };

const SHAPE = {
  greataxe: "axe", axe: "axe", warhammer: "hammer", maul: "hammer", mace: "hammer", dagger: "dagger",
  greatsword: "sword", sword: "sword", longsword: "sword", scimitar: "sword", claw: "claw", bite: "claw",
  flurry: "fist", unarmed: "fist", bow: "bow", crossbow: "bow", musket: "gun", rifle: "gun", warglaive: "glaive",
  spear: "spear", shield: "shield",
};

const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/** Everything the demo needs for one move. */
export function planFor(classKey, spec, beat) {
  const x = EXTRAS[beat.label] ?? {};
  const self = beat.style === "heal" || beat.style === "buff";
  const target = x.target ?? (self ? "self" : beat.style === "burst" ? "area" : "enemy");
  const stance = beat.style === "melee" ? "melee" : beat.style === "ranged" || beat.style === "gun" ? "ranged" : "spell";
  const dualRule = DUAL[classKey];
  const dual = stance === "melee" && !beat.offhand && (dualRule === true || (Array.isArray(dualRule) && dualRule.includes(spec)));
  const shape = SHAPE[beat.weapon] ?? (stance === "ranged" ? (beat.style === "gun" ? "gun" : "bow") : "sword");
  const color = ELEMENT_COLORS[beat.element] ?? "#ffd100";
  const area = target === "area" ? { shape: x.area ?? "circle", size: x.size ?? 20, fromSelf: !!x.fromSelf } : null;
  const range = stance === "melee" ? 5 : beat.weapon === "warglaive" ? 30 : beat.style === "gun" ? 120 : beat.weapon === "bow" ? 150 : 120;
  const fx = beat.style === "melee" || (beat.style === "ranged" && beat.weapon === "claw") ? "melee"
    : beat.style === "gun" ? "bullet"
    : beat.style === "ranged" ? (beat.weapon === "warglaive" ? "glaive" : "arrow")
    : beat.style === "heal" ? "heal" : beat.style === "buff" ? "buff"
    : area?.shape === "cone" ? "cone" : area?.shape === "line" ? "line" : area ? "burst" : "orb";
  const verb = stance === "spell" ? "Cast" : "Use";
  let banner;
  if (target === "self") banner = "Targets you";
  else if (target === "enemy") banner = stance === "melee" ? "Select 1 enemy within reach (5 ft)" : `Select 1 enemy within ${range} ft`;
  else if (area.shape === "cone") banner = `Aim a ${area.size}-ft cone from yourself`;
  else if (area.shape === "line") banner = `Aim a ${area.size}-ft line from yourself`;
  else if (area.fromSelf) banner = `A ${area.size}-ft burst around you`;
  else banner = `Place a ${area.size}-ft radius area within ${range} ft`;
  const n = 7 + (hash(beat.label) % 10);
  const amount = beat.crit ? n * 2 : n;
  const status = x.status ? { key: x.status, ...STATUS_LOOK[x.status] } : null;
  return {
    label: beat.label, target, stance, dual, color, area, range, banner, fx,
    warglaive: beat.weapon === "warglaive",
    weapons: stance === "spell" ? [] : dual ? [{ shape, hand: "main" }, { shape, hand: "off" }]
      : stance === "melee" && beat.offhand ? [{ shape, hand: "main" }, { shape: SHAPE[beat.offhand] ?? beat.offhand, hand: "off" }]
      : [{ shape, hand: "main" }],
    question: target === "self" ? `${verb} ${beat.label.replace(/ \(.*\)$/, "")} on yourself?` : `${verb} ${beat.label.replace(/ \(.*\)$/, "")}?`,
    yes: verb,
    float: beat.style === "heal" ? `+${amount}` : beat.style === "buff" ? beat.label : `-${amount}${beat.crit ? "!" : ""}`,
    floatKind: beat.style === "heal" ? "heal" : beat.style === "buff" ? "buff" : beat.crit ? "crit" : "hit",
    status,
    beat,
  };
}

export function plansFor(classKey, spec) {
  if (!CLASSES[classKey]) return [];
  return beatsFor(classKey, spec).map((b) => planFor(classKey, spec, b));
}

/* -------------------------- SVG weapon silhouettes -------------------------- */
/* Drawn pointing up from the grip at (0,0). */
export function weaponSvg(shape) {
  switch (shape) {
    case "axe": return `<path class="w-wood" d="M-2 14 L-2 -62 L2 -62 L2 14 Z"/><path class="w-metal" d="M2 -60 Q26 -66 30 -44 Q24 -30 2 -36 Z"/><path class="w-metal" d="M-2 -60 Q-20 -62 -22 -48 Q-16 -38 -2 -40 Z"/>`;
    case "hammer": return `<path class="w-wood" d="M-2 14 L-2 -52 L2 -52 L2 14 Z"/><rect class="w-metal" x="-14" y="-66" width="28" height="16" rx="2"/>`;
    case "dagger": return `<rect class="w-wood" x="-2" y="0" width="4" height="10"/><rect class="w-metal" x="-7" y="-2" width="14" height="3"/><path class="w-metal" d="M-3 -2 L0 -34 L3 -2 Z"/>`;
    // warglaive (original design): a blade at each end, tilted slightly toward the wielder, a guard in the
    // middle and the handle behind it. Drawn across the aim: "up" (away from the wielder) is -y.
    case "glaive": return `<rect class="w-grip" x="-10" y="-3" width="20" height="7" rx="2.5"/><path class="w-grip-wrap" d="M-6 -3 L-4 4 M-1 -3 L1 4 M4 -3 L6 4"/>`
      + `<path class="w-blade" d="M10 -17 C30 -27 53 -20 68 8 C52 -6 32 -8 12 -6 Z"/><path class="w-blade" d="M-10 -17 C-30 -27 -53 -20 -68 8 C-52 -6 -32 -8 -12 -6 Z"/>`
      + `<path class="w-fel-edge" d="M12 -18.5 C31 -27.5 52 -21 66 4"/><path class="w-fel-edge" d="M-12 -18.5 C-31 -27.5 -52 -21 -66 4"/>`
      + `<path class="w-guard" d="M0 -25 L13 -19 L15 -7 L0 -2 L-15 -7 L-13 -19 Z"/><path class="w-guard-ridge" d="M-13 -13 L13 -13"/><circle class="w-gem" cx="0" cy="-13" r="3.6"/>`;
    case "fist": return `<circle class="w-accent" cx="0" cy="-10" r="10"/><path class="w-skin" d="M-8 -14 L8 -14 L8 -4 L-8 -4 Z"/>`;
    case "claw": return `<path class="w-accent w-stroke" d="M-8 0 Q-12 -20 -4 -34 M0 0 Q-2 -22 6 -38 M8 0 Q8 -20 14 -32"/>`;
    case "bow": return `<path class="w-wood w-stroke" d="M0 -46 Q26 0 0 46" fill="none"/><path class="w-string" d="M0 -46 L0 46"/>`;
    case "spear": return `<path class="w-wood" d="M-2 16 L-2 -60 L2 -60 L2 16 Z"/><path class="w-metal" d="M0 -84 L7 -62 L0 -56 L-7 -62 Z"/><path class="w-accent" d="M-5 -56 L5 -56 L3 -50 L-3 -50 Z"/>`;
    case "shield": return `<path class="w-metal" d="M-20 -46 L20 -46 L20 -12 Q20 10 0 22 Q-20 10 -20 -12 Z"/><path class="w-accent" d="M-13 -39 L13 -39 L13 -13 Q13 3 0 12 Q-13 3 -13 -13 Z" opacity=".75"/><circle class="w-metal" cx="0" cy="-16" r="5"/>`;
    case "gun": return `<rect class="w-metal" x="-4" y="-62" width="7" height="44"/><path class="w-wood" d="M-6 -20 L5 -20 L9 10 L-8 10 Z"/>`;
    default: return `<rect class="w-wood" x="-2" y="2" width="4" height="12"/><rect class="w-metal" x="-10" y="-1" width="20" height="4"/><path class="w-metal" d="M-4 -1 L-4 -60 L0 -70 L4 -60 L4 -1 Z"/>`;
  }
}

/* --------------------------- the in-window director --------------------------- */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NS = "http://www.w3.org/2000/svg";
const { hero: HOME, dummy: DUMMY, meleeSpot: SPOT, token: R } = SCENE;
const deg = (rad) => (rad * 180) / Math.PI;
const tr = (p) => `translate(${p.x}px, ${p.y}px)`;

function svgEl(tag, attrs = {}, html = "") {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (html) el.innerHTML = html;
  return el;
}

/** Runs the class demo on the overhead battle map. One instance per render. */
export class ArenaDirector {
  constructor(root, plans, { onBeat } = {}) {
    this.root = root;
    this.arena = root.querySelector(".acc-arena");
    this.svg = this.arena?.querySelector("svg");
    this.plans = plans;
    this.onBeat = onBeat;
    this.i = 0;
    this.token = 0;
    this.pos = { ...HOME };
    // follows "Title screen motion": only Still skips the animation (Automatic and Gentle play it)
    let motion = "auto";
    try { motion = game.settings.get("azeroth-character-creator", "splashMotion") ?? "auto"; } catch { /* default */ }
    this.reduced = motion === "still";
  }

  start() { this.loop(this.token); }
  stop() { this.token++; this.reset(); }
  jump(i) { this.token++; this.i = i; this.loop(this.token); }
  $(sel) { return this.arena.querySelector(sel); }

  anim(el, frames, opts) {
    if (!el?.animate) return Promise.resolve();
    const a = el.animate(frames, { fill: "forwards", easing: "ease-out", ...opts, duration: this.reduced ? 1 : opts.duration });
    return a.finished.catch(() => {});
  }

  setHero(p) {
    this.pos = { ...p };
    const h = this.$(".ov-hero");
    h.getAnimations?.().forEach((a) => a.cancel());
    h.style.transform = tr(p);
  }

  async walk(to, ms = 520) {
    const h = this.$(".ov-hero");
    const from = { ...this.pos };
    await this.anim(h, [{ transform: tr(from) }, { transform: tr(to) }], { duration: ms, easing: "ease-in-out" });
    this.setHero(to);
  }

  reset() {
    const a = this.arena;
    if (!a) return;
    a.className = a.className.split(" ").filter((c) => !/^(st-|ph-)/.test(c)).join(" ");
    a.querySelectorAll(".show, .pressed, .hover, .selected, .locked").forEach((el) => el.classList.remove("show", "pressed", "hover", "selected", "locked"));
    this.$(".acc-fx")?.replaceChildren();
    this.svg?.getAnimations?.({ subtree: true }).forEach((x) => x.cancel());
    this.setHero(HOME);
    const ret = this.$(".acc-reticle");
    if (ret) { ret.style.transition = "none"; ret.style.transform = tr({ x: HOME.x + 40, y: HOME.y }); }
  }

  async loop(token) {
    while (this.arena?.isConnected && token === this.token) {
      const plan = this.plans[this.i % this.plans.length];
      this.onBeat?.(this.i % this.plans.length, plan);
      await this.play(plan, token);
      if (token !== this.token) return;
      this.i += 1;
    }
  }

  /* ---------- geometry for the current beat ---------- */
  layout(p) {
    const H = { ...this.pos };
    const aimAt = DUMMY;
    const ang = Math.atan2(aimAt.y - H.y, aimAt.x - H.x);
    const dir = { x: Math.cos(ang), y: Math.sin(ang) };
    const ft = (n) => n * (SCENE.grid / 5);
    const area = this.$(".acc-area");
    area.dataset.shape = p.area?.shape ?? "";
    area.dataset.self = p.area?.fromSelf ? "1" : "";
    let center = DUMMY;
    if (p.area?.shape === "circle" && !p.area.fromSelf) {
      const c = area.querySelector(".ar-circle");
      c.setAttribute("cx", DUMMY.x); c.setAttribute("cy", DUMMY.y); c.setAttribute("r", Math.min(ft(p.area.size), 110));
    } else if (p.area?.shape === "circle") {
      const c = area.querySelector(".ar-burst");
      c.setAttribute("cx", H.x); c.setAttribute("cy", H.y); c.setAttribute("r", R + ft(p.area.size));
      center = { x: H.x + dir.x * 60, y: H.y + dir.y * 60 };
    } else if (p.area?.shape === "cone") {
      const L = Math.min(ft(p.area.size), 320), half = Math.atan(0.5);
      const p1 = { x: H.x + Math.cos(ang - half) * L, y: H.y + Math.sin(ang - half) * L };
      const p2 = { x: H.x + Math.cos(ang + half) * L, y: H.y + Math.sin(ang + half) * L };
      area.querySelector(".ar-cone").setAttribute("d", `M${H.x} ${H.y} L${p1.x} ${p1.y} A${L} ${L} 0 0 1 ${p2.x} ${p2.y} Z`);
      center = { x: H.x + dir.x * L * 0.6, y: H.y + dir.y * L * 0.6 };
    } else if (p.area?.shape === "line") {
      const L = Math.min(ft(p.area.size), 520), w = 20, n = { x: -dir.y * w, y: dir.x * w };
      const e = { x: H.x + dir.x * L, y: H.y + dir.y * L };
      area.querySelector(".ar-line").setAttribute("d", `M${H.x + n.x} ${H.y + n.y} L${e.x + n.x} ${e.y + n.y} L${e.x - n.x} ${e.y - n.y} L${H.x - n.x} ${H.y - n.y} Z`);
      center = { x: H.x + dir.x * 200, y: H.y + dir.y * 200 };
    }
    const reach = this.$(".ov-reach");
    const rangePx = R + ft(p.range);
    reach.setAttribute("cx", H.x); reach.setAttribute("cy", H.y); reach.setAttribute("r", rangePx);
    reach.dataset.show = rangePx <= 320 ? "1" : "";
    return { H, ang, dir, center, L: p.area ? Math.min(ft(p.area.size), 520) : 0 };
  }

  placeStance(p, ang) {
    const a = deg(ang);
    const main = this.$(".st-main"), off = this.$(".st-off"), front = this.$(".st-front");
    main.innerHTML = p.stance === "melee" ? weaponSvg(p.weapons[0].shape) : "";
    off.innerHTML = p.weapons[1] ? weaponSvg(p.weapons[1].shape) : "";
    front.innerHTML = p.stance === "ranged" ? weaponSvg(p.weapons[0].shape) : "";
    // same angles as Azeroth Combat on the canvas: main hand +45°, off hand +240°, ranged at the aim
    main.setAttribute("transform", `rotate(${a + 45}) translate(${R + 6} 0) rotate(90) scale(.62)`);
    off.setAttribute("transform", `rotate(${a + 240}) translate(${R + 3} 0) rotate(90) scale(.52)`);
    const shape = p.weapons[0]?.shape;
    front.setAttribute("transform", shape === "bow" ? `rotate(${a}) translate(${R + 8} 0) scale(.6)` : `rotate(${a}) translate(${R + 4} 0) rotate(90) scale(.6)`);
  }

  /* ---------- the effects ---------- */
  async hit(p, g) {
    const fx = this.$(".acc-fx");
    const add = (tag, attrs, html) => fx.appendChild(svgEl(tag, attrs, html));
    const { H, ang, dir } = g;
    const T = DUMMY;
    const impact = async (at = T, r = 26) => {
      const c = add("circle", { r, fill: "url(#ov-glow)", class: "fxm" });
      this.anim(this.$(".acc-dummy"), [{ transform: "translate(0,0)" }, { transform: `translate(${dir.x * 5}px, ${dir.y * 5}px)` }, { transform: "translate(0,0)" }], { duration: 260 });
      await this.anim(c, [{ transform: `${tr(at)} scale(.2)`, opacity: 1 }, { transform: `${tr(at)} scale(1.4)`, opacity: 0 }], { duration: 420 });
    };
    const travel = (el, from, to, ms, spin = 0) =>
      this.anim(el, [{ transform: `${tr(from)} rotate(${deg(ang)}deg)`, opacity: 1 }, { transform: `${tr(to)} rotate(${deg(ang) + spin}deg)`, opacity: 1 }], { duration: ms, easing: "linear" });
    switch (p.fx) {
      case "melee": {
        const hero = this.$(".ov-hero");
        this.anim(hero, [{ transform: tr(H) }, { transform: tr({ x: H.x + dir.x * 12, y: H.y + dir.y * 12 }) }, { transform: tr(H) }], { duration: 320, easing: "ease-in-out" });
        const arc = (mirror, delay) => {
          const el = add("path", { d: "M-26 -10 Q0 18 26 -10", class: "fx-slash fxm", "stroke-dasharray": "70", "stroke-dashoffset": "70" });
          const rot = deg(ang) + 90 + (mirror ? 50 : -50);
          return this.anim(el, [{ transform: `${tr(T)} rotate(${rot}deg)`, strokeDashoffset: 70, opacity: 1 }, { transform: `${tr(T)} rotate(${rot}deg)`, strokeDashoffset: 0, opacity: 1, offset: 0.6 }, { transform: `${tr(T)} rotate(${rot}deg)`, strokeDashoffset: 0, opacity: 0 }], { duration: 420, delay });
        };
        arc(false, 120);
        if (p.dual || p.warglaive || p.beat.crit) arc(true, 260);
        await sleep(this.reduced ? 0 : 220);
        await impact();
        break;
      }
      case "arrow": {
        const el = add("path", { d: "M-14 0 L10 0 M4 -5 L12 0 L4 5", class: "fx-arrow fxm" });
        await travel(el, { x: H.x + dir.x * 24, y: H.y + dir.y * 24 }, T, 420);
        el.remove();
        await impact();
        break;
      }
      case "bullet": {
        const m = { x: H.x + dir.x * 26, y: H.y + dir.y * 26 };
        const flash = add("circle", { r: 9, fill: "url(#ov-glow)", class: "fxm" });
        this.anim(flash, [{ transform: `${tr(m)} scale(.4)`, opacity: 1 }, { transform: `${tr(m)} scale(1.6)`, opacity: 0 }], { duration: 260 });
        const len = Math.hypot(T.x - m.x, T.y - m.y);
        const st = add("line", { x1: m.x, y1: m.y, x2: T.x, y2: T.y, class: "fx-streak", "stroke-dasharray": len, "stroke-dashoffset": len });
        await this.anim(st, [{ strokeDashoffset: len, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: 0.6 }, { strokeDashoffset: 0, opacity: 0 }], { duration: 260 });
        await impact();
        break;
      }
      case "glaive": {
        const el = add("g", { class: "fxm fx-glaive" }, `<g transform="scale(.5)">${weaponSvg("glaive")}</g>`);
        await travel(el, H, T, 420, 900);
        impact();
        await travel(el, T, H, 420, 1800);
        el.remove();
        break;
      }
      case "orb": {
        const len = Math.hypot(T.x - H.x, T.y - H.y);
        const trail = add("line", { x1: H.x, y1: H.y, x2: T.x, y2: T.y, class: "fx-trail", "stroke-dasharray": len, "stroke-dashoffset": len });
        this.anim(trail, [{ strokeDashoffset: len, opacity: .9 }, { strokeDashoffset: 0, opacity: .6, offset: .85 }, { strokeDashoffset: 0, opacity: 0 }], { duration: 640, easing: "ease-in" });
        const orb = add("circle", { r: 11, fill: "url(#ov-glow)", class: "fxm" });
        await this.anim(orb, [{ transform: `${tr(H)} scale(.6)` }, { transform: `${tr(T)} scale(1.15)` }], { duration: 560, easing: "ease-in" });
        orb.remove();
        await impact(T, 34);
        break;
      }
      case "burst": {
        const self = p.area?.fromSelf;
        const at = self ? H : T;
        const r = self ? R + p.area.size * 8 : Math.min(p.area.size * 8, 110);
        const c = add("circle", { r, fill: "url(#ov-glow)", class: "fxm" });
        if (!self) this.anim(this.$(".acc-dummy"), [{ transform: "translate(0,0)" }, { transform: `translate(${dir.x * 5}px, ${dir.y * 5}px)` }, { transform: "translate(0,0)" }], { duration: 300, delay: 200 });
        await this.anim(c, [{ transform: `${tr(at)} scale(.1)`, opacity: 1 }, { transform: `${tr(at)} scale(1)`, opacity: .9, offset: .45 }, { transform: `${tr(at)} scale(1.15)`, opacity: 0 }], { duration: 760 });
        break;
      }
      case "cone": {
        const d = this.$(".ar-cone").getAttribute("d");
        const el = add("path", { d, class: "fx-cone", style: `transform-origin: ${H.x}px ${H.y}px` });
        this.anim(this.$(".acc-dummy"), [{ transform: "translate(0,0)" }, { transform: `translate(${dir.x * 5}px, ${dir.y * 5}px)` }, { transform: "translate(0,0)" }], { duration: 300, delay: 250 });
        await this.anim(el, [{ transform: "scale(.2)", opacity: .95 }, { transform: "scale(1)", opacity: .85, offset: .55 }, { transform: "scale(1.04)", opacity: 0 }], { duration: 760 });
        break;
      }
      case "line": {
        const e = { x: H.x + dir.x * g.L, y: H.y + dir.y * g.L };
        const el = add("line", { x1: H.x, y1: H.y, x2: e.x, y2: e.y, class: "fx-beam", "stroke-dasharray": g.L, "stroke-dashoffset": g.L });
        this.anim(this.$(".acc-dummy"), [{ transform: "translate(0,0)" }, { transform: `translate(${dir.x * 4}px, ${dir.y * 4}px)` }, { transform: "translate(0,0)" }], { duration: 160, iterations: 3, delay: 200 });
        await this.anim(el, [{ strokeDashoffset: g.L, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: .3 }, { strokeDashoffset: 0, opacity: .6, offset: .5 }, { strokeDashoffset: 0, opacity: 1, offset: .7 }, { strokeDashoffset: 0, opacity: 0 }], { duration: 900 });
        break;
      }
      case "heal": {
        const ring = add("circle", { r: R + 8, class: "fx-ring fxm" });
        this.anim(ring, [{ transform: `${tr(H)} scale(.6)`, opacity: 1 }, { transform: `${tr(H)} scale(1.4)`, opacity: 0 }], { duration: 800 });
        const sparks = [0, 60, 120, 180, 240, 300].map((a2, k) => {
          const pt = { x: H.x + Math.cos((a2 * Math.PI) / 180) * 14, y: H.y + Math.sin((a2 * Math.PI) / 180) * 14 };
          const c = add("circle", { r: 3.5, class: "fx-spark fxm" });
          return this.anim(c, [{ transform: tr(pt), opacity: 0 }, { transform: tr({ x: pt.x, y: pt.y - 8 }), opacity: 1, offset: .25 }, { transform: tr({ x: pt.x, y: pt.y - 34 }), opacity: 0 }], { duration: 900, delay: k * 60 });
        });
        await Promise.all(sparks);
        break;
      }
      case "buff": {
        for (const delay of [0, 220]) {
          const ring = add("circle", { r: R + 4, class: "fx-ring fxm" });
          this.anim(ring, [{ transform: `${tr(H)} scale(1)`, opacity: 1 }, { transform: `${tr(H)} scale(2.1)`, opacity: 0 }], { duration: 760, delay });
        }
        await sleep(this.reduced ? 0 : 760);
        break;
      }
    }
    if (p.beat.crit) {
      const t = add("text", { class: "fx-crit fxm", "text-anchor": "middle" }, "CRITICAL!");
      this.anim(this.svg.querySelector(".ov-map"), [{ transform: "translate(0,0)" }, { transform: "translate(-4px,2px)" }, { transform: "translate(4px,-2px)" }, { transform: "translate(0,0)" }], { duration: 300 });
      this.anim(t, [{ transform: `${tr({ x: T.x, y: T.y - 44 })} scale(.4)`, opacity: 0 }, { transform: `${tr({ x: T.x, y: T.y - 44 })} scale(1.2)`, opacity: 1, offset: .25 }, { transform: `${tr({ x: T.x, y: T.y - 50 })} scale(1)`, opacity: 0 }], { duration: 1300 });
    }
  }

  async play(p, token) {
    const a = this.arena;
    const live = () => token === this.token && a.isConnected;
    const wait = async (ms) => { await sleep(this.reduced ? Math.min(ms, 250) : ms); return live(); };
    this.reset();
    a.style.setProperty("--fx", p.color);
    a.style.setProperty("--st", p.status?.color ?? p.color);

    this.$(".acc-ab-title").textContent = p.label.replace(/ \(.*\)$/, "");
    this.$(".acc-ab-text").textContent = p.banner;
    this.$(".acc-ab-q").textContent = p.question;
    this.$(".acc-ab-yes").textContent = p.yes;
    this.$(".acc-arena-beat").textContent = p.label;
    const self = p.target === "self";
    const statusOnSelf = !!(p.status?.self || self);
    a.querySelectorAll(".acc-status").forEach((el) => el.setAttribute("data-style", ""));

    // melee: step up next to the dummy first
    if (p.stance === "melee" && p.target === "enemy") {
      if (!(await wait(150))) return;
      a.classList.add("ph-adjacent");
      await this.walk(SPOT);
      if (!live()) return;
    }
    const g = this.layout(p);
    this.placeStance(p, g.ang);

    // 1. confirm popup (self moves light up your token first)
    if (self) {
      a.classList.add(`st-${p.stance}`);
      this.$(".acc-self-ring").classList.add("show");
      if (!(await wait(450))) return;
    }
    this.$(".acc-ab-popup").classList.add("show");
    if (!(await wait(900))) return;
    this.$(".acc-ab-yes").classList.add("pressed");
    if (!(await wait(220))) return;
    this.$(".acc-ab-popup").classList.remove("show");

    if (!self) {
      // 2. ready stance, banner, reach ring, reticle
      a.classList.add(`st-${p.stance}`);
      this.$(".acc-ab-banner").classList.add("show");
      if (this.$(".ov-reach").dataset.show && !p.area?.fromSelf) this.$(".ov-reach").classList.add("show");
      const ret = this.$(".acc-reticle");
      ret.style.transition = "none";
      ret.style.transform = tr({ x: g.H.x + g.dir.x * 44, y: g.H.y + g.dir.y * 44 });
      ret.classList.add("show");
      if (!(await wait(350))) return;
      const dest = p.target === "area" ? g.center : DUMMY;
      ret.style.transition = "transform .75s cubic-bezier(.45,.05,.3,1)";
      ret.style.transform = tr(dest);
      if (p.area) this.$(".acc-area").classList.add("show");
      if (!(await wait(800))) return;
      // 3. hover glow, click to select or lock the area
      if (p.target === "enemy") this.$(".acc-dummy").classList.add("hover");
      if (!(await wait(380))) return;
      ret.classList.add("pressed");
      if (p.target === "enemy") this.$(".acc-target-ring").classList.add("selected");
      else this.$(".acc-area").classList.add("locked");
      if (!(await wait(420))) return;
      ret.classList.remove("show");
      // 4. Confirm
      this.$(".acc-ab-confirm").classList.add("show");
      if (!(await wait(650))) return;
      this.$(".acc-ab-go").classList.add("pressed");
      if (!(await wait(240))) return;
      this.$(".acc-ab-confirm").classList.remove("show");
      this.$(".acc-ab-banner").classList.remove("show");
      this.$(".ov-reach").classList.remove("show");
      this.$(".acc-dummy").classList.remove("hover");
    }

    // 5. the hit
    a.classList.remove("st-melee", "st-ranged", "st-spell");
    this.$(".acc-self-ring").classList.remove("show");
    a.classList.add("ph-caption");
    await this.hit(p, g);
    this.$(".acc-area").classList.remove("show", "locked");
    if (!live()) return;

    // 6. the number and the status it leaves
    const at = self ? this.pos : DUMMY;
    const fl = this.$(".acc-fx").appendChild(svgEl("text", { class: `acc-float acc-float-${p.floatKind}`, "text-anchor": "middle" }, p.float.replace(/[<&]/g, "")));
    this.anim(fl, [{ transform: `${tr({ x: at.x, y: at.y - 26 })} scale(.7)`, opacity: 0 }, { transform: `${tr({ x: at.x, y: at.y - 32 })} scale(1.15)`, opacity: 1, offset: .15 }, { transform: `${tr({ x: at.x, y: at.y - 34 })} scale(1)`, opacity: 1, offset: .8 }, { transform: `${tr({ x: at.x, y: at.y - 52 })} scale(1)`, opacity: 0 }], { duration: 1600 });
    if (p.status) {
      const host = a.querySelector(statusOnSelf ? ".ov-hero" : ".ov-dummy");
      const ring = host.querySelector(".acc-status");
      ring.setAttribute("data-style", p.status.style);
      ring.classList.add("show");
      const icon = host.querySelector(".ov-status-icon");
      icon.querySelector("text").textContent = p.status.name[0];
      icon.classList.add("show");
      const pill = this.$(".acc-ab-status");
      const sp = statusOnSelf ? this.pos : DUMMY;
      pill.textContent = p.status.name;
      pill.style.left = `${(sp.x / SCENE.w) * 100}%`;
      pill.style.top = `${((sp.y - 78) / SCENE.h) * 100}%`;
      pill.classList.add("show");
    }
    if (!(await wait(p.status ? 1900 : 1200))) return;
    this.$(".acc-target-ring").classList.remove("selected");
    if (this.pos.x !== HOME.x || this.pos.y !== HOME.y) { await this.walk(HOME, 480); a.classList.remove("ph-adjacent"); }
    await wait(250);
  }
}

/* ----------------------------- on the battlefield ----------------------------- */

/**
 * Play the moves on the real canvas. With Azeroth Combat active this uses its stance,
 * banner and Confirm button plus Azeroth FX's hit and a status-aura preview; otherwise
 * it falls back to the plain Azeroth FX showcase. Only the current user sees it.
 */
/**
 * Play the moves on the open scene. Uses your selected token and target when you have them; otherwise
 * stand-in tokens (your hero and a training dummy) are drawn for you alone and removed afterwards.
 * who: { art, color, initials, name } for the hero stand-in.
 */
export async function playOnBattlefield(plans, who = {}) {
  const combat = game.modules.get("azeroth-combat");
  const afx = game.modules.get("azeroth-fx")?.api;
  const stage = stageShowcase(who);
  const { source, target } = stage;
  try {
    if (combat?.active && typeof combat.api?.demo === "function") {
      for (const p of plans) await combat.api.demo(p, { source, target });
      return;
    }
    if (afx?.showcase) {
      const point = (t) => (t?.document ? t : { x: t.x, y: t.y });
      const started = Date.now();
      await afx.showcase(plans.map((p) => p.beat), { source: point(source), target: point(target), local: true, gap: 900 });
      // the sequence may resolve before its last effect fades
      const left = plans.length * 1700 + 600 - (Date.now() - started);
      if (left > 0) await sleep(left);
    }
  } finally {
    stage.end();
  }
}
