/**
 * Azeroth Combat — reactions and procs.
 *
 * Triggers:
 *   "hit"     — a creature is hit by an attack (Shield, Uncanny Dodge, Parry-style features)
 *   "damaged" — a creature takes damage (Hellish Rebuke and similar)
 *   "leave"   — an enemy moves out of a creature's melee reach (opportunity attack)
 *
 * The affected creature's owner (a player, or the GM for NPCs) gets a WoW-style prompt
 * and decides. One reaction per creature per round while in combat.
 */
import { MODULE_ID } from "./sounds.js";
import { request, ownerOf, isActiveGM } from "./socket.js";
import { wowConfirm } from "./ui.js";
import { tokenDistanceFt } from "./requirements.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const DISABLED = ["incapacitated", "unconscious", "paralyzed", "stunned", "petrified", "dead", "defeated"];
const strip = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

/* ------------------------- reaction bookkeeping ------------------------ */

const roundKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}` : null);

export function reactionAvailable(actor) {
  if (!actor) return false;
  if (DISABLED.some((s) => actor.statuses?.has?.(s))) return false;
  const key = roundKey();
  if (!key) return true;
  return actor.getFlag?.(MODULE_ID, "reactionUsed") !== key;
}

export async function markReactionUsed(actor) {
  const key = roundKey();
  if (key && actor?.isOwner) await actor.setFlag(MODULE_ID, "reactionUsed", key);
}

/* ------------------------- finding reactions --------------------------- */

const activitiesOf = (item) => Array.from(item?.system?.activities ?? []);
const activationOf = (item, act) => act?.activation?.type ?? item?.system?.activation?.type;

/** Reaction options for a trigger: [{ itemId, name, img, kind }] */
export function reactionOptions(actor, trigger) {
  const out = [];
  for (const item of actor?.items ?? []) {
    const acts = activitiesOf(item);
    const reactionAct = acts.find((a) => activationOf(item, a) === "reaction") ?? (activationOf(item) === "reaction" ? null : undefined);
    if (reactionAct === undefined) continue;
    if (item.type === "spell" && !spellUsable(actor, item)) continue;
    const text = `${reactionAct?.activation?.condition ?? ""} ${item.system?.activation?.condition ?? ""} ${strip(item.system?.description?.value).slice(0, 700)}`.toLowerCase();
    let kind = "generic";
    if (item.type === "spell" && /^shield$/i.test(item.name.trim())) kind = "shield";
    else if (/uncanny dodge/i.test(item.name)) kind = "halve";
    const onHit = kind !== "generic" || /hit by an attack|hits you with an attack|you are hit|when you're hit|targets you with an attack/.test(text);
    const onDamaged = /you take damage|takes damage|damaged by|in response to being damaged/.test(text);
    if ((trigger === "hit" && onHit) || (trigger === "damaged" && onDamaged && !onHit)) {
      out.push({ itemId: item.id, name: item.name, img: item.img, kind });
    }
  }
  return out;
}

function spellUsable(actor, item) {
  const level = item.system?.level ?? 0;
  if (!level) return true;
  const method = item.system?.method ?? item.system?.preparation?.mode;
  if (["atwill", "innate"].includes(method)) return true;
  const spells = actor.system?.spells ?? {};
  for (let l = level; l <= 9; l++) if ((spells[`spell${l}`]?.value ?? 0) > 0) return true;
  return (spells.pact?.value ?? 0) > 0 && (spells.pact?.level ?? 0) >= level;
}

async function spendSpellSlot(actor, item) {
  const level = item.system?.level ?? 0;
  if (!level) return;
  const method = item.system?.method ?? item.system?.preparation?.mode;
  if (["atwill", "innate"].includes(method)) return;
  const spells = actor.system?.spells ?? {};
  for (let l = level; l <= 9; l++) {
    const v = spells[`spell${l}`]?.value ?? 0;
    if (v > 0) return actor.update({ [`system.spells.spell${l}.value`]: v - 1 });
  }
  if ((spells.pact?.value ?? 0) > 0) return actor.update({ "system.spells.pact.value": spells.pact.value - 1 });
}

/** Melee weapons (and natural weapons) a creature could make an opportunity attack with. */
export function opportunityWeapons(actor) {
  return (actor?.items ?? []).filter((i) => {
    if (i.type !== "weapon") return false;
    const value = i.system?.type?.value ?? "";
    const melee = /m$/i.test(value) || value === "natural" || value === "improv";
    const equipped = i.system?.equipped !== false || actor.type === "npc";
    return melee && equipped && activitiesOf(i).some((a) => a.type === "attack");
  });
}

function reachFt(item) {
  return Number(item.system?.range?.reach ?? 0) || (item.system?.properties?.has?.("rch") ? 10 : 5);
}

/* ----------------------------- offering ------------------------------- */

/**
 * Offer reactions for "hit" or "damaged" to the target's owner.
 * Resolves the reaction's effect on the current attack: { used, acBonus, halve, name } or null.
 */
export async function offerReactions(trigger, { target, attacker, item, attackTotal }) {
  const actor = target?.actor;
  if (!actor || !reactionAvailable(actor)) return null;
  const options = reactionOptions(actor, trigger);
  if (!options.length) return null;
  const owner = ownerOf(actor);
  if (!owner) return null;
  const text = trigger === "hit"
    ? `${attacker?.name ?? "An enemy"} hits ${target.name}${attackTotal != null ? ` (${attackTotal})` : ""} with ${item?.name ?? "an attack"}.`
    : `${target.name} takes damage from ${attacker?.name ?? "an enemy"}'s ${item?.name ?? "attack"}.`;
  return request(owner.id, "reactionPrompt", {
    trigger, text, options,
    targetUuid: target.document?.uuid, attackerUuid: attacker?.document?.uuid,
  }, (setting("promptTimeout") || 30) * 1000);
}

