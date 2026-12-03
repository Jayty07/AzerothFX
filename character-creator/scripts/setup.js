/**
 * Azeroth Character Creator — builds the sheet from the "Build" steps.
 * Uses dnd5e's own AdvancementManager, so every choice (hit points, skills, feats, ability
 * score improvements, subclass features) goes through the system's level-up windows.
 */
import { CLASSES, SPECIES } from "./data.js";
import { loadRules, classOptions, subclassOptions, guideFor, spellOptions, maxSpellLevel, spellCounts, finalScores, ABILITY_KEYS, slug } from "./rules.js";
import { selectedOrigin } from "./render.js";

const key = (s) => String(s ?? "").toLowerCase().replace(/[’']/g, "'").trim();
const dedupe = (list) => list.filter((o, i, arr) => arr.findIndex((x) => key(x.name) === key(o.name)) === i);

/** The builder's view model: options and resolved defaults for the current draft. */
export async function prepareBuild(d) {
  const c = CLASSES[d.classKey];
  if (!c) return {};
  let rules;
  try { rules = await loadRules(); } catch { return {}; }
  const b = d.build ?? {};
  const level = Number(b.level) || (c.hero ? 3 : 1);
  const classOpts = classOptions(rules, c.base);
  const classUuid = classOpts.find((o) => o.uuid === b.classUuid)?.uuid ?? classOpts[0]?.uuid ?? "";
  const guide = guideFor(d.classKey, d.spec);
  const subOpts = dedupe(subclassOptions(rules, c.base));
  let subUuid = b.subclassUuid;
  if (!subUuid || (subUuid !== "none" && !subOpts.some((o) => o.uuid === subUuid))) {
    subUuid = (guide?.subclass && subOpts.find((o) => key(o.name) === key(guide.subclass))?.uuid)
      || subOpts.find((o) => key(o.name) === key(c.label))?.uuid || "none";
  }
  const bgOpts = dedupe(rules.byType("background"));
  const featOpts = dedupe(rules.byType("feat"));
  const bgSuggested = selectedOrigin(d)?.background ?? "";
  const bgUuid = b.backgroundUuid || bgOpts.find((o) => key(o.name) === key(bgSuggested))?.uuid || "";
  const speciesOpts = dedupe(rules.byType("race"));
  const sp = SPECIES[d.species];
  const speciesUuid = b.speciesUuid || speciesOpts.find((o) => key(o.name) === key(d.speciesOption))?.uuid || speciesOpts.find((o) => key(o.name) === key(sp?.label))?.uuid || "none";
  const maxLevel = maxSpellLevel(c.base, level);
  const recNames = new Set([...(guide?.cantrips ?? []), ...(guide?.spells ?? [])].map(key));
  const spellOpts = maxLevel >= 0 ? spellOptions(rules, c.base, c.label, level).map((s) => ({ ...s, recommended: recNames.has(key(s.name)) })) : [];
  const recommended = spellOpts.filter((s) => s.recommended).map((s) => s.uuid);
  const counts = maxLevel >= 0 ? await spellCounts(classUuid, level) : {};
  // book features from the Book Importer for this subclass / WoW class
  const subName = subOpts.find((o) => o.uuid === subUuid)?.name ?? "";
  const wow = c.label.toLowerCase().replace(/[^a-z]/g, "");
  const coming = [];
  for (const it of game.items ?? []) {
    const o = it.getFlag?.("azeroth-importer", "owner");
    if (!o || o.level == null) continue;
    if ((o.kind === "subclass" && subName && key(o.name) === key(subName)) || (o.kind === "class" && o.wowClass === wow)) coming.push({ name: it.name, level: o.level, from: o.name });
  }
  coming.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  return { level, classOpts, classUuid, subOpts, subUuid, guide, bgOpts, bgSuggested, bgUuid, featOpts, speciesOpts, speciesUuid, spellOpts, recommended, counts, maxLevel, coming };
}

/* ------------------------------ building ------------------------------- */

const AM = () => globalThis.dnd5e?.applications?.advancement?.AdvancementManager ?? null;

/** Wait until an AdvancementManager window has been completed or closed. */
export function finished(manager) {
  return new Promise((resolve) => {
    let seen = false;
    let cap = null;
    const done = () => { clearInterval(t); clearTimeout(cap); Hooks.off("dnd5e.advancementManagerComplete", h); resolve(); };
    const h = Hooks.on("dnd5e.advancementManagerComplete", (m) => { if (m === manager) setTimeout(done, 200); });
    const t = setInterval(() => {
      if (manager.rendered) seen = true;
      else if (seen) done();
    }, 300);
    cap = setTimeout(done, 30 * 60 * 1000);
  });
}

export async function sourceData(uuid) {
  if (!uuid || uuid === "none") return null;
  let src = null;
  try { src = await fromUuid(uuid); } catch { /* missing */ }
  if (!src) return null;
  const data = src.toObject();
  delete data._id;
  foundry.utils.setProperty(data, "_stats.compendiumSource", uuid);
  foundry.utils.setProperty(data, "flags.core.sourceId", uuid);
  return { src, data };
}

/** Add an item through dnd5e's advancement flow (or directly when it has nothing to choose). */
export async function addItem(actor, uuid) {
  const got = await sourceData(uuid);
  if (!got) return null;
  const { data } = got;
  const Manager = AM();
  if (Manager) {
    try {
      const m = Manager.forNewItem(actor, data);
      if (m?.steps?.length) {
        m.render(true);
        await finished(m);
        return actor.items.find((i) => i.type === data.type && i.name === data.name) ?? null;
      }
    } catch (e) { console.warn("azeroth-character-creator | advancement failed, adding directly", e); }
  }
  const [made] = await actor.createEmbeddedDocuments("Item", [data]);
  return made;
}

export async function levelUp(actor, cls, delta) {
  if (!cls || delta <= 0) return;
  const Manager = AM();
  if (Manager) {
    try {
      const m = Manager.forLevelChange(actor, cls.id, delta);
      if (m?.steps?.length) { m.render(true); await finished(m); return; }
    } catch (e) { console.warn("azeroth-character-creator | level-up flow failed, setting the level directly", e); }
  }
  await cls.update({ "system.levels": (cls.system?.levels ?? 1) + delta });
}

/** Starting equipment from a class or background (dnd5e 4+ startingEquipment entries). */
export async function startingGear(doc) {
  const entries = Array.from(doc?.system?.startingEquipment ?? []).map((e) => e.toObject?.() ?? e);
  if (!entries.length) return { items: [], currency: {} };
  const kids = (id) => entries.filter((e) => (e.group ?? null) === id).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const items = [];
  const currency = {};
  const walk = async (e) => {
    if (e.type === "AND") { for (const k of kids(e._id)) await walk(k); return; }
    if (e.type === "OR") { const first = kids(e._id)[0]; if (first) await walk(first); return; }
    if (e.type === "currency") { currency[e.key] = (currency[e.key] ?? 0) + (Number(e.count) || 0); return; }
    if (e.type === "linked" && e.key) {
      const got = await sourceData(e.key);
      if (!got) return;
      if (e.count && Number(e.count) > 1) got.data.system.quantity = Number(e.count);
      items.push(got.data);
    }
  };
  for (const root of kids(null)) await walk(root);
  return { items, currency };
}

const escH = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ABBR = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

/** The increases a custom background gives: { str: 2, dex: 1 } or { str: 1, con: 1, wis: 1 }. */
export function customIncreases(bg = {}) {
  const picks = (bg.abilities ?? []).filter((k, i, a) => k && ABBR[k] && a.indexOf(k) === i);
  const out = {};
  if (bg.mode === "1-1-1") picks.slice(0, 3).forEach((k) => { out[k] = 1; });
  else { if (picks[0]) out[picks[0]] = 2; if (picks[1]) out[picks[1]] = 1; }
  return out;
}

/** A custom background: a background item on the sheet, plus its increases, skills, tool, Origin feat and gold. */
export async function addCustomBackground(actor, bg, equipment, vm) {
  const inc = customIncreases(bg);
  const skills = (bg.skills ?? []).filter((k, i, a) => k && a.indexOf(k) === i);
  const skillName = (k) => { try { return game.i18n.localize(CONFIG.DND5E.skills[k].label); } catch { return k; } };
  const feat = (vm.featOpts ?? []).find((f) => f.uuid === bg.featUuid);
  const featName = feat?.name || String(bg.featName ?? "").trim();
  const lines = [
    Object.keys(inc).length ? `<b>Ability scores:</b> ${Object.entries(inc).map(([k, n]) => `+${n} ${ABBR[k]}`).join(", ")}` : "",
    skills.length ? `<b>Skill proficiencies:</b> ${skills.map(skillName).join(", ")}` : "",
    bg.tool ? `<b>Tool proficiency:</b> ${escH(bg.tool)}` : "",
    featName ? `<b>Origin feat:</b> ${escH(featName)}` : "",
    bg.gear || bg.gold ? `<b>Equipment:</b> ${[escH(bg.gear), bg.gold ? `${Number(bg.gold) || 0} GP` : ""].filter(Boolean).join("; ")}` : "",
  ].filter(Boolean).map((l) => `<p>${l}</p>`).join("");
  const story = String(bg.description ?? "").trim().split(/\n{2,}/).map((p) => `<p>${escH(p).replace(/\n/g, "<br>")}</p>`).join("");
  await actor.createEmbeddedDocuments("Item", [{
    name: String(bg.name ?? "").trim() || "Custom Background", type: "background", img: "icons/svg/book.svg",
    system: { description: { value: `${story}${lines}` } },
    flags: { "azeroth-character-creator": { customBackground: true } },
  }]);
  const upd = {};
  for (const [k, n] of Object.entries(inc)) upd[`system.abilities.${k}.value`] = Math.min(20, Number(actor.system?.abilities?.[k]?.value ?? 10) + n);
  for (const k of skills) if (Number(actor.system?.skills?.[k]?.value ?? 0) < 1) upd[`system.skills.${k}.value`] = 1;
  // a tool the system knows ("Thieves' Tools" → thief) becomes a proficiency; any other stays in the description
  const toolKey = (() => {
    const want = key(bg.tool).replace(/[^a-z]/g, "");
    if (!want) return null;
    const ids = Object.keys(CONFIG.DND5E?.toolIds ?? {});
    const ALIAS = { navg: "navigator", thief: "thiev" };
    return ids.find((id) => want.includes(id) || want.startsWith(ALIAS[id] ?? id.slice(0, 4))) ?? null;
  })();
  if (toolKey) upd[`system.tools.${toolKey}.value`] = 1;
  if (equipment !== "gold" && Number(bg.gold)) upd["system.currency.gp"] = Number(actor.system?.currency?.gp ?? 0) + Number(bg.gold);
  if (Object.keys(upd).length) { try { await actor.update(upd); } catch (e) { console.warn("azeroth-character-creator | custom background", e); } }
  if (feat?.uuid && !actor.items.some((i) => key(i.name) === key(feat.name))) await addItem(actor, feat.uuid);
}

/**
 * Build the character: scores, species, background, class (and its level-ups), subclass, spells, gear.
 * Each item goes through dnd5e's advancement windows for the player's choices.
 */
export async function buildCharacter(actor, draft) {
  const c = CLASSES[draft.classKey];
  if (!c || !actor) return;
  const vm = await prepareBuild(draft);
  const b = draft.build ?? {};
  const level = vm.level;
  ui.notifications.info(`Building ${actor.name}: follow the level-up windows to make your choices.`);

  const editing = !!draft.editing;
  const scores = finalScores(b.abilities);
  const upd = {};
  // on an existing character, ability scores change only if the player edited them in the creator
  if (!editing || b.abilitiesEdited) for (const k of ABILITY_KEYS) if (scores[k]) upd[`system.abilities.${k}.value`] = scores[k];
  if (b.equipment === "gold" && !editing) upd["system.currency.gp"] = Number(b.gold) || 100;
  if (Object.keys(upd).length) await actor.update(upd);

  try {
    if (vm.speciesUuid && vm.speciesUuid !== "none" && !actor.items.some((i) => i.type === "race")) await addItem(actor, vm.speciesUuid);
    if (vm.bgUuid === "custom") { if (!actor.items.some((i) => i.type === "background")) await addCustomBackground(actor, b.customBg ?? {}, b.equipment, vm); }
    else if (vm.bgUuid && !actor.items.some((i) => i.type === "background")) await addItem(actor, vm.bgUuid);
    let cls = actor.items.find((i) => i.type === "class" && slug(i.name) === slug(c.base));
    // an existing character with another class isn't given a second one (that would be multiclassing)
    const otherClass = !cls && actor.items.some((i) => i.type === "class");
    if (otherClass) ui.notifications.warn(`${actor.name} already has a different class. Change classes on the character sheet; the creator won't add a second one.`);
    if (!cls && vm.classUuid && !otherClass) cls = await addItem(actor, vm.classUuid);
    cls = actor.items.find((i) => i.type === "class" && slug(i.name) === slug(c.base)) ?? cls;
    // hero-class subclasses that start at level 1 come before the level-ups
    const addSub = async () => {
      if (vm.subUuid && vm.subUuid !== "none" && !actor.items.some((i) => i.type === "subclass")) await addItem(actor, vm.subUuid);
    };
    if (otherClass) { await game.modules.get("azeroth-importer")?.api?.grantDue?.(actor); return; }
    if (c.subLevel <= 1) await addSub();
    // never levels a character down
    if (cls && level > (cls.system?.levels ?? 1)) await levelUp(actor, cls, level - (cls.system?.levels ?? 1));
    if (level >= c.subLevel) await addSub();

    // spells chosen in the builder
    const have = new Set(actor.items.filter((i) => i.type === "spell").map((i) => key(i.name)));
    const spells = [];
    for (const uuid of b.spells ?? []) {
      const got = await sourceData(uuid);
      if (!got || have.has(key(got.data.name))) continue;
      const sys = got.data.system;
      sys.preparation = { mode: "prepared", prepared: true };
      sys.method = "spell";
      sys.prepared = 1;
      sys.sourceClass = slug(c.base);
      spells.push(got.data);
    }
    if (spells.length) await actor.createEmbeddedDocuments("Item", spells);

    // starting equipment (skipped if the system already handed out gear)
    if (b.equipment !== "gold" && !actor.items.some((i) => ["weapon", "equipment", "consumable", "tool", "loot", "container"].includes(i.type))) {
      const gear = { items: [], currency: {} };
      for (const uuid of [vm.classUuid, vm.bgUuid === "custom" ? null : vm.bgUuid].filter(Boolean)) {
        const got = await sourceData(uuid);
        const g = await startingGear(got?.src);
        gear.items.push(...g.items);
        for (const [k, v] of Object.entries(g.currency)) gear.currency[k] = (gear.currency[k] ?? 0) + v;
      }
      if (gear.items.length) await actor.createEmbeddedDocuments("Item", gear.items);
      const cur = {};
      for (const [k, v] of Object.entries(gear.currency)) cur[`system.currency.${k}`] = (actor.system?.currency?.[k] ?? 0) + v;
      if (Object.keys(cur).length) await actor.update(cur);
    }

    await game.modules.get("azeroth-importer")?.api?.grantDue?.(actor);
    ui.notifications.info(`${actor.name} is ready: level ${level} ${c.label}.`);
  } catch (err) {
    console.error("azeroth-character-creator | build failed", err);
    ui.notifications.error(`Building the sheet stopped: ${err.message}. You can finish on the sheet.`);
  }
}
