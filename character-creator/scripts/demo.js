/**
 * Azeroth Character Creator — class demos in the Azeroth Combat style.
 *
 * Each signature move plays the way it would at the table with Azeroth Combat:
 * icon pressed → "Cast X?" → ready stance (weapons behind you, bow in front, spell aura)
 * → banner + reticle → target glows and is selected (or an area is placed) → Confirm
 * → the Azeroth FX hit → damage number and the status aura it leaves (Burning, Poisoned...).
 */
import { CLASSES, ELEMENT_COLORS } from "./data.js";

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
  renewingMist: { name: "Renewing Mist", color: "#3ff3c0", style: "glow", self: true },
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
  "Vivify": { status: "renewingMist" },
  "Moonfire": { status: "moonfire", target: "enemy" },
  "Rejuvenation": { status: "rejuvenation" },
  "Shred": { status: "bleeding" },
  "Thrash": { status: "bleeding" },
  "Frenzied Regeneration": { status: "regen" },
  "Death Coil": { status: "frightened" },
  "Howling Blast": { status: "frostFever" },
  "Eye Beam": { target: "area", area: "line", size: 60, fromSelf: true, status: "felburn" },
  "Metamorphosis": { status: "metamorphosis" },
  "Fire Breath": { area: "cone", size: 30, fromSelf: true, status: "burning" },
  "Dream Breath": { status: "dreamBreath" },
};

/* Dual wielders: every spec, or only the listed ones. */
const DUAL = { rogue: true, demonHunter: true, monk: true, warrior: ["Fury"], deathKnight: ["Frost"], druid: ["Feral", "Guardian"] };

const SHAPE = {
  greataxe: "axe", axe: "axe", warhammer: "hammer", maul: "hammer", mace: "hammer", dagger: "dagger",
  greatsword: "sword", sword: "sword", longsword: "sword", scimitar: "glaive", claw: "claw", bite: "claw",
  flurry: "fist", unarmed: "fist", bow: "bow", crossbow: "bow", musket: "gun", rifle: "gun",
};

const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/** Everything the demo needs for one move. */
export function planFor(classKey, spec, beat) {
  const x = EXTRAS[beat.label] ?? {};
  const self = beat.style === "heal" || beat.style === "buff";
  const target = x.target ?? (self ? "self" : beat.style === "burst" ? "area" : "enemy");
  const stance = beat.style === "melee" ? "melee" : beat.style === "ranged" || beat.style === "gun" ? "ranged" : "spell";
  const dualRule = DUAL[classKey];
  const dual = stance === "melee" && (dualRule === true || (Array.isArray(dualRule) && dualRule.includes(spec)));
  const shape = SHAPE[beat.weapon] ?? (stance === "ranged" ? (beat.style === "gun" ? "gun" : "bow") : "sword");
  const color = ELEMENT_COLORS[beat.element] ?? "#ffd100";
  const area = target === "area" ? { shape: x.area ?? "circle", size: x.size ?? 20, fromSelf: !!x.fromSelf } : null;
  const range = stance === "melee" ? 5 : beat.style === "gun" ? 120 : beat.weapon === "bow" ? 150 : 120;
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
    label: beat.label, target, stance, dual, color, area, range, banner,
    weapons: stance === "spell" ? [] : dual ? [{ shape, hand: "main" }, { shape, hand: "off" }] : [{ shape, hand: "main" }],
    question: target === "self" ? `${verb} ${beat.label.replace(/ \(.*\)$/, "")} on yourself?` : `${verb} ${beat.label.replace(/ \(.*\)$/, "")}?`,
    yes: verb,
    float: beat.style === "heal" ? `+${amount}` : beat.style === "buff" ? beat.label : `-${amount}${beat.crit ? "!" : ""}`,
    floatKind: beat.style === "heal" ? "heal" : beat.style === "buff" ? "buff" : beat.crit ? "crit" : "hit",
    status,
    beat,
  };
}

export function plansFor(classKey, spec) {
  const c = CLASSES[classKey];
  if (!c) return [];
  return (c.specBeats?.[spec] ?? c.beats).map((b) => planFor(classKey, spec, b));
}

