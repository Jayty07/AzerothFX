/**
 * Azeroth FX — builds and plays the Sequencer effects and sounds.
 */
import { RECIPES, PROFILES } from "./recipes.js";
import { MODULE_ID, detectProfile, classifyAttack, schoolFor, namedSpecial } from "./classify.js";

/* ----------------------------- settings ----------------------------- */
const setting = (key) => {
  try {
    return game.settings.get(MODULE_ID, key);
  } catch {
    return undefined;
  }
};
const debug = (...args) => {
  if (setting("debug")) console.log(`${MODULE_ID} |`, ...args);
};

let overrideCache = { raw: null, data: {} };
function overrides() {
  const raw = setting("recipeOverrides") || "";
  if (raw === overrideCache.raw) return overrideCache.data;
  let data = {};
  try {
    data = raw.trim() ? JSON.parse(raw) : {};
  } catch (e) {
    console.warn(`${MODULE_ID} | Recipe overrides are not valid JSON`, e);
  }
  overrideCache = { raw, data };
  return data;
}

/** Look up a recipe by dotted key ("school.fire.projectile"), applying overrides. */
export function recipe(key) {
  const o = overrides()[key];
  if (o) return Array.isArray(o) ? o : [o];
  return key.split(".").reduce((node, part) => (node == null ? undefined : node[part]), RECIPES);
}

/** First candidate that exists in the Sequencer database (or is a file path). */
export function resolve(candidates) {
  if (!candidates) return null;
  const list = Array.isArray(candidates) ? candidates : [candidates];
  const db = globalThis.Sequencer?.Database;
  for (const c of list) {
    const entry = typeof c === "string" ? { path: c } : c;
    if (!entry?.path) continue;
    const isFile = /\.(webm|webp|png|gif|mp4|ogg|mp3|wav|m4a|flac)$/i.test(entry.path) || entry.path.includes("/");
    if (isFile) return entry;
    if (!db?.entryExists || db.entryExists(entry.path)) return entry;
  }
  return null;
}

/** Sound path for a category, from the module settings. */
function sound(key) {
  const path = setting(`sound-${key.replace(/\./g, "-")}`);
  return path && String(path).trim() ? String(path).trim() : null;
}

/* ------------------------------ helpers ----------------------------- */
const tokenFor = (actor) => {
  if (!actor) return null;
  const active = actor.getActiveTokens?.(true) ?? actor.getActiveTokens?.() ?? [];
  const controlled = canvas?.tokens?.controlled?.find((t) => t.actor === actor);
  return controlled ?? active[0] ?? null;
};
const targetsOf = () => Array.from(game.user?.targets ?? []);

/** A chainable stand-in: every method call returns itself. Used for effects when Sequencer is off. */
function noop() {
  const p = new Proxy(function () {}, { get: (_, prop) => (prop === "then" ? undefined : () => p) });
  return p;
}

/**
 * Sound-only sequence with the same builder calls as Sequencer's. Used when Sequencer isn't
 * active or the attacker has no token on the scene, so every attack still makes its sounds.
 * Sounds play in order, a beat apart (swing, then the hit or miss, then any crit sting).
 */
class SoundOnlySequence {
  constructor() { this.sounds = []; }
  sound() {
    const s = { file: null, volume: 0.6, delay: 0, local: false };
    this.sounds.push(s);
    const api = new Proxy({}, { get: (_, prop) => (prop === "then" ? undefined : (v) => {
      if (prop === "file") s.file = v;
      else if (prop === "volume") s.volume = v;
      else if (prop === "delay") s.delay = v;
      else if (prop === "forUsers") s.local = true;
      return api;
    }) });
    return api;
  }
  effect() { return noop(); }
  canvasPan() { return noop(); }
  wait() { return this; }
  async play(options) {
    const AH = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
    if (!AH) return;
    this.sounds.filter((s) => s.file).forEach((s, i) => {
      setTimeout(() => {
        AH.play({ src: s.file, volume: s.volume, autoplay: true, loop: false }, !(s.local || options?.local))?.catch?.(() => {});
      }, (s.delay ?? 0) + Math.min(i, 4) * 260);
    });
  }
}

const sequencerOn = () => typeof Sequence !== "undefined" && game.modules.get("sequencer")?.active;
function newSequence(soundOnly = false) {
  if (soundOnly || !sequencerOn()) return new SoundOnlySequence();
  return new Sequence({ moduleName: MODULE_ID, softFail: true });
}

