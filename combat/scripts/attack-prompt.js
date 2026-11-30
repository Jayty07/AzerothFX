/**
 * Azeroth Combat — the attack prompt.
 * Before an automated attack roll, the attacker picks Advantage / Normal / Disadvantage and can add a
 * modifier (+2, 1d4, -1). The option the rules suggest is pre-selected, with the reasons listed
 * (long range, a Dodging or Prone target, the attacker is Poisoned, Help...).
 */
import { MODULE_ID } from "./sounds.js";
import { esc } from "./ui.js";
import { playSound } from "./sounds.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const has = (actor, id) => !!actor?.statuses?.has?.(id);
const label = (id) => game.i18n?.localize?.(CONFIG.statusEffects?.find?.((s) => s.id === id)?.name ?? id) ?? id;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Effects on the attacker that grant advantage on its next attack (the Help action). */
export function helpEffects(actor) {
  return actor?.effects?.filter?.((e) => !e.disabled && e.getFlag?.(MODULE_ID, "generic") === "help") ?? [];
}

/** Distance between two tokens in grid units (feet), edge to edge where the canvas allows. */
function distance(a, b) {
  try {
    const m = canvas.grid.measurePath?.([a.center, b.center]);
    if (m?.distance != null) return m.distance;
  } catch { /* older canvas */ }
  const px = Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y);
  return (px / (canvas.grid.size || 100)) * (canvas.scene?.grid?.distance ?? 5);
}

/**
 * What the rules suggest for this attack.
 * Returns { mode: "advantage"|"normal"|"disadvantage", adv: [reasons], dis: [reasons] }.
 */
export function attackSituation({ attacker, target, melee = true, longRange = false }) {
  const A = attacker?.actor, T = target?.actor;
  const adv = [], dis = [];
  const near = attacker && target ? distance(attacker, target) <= 5 + 0.1 : melee;

  // the target's state
  for (const s of ["blinded", "paralyzed", "petrified", "restrained", "stunned", "unconscious"]) if (has(T, s)) adv.push(`Target is ${label(s)}`);
  if (has(T, "prone")) (near ? adv : dis).push(near ? "Target is Prone (within 5 ft)" : "Target is Prone (beyond 5 ft)");
  if (has(T, "invisible")) dis.push("Target is Invisible");
  if (has(T, "dodging") || T?.effects?.some?.((e) => !e.disabled && e.getFlag?.(MODULE_ID, "generic") === "dodge")) {
    if (!["paralyzed", "stunned", "unconscious", "petrified", "incapacitated"].some((s) => has(T, s))) dis.push("Target is Dodging");
  }
  // the attacker's state
  for (const s of ["blinded", "frightened", "poisoned", "prone", "restrained"]) if (has(A, s)) dis.push(`You are ${label(s)}`);
  if (has(A, "invisible")) adv.push("You are Invisible");
  if (has(A, "hiding") || has(A, "hidden")) adv.push("You are Hidden");
  if (helpEffects(A).length) adv.push(helpEffects(A)[0].name ?? "Helped");
  if (longRange) dis.push("Long range");
  // a ranged attack with an enemy next to you
  if (!melee && attacker && canvas?.tokens?.placeables) {
    const foe = canvas.tokens.placeables.find((t) => t !== attacker && t.actor && t.document.disposition === -attacker.document.disposition && t.document.disposition !== 0
      && !["incapacitated", "unconscious", "paralyzed", "stunned", "petrified"].some((s) => has(t.actor, s)) && distance(attacker, t) <= 5.1);
    if (foe) dis.push(`Ranged attack with ${foe.name} next to you`);
  }
  const mode = adv.length && !dis.length ? "advantage" : dis.length && !adv.length ? "disadvantage" : "normal";
  return { mode, adv, dis };
}

/** "+2", "1d4", "-1d6 + 1" → a clean roll term, or null when it isn't one. */
export function cleanBonus(text) {
  const s = String(text ?? "").replace(/\s+/g, "").replace(/^\+/, "");
  if (!s) return "";
  if (!/^[+-]?(\d+d\d+|\d+)([+-](\d+d\d+|\d+))*$/i.test(s)) return null;
  return s.toLowerCase();
}

