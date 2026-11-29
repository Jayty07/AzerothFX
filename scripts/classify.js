/**
 * Azeroth FX — works out which WoW class an actor is, and what kind of attack,
 * spell or heal an activity is.
 */
import { BASE_CLASS, DAMAGE_SCHOOL, SPELL_SCHOOL, PROFILES, NAMED } from "./recipes.js";

export const MODULE_ID = "azeroth-fx";

/** WoW warglaives (Demon Hunter). D&D's polearm "glaive" is a different weapon and is left alone. */
export const WARGLAIVE = /war\s?-?glaives?|twin\s?blades?|azzinoth|throw(n)? glaive|glaive tempest/i;

const first = (v) => (v ? Array.from(v)[0] : undefined);
const lower = (s) => String(s ?? "").toLowerCase();

/** The WoW class profile for an actor. A manual choice (token HUD) always wins. */
export function detectProfile(actor, { ignoreManual = false } = {}) {
  if (!actor) return "generic";
  const manual = ignoreManual ? null : actor.getFlag?.(MODULE_ID, "profile");
  if (manual && manual !== "auto" && PROFILES[manual]) return manual;

  const items = Array.from(actor.items ?? []);
  const species = lower(items.find((i) => i.type === "race")?.name ?? actor.system?.details?.race?.name ?? actor.system?.details?.race);
  const classes = items
    .filter((i) => i.type === "class")
    .sort((a, b) => (b.system?.levels ?? 0) - (a.system?.levels ?? 0));
  const mainClass = lower(classes[0]?.system?.identifier ?? classes[0]?.name);

  // Subclasses from D&D: World of Warcraft first; the book builds several WoW
  // classes from a D&D class plus a subclass.
  for (const sub of items.filter((i) => i.type === "subclass")) {
    const s = `${lower(sub.name)} ${lower(sub.system?.identifier)}`;
    if (/ebon.?blade/.test(s)) return "deathKnight"; // Paladin: Oath of the Ebon Blade
    if (/demon.?hunter/.test(s)) return "demonHunter"; // Ranger: Demon Hunter
    if (/path.of.the.elements|elements/.test(s)) return "shaman"; // Barbarian: Path of the Elements
    if (/shadow/.test(s) && (/domain/.test(s) || mainClass === "cleric")) return "shadowPriest"; // Cleric: Shadow Domain
    if (/discipline/.test(s)) return "priest"; // Cleric: Discipline Domain
    if (/oath.of.the.holy/.test(s)) return "paladin"; // Paladin: Oath of the Holy
    if (/mystic.brews/.test(s)) return "monk"; // Monk: Warrior of Mystic Brews (Brewmaster)
    if (/swashbuckler/.test(s)) return "rogue"; // Rogue: Swashbuckler (Outlaw)
    if (/draconic/.test(s) && /dracthyr/.test(species)) return "evoker"; // Sorcerer: Draconic Sorcery, dracthyr only
  }
  if (/dracthyr/.test(species) && mainClass === "sorcerer") return "evoker";

  // NPCs with no class: a name hint, else generic
  if (!mainClass) {
    const n = lower(actor.name);
    if (/death ?knight/.test(n)) return "deathKnight";
    if (/demon ?hunter|illidari/.test(n)) return "demonHunter";
    if (/warlock|twilight|burning blade|cultist/.test(n)) return "warlock";
    if (/shaman|grimtotem/.test(n)) return "shaman";
    if (/priest|scarlet inquisitor|whitemane/.test(n)) return "priest";
    if (/mage|kirin tor|arcanist|rhonin|jaina/.test(n)) return "mage";
    if (/druid|cenarion|runetotem|staghelm/.test(n)) return "druid";
    if (/sentinel|hunter|rexxar/.test(n)) return "hunter";
    if (/kor'?kron|warsong|grunt|garrosh|saurfang|nazgrim/.test(n)) return "warrior";
    return "generic";
  }
  return BASE_CLASS[mainClass] ?? "generic";
}

/** Damage types for an activity, falling back to the item's base damage. */
export function damageTypes(activity) {
  const item = activity?.item;
  const fromParts = (activity?.damage?.parts ?? []).flatMap((p) => Array.from(p?.types ?? []));
  if (fromParts.length) return fromParts;
  const base = Array.from(item?.system?.damage?.base?.types ?? []);
  if (base.length) return base;
  const healing = Array.from(activity?.healing?.types ?? []);
  return healing;
}

/** Element (school) for a spell or magical effect, after the class remaps it. */
export function schoolFor(activity, profileKey) {
  const item = activity?.item;
  const profile = PROFILES[profileKey] ?? PROFILES.generic;
  const named = NAMED.find((n) => n.school && n.match.test(item?.name ?? ""));
  if (named) return named.school;

  const type = damageTypes(activity).find((t) => DAMAGE_SCHOOL[t]);
  const map = profile.schoolMap ?? {};
  if (type) return map[type] ?? map["*"] ?? DAMAGE_SCHOOL[type];
  if (map["*"]) return map["*"];
  return SPELL_SCHOOL[item?.system?.school] ?? "arcane";
}

/** A named special case (aura, flurry) for this item, if any. */
export function namedSpecial(item) {
  return NAMED.find((n) => (n.aura || n.melee) && n.match.test(item?.name ?? ""));
}

/**
 * What kind of thing an attack is.
 * Returns { kind: "melee"|"ranged"|"spell", sub, base }.
 *   melee sub: a base weapon id, slashing/bludgeoning/piercing, unarmed, bite, claw
 *   ranged sub: bow, crossbow, gun, sling, dart, thrown
 */
export function classifyAttack(activity) {
  const item = activity?.item;
  const name = lower(item?.name);
  const base = lower(item?.system?.type?.baseItem);
  const props = item?.system?.properties;
  const hasProp = (p) => (props?.has ? props.has(p) : Array.isArray(props) ? props.includes(p) : false);
  const classification = activity?.attack?.type?.classification; // weapon | spell | unarmed
  const range = activity?.attack?.type?.value; // melee | ranged

  if (item?.type === "spell" || classification === "spell") return { kind: "spell", sub: null, base };

  if (classification === "unarmed" || /unarmed|fist|punch|kick/.test(name)) return { kind: "melee", sub: "unarmed", base };
  if (/\bbite\b|fangs?|jaws/.test(name)) return { kind: "melee", sub: "bite", base };
  if (/claw|talon|rake/.test(name)) return { kind: "melee", sub: "claw", base };

  const isRanged = range === "ranged" || /^(simple|martial)r$/i.test(item?.system?.type?.value ?? "");
  if (WARGLAIVE.test(name)) {
    return isRanged || /throw/.test(name) ? { kind: "ranged", sub: "thrown", base: "warglaive" } : { kind: "melee", sub: "warglaive", base: "warglaive", dmg: "slashing" };
  }
  if (isRanged) {
    const text = `${name} ${base}`;
    if (hasProp("fir") || /gun|rifle|musket|pistol|blunderbuss|boomstick|firearm|cannon|blaster/.test(text)) return { kind: "ranged", sub: "gun", base };
    if (/crossbow/.test(text)) return { kind: "ranged", sub: "crossbow", base };
    if (/bow/.test(text)) return { kind: "ranged", sub: "bow", base };
    if (/sling/.test(text)) return { kind: "ranged", sub: "sling", base };
    if (/dart/.test(text)) return { kind: "ranged", sub: "dart", base };
    return { kind: "ranged", sub: "thrown", base };
  }

  const dmg = damageTypes(activity).find((t) => ["slashing", "bludgeoning", "piercing"].includes(t));
  return { kind: "melee", sub: base || dmg || "slashing", dmg: dmg || "slashing", base };
}

export { first, lower };
