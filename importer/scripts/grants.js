/**
 * Azeroth Book Importer — features that arrive with levels.
 *
 * Subclass features are granted by dnd5e itself (the imported subclass has ItemGrant
 * advancements). WoW class features that sit on top of a Player's Handbook class
 * (Totems for a Shaman-as-Barbarian at level 3, Pet Specialization for a Hunter at 6)
 * are added here when a character reaches the level, and any feature they replace is
 * offered for removal.
 */
import { MODULE_ID } from "./app.js";
import { classKeyOf, slug } from "./parse.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const norm = (s) => String(s ?? "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();

/** The WoW class a character plays: set by the character creator, or Azeroth FX's class theme. */
export function wowClassOf(actor) {
  const k = actor?.getFlag?.("azeroth-character-creator", "classKey") ?? actor?.getFlag?.("azeroth-fx", "profile");
  if (!k) return null;
  return classKeyOf(k === "shadowPriest" ? "priest" : k);
}

/** Imported WoW class features this character should have now (not yet on the sheet). */
export function dueFeatures(actor) {
  const key = wowClassOf(actor);
  if (!key) return [];
  const out = [];
  for (const it of game.items) {
    const o = it.getFlag?.(MODULE_ID, "owner");
    if (o?.kind !== "class" || o.wowClass !== key) continue;
    const cls = actor.items.find((c) => c.type === "class" && (!o.base || slug(c.name) === slug(o.base) || c.system?.identifier === slug(o.base)));
    if (!cls || (cls.system?.levels ?? 0) < (o.level ?? 1)) continue;
    if (actor.items.some((x) => x.getFlag?.(MODULE_ID, "sourceItem") === it.uuid || (x.type === it.type && norm(x.name) === norm(it.name)))) continue;
    out.push(it);
  }
  return out;
}

const busy = new Set();
export async function grantDue(actor) {
  if (!setting("autoGrant") || actor?.type !== "character" || !actor.isOwner || busy.has(actor.id)) return [];
  busy.add(actor.id);
  try {
    const due = dueFeatures(actor);
    if (!due.length) return [];
    const data = due.map((it) => {
      const d = it.toObject();
      delete d._id;
      foundry.utils.setProperty(d, `flags.${MODULE_ID}.sourceItem`, it.uuid);
      foundry.utils.setProperty(d, "_stats.compendiumSource", it.uuid);
      return d;
    });
    const made = await actor.createEmbeddedDocuments("Item", data);
    const list = due.map((it) => { const o = it.getFlag(MODULE_ID, "owner"); return `<li><b>${it.name}</b> (${o.name} ${o.level})</li>`; }).join("");
    ChatMessage.create({ whisper: [game.user.id], speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="azc-log"><b>${actor.name}</b> gains:<ul>${list}</ul></div>` });
    return made;
  } finally {
    busy.delete(actor.id);
  }
}

/** When a feature that "replaces" another arrives, offer to remove the old one. */
export async function offerReplace(actor, item) {
  const replaces = item.getFlag?.(MODULE_ID, "owner")?.replaces;
  if (!replaces || !actor?.isOwner) return;
  const names = new Set([norm(replaces), norm(replaces.replace(/^\w+'s\s+/, ""))]);
  const old = actor.items.filter((i) => i.id !== item.id && i.type === "feat" && [...names].some((n) => norm(i.name) === n || norm(i.name).startsWith(`${n}:`)));
  if (!old.length) return;
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: `${item.name} replaces a feature` },
    content: `<p><b>${item.name}</b> replaces <b>${old.map((o) => o.name).join(", ")}</b>. Remove ${old.length === 1 ? "it" : "them"} from ${actor.name}'s sheet?</p>`,
    rejectClose: false,
  });
  if (ok) await actor.deleteEmbeddedDocuments("Item", old.map((o) => o.id));
}

export function registerGrants() {
  Hooks.on("updateItem", (item, changes, options, userId) => {
    if (userId !== game.user.id || item.type !== "class" || !item.parent) return;
    if (foundry.utils.hasProperty(changes, "system.levels")) setTimeout(() => grantDue(item.parent), 300);
  });
  Hooks.on("createItem", (item, options, userId) => {
    if (userId !== game.user.id || item.parent?.documentName !== "Actor") return;
    if (["class", "subclass"].includes(item.type)) setTimeout(() => grantDue(item.parent), 300);
    if (item.getFlag?.(MODULE_ID, "owner")?.replaces) setTimeout(() => offerReplace(item.parent, item), 600);
  });
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    if (userId === game.user.id && foundry.utils.hasProperty(changes, "flags.azeroth-character-creator.classKey")) grantDue(actor);
  });
}
