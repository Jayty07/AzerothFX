/**
 * Azeroth Combat — WoW-style action bar, aimed targeting, ready stances,
 * automatic attack/save/damage resolution, and reaction prompts for dnd5e.
 */
import { MODULE_ID, SOUND_KEYS } from "./sounds.js";
import { initSocket, onRequest, isActiveGM } from "./socket.js";
import { applyLocal, rollSaveLocal } from "./automation.js";
import { handleReactionPrompt, handleOpportunityPrompt, onPreUpdateToken, onUpdateToken, rememberPositions } from "./reactions.js";
import { ActionBar, openSpellbook, sheetBypass, barActor } from "./actionbar.js";
import { castItem } from "./cast.js";
import { GENERIC_ACTIONS, takeAction, expireGenericEffects } from "./generic.js";
import { wowConfirm } from "./ui.js";
import { demo } from "./demo.js";
import { BuffBar, createLocal, onTurnChange, onWorldTime, onEffectDeleted, onCombatEnd, removeByHand, shownEffects, timeLeft, isDebuff } from "./effects.js";
import { attackSituation, attackDialog } from "./attack-prompt.js";
import { applyChatTheme } from "./chat-theme.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
let bar = null;
let buffs = null;

/* Extra conditions used by the generic actions (shown on the token HUD too). */
const EXTRA_STATUSES = [
  { id: "dodging", name: "Dodging", img: "icons/svg/shield.svg" },
  { id: "dashing", name: "Dashing", img: "icons/svg/wing.svg" },
  { id: "disengaged", name: "Disengaged", img: "icons/svg/cancel.svg" },
];

