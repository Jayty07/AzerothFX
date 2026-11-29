/**
 * Azeroth FX — status-effect auras.
 *
 * Every status effect a token can be given (the token HUD list, including ones other
 * modules add) gets an aura while it is active:
 *   • Token Magic FX installed → animated token filters (glows, fire, electricity, fumes, stone...)
 *   • JB2A installed           → an optional animated marker on top (hearts, chains, runes...)
 *   • neither                  → a built-in pulsing halo drawn on each player's screen
 * Each status can be restyled in Configure Settings → Azeroth FX → Status auras.
 */
import { MODULE_ID } from "./classify.js";
import { resolve } from "./play.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const hex = (c) => (typeof c === "number" ? c : parseInt(String(c ?? "#ffffff").replace("#", ""), 16) || 0xffffff);
const FLAG = "statusAuras";

/* --------------------------------- styles --------------------------------- */
/* Each style turns a color into Token Magic FX filters. */
const glow = (color, { strength = [2, 5], speed = 2200 } = {}) => ({
  filterType: "glow", outerStrength: strength[1], innerStrength: 0, color: hex(color), quality: 0.5, padding: 10,
  animated: { outerStrength: { active: true, loopDuration: speed, animType: "syncCosOscillation", val1: strength[0], val2: strength[1] } },
});
const xglow = (color, { thickness = 4.5, speed = 0.0018 } = {}) => ({
  filterType: "xglow", auraType: 2, color: hex(color), thickness, scale: 4, time: 0, auraIntensity: 1.6, subAuraIntensity: 0.8,
  threshold: 0.3, discard: true, animated: { time: { active: true, speed, animType: "move" } },
});
const outline = (color, { thickness = [1, 4], speed = 1200 } = {}) => ({
  filterType: "outline", color: hex(color), thickness: thickness[1], quality: 5, padding: 10,
  animated: { thickness: { active: true, loopDuration: speed, animType: "syncCosOscillation", val1: thickness[0], val2: thickness[1] } },
});
const adjust = (o) => ({ filterType: "adjustment", saturate: 1, brightness: 1, contrast: 1, gamma: 1, red: 1, green: 1, blue: 1, alpha: 1, ...o });
const moving = (filterType, color, extra = {}, speed = 0.001) => ({ filterType, color: hex(color), time: 0, ...extra, animated: { time: { active: true, speed, animType: "move" } } });