// While building a showcase, effects and sounds are shown only to this user.
let LOCAL_ONLY = false;
const forMe = (section) => {
  if (!LOCAL_ONLY) return;
  try {
    section.forUsers?.([game.user.id]);
  } catch {
    /* older Sequencer */
  }
};

/** A map point ({x, y}) rather than a token or other placeable. */
const isPoint = (o) => !!o && typeof o.x === "number" && typeof o.y === "number" && !o.document;

/**
 * Wrap a Sequencer effect so it also works when anchored to a bare map point:
 * scaleToObject becomes a grid-unit size and attachTo becomes atLocation.
 */
function pointSafe(e) {
  let anchor = null;
  const proxy = new Proxy(e, {
    get(target, prop) {
      if (prop === "atLocation" || prop === "attachTo") {
        return (obj, ...rest) => {
          anchor = obj;
          if (prop === "attachTo" && isPoint(obj)) target.atLocation(obj, ...rest);
          else target[prop](obj, ...rest);
          return proxy;
        };
      }
      if (prop === "scaleToObject") {
        return (factor, ...rest) => {
          if (isPoint(anchor)) target.size(factor ?? 1, { gridUnits: true });
          else target.scaleToObject(factor, ...rest);
          return proxy;
        };
      }
      const value = target[prop];
      if (typeof value !== "function") return value;
      return (...args) => {
        const result = value.apply(target, args);
        return result === target ? proxy : result;
      };
    },
  });
  return proxy;
}

function addSound(seq, key, extra = {}) {
  const path = sound(key);
  if (!path) return;
  const s = seq.sound().file(path).volume(setting("volume") ?? 0.6);
  if (extra.delay) s.delay(extra.delay);
  forMe(s);
}

function addEffect(seq, candidates, configure) {
  const entry = resolve(candidates);
  if (!entry) {
    debug("no animation found for", candidates);
    return null;
  }
  const e = pointSafe(seq.effect().file(entry.path));
  forMe(e);
  if (entry.hue) {
    try {
      e.filter("ColorMatrix", { hue: entry.hue });
    } catch {
      /* older Sequencer without filters */
    }
  }
  configure(e);
  return e;
}

function shake(seq) {
  if (!setting("critShake")) return;
  try {
    seq.canvasPan().shake({ duration: 250, strength: 4 });
  } catch {
    /* canvasPan not available */
  }
}

function castCircle(seq, source, school) {
  if (!setting("castCircles") || !source) return;
  addEffect(seq, recipe(`school.${school}.cast`), (e) =>
    e.atLocation(source).belowTokens().scaleToObject(1.8).fadeIn(150).fadeOut(300).duration(1500)
  );
}

/* --------------------------- the recipes ---------------------------- */

function meleeCandidates(info, profile) {
  if (info.sub === "unarmed" && profile.unarmed) return recipe(`melee.${profile.unarmed}`);
  if (["unarmed", "bite", "claw", "flurry"].includes(info.sub)) return recipe(`melee.${info.sub}`);
  // weapon-specific first, then the damage-type fallback
  return [...(recipe(`melee.weapon.${info.base}`) ?? []), ...(recipe(`melee.${info.dmg ?? "slashing"}`) ?? [])];
}

function rangedCandidates(info) {
  if (info.sub === "thrown") return [...(recipe(`ranged.thrown.${info.base}`) ?? []), ...(recipe("ranged.thrown.default") ?? [])];
  return recipe(`ranged.${info.sub}`);
}

