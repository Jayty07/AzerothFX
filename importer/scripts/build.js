/**
 * Azeroth Book Importer — parsed entries → dnd5e document data (dnd5e 4.x–6.x activities).
 * Written so Azeroth Combat can aim and resolve everything it creates: attacks, saves,
 * damage, healing, areas, ranges, reactions with their trigger, recharge and uses.
 */
import { attachEffect } from "./effects.js";

const id = () => (globalThis.foundry?.utils?.randomID?.() ?? Math.random().toString(36).slice(2, 18).padEnd(16, "0")).slice(0, 16);
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain rules text → HTML paragraphs, with bold lead-ins ("Name." / "Using a Higher-Level Spell Slot."). */
export function toHTML(text) {
  return String(text ?? "").split(/\n\s*\n|\n(?=[A-Z][^.\n]{0,60}\.\s)/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const lead = /^([A-Z][^.\n]{0,60}?(?:\s*\([^)]*\))?)\.\s+([\s\S]+)$/.exec(p);
    const body = esc(lead ? lead[2] : p).replace(/\n/g, " ");
    return lead && lead[1].split(/\s+/).length <= 8 ? `<p><strong>${esc(lead[1])}.</strong> ${body}</p>` : `<p>${body}</p>`;
  }).join("");
}

const part = (d, scaling) => ({
  number: d.number, denomination: d.denomination, bonus: d.bonus ?? "", types: d.types ?? [],
  custom: { enabled: false, formula: "" }, scaling: scaling ? { mode: scaling.mode, number: scaling.number, formula: "" } : { mode: "", number: null, formula: "" },
});

function template(area) {
  if (!area) return { type: "", size: "", width: "", height: "", units: "ft", count: "", contiguous: false };
  return { type: area.type, size: String(area.size ?? ""), width: area.width ? String(area.width) : "", height: area.height ? String(area.height) : "", units: "ft", count: "", contiguous: false };
}

function usesData(u) {
  if (!u) return { max: "", spent: 0, recovery: [] };
  return { max: String(u.max), spent: 0, recovery: u.recovery.map((r) => (r.period === "recharge" ? { period: "recharge", formula: r.formula, type: "recoverAll" } : { period: r.period, type: "recoverAll" })) };
}

/**
 * One activity from extracted mechanics.
 * ctx: { spell: bool, activation: {type,value,condition}, range, target affects, scaling, own: bool (set activation/range itself) }
 */
export function activityFrom(mech, ctx = {}) {
  const a = {
    _id: id(),
    type: mech.type,
    activation: { type: ctx.activation?.type ?? "action", value: ctx.activation?.value ?? 1, condition: ctx.activation?.condition ?? "", override: !!ctx.own },
    consumption: { targets: [], scaling: { allowed: !!ctx.spell, max: "" }, spellSlot: true },
    description: { chatFlavor: "" },
    duration: { units: ctx.duration?.units ?? "inst", value: ctx.duration?.value ?? "", concentration: !!ctx.duration?.concentration, special: "", override: !!ctx.own },
    effects: [],
    range: { units: ctx.range?.units ?? "", value: ctx.range?.value != null ? String(ctx.range.value) : "", special: ctx.range?.special ?? "", override: !!ctx.own },
    target: { override: !!ctx.own, prompt: true, template: template(mech.area), affects: { count: "", type: ctx.affects ?? (mech.area ? "creature" : mech.type === "heal" ? "ally" : "creature"), choice: false, special: "" } },
    uses: { spent: 0, max: "", recovery: [] },
  };
  if (!mech.area && ctx.affects !== "self" && ["attack", "save", "damage", "heal"].includes(mech.type)) a.target.affects.count = String(mech.count ?? 1);
  if (ctx.affects === "self") a.target.affects = { count: "", type: "self", choice: false, special: "" };
  const parts = (mech.damage ?? []).map((d) => part(d, ctx.scaling));
  switch (mech.type) {
    case "attack":
      a.attack = {
        ability: "", bonus: mech.attack.flat && mech.attack.bonus != null ? String(mech.attack.bonus) : "", critical: { threshold: null },
        flat: !!(mech.attack.flat && mech.attack.bonus != null), type: { value: mech.attack.type, classification: mech.attack.classification ?? (ctx.spell ? "spell" : "weapon") },
      };
      a.damage = { critical: { bonus: "" }, includeBase: false, parts };
      if (mech.save) a._followSave = mech.save; // a rider save (e.g. "and must succeed on a DC 13 Con save") becomes a second activity
      break;
    case "save":
      a.save = { ability: [mech.save.ability], dc: mech.save.dc ? { calculation: "", formula: String(mech.save.dc) } : mech.save.dcFormula ? { calculation: "", formula: mech.save.dcFormula } : { calculation: ctx.spell || mech.save.spellDC ? "spellcasting" : "", formula: "" } };
      a.damage = { onSave: mech.save.onSave, parts };
      break;
    case "damage":
      a.damage = { critical: { allow: false, bonus: "" }, parts };
      break;
    case "heal":
      a.healing = { ...part({ number: mech.heal.number, denomination: mech.heal.denomination, bonus: mech.heal.bonus, types: [mech.heal.temp ? "temphp" : "healing"] }, ctx.scaling) };
      break;
  }
  return a;
}

