/**
 * Azeroth Character Creator — your own faction, class and species art.
 *
 * The module ships with no artwork. Point it at images you have the right to use
 * (for example art from a book you own, uploaded to your own Foundry or Forge library):
 *   • an art folder, matched by file name ("horde.webp", "warrior.webp", "death-knight.png", "species/elf.jpg"), or
 *   • a picture chosen for each faction, class and species in "Faction, class & species art".
 */
import { CLASSES, SPECIES, FACTIONS } from "./data.js";

export const MODULE_ID = "azeroth-character-creator";
const IMG = /\.(webp|png|jpe?g|avif|gif|svg)$/i;
const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
export const norm = (s) => String(s ?? "").toLowerCase().split("/").pop().replace(IMG, "").replace(/^(class|classes|species|race|races|faction|factions|banner|banners|crest|portrait|art)[-_ ]+/, "").replace(/[^a-z0-9]/g, "");

let cache = null;
export function invalidateArt() { cache = null; }

const FP = () => foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;

async function browse(folder) {
  const sources = /^https?:/i.test(folder) ? ["forgevtt", "data"] : ["data", "forgevtt"];
  for (const source of sources) {
    try {
      const res = await FP().browse(source, folder);
      if (res) return { source, ...res };
    } catch { /* try the next source */ }
  }
  return null;
}

/** Match file names against factions, classes and species. Returns { faction: {key: path}, class: {...}, species: {...} }. */
export function matchFiles(files) {
  const out = { faction: {}, class: {}, species: {} };
  const byName = new Map();
  for (const f of files) if (IMG.test(f)) {
    const n = norm(f);
    const kind = /\/(classes?)\//i.test(f) ? "class" : /\/(species|races?)\//i.test(f) ? "species" : /\/(factions?|banners?|crests?)\//i.test(f) ? "faction" : null;
    byName.set(`${kind ?? "*"}:${n}`, f);
    if (!byName.has(`*:${n}`)) byName.set(`*:${n}`, f);
  }
  const find = (kind, key, label) => byName.get(`${kind}:${norm(label)}`) ?? byName.get(`${kind}:${norm(key)}`) ?? byName.get(`*:${norm(label)}`) ?? byName.get(`*:${norm(key)}`);
  // factions also match "horde-banner.png", "alliance crest.webp"...
  const startsWith = (key) => [...byName.entries()].find(([k]) => (k.startsWith("faction:") || k.startsWith("*:")) && k.split(":")[1].startsWith(key))?.[1];
  for (const [key, f] of Object.entries(FACTIONS)) { const file = find("faction", key, f.label) ?? startsWith(key); if (file) out.faction[key] = file; }
  for (const [key, c] of Object.entries(CLASSES)) { const f = find("class", key, c.label); if (f) out.class[key] = f; }
  // the book's Elf covers blood, night and high elves
  const ALIASES = { elf: ["bloodelf", "nightelf", "highelf", "sindorei", "kaldorei", "quelDorei".toLowerCase()] };
  for (const [key, s] of Object.entries(SPECIES)) {
    const f = find("species", key, s.label) ?? (ALIASES[key] ?? []).map((a) => byName.get(`species:${a}`) ?? byName.get(`*:${a}`)).find(Boolean);
    if (f) out.species[key] = f;
  }
  return out;
}

/** The art to show, from the per-entry choices and the art folder. */
export async function loadArt() {
  if (cache) return cache;
  const chosen = setting("artMap") ?? {};
  let found = { faction: {}, class: {}, species: {} };
  const folder = String(setting("artFolder") ?? "").trim();
  if (folder) {
    const top = await browse(folder);
    if (top) {
      let files = [...(top.files ?? [])];
      for (const dir of top.dirs ?? []) {
        if (!/(class|species|race|faction|banner|crest)/i.test(dir)) continue;
        const sub = await browse(dir);
        files = files.concat(sub?.files ?? []);
      }
      found = matchFiles(files);
    }
  }
  cache = {
    faction: { ...found.faction, ...(chosen.faction ?? {}) },
    class: { ...found.class, ...(chosen.class ?? {}) },
    species: { ...found.species, ...(chosen.species ?? {}) },
    fromFolder: found,
  };
  return cache;
}

