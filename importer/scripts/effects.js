/**
 * Azeroth Book Importer — Active Effects from rules text.
 * Reads the buff or debuff an ability gives (a bonus to AC or attack rolls, extra speed, resistance,
 * a condition) and how it ends ("until the start of your next turn", "for 1 minute", "save ends",
 * concentration), and links the effect to the activity that applies it. Azeroth Combat puts the
 * effect on the right creatures and takes it off when it ends.
 */
import { CONDITIONS, DAMAGE_TYPES } from "./parse.js";

const id = () => (globalThis.foundry?.utils?.randomID?.() ?? Math.random().toString(36).slice(2, 18).padEnd(16, "0")).slice(0, 16);
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = (w) => Number(w) || NUM[String(w).toLowerCase()] || 0;
const ADD = 2, OVERRIDE = 5;
const DEBUFFS = new Set(["blinded", "charmed", "deafened", "exhaustion", "frightened", "grappled", "incapacitated", "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"]);
const norm = (t) => String(t ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ");
const sentences = (t) => norm(t).split(/(?<=[.!?])\s+(?=[A-Z])/);

/** How the effect ends, from the text. { expires?, rounds?, seconds?, turns? } */
export function effectDuration(text, fallback = null) {
  const t = norm(text);
  const out = {};
  if (/until the start of your next turn/i.test(t)) Object.assign(out, { expires: "turnStartSource", rounds: 1 });
  else if (/until the end of your next turn/i.test(t)) Object.assign(out, { expires: "turnEndSource", rounds: 1 });
  else if (/until the end of (?:its|their|the target's|the creature's|that creature's) next turn/i.test(t)) Object.assign(out, { expires: "turnEndTarget", rounds: 1 });
  else if (/until the start of (?:its|their|the target's|the creature's|that creature's) next turn/i.test(t)) Object.assign(out, { expires: "turnStartTarget", rounds: 1 });
  else if (/until the end of (?:your|the current|this) turn/i.test(t)) Object.assign(out, { expires: "turnEnd", turns: 1 });
  else {
    let m = /\bfor (\d+|an?|one|ten|two|eight) (minute|hour|round)s?\b/i.exec(t) ?? /\blasts? (?:for )?(\d+|an?|one|ten) (minute|hour|round)s?\b/i.exec(t);
    if (m) {
      const n = num(m[1]);
      const unit = m[2].toLowerCase();
      if (unit === "round") out.rounds = n;
      else out.seconds = n * (unit === "minute" ? 60 : 3600);
    }
  }
  if (/(?:repeat|make) the (?:saving throw|save) at the end of each of (?:its|their) turns,?\s*ending the effect(?: on (?:itself|it|a success))?(?: on a success)?/i.test(t)) out.expires = "saveEnds";
  if (!out.rounds && !out.seconds && fallback) {
    const v = Number(fallback.value) || 0;
    if (fallback.units === "round" && v) out.rounds = v;
    if (fallback.units === "minute" && v) out.seconds = v * 60;
    if (fallback.units === "hour" && v) out.seconds = v * 3600;
    if (fallback.units === "day" && v) out.seconds = v * 86400;
  }
  return out;
}

const bonusTerm = (s) => {
  const m = /([+-]?\s*(?:\d+d\d+|\d+))/.exec(s);
  return m ? m[1].replace(/\s+/g, "") : null;
};
const signed = (v, neg) => {
  const s = String(v).replace(/^\+/, "");
  if (neg) return s.startsWith("-") ? s : `-${s}`;
  return s.startsWith("-") ? s : `+${s}`;
};

/** The changes an effect makes: [{ key, mode, value }]. */
export function effectChanges(text) {
  const t = norm(text);
  const changes = [];
  const push = (key, value, mode = ADD) => { if (!changes.some((c) => c.key === key)) changes.push({ key, mode, value: String(value) }); };
  // Armor Class
  let m = /([+-]?\d+) (bonus|penalty) to (?:its |your |their |the target's )?(?:AC|Armor Class)/i.exec(t)
    ?? /(?:AC|Armor Class) (increases|decreases) by (\d+)/i.exec(t);
  if (m) {
    const n = m[1].match(/\d/) ? m[1] : m[2];
    const neg = /penalty|decreases/i.test(m[2] ?? m[1]);
    push("system.attributes.ac.bonus", signed(n.replace(/[^\d-]/g, ""), neg));
  }
  // attack rolls (and saves): "+2 bonus to attack rolls", "add 1d4 to attack rolls and saving throws", "subtract 1d4 from..."
  m = /([+-]?(?:\d+d\d+|\d+)) (bonus|penalty) to (?:its |your |their )?attack rolls/i.exec(t);
  const add = /\b(add|subtract)s? (?:a |an )?(\d+d\d+|\d+)(?: \(\w+\))? (?:to|from) (?:the |its |your |their )?((?:attack rolls?|saving throws?)(?: (?:and|or) (?:attack rolls?|saving throws?))?)/i.exec(t)
    ?? /\broll (?:a |an )?(d\d+) and (add|subtract) the number rolled (?:to|from) (?:the |its |your |their )?((?:attack rolls?|saving throws?)(?: (?:and|or) (?:attack rolls?|saving throws?))?)/i.exec(t);
  let atk = null, save = null;
  if (m) atk = signed(bonusTerm(m[1]), /penalty/i.test(m[2]));
  if (add) {
    const [verb, die] = /^d\d+$/i.test(add[1]) ? [add[2], `1${add[1]}`] : [add[1], add[2]];
    const v = signed(die, /subtract/i.test(verb));
    if (/attack/i.test(add[3])) atk ??= v;
    if (/saving/i.test(add[3])) save = v;
  }
  if (atk) for (const k of ["mwak", "rwak", "msak", "rsak"]) push(`system.bonuses.${k}.attack`, atk);
  if (save) push("system.bonuses.abilities.save", save);
  // damage rolls
  m = /([+-]?(?:\d+d\d+|\d+)) bonus to (?:its |your |their )?(?:weapon )?damage rolls/i.exec(t);
  if (m) for (const k of ["mwak", "rwak", "msak", "rsak"]) push(`system.bonuses.${k}.damage`, signed(bonusTerm(m[1])));
  // speed
  m = /speed (?:increases|is increased) by (\d+) feet/i.exec(t);
  if (m) push("system.attributes.movement.walk", m[1]);
  m = /speed (?:decreases|is reduced) by (\d+) feet/i.exec(t);
  if (m) push("system.attributes.movement.walk", `-${m[1]}`);
  if (/(?:its|their|the target's) speed (?:becomes|is) 0/i.test(t)) push("system.attributes.movement.walk", "0", OVERRIDE);
  // damage resistance
  for (const s of sentences(t)) {
    const r = /\b(?:have|has|gains?) resistance to ([a-z, ]+?) damage/i.exec(s);
    if (!r) continue;
    for (const dt of DAMAGE_TYPES) if (new RegExp(`\\b${dt}\\b`, "i").test(r[1]) && !changes.some((c) => c.key === "system.traits.dr.value" && c.value === dt)) changes.push({ key: "system.traits.dr.value", mode: ADD, value: dt });
  }
  return changes;
}

/** Conditions the ability inflicts (or grants: Invisible), ignoring immunities and "can't be". */
export function effectConditions(text) {
  const found = new Set();
  for (const s of sentences(text)) {
    if (/\b(?:immune|immunity|can't be|cannot be|advantage on saving throws against|ends? the|removes?|is no longer)\b/i.test(s) && !/\bhas the\b/i.test(s)) continue;
    // mentions, not effects: "can't benefit from the Invisible condition", "ends early if you have the Incapacitated condition",
    // "When you have the Prone condition, you can stand up", "While you are in Dim Light, you have the Invisible condition"
    if (/\b(?:can't|cannot|doesn't|don't) benefit from\b|\bends? early\b/i.test(s)) continue;
    if (/^(?:when|whenever|if|while)\b/i.test(s.trim()) || /\b(?:if|when|whenever) (?:you|it|the target|a creature) (?:has|have) the\b/i.test(s)) continue;
    for (const c of [...CONDITIONS, "invisible"]) {
      const re = new RegExp(`\\b(?:has|have|gains?|is|are|becomes?|be|is also|knocked|falls?|fall)\\s+(?:the\\s+)?${c}\\b|\\b${c} condition\\b`, "i");
      if (re.test(s)) found.add(c === "knocked" ? "prone" : c);
    }
    if (/\bknocked prone\b|\bfalls? prone\b/i.test(s)) found.add("prone");
  }
  return [...found];
}

/**
 * The effect for an ability, or null.
 * ctx: { name, img, mechType: activity type, spellDuration: {units, value, concentration}, hasActivity }
 * Returns { data (ActiveEffect), kind: "buff"|"debuff", passive }.
 */
export function textEffect(text, ctx = {}) {
  const changes = effectChanges(text);
  const statuses = effectConditions(text);
  if (!changes.length && !statuses.length) return null;
  const dur = effectDuration(text, ctx.spellDuration);
  const negative = changes.some((c) => String(c.value).startsWith("-") || c.mode === OVERRIDE);
  const hostile = ["attack", "save"].includes(ctx.mechType) || /\b(?:the target|a creature|each creature|the creature) (?:must|takes|has|is)\b/i.test(text);
  const kind = statuses.some((s) => DEBUFFS.has(s)) || (negative && !changes.some((c) => String(c.value).startsWith("+"))) || (hostile && !changes.length) ? "debuff" : "buff";
  const timed = !!(dur.expires || dur.rounds || dur.turns || dur.seconds || ctx.spellDuration?.concentration);
  // a lasting bonus on a passive feature ("While you are wearing armor, you gain a +1 bonus to AC") is always on
  const passive = !timed && !ctx.hasActivity && kind === "buff" && !statuses.length;
  if (!timed && !passive && !ctx.hasActivity) return null;
  const data = {
    _id: id(),
    name: ctx.name ?? "Effect",
    img: ctx.img ?? (kind === "debuff" ? "icons/svg/downgrade.svg" : "icons/svg/upgrade.svg"),
    transfer: passive,
    disabled: false,
    changes,
    statuses,
    duration: { ...(dur.rounds ? { rounds: dur.rounds } : {}), ...(dur.turns ? { turns: dur.turns } : {}), ...(dur.seconds ? { seconds: dur.seconds } : {}) },
    description: "",
    flags: { "azeroth-importer": { kind, ...(dur.expires ? { expires: dur.expires } : {}), fromText: true } },
  };
  return { data, kind, passive };
}

/**
 * Add the effect to a built item and link it to the activity that applies it.
 * Debuffs go on the save (or the rider save) or the attack; buffs on the main activity.
 * A timed buff on an item without an activity gets a "Use" activity that targets yourself.
 */
export function attachEffect(doc, text, ctx = {}) {
  const acts = Object.values(doc.system?.activities ?? {});
  const main = acts[0];
  const fx = textEffect(text, { name: doc.name, img: doc.img, mechType: main?.type, hasActivity: acts.length > 0, ...ctx });
  if (!fx) return doc;
  doc.effects = [...(doc.effects ?? []), fx.data];
  if (fx.passive) return doc;
  let host = fx.kind === "debuff" ? acts.find((a) => a.type === "save") ?? acts.find((a) => a.type === "attack") ?? main : acts.find((a) => ["utility", "heal"].includes(a.type)) ?? main;
  if (!host) {
    const self = !/\b(?:a creature|one creature|an ally|a willing creature|the target)\b/i.test(text);
    host = {
      _id: id(), type: "utility", name: "Use",
      activation: { type: /bonus action/i.test(text) ? "bonus" : /reaction/i.test(text) ? "reaction" : "action", value: 1, condition: "", override: true },
      consumption: { targets: [], scaling: { allowed: false, max: "" }, spellSlot: true },
      description: { chatFlavor: "" },
      duration: { units: "inst", value: "", concentration: false, special: "", override: false },
      effects: [],
      range: { units: self ? "self" : "ft", value: self ? "" : "30", special: "", override: true },
      target: { override: true, prompt: true, template: { count: "", contiguous: false, type: "", size: "", width: "", height: "", units: "ft" }, affects: { count: self ? "" : "1", type: self ? "self" : "ally", choice: false, special: "" } },
      uses: { spent: 0, max: "", recovery: [] },
      roll: { formula: "", name: "", prompt: false, visible: false },
    };
    doc.system.activities = { ...(doc.system.activities ?? {}), [host._id]: host };
  }
  host.effects = [...(host.effects ?? []), { _id: fx.data._id, onSave: false }];
  return doc;
}
