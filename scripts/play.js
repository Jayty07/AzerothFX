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

function newSequence() {
  return new Sequence({ moduleName: MODULE_ID, softFail: true });
}

function addSound(seq, key, extra = {}) {
  const path = sound(key);
  if (!path) return;
  const s = seq.sound().file(path).volume(setting("volume") ?? 0.6);
  if (extra.delay) s.delay(extra.delay);
}

function addEffect(seq, candidates, configure) {
  const entry = resolve(candidates);
  if (!entry) {
    debug("no animation found for", candidates);
    return null;
  }
  const e = seq.effect().file(entry.path);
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
  const isMelee = info.kind === "melee";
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
    if (swing) swing.waitUntilFinished(isMelee ? -900 : -300);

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
  const source = tokenFor(actor);
  if (!source) return;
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
  if (special?.melee && info.kind === "melee") info.sub = special.melee;

  const seq = newSequence();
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
  const source = tokenFor(actor);
  if (!source) return;
  const targets = targetsOf();
  const profileKey = detectProfile(actor);
  const profile = PROFILES[profileKey] ?? PROFILES.generic;
  const special = namedSpecial(activity.item);
  const seq = newSequence();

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
  } else if (activity.item.type === "spell" && setting("castCircles")) {
    // utility spells: just the cast circle and school sound
    const school = schoolFor(activity, profileKey);
    castCircle(seq, source, school);
    addSound(seq, `school.${school}`);
  } else {
    return;
  }
  await play(seq);
}

async function play(seq) {
  try {
    await seq.play();
  } catch (e) {
    console.warn(`${MODULE_ID} | effect failed`, e);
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
