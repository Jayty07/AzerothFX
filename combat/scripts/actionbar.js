/**
 * Azeroth Combat — the WoW-style action bar (bottom of the screen) and the Spellbook window.
 * Every weapon, spell, feature and usable item gets an icon box; click to use it.
 */
import { MODULE_ID, playSound } from "./sounds.js";
import { esc, showTooltip, moveTooltip, hideTooltip } from "./ui.js";
import { requirements, targetableActivities, kindOf, elementOf, ELEMENT_COLORS } from "./requirements.js";
import { castItem } from "./cast.js";
import { availableActions, takeAction } from "./generic.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const RARITY_COLOR = { common: "#ffffff", uncommon: "#1eff00", rare: "#0070dd", veryRare: "#a335ee", legendary: "#ff8000", artifact: "#e6cc80" };
const TABS = [
  { id: "actions", label: "Actions", icon: "fa-solid fa-person-running" },
  { id: "weapons", label: "Weapons", icon: "fa-solid fa-khanda" },
  { id: "spells", label: "Spells", icon: "fa-solid fa-wand-sparkles" },
  { id: "features", label: "Abilities", icon: "fa-solid fa-star" },
  { id: "items", label: "Items", icon: "fa-solid fa-flask" },
];
const SCHOOL = { abj: "Abjuration", con: "Conjuration", div: "Divination", enc: "Enchantment", evo: "Evocation", ill: "Illusion", nec: "Necromancy", trs: "Transmutation" };
const strip = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\[\[[^\]]*\]\]/g, "").replace(/@\w+\[[^\]]*\](\{([^}]*)\})?/g, "$2").replace(/\s+/g, " ").trim();

/* ------------------------------ data -------------------------------- */

export function barActor() {
  const controlled = canvas?.tokens?.controlled?.[0]?.actor;
  if (controlled?.isOwner) return controlled;
  const own = game.user.character;
  return own?.isOwner ? own : null;
}

const hasActivities = (i) => (i.system?.activities?.size ?? Array.from(i.system?.activities ?? []).length) > 0;

function spellUsable(actor, i) {
  const level = i.system?.level ?? 0;
  if (!level || actor.type === "npc") return true;
  const method = i.system?.method ?? i.system?.preparation?.mode;
  const prepared = i.system?.prepared ?? i.system?.preparation?.prepared;
  return !!prepared || ["always", "innate", "pact", "atwill", "ritual"].includes(method) || prepared === 1 || prepared === 2;
}

export function categorize(actor) {
  const items = Array.from(actor?.items ?? []);
  const sortName = (a, b) => a.name.localeCompare(b.name);
  const weapons = items.filter((i) => i.type === "weapon").sort((a, b) => (b.system?.equipped ? 1 : 0) - (a.system?.equipped ? 1 : 0) || sortName(a, b));
  const spells = items.filter((i) => i.type === "spell" && spellUsable(actor, i)).sort((a, b) => (a.system?.level ?? 0) - (b.system?.level ?? 0) || sortName(a, b));
  const features = items.filter((i) => i.type === "feat" && (hasActivities(i) || i.system?.uses?.max)).sort(sortName);
  const usable = items.filter((i) => ["consumable", "tool", "equipment", "loot"].includes(i.type) && hasActivities(i)).sort(sortName);
  return { actions: availableActions(actor), weapons, spells, features, items: usable };
}

function usesBadge(i) {
  const u = i.system?.uses;
  if (!u?.max) return "";
  const value = u.value ?? Math.max(0, (Number(u.max) || 0) - (u.spent ?? 0));
  return String(value);
}

function isSpent(actor, i) {
  const u = i.system?.uses;
  if (u?.max) {
    const value = u.value ?? Math.max(0, (Number(u.max) || 0) - (u.spent ?? 0));
    if (value <= 0) return true;
  }
  if (i.type === "spell" && (i.system?.level ?? 0) > 0 && actor.type === "character") {
    const method = i.system?.method ?? i.system?.preparation?.mode;
    if (["atwill", "innate"].includes(method)) return false;
    const spells = actor.system?.spells ?? {};
    for (let l = i.system.level; l <= 9; l++) if ((spells[`spell${l}`]?.value ?? 0) > 0) return false;
    if ((spells.pact?.value ?? 0) > 0) return false;
    return true;
  }
  return false;
}