/* ------------------------------ settings window ------------------------------ */

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export class ArtConfig extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "azeroth-cc-art",
    tag: "form",
    classes: ["azeroth-cc-art"],
    window: { title: "Azeroth Character Creator: Faction, class & species art", icon: "fa-solid fa-image", resizable: true },
    position: { width: 720, height: 680 },
    form: { closeOnSubmit: true, handler: ArtConfig.#onSubmit },
    actions: { pick: ArtConfig.#onPick, clear: ArtConfig.#onClear },
  };

  async _renderHTML() {
    invalidateArt();
    const art = await loadArt();
    const chosen = setting("artMap") ?? {};
    const row = (kind, key, label, color) => {
      const own = chosen[kind]?.[key] ?? "";
      const folder = art.fromFolder[kind]?.[key];
      const shown = own || folder || "";
      return `<tr>
        <td class="acca-thumb">${shown ? `<img src="${esc(shown)}" alt="">` : `<span class="acca-none" style="color:${color ?? "inherit"}">${esc(label.split(" ").map((w) => w[0]).join(""))}</span>`}</td>
        <td class="acca-name" ${color ? `style="color:${color}"` : ""}>${esc(label)}${!own && folder ? `<small>from the art folder</small>` : ""}</td>
        <td><input type="text" name="${kind}.${key}" value="${esc(own)}" placeholder="${esc(folder ? folder.split("/").pop() : "No image")}"></td>
        <td class="acca-btns"><button type="button" data-action="pick" data-target="${kind}.${key}" title="Choose an image"><i class="fa-solid fa-file-image"></i></button><button type="button" data-action="clear" data-target="${kind}.${key}" title="Clear"><i class="fa-solid fa-xmark"></i></button></td>
      </tr>`;
    };
    return `
      <p class="acca-note">The creator ships with no artwork. Use images you have the right to use, such as art from a book you own, uploaded to your Foundry or Forge asset library. The easiest way is an <b>art folder</b> (set it in the module settings) with files named after each faction, class and species: <code>horde.webp</code>, <code>warrior.webp</code>, <code>death-knight.png</code>, <code>elf.jpg</code>. <code>factions/</code>, <code>classes/</code> and <code>species/</code> subfolders work too. Or choose a picture for any entry below; a picture chosen here wins over the folder.</p>
      <div class="acca-scroll"><table class="acca-table">
        <thead><tr><th colspan="4">Factions</th></tr></thead>
        <tbody>${Object.entries(FACTIONS).map(([k, f]) => row("faction", k, f.label, { horde: "#e0443a", alliance: "#4a8fe0", neutral: "#d4af37" }[k])).join("")}</tbody>
        <thead><tr><th colspan="4">Classes</th></tr></thead>
        <tbody>${Object.entries(CLASSES).map(([k, c]) => row("class", k, c.label, c.color)).join("")}</tbody>
        <thead><tr><th colspan="4">Species</th></tr></thead>
        <tbody>${Object.entries(SPECIES).map(([k, s]) => row("species", k, s.label)).join("")}</tbody>
      </table></div>
      <footer class="acca-foot"><button type="submit"><i class="fa-solid fa-floppy-disk"></i> Save</button></footer>`;
  }

  _replaceHTML(result, content) { content.innerHTML = result; }

  static #onPick(event, target) {
    const input = this.element.querySelector(`input[name="${target.dataset.target}"]`);
    new (FP())({ type: "image", current: input.value, callback: (path) => { input.value = path; } }).render(true);
  }

  static #onClear(event, target) {
    const input = this.element.querySelector(`input[name="${target.dataset.target}"]`);
    if (input) input.value = "";
  }

  static async #onSubmit(event, form, formData) {
    const data = foundry.utils.expandObject(formData.object);
    const clean = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => String(v ?? "").trim()));
    await game.settings.set(MODULE_ID, "artMap", { faction: clean(data.faction), class: clean(data.class), species: clean(data.species) });
    invalidateArt();
  }
}