/** Should this user see the prompt for this actor? */
export function promptsFor(actor) {
  const mode = setting("attackPrompt") ?? "players";
  if (mode === "off") return false;
  if (mode === "all") return true;
  const playerOwned = game.users?.some?.((u) => !u.isGM && actor?.testUserPermission?.(u, "OWNER"));
  return !game.user.isGM || !!playerOwned;
}

/**
 * Ask how to roll each target's attack. Resolves Map(tokenId → { mode, bonus, reasons }) or null if cancelled.
 * When the prompt is off for this actor, the suggestions are used without asking.
 */
export async function chooseAttacks({ attacker, targets, item, melee, longRange }) {
  const out = new Map();
  let all = null;
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const sit = attackSituation({ attacker, target, melee, longRange: longRange?.has?.(target.id) });
    if (all) { out.set(target.id, { ...all, mode: all.sameMode ? all.mode : sit.mode, reasons: sit }); continue; }
    if (!promptsFor(attacker?.actor ?? item?.actor)) { out.set(target.id, { mode: sit.mode, bonus: "", reasons: sit }); continue; }
    const pick = await attackDialog({ item, target, sit, remaining: targets.length - i - 1 });
    if (!pick) return null;
    out.set(target.id, { mode: pick.mode, bonus: pick.bonus, reasons: sit });
    if (pick.all) all = { mode: pick.mode, bonus: pick.bonus, sameMode: pick.mode !== sit.mode };
  }
  return out;
}

const CHIPS = [
  { v: "+1", t: "+1" }, { v: "+2", t: "+2" }, { v: "-2", t: "−2" },
  { v: "+1d4", t: "+1d4", tip: "Bless, Guidance" }, { v: "-1d4", t: "−1d4", tip: "Bane" },
];

/** The WoW-style popup. Resolves { mode, bonus, all } or null. */
export function attackDialog({ item, target, sit, remaining = 0 }) {
  return new Promise((resolve) => {
    let mode = sit.mode;
    const wrap = document.createElement("div");
    wrap.className = "azc-modal-backdrop";
    const reasons = [...sit.adv.map((r) => `<li class="azc-adv">▲ ${esc(r)}</li>`), ...sit.dis.map((r) => `<li class="azc-dis">▼ ${esc(r)}</li>`)].join("");
    const why = sit.adv.length && sit.dis.length ? `<div class="azc-atk-note">Advantage and disadvantage cancel out.</div>` : "";
    const btn = (m, icon, text) => `<button type="button" class="azc-atk-mode ${m === mode ? "on" : ""}" data-mode="${m}"><i class="${icon}"></i><span>${text}</span>${m === sit.mode ? '<em>suggested</em>' : ""}</button>`;
    wrap.innerHTML = `
      <div class="azc-popup azc-atk" role="dialog" aria-modal="true">
        ${item?.img ? `<img class="azc-popup-icon" src="${esc(item.img)}" alt="">` : ""}
        <div class="azc-popup-title">${esc(item?.name ?? "Attack")}</div>
        <div class="azc-popup-text">Attacking <b>${esc(target?.name ?? "the target")}</b></div>
        ${reasons ? `<ul class="azc-atk-reasons">${reasons}</ul>${why}` : ""}
        <div class="azc-atk-modes">
          ${btn("disadvantage", "fa-solid fa-angles-down", "Disadvantage")}
          ${btn("normal", "fa-solid fa-dice-d20", "Normal")}
          ${btn("advantage", "fa-solid fa-angles-up", "Advantage")}
        </div>
        <label class="azc-atk-bonus-label">Modifier
          <input type="text" class="azc-popup-input azc-atk-bonus" placeholder="e.g. +2 or 1d4" autocomplete="off">
        </label>
        <div class="azc-atk-chips">${CHIPS.map((c) => `<button type="button" class="azc-chip" data-add="${c.v}" ${c.tip ? `data-tooltip="${esc(c.tip)}"` : ""}>${c.t}</button>`).join("")}<button type="button" class="azc-chip" data-add="">Clear</button></div>
        <div class="azc-atk-err" hidden>Use a number or dice, like +2, 1d4 or -1.</div>
        ${remaining > 0 ? `<label class="azc-atk-all"><input type="checkbox"> Use this for the other ${remaining} target${remaining === 1 ? "" : "s"}</label>` : ""}
        <div class="azc-popup-buttons">
          <button type="button" class="azc-btn" data-v="yes">Attack</button>
          <button type="button" class="azc-btn" data-v="no">Cancel</button>
        </div>
        <div class="azc-atk-keys">A / N / D to pick · Enter to attack · Esc to cancel</div>
      </div>`;
    const input = wrap.querySelector(".azc-atk-bonus");
    const err = wrap.querySelector(".azc-atk-err");
    const setMode = (m) => {
      mode = m;
      wrap.querySelectorAll(".azc-atk-mode").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
      playSound("click");
    };
    const done = (ok) => {
      if (ok) {
        const bonus = cleanBonus(input.value);
        if (bonus === null) { err.hidden = false; input.focus(); return; }
        cleanup();
        playSound("confirm");
        resolve({ mode, bonus, all: !!wrap.querySelector(".azc-atk-all input")?.checked });
      } else {
        cleanup();
        playSound("cancel");
        resolve(null);
      }
    };
    const cleanup = () => { document.removeEventListener("keydown", onKey, true); wrap.remove(); };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return done(false); }
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); return done(true); }
      if (e.target === input) return;
      const m = { a: "advantage", n: "normal", d: "disadvantage" }[e.key.toLowerCase()];
      if (m) { e.preventDefault(); e.stopPropagation(); setMode(m); }
    };
    wrap.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mode) return setMode(b.dataset.mode);
      if (b.dataset.add !== undefined) {
        if (!b.dataset.add) input.value = "";
        else {
          const cur = input.value.trim();
          input.value = cur ? `${cur} ${b.dataset.add.replace(/^([+-])/, "$1 ")}` : b.dataset.add;
        }
        err.hidden = true;
        return input.focus();
      }
      if (b.dataset.v) done(b.dataset.v === "yes");
    });
    input.addEventListener("input", () => { err.hidden = true; });
    wrap.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(wrap);
    wrap.querySelector(".azc-atk-mode.on")?.focus();
  });
}