export function tooltipHtml(item) {
  const act = targetableActivities(item)[0] ?? null;
  const req = requirements(item, act);
  const kind = kindOf(item, act);
  const color = item.type === "spell" ? ELEMENT_COLORS[elementOf(item, act)] : RARITY_COLOR[item.system?.rarity] ?? "#ffffff";
  let sub = "";
  if (item.type === "spell") sub = `${item.system?.level ? `Level ${item.system.level}` : "Cantrip"} ${SCHOOL[item.system?.school] ?? ""}`.trim();
  else if (item.type === "weapon") sub = `${kind === "ranged" ? "Ranged" : "Melee"} weapon`;
  else sub = { feat: "Ability", consumable: "Consumable", tool: "Tool", equipment: "Equipment" }[item.type] ?? item.type;
  const uses = usesBadge(item);
  const desc = strip(item.system?.description?.value).slice(0, 320);
  return `<div class="azc-tip-name" style="color:${color}">${esc(item.name)}</div>
    <div class="azc-tip-sub">${esc(sub)}</div>
    ${req.summary ? `<div class="azc-tip-line">${esc(req.summary)}</div>` : ""}
    ${uses ? `<div class="azc-tip-line">Uses left: ${esc(uses)} / ${esc(item.system.uses.max)}</div>` : ""}
    ${desc ? `<div class="azc-tip-desc">${esc(desc)}${desc.length >= 320 ? "…" : ""}</div>` : ""}
    <div class="azc-tip-hint">Click to use · Right-click to open</div>`;
}

function slotHtml(actor, item, key) {
  const spent = isSpent(actor, item);
  const uses = usesBadge(item);
  return `<button type="button" class="azc-slot ${spent ? "spent" : ""} ${item.system?.equipped ? "equipped" : ""}" data-item-id="${esc(item.id)}">
    <img src="${esc(item.img)}" alt="">
    ${key ? `<span class="azc-slot-key">${esc(key)}</span>` : ""}
    ${uses ? `<span class="azc-slot-uses">${esc(uses)}</span>` : ""}
  </button>`;
}

function actionSlotHtml(action, key) {
  return `<button type="button" class="azc-slot azc-slot-generic" data-action-id="${esc(action.id)}" style="--c:${esc(action.color)}">
    <i class="${esc(action.icon)}"></i>
    ${key ? `<span class="azc-slot-key">${esc(key)}</span>` : ""}
    ${action.self ? `<span class="azc-slot-self" title="Targets you">⟲</span>` : ""}
  </button>`;
}

function actionTooltip(action) {
  return `<div class="azc-tip-name" style="color:${action.color}">${esc(action.name)}</div>
    <div class="azc-tip-sub">${esc(action.cost)} · ${action.self ? "Targets you" : `Target within ${action.rangeFt ?? 5} ft`}</div>
    <div class="azc-tip-desc">${esc(action.text)}</div>
    <div class="azc-tip-hint">Click to use${action.self ? " · asks before it happens" : ""}</div>`;
}

const anySlotHtml = (actor, entry, key) => (entry.documentName === "Item" || entry.system ? slotHtml(actor, entry, key) : actionSlotHtml(entry, key));

function spellGroups(actor, spells) {
  const groups = new Map();
  for (const s of spells) {
    const lvl = s.system?.level ?? 0;
    if (!groups.has(lvl)) groups.set(lvl, []);
    groups.get(lvl).push(s);
  }
  return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([lvl, list]) => {
    const slot = actor.system?.spells?.[`spell${lvl}`];
    const pips = lvl && slot?.max ? Array.from({ length: slot.max }, (_, n) => `<i class="azc-pip ${n < (slot.value ?? 0) ? "full" : ""}"></i>`).join("") : "";
    return { lvl, list, label: lvl ? `Level ${lvl}` : "Cantrips", pips };
  });
}