/** Runs on the deciding user's client. */
export async function handleReactionPrompt({ trigger, text, options, targetUuid, attackerUuid }) {
  const targetDoc = await fromUuid(targetUuid);
  const token = targetDoc?.object;
  const actor = targetDoc?.actor;
  if (!actor) return null;
  const attackerDoc = attackerUuid ? await fromUuid(attackerUuid) : null;
  const { ok, choice } = await wowConfirm({
    title: trigger === "hit" ? "Reaction: you've been hit!" : "Reaction: you took damage!",
    text: `${text} Use your reaction?`,
    detail: "Choose a reaction, or decline to save it.",
    choices: options.map((o) => ({ value: o.itemId, label: o.name })),
    yes: "Use reaction",
    no: "Decline",
  });
  if (!ok) return { used: false };
  const opt = options.find((o) => o.itemId === choice) ?? options[0];
  const item = actor.items.get(opt.itemId);
  await markReactionUsed(actor);

  if (opt.kind === "shield") {
    await actor.createEmbeddedDocuments("ActiveEffect", [{
      name: item?.name ?? "Shield", img: item?.img, origin: item?.uuid,
      changes: [{ key: "system.attributes.ac.bonus", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "+5" }],
      duration: { rounds: 1, startRound: game.combat?.round, startTurn: game.combat?.turn },
    }]);
    if (item) await spendSpellSlot(actor, item);
    ChatMessage.create({ content: `<div class="azc-log"><b>${actor.name}</b> casts <b>${item?.name ?? "Shield"}</b> as a reaction: +5 AC until their next turn.</div>`, speaker: ChatMessage.getSpeaker({ actor }) });
    return { used: true, acBonus: 5, name: item?.name ?? "Shield" };
  }
  if (opt.kind === "halve") {
    ChatMessage.create({ content: `<div class="azc-log"><b>${actor.name}</b> uses <b>${item?.name}</b>: the damage is halved.</div>`, speaker: ChatMessage.getSpeaker({ actor }) });
    return { used: true, halve: true, name: item?.name };
  }
  // anything else: run the ability against the attacker once the current attack finishes
  const { castItem } = await import("./cast.js");
  setTimeout(() => castItem(item, { token, presetTargets: attackerDoc?.object ? [attackerDoc.object] : [], auto: true, skipUseDialog: false }), 400);
  return { used: true, name: item?.name };
}

/* ------------------------ opportunity attacks ------------------------- */

const lastPos = new Map();