/** Melee or ranged weapon attack. */
function weaponSequence(seq, { source, targets, info, profile, hits, crit }) {
  if (info.kind === "ranged" && info.sub === "warglaive") info = { ...info, sub: "thrown", base: "warglaive" };
  const isMelee = info.kind === "melee";
  const warglaive = info.base === "warglaive";
  const candidates = isMelee ? meleeCandidates(info, profile) : rangedCandidates(info);
  const fireKey = isMelee ? (info.sub === "unarmed" ? "melee.unarmed" : "melee.swing") : `ranged.${["bow", "crossbow", "gun"].includes(info.sub) ? info.sub : "thrown"}`;

  addSound(seq, fireKey);
  if (info.sub === "gun") {
    addEffect(seq, recipe("ranged.muzzle"), (e) => e.atLocation(source).rotateTowards(targets[0] ?? source).scaleToObject(0.8));
  }

  if (!targets.length) {
    if (isMelee) addEffect(seq, candidates, (e) => e.atLocation(source).scaleToObject(1.5));
    return;
  }

  targets.forEach((target, n) => {
    const hit = hits[n];
    const swing = addEffect(seq, candidates, (e) => {
      e.atLocation(source).stretchTo(target).missed(!hit);
      if (isMelee && profile.meleeHue) {
        try {
          e.filter("ColorMatrix", { hue: profile.meleeHue });
        } catch {}
      }
    });
    // warglaives: a second, mirrored slash crossing the first
    if (swing && isMelee && warglaive) {
      swing.waitUntilFinished(-1100);
      addEffect(seq, candidates, (e) => {
        e.atLocation(source).stretchTo(target).mirrorY().missed(!hit);
        if (profile.meleeHue) { try { e.filter("ColorMatrix", { hue: profile.meleeHue }); } catch {} }
      })?.waitUntilFinished(-900);
    } else if (swing) swing.waitUntilFinished(isMelee ? -900 : -300);
    // Throw Glaive comes back to the thrower
    if (swing && !isMelee && warglaive) {
      addEffect(seq, candidates, (e) => e.atLocation(target).stretchTo(source).delay(200))?.waitUntilFinished(-500);
    }

    if (!hit) {
      if (setting("playMisses")) addSound(seq, "miss");
      return;
    }
    const hitKey = isMelee ? (info.sub === "unarmed" ? "melee.unarmed" : `melee.${info.dmg ?? "slashing"}`) : "impact.physical";
    addSound(seq, hitKey);
    addEffect(seq, recipe("impact.physical"), (e) => e.atLocation(target).scaleToObject(1.2).randomRotation());

    // class flavor on hits: Paladin holy, Shaman lightning, Death Knight frost, Demon Hunter fel
    if (isMelee && profile.meleeExtra) {
      addSound(seq, `school.${profile.meleeExtra}`);
      addEffect(seq, recipe(`school.${profile.meleeExtra}.impact`), (e) => e.atLocation(target).scaleToObject(1).opacity(0.85));
    }
    if (crit) critFlavor(seq, target, profile);
  });
}

function critFlavor(seq, target, profile) {
  addSound(seq, "crit");
  if (profile.crit === "shake") shake(seq);
  if (profile.crit === "double") {
    addEffect(seq, recipe("melee.slashing"), (e) => e.atLocation(target).scaleToObject(1.4).mirrorX());
  }
  if (profile.crit === "holy" || profile.crit === "fel") {
    addEffect(seq, recipe(`school.${profile.crit}.burst`), (e) => e.atLocation(target).scaleToObject(1.6));
  }
  addEffect(seq, recipe("impact.crit"), (e) => e.atLocation(target).belowTokens().scaleToObject(1.6));
}

/** Spell attack or damaging spell aimed at targets. */
function spellSequence(seq, { source, targets, school, hits, mode }) {
  castCircle(seq, source, school);
  addSound(seq, `school.${school}`);

  if (!targets.length) {
    addEffect(seq, recipe(`school.${school}.burst`), (e) => e.atLocation(source).scaleToObject(1.5));
    return;
  }
  targets.forEach((target, n) => {
    const hit = hits ? hits[n] : true;
    if (mode === "burst") {
      addEffect(seq, recipe(`school.${school}.burst`), (e) => e.atLocation(target).scaleToObject(1.8));
      return;
    }
    const bolt = addEffect(seq, recipe(`school.${school}.projectile`), (e) => e.atLocation(source).stretchTo(target).missed(!hit));
    if (bolt) bolt.waitUntilFinished(-400);
    if (hit) addEffect(seq, recipe(`school.${school}.impact`), (e) => e.atLocation(target).scaleToObject(1.4));
    else if (setting("playMisses")) addSound(seq, "miss");
  });
}

function healSequence(seq, { source, targets, style }) {
  addSound(seq, "heal");
  const list = targets.length ? targets : [source];
  list.forEach((t) => addEffect(seq, recipe(`heal.${style}`), (e) => e.atLocation(t).scaleToObject(1.6).fadeIn(150).fadeOut(400)));
}