function bindSlots(root, actor) {
  root.querySelectorAll(".azc-slot-generic").forEach((el) => {
    const action = availableActions(actor).find((a) => a.id === el.dataset.actionId);
    if (!action) return;
    el.addEventListener("click", (e) => { e.preventDefault(); hideTooltip(); playSound("click"); takeAction(action.id, actor); });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("mouseenter", (e) => showTooltip(actionTooltip(action), e));
    el.addEventListener("mousemove", (e) => moveTooltip(e));
    el.addEventListener("mouseleave", () => hideTooltip());
  });
  root.querySelectorAll(".azc-slot:not(.azc-slot-generic)").forEach((el) => {
    const item = actor.items.get(el.dataset.itemId);
    if (!item) return;
    el.addEventListener("click", (e) => { e.preventDefault(); hideTooltip(); playSound("click"); castItem(item); });
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); hideTooltip(); item.sheet?.render(true); });
    el.addEventListener("mouseenter", (e) => showTooltip(tooltipHtml(item), e));
    el.addEventListener("mousemove", (e) => moveTooltip(e));
    el.addEventListener("mouseleave", () => hideTooltip());
  });
}

/* ---------------------------- action bar ----------------------------- */

export class ActionBar {
  constructor() {
    this.tab = localStorage.getItem(`${MODULE_ID}.tab`) || "weapons";
    this.el = document.createElement("div");
    this.el.id = "azc-bar";
    this.el.className = "azc-bar";
    document.body.appendChild(this.el);
    this.render();
  }

  slotsFor(actor) {
    const cats = categorize(actor);
    return cats[this.tab] ?? [];
  }

  render() {
    if (!setting("actionBar")) { this.el.style.display = "none"; return; }
    const actor = barActor();
    if (!actor) { this.el.style.display = "none"; return; }
    this.el.style.display = "";
    this.el.style.setProperty("--azc-bar-offset", `${Number(setting("barOffset")) || 0}px`);
    const cats = categorize(actor);
    if (!cats[this.tab]?.length) this.tab = TABS.find((t) => cats[t.id]?.length)?.id ?? this.tab;
    this.list = cats[this.tab] ?? [];
    let n = 0;
    const key = () => (++n <= 12 ? (n === 10 ? "0" : n === 11 ? "-" : n === 12 ? "=" : String(n)) : "");
    let slots;
    if (this.tab === "spells") {
      slots = spellGroups(actor, this.list).map((g) => `<div class="azc-bar-group"><div class="azc-bar-group-label">${esc(g.label)} ${g.pips}</div><div class="azc-bar-slots">${g.list.map((i) => slotHtml(actor, i, key())).join("")}</div></div>`).join("");
    } else {
      slots = `<div class="azc-bar-group"><div class="azc-bar-slots">${this.list.map((i) => anySlotHtml(actor, i, key())).join("")}</div></div>`;
    }
    this.el.innerHTML = `
      <div class="azc-bar-frame">
        <div class="azc-bar-portrait" title="${esc(actor.name)}"><img src="${esc(actor.img)}" alt=""><span>${esc(actor.name)}</span></div>
        <div class="azc-bar-body">
          <div class="azc-bar-tabs">${TABS.map((t) => `<button type="button" class="azc-bar-tab ${t.id === this.tab ? "active" : ""}" data-tab="${t.id}" ${cats[t.id]?.length ? "" : "disabled"}><i class="${t.icon}"></i> ${t.label} <small>${cats[t.id]?.length ?? 0}</small></button>`).join("")}</div>
          <div class="azc-bar-rows">${slots || '<div class="azc-bar-empty">Nothing here yet.</div>'}</div>
        </div>
        <div class="azc-bar-side">
          <button type="button" class="azc-bar-btn" data-act="book" title="Spellbook"><i class="fa-solid fa-book-open"></i></button>
          <button type="button" class="azc-bar-btn" data-act="sheet" title="Character sheet"><i class="fa-solid fa-user"></i></button>
        </div>
      </div>`;
    this.el.querySelectorAll(".azc-bar-tab").forEach((b) => b.addEventListener("click", () => {
      this.tab = b.dataset.tab;
      localStorage.setItem(`${MODULE_ID}.tab`, this.tab);
      this.render();
    }));
    this.el.querySelector('[data-act="book"]')?.addEventListener("click", () => openSpellbook(actor));
    this.el.querySelector('[data-act="sheet"]')?.addEventListener("click", () => openRealSheet(actor));
    bindSlots(this.el, actor);
  }