export const STYLES = {
  aura:     { label: "Aura (swirling)",          tmfx: (c) => [xglow(c)] },
  glow:     { label: "Pulsing glow",             tmfx: (c) => [glow(c)] },
  fastglow: { label: "Fast pulse",               tmfx: (c) => [glow(c, { strength: [1, 6], speed: 700 })] },
  outline:  { label: "Pulsing outline",          tmfx: (c) => [outline(c)] },
  bound:    { label: "Heavy outline (bound)",    tmfx: (c) => [outline(c, { thickness: [3, 5], speed: 2400 })] },
  toxic:    { label: "Toxic aura with fumes",    tmfx: (c) => [xglow(c, { thickness: 3 }), moving("fumes", c, { blend: 8 })] },
  fumes:    { label: "Sickly fumes",             tmfx: (c) => [moving("fumes", c, { blend: 8 }), glow(c, { strength: [1, 3] })] },
  fire:     { label: "Fire wreath",              tmfx: (c) => [moving("fire", c, { intensity: 1, amplitude: 1, blend: 2, fireBlend: 1 }, -0.0015), glow(c, { strength: [2, 4], speed: 900 })] },
  electric: { label: "Crackling electricity",    tmfx: (c) => [moving("electric", c, { blend: 1, intensity: 5 }, 0.002), glow(c, { strength: [1, 4], speed: 500 })] },
  smoke:    { label: "Dust and smoke",           tmfx: (c) => [moving("smoke", c, { blend: 2, dimX: 1, dimY: 1 })] },
  shadow:   { label: "Creeping darkness",        tmfx: (c) => [moving("fog", c, { density: 0.55, dimX: 1, dimY: 1 }, 2.2), glow(c, { strength: [1, 3], speed: 3000 })] },
  ghost:    { label: "Ghostly (translucent)",    tmfx: (c) => [adjust({ alpha: 0.55, brightness: 1.25, saturate: 0.35 }), glow(c, { strength: [1, 3], speed: 3200 })] },
  stone:    { label: "Turned to stone",          tmfx: (c) => [adjust({ saturate: 0, brightness: 0.85, contrast: 1.25 }), outline(c, { thickness: [2, 2] })] },
  fade:     { label: "Drained (gray and dim)",   tmfx: (c) => [adjust({ saturate: 0.2, brightness: 0.6 }), glow(c, { strength: [1, 2.5], speed: 4000 })] },
  tremble:  { label: "Trembling",                tmfx: (c) => [{ filterType: "transform", padding: 50, animated: { translationX: { active: true, animType: "sinOscillation", val1: -0.012, val2: 0.012, loopDuration: 160 } } }, glow(c, { strength: [1, 4], speed: 1400 })] },
  float:    { label: "Floating (drop shadow)",   tmfx: () => [{ filterType: "shadow", rotation: 35, blur: 2, quality: 5, distance: 28, alpha: 0.6, padding: 40, shadowOnly: false, color: 0x000000, animated: { distance: { active: true, loopDuration: 2600, animType: "syncCosOscillation", val1: 18, val2: 34 } } }] },
  ripple:   { label: "Ripples",                  tmfx: (c) => [moving("ripples", c, { alphaDiscard: false }, 0.0005)] },
};

/* ------------------------------- the presets ------------------------------- */
/* m = JB2A marker candidates (first that exists is used), below = marker under the token */
const MARK = {
  heart: ["jb2a.markers.heart.pink", "jb2a.markers.heart", "jb2a.icon.heart"],
  fear: ["jb2a.markers.fear.dark_purple", "jb2a.markers.fear", "jb2a.icon.fear"],
  poison: ["jb2a.markers.poison.dark_green", "jb2a.markers.poison", "jb2a.icon.poison"],
  stun: ["jb2a.markers.stun.dark_teal", "jb2a.markers.stun", "jb2a.icon.stun"],
  chain: ["jb2a.markers.chain.standard.loop", "jb2a.markers.chain", "jb2a.icon.net"],
  sleep: ["jb2a.markers.sleep", "jb2a.sleep.symbol", "jb2a.icon.sleep"],
  curse: ["jb2a.condition.curse", "jb2a.markers.skull", "jb2a.icon.skull"],
  flames: ["jb2a.flames.01.orange", "jb2a.flames.01", "jb2a.flames"],
  blood: ["jb2a.liquid.splash.red", "jb2a.liquid.blob.red", "jb2a.icon.drop.red"],
  spark: ["jb2a.static_electricity.01.blue", "jb2a.static_electricity"],
  mark: ["jb2a.hunters_mark.loop", "jb2a.hunters_mark"],
  runes: ["jb2a.magic_signs.circle.02.abjuration.loop.yellow", "jb2a.magic_signs.circle.02.abjuration.loop", "jb2a.extras.tmfx.runes.circle.simple.abjuration"],
};