/** All activities for a block: the main one, plus a rider save after an attack. */
function activities(mech, ctx) {
  if (!mech) return {};
  const list = [];
  const main = activityFrom(mech, ctx);
  list.push(main);
  const riderSave = main._followSave ?? mech.riderSave;
  if (riderSave) {
    const rider = activityFrom({ ...mech, type: "save", save: riderSave, damage: [], attack: null, riderSave: null }, ctx);
    rider.name = "Saving throw";
    list.push(rider);
  }
  delete main._followSave;
  if (mech.extraHeal) {
    const self = /\byou regain\b/i.test(mech._text ?? "") || ctx.affects === "self";
    const heal = activityFrom({ type: "heal", heal: mech.extraHeal, damage: [], area: self ? null : mech.area }, { ...ctx, affects: self ? "self" : "ally" });
    heal.name = "Healing";
    list.push(heal);
  }
  return Object.fromEntries(list.map((x) => [x._id, x]));
}

const source = (opts) => ({ book: opts.book ?? "", page: "", custom: "", license: "" });

/* ------------------------------- documents ------------------------------- */

export function buildSpell(e, opts = {}) {
  const d = e.data;
  const self = d.range.units === "self" && !d.mech.area && !["attack", "save"].includes(d.mech.type);
  const ctx = { spell: true, scaling: d.scaling, affects: self ? "self" : undefined, activation: d.activation, range: d.range, duration: d.duration };
  return {
    name: e.name, type: "spell", ...(opts.img ? { img: opts.img } : {}),
    system: {
      description: { value: toHTML(d.description), chat: "" },
      source: source(opts),
      level: d.level, school: d.school,
      activation: { type: d.activation.type, value: d.activation.value, condition: d.activation.condition ?? "" },
      range: { units: d.range.units, value: d.range.value != null ? String(d.range.value) : "", special: d.range.special ?? "" },
      duration: { units: d.duration.units, value: d.duration.value ?? "", special: d.duration.special ?? "" },
      target: { template: template(d.mech.area), affects: { type: self ? "self" : "creature", count: d.mech.area ? "" : "1", choice: false, special: "" } },
      materials: { value: d.materials, consumed: false, cost: 0, supply: 0 },
      properties: d.properties,
      preparation: { mode: "prepared", prepared: false }, method: "spell", prepared: 0,
      activities: activities(d.mech, ctx),
    },
    flags: { "azeroth-importer": { classes: d.classes } },
  };
}