  /** Hotkey: use the n-th visible slot (1-based). */
  useSlot(n) {
    const actor = barActor();
    const el = this.el.querySelectorAll(".azc-slot")[n - 1];
    if (!actor || !el) return;
    if (el.dataset.actionId) return takeAction(el.dataset.actionId, actor);
    const item = actor.items.get(el.dataset.itemId);
    if (item) castItem(item);
  }
}

/* ---------------------------- spellbook ------------------------------ */

export const sheetBypass = new Set();
export function openRealSheet(actor) {
  sheetBypass.add(actor.id);
  actor.sheet?.render(true);
  setTimeout(() => sheetBypass.delete(actor.id), 1500);
}

let book = null;
export function openSpellbook(actor) {
  if (!actor) return;
  playSound("open");
  if (book?.rendered && book.actor === actor) return book.bringToFront?.();
  book?.close();
  book = new SpellbookApp({ actor });
  book.render(true);
}

const { ApplicationV2 } = foundry.applications.api;
export class SpellbookApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "azc-spellbook",
    classes: ["azc-spellbook-app"],
    tag: "div",
    window: { title: "Spellbook", icon: "fa-solid fa-book-open", resizable: true },
    position: { width: 760, height: 620 },
  };

  constructor(options = {}) {
    super(options);
    this.actor = options.actor;
    this.tab = "all";
  }

  get title() { return `${this.actor?.name ?? ""}: Spellbook`; }

  async _renderHTML() {
    const actor = this.actor;
    const cats = categorize(actor);
    const section = (label, list) => (list.length ? `<h3 class="azc-book-h">${esc(label)}</h3><div class="azc-book-grid">${list.map((i) => `
      <div class="azc-book-entry">${slotHtml(actor, i, "")}<div class="azc-book-text"><div class="azc-book-name">${esc(i.name)}</div><div class="azc-book-sub">${esc(requirements(i, targetableActivities(i)[0] ?? null).summary)}</div></div></div>`).join("")}</div>` : "");
    const spellSections = spellGroups(actor, cats.spells).map((g) => section(`${g.label}`, g.list)).join("");
    const show = (id) => this.tab === "all" || this.tab === id;
    const actionSection = cats.actions.length ? `<h3 class="azc-book-h">Actions</h3><div class="azc-book-grid">${cats.actions.map((a) => `
      <div class="azc-book-entry">${actionSlotHtml(a, "")}<div class="azc-book-text"><div class="azc-book-name">${esc(a.name)}</div><div class="azc-book-sub">${esc(a.cost)} · ${a.self ? "targets you" : `within ${a.rangeFt ?? 5} ft`}</div></div></div>`).join("")}</div>` : "";
    return `<div class="azc-book">
      <div class="azc-book-tabs">${[{ id: "all", label: "All" }, ...TABS].map((t) => `<button type="button" class="azc-bar-tab ${this.tab === t.id ? "active" : ""}" data-tab="${t.id}">${esc(t.label)}</button>`).join("")}
        <button type="button" class="azc-bar-tab azc-book-sheet" data-act="sheet"><i class="fa-solid fa-user"></i> Character sheet</button></div>
      <div class="azc-book-body">
        ${show("actions") ? actionSection : ""}
        ${show("weapons") ? section("Weapons", cats.weapons) : ""}
        ${show("spells") ? spellSections : ""}
        ${show("features") ? section("Abilities", cats.features) : ""}
        ${show("items") ? section("Items", cats.items) : ""}
      </div></div>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { this.tab = b.dataset.tab; this.render(); }));
    content.querySelector('[data-act="sheet"]')?.addEventListener("click", () => openRealSheet(this.actor));
    bindSlots(content, this.actor);
  }
}
