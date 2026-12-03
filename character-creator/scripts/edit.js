/**
 * Azeroth Character Creator — updating characters that already exist.
 * Characters made with the creator come back exactly as they were made (the draft is saved on the actor).
 * Others are read from their sheet: name, details, species, class, level, background, ability scores and
 * the biography fields. Saving writes back to the same character.
 */
import { CLASSES, SPECIES, speciesFaction } from "./data.js";
import { defaultState } from "./render.js";
import { defaultBuild } from "./build-steps.js";

export const MODULE_ID = "azeroth-character-creator";
const slug = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");
const merge = (a, b) => foundry.utils.mergeObject(a, b ?? {}, { inplace: false });
const plain = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** The parts of a draft worth keeping on the actor (no step, no view state, no edit bookkeeping). */
export function draftSnapshot(state) {
  const snap = foundry.utils.deepClone(state);
  delete snap.step; delete snap.editing; delete snap.options; delete snap.levelUpNote;
  if (snap.build) { delete snap.build.viewSpell; delete snap.build.abilitiesEdited; }
  return snap;
}

/** The characters this user can update: their own (the GM sees every player character). */
export function editableCharacters() {
  const list = (game.actors?.contents ?? [...(game.actors ?? [])]).filter((a) => a.type === "character" && a.isOwner && (!game.user.isGM || a.hasPlayerOwner || a.getFlag?.(MODULE_ID, "version")));
  return list.sort((a, b) => a.name.localeCompare(b.name)).map((a) => {
    const classes = a.items?.filter?.((i) => i.type === "class") ?? [];
    const total = classes.reduce((n, c) => n + (Number(c.system?.levels) || 0), 0);
    return { id: a.id, name: a.name, img: a.img, line: characterLine(a), made: !!a.getFlag?.(MODULE_ID, "version"), canLevel: classes.length > 0 && total < 20 };
  });
}

/** "Level 5 Orc Warrior (Arms)" from the sheet and the creator's notes. */
export function characterLine(actor) {
  const f = actor.getFlag?.(MODULE_ID) ?? {};
  const race = actor.items?.find?.((i) => i.type === "race")?.name ?? SPECIES[f.species]?.label ?? "";
  const classes = (actor.items?.filter?.((i) => i.type === "class") ?? []);
  const level = classes.reduce((n, c) => n + (Number(c.system?.levels) || 0), 0) || Number(actor.system?.details?.level) || 0;
  const wow = CLASSES[f.classKey ?? f.draft?.classKey]?.label;
  const cls = wow ?? classes.map((c) => c.name).join(" / ");
  const spec = f.spec ?? f.draft?.spec;
  return [level ? `Level ${level}` : "", race, cls, spec ? `(${spec})` : ""].filter(Boolean).join(" ");
}

function speciesKeyFor(name) {
  const n = slug(name);
  if (!n) return null;
  const hit = Object.entries(SPECIES).find(([k, s]) => slug(s.label) === n || slug(k) === n) ?? Object.entries(SPECIES).find(([, s]) => n.includes(slug(s.label)) || slug(s.label).includes(n));
  return hit?.[0] ?? null;
}

function classKeyFor(actor, cls) {
  const prof = actor.getFlag?.("azeroth-fx", "profile");
  if (prof) {
    const k = prof === "shadowPriest" ? "priest" : prof;
    if (CLASSES[k]) return k;
  }
  if (!cls) return null;
  const n = slug(cls.name);
  return Object.entries(CLASSES).find(([, c]) => slug(c.label) === n)?.[0]
    ?? Object.entries(CLASSES).find(([, c]) => slug(c.base) === n)?.[0] ?? null;
}

/** A creator draft for an existing character. */
export function draftFromActor(actor) {
  const f = actor.getFlag?.(MODULE_ID) ?? {};
  const classes = actor.items?.filter?.((i) => i.type === "class") ?? [];
  const cls = classes.sort((a, b) => (b.system?.levels ?? 0) - (a.system?.levels ?? 0))[0];
  const level = Number(cls?.system?.levels) || null;
  let st;
  if (f.draft) {
    // made (or last saved) with the creator: everything as it was
    st = { ...defaultState(), ...foundry.utils.deepClone(f.draft) };
    st.build = merge(defaultBuild(), f.draft.build);
  } else {
    st = defaultState();
    if (f.version) {
      for (const k of ["faction", "species", "speciesOption", "classKey", "spec", "tie", "identity", "answers"]) if (f[k] != null) st[k] = foundry.utils.deepClone(f[k]);
      if (f.customOrigin) { st.origin = "custom"; st.customOrigin = f.customOrigin; } else if (f.origin) st.origin = f.origin;
    } else {
      const d = actor.system?.details ?? {};
      st.identity = { name: actor.name, gender: d.gender ?? "", age: d.age ?? "", height: d.height ?? "" };
      st.species = speciesKeyFor(actor.items?.find?.((i) => i.type === "race")?.name);
      st.classKey = classKeyFor(actor, cls);
      st.spec = CLASSES[st.classKey]?.specs?.[0] ?? null;
      st.faction = st.species ? speciesFaction(st.species) : null;
      const put = (key, v) => { const t = plain(v); if (t) st.answers[key] = t; };
      put("looks_overall", d.appearance); put("pers_kind", d.trait); put("psy_worldview", d.ideal); put("id_drives", d.bond); put("pers_weaknesses", d.flaw);
    }
    st.identity = { ...(st.identity ?? {}), name: st.identity?.name || actor.name };
  }
  // what the sheet has now wins over what was planned at creation
  const b = st.build;
  if (level) b.level = level;
  const sub = actor.items?.find?.((i) => i.type === "subclass");
  if (cls) b.classUuid = cls._stats?.compendiumSource ?? cls.flags?.core?.sourceId ?? b.classUuid;
  if (sub) b.subclassUuid = sub._stats?.compendiumSource ?? sub.flags?.core?.sourceId ?? b.subclassUuid;
  const race = actor.items?.find?.((i) => i.type === "race");
  if (race) b.speciesUuid = race._stats?.compendiumSource ?? race.flags?.core?.sourceId ?? b.speciesUuid;
  const bg = actor.items?.find?.((i) => i.type === "background");
  if (bg && !bg.getFlag?.(MODULE_ID, "customBackground")) b.backgroundUuid = bg._stats?.compendiumSource ?? bg.flags?.core?.sourceId ?? b.backgroundUuid;
  // current ability scores, shown as "manual" so nothing changes unless the player edits them
  const ab = actor.system?.abilities ?? {};
  if (Object.keys(ab).length) {
    b.abilities = { ...(b.abilities ?? {}), method: "manual", manual: Object.fromEntries(Object.entries(ab).map(([k, v]) => [k, Number(v?.value) || 10])) };
  }
  // spells already on the sheet show as chosen (so new picks are easy to see and counts are right)
  const sheetSpells = (actor.items?.filter?.((i) => i.type === "spell") ?? []).map((i) => i._stats?.compendiumSource ?? i.flags?.core?.sourceId).filter(Boolean);
  b.spells = [...new Set([...(b.spells ?? []), ...sheetSpells])];
  b.equipment = "gear";
  b.apply = false;
  b.abilitiesEdited = false;
  st.step = "review";
  st.editing = actor.id;
  st.options = { ...(st.options ?? {}), mode: actor.id, journal: false, assign: false, replaceBio: false };
  return st;
}
