/**
 * Azeroth Character Creator — where the rules come from.
 * Your world's items first (Book Importer imports), then the dnd5e system's SRD compendiums,
 * then any other compendium. No D&D Beyond needed.
 */
const TYPES = new Set(["class", "subclass", "background", "race", "spell", "feat"]);
const key = (s) => String(s ?? "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
export const slug = (s) => String(s ?? "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

let cache = null;
export function invalidateRules() { cache = null; }

/** Every class, subclass, background, species and spell available: [{ name, type, uuid, identifier, classIdentifier, level, school, img, source, rank }] */
export async function loadRules() {
  if (cache) return cache;
  const all = [];
  for (const it of game.items ?? []) {
    if (!TYPES.has(it.type)) continue;
    all.push({
      name: it.name, type: it.type, uuid: it.uuid, img: it.img, source: "Your world", rank: 0,
      identifier: it.system?.identifier ?? slug(it.name), classIdentifier: it.system?.classIdentifier ?? "",
      level: it.system?.level ?? null, school: it.system?.school ?? "", classes: it.getFlag?.("azeroth-importer", "classes") ?? [],
      subtype: it.system?.type?.subtype ?? "",
    });
  }
  for (const pack of game.packs ?? []) {
    if (pack.documentName !== "Item") continue;
    let index;
    try { index = await pack.getIndex({ fields: ["type", "img", "system.identifier", "system.classIdentifier", "system.level", "system.school", "system.type.subtype"] }); }
    catch { continue; }
    const rank = pack.metadata?.packageName === "dnd5e" || pack.metadata?.system === "dnd5e" && pack.metadata?.packageType === "system" ? 1 : 2;
    for (const e of index) {
      if (!TYPES.has(e.type)) continue;
      all.push({
        name: e.name, type: e.type, uuid: e.uuid ?? `Compendium.${pack.collection}.Item.${e._id}`, img: e.img, source: pack.title, rank,
        identifier: e.system?.identifier ?? slug(e.name), classIdentifier: e.system?.classIdentifier ?? "",
        level: e.system?.level ?? null, school: e.system?.school ?? "", classes: [],
        subtype: e.system?.type?.subtype ?? "",
      });
    }
  }
  // feats: only Origin feats (for custom backgrounds); the rest are class features and level-up feats
  for (let i = all.length - 1; i >= 0; i--) if (all[i].type === "feat" && all[i].subtype !== "origin") all.splice(i, 1);
  all.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  cache = { all, byType: (t) => all.filter((x) => x.type === t) };
  return cache;
}

/** The best match by name (world imports beat the SRD), optionally restricted by a test. */
export function findByName(rules, type, name, test = () => true) {
  const k = key(name);
  return rules.all.find((x) => x.type === type && key(x.name) === k && test(x)) ?? null;
}

export function classOptions(rules, baseName) {
  const id = slug(baseName);
  return rules.byType("class").filter((c) => c.identifier === id || slug(c.name) === id);
}

export function subclassOptions(rules, baseName) {
  const id = slug(baseName);
  const seen = new Set();
  return rules.byType("subclass").filter((s) => (s.classIdentifier === id) && !seen.has(key(s.name) + s.source) && seen.add(key(s.name) + s.source));
}

/** The importer's saved specialization guide for this WoW class and spec, if any. */
export function guideFor(classKey, spec) {
  let guides = {};
  try { guides = game.settings.get("azeroth-importer", "guides") ?? {}; } catch { /* importer not installed */ }
  const k = String(classKey ?? "").toLowerCase().replace(/[^a-z]/g, "");
  return guides[`${k}:${String(spec ?? "").toLowerCase()}`] ?? null;
}

/* ------------------------------- spells -------------------------------- */

export const CASTER = { cleric: "full", druid: "full", sorcerer: "full", wizard: "full", bard: "full", paladin: "half", ranger: "half", warlock: "pact" };

/** Highest spell level a class can cast at a character level. */
export function maxSpellLevel(baseName, level) {
  const t = CASTER[slug(baseName)];
  if (!t) return -1;
  if (t === "full") return Math.min(9, Math.ceil(level / 2));
  if (t === "half") return Math.min(5, Math.ceil(level / 4));
  return Math.min(5, Math.ceil(level / 2));
}

/**
 * The spells this class can pick: dnd5e's class spell lists when the system has them, plus
 * imported spells marked for the class (e.g. "Paladin [Death Knight]" only for death knights).
 */
export function spellOptions(rules, baseName, wowClassLabel, level) {
  const id = slug(baseName);
  const max = maxSpellLevel(baseName, level);
  if (max < 0) return [];
  let listed = null;
  try {
    const list = globalThis.dnd5e?.registry?.spellLists?.forType?.("class", id);
    const uuids = list?.uuids ?? list?.identifiers ?? null;
    if (uuids?.size || uuids?.length) listed = new Set(uuids);
  } catch { /* older dnd5e */ }
  const wow = key(wowClassLabel);
  return rules.byType("spell").filter((sp) => {
    if (sp.level == null || sp.level > max) return false;
    if (sp.classes?.length) {
      return sp.classes.some((c) => {
        const m = /^([^[]+?)(?:\s*\[([^\]]+)\])?$/.exec(c.trim());
        if (!m || slug(m[1]) !== id) return false;
        return !m[2] || key(m[2]) === wow;
      });
    }
    return listed ? listed.has(sp.uuid) : sp.rank === 1; // no list: show the SRD spells
  }).filter((sp, i, arr) => arr.findIndex((x) => key(x.name) === key(sp.name)) === i);
}

/** Cantrips known / spells prepared from the class's scale values, when the class item has them. */
export async function spellCounts(classUuid, level) {
  if (!classUuid) return {};
  let item;
  try { item = await fromUuid(classUuid); } catch { return {}; }
  const out = {};
  for (const adv of item?.system?.advancement ?? []) {
    if (adv.type !== "ScaleValue") continue;
    const id = adv.configuration?.identifier ?? adv.identifier ?? "";
    const scale = adv.configuration?.scale ?? {};
    const at = Object.keys(scale).map(Number).filter((l) => l <= level).sort((a, b) => b - a)[0];
    const v = at != null ? scale[at]?.value ?? scale[at] : null;
    if (v == null) continue;
    if (/cantrip/i.test(id)) out.cantrips = Number(v);
    else if (/prepared|spells-known|known/i.test(id)) out.spells = Number(v);
  }
  return out;
}

/* ---------------------------- ability scores --------------------------- */

export const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"];
export const ABILITY_LABEL = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
export const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const PRIMARY = {
  fighter: ["str", "con", "dex"], paladin: ["str", "cha", "con"], ranger: ["dex", "wis", "con"], rogue: ["dex", "con", "int"],
  cleric: ["wis", "con", "str"], barbarian: ["str", "con", "dex"], wizard: ["int", "con", "dex"], warlock: ["cha", "con", "dex"],
  monk: ["dex", "wis", "con"], druid: ["wis", "con", "dex"], sorcerer: ["cha", "con", "dex"], bard: ["cha", "dex", "con"],
};
export const mod = (v) => Math.floor((Number(v) - 10) / 2);

/** The six scores the chosen method produces (null where something is missing). */
export function finalScores(ab = {}) {
  const out = {};
  for (const k of ABILITY_KEYS) {
    if (ab.method === "point") out[k] = Number(ab.point?.[k] ?? 8);
    else if (ab.method === "manual") out[k] = Number(ab.manual?.[k]) || null;
    else if (ab.method === "roll") { const i = ab.rollAssign?.[k]; out[k] = i === "" || i == null ? null : Number(ab.rolled?.[i]) || null; }
    else { const v = ab.standard?.[k]; out[k] = v === "" || v == null ? null : Number(v); }
  }
  return out;
}

export function pointsSpent(ab = {}) {
  return ABILITY_KEYS.reduce((t, k) => t + (POINT_COST[Number(ab.point?.[k] ?? 8)] ?? 0), 0);
}

/** A sensible standard-array assignment for a base class. */
export function suggestStandard(baseName) {
  const order = [...(PRIMARY[slug(baseName)] ?? ["str", "con", "dex"])];
  for (const k of ABILITY_KEYS) if (!order.includes(k)) order.push(k);
  return Object.fromEntries(order.map((k, i) => [k, STANDARD_ARRAY[i]]));
}

/* ------------------------------ spell details ------------------------------ */

const detailCache = new Map();
const SCHOOLS = { abj: "Abjuration", con: "Conjuration", div: "Divination", enc: "Enchantment", evo: "Evocation", ill: "Illusion", nec: "Necromancy", trs: "Transmutation" };
const UNITS = { ft: "feet", mi: "miles", self: "Self", touch: "Touch", spec: "Special", any: "Any", inst: "Instantaneous", round: "round", minute: "minute", hour: "hour", day: "day", perm: "Until dispelled", action: "Action", bonus: "Bonus action", reaction: "Reaction" };
const plural = (n, w) => (Number(n) === 1 ? w : `${w}s`);

/** Everything the spell card needs, from the spell item (world or compendium). Cached per uuid. */
export async function spellDetail(uuid) {
  if (!uuid) return null;
  if (detailCache.has(uuid)) return detailCache.get(uuid);
  let item = null;
  try { item = await fromUuid(uuid); } catch { /* gone */ }
  if (!item) return null;
  const s = item.system ?? {};
  const L = item.labels ?? {};
  const props = s.properties instanceof Set ? s.properties : new Set(s.properties ?? []);
  const act = s.activation ?? {};
  const range = s.range ?? {};
  const dur = s.duration ?? {};
  const activation = L.activation || (act.type ? `${act.value && act.value !== 1 ? `${act.value} ` : ""}${UNITS[act.type] ?? act.type}${act.condition ? `, ${act.condition}` : ""}` : "");
  const rangeText = L.range || (range.units ? (["self", "touch", "spec", "any"].includes(range.units) ? UNITS[range.units] : `${range.value ?? ""} ${UNITS[range.units] ?? range.units}`.trim()) : "");
  const durText = L.duration || (dur.units ? (["inst", "perm", "spec"].includes(dur.units) ? UNITS[dur.units] : `${dur.value ?? ""} ${plural(dur.value, UNITS[dur.units] ?? dur.units)}`.trim()) : "");
  const comps = typeof L.components?.vsm === "string" ? L.components.vsm : ["vocal", "somatic", "material"].filter((p) => props.has(p)).map((p) => p[0].toUpperCase()).join(", ");
  const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
  let description = s.description?.value ?? "";
  try { if (TE?.enrichHTML) description = await TE.enrichHTML(description, { async: true, relativeTo: item, secrets: false }); } catch { /* raw HTML */ }
  const out = {
    uuid, name: item.name, img: item.img,
    level: Number(s.level ?? 0),
    school: L.school || SCHOOLS[s.school] || "",
    activation, range: rangeText,
    duration: durText, concentration: props.has("concentration"), ritual: props.has("ritual"),
    components: comps, materials: s.materials?.value ?? "",
    description,
  };
  detailCache.set(uuid, out);
  return out;
}

/* ------------------------------ skills ------------------------------ */

const SKILLS = { acr: "Acrobatics", ani: "Animal Handling", arc: "Arcana", ath: "Athletics", dec: "Deception", his: "History", ins: "Insight", itm: "Intimidation", inv: "Investigation", med: "Medicine", nat: "Nature", prc: "Perception", prf: "Performance", per: "Persuasion", rel: "Religion", slt: "Sleight of Hand", ste: "Stealth", sur: "Survival" };

/** [[key, label]] of the system's skills, sorted by name. */
export function skillList() {
  const cfg = globalThis.CONFIG?.DND5E?.skills;
  const entries = cfg ? Object.entries(cfg).map(([k, v]) => [k, globalThis.game?.i18n?.localize?.(v?.label ?? k) ?? v?.label ?? k]) : Object.entries(SKILLS);
  return entries.sort((a, b) => a[1].localeCompare(b[1]));
}
