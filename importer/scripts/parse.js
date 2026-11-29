/**
 * Azeroth Book Importer — turns text copied from a rulebook (D&D Beyond reader, PDF, notes)
 * into structured entries: spells, creatures (2014 and 2024 stat blocks), magic items, feats,
 * and class features / species traits. Pure functions, no Foundry globals.
 */

export const DAMAGE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
export const ABILITIES = { strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha", str: "str", dex: "dex", con: "con", int: "int", wis: "wis", cha: "cha" };
export const SCHOOLS = { abjuration: "abj", conjuration: "con", divination: "div", enchantment: "enc", evocation: "evo", illusion: "ill", necromancy: "nec", transmutation: "trs" };
export const SKILLS = {
  acrobatics: "acr", "animal handling": "ani", arcana: "arc", athletics: "ath", deception: "dec", history: "his", insight: "ins",
  intimidation: "itm", investigation: "inv", medicine: "med", nature: "nat", perception: "prc", performance: "prf", persuasion: "per",
  religion: "rel", "sleight of hand": "slt", stealth: "ste", survival: "sur",
};
export const CONDITIONS = ["blinded", "charmed", "deafened", "exhaustion", "frightened", "grappled", "incapacitated", "invisible", "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"];
const SIZES = { tiny: "tiny", small: "sm", medium: "med", large: "lg", huge: "huge", gargantuan: "grg" };
const RARITIES = { common: "common", uncommon: "uncommon", rare: "rare", "very rare": "veryRare", legendary: "legendary", artifact: "artifact" };
const DT = DAMAGE_TYPES.join("|");
const AB = "strength|dexterity|constitution|intelligence|wisdom|charisma";

/* ------------------------------- cleanup ------------------------------- */

export function normalize(text) {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[   ]/g, " ")
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[−‒]/g, "-")
    .replace(/\t+/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .split("\n").map((l) => l.trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const lines = (t) => t.split("\n");
const nonEmpty = (arr) => arr.filter((l) => l.length);
const num = (s) => (s == null ? null : Number(String(s).replace(/[,+]/g, "")));
const cap = (s) => String(s ?? "").replace(/\b\w/g, (c) => c.toUpperCase());

/* ------------------------------ recognizers ----------------------------- */

const SPELL_META = new RegExp(String.raw`^(?:level\s*(\d)\s+(${Object.keys(SCHOOLS).join("|")})|(\d)(?:st|nd|rd|th)[- ]level\s+(${Object.keys(SCHOOLS).join("|")})|(${Object.keys(SCHOOLS).join("|")})\s+cantrip)\b`, "i");
const CREATURE_META = /^(tiny|small|medium|large|huge|gargantuan)(?:\s+or\s+(?:tiny|small|medium|large|huge|gargantuan))?\s+(?:swarm of \w+ )?[a-z]+/i;
const ITEM_META = /^(weapon|armor|wondrous item|potion|ring|rod|scroll|staff|wand|shield|ammunition)\b.*?\b(common|uncommon|rare|very rare|legendary|artifact|rarity varies)\b/i;
const FEAT_META = /^(origin|general|fighting style|epic boon)\s+feat\b/i;
const isTitle = (l) => !!l && l.length <= 70 && !/[.:;,]$/.test(l) && /^[A-Z0-9'"(]/.test(l) && l.split(/\s+/).length <= 9;

function kindAt(ls, i) {
  const name = ls[i], meta = ls[i + 1] ?? "";
  if (!isTitle(name)) return null;
  if (SPELL_META.test(meta)) return "spell";
  if (FEAT_META.test(meta)) return "feat";
  if (ITEM_META.test(meta)) return "item";
  if (CREATURE_META.test(meta)) {
    const next = ls.slice(i + 2, i + 7).join("\n");
    if (/^(AC|Armor Class)\s+\d+/im.test(next)) return "creature";
  }
  return null;
}

/**
 * Split pasted text into entries. mode: "auto" | "spell" | "creature" | "item" | "feat" | "feature" | "journal".
 * Returns [{ kind, name, text, data, warnings }].
 */
export function parseText(raw, { mode = "auto", featureKind = "class", requirement = "" } = {}) {
  const text = normalize(raw);
  if (!text) return [];
  if (mode === "journal") return [parseJournal(text)];
  if (mode === "feature") return splitFeatures(text).map((b) => parseFeature(b, { featureKind, requirement }));

  // drop blank lines for header detection but keep paragraph breaks in entry text
  const all = lines(text);
  const idx = [];
  const compact = [];
  all.forEach((l, i) => { if (l) { compact.push(l); idx.push(i); } });
  const starts = [];
  for (let i = 0; i < compact.length - 1; i++) {
    const k = kindAt(compact, i);
    if (k && (mode === "auto" || mode === k)) starts.push({ i, k });
  }
  if (!starts.length) return mode === "auto" ? splitFeatures(text).map((b) => parseFeature(b, { featureKind, requirement })) : [];
  return starts.map((s, n) => {
    const from = idx[s.i];
    const to = n + 1 < starts.length ? idx[starts[n + 1].i] : all.length;
    const chunk = all.slice(from, to).join("\n").trim();
    if (s.k === "spell") return parseSpell(chunk);
    if (s.k === "creature") return parseCreature(chunk);
    if (s.k === "item") return parseItem(chunk);
    return parseFeat(chunk);
  });
}

/* ------------------------------ mechanics ------------------------------ */

/** Damage rolls: "19 (2d12 + 6) Slashing damage", "8d6 Fire damage", "1d10 force damage". */
export function findDamage(text) {
  const out = [];
  const re = new RegExp(String.raw`(?:\b\d+\s*\(\s*)?(\d+)d(\d+)\s*(?:([+-])\s*(\d+))?\s*\)?\s+((?:(?:${DT})(?:\s*,\s*(?:or\s+)?|\s+or\s+)?)+)\s*damage`, "gi");
  let m;
  while ((m = re.exec(text))) {
    const types = (m[5].toLowerCase().match(new RegExp(DT, "g")) ?? []);
    out.push({ number: +m[1], denomination: +m[2], bonus: m[3] && m[4] ? `${m[3] === "-" ? "-" : ""}${m[4]}` : "", types });
  }
  // "+ your spellcasting ability modifier" right after a die
  const mod = /(\d+)d(\d+)\s*\+\s*your spellcasting ability modifier\s+((?:\w+\s+)?)damage/i.exec(text);
  if (mod && !out.length) out.push({ number: +mod[1], denomination: +mod[2], bonus: "@mod", types: (mod[3].toLowerCase().match(new RegExp(DT, "g")) ?? []) });
  return out;
}

export function findSave(text) {
  let m = new RegExp(String.raw`(${AB})\s+saving throw:\s*DC\s*(\d+)`, "i").exec(text);
  let ability, dc = null;
  if (m) { ability = ABILITIES[m[1].toLowerCase()]; dc = +m[2]; }
  else if ((m = new RegExp(String.raw`DC\s*(\d+)\s+(${AB})\s+saving throw`, "i").exec(text))) { ability = ABILITIES[m[2].toLowerCase()]; dc = +m[1]; }
  else if ((m = new RegExp(String.raw`(${AB})\s+saving throw`, "i").exec(text))) ability = ABILITIES[m[1].toLowerCase()];
  if (!ability) return null;
  const onSave = /half (as much )?damage|half damage|half as much/i.test(text) ? "half" : "none";
  return { ability, dc, onSave };
}

export function findAttack(text) {
  let m = /(melee or ranged|melee|ranged)\s+attack roll:\s*([+-]\d+)/i.exec(text);
  if (m) return { type: /ranged/i.test(m[1]) && !/melee/i.test(m[1]) ? "ranged" : "melee", classification: "weapon", bonus: num(m[2]), flat: true, both: /or/.test(m[1]) };
  m = /(melee|ranged)\s+(weapon|spell)\s+attack:\s*([+-]\d+)\s+to hit/i.exec(text);
  if (m) return { type: m[1].toLowerCase(), classification: m[2].toLowerCase(), bonus: num(m[3]), flat: true };
  m = /(?:make|makes)\s+an?\s+(melee|ranged)\s+(spell|weapon)?\s*attack/i.exec(text);
  if (m) return { type: m[1].toLowerCase(), classification: (m[2] ?? "spell").toLowerCase(), bonus: null, flat: false };
  return null;
}

export function findHeal(text) {
  let m = /regains?\s+(?:a number of\s+)?hit points equal to\s+(\d+d\d+)(\s*\+\s*your spellcasting ability modifier)?/i.exec(text);
  if (m) { const [n, d] = m[1].split("d"); return { number: +n, denomination: +d, bonus: m[2] ? "@mod" : "", temp: false }; }
  m = /regains?\s+(\d+)\s*\((\d+)d(\d+)\s*(?:\+\s*(\d+))?\)\s+hit points/i.exec(text) ?? /regains?\s+()(\d+)d(\d+)\s*(?:\+\s*(\d+))?\s+hit points/i.exec(text);
  if (m) return { number: +m[2], denomination: +m[3], bonus: m[4] ?? "", temp: false };
  m = /(\d+)d(\d+)(?:\s*\+\s*(\d+|your spellcasting ability modifier))?\s+temporary hit points/i.exec(text);
  if (m) return { number: +m[1], denomination: +m[2], bonus: m[3] ? (/\d/.test(m[3]) ? m[3] : "@mod") : "", temp: true };
  return null;
}

export function findArea(text) {
  let m = /(\d+)-foot-long,?\s*(\d+)-foot-wide\s+line/i.exec(text) ?? /(\d+)-foot line that is (\d+) feet wide/i.exec(text);
  if (m) return { type: "line", size: +m[1], width: +m[2] };
  m = /(\d+)-foot-radius,?\s*(\d+)-foot-high\s+cylinder/i.exec(text);
  if (m) return { type: "cylinder", size: +m[1], height: +m[2] };
  m = /(\d+)-foot(?:-radius)?\s+(sphere|cone|cube|cylinder|line|emanation|radius|square|circle)/i.exec(text);
  if (m) return { type: m[2].toLowerCase() === "emanation" ? "radius" : m[2].toLowerCase(), size: +m[1] };
  m = /(?:within|in)\s+(\d+)\s+feet\s+of\s+(?:it|you|the \w+|itself|himself|herself)/i.exec(text);
  if (m && /each creature|each enemy|creatures of your choice/i.test(text)) return { type: "radius", size: +m[1] };
  return null;
}

export function findUses(text) {
  let m = /\(recharge\s*(\d)(?:\s*-\s*6)?\)/i.exec(text);
  if (m) return { max: "1", recovery: [{ period: "recharge", formula: m[1] }] };
  m = /\((\d+)\/day(?: each)?(?:[^)]*)?\)/i.exec(text);
  if (m) return { max: m[1], recovery: [{ period: "day" }] };
  m = /\((\d+)\/(short|long) rest\)/i.exec(text);
  if (m) return { max: m[1], recovery: [{ period: m[2].toLowerCase() === "short" ? "sr" : "lr" }] };
  m = /a number of times equal to your proficiency bonus[^.]*?(short|long) rest/i.exec(text);
  if (m) return { max: "@prof", recovery: [{ period: m[1].toLowerCase() === "short" ? "sr" : "lr" }] };
  m = /(?:once you use this|you can't (?:use|do) (?:it|this|so) again)[^.]*?until you finish a (short|long)(?: or long)? rest/i.exec(text);
  if (m) return { max: "1", recovery: [{ period: m[1].toLowerCase() === "short" ? "sr" : "lr" }] };
  return null;
}

export function findReach(text) {
  const reach = /reach\s+(\d+)\s*ft/i.exec(text);
  const range = /range\s+(\d+)(?:\/(\d+))?\s*ft/i.exec(text);
  return { reach: reach ? +reach[1] : null, range: range ? +range[1] : null, long: range?.[2] ? +range[2] : null };
}

/** Everything an activity needs, from a block of rules text. */
export function mechanics(text) {
  const attack = findAttack(text);
  const save = findSave(text);
  const damage = findDamage(text);
  const heal = findHeal(text);
  const area = findArea(text);
  const uses = findUses(text);
  const reach = findReach(text);
  const trigger = /trigger:\s*([^.]+(?:\.[^A-Z][^.]*)?)\./i.exec(text)?.[1] ?? /reaction,?\s+which you take when\s+([^\n.]+)/i.exec(text)?.[1] ?? null;
  const conditions = CONDITIONS.filter((c) => new RegExp(`\\b(?:the |has the )?${c}\\b(?: condition)?`, "i").test(text) && /condition|is |has the |becomes |knocked/i.test(text));
  let type = "utility";
  if (attack) type = "attack";
  else if (save) type = "save";
  else if (heal) type = "heal";
  else if (damage.length) type = "damage";
  return { type, attack, save, damage, heal, area, uses, reach, trigger, conditions };
}

/* -------------------------------- spells -------------------------------- */

function field(chunk, name) {
  const re = new RegExp(String.raw`^${name}s?:?\s*(.*)$`, "im");
  const m = re.exec(chunk);
  if (!m) return null;
  if (m[1]) return m[1].trim();
  // value on the next line (key/value layout)
  const after = chunk.slice(m.index + m[0].length).split("\n").find((l) => l.trim());
  return after?.trim() ?? null;
}

export function parseActivation(s) {
  const t = String(s ?? "").toLowerCase();
  const ritual = /ritual/.test(t);
  if (/bonus action/.test(t)) return { type: "bonus", value: 1, ritual };
  if (/reaction/.test(t)) return { type: "reaction", value: 1, condition: /which you take when\s+(.+)$/i.exec(s ?? "")?.[1]?.replace(/\.$/, "") ?? "", ritual };
  const m = /(\d+)\s*(minute|hour|day)/.exec(t);
  if (m) return { type: m[2], value: +m[1], ritual };
  if (/action/.test(t)) return { type: "action", value: 1, ritual };
  return { type: "special", value: null, ritual };
}

export function parseRange(s) {
  const t = String(s ?? "").toLowerCase();
  const area = findArea(s ?? "");
  if (/^self/.test(t)) return { units: "self", value: null, area };
  if (/touch/.test(t)) return { units: "touch", value: null, area };
  if (/sight/.test(t)) return { units: "spec", special: "Sight", area };
  if (/unlimited/.test(t)) return { units: "any", value: null, area };
  let m = /(\d[\d,]*)\s*(feet|foot|ft|miles?|mi)/.exec(t);
  if (m) return { units: /mi/.test(m[2]) ? "mi" : "ft", value: num(m[1]), area };
  return { units: "", value: null, area };
}

export function parseDuration(s) {
  const t = String(s ?? "").toLowerCase();
  const concentration = /concentration/.test(t);
  if (/instant/.test(t)) return { units: "inst", value: "", concentration };
  if (/until dispelled|permanent/.test(t)) return { units: "perm", value: "", concentration };
  const m = /(\d+)\s*(round|minute|hour|day|year)/.exec(t);
  if (m) return { units: m[2], value: m[1], concentration };
  return { units: "spec", value: "", concentration, special: s ?? "" };
}

export function parseSpell(chunk) {
  const ls = nonEmpty(lines(chunk));
  const name = ls[0];
  const meta = ls[1] ?? "";
  const m = SPELL_META.exec(meta) ?? [];
  const level = m[1] ? +m[1] : m[3] ? +m[3] : 0;
  const schoolWord = (m[2] ?? m[4] ?? m[5] ?? "").toLowerCase();
  const classes = /\(([^)]+)\)/.exec(meta)?.[1]?.split(/,\s*/).filter((c) => !/ritual/i.test(c)) ?? [];
  const ritualMeta = /ritual/i.test(meta);
  const castingTime = field(chunk, "Casting Time");
  const rangeTxt = field(chunk, "Range(?:\\/Area)?");
  const comps = field(chunk, "Components?");
  const durTxt = field(chunk, "Duration");
  // description: everything after the last of the header fields
  const headerEnd = Math.max(...["Casting Time", "Range", "Component", "Duration"].map((k) => {
    const r = new RegExp(String.raw`^${k}[^\n]*$`, "im").exec(chunk);
    return r ? r.index + r[0].length : 0;
  }));
  let body = chunk.slice(headerEnd || chunk.indexOf(meta) + meta.length).trim();
  if (!headerEnd) body = body.replace(/^[^\n]*\n/, "");
  const higher = /(?:Using a Higher-Level Spell Slot|At Higher Levels|Cantrip Upgrade)\.?\s*(.+)$/is.exec(body)?.[1] ?? "";
  const act = parseActivation(castingTime);
  const range = parseRange(rangeTxt);
  const duration = parseDuration(durTxt);
  const mech = mechanics(body.replace(higher, ""));
  if (!mech.area && range.area) mech.area = range.area;
  const scaling = /increases by (\d+)d\d+/i.exec(higher) ? { mode: "whole", number: +/increases by (\d+)d\d+/i.exec(higher)[1] } : null;
  const props = [];
  if (/\bV\b/.test(comps ?? "")) props.push("vocal");
  if (/\bS\b/.test(comps ?? "")) props.push("somatic");
  if (/\bM\b/.test(comps ?? "")) props.push("material");
  if (duration.concentration) props.push("concentration");
  if (act.ritual || ritualMeta) props.push("ritual");
  const warnings = [];
  if (!castingTime) warnings.push("No casting time found");
  if (!schoolWord) warnings.push("No school found");
  return {
    kind: "spell", name, text: chunk, warnings,
    data: {
      level, school: SCHOOLS[schoolWord] ?? "", schoolName: cap(schoolWord), classes, activation: act, range, duration,
      materials: /M\s*\(([^)]+)\)/.exec(comps ?? "")?.[1] ?? "", properties: props, description: body, higher, mech, scaling,
    },
  };
}

/* ------------------------------- creatures ------------------------------ */

const SECTION_HEADS = /^(traits|actions|bonus actions|reactions|legendary actions|mythic actions|lair actions|villain actions)$/i;

export function parseCreature(chunk) {
  const all = lines(chunk);
  const ls = nonEmpty(all);
  const name = ls[0];
  const meta = ls[1] ?? "";
  const sizeWord = CREATURE_META.exec(meta)?.[1]?.toLowerCase() ?? "medium";
  const typeM = /^(?:\w+)(?:\s+or\s+\w+)?\s+((?:swarm of \w+ )?[a-z]+)(?:\s*\(([^)]+)\))?,?\s*(.*)$/i.exec(meta);
  const warnings = [];
  const find = (re) => re.exec(chunk);

  const ac = find(/^(?:AC|Armor Class)\s+(\d+)(?:\s*\(([^)]*)\))?/im);
  const init = find(/Initiative\s+([+-]\d+)/i);
  const hp = find(/^(?:HP|Hit Points)\s+(\d+)(?:\s*\(([^)]*)\))?/im);
  const speedLine = find(/^Speed\s+(.+)$/im)?.[1] ?? "";
  const movement = { walk: num(/^(\d+)\s*ft/i.exec(speedLine)?.[1]) ?? 30 };
  for (const k of ["fly", "swim", "climb", "burrow"]) {
    const m = new RegExp(`${k}\\s+(\\d+)\\s*ft`, "i").exec(speedLine);
    if (m) movement[k] = +m[1];
  }
  movement.hover = /hover/i.test(speedLine);

  // ability scores: 2014 "STR DEX..." header + six "N (+M)", or 2024 "Str 22 +6 +11"
  const abilities = {};
  const saves = new Set();
  const head = /STR\s+DEX\s+CON\s+INT\s+WIS\s+CHA/i.exec(chunk);
  if (head) {
    const after = chunk.slice(head.index + head[0].length);
    const scores = [...after.matchAll(/(\d{1,2})\s*\(\s*([+-]?\d+)\s*\)/g)].slice(0, 6);
    ["str", "dex", "con", "int", "wis", "cha"].forEach((k, n) => { if (scores[n]) abilities[k] = +scores[n][1]; });
  } else {
    const tokens = chunk.replace(/\bMOD\b|\bSAVE\b/gi, " ").split(/\s+/);
    for (let n = 0; n < tokens.length - 1; n++) {
      const k = ABILITIES[tokens[n].toLowerCase()];
      if (!k || abilities[k] != null || !/^\d{1,2}$/.test(tokens[n + 1])) continue;
      abilities[k] = +tokens[n + 1];
      const mod = tokens[n + 2], save = tokens[n + 3];
      if (/^[+-]\d+$/.test(mod ?? "") && /^[+-]\d+$/.test(save ?? "") && num(save) !== num(mod)) saves.add(k);
    }
  }
  if (Object.keys(abilities).length < 6) warnings.push("Couldn't read all six ability scores");
  const savesLine = find(/^Saving Throws\s+(.+)$/im)?.[1];
  if (savesLine) for (const m of savesLine.matchAll(/(str|dex|con|int|wis|cha)\w*\s*[+-]\d+/gi)) saves.add(m[1].toLowerCase());

  const skills = {};
  const skillsLine = find(/^Skills\s+(.+)$/im)?.[1] ?? "";
  for (const m of skillsLine.matchAll(/([a-z][a-z ]+?)\s*([+-]\d+)/gi)) {
    const key = SKILLS[m[1].trim().toLowerCase()];
    if (key) skills[key] = num(m[2]);
  }

  const crLine = find(/^(?:CR|Challenge)\s+([\d/]+)(.*)$/im);
  const cr = crLine ? (crLine[1].includes("/") ? crLine[1].split("/").reduce((a, b) => +a / +b) : +crLine[1]) : null;
  const pb = num(/PB\s*([+-]\d+)/i.exec(crLine?.[2] ?? "")?.[1] ?? /Proficiency Bonus\s*([+-]\d+)/i.exec(chunk)?.[1]) ?? (cr != null ? Math.max(2, Math.floor((Math.max(cr, 1) - 1) / 4) + 2) : 2);

  const listLine = (re) => find(re)?.[1] ?? "";
  const typesIn = (s) => DAMAGE_TYPES.filter((t) => new RegExp(`\\b${t}\\b`, "i").test(s));
  const condsIn = (s) => CONDITIONS.filter((t) => new RegExp(`\\b${t}\\b`, "i").test(s));
  const imm = listLine(/^Immunities\s+(.+)$/im);
  const [immDmg, immCond] = imm.includes(";") ? imm.split(";") : [imm, imm];
  const traits = {
    dr: typesIn(listLine(/^(?:Damage )?Resistances\s+(.+)$/im)),
    dv: typesIn(listLine(/^(?:Damage )?Vulnerabilities\s+(.+)$/im)),
    di: typesIn(listLine(/^Damage Immunities\s+(.+)$/im) || immDmg),
    ci: condsIn(listLine(/^Condition Immunities\s+(.+)$/im) || immCond),
  };
  const sensesLine = listLine(/^Senses\s+(.+)$/im);
  const senses = {};
  for (const k of ["darkvision", "blindsight", "tremorsense", "truesight"]) {
    const m = new RegExp(`${k}\\s+(\\d+)\\s*ft`, "i").exec(sensesLine);
    if (m) senses[k] = +m[1];
  }
  const languages = listLine(/^Languages\s+(.+)$/im);

  // sections and their entries
  const sections = [];
  let current = { name: "traits", entries: [] };
  let started = false;
  const statLine = /^(AC|Armor Class|HP|Hit Points|Speed|Initiative|STR|Str|Dex|Con|Int|Wis|Cha|MOD|SAVE|Saving Throws|Skills|Resistances|Vulnerabilities|Immunities|Damage|Condition|Gear|Senses|Languages|CR|Challenge|Proficiency Bonus)\b/;
  for (const l of all.slice(1)) {
    if (!l) continue;
    if (SECTION_HEADS.test(l)) { if (current.entries.length || started) sections.push(current); current = { name: l.toLowerCase(), entries: [] }; started = true; continue; }
    if (!started && (l === meta || statLine.test(l) || /^[\d\s()+-]+$/.test(l))) continue;
    if (/^(legendary|mythic) action uses:|can take \d+ (legendary|mythic) actions/i.test(l)) { current.intro = `${current.intro ? `${current.intro}\n` : ""}${l}`; continue; }
    const m = /^([A-Z][^.!?:]{0,70}?(?:\s*\([^)]*\))?)\.\s+(.+)$/.exec(l);
    if (m && m[1].split(/\s+/).length <= 9) current.entries.push({ name: m[1].trim(), text: m[2].trim() });
    else if (current.entries.length) current.entries[current.entries.length - 1].text += `\n${l}`;
    else current.intro = `${current.intro ? `${current.intro}\n` : ""}${l}`;
  }
  sections.push(current);
  const legendary = sections.find((s) => s.name === "legendary actions");
  const legMax = num(/Legendary Action Uses:\s*(\d+)/i.exec(legendary?.intro ?? "")?.[1] ?? /can take (\d+) legendary actions/i.exec(legendary?.intro ?? chunk)?.[1]);
  const legRes = num(/Legendary Resistance \((\d+)\/Day/i.exec(chunk)?.[1]);

  if (!ac) warnings.push("No AC found");
  if (!hp) warnings.push("No HP found");
  return {
    kind: "creature", name, text: chunk, warnings,
    data: {
      size: SIZES[sizeWord] ?? "med", type: (typeM?.[1] ?? "humanoid").toLowerCase(), subtype: typeM?.[2] ?? "", alignment: typeM?.[3]?.trim() ?? "",
      ac: num(ac?.[1]), acNote: ac?.[2] ?? "", init: num(init?.[1]), hp: num(hp?.[1]), hpFormula: hp?.[2] ?? "", movement,
      abilities, saves: [...saves], skills, cr, pb, traits, senses, languages,
      sections: sections.map((s) => ({ name: s.name, intro: s.intro ?? "", entries: s.entries.map((e) => ({ ...e, mech: mechanics(`${e.name}. ${e.text}`) })) })),
      legendaryActions: legMax, legendaryResistances: legRes,
    },
  };
}