/* -------------------------- SVG weapon silhouettes -------------------------- */
/* Drawn pointing up from the grip at (0,0). */
export function weaponSvg(shape) {
  switch (shape) {
    case "axe": return `<path class="w-wood" d="M-2 14 L-2 -62 L2 -62 L2 14 Z"/><path class="w-metal" d="M2 -60 Q26 -66 30 -44 Q24 -30 2 -36 Z"/><path class="w-metal" d="M-2 -60 Q-20 -62 -22 -48 Q-16 -38 -2 -40 Z"/>`;
    case "hammer": return `<path class="w-wood" d="M-2 14 L-2 -52 L2 -52 L2 14 Z"/><rect class="w-metal" x="-14" y="-66" width="28" height="16" rx="2"/>`;
    case "dagger": return `<rect class="w-wood" x="-2" y="0" width="4" height="10"/><rect class="w-metal" x="-7" y="-2" width="14" height="3"/><path class="w-metal" d="M-3 -2 L0 -34 L3 -2 Z"/>`;
    case "glaive": return `<rect class="w-wood" x="-2" y="-6" width="4" height="18"/><path class="w-accent" d="M0 -6 Q-30 -36 -6 -70 Q-16 -36 6 -14 Q22 -30 18 -50 Q30 -26 0 -6 Z"/>`;
    case "fist": return `<circle class="w-accent" cx="0" cy="-10" r="10"/><path class="w-skin" d="M-8 -14 L8 -14 L8 -4 L-8 -4 Z"/>`;
    case "claw": return `<path class="w-accent w-stroke" d="M-8 0 Q-12 -20 -4 -34 M0 0 Q-2 -22 6 -38 M8 0 Q8 -20 14 -32"/>`;
    case "bow": return `<path class="w-wood w-stroke" d="M0 -46 Q26 0 0 46" fill="none"/><path class="w-string" d="M0 -46 L0 46"/>`;
    case "gun": return `<rect class="w-metal" x="-4" y="-62" width="7" height="44"/><path class="w-wood" d="M-6 -20 L5 -20 L9 10 L-8 10 Z"/>`;
    default: return `<rect class="w-wood" x="-2" y="2" width="4" height="12"/><rect class="w-metal" x="-10" y="-1" width="20" height="4"/><path class="w-metal" d="M-4 -1 L-4 -60 L0 -70 L4 -60 L4 -1 Z"/>`;
  }
}

/* --------------------------- the in-window director --------------------------- */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ORIGIN = { x: 130, y: 120 };     // champion center
const TARGET = { x: 478, y: 128 };     // dummy center

/** Runs the class demo in the creator's arena. One instance per render. */
export class ArenaDirector {
  constructor(root, plans, { onBeat } = {}) {
    this.root = root;
    this.arena = root.querySelector(".acc-arena");
    this.plans = plans;
    this.onBeat = onBeat;
    this.i = 0;
    this.token = 0;
    this.reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  }

  start() { this.loop(this.token); }
  stop() { this.token++; this.reset(); }
  jump(i) { this.token++; this.i = i; this.loop(this.token); }

  $(sel) { return this.arena.querySelector(sel); }