export const PRESETS = {
  // core conditions
  blinded:       { style: "shadow",   color: "#2e2e4a" },
  charmed:       { style: "aura",     color: "#ff69b4", m: MARK.heart },
  deafened:      { style: "ripple",   color: "#9aa0a6" },
  diseased:      { style: "fumes",    color: "#a4c639" },
  exhaustion:    { style: "fade",     color: "#8b6b4a" },
  frightened:    { style: "tremble",  color: "#7b2cbf", m: MARK.fear },
  grappled:      { style: "outline",  color: "#ff8c00", m: MARK.chain },
  incapacitated: { style: "fade",     color: "#a0a0a0" },
  invisible:     { style: "ghost",    color: "#bfe6ff" },
  paralyzed:     { style: "electric", color: "#4fc3f7", m: MARK.spark },
  petrified:     { style: "stone",    color: "#9e9e9e" },
  poisoned:      { style: "toxic",    color: "#3cb043", m: MARK.poison },
  prone:         { style: "glow",     color: "#8b5a2b" },
  restrained:    { style: "bound",    color: "#a0522d", m: MARK.chain },
  silenced:      { style: "ripple",   color: "#78909c" },
  stunned:       { style: "electric", color: "#ffeb3b", m: MARK.stun },
  surprised:     { style: "fastglow", color: "#ffd54f" },
  transformed:   { style: "aura",     color: "#76ff03" },
  unconscious:   { style: "fade",     color: "#5c6bc0", m: MARK.sleep },
  // dnd5e extras
  bleeding:      { style: "aura",     color: "#b00020", m: MARK.blood },
  burning:       { style: "fire",     color: "#ff6d00", m: MARK.flames },
  burrowing:     { style: "smoke",    color: "#795548" },
  concentrating: { style: "glow",     color: "#ffd100", m: MARK.runes, below: true },
  cursed:        { style: "shadow",   color: "#6a1b9a", m: MARK.curse },
  dead:          { style: "fade",     color: "#4a0000" },
  dodging:       { style: "outline",  color: "#3fc7eb" },
  dashing:       { style: "fastglow", color: "#fff468" },
  disengaged:    { style: "glow",     color: "#aad372" },
  ethereal:      { style: "ghost",    color: "#e0f7fa" },
  flying:        { style: "float",    color: "#87ceeb" },
  hovering:      { style: "float",    color: "#b3e5fc" },
  hiding:        { style: "shadow",   color: "#263238" },
  marked:        { style: "outline",  color: "#c41e3a", m: MARK.mark },
  sleeping:      { style: "fade",     color: "#3949ab", m: MARK.sleep },
  stable:        { style: "glow",     color: "#66bb6a" },
  suffocation:   { style: "aura",     color: "#5e35b1" },
  // off by default (bookkeeping statuses)
  dehydration:   { style: "fade",     color: "#d7a86e", off: true },
  malnutrition:  { style: "fade",     color: "#bcaaa4", off: true },
  encumbered:    { style: "glow",     color: "#9e9e9e", off: true },
  heavilyEncumbered: { style: "glow", color: "#757575", off: true },
  exceedingCarryingCapacity: { style: "glow", color: "#616161", off: true },
  coverHalf:     { style: "outline",  color: "#90a4ae", off: true },
  coverThreeQuarters: { style: "outline", color: "#78909c", off: true },
  coverTotal:    { style: "outline",  color: "#607d8b", off: true },
};