/* --------------------------------- items -------------------------------- */

const BASE_WEAPONS = ["battleaxe", "blowgun", "club", "dagger", "dart", "flail", "glaive", "greataxe", "greatclub", "greatsword", "halberd", "handaxe", "hand crossbow", "heavy crossbow", "javelin", "lance", "light crossbow", "light hammer", "longbow", "longsword", "mace", "maul", "morningstar", "musket", "net", "pike", "pistol", "quarterstaff", "rapier", "scimitar", "shortbow", "shortsword", "sickle", "sling", "spear", "trident", "war pick", "warhammer", "whip"];
const BASE_ARMOR = { padded: "padded", leather: "leather", "studded leather": "studded", hide: "hide", "chain shirt": "chainshirt", "scale mail": "scalemail", breastplate: "breastplate", "half plate": "halfplate", "ring mail": "ringmail", "chain mail": "chainmail", splint: "splint", plate: "plate", shield: "shield" };
const ARMOR_WEIGHT = { padded: "light", leather: "light", studded: "light", hide: "medium", chainshirt: "medium", scalemail: "medium", breastplate: "medium", halfplate: "medium", ringmail: "heavy", chainmail: "heavy", splint: "heavy", plate: "heavy", shield: "shield" };

export function parseItem(chunk) {
  const ls = nonEmpty(lines(chunk));
  const name = ls[0];
  const meta = ls[1] ?? "";
  const cat = ITEM_META.exec(meta)?.[1]?.toLowerCase() ?? "wondrous item";
  const rarityWord = /\b(very rare|uncommon|common|rare|legendary|artifact)\b/i.exec(meta)?.[1]?.toLowerCase();
  const attunement = /requires attunement/i.test(meta) ? (/requires attunement by ([^)]+)/i.exec(meta)?.[1] ?? "required") : "";
  const inner = /^\w+(?:\s+item)?\s*\(([^)]+)\)/i.exec(meta)?.[1]?.toLowerCase() ?? "";
  const body = chunk.slice(chunk.indexOf(meta) + meta.length).trim();
  let type = "equipment", sub = "wondrous", base = "";
  if (cat === "weapon" || cat === "ammunition") {
    type = cat === "ammunition" ? "consumable" : "weapon";
    base = BASE_WEAPONS.find((w) => inner.includes(w))?.replace(/\s+/g, "") ?? "";
    sub = cat === "ammunition" ? "ammo" : "";
  } else if (cat === "armor" || cat === "shield") {
    const key = Object.keys(BASE_ARMOR).sort((a, b) => b.length - a.length).find((a) => inner.includes(a)) ?? (cat === "shield" ? "shield" : "");
    base = BASE_ARMOR[key] ?? "";
    sub = ARMOR_WEIGHT[base] ?? (/heavy/.test(inner) ? "heavy" : /medium/.test(inner) ? "medium" : /light/.test(inner) ? "light" : "heavy");
  } else if (cat === "potion" || cat === "scroll") { type = "consumable"; sub = cat; }
  else if (cat === "ring" || cat === "rod" || cat === "wand") sub = cat;
  else if (cat === "staff") { type = "weapon"; base = "quarterstaff"; }
  const bonus = num(/\+(\d)\s+bonus to attack (?:and|rolls and) damage rolls/i.exec(body)?.[1]);
  const acBonus = num(/\+(\d)\s+bonus to (?:Armor Class|AC)\b/i.exec(body)?.[1]);
  const charges = num(/has (\d+) charges/i.exec(body)?.[1]);
  const regain = /regains?\s+(\d+d\d+(?:\s*\+\s*\d+)?|all|\d+)\s+(?:expended )?charges?\s+(?:daily )?at dawn/i.exec(body)?.[1] ?? null;
  return {
    kind: "item", name, text: chunk, warnings: [],
    data: { category: cat, type, sub, base, rarity: RARITIES[rarityWord] ?? "", attunement, magicalBonus: bonus ?? acBonus ?? null, armorBonus: acBonus, charges, regain, description: body, mech: mechanics(body) },
  };
}