Hooks.once("init", () => {
  const world = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: true, ...data });
  const client = (key, data) => game.settings.register(MODULE_ID, key, { scope: "client", config: true, ...data });

  // automation
  world("automate", { name: "Automate rolls", hint: "Roll attacks against AC, saving throws against the DC, and damage automatically after targets are confirmed.", type: Boolean, default: true });
  world("autoDamage", { name: "Roll damage automatically", type: Boolean, default: true });
  world("autoApply", { name: "Apply damage and healing automatically", hint: "Changes hit points on the targets. Damage to creatures players don't own is applied by the GM's client, so a GM must be online.", type: Boolean, default: true });
  world("reactions", { name: "Offer reactions", hint: "When a creature is hit or damaged and has a reaction that fits (Shield, Uncanny Dodge, Hellish Rebuke...), its owner is asked whether to use it.", type: Boolean, default: true });
  world("opportunity", { name: "Offer opportunity attacks", hint: "When a creature leaves an enemy's reach during combat, the enemy's owner is asked whether to attack. Disengage prevents it.", type: Boolean, default: true });
  world("gmAutoSaves", { name: "GM rolls NPC saves without asking", type: Boolean, default: true });
  world("combatLog", { name: "Post a combat log to chat", type: Boolean, default: true });
  world("promptTimeout", { name: "Seconds to wait for a player's decision", type: Number, default: 30, range: { min: 5, max: 120, step: 5 } });
  world("attackPrompt", {
    name: "Ask how to roll each attack",
    hint: "Before an automated attack roll, show a popup to pick Advantage, Normal or Disadvantage and add a modifier (+2, 1d4...). The rules' suggestion (long range, Dodging, Prone, Poisoned, Help...) is pre-selected. When off, the suggestion is used without asking.",
    type: String, default: "players",
    choices: { players: "For player characters", all: "For everyone (GM and NPC attacks too)", off: "Off: use the suggestion" },
  });
  world("autoEffects", { name: "Apply buffs and debuffs automatically", hint: "After an attack hits, a save fails, or a buff or heal is used, the ability's effects go on the targets and are removed when they run out (turns, rounds, minutes, save ends, or concentration).", type: Boolean, default: true });
  world("manualRemove", {
    name: "Who can remove debuffs by hand",
    hint: "Anyone can cancel their own buffs from the buff bar (right-click). Choose who can also remove debuffs such as Stunned or Hold Person.",
    type: String, default: "owners", choices: { owners: "The character's owner and the GM", gm: "Only the GM" },
  });
  world("replaceSheet", { name: "Players open the Spellbook instead of the character sheet", hint: "The full sheet is one click away (the person button on the Spellbook or action bar).", type: Boolean, default: false });

  // look and feel
  client("actionBar", { name: "Show the action bar", type: Boolean, default: true, onChange: () => bar?.render() });
  client("barOffset", { name: "Action bar height above the bottom (px)", hint: "Raise it if it covers the hotbar.", type: Number, default: 0, range: { min: 0, max: 300, step: 10 }, onChange: () => bar?.render() });
  client("buffBar", { name: "Show the buff and debuff bar", hint: "Icons for your character's active effects with time left. Right-click one to remove it.", type: Boolean, default: true, onChange: () => buffs?.render() });
  client("chatTheme", { name: "World of Warcraft chat theme", hint: "Restyles the chat log and the message box: parchment-dark panels, gold borders, class-colored names, and WoW-style combat messages.", type: Boolean, default: true, onChange: (v) => applyChatTheme(v) });
  client("stance", { name: "Show the ready stance (weapons and auras on your token while aiming)", type: Boolean, default: true });
  world("iconAngle", { name: "Weapon icon angle (degrees)", hint: "Most weapon icons are drawn diagonally, blade up and to the right. Change this if your icons point another way.", type: Number, default: 45, range: { min: -180, max: 180, step: 5 } });
  client("volume", { name: "Interface sound volume", type: Number, default: 0.6, range: { min: 0, max: 1, step: 0.05 } });
  for (const [key, label] of Object.entries(SOUND_KEYS)) {
    world(`sound-${key}`, { name: `Sound: ${label}`, hint: "A built-in sound is set by default. Pick another file to replace it, or clear the box for silence.", type: String, default: `modules/${MODULE_ID}/sounds/${key}.ogg`, filePicker: "audio" });
  }

  // keybindings: action bar slots (Shift+1 … Shift+=) and the spellbook
  const keys = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"];
  keys.forEach((code, i) => game.keybindings.register(MODULE_ID, `slot${i + 1}`, {
    name: `Action bar slot ${i + 1}`,
    editable: [{ key: code, modifiers: ["Shift"] }],
    onDown: () => { bar?.useSlot(i + 1); return true; },
  }));
  game.keybindings.register(MODULE_ID, "spellbook", {
    name: "Open the Spellbook", editable: [{ key: "KeyP", modifiers: ["Shift"] }],
    onDown: () => { const a = barActor(); if (a) openSpellbook(a); return true; },
  });

  for (const s of EXTRA_STATUSES) {
    if (!CONFIG.statusEffects.some((e) => e.id === s.id)) CONFIG.statusEffects.push({ ...s, _id: `azc${s.id}`.padEnd(16, "0").slice(0, 16) });
  }
});

