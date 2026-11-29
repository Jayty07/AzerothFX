/**
 * Azeroth Character Creator — your own class and species art.
 *
 * The module ships with no artwork. Point it at images you have the right to use
 * (for example art from a book you own, uploaded to your own Foundry or Forge library):
 *   • an art folder, matched by file name ("warrior.webp", "death-knight.png", "species/blood elf.jpg"), or
 *   • a picture chosen for each class and species in "Class & species art".
 */
import { CLASSES, SPECIES } from "./data.js";

export const MODULE_ID = "azeroth-character-creator";
const IMG = /\.(webp|png|jpe?g|avif|gif|svg)$/i;
const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
export const norm = (s) => String(s ?? "").toLowerCase().split("/").pop().replace(IMG, "").replace(/^(class|classes|species|race|races|portrait|art)[-_ ]+/, "").replace(/[^a-z0-9]/g, "");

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

/** Match file names against classes and species. Returns { class: {key: path}, species: {key: path} }. */
export function matchFiles(files) {
  const out = { class: {}, species: {} };
  const byName = new Map();
  for (const f of files) if (IMG.test(f)) {
    const n = norm(f);
    const kind = /\/(classes?)\//i.test(f) ? "class" : /\/(species|races?)\//i.test(f) ? "species" : null;
    byName.set(`${kind ?? "*"}:${n}`, f);
    if (!byName.has(`*:${n}`)) byName.set(`*:${n}`, f);
  }
  const find = (kind, key, label) => byName.get(`${kind}:${norm(label)}`) ?? byName.get(`${kind}:${norm(key)}`) ?? byName.get(`*:${norm(label)}`) ?? byName.get(`*:${norm(key)}`);
  for (const [key, c] of Object.entries(CLASSES)) { const f = find("class", key, c.label); if (f) out.class[key] = f; }
  for (const [key, s] of Object.entries(SPECIES)) { const f = find("species", key, s.label); if (f) out.species[key] = f; }
  return out;
}

/** The art to show, from the per-entry choices and the art folder. */
export async function loadArt() {
  if (cache) return cache;
  const chosen = setting("artMap") ?? {};
  let found = { class: {}, species: {} };
  const folder = String(setting("artFolder") ?? "").trim();
  if (folder) {
    const top = await browse(folder);
    if (top) {
      let files = [...(top.files ?? [])];
      for (const dir of top.dirs ?? []) {
        if (!/(class|species|race)/i.test(dir)) continue;
        const sub = await browse(dir);
        files = files.concat(sub?.files ?? []);
      }
      found = matchFiles(files);
    }
  }
  cache = {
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
    window: { title: "Azeroth Character Creator: Class & species art", icon: "fa-solid fa-image", resizable: true },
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
      <p class="acca-note">The creator ships with no artwork. Use images you have the right to use, such as art from a book you own, uploaded to your Foundry or Forge asset library. The easiest way is an <b>art folder</b> (set it in the module settings) with files named after each class and species: <code>warrior.webp</code>, <code>death-knight.png</code>, <code>blood elf.jpg</code>. <code>classes/</code> and <code>species/</code> subfolders work too. Or choose a picture for any entry below; a picture chosen here wins over the folder.</p>
      <div class="acca-scroll"><table class="acca-table">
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
    await game.settings.set(MODULE_ID, "artMap", { class: clean(data.class), species: clean(data.species) });
    invalidateArt();
  }
}