  reset() {
    const a = this.arena;
    if (!a) return;
    a.className = a.className.split(" ").filter((c) => !/^(fx-|st-|ph-)/.test(c)).join(" ");
    a.querySelectorAll(".show, .pressed, .hover, .selected, .locked").forEach((el) => el.classList.remove("show", "pressed", "hover", "selected", "locked"));
    const ret = this.$(".acc-reticle");
    if (ret) { ret.style.transition = "none"; ret.style.transform = `translate(${ORIGIN.x + 40}px, ${ORIGIN.y}px)`; }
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

  async play(p, token) {
    const a = this.arena;
    const live = () => token === this.token && a.isConnected;
    const wait = async (ms) => { await sleep(this.reduced ? Math.min(ms, 250) : ms); return live(); };
    this.reset();
    void a.offsetWidth;
    a.style.setProperty("--fx", p.color);
    a.style.setProperty("--st", p.status?.color ?? p.color);
    a.dataset.weaponShape = p.weapons[0]?.shape ?? "";

    // fill the overlays for this move
    this.$(".acc-ab-title").textContent = p.label.replace(/ \(.*\)$/, "");
    this.$(".acc-ab-text").textContent = p.banner;
    this.$(".acc-ab-q").textContent = p.question;
    this.$(".acc-ab-yes").textContent = p.yes;
    this.$(".acc-ab-cancel span").textContent = `Cancel`;
    this.$(".acc-float").textContent = p.float;
    this.$(".acc-float").setAttribute("class", `acc-float acc-float-${p.floatKind}`);
    const pill = this.$(".acc-ab-status");
    pill.textContent = p.status?.name ?? "";
    const stEl = a.querySelector(p.status?.self || p.target === "self" ? ".acc-status-self" : ".acc-status-target");
    a.querySelectorAll(".acc-status").forEach((el) => el.setAttribute("data-style", ""));
    if (p.status) stEl.setAttribute("data-style", p.status.style);
    const main = this.$(".st-main"), off = this.$(".st-off"), front = this.$(".st-front");
    main.innerHTML = p.stance === "melee" ? weaponSvg(p.weapons[0].shape) : "";
    off.innerHTML = p.dual ? weaponSvg(p.weapons[1].shape) : "";
    front.innerHTML = p.stance === "ranged" ? weaponSvg(p.weapons[0].shape) : "";
    front.setAttribute("transform", p.weapons[0]?.shape === "gun" ? "translate(150 104) rotate(90)" : "translate(166 112)");
    const area = this.$(".acc-area");
    area.dataset.shape = p.area?.shape ?? "";
    area.dataset.self = p.area?.fromSelf ? "1" : "";

    // 1. the icon box is pressed (handled by onBeat) and the popup asks
    const self = p.target === "self";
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
      // 2. ready stance + banner + reticle
      a.classList.add(`st-${p.stance}`);
      this.$(".acc-ab-banner").classList.add("show");
      if (p.stance !== "melee" && !p.area?.fromSelf) this.$(".acc-range").classList.add("show");
      const ret = this.$(".acc-reticle");
      ret.classList.add("show");
      if (!(await wait(350))) return;
      const dest = p.area?.fromSelf ? { x: ORIGIN.x + 150, y: TARGET.y } : TARGET;
      ret.style.transition = "transform .75s cubic-bezier(.45,.05,.3,1)";
      ret.style.transform = `translate(${dest.x}px, ${dest.y}px)`;
      if (p.area) area.classList.add("show");
      if (!(await wait(800))) return;
      // 3. hover glow, then click to select / lock
      if (p.target === "enemy") this.$(".acc-dummy").classList.add("hover");
      if (!(await wait(380))) return;
      ret.classList.add("pressed");
      if (p.target === "enemy") this.$(".acc-target-ring").classList.add("selected");
      else area.classList.add("locked");
      if (!(await wait(420))) return;
      ret.classList.remove("show");
      this.$(".acc-ab-confirm").classList.add("show");
      if (!(await wait(650))) return;
      this.$(".acc-ab-go").classList.add("pressed");
      if (!(await wait(240))) return;
      this.$(".acc-ab-confirm").classList.remove("show");
      this.$(".acc-ab-banner").classList.remove("show");
      this.$(".acc-range").classList.remove("show");
      this.$(".acc-dummy").classList.remove("hover");
    }

    // 4. the hit
    a.classList.remove("st-melee", "st-ranged", "st-spell");
    this.$(".acc-self-ring").classList.remove("show");
    area.classList.remove("show");
    const style = p.beat.style === "ranged" && p.beat.weapon === "claw" ? "melee" : p.beat.style;
    a.classList.add(`fx-${style}`);
    if (p.beat.crit) a.classList.add("fx-crit-on");
    this.$(".acc-arena-beat").textContent = p.label;
    a.classList.add("ph-caption");
    if (!(await wait(style === "melee" ? 650 : 1000))) return;

    // 5. the number and the status aura it leaves
    const float = this.$(".acc-float");
    float.setAttribute("x", self ? ORIGIN.x : TARGET.x);
    float.setAttribute("y", self ? 42 : 70);
    float.classList.add("show");
    if (p.status) { stEl.classList.add("show"); pill.classList.add("show"); pill.dataset.side = p.status.self || self ? "self" : "target"; }
    if (!(await wait(p.status ? 2100 : 1400))) return;
    this.$(".acc-target-ring").classList.remove("selected");
  }
}

/* ----------------------------- on the battlefield ----------------------------- */

/**
 * Play the moves on the real canvas. With Azeroth Combat active this uses its stance,
 * banner and Confirm button plus Azeroth FX's hit and a status-aura preview; otherwise
 * it falls back to the plain Azeroth FX showcase. Only the current user sees it.
 */
export async function playOnBattlefield(plans) {
  const combat = game.modules.get("azeroth-combat");
  const afx = game.modules.get("azeroth-fx")?.api;
  const source = canvas.tokens?.controlled?.[0] ?? null;
  const target = Array.from(game.user.targets ?? []).find((t) => t !== source) ?? null;
  if (combat?.active && typeof combat.api?.demo === "function") {
    for (const p of plans) await combat.api.demo(p, { source, target });
    return;
  }
  if (afx?.showcase) await afx.showcase(plans.map((p) => p.beat), { source: source ?? undefined, target: target ?? undefined, local: true, gap: 900 });
}