Hooks.once("ready", () => {
  if (game.system.id !== "dnd5e") return console.warn(`${MODULE_ID} | needs the dnd5e system`);
  initSocket();

  onRequest("applyDamage", async ({ actorUuid, damages, multiplier }) => {
    const actor = await fromUuid(actorUuid);
    return actor ? applyLocal(actor, damages, multiplier) : null;
  });
  onRequest("rollSave", async (data) => rollSaveLocal(data, {
    prompt: async (actor) => {
      const playerOwned = game.users.some((u) => !u.isGM && actor.testUserPermission(u, "OWNER"));
      if (game.user.isGM && !playerOwned && setting("gmAutoSaves")) return;
      const name = CONFIG.DND5E?.abilities?.[data.ability]?.label ?? data.ability;
      await wowConfirm({ title: `${actor.name}: saving throw`, text: `${game.i18n.localize(name)} save, DC ${data.dc}`, detail: data.sourceName ? `Against ${data.sourceName}` : "", yes: "Roll", no: null });
    },
  }));
  onRequest("reactionPrompt", handleReactionPrompt);
  onRequest("opportunityPrompt", handleOpportunityPrompt);
  onRequest("createEffects", async ({ actorUuid, effects }) => {
    const actor = await fromUuid(actorUuid);
    return actor ? createLocal(actor, effects) : [];
  });
  onRequest("deleteEffect", async ({ uuid }, from) => {
    const effect = await fromUuid(uuid);
    const user = game.users.get(from);
    if (!effect || !user) return false;
    const actor = effect.parent;
    // only on behalf of someone who owns the creature (and may remove this kind of effect)
    if (!actor?.testUserPermission?.(user, "OWNER")) return false;
    if (isDebuff(effect, actor) && setting("manualRemove") === "gm" && !user.isGM) return false;
    await effect.delete();
    return true;
  });
  onRequest("setStatus", async ({ actorUuid, status, active }) => (await fromUuid(actorUuid))?.toggleStatusEffect(status, { active }));
  onRequest("moveToken", async ({ tokenUuid, x, y }) => (await fromUuid(tokenUuid))?.update({ x, y }, { [`${MODULE_ID}.noOpportunity`]: true }));

  bar = new ActionBar();
  const rerender = foundry.utils.debounce(() => bar?.render(), 120);
  for (const h of ["controlToken", "updateActor", "createItem", "updateItem", "deleteItem", "createActiveEffect", "deleteActiveEffect", "updateUser", "canvasReady"]) Hooks.on(h, rerender);

  Hooks.on("canvasReady", rememberPositions);
  rememberPositions();
  Hooks.on("preUpdateToken", onPreUpdateToken);
  Hooks.on("updateToken", onUpdateToken);

  Hooks.on("preUpdateCombat", (combat, changes, options) => {
    if (!("turn" in changes || "round" in changes)) return;
    options[`${MODULE_ID}.prev`] = combat.combatant?.id ?? null;
    options[`${MODULE_ID}.prevTurn`] = combat.started ? { actorUuid: combat.combatant?.actor?.uuid ?? null, round: combat.round, turn: combat.turn } : null;
  });
  Hooks.on("updateCombat", async (combat, changes, options) => {
    buffs?.render();
    if (!("turn" in changes || "round" in changes) || !isActiveGM()) return;
    await expireGenericEffects(combat, options?.[`${MODULE_ID}.prev`]);
    await onTurnChange(combat, options?.[`${MODULE_ID}.prevTurn`]);
  });
  Hooks.on("updateWorldTime", () => { buffs?.render(); onWorldTime(); });
  Hooks.on("deleteActiveEffect", (effect) => onEffectDeleted(effect));
  Hooks.on("deleteCombat", (combat) => onCombatEnd(combat));

  // buff and debuff bar for the selected character
  buffs = new BuffBar(() => barActor());
  const rebuff = foundry.utils.debounce(() => buffs?.render(), 100);
  for (const h of ["controlToken", "createActiveEffect", "updateActiveEffect", "deleteActiveEffect", "updateActor", "canvasReady", "updateUser"]) Hooks.on(h, rebuff);
  applyChatTheme(setting("chatTheme") !== false);

  game.modules.get(MODULE_ID).api = {
    castItem, takeAction, openSpellbook, demo, actions: GENERIC_ACTIONS, bar: () => bar,
    effects: { shown: shownEffects, timeLeft, isDebuff, remove: removeByHand, buffBar: () => buffs },
    attack: { situation: attackSituation, prompt: attackDialog },
  };
  console.log(`${MODULE_ID} | ready`);
});

/* --------------- Spellbook button on sheets, optional sheet replacement --------------- */

function onRenderSheet(app, html) {
  const actor = app.actor ?? app.document;
  if (!actor || actor.documentName !== "Actor" || !actor.isOwner) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  const el = app.element instanceof HTMLElement ? app.element : app.element?.[0] ?? root;

  if (setting("replaceSheet") && !game.user.isGM && actor.type === "character" && !sheetBypass.has(actor.id)) {
    app.close({ animate: false });
    openSpellbook(actor);
    return;
  }

  const header = el?.querySelector(".window-header");
  if (!header || header.querySelector(".azc-header-book")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control azc-header-book";
  btn.dataset.tooltip = "Spellbook (Azeroth Combat)";
  btn.innerHTML = '<i class="fa-solid fa-book-open"></i>';
  btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openSpellbook(actor); });
  const close = header.querySelector('[data-action="close"], .close, .header-button.close');
  header.insertBefore(btn, close ?? null);
}
Hooks.on("renderActorSheetV2", onRenderSheet);
Hooks.on("renderActorSheet", onRenderSheet);