export function buildItem(e, opts = {}) {
  const d = e.data;
  const sys = {
    description: { value: toHTML(d.description), chat: "" },
    source: source(opts),
    rarity: d.rarity, attunement: d.attunement ? "required" : "",
    properties: ["mgc"],
    uses: d.charges ? { max: String(d.charges), spent: 0, recovery: d.regain ? [{ period: "dawn", type: /all/i.test(d.regain) ? "recoverAll" : "formula", formula: /all/i.test(d.regain) ? "" : d.regain }] : [] } : { max: "", spent: 0, recovery: [] },
  };
  if (d.type === "weapon") {
    Object.assign(sys, { type: { value: /bow|crossbow|musket|pistol|sling|dart|net|blowgun/.test(d.base) ? "martialR" : "martialM", baseItem: d.base }, magicalBonus: d.magicalBonus ?? null, equipped: false, proficient: null });
  } else if (d.type === "equipment") {
    const armor = ["light", "medium", "heavy", "shield"].includes(d.sub);
    Object.assign(sys, { type: { value: armor ? d.sub : d.sub || "wondrous", baseItem: d.base }, ...(armor ? { armor: { value: null, magicalBonus: d.armorBonus ?? d.magicalBonus ?? null, dex: null } } : {}), equipped: false });
  } else if (d.type === "consumable") {
    Object.assign(sys, { type: { value: d.sub || "potion", subtype: "" } });
    if (!d.charges) sys.uses = { max: "1", spent: 0, recovery: [], autoDestroy: true };
  }
  if (d.type === "weapon") {
    // a weapon always attacks with its base damage; "extra 2d6 Fire damage" on a hit rides along
    const ranged = sys.type.value === "martialR";
    const extra = d.mech.type === "damage" || d.mech.type === "attack" ? d.mech.damage : [];
    const atk = activityFrom({ type: "attack", attack: { type: ranged ? "ranged" : "melee", classification: "weapon", flat: false, bonus: null }, damage: extra, area: null }, { own: true, activation: { type: "action", value: 1 }, range: { units: "ft", value: ranged ? 80 : 5 } });
    atk.damage.includeBase = true;
    const list = [atk];
    if (["save", "heal"].includes(d.mech.type)) list.push(...Object.values(activities(d.mech, { own: true, activation: { type: "action", value: 1 }, range: { units: d.mech.area ? "self" : "ft", value: d.mech.area ? null : 60 } })));
    sys.activities = Object.fromEntries(list.map((x) => [x._id, x]));
    return { name: e.name, type: d.type, ...(opts.img ? { img: opts.img } : {}), system: sys };
  }
  const hasPower = ["attack", "save", "damage", "heal"].includes(d.mech.type);
  sys.activities = hasPower ? activities(d.mech, { own: true, activation: { type: /bonus action/i.test(d.description) ? "bonus" : /reaction/i.test(d.description) ? "reaction" : "action", value: 1, condition: d.mech.trigger ?? "" }, range: d.mech.reach?.range ? { units: "ft", value: d.mech.reach.range } : { units: d.mech.area ? "self" : "ft", value: d.mech.area ? null : 60 } }) : {};
  return { name: e.name, type: d.type, ...(opts.img ? { img: opts.img } : {}), system: sys };
}

const FEAT_TYPE = { class: "class", subclass: "class", species: "race", feat: "feat", monster: "monster", other: "" };

export function buildFeature(e, opts = {}) {
  const d = e.data;
  const isFeat = e.kind === "feat";
  const typeValue = isFeat ? "feat" : FEAT_TYPE[d.featureKind] ?? "";
  const m = d.mech;
  const hasPower = m && ["attack", "save", "damage", "heal"].includes(m.type);
  const actType = m?.trigger ? "reaction" : /as a bonus action/i.test(d.description) ? "bonus" : /\btake a reaction\b/i.test(d.description) ? "reaction" : /bonus action/i.test(d.description) ? "bonus" : "action";
  const acts = hasPower || m?.uses || m?.trigger ? activities({ ...m, type: hasPower ? m.type : "utility" }, { own: true, activation: { type: actType, value: 1, condition: m?.trigger ?? "" }, range: m?.reach?.reach ? { units: "ft", value: m.reach.reach } : m?.area ? { units: "self" } : { units: "ft", value: 5 } }) : {};
  return {
    name: e.name, type: "feat", ...(opts.img ? { img: opts.img } : {}),
    flags: d.owner ? { "azeroth-importer": { owner: d.owner } } : {},
    system: {
      description: { value: toHTML(d.description), chat: "" },
      source: source(opts),
      type: { value: d.owner ? "class" : typeValue, subtype: isFeat ? d.subtype : "" },
      requirements: isFeat ? d.prereq : d.requirement ?? "",
      uses: usesData(m?.uses),
      activities: acts,
    },
  };
}