function auraSequence(seq, { source, aura }) {
  addSound(seq, `school.${aura === "generic" ? "arcane" : aura}`);
  addEffect(seq, recipe(`aura.${aura}`) ?? recipe("aura.generic"), (e) =>
    e.attachTo(source).scaleToObject(1.8).duration(3000).fadeIn(200).fadeOut(500)
  );
}

/* ----------------------------- entry points -------------------------- */

const recent = new Map();
function duplicate(key) {
  const now = Date.now();
  const last = recent.get(key);
  recent.set(key, now);
  return last && now - last < 800;
}

/** Called from dnd5e.rollAttack (and rollAttackV2 on dnd5e 4.x). */
export async function onAttackRoll(rolls, data) {
  if (!setting("enabled")) return;
  const activity = data?.subject;
  if (!activity?.item) return;
  if (duplicate(`atk:${activity.uuid ?? activity.id}`)) return;

  const actor = activity.actor ?? activity.item.actor;
  const token = tokenFor(actor);
  const source = token ?? { x: 0, y: 0 };
  const targets = targetsOf();
  const roll = rolls?.[0];
  const total = roll?.total ?? 0;
  const crit = !!roll?.isCritical;
  const fumble = !!roll?.isFumble;
  const hits = targets.map((t) => {
    if (crit) return true;
    if (fumble) return false;
    const ac = t.actor?.system?.attributes?.ac?.value;
    return ac == null ? true : total >= ac;
  });

  const profileKey = detectProfile(actor);
  const profile = PROFILES[profileKey] ?? PROFILES.generic;
  const info = classifyAttack(activity);
  const special = namedSpecial(activity.item);
  if (special?.melee && info.kind === "melee") {
    info.sub = special.melee;
    if (special.melee === "warglaive") info.base = "warglaive";
  }

  const seq = newSequence(!token);
  if (info.kind === "spell") {
    const school = schoolFor(activity, profileKey);
    debug("spell attack", { item: activity.item.name, profileKey, school, hits });
    spellSequence(seq, { source, targets, school, hits, mode: "projectile" });
    if (crit) critFlavor(seq, targets[0] ?? source, profile);
  } else {
    debug("weapon attack", { item: activity.item.name, profileKey, info, hits, crit });
    weaponSequence(seq, { source, targets, info, profile, hits, crit });
  }
  await play(seq);
}

/** Called from dnd5e.postUseActivity: heals, save spells, damage-only spells, buffs. */
export async function onActivityUse(activity) {
  if (!setting("enabled")) return;
  if (!activity?.item || activity.type === "attack") return;
  if (duplicate(`use:${activity.uuid ?? activity.id}`)) return;

  const actor = activity.actor ?? activity.item.actor;
  const token = tokenFor(actor);
  const source = token ?? { x: 0, y: 0 };
  const targets = targetsOf();
  const profileKey = detectProfile(actor);
  const profile = PROFILES[profileKey] ?? PROFILES.generic;
  const special = namedSpecial(activity.item);
  const seq = newSequence(!token);

  if (special?.aura) {
    auraSequence(seq, { source, aura: special.aura });
  } else if (activity.type === "heal") {
    debug("heal", { item: activity.item.name, profileKey, style: profile.heal });
    healSequence(seq, { source, targets, style: profile.heal ?? "holy" });
  } else if (activity.type === "save" || activity.type === "damage") {
    const isSpellish = activity.item.type === "spell" || activity.item.type === "feat" || (activity.damage?.parts?.length ?? 0) > 0;
    if (!isSpellish) return;
    const school = schoolFor(activity, profileKey);
    const mode = activity.type === "save" ? "burst" : "projectile";
    debug(activity.type, { item: activity.item.name, profileKey, school, mode });
    spellSequence(seq, { source, targets, school, mode });
  } else if (activity.item.type === "spell") {
    // utility spells: the cast circle (if on) and the school sound
    const school = schoolFor(activity, profileKey);
    if (setting("castCircles")) castCircle(seq, source, school);
    addSound(seq, `school.${school}`);
  } else {
    return;
  }
  await play(seq);
}

async function play(seq, local = false) {
  try {
    await seq.play(local ? { local: true } : undefined);
  } catch (e) {
    console.warn(`${MODULE_ID} | effect failed`, e);
  }
}

/* ------------------------------ showcase ----------------------------- */