/* ------------------------------ feats & features ------------------------------ */

export function parseFeat(chunk) {
  const ls = nonEmpty(lines(chunk));
  const name = ls[0];
  const meta = ls[1] ?? "";
  const subtype = /origin/i.test(meta) ? "origin" : /fighting style/i.test(meta) ? "fightingStyle" : /epic boon/i.test(meta) ? "epicBoon" : "general";
  const prereq = /prerequisite:?\s*([^)]+)/i.exec(meta)?.[1]?.trim() ?? "";
  const body = chunk.slice(chunk.indexOf(meta) + meta.length).trim();
  return { kind: "feat", name, text: chunk, warnings: [], data: { subtype, prereq, description: body, mech: mechanics(body) } };
}

/** Split loose rules text into titled blocks: "Level 3: Name", short title lines, or "Name. text" paragraphs. */
export function splitFeatures(text) {
  const ls = lines(text);
  const blocks = [];
  let cur = null;
  const push = (name, first = "", level = null) => { cur = { name, body: first ? [first] : [], level }; blocks.push(cur); };
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i];
    if (!l) { cur?.body.push(""); continue; }
    const lvl = /^level\s+(\d+):\s*(.+)$/i.exec(l);
    if (lvl) { push(lvl[2].trim(), "", +lvl[1]); continue; }
    const next = ls.slice(i + 1).find((x) => x) ?? "";
    if (isTitle(l) && next.length > l.length && !isTitle(next)) { push(l); continue; }
    const inline = /^([A-Z][A-Za-z'’ -]{1,48}?(?:\s*\([^)]*\))?)\.\s+(.{20,})$/.exec(l);
    if (inline && inline[1].split(/\s+/).length <= 6) { push(inline[1].trim(), inline[2]); continue; }
    if (!cur) push("Untitled feature");
    cur.body.push(l);
  }
  return blocks.filter((b) => b.body.join("").trim());
}