/* -------------------------------- creatures ------------------------------- */

const SECTION_ACT = { traits: null, actions: "action", "bonus actions": "bonus", reactions: "reaction", "legendary actions": "legendary", "mythic actions": "mythic", "lair actions": "lair", "villain actions": "special" };

function creatureItem(entry, section, abilities) {
  const m = entry.mech;
  const actType = SECTION_ACT[section];
  const name = entry.name.replace(/\s*\((?:recharge|\d+\/day|costs)[^)]*\)\s*/gi, " ").trim();
  const cost = /costs (\d+) actions/i.exec(entry.name)?.[1];
  const text = `${entry.text}`;
  const desc = toHTML(text);
  const activation = actType ? { type: actType, value: actType === "legendary" ? +(cost ?? 1) : 1, condition: actType === "reaction" ? m.trigger ?? "" : "" } : null;
  const uses = usesData(m.uses);
  // weapon attacks become weapons (so Azeroth FX picks the right swing, arrow or gun)
  if (m.type === "attack" && m.attack.classification !== "spell") {
    const ranged = m.attack.type === "ranged";
    const acts = activities(m, { own: true, activation: activation ?? { type: "action", value: 1 }, range: ranged ? { units: "ft", value: m.reach.range ?? 30 } : { units: "ft", value: m.reach.reach ?? 5 } });
    return {
      name, type: "weapon",
      system: {
        description: { value: desc, chat: "" }, type: { value: ranged ? "simpleR" : "natural", baseItem: "" }, equipped: true, proficient: 1,
        range: { value: ranged ? m.reach.range ?? 30 : null, long: ranged ? m.reach.long : null, reach: ranged ? null : m.reach.reach ?? 5, units: "ft" },
        uses, activities: acts,
      },
    };
  }
  const hasPower = ["attack", "save", "damage", "heal"].includes(m.type);
  const acts = activation || hasPower ? activities({ ...m, type: hasPower ? m.type : "utility" }, { own: true, activation: activation ?? { type: "action", value: 1 }, range: m.area ? { units: "self" } : { units: "ft", value: m.reach.range ?? m.reach.reach ?? 60 } }) : {};
  return { name, type: "feat", system: { description: { value: desc, chat: "" }, type: { value: "monster", subtype: "" }, uses, activities: acts } };
}

export function buildCreature(e, opts = {}) {
  const d = e.data;
  const mod = (k) => Math.floor(((d.abilities[k] ?? 10) - 10) / 2);
  const abilities = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((k) => [k, { value: d.abilities[k] ?? 10, proficient: d.saves.includes(k) ? 1 : 0 }]));
  const ABIL_OF = { acr: "dex", ani: "wis", arc: "int", ath: "str", dec: "cha", his: "int", ins: "wis", itm: "cha", inv: "int", med: "wis", nat: "int", prc: "wis", prf: "cha", per: "cha", rel: "int", slt: "dex", ste: "dex", sur: "wis" };
  const skills = Object.fromEntries(Object.entries(d.skills).map(([k, bonus]) => {
    const extra = bonus - mod(ABIL_OF[k]);
    return [k, { value: extra >= d.pb * 2 ? 2 : extra >= d.pb ? 1 : extra > 0 ? 0.5 : 0, ability: ABIL_OF[k] }];
  }));
  const items = d.sections.flatMap((s) => s.entries.map((en) => creatureItem(en, s.name, d.abilities)));
  const intro = d.sections.find((s) => s.name === "legendary actions")?.intro;
  return {
    name: e.name, type: "npc", ...(opts.img ? { img: opts.img } : {}),
    system: {
      abilities,
      attributes: {
        ac: d.ac != null ? { calc: "flat", flat: d.ac } : { calc: "natural" },
        hp: { value: d.hp ?? 10, max: d.hp ?? 10, formula: d.hpFormula ?? "" },
        movement: { ...d.movement, units: "ft" },
        senses: { ...d.senses, units: "ft", special: "" },
        init: { bonus: d.init != null ? String(d.init - mod("dex")) : "" },
      },
      details: { cr: d.cr ?? 0, type: { value: d.type, subtype: d.subtype, swarm: "", custom: "" }, alignment: d.alignment, biography: { value: intro ? toHTML(intro) : "" }, source: source(opts) },
      traits: {
        size: d.size,
        languages: { value: [], custom: d.languages },
        dr: { value: d.traits.dr }, dv: { value: d.traits.dv }, di: { value: d.traits.di }, ci: { value: d.traits.ci },
      },
      skills,
      resources: { legact: { max: d.legendaryActions ?? 0, spent: 0 }, legres: { max: d.legendaryResistances ?? 0, spent: 0 } },
    },
    prototypeToken: { name: e.name, displayName: 20, actorLink: false, disposition: -1, width: { tiny: 0.5, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 }[d.size] ?? 1, height: { tiny: 0.5, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 }[d.size] ?? 1 },
    items,
  };
}