function centerAt(doc, pos) {
  const size = canvas.grid?.size ?? canvas.dimensions.size;
  return { x: pos.x + ((doc.width ?? 1) * size) / 2, y: pos.y + ((doc.height ?? 1) * size) / 2, size: Math.max(doc.width ?? 1, doc.height ?? 1) };
}

export function rememberPositions() {
  lastPos.clear();
  for (const t of canvas.tokens?.placeables ?? []) lastPos.set(t.id, { x: t.document.x, y: t.document.y });
}

export function onPreUpdateToken(doc, changes, options) {
  if ("x" in changes || "y" in changes) options[`${MODULE_ID}.from`] = { x: doc.x, y: doc.y };
}

/** Runs on every client; only the active GM acts. */
export function onUpdateToken(doc, changes, options) {
  if (!("x" in changes || "y" in changes)) return;
  const from = options?.[`${MODULE_ID}.from`] ?? lastPos.get(doc.id);
  lastPos.set(doc.id, { x: doc.x, y: doc.y });
  if (!isActiveGM() || !setting("opportunity") || !game.combat?.started || !from) return;
  if (options?.teleport || options?.[`${MODULE_ID}.noOpportunity`]) return;
  checkOpportunity(doc, from, { x: doc.x, y: doc.y });
}

function checkOpportunity(moverDoc, from, to) {
  const mover = moverDoc.object;
  if (!mover?.actor) return;
  const a = mover.actor;
  if (a.statuses?.has?.("disengaged") || a.effects?.some?.((e) => !e.disabled && e.getFlag?.(MODULE_ID, "generic") === "disengage")) return;
  const d = canvas.dimensions;
  const pxPerFt = d.distancePixels ?? d.size / d.distance;
  const a0 = centerAt(moverDoc, from);
  const a1 = centerAt(moverDoc, to);
  const moverDisp = moverDoc.disposition;
  const inCombat = (t) => game.combat?.combatants?.some((c) => c.tokenId === t.id);

  for (const reactor of canvas.tokens.placeables) {
    if (reactor === mover || !reactor.actor || reactor.document.hidden) continue;
    const rd = reactor.document.disposition;
    if (!rd || !moverDisp || Math.sign(rd) === Math.sign(moverDisp)) continue; // only enemies
    if (!inCombat(reactor) || !reactionAvailable(reactor.actor)) continue;
    const weapons = opportunityWeapons(reactor.actor);
    if (!weapons.length) continue;
    const reach = Math.max(...weapons.map(reachFt));
    const r = { x: reactor.center.x, y: reactor.center.y, size: Math.max(reactor.document.width ?? 1, reactor.document.height ?? 1) };
    const before = tokenDistanceFt(a0, r, pxPerFt, d.distance);
    const after = tokenDistanceFt(a1, r, pxPerFt, d.distance);
    if (before <= reach + 0.01 && after > reach + 0.01) {
      const owner = ownerOf(reactor.actor);
      if (!owner) continue;
      request(owner.id, "opportunityPrompt", {
        reactorUuid: reactor.document.uuid, moverUuid: moverDoc.uuid,
        weapons: weapons.map((w) => ({ id: w.id, name: w.name })),
      }, (setting("promptTimeout") || 30) * 1000);
    }
  }
}

/** Runs on the reactor owner's client. */
export async function handleOpportunityPrompt({ reactorUuid, moverUuid, weapons }) {
  const reactorDoc = await fromUuid(reactorUuid);
  const moverDoc = await fromUuid(moverUuid);
  const reactor = reactorDoc?.object;
  const mover = moverDoc?.object;
  if (!reactor?.actor || !mover) return null;
  const { ok, choice } = await wowConfirm({
    title: "Opportunity attack!",
    text: `${mover.name} is leaving ${reactor.name}'s reach. Make an opportunity attack?`,
    detail: "This uses your reaction for the round.",
    choices: weapons.map((w) => ({ value: w.id, label: w.name })),
    yes: "Attack",
    no: "Let them go",
  });
  if (!ok) return { used: false };
  const item = reactor.actor.items.get(choice ?? weapons[0]?.id);
  if (!item) return { used: false };
  await markReactionUsed(reactor.actor);
  const { castItem } = await import("./cast.js");
  await castItem(item, { token: reactor, presetTargets: [mover], auto: true });
  return { used: true };
}