export function parseFeature(block, { featureKind = "class", requirement = "" } = {}) {
  const body = block.body.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return {
    kind: "feature", name: block.name, text: body, warnings: [],
    data: { featureKind, level: block.level, requirement: [requirement, block.level].filter(Boolean).join(" "), description: body, mech: mechanics(body) },
  };
}

/* -------------------------------- journal ------------------------------- */

export function parseJournal(text) {
  const ls = lines(text);
  const name = ls.find((l) => l) ?? "Imported text";
  const parts = [];
  let para = [];
  const flush = () => { if (para.length) parts.push({ p: para.join(" ") }); para = []; };
  ls.slice(1).forEach((l, i, arr) => {
    if (!l) return flush();
    const next = arr.slice(i + 1).find((x) => x) ?? "";
    if (isTitle(l) && !/[.!?]$/.test(l) && next && next.length > l.length) { flush(); parts.push({ h: l }); }
    else para.push(l);
  });
  flush();
  return { kind: "journal", name, text, warnings: [], data: { parts } };
}

/* ------------------------------- summaries ------------------------------ */

export function summarize(entry) {
  const d = entry.data ?? {};
  const m = d.mech ?? {};
  const bits = [];
  const mechBits = (mm) => {
    const out = [];
    if (mm?.attack) out.push(`${cap(mm.attack.type)} attack${mm.attack.bonus != null ? ` ${mm.attack.bonus >= 0 ? "+" : ""}${mm.attack.bonus}` : ""}`);
    if (mm?.save) out.push(`${mm.save.ability.toUpperCase()} save${mm.save.dc ? ` DC ${mm.save.dc}` : ""}${mm.save.onSave === "half" ? " (half)" : ""}`);
    for (const p of mm?.damage ?? []) out.push(`${p.number}d${p.denomination}${p.bonus ? (p.bonus.startsWith("-") ? p.bonus : `+${p.bonus}`) : ""} ${p.types.join("/")}`);
    if (mm?.heal) out.push(`heals ${mm.heal.number}d${mm.heal.denomination}${mm.heal.bonus ? `+${mm.heal.bonus}` : ""}${mm.heal.temp ? " temp" : ""}`);
    if (mm?.area) out.push(`${mm.area.size}-ft ${mm.area.type}`);
    if (mm?.uses) out.push(mm.uses.recovery[0]?.period === "recharge" ? `recharge ${mm.uses.recovery[0].formula}-6` : `${mm.uses.max}/${mm.uses.recovery[0]?.period}`);
    return out;
  };
  switch (entry.kind) {
    case "spell":
      bits.push(d.level ? `Level ${d.level} ${d.schoolName}` : `${d.schoolName} cantrip`, d.activation?.type === "reaction" ? "Reaction" : d.activation?.type === "bonus" ? "Bonus action" : "", d.range?.value ? `${d.range.value} ${d.range.units}` : d.range?.units, d.duration?.concentration ? "Concentration" : "", ...mechBits(m));
      break;
    case "creature": {
      const actions = d.sections.flatMap((s) => s.entries).length;
      bits.push(`CR ${d.cr ?? "?"}`, `AC ${d.ac ?? "?"}`, `HP ${d.hp ?? "?"}`, `${actions} traits & actions`);
      break;
    }
    case "item": bits.push(cap(d.category), d.rarity ? cap(d.rarity.replace("veryRare", "very rare")) : "", d.attunement ? "Attunement" : "", d.magicalBonus ? `+${d.magicalBonus}` : "", d.charges ? `${d.charges} charges` : "", ...mechBits(m)); break;
    case "feat": bits.push(`${cap(d.subtype.replace("fightingStyle", "fighting style").replace("epicBoon", "epic boon"))} feat`, d.prereq ? `Prereq: ${d.prereq}` : "", ...mechBits(m)); break;
    case "feature": bits.push(d.requirement || cap(d.featureKind), ...mechBits(m)); break;
    case "journal": bits.push(`${d.parts.filter((p) => p.h).length} headings`, `${d.parts.filter((p) => p.p).length} paragraphs`); break;
  }
  return bits.filter(Boolean).join(" · ");
}