/* -------------------------------- subclasses ------------------------------- */

const SPELL_GRANT = { ability: [], preparation: "always", method: "spell", prepared: 2, uses: { max: "", per: "", requireSlot: false } };
export const spellKey = (n) => String(n ?? "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();

/**
 * A dnd5e subclass whose advancement grants each imported feature at its level, and the
 * subclass spell table (always prepared; columns other than "All" are optional choices).
 * opts.features: Map feature name → uuid; opts.spells: (name) → uuid | null
 */
export function buildSubclass(e, opts = {}) {
  const d = e.data;
  const advancement = [];
  const missing = [];
  const levels = [...new Set(d.features.map((f) => f.level).filter((l) => l != null))].sort((a, b) => a - b);
  for (const level of levels) {
    const items = d.features.filter((f) => f.level === level).map((f) => opts.features?.get(f.name)).filter(Boolean).map((uuid) => ({ uuid, optional: false }));
    if (items.length) advancement.push({ _id: id(), type: "ItemGrant", level, title: "Features", configuration: { items, optional: false, spell: null }, value: {} });
  }
  for (const table of d.spellTables ?? []) {
    for (const row of table.rows) {
      row.cells.forEach((names, c) => {
        const col = table.columns[c] ?? "All";
        const uuids = [];
        for (const n of names) { const u = opts.spells?.(n); if (u) uuids.push(u); else missing.push(n); }
        if (!uuids.length) return;
        const optional = !/^all$/i.test(col);
        advancement.push({
          _id: id(), type: "ItemGrant", level: row.level,
          title: `${e.name} Spells${optional ? ` (${col})` : ""}`,
          configuration: { items: uuids.map((uuid) => ({ uuid, optional })), optional, spell: { ...SPELL_GRANT } },
          value: {},
        });
      });
    }
  }
  return {
    data: {
      name: e.name, type: "subclass", ...(opts.img ? { img: opts.img } : {}),
      system: { description: { value: toHTML(d.description), chat: "" }, source: source(opts), identifier: d.identifier, classIdentifier: d.classIdentifier, advancement },
      flags: { "azeroth-importer": { subclass: { parent: d.parent } } },
    },
    missing,
  };
}

export function buildJournal(e) {
  const html = e.data.parts.map((p) => (p.h ? `<h2>${esc(p.h)}</h2>` : `<p>${esc(p.p)}</p>`)).join("");
  return { name: e.name, pages: [{ name: e.name, type: "text", text: { content: html, format: 1 } }] };
}

/** The document data and its Foundry document type for any parsed entry. */
export function build(e, opts = {}) {
  const fx = (doc) => (opts.effects === false ? doc : attachEffect(doc, e.data?.description ?? "", { spellDuration: e.kind === "spell" ? e.data?.duration : null }));
  switch (e.kind) {
    case "spell": return { documentName: "Item", data: fx(buildSpell(e, opts)) };
    case "item": return { documentName: "Item", data: fx(buildItem(e, opts)) };
    case "feat":
    case "feature": return { documentName: "Item", data: fx(buildFeature(e, opts)) };
    case "creature": return { documentName: "Actor", data: buildCreature(e, opts) };
    case "journal": return { documentName: "JournalEntry", data: buildJournal(e) };
    case "subclass": return { documentName: "Item", data: buildSubclass(e, opts).data };
    case "guide": return null;
    default: return null;
  }
}