/**
 * Roll an activity's attack with a mode and an extra modifier.
 * The modifier is added through dnd5e's pre-roll hook, so it shows in the roll's formula.
 */
export async function rollAttackWith(activity, { mode = "normal", bonus = "" } = {}) {
  const config = {};
  if (mode === "advantage") config.advantage = true;
  if (mode === "disadvantage") config.disadvantage = true;
  const ids = [];
  if (bonus) {
    let done = false;
    const add = (cfg) => {
      if (done) return;
      if (cfg?.subject && cfg.subject !== activity && cfg.subject?.uuid !== activity.uuid) return;
      const r = cfg?.rolls?.[0];
      if (r) { r.parts = [...(r.parts ?? []), bonus]; done = true; }
      else if (Array.isArray(cfg?.parts)) { cfg.parts.push(bonus); done = true; }
    };
    for (const h of ["dnd5e.preRollAttackV2", "dnd5e.preRollAttack"]) ids.push([h, Hooks.on(h, add)]);
  }
  try {
    const rolls = await activity.rollAttack(config, { configure: false }, {});
    const roll = Array.isArray(rolls) ? rolls[0] : rolls;
    return roll ? { total: roll.total, crit: !!roll.isCritical, fumble: !!roll.isFumble, formula: roll.formula } : null;
  } finally {
    for (const [h, id] of ids) Hooks.off(h, id);
  }
}

/** A short note for the combat log: "Advantage (Target is Prone), +1d4". */
export function choiceNote(choice) {
  if (!choice) return "";
  const parts = [];
  if (choice.mode !== "normal") {
    const why = choice.mode === "advantage" ? choice.reasons?.adv : choice.reasons?.dis;
    parts.push(`${cap(choice.mode)}${why?.length && choice.mode === choice.reasons?.mode ? ` (${why.join(", ")})` : ""}`);
  }
  if (choice.bonus) parts.push(choice.bonus.replace(/^(?=[^+-])/, "+"));
  return parts.join(", ");
}