/** A pleasant color for a status we have no preset for (custom or other modules). */
export function hashColor(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  const f = (n) => { const k = (n + hue / 30) % 12; return Math.round(255 * (0.55 - 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Every status the token HUD offers, with its effective aura config. */
export function statusList() {
  const custom = setting("statusAuraConfig") || {};
  return (CONFIG.statusEffects ?? []).filter((s) => s?.id).map((s) => {
    const p = PRESETS[s.id] ?? { style: "glow", color: hashColor(s.id) };
    const c = custom[s.id] ?? {};
    return {
      id: s.id,
      name: game.i18n.localize(s.name ?? s.label ?? s.id),
      img: s.img ?? s.icon,
      enabled: c.enabled ?? !p.off,
      style: STYLES[c.style] ? c.style : p.style,
      color: c.color ?? p.color,
      marker: c.marker ?? !!p.m,
      markerCandidates: p.m ?? null,
      below: !!p.below,
    };
  });
}

export function auraFor(statusId) {
  return statusList().find((s) => s.id === statusId) ?? null;
}

/* ------------------------------ engine choice ------------------------------ */

export function engine() {
  const e = setting("auraEngine") || "auto";
  if (e === "off") return "off";
  const tmfx = game.modules.get("tokenmagic")?.active && globalThis.TokenMagic;
  if (e === "tokenmagic") return tmfx ? "tokenmagic" : "native";
  if (e === "native") return "native";
  return tmfx ? "tokenmagic" : "native";
}

const markersOn = () => setting("auraMarkers") !== false && game.modules.get("sequencer")?.active && engine() !== "off";
const isActiveGM = () => game.users.activeGM?.id === game.user.id || (!game.users.activeGM && game.user.isGM);

/* ------------------------------ reconciliation ------------------------------ */

function desired(token) {
  const statuses = token.actor?.statuses ?? new Set();
  return statusList().filter((s) => s.enabled && statuses.has(s.id));
}

const queue = new Map();
/** Debounced: bring a token's auras in line with its current statuses. */
export function refresh(token) {
  if (!token?.id) return;
  clearTimeout(queue.get(token.id));
  queue.set(token.id, setTimeout(() => { queue.delete(token.id); sync(token).catch((e) => console.warn(`${MODULE_ID} | aura sync`, e)); }, 150));
}

export function refreshAll() {
  for (const t of canvas.tokens?.placeables ?? []) refresh(t);
}

async function sync(token) {
  if (!token?.document || token.destroyed) return;
  const want = engine() === "off" ? [] : desired(token);
  native.sync(token, engine() === "native" ? want : []);
  if (!isActiveGM()) return; // filters and markers are saved on the token, so only one client writes them

  const applied = foundry.utils.deepClone(token.document.getFlag(MODULE_ID, FLAG) ?? {});
  const wantIds = new Set(want.map((s) => s.id));
  const sig = (s) => `${engine()}|${s.style}|${s.color}|${s.marker && markersOn() ? 1 : 0}`;
  let changed = false;

  // remove stale or restyled
  for (const [id, rec] of Object.entries(applied)) {
    const now = want.find((s) => s.id === id);
    if (now && rec.sig === sig(now)) continue;
    await removeApplied(token, rec);
    delete applied[id];
    changed = true;
  }
  // add missing
  for (const s of want) {
    if (applied[s.id]) continue;
    const rec = { sig: sig(s), tmfx: [], marker: null };
    if (engine() === "tokenmagic") {
      const filters = STYLES[s.style].tmfx(s.color).map((f, i) => ({ ...f, filterId: `azfx-${s.id}-${i}` }));
      try { await TokenMagic.addUpdateFilters(token, filters); rec.tmfx = filters.map((f) => f.filterId); }
      catch (e) { console.warn(`${MODULE_ID} | Token Magic FX filter failed for ${s.id}`, e); }
    }
    if (s.marker && markersOn() && s.markerCandidates) rec.marker = await playMarker(token, s);
    applied[s.id] = rec;
    changed = true;
  }
  if (changed) {
    const clean = Object.fromEntries(Object.entries(applied).filter(([id]) => wantIds.has(id)));
    await token.document.unsetFlag(MODULE_ID, FLAG);
    if (Object.keys(clean).length) await token.document.setFlag(MODULE_ID, FLAG, clean);
  }
}

async function removeApplied(token, rec) {
  for (const id of rec?.tmfx ?? []) {
    try { await TokenMagic.deleteFilters(token, id); } catch { /* module gone or filter already removed */ }
  }
  if (rec?.marker) {
    try { await Sequencer.EffectManager.endEffects({ name: rec.marker, object: token }); } catch { /* already ended */ }
  }
}

async function playMarker(token, s) {
  const entry = resolve(s.markerCandidates);
  if (!entry || !globalThis.Sequence) return null;
  const name = `azfx-status-${s.id}`;
  try {
    const seq = new Sequence({ moduleName: MODULE_ID, softFail: true });
    const fx = seq.effect().file(entry.path).attachTo(token, { bindVisibility: true }).name(name).persist()
      .scaleToObject(s.below ? 1.7 : 1.15).opacity(s.below ? 0.75 : 0.9).fadeIn(400).fadeOut(400);
    if (s.below) fx.belowTokens(); else fx.aboveLighting?.();
    await seq.play();
    return name;
  } catch (e) {
    console.warn(`${MODULE_ID} | status marker failed`, e);
    return null;
  }
}

/** Remove every aura this module put on a token (used when the feature is turned off). */
export async function clearToken(token) {
  native.sync(token, []);
  if (!isActiveGM()) return;
  const applied = token.document.getFlag(MODULE_ID, FLAG) ?? {};
  for (const rec of Object.values(applied)) await removeApplied(token, rec);
  if (Object.keys(applied).length) await token.document.unsetFlag(MODULE_ID, FLAG);
}

/* ----------------------- built-in halo (no Token Magic FX) ----------------------- */

const native = {
  layers: new Map(),
  ticking: false,
  sync(token, list) {
    let entry = this.layers.get(token.id);
    if (!list.length) {
      if (entry) { entry.g.destroy({ children: true }); this.layers.delete(token.id); }
      return this.updateTicker();
    }
    if (!entry || entry.g.destroyed) {
      const g = new PIXI.Container();
      try {
        g.sortLayer = foundry.canvas?.groups?.PrimaryCanvasGroup?.SORT_LAYERS?.TOKENS ?? 700;
        g.sortLayer -= 1;
        g.elevation = token.document.elevation ?? 0;
        canvas.primary.addChild(g);
      } catch { canvas.tokens.addChildAt(g, 0); }
      entry = { g, token, rings: [] };
      this.layers.set(token.id, entry);
    }
    entry.token = token;
    entry.g.removeChildren().forEach((c) => c.destroy());
    const size = Math.max(token.w, token.h);
    entry.rings = list.map((s, i) => {
      const ring = new PIXI.Graphics();
      const r = size / 2 + 4 + i * 5;
      const col = hex(s.color);
      ring.lineStyle(7, col, 0.35).drawCircle(0, 0, r + 2);
      ring.lineStyle(3, col, 0.95).drawCircle(0, 0, r);
      if (["fade", "stone", "shadow"].includes(s.style)) ring.beginFill(col, 0.18).drawCircle(0, 0, r - 2).endFill();
      try { ring.filters = [new (PIXI.BlurFilter ?? PIXI.filters.BlurFilter)(2)]; } catch { /* no blur */ }
      entry.g.addChild(ring);
      const speed = { fastglow: 700, electric: 450, fire: 900, tremble: 300 }[s.style] ?? 2200;
      return { ring, speed, phase: i * 600 };
    });
    this.updateTicker();
  },
  tick() {
    const now = performance.now();
    for (const [id, e] of native.layers) {
      const t = e.token;
      if (!t || t.destroyed || !t.document) { e.g.destroy({ children: true }); native.layers.delete(id); continue; }
      e.g.position.set(t.x + t.w / 2, t.y + t.h / 2);
      e.g.visible = t.visible && !t.document.hidden;
      e.g.elevation = t.document.elevation ?? 0;
      for (const r of e.rings) {
        const k = (Math.sin(((now + r.phase) / r.speed) * Math.PI * 2) + 1) / 2;
        r.ring.alpha = 0.45 + 0.55 * k;
        r.ring.scale.set(1 + 0.04 * k);
      }
    }
    if (!native.layers.size) native.updateTicker();
  },
  updateTicker() {
    const want = this.layers.size > 0;
    if (want && !this.ticking) { canvas.app.ticker.add(this.tick); this.ticking = true; }
    if (!want && this.ticking) { canvas.app.ticker.remove(this.tick); this.ticking = false; }
  },
  clear() {
    for (const e of this.layers.values()) e.g.destroy({ children: true });
    this.layers.clear();
    this.updateTicker();
  },
};

/* ------------------------------ local preview ------------------------------ */

let previewN = 0;
/**
 * Show a status aura on a token (or a stand-in with center/w/h) for a few seconds,
 * on this screen only. Nothing is saved. status: a status id, or { color, style, name }.
 */
export function preview(target, status, ms = 3000) {
  if (!canvas?.ready || !target) return;
  const look = typeof status === "string" ? auraFor(status) : { ...(auraFor(status?.id)?? {}), ...status };
  if (!look?.color) return;
  const t = target;
  const key = `azfx-preview-${++previewN}`;
  const wrap = {
    id: key,
    get x() { return t.x ?? t.center.x - (t.w ?? 100) / 2; },
    get y() { return t.y ?? t.center.y - (t.h ?? 100) / 2; },
    get w() { return t.w ?? canvas.grid.size; },
    get h() { return t.h ?? canvas.grid.size; },
    get visible() { return t.visible ?? true; },
    get destroyed() { return !!t.destroyed; },
    document: { get elevation() { return t.document?.elevation ?? 0; }, get hidden() { return !!t.document?.hidden; } },
  };
  native.sync(wrap, [{ color: look.color, style: STYLES[look.style] ? look.style : "glow" }]);
  setTimeout(() => native.sync(wrap, []), ms);
}

/* --------------------------------- hooks --------------------------------- */

function tokensOf(actor) {
  if (!actor) return [];
  return actor.isToken ? [actor.token?.object].filter(Boolean) : actor.getActiveTokens?.(true) ?? [];
}

function onEffect(effect) {
  const actor = effect.parent?.documentName === "Actor" ? effect.parent : effect.parent?.parent;
  for (const t of tokensOf(actor)) refresh(t);
}

export function registerAuraHooks() {
  Hooks.on("createActiveEffect", onEffect);
  Hooks.on("updateActiveEffect", onEffect);
  Hooks.on("deleteActiveEffect", onEffect);
  Hooks.on("updateActor", (actor) => tokensOf(actor).forEach(refresh));
  Hooks.on("createToken", (doc) => doc.object && refresh(doc.object));
  Hooks.on("drawToken", (token) => refresh(token));
  Hooks.on("canvasTearDown", () => native.clear());
  Hooks.on("canvasReady", () => refreshAll());
  if (canvas?.ready) refreshAll();
}

/* ------------------------------ settings menu ------------------------------ */

const { ApplicationV2 } = foundry.applications.api;
const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export class StatusAuraConfig extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "azfx-status-auras",
    tag: "form",
    classes: ["azfx-aura-config"],
    window: { title: "Azeroth FX: Status auras", icon: "fa-solid fa-circle-radiation", resizable: true },
    position: { width: 760, height: 680 },
    form: { closeOnSubmit: true, handler: StatusAuraConfig.#onSubmit },
    actions: { reset: StatusAuraConfig.#onReset, test: StatusAuraConfig.#onTest },
  };

  async _renderHTML() {
    const eng = engine();
    const note = eng === "tokenmagic" ? "Using <b>Token Magic FX</b> filters." : eng === "native" ? "Token Magic FX isn't active, so a built-in halo is drawn instead. Install Token Magic FX for the full effects." : "Status auras are turned off.";
    const styleOpts = (cur) => Object.entries(STYLES).map(([k, v]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${escHtml(v.label)}</option>`).join("");
    const rows = statusList().map((s) => `
      <tr data-id="${escHtml(s.id)}">
        <td class="azfx-ac-icon"><img src="${escHtml(s.img)}" alt=""></td>
        <td class="azfx-ac-name">${escHtml(s.name)}<small>${escHtml(s.id)}</small></td>
        <td><input type="checkbox" name="${escHtml(s.id)}.enabled" ${s.enabled ? "checked" : ""}></td>
        <td><select name="${escHtml(s.id)}.style">${styleOpts(s.style)}</select></td>
        <td><input type="color" name="${escHtml(s.id)}.color" value="${escHtml(s.color)}"></td>
        <td>${s.markerCandidates ? `<input type="checkbox" name="${escHtml(s.id)}.marker" ${s.marker ? "checked" : ""}>` : "<span class='azfx-ac-na'>—</span>"}</td>
        <td><button type="button" data-action="test" data-status="${escHtml(s.id)}" title="Toggle on the selected token"><i class="fa-solid fa-eye"></i></button></td>
      </tr>`).join("");
    return `<p class="azfx-ac-note">${note} Markers need JB2A and Sequencer. The eye button toggles that status on your selected token so you can see it.</p>
      <div class="azfx-ac-scroll"><table class="azfx-ac-table">
        <thead><tr><th></th><th>Status</th><th>On</th><th>Style</th><th>Color</th><th>Marker</th><th>Test</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
      <footer class="azfx-ac-footer">
        <button type="button" data-action="reset"><i class="fa-solid fa-rotate-left"></i> Reset to defaults</button>
        <button type="submit"><i class="fa-solid fa-floppy-disk"></i> Save</button>
      </footer>`;
  }

  _replaceHTML(result, content) { content.innerHTML = result; }

  static async #onSubmit(event, form, formData) {
    const data = foundry.utils.expandObject(formData.object);
    const out = {};
    for (const s of statusList()) {
      const d = data[s.id] ?? {};
      out[s.id] = { enabled: !!d.enabled, style: d.style ?? s.style, color: d.color ?? s.color, marker: s.markerCandidates ? !!d.marker : false };
    }
    await game.settings.set(MODULE_ID, "statusAuraConfig", out);
  }

  static async #onReset() {
    await game.settings.set(MODULE_ID, "statusAuraConfig", {});
    this.render();
  }

  static async #onTest(event, target) {
    const token = canvas.tokens?.controlled?.[0];
    if (!token?.actor) return ui.notifications.warn("Select a token first.");
    await token.actor.toggleStatusEffect(target.dataset.status);
  }
}

/* An inline stylesheet so the root module keeps its one-script layout. */
export function injectAuraStyles() {
  if (document.getElementById("azfx-aura-style")) return;
  const css = `
  .azfx-aura-config .window-content { display: flex; flex-direction: column; gap: 6px; padding: 8px; }
  .azfx-ac-note { margin: 0; font-size: 12.5px; }
  .azfx-ac-scroll { flex: 1; overflow-y: auto; border: 1px solid var(--color-border, #7a6220); border-radius: 4px; }
  .azfx-ac-table { width: 100%; margin: 0; border-collapse: collapse; font-size: 13px; }
  .azfx-ac-table thead th { position: sticky; top: 0; z-index: 1; padding: 5px 6px; text-align: left; background: #1d1813; color: #ffd100; }
  .azfx-ac-table td { padding: 3px 6px; border-top: 1px solid rgba(122, 98, 32, 0.35); vertical-align: middle; }
  .azfx-ac-icon img { width: 26px; height: 26px; border: none; background: #222; border-radius: 3px; }
  .azfx-ac-name small { display: block; font-size: 10.5px; opacity: 0.6; }
  .azfx-ac-table input[type=color] { width: 44px; height: 24px; padding: 0; border: none; background: none; }
  .azfx-ac-table select { width: 100%; }
  .azfx-ac-table button { width: 30px; height: 26px; line-height: 1; padding: 0; }
  .azfx-ac-na { opacity: 0.4; }
  .azfx-ac-footer { display: flex; gap: 8px; justify-content: flex-end; }
  .azfx-ac-footer button { flex: 0 0 auto; padding: 0 14px; }`;
  const el = document.createElement("style");
  el.id = "azfx-aura-style";
  el.textContent = css;
  document.head.appendChild(el);
}
