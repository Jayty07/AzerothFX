/**
 * Azeroth Character Creator — putting an edited character's changes on its sheet, and leveling up.
 * Saving an edit compares the creator's choices with the sheet and lists what would change (replace the
 * species or background, level up, add a subclass, spells, starting gear, ability scores). The player
 * unticks anything they don't want; the rest runs through dnd5e's own advancement windows.
 */
import { CLASSES } from "./data.js";
import { prepareBuild, addItem, levelUp, finished, sourceData, startingGear, addCustomBackground } from "./setup.js";
import { finalScores, ABILITY_KEYS, ABILITY_LABEL, CASTER } from "./rules.js";

const key = (s) => String(s ?? "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
const slug = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const AM = () => globalThis.dnd5e?.applications?.advancement?.AdvancementManager ?? null;
const srcOf = (i) => i?._stats?.compendiumSource ?? i?.flags?.core?.sourceId ?? null;
const GEAR = ["weapon", "equipment", "consumable", "tool", "loot", "container"];

/** Remove an item, undoing what its advancement granted (dnd5e asks the player), else just delete it. */
export async function removeItem(actor, item) {
  if (!item) return;
  const Manager = AM();
  if (Manager?.forDeletedItem) {
    try {
      const m = Manager.forDeletedItem(actor, item.id);
      if (m?.steps?.length) { m.render(true); await finished(m); if (!actor.items.has(item.id)) return; }
    } catch (e) { console.warn("azeroth-character-creator | couldn't undo advancement, deleting directly", e); }
  }
  if (actor.items.has(item.id)) await actor.deleteEmbeddedDocuments("Item", [item.id]);
}

/** Add spells (by uuid) the sheet doesn't have yet, prepared for the class. */
export async function addSpells(actor, uuids, classKey) {
  const c = CLASSES[classKey];
  const have = new Set(actor.items.filter((i) => i.type === "spell").map((i) => key(i.name)));
  const spells = [];
  for (const uuid of uuids) {
    const got = await sourceData(uuid);
    if (!got || have.has(key(got.data.name))) continue;
    const sys = got.data.system;
    sys.preparation = { mode: "prepared", prepared: true };
    sys.method = "spell";
    sys.prepared = 1;
    if (c) sys.sourceClass = slug(c.base);
    spells.push(got.data);
  }
  if (spells.length) await actor.createEmbeddedDocuments("Item", spells);
  return spells.length;
}

/**
 * What saving would change on the sheet: [{ id, label, detail?, run() }] in the order they should run.
 * Anything that already matches is left out.
 */
export async function planSheetChanges(actor, draft) {
  const vm = await prepareBuild(draft);
  const b = draft.build ?? {};
  const c = CLASSES[draft.classKey];
  const name = (opts, uuid) => opts?.find?.((o) => o.uuid === uuid)?.name ?? null;
  const out = [];

  // species
  const race = actor.items.find((i) => i.type === "race");
  if (vm.speciesUuid && vm.speciesUuid !== "none") {
    const want = name(vm.speciesOpts, vm.speciesUuid);
    if (!race) out.push({ id: "species", label: `Add species: ${want ?? "chosen species"}`, run: () => addItem(actor, vm.speciesUuid) });
    else if (srcOf(race) !== vm.speciesUuid && want && key(race.name) !== key(want)) {
      out.push({ id: "species", label: `Replace species: ${race.name} → ${want}`, detail: "dnd5e removes what the old species gave, then the new one's choices open.", run: async () => { await removeItem(actor, race); await addItem(actor, vm.speciesUuid); } });
    }
  }

  // background (the origin's, a custom one, or a rules background)
  const bg = actor.items.find((i) => i.type === "background");
  if (vm.bgUuid === "custom") {
    const want = String(b.customBg?.name ?? "").trim() || "Custom Background";
    if (!bg) out.push({ id: "background", label: `Add background: ${want}`, run: () => addCustomBackground(actor, b.customBg ?? {}, b.equipment, vm) });
    else if (key(bg.name) !== key(want)) out.push({ id: "background", label: `Replace background: ${bg.name} → ${want}`, detail: "Its ability increases, skills, tool, feat and gold are added; increases from the old background stay unless dnd5e removes them.", run: async () => { await removeItem(actor, bg); await addCustomBackground(actor, b.customBg ?? {}, "gold", vm); } });
  } else if (vm.bgUuid) {
    const want = name(vm.bgOpts, vm.bgUuid);
    if (!bg) out.push({ id: "background", label: `Add background: ${want ?? "chosen background"}`, run: () => addItem(actor, vm.bgUuid) });
    else if (srcOf(bg) !== vm.bgUuid && want && key(bg.name) !== key(want)) out.push({ id: "background", label: `Replace background: ${bg.name} → ${want}`, run: async () => { await removeItem(actor, bg); await addItem(actor, vm.bgUuid); } });
  }

  // ability scores (only when edited in the creator)
  if (b.abilitiesEdited) {
    const scores = finalScores(b.abilities);
    const changed = ABILITY_KEYS.filter((k) => scores[k] && Number(actor.system?.abilities?.[k]?.value) !== scores[k]);
    if (changed.length) {
      out.push({ id: "abilities", label: `Set ability scores: ${changed.map((k) => `${ABILITY_LABEL[k].slice(0, 3)} ${scores[k]}`).join(", ")}`,
        run: () => actor.update(Object.fromEntries(changed.map((k) => [`system.abilities.${k}.value`, scores[k]]))) });
    }
  }

  // class and level
  const classes = actor.items.filter((i) => i.type === "class");
  const cls = c ? classes.find((i) => slug(i.name) === slug(c.base)) : null;
  if (c && !cls && !classes.length && vm.classUuid) {
    out.push({ id: "class", label: `Add class: ${c.base} (level ${vm.level})`, run: async () => {
      const made = await addItem(actor, vm.classUuid);
      const now = actor.items.find((i) => i.type === "class" && slug(i.name) === slug(c.base)) ?? made;
      if (now && vm.level > (now.system?.levels ?? 1)) await levelUp(actor, now, vm.level - (now.system?.levels ?? 1));
    } });
  } else if (c && !cls && classes.length) {
    out.push({ id: "class-note", label: `Class: the sheet has ${classes.map((i) => i.name).join(" / ")}, not ${c.base}. Change classes on the sheet; the creator won't add a second class.`, disabled: true });
  } else if (cls && vm.level > (cls.system?.levels ?? 1)) {
    out.push({ id: "level", label: `Level up ${cls.name}: ${cls.system?.levels ?? 1} → ${vm.level}`, detail: "dnd5e's level-up window opens for hit points, features and choices.", run: () => levelUp(actor, actor.items.get(cls.id), vm.level - (actor.items.get(cls.id)?.system?.levels ?? 1)) });
  }

  // subclass, once the level allows it (the level-up may already have granted one)
  if (c && vm.subUuid && vm.subUuid !== "none" && vm.level >= c.subLevel && !actor.items.some((i) => i.type === "subclass")) {
    const want = name(vm.subOpts, vm.subUuid);
    out.push({ id: "subclass", label: `Add subclass: ${want ?? "chosen subclass"}`, run: async () => { if (!actor.items.some((i) => i.type === "subclass")) await addItem(actor, vm.subUuid); } });
  }

  // spells chosen in the creator that the sheet doesn't have
  const have = new Set(actor.items.filter((i) => i.type === "spell").map((i) => key(i.name)));
  const newSpells = [];
  for (const u of b.spells ?? []) {
    const n = name(vm.spellOpts, u) ?? (await sourceData(u))?.data?.name;
    if (n && !have.has(key(n))) newSpells.push({ u, n });
  }
  if (newSpells.length) out.push({ id: "spells", label: `Add ${newSpells.length} spell${newSpells.length === 1 ? "" : "s"}: ${newSpells.map((x) => x.n).join(", ")}`, run: () => addSpells(actor, newSpells.map((x) => x.u), draft.classKey) });

  // starting equipment, when the sheet has none
  if (b.equipment !== "gold" && !actor.items.some((i) => GEAR.includes(i.type)) && (vm.classUuid || (vm.bgUuid && vm.bgUuid !== "custom"))) {
    out.push({ id: "gear", label: "Add starting equipment from your class and background", run: async () => {
      const items = [], currency = {};
      for (const uuid of [vm.classUuid, vm.bgUuid === "custom" ? null : vm.bgUuid].filter(Boolean)) {
        const got = await sourceData(uuid);
        const g = await startingGear(got?.src);
        items.push(...g.items);
        for (const [k, v] of Object.entries(g.currency)) currency[k] = (currency[k] ?? 0) + v;
      }
      if (items.length) await actor.createEmbeddedDocuments("Item", items);
      const cur = Object.fromEntries(Object.entries(currency).map(([k, v]) => [`system.currency.${k}`, (actor.system?.currency?.[k] ?? 0) + v]));
      if (Object.keys(cur).length) await actor.update(cur);
    } });
  }
  return out;
}

/** Ask which changes to make. Resolves an array of change ids, [] for "details only", or null to cancel. */
export async function confirmChanges(actor, changes) {
  const live = changes.filter((ch) => !ch.disabled);
  if (!changes.length) return [];
  const rows = changes.map((ch) => ch.disabled
    ? `<li class="acc-sync-note"><i class="fa-solid fa-circle-info"></i> ${esc(ch.label)}</li>`
    : `<li><label><input type="checkbox" name="${esc(ch.id)}" checked> ${esc(ch.label)}</label>${ch.detail ? `<div class="acc-sync-detail">${esc(ch.detail)}</div>` : ""}</li>`).join("");
  const D = foundry.applications.api.DialogV2;
  const res = await D.wait({
    window: { title: `Update ${actor.name}'s sheet` },
    classes: ["azeroth-cc-sync"],
    content: `<p>Your changes are saved. These would also change on the sheet:</p><ul class="acc-sync-list">${rows}</ul>`,
    buttons: [
      ...(live.length ? [{ action: "apply", label: "Update the sheet", icon: "fa-solid fa-check", default: true, callback: (event, button) => live.filter((ch) => button.form?.elements?.[ch.id]?.checked).map((ch) => ch.id) }] : []),
      { action: "skip", label: live.length ? "Not now" : "OK", callback: () => [] },
    ],
    rejectClose: false,
  });
  return Array.isArray(res) ? res : [];
}

/** Run the chosen changes in order. */
export async function applyChanges(actor, changes, ids) {
  for (const ch of changes) {
    if (ch.disabled || !ids.includes(ch.id)) continue;
    try { await ch.run(); }
    catch (err) { console.error("azeroth-character-creator |", err); ui.notifications.warn(`Couldn't ${ch.label.charAt(0).toLowerCase()}${ch.label.slice(1)}: ${err.message}`); }
  }
  await game.modules.get("azeroth-importer")?.api?.grantDue?.(actor);
}

/**
 * The biography: the creator's part is updated in place, so anything the player wrote around it stays.
 * Returns the new HTML, or null when the creator's part was edited on the sheet (then it's left alone
 * unless replacing everything was asked for).
 */
export function mergeBiography(current, previousGenerated, next, replaceAll = false) {
  if (replaceAll || !String(current ?? "").trim()) return next;
  if (previousGenerated && current.includes(previousGenerated)) return current.replace(previousGenerated, next);
  return null;
}

/* ------------------------------ level up ------------------------------ */

/** Classes a character can level, and whether it's capped. */
export function levelInfo(actor) {
  const classes = actor.items.filter((i) => i.type === "class");
  const total = classes.reduce((n, c) => n + (Number(c.system?.levels) || 0), 0);
  return { classes, total, capped: total >= 20 };
}

/** Is this class a spellcaster (gets new spells when leveling)? */
export function castsSpells(cls) {
  const prog = cls?.system?.spellcasting?.progression;
  if (prog && prog !== "none") return true;
  return !!CASTER?.[slug(cls?.name)];
}

/** One level in a class through dnd5e's window. Resolves { from, to } or null if nothing changed. */
export async function levelUpOnce(actor, cls) {
  const from = Number(cls.system?.levels) || 0;
  await levelUp(actor, cls, 1);
  const to = Number(actor.items.get(cls.id)?.system?.levels) || from;
  await game.modules.get("azeroth-importer")?.api?.grantDue?.(actor);
  return to > from ? { from, to } : null;
}
