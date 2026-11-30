/**
 * Azeroth Book Importer — paste rules text from a book you own and get working dnd5e
 * spells, creatures, magic items, feats, features and lore journals.
 */
import { BookImporter, MODULE_ID } from "./app.js";
import { parseText, summarize } from "./parse.js";
import { build } from "./build.js";
import { registerGrants, grantDue, dueFeatures, wowClassOf } from "./grants.js";

let app = null;
export function openImporter() {
  if (!app?.rendered) app = new BookImporter();
  app.render(true);
  return app;
}

const canImport = () => game.user.isGM || game.user.can("ITEM_CREATE") || game.user.can("ACTOR_CREATE");

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "book", { name: "Default source name", hint: "Written on everything imported, and used as the folder name.", scope: "world", config: true, type: String, default: "D&D: World of Warcraft" });
  game.settings.register(MODULE_ID, "matchArt", { name: "Use art from installed compendiums", hint: "When something imported has the same name as an entry in a compendium you have (the SRD, for example), use that entry's image.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "guides", { scope: "world", config: false, type: Object, default: {} });
  game.settings.register(MODULE_ID, "autoGrant", { name: "Add WoW class features on level-up", hint: "When a character reaches the level for an imported WoW class feature (for example Totems for a Shaman at level 3), add it automatically, and offer to remove the feature it replaces.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.registerMenu(MODULE_ID, "open", { name: "Book Importer", label: "Open the Book Importer", hint: "Paste text from a book you own to create spells, creatures, items, feats and features.", icon: "fa-solid fa-book-open-reader", type: BookImporter, restricted: false });
});

Hooks.once("ready", () => {
  game.modules.get(MODULE_ID).api = { open: openImporter, parseText, summarize, build, grantDue, dueFeatures, wowClassOf, guides: () => game.settings.get(MODULE_ID, "guides") ?? {} };
  registerGrants();
});

/* An "Import from book" button in the Items, Actors and Journal sidebars. */
function addButton(app, html) {
  if (!canImport()) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".azi-open")) return;
  const bar = root.querySelector(".header-actions") ?? root.querySelector(".directory-header .action-buttons") ?? root.querySelector(".directory-header");
  if (!bar) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "azi-open";
  btn.innerHTML = '<i class="fa-solid fa-book-open-reader"></i> Import from book';
  btn.addEventListener("click", (e) => { e.preventDefault(); openImporter(); });
  bar.appendChild(btn);
}
for (const h of ["renderItemDirectory", "renderActorDirectory", "renderJournalDirectory"]) Hooks.on(h, addButton);