/**
 * Play a class combat showcase: a list of beats, one after another.
 * Used by the Azeroth Character Creator's "Watch on the battlefield" button.
 *
 * A beat is { style, weapon, dmg, school, heal, extra, hue, crit, critStyle }:
 *   style "melee"  — weapon swing (weapon = dnd5e base weapon id, or unarmed/claw/flurry)
 *   style "ranged" — bow/crossbow/thrown (weapon = bow, crossbow, dagger...)
 *   style "gun"    — firearm shot
 *   style "projectile" / "burst" — spell in an element (school = fire, frost, fel...)
 *   style "heal"   — heal style (heal = holy, nature, tidal, mist, dream, shadow)
 *   style "buff"   — aura on the caster (school = fel, holy, frost)
 *   extra: element flash on melee hits; hue: hue shift on swings; crit: true for a critical hit
 *
 * Source and target default to two points in the middle of the current view,
 * so no tokens are needed. By default only the user who runs it sees and hears it.
 */
export async function showcase(beats = [], { source, target, local = true, gap = 700 } = {}) {
  if (!canvas?.ready) return ui.notifications.warn("Azeroth FX: open a scene first to watch the showcase.");
  const grid = canvas.grid?.size ?? 100;
  const cx = canvas.stage?.pivot?.x ?? canvas.dimensions?.width / 2 ?? 0;
  const cy = canvas.stage?.pivot?.y ?? canvas.dimensions?.height / 2 ?? 0;
  source ??= { x: cx - grid * 2.5, y: cy };
  target ??= { x: cx + grid * 2.5, y: cy };

  LOCAL_ONLY = local;
  let seq;
  try {
    seq = newSequence();
    for (const beat of beats) {
      buildBeat(seq, beat, source, target);
      seq.wait(gap);
    }
  } finally {
    LOCAL_ONLY = false;
  }
  await play(seq, local);
}

function buildBeat(seq, b, source, target) {
  const profile = { meleeExtra: b.extra ?? null, meleeHue: b.hue ?? null, crit: b.critStyle ?? "shake" };
  switch (b.style) {
    case "melee":
      return weaponSequence(seq, {
        source, targets: [target], profile, hits: [true], crit: !!b.crit,
        info: { kind: "melee", sub: b.weapon ?? "slashing", base: b.weapon, dmg: b.dmg ?? "slashing" },
      });
    case "ranged":
    case "gun":
      return weaponSequence(seq, {
        source, targets: [target], profile, hits: [true], crit: !!b.crit,
        info: { kind: "ranged", sub: b.style === "gun" ? "gun" : b.weapon ?? "bow", base: b.weapon },
      });
    case "projectile":
    case "burst":
      return spellSequence(seq, { source, targets: [target], school: b.school ?? "arcane", mode: b.style });
    case "heal":
      return healSequence(seq, { source, targets: [source], style: b.heal ?? "holy" });
    case "buff":
      return auraSequence(seq, { source, aura: RECIPES.aura[b.school] ? b.school : "generic" });
    default:
      return null;
  }
}

/** Manual test: select your token, target another, then run in a macro:
 *  game.modules.get("azeroth-fx").api.test("fel")    // any element
 *  game.modules.get("azeroth-fx").api.test("heal:mist")
 *  game.modules.get("azeroth-fx").api.test("melee:greataxe") / "ranged:gun" */
export async function test(what = "fire") {
  const source = canvas.tokens.controlled[0];
  if (!source) return ui.notifications.warn("Azeroth FX: select a token first.");
  const targets = targetsOf();
  const seq = newSequence();
  const [kind, sub] = what.includes(":") ? what.split(":") : ["school", what];
  const profile = PROFILES[detectProfile(source.actor)] ?? PROFILES.generic;
  if (kind === "heal") healSequence(seq, { source, targets, style: sub });
  else if (kind === "melee") weaponSequence(seq, { source, targets, info: { kind: "melee", sub, base: sub, dmg: "slashing" }, profile, hits: targets.map(() => true), crit: false });
  else if (kind === "ranged") weaponSequence(seq, { source, targets, info: { kind: "ranged", sub, base: sub }, profile, hits: targets.map(() => true), crit: false });
  else if (kind === "aura") auraSequence(seq, { source, aura: sub });
  else spellSequence(seq, { source, targets, school: sub, mode: "projectile" });
  await play(seq);
}
