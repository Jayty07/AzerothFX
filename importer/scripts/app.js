/**
 * Azeroth Book Importer — the window: paste → preview → import into the world or a compendium.
 */
import { parseText, summarize } from "./parse.js";
import { build, buildSubclass, spellKey } from "./build.js";

export const MODULE_ID = "azeroth-importer";
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };

const KIND = {
  spell: { label: "Spell", icon: "fa-solid fa-wand-sparkles", folder: "Spells" },
  creature: { label: "Creature", icon: "fa-solid fa-dragon", folder: "Creatures" },
  item: { label: "Magic item", icon: "fa-solid fa-gem", folder: "Magic Items" },
  feat: { label: "Feat", icon: "fa-solid fa-award", folder: "Feats" },
  feature: { label: "Feature", icon: "fa-solid fa-star", folder: "Features" },
  journal: { label: "Lore", icon: "fa-solid fa-book", folder: "Lore" },
  subclass: { label: "Subclass", icon: "fa-solid fa-sitemap", folder: "Subclasses" },
  guide: { label: "Guide", icon: "fa-solid fa-signs-post", folder: "" },
};
const MODES = [
  ["auto", "Detect automatically"], ["spell", "Spells"], ["creature", "Creatures (stat blocks)"], ["item", "Magic items"],
  ["feat", "Feats"], ["feature", "Class features / species traits"], ["journal", "Lore (journal page)"],
];
const FEATURE_KINDS = [["class", "Class feature"], ["subclass", "Subclass feature"], ["species", "Species trait"], ["feat", "Feat"], ["monster", "Monster feature"], ["other", "Other"]];

/* Art from compendiums already installed (SRD and others), by exact name. */
let artIndex = null;
async function artFor(name, documentName) {
  if (!setting("matchArt")) return null;
  if (!artIndex) {
    artIndex = { Item: new Map(), Actor: new Map() };
    for (const pack of game.packs) {
      if (!["Item", "Actor"].includes(pack.documentName)) continue;
      try {
        const index = await pack.getIndex({ fields: ["img"] });
        for (const e of index) {
          if (!e.img || /icons\/svg\/|mystery-man/.test(e.img)) continue;
          const key = e.name.toLowerCase();
          if (!artIndex[pack.documentName].has(key)) artIndex[pack.documentName].set(key, e.img);
        }
      } catch { /* pack unavailable */ }
    }
  }
  return artIndex[documentName]?.get(name.toLowerCase()) ?? null;
}

/** Fill a magic weapon or armor from dnd5e's base item (damage dice, properties, range, armor value, art). */
async function withBaseItem(data) {
  const base = data.system.type.baseItem;
  const D = globalThis.CONFIG?.DND5E ?? {};
  const ids = { ...(D.weaponIds ?? {}), ...(D.armorIds ?? {}), ...(D.shieldIds ?? {}) };
  const ref = ids[base];
  if (!ref) return;
  let src = null;
  try { src = await globalThis.dnd5e?.documents?.Trait?.getBaseItem?.(ref, { fullItem: true }); } catch { /* older dnd5e */ }
  if (!src) {
    const pack = D.sourcePacks?.ITEMS ?? "dnd5e.items";
    const uuid = ref.startsWith("Compendium.") ? ref : ref.includes(".") ? `Compendium.${ref}` : `Compendium.${pack}.Item.${ref}`;
    try { src = await fromUuid(uuid); } catch { /* not found */ }
  }
  const obj = src?.toObject?.() ?? src;
  if (!obj?.system) return;
  const keep = foundry.utils.deepClone(obj.system);
  for (const k of ["activities", "description", "source", "identifier", "rarity", "attunement", "magicalBonus", "uses", "unidentified", "container", "quantity", "price"]) delete keep[k];
  const mine = data.system;
  data.system = foundry.utils.mergeObject(keep, mine, { inplace: false });
  data.system.properties = [...new Set([...(obj.system.properties ?? []), ...(mine.properties ?? [])])];
  if (mine.armor && keep.armor) data.system.armor = { ...keep.armor, magicalBonus: mine.armor.magicalBonus ?? keep.armor.magicalBonus ?? null };
  if (!data.img && obj.img) data.img = obj.img;
}

const COLLECTION = { Item: () => game.items, Actor: () => game.actors, JournalEntry: () => game.journal };

async function ensureFolder(type, name, parent = null) {
  const found = game.folders.find((f) => f.type === type && f.name === name && (f.folder?.id ?? null) === (parent?.id ?? null));
  return found ?? Folder.create({ name, type, folder: parent?.id ?? null, color: "#5a1a10" });
}

export class BookImporter extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "azeroth-importer",
    classes: ["azi-app"],
    tag: "div",
    window: { title: "Book Importer", icon: "fa-solid fa-book-open-reader", resizable: true },
    position: { width: 1080, height: 740 },
    actions: {
      read: BookImporter.#onRead,
      paste: BookImporter.#onPaste,
      clear: BookImporter.#onClear,
      all: BookImporter.#onAll,
      none: BookImporter.#onNone,
      import: BookImporter.#onImport,
      open: BookImporter.#onOpen,
    },
  };

  constructor(options = {}) {
    super(options);
    this.input = { text: "", mode: "auto", featureKind: "class", requirement: "", book: setting("book") ?? "D&D: World of Warcraft", dest: "world", dup: "update" };
    this.entries = [];
    this.results = null;
    this.busy = false;
  }

  /* ------------------------------- render ------------------------------- */
  async _renderHTML() {
    const f = this.input;
    const packs = game.packs.filter((p) => ["Item", "Actor", "JournalEntry"].includes(p.documentName) && !p.locked);
    const rows = this.entries.map((e, i) => `
      <li class="azi-entry ${e.warnings.length ? "warn" : ""}">
        <input type="checkbox" data-sel="${i}" ${e.selected ? "checked" : ""}>
        <span class="azi-kind" title="${KIND[e.kind].label}"><i class="${KIND[e.kind].icon}"></i></span>
        <div class="azi-entry-main">
          <input type="text" class="azi-name" data-name="${i}" value="${esc(e.name)}">
          <div class="azi-summary">${esc(KIND[e.kind].label)} · ${esc(summarize(e))}</div>
          ${e.warnings.length ? `<div class="azi-warn"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(e.warnings.join("; "))}</div>` : ""}
        </div>
      </li>`).join("");
    const plural = (w, n) => (n === 1 ? w : w.endsWith("s") ? `${w}es` : `${w}s`);
    const counts = Object.entries(this.entries.reduce((m, e) => ((m[e.kind] = (m[e.kind] ?? 0) + 1), m), {})).map(([k, n]) => `${n} ${plural(KIND[k].label.toLowerCase(), n)}`).join(", ");
    const results = this.results ? `<div class="azi-results"><h3>Imported</h3><ul>${this.results.map((r) => `<li class="${r.error ? "err" : ""}">${r.error ? `<i class="fa-solid fa-xmark"></i> ${esc(r.name)}: ${esc(r.error)}` : `<i class="fa-solid fa-check"></i> <a data-action="open" data-uuid="${esc(r.uuid)}">${esc(r.name)}</a> <span>${esc(r.how)}</span>`}</li>`).join("")}</ul></div>` : "";
    return `
    <div class="azi-shell">
      <section class="azi-left">
        <div class="azi-tip">
          <b>How to use:</b> open the book in your D&D Beyond reader (or your PDF), select from the first title to the end of what you want (one spell, a whole page of spells, a stat block, a class's features), copy it, and paste it below. You can paste many entries at once.
        </div>
        <div class="azi-row">
          <label>Read as <select data-field="mode">${MODES.map(([v, l]) => `<option value="${v}" ${f.mode === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <label>Source <input type="text" data-field="book" value="${esc(f.book)}" placeholder="Book name"></label>
        </div>
        ${f.mode === "feature" ? `<div class="azi-row">
          <label>Kind <select data-field="featureKind">${FEATURE_KINDS.map(([v, l]) => `<option value="${v}" ${f.featureKind === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <label>Class or species <input type="text" data-field="requirement" value="${esc(f.requirement)}" placeholder="e.g. Demon Hunter"></label>
        </div>` : ""}
        <textarea class="azi-text" data-field="text" placeholder="Paste the book text here…">${esc(f.text)}</textarea>
        <div class="azi-buttons">
          <button type="button" data-action="paste"><i class="fa-solid fa-paste"></i> Paste from clipboard</button>
          <button type="button" data-action="clear"><i class="fa-solid fa-eraser"></i> Clear</button>
          <button type="button" class="azi-primary" data-action="read"><i class="fa-solid fa-magnifying-glass"></i> Read text</button>
        </div>
      </section>
      <section class="azi-right">
        <div class="azi-list-head"><b>${this.entries.length ? `Found ${counts}` : "Nothing read yet"}</b>
          ${this.entries.length ? `<span><a data-action="all">All</a> · <a data-action="none">None</a></span>` : ""}</div>
        <ul class="azi-list">${rows || `<li class="azi-empty">Paste some text and press <b>Read text</b>. Each spell, creature, item, feat or feature appears here with what was understood: attacks, saves, damage, areas, uses.</li>`}</ul>
        ${results}
        <div class="azi-dest">
          <label>Save to <select data-field="dest">
            <option value="world" ${f.dest === "world" ? "selected" : ""}>This world (in a "${esc(f.book || "Imported")}" folder)</option>
            ${packs.map((p) => `<option value="${esc(p.collection)}" ${f.dest === p.collection ? "selected" : ""}>Compendium: ${esc(p.title)} (${esc(p.documentName)})</option>`).join("")}
          </select></label>
          <label>If it already exists <select data-field="dup">
            <option value="update" ${f.dup === "update" ? "selected" : ""}>Update it</option>
            <option value="copy" ${f.dup === "copy" ? "selected" : ""}>Make another copy</option>
            <option value="skip" ${f.dup === "skip" ? "selected" : ""}>Skip it</option>
          </select></label>
          <button type="button" class="azi-primary azi-import" data-action="import" ${this.busy || !this.entries.some((e) => e.selected) ? "disabled" : ""}><i class="fa-solid fa-file-import"></i> ${this.busy ? "Importing…" : `Import ${this.entries.filter((e) => e.selected).length || ""}`}</button>
        </div>
      </section>
    </div>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.querySelectorAll("[data-field]").forEach((el) => {
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
        this.input[el.dataset.field] = el.value;
        if (el.tagName === "SELECT" && el.dataset.field === "mode") this.render();
      });
    });
    content.querySelectorAll("[data-sel]").forEach((el) => el.addEventListener("change", () => {
      this.entries[+el.dataset.sel].selected = el.checked;
      this._refreshImport();
    }));
    content.querySelectorAll("[data-name]").forEach((el) => el.addEventListener("input", () => { this.entries[+el.dataset.name].name = el.value.trim() || this.entries[+el.dataset.name].name; }));
  }

  _refreshImport() {
    const btn = this.element.querySelector(".azi-import");
    const n = this.entries.filter((e) => e.selected).length;
    if (btn) { btn.disabled = !n || this.busy; btn.innerHTML = `<i class="fa-solid fa-file-import"></i> Import ${n || ""}`; }
  }

  /* ------------------------------- actions ------------------------------ */
  static #onRead() {
    const f = this.input;
    this.entries = parseText(f.text, { mode: f.mode, featureKind: f.featureKind, requirement: f.requirement }).map((e) => ({ ...e, selected: true }));
    this.results = null;
    if (!this.entries.length) ui.notifications.warn("Nothing recognizable was found. Try choosing what the text is in “Read as”.");
    this.render();
  }

  static async #onPaste() {
    try {
      const t = await navigator.clipboard.readText();
      if (t) { this.input.text = this.input.text ? `${this.input.text}\n\n${t}` : t; this.render(); }
    } catch {
      ui.notifications.info("Your browser blocked clipboard access. Click in the box and press Ctrl+V (Cmd+V on a Mac).");
    }
  }

  static #onClear() { this.input.text = ""; this.entries = []; this.results = null; this.render(); }
  static #onAll() { this.entries.forEach((e) => (e.selected = true)); this.render(); }
  static #onNone() { this.entries.forEach((e) => (e.selected = false)); this.render(); }

  static async #onOpen(event, target) {
    const doc = await fromUuid(target.dataset.uuid);
    doc?.sheet?.render(true);
  }

  static async #onImport() {
    if (this.busy) return;
    this.busy = true;
    this.render();
    const results = [];
    const f = this.input;
    const pack = f.dest === "world" ? null : game.packs.get(f.dest);
    const root = {};
    const order = { subclass: 1, guide: 2 };
    const chosen = this.entries.filter((x) => x.selected).sort((a, b) => (order[a.kind] ?? 0) - (order[b.kind] ?? 0));
    const made = new Map(); // "kind:name" → uuid, from this run
    for (const e of chosen) {
      try {
        if (e.kind === "guide") { results.push(await saveGuides(e.data.guides)); continue; }
        let built = build(e, { book: f.book });
        if (e.kind === "subclass") {
          const features = await featureUuids(e, made, pack);
          const res = buildSubclass(e, { book: f.book, features, spells: await spellResolver(made) });
          built = { documentName: "Item", data: res.data };
          if (res.missing.length) e.warnings.push(`Spells not found (import them first): ${res.missing.join(", ")}`);
        }
        if (!built) continue;
        const { documentName, data } = built;
        if (pack && pack.documentName !== documentName) { results.push({ name: e.name, error: `${pack.title} holds ${pack.documentName}s, not ${documentName}s` }); continue; }
        data.name = e.name;
        if (documentName === "Item" && ["weapon", "equipment"].includes(data.type) && data.system?.type?.baseItem) await withBaseItem(data);
        if (!data.img && documentName !== "JournalEntry") {
          const img = await artFor(e.name, documentName);
          if (img) data.img = img;
        }
        const res = pack ? await this._toPack(pack, documentName, data, f.dup) : await this._toWorld(documentName, data, e.kind, f, root);
        if (res) {
          made.set(`${e.kind}:${e.name}`, res.doc.uuid);
          if (e.kind === "spell") made.set(`spell:${spellKey(e.name)}`, res.doc.uuid);
          results.push({ name: e.name, uuid: res.doc.uuid, how: res.how + (e.kind === "subclass" && e.warnings.length ? ` (${e.warnings.at(-1)})` : "") });
        }
      } catch (err) {
        console.error(`${MODULE_ID} | ${e.name}`, err);
        results.push({ name: e.name, error: err.message ?? String(err) });
      }
    }
    this.busy = false;
    this.results = results;
    const ok = results.filter((r) => !r.error).length;
    ui.notifications.info(`Book Importer: ${ok} of ${results.length} imported.`);
    this.render();
  }

  async _toWorld(documentName, data, kind, f, root) {
    const rootName = f.book || "Imported";
    root[documentName] ??= await ensureFolder(documentName, rootName);
    const folder = await ensureFolder(documentName, KIND[kind].folder, root[documentName]);
    const existing = COLLECTION[documentName]().find((d) => d.name === data.name && d.folder?.id === folder.id && (!data.type || d.type === data.type));
    if (existing && f.dup === "skip") return { doc: existing, how: "skipped (already there)" };
    if (existing && f.dup === "update") return { doc: await replaceDoc(existing, data), how: "updated" };
    const doc = await getDocumentClass(documentName).create({ ...data, folder: folder.id });
    return { doc, how: "created" };
  }

  async _toPack(pack, documentName, data, dup) {
    const index = await pack.getIndex({ fields: ["type"] });
    const hit = index.find((x) => x.name === data.name && (!data.type || x.type === data.type));
    if (hit && dup === "skip") return { doc: await pack.getDocument(hit._id), how: "skipped (already there)" };
    if (hit && dup === "update") return { doc: await replaceDoc(await pack.getDocument(hit._id), data), how: "updated" };
    const doc = await getDocumentClass(documentName).create(data, { pack: pack.collection });
    return { doc, how: "created" };
  }
}

/** Feature UUIDs for a subclass: imported in this run, or already in the world/compendium with the same owner. */
async function featureUuids(e, made, pack) {
  const map = new Map();
  for (const f of e.data.features) {
    const here = made.get(`feature:${f.name}`);
    if (here) { map.set(f.name, here); continue; }
    if (pack) {
      const index = await pack.getIndex({ fields: ["type", "flags.azeroth-importer.owner"] });
      const hit = index.find((x) => x.name === f.name && x.flags?.["azeroth-importer"]?.owner?.name === e.name);
      if (hit) map.set(f.name, hit.uuid ?? `Compendium.${pack.collection}.Item.${hit._id}`);
    } else {
      const hit = game.items.find((x) => x.name === f.name && x.getFlag?.(MODULE_ID, "owner")?.name === e.name);
      if (hit) map.set(f.name, hit.uuid);
    }
  }
  return map;
}

/** Find a spell by name: this run's imports, then world items, then any compendium (SRD included). */
let spellIndex = null;
async function spellResolver(made) {
  if (!spellIndex) {
    spellIndex = new Map();
    for (const p of game.packs) {
      if (p.documentName !== "Item") continue;
      try {
        const idx = await p.getIndex({ fields: ["type"] });
        for (const x of idx) if (x.type === "spell" && !spellIndex.has(spellKey(x.name))) spellIndex.set(spellKey(x.name), x.uuid ?? `Compendium.${p.collection}.Item.${x._id}`);
      } catch { /* skip */ }
    }
  }
  return (name) => {
    const k = spellKey(name);
    return made.get(`spell:${k}`) ?? game.items.find((i) => i.type === "spell" && spellKey(i.name) === k)?.uuid ?? spellIndex.get(k) ?? null;
  };
}

/** Save the specialization guides for the character creator (world setting, merged by class and spec). */
async function saveGuides(guides) {
  if (!game.user.isGM) return { name: "Specialization guide", error: "Only a GM can save the guide" };
  const current = setting("guides") ?? {};
  for (const g of guides) current[`${g.wowClass}:${g.spec.toLowerCase()}`] = g;
  await game.settings.set(MODULE_ID, "guides", current);
  return { name: `Specialization guide (${guides.length} specializations)`, uuid: "", how: "saved for the character creator" };
}

/** Update a document in place (keeping its id and links), replacing its activities, items or pages. */
async function replaceDoc(doc, data) {
  const { items, pages, ...rest } = data;
  if (doc.documentName === "Item") {
    const old = Object.keys(doc.system?.activities?.toObject?.() ?? doc._source?.system?.activities ?? {});
    if (old.length) await doc.update(Object.fromEntries(old.map((k) => [`system.activities.-=${k}`, null])));
  }
  await doc.update(rest);
  if (doc.documentName === "Actor" && items) {
    const ids = doc.items.map((i) => i.id);
    if (ids.length) await doc.deleteEmbeddedDocuments("Item", ids);
    await doc.createEmbeddedDocuments("Item", items);
  }
  if (doc.documentName === "JournalEntry" && pages) {
    const ids = doc.pages.map((p) => p.id);
    if (ids.length) await doc.deleteEmbeddedDocuments("JournalEntryPage", ids);
    await doc.createEmbeddedDocuments("JournalEntryPage", pages);
  }
  return doc;
}
