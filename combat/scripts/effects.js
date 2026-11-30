/**
 * Azeroth Combat — buffs and debuffs from abilities: putting them on, taking them off.
 *
 * On:  after an automated attack, save, heal or use, the activity's effects go on the right creatures
 *      (hit targets; failed saves, or saved ones too when the effect says so; everyone for heals and buffs).
 *      Each copy records who cast it, when, and how it ends.
 * Off, mechanically (runs on the active GM):
 *      - rounds/turns: at the start of the turn where the duration runs out ("1 minute" = 10 rounds)
 *      - seconds: when world time passes the end (outside combat, or when time is advanced)
 *      - "until the start/end of your next turn": at that turn of the caster
 *      - "until the end of its next turn": at the end of the affected creature's turn
 *      - "save ends": at the end of each of the affected creature's turns it rolls the save; success ends it
 *      - concentration: when the caster stops concentrating on that spell
 * Off, manually: right-click an icon on the buff bar (with a confirmation).
 */
import { MODULE_ID } from "./sounds.js";
import { request, activeGM, isActiveGM } from "./socket.js";
import { requestSave } from "./automation.js";
import { esc, wowConfirm } from "./ui.js";
import { playSound } from "./sounds.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const F = (e, k) => e?.getFlag?.(MODULE_ID, k) ?? e?.flags?.[MODULE_ID]?.[k];
const IMPORTER = "azeroth-importer";
const roundTime = () => Number(CONFIG.time?.roundTime ?? 6) || 6;

export const DEBUFF_STATUSES = new Set([
  "blinded", "charmed", "deafened", "frightened", "grappled", "incapacitated", "paralyzed", "petrified", "poisoned",
  "prone", "restrained", "stunned", "unconscious", "exhaustion", "bleeding", "burning", "cursed", "diseased", "silenced", "surprised", "dying",
]);

/** How an effect ends (from our flag, an importer flag, or nothing special). */
export function expiryOf(e) {
  return F(e, "expires") ?? e?.flags?.[IMPORTER]?.expires ?? null;
}

/* ------------------------------------------------------------------ */
/* putting effects on                                                  */
/* ------------------------------------------------------------------ */

/** The item effects an activity applies: [{ effect, onSave }]. */
export function activityEffects(activity, item) {
  const list = [];
  for (const ref of activity?.effects ?? []) {
    const effect = ref.effect ?? item?.effects?.get?.(ref._id);
    if (effect && !effect.transfer) list.push({ effect, onSave: !!ref.onSave });
  }
  // older items: one activity and loose (non-passive) effects on the item
  if (!list.length && item?.effects?.size && (item.system?.activities?.size ?? 1) <= 1) {
    for (const effect of item.effects) if (!effect.transfer && !effect.disabled) list.push({ effect, onSave: false });
  }
  return list;
}

/** Which effects go on a creature, given what happened to it. outcome: "hit" | "miss" | "failed" | "saved" | "affected". */
export function effectsFor(list, outcome) {
  if (outcome === "miss") return [];
  if (outcome === "saved") return list.filter((x) => x.onSave);
  return list;
}

/** A buff or a debuff? Conditions, an explicit flag, penalties, or a hostile caster make it a debuff. */
export function isDebuff(e, bearer) {
  const kind = F(e, "kind") ?? e?.flags?.[IMPORTER]?.kind;
  if (kind) return kind === "debuff";
  const statuses = e?.statuses instanceof Set ? [...e.statuses] : e?.statuses ?? [];
  if (statuses.some((s) => DEBUFF_STATUSES.has(s))) return true;
  if ((e?.changes ?? []).some((c) => /^-\s*\d/.test(String(c.value ?? "").trim()) && c.mode !== 5)) return true;
  const src = F(e, "sourceDisposition");
  const mine = bearer?.getActiveTokens?.()?.[0]?.document?.disposition;
  return src != null && mine != null && src !== 0 && mine !== 0 && src !== mine;
}

/** The copy of an item effect that goes on a creature. */
export function effectData(effect, { item, activity, caster, casterToken, expires }) {
  const data = typeof effect.toObject === "function" ? effect.toObject() : foundry.utils.deepClone(effect);
  delete data._id;
  const combat = game.combat?.started ? game.combat : null;
  data.origin = item?.uuid ?? data.origin;
  data.transfer = false;
  data.disabled = false;
  data.duration = {
    ...(data.duration ?? {}),
    startTime: game.time?.worldTime ?? 0,
    startRound: combat ? combat.round : null,
    startTurn: combat ? combat.turn : null,
    combat: combat?.id ?? null,
  };
  const how = expires ?? expiryOf(effect);
  data.flags ??= {};
  data.flags[MODULE_ID] = {
    ...(data.flags[MODULE_ID] ?? {}),
    applied: true,
    source: caster?.uuid ?? null,
    sourceName: caster?.name ?? "",
    sourceDisposition: casterToken?.document?.disposition ?? null,
    item: item?.uuid ?? null,
    itemName: item?.name ?? "",
    concentration: item?.requiresConcentration || item?.system?.properties?.has?.("concentration") ? item?.uuid : null,
    ...(how ? { expires: how } : {}),
  };
  if (how === "saveEnds") {
    const imp = effect.flags?.[IMPORTER]?.save ?? {};
    const abilities = Array.from(activity?.save?.ability ?? []);
    data.flags[MODULE_ID].save = {
      ability: imp.ability ?? abilities[0] ?? "wis",
      dc: Number(imp.dc ?? activity?.save?.dc?.value ?? activity?.save?.dc ?? 10) || 10,
    };
  }
  return data;
}

/** Create effects on an actor, through the GM when we don't own it. Resolves to the new effects' uuids. */
export async function createEffects(actor, list) {
  if (!actor || !list.length) return [];
  if (actor.isOwner) return createLocal(actor, list);
  const gm = activeGM();
  if (!gm) { ui.notifications.warn("Azeroth Combat: a GM must be online to put effects on that creature."); return []; }
  return (await request(gm.id, "createEffects", { actorUuid: actor.uuid, effects: list }, 15000)) ?? [];
}

export async function createLocal(actor, list) {
  // a fresh cast replaces the same effect from the same caster
  const old = actor.effects.filter((e) => list.some((d) => F(e, "applied") && F(e, "item") === d.flags?.[MODULE_ID]?.item && e.name === d.name)).map((e) => e.id);
  if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
  const made = await actor.createEmbeddedDocuments("ActiveEffect", list);
  return made.map((e) => e.uuid);
}

/** Link effects to the caster's concentration on this item, so dnd5e ends them with it too. */
async function linkConcentration(caster, item, uuids) {
  if (!uuids.length || !caster) return;
  const conc = [...(caster.concentration?.effects ?? [])].find((e) => {
    const it = e.getFlag?.("dnd5e", "item");
    return it?.uuid === item.uuid || it?.id === item.id;
  });
  if (!conc?.addDependent) return;
  try {
    const docs = (await Promise.all(uuids.map((u) => fromUuid(u)))).filter(Boolean);
    if (docs.length) await conc.addDependent(...docs);
  } catch (err) { console.warn(`${MODULE_ID} | concentration link failed`, err); }
}

/**
 * Apply an activity's effects after it resolved.
 * outcomes: [{ token, outcome }]. Returns Map(tokenId → [{ name, debuff }]).
 */
export async function applyActivityEffects({ activity, item, token, outcomes }) {
  const applied = new Map();
  if (setting("autoEffects") === false) return applied;
  const list = activityEffects(activity, item);
  if (!list.length) return applied;
  const caster = token?.actor ?? item?.actor;
  const linked = [];
  for (const { token: target, outcome } of outcomes) {
    const actor = target?.actor;
    const chosen = effectsFor(list, outcome);
    if (!actor || !chosen.length) continue;
    const data = chosen.map((x) => effectData(x.effect, { item, activity, caster, casterToken: token }));
    const uuids = await createEffects(actor, data);
    linked.push(...uuids.filter((_, i) => data[i]?.flags?.[MODULE_ID]?.concentration));
    applied.set(target.id, data.map((d) => ({ name: d.name, debuff: isDebuff(d, actor) })));
  }
  await linkConcentration(caster, item, linked);
  return applied;
}

/* ------------------------------------------------------------------ */
/* taking effects off (active GM)                                      */
/* ------------------------------------------------------------------ */

const after = (a, b) => a.round > b.round || (a.round === b.round && a.turn > b.turn);
const atOrAfter = (a, b) => a.round > b.round || (a.round === b.round && a.turn >= b.turn);
const startOf = (e) => ({ round: e.duration?.startRound ?? 0, turn: e.duration?.startTurn ?? 0 });

/** Effects this module manages: applied by it, or any temporary effect with a duration on an actor. */
function managed(e) {
  if (!e || e.disabled || F(e, "generic")) return false;
  if (e.parent?.documentName !== "Actor") return false; // passive item effects
  if (F(e, "applied") || expiryOf(e)) return true;
  const d = e.duration ?? {};
  return !!(d.rounds || d.turns || d.seconds);
}

/** When a duration-based effect ends, in combat terms: { round, turn } or null. */
export function combatEnd(e, combat) {
  const d = e.duration ?? {};
  if (d.startRound == null || !combat) return null;
  let rounds = Number(d.rounds) || 0;
  const turns = Number(d.turns) || 0;
  if (!rounds && !turns && d.seconds) rounds = Math.ceil(Number(d.seconds) / roundTime());
  if (!rounds && !turns) return null;
  const n = Math.max(combat.turns?.length ?? 1, 1);
  let turn = (d.startTurn ?? 0) + turns;
  let round = d.startRound + rounds + Math.floor(turn / n);
  turn %= n;
  return { round, turn };
}

/** Seconds of game time an effect lasts outside combat (null = no time limit). */
export function timeLimit(e) {
  const d = e.duration ?? {};
  if (d.seconds) return Number(d.seconds);
  if (d.rounds || d.turns) return (Number(d.rounds) || 0) * roundTime() + (Number(d.turns) ? roundTime() : 0);
  if (["turnStartSource", "turnEndSource", "turnStartTarget", "turnEndTarget", "turnEnd"].includes(expiryOf(e))) return roundTime();
  return null;
}

/** Remove effects and say so in chat. */
async function expire(actor, effects, why) {
  if (!effects.length) return;
  const ids = effects.map((e) => e.id).filter((id) => actor.effects.has(id));
  if (!ids.length) return;
  await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  if (setting("combatLog") === false) return;
  const names = effects.map((e) => `<span class="azc-fx-name ${isDebuff(e, actor) ? "debuff" : "buff"}">${esc(e.name)}</span>`).join(", ");
  ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="azc-log azc-log-fade"><div class="azc-log-body">${names} fade${effects.length === 1 ? "s" : ""} from <b>${esc(actor.name)}</b>${why ? ` <i>(${esc(why)})</i>` : ""}.</div></div>`,
    whisper: actor.hasPlayerOwner ? undefined : ChatMessage.getWhisperRecipients?.("GM")?.map((u) => u.id),
  });
}

function actorsInPlay(combat) {
  const map = new Map();
  for (const c of combat?.combatants ?? []) if (c.actor) map.set(c.actor.uuid, c.actor);
  for (const t of canvas?.tokens?.placeables ?? []) if (t.actor) map.set(t.actor.uuid, t.actor);
  for (const a of game.actors ?? []) if (a.hasPlayerOwner) map.set(a.uuid, a);
  return [...map.values()];
}

/**
 * Turn change. prev = { actorUuid, round, turn } of the turn that just ended; the combat holds the new one.
 */
export async function onTurnChange(combat, prev) {
  if (!isActiveGM() || !combat?.started) return;
  const now = { round: combat.round, turn: combat.turn };
  const current = combat.combatant?.actor?.uuid ?? null;
  const ended = prev?.actorUuid ?? null;
  const endedAt = prev ? { round: prev.round, turn: prev.turn } : null;

  for (const actor of actorsInPlay(combat)) {
    const done = [], saves = [];
    for (const e of actor.effects.filter(managed)) {
      const how = expiryOf(e);
      const start = startOf(e);
      const src = F(e, "source");
      if (how === "turnStartSource" && src && current === src && after(now, start)) { done.push(e); continue; }
      if (how === "turnEndSource" && src && ended === src && endedAt && after(endedAt, start)) { done.push(e); continue; }
      if (how === "turnEnd" && src && ended === src && endedAt && atOrAfter(endedAt, start)) { done.push(e); continue; }
      if (how === "turnStartTarget" && current === actor.uuid && after(now, start)) { done.push(e); continue; }
      if (how === "turnEndTarget" && ended === actor.uuid && endedAt && after(endedAt, start)) { done.push(e); continue; }
      if (how === "saveEnds" && ended === actor.uuid && endedAt && after(endedAt, start)) saves.push(e);
      const end = e.duration?.combat === combat.id || e.duration?.combat == null ? combatEnd(e, combat) : null;
      if (end && atOrAfter(now, end)) done.push(e);
    }
    await expire(actor, done, "duration ended");
    for (const e of saves) await saveToEnd(actor, e);
  }
}

/** "Save ends": the affected creature rolls; a success removes the effect. */
async function saveToEnd(actor, e) {
  const save = F(e, "save") ?? {};
  const token = actor.getActiveTokens?.()?.[0];
  if (!token) return;
  const res = await requestSave(token, save.ability ?? "wis", Number(save.dc) || 10, `${e.name} (save to end it)`);
  if (res?.success) await expire(actor, [e], `saved, ${res.total} vs DC ${save.dc}`);
  else if (res && setting("combatLog") !== false) {
    ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="azc-log"><div class="azc-log-body"><b>${esc(actor.name)}</b> fails to shake off <span class="azc-fx-name debuff">${esc(e.name)}</span> (${res.total} vs DC ${save.dc}).</div></div>` });
  }
}

/** World time moved (time advanced, rests, or combat rounds). */
export async function onWorldTime() {
  if (!isActiveGM()) return;
  const now = game.time.worldTime;
  for (const actor of actorsInPlay(game.combat)) {
    const done = actor.effects.filter(managed).filter((e) => {
      const limit = timeLimit(e);
      if (limit == null) return false;
      // inside a running combat the turn tracker decides, unless time jumped well past the end
      const inCombat = game.combat?.started && e.duration?.combat === game.combat.id;
      const slack = inCombat ? roundTime() : 0;
      return now >= (e.duration?.startTime ?? now) + limit + slack;
    });
    await expire(actor, done, "time ran out");
  }
}

/** Concentration ended: remove everything that depended on it, even if dnd5e couldn't. */
export async function onEffectDeleted(effect) {
  if (!isActiveGM()) return;
  const actor = effect.parent;
  if (actor?.documentName !== "Actor") return;
  const isConc = effect.statuses?.has?.("concentrating") || effect.getFlag?.("dnd5e", "item");
  if (!isConc) return;
  const itemUuid = effect.getFlag?.("dnd5e", "item")?.uuid;
  const still = new Set([...(actor.concentration?.effects ?? [])].map((e) => e.getFlag?.("dnd5e", "item")?.uuid).filter(Boolean));
  for (const a of actorsInPlay(game.combat)) {
    const gone = a.effects.filter((e) => {
      const c = F(e, "concentration");
      return c && F(e, "source") === actor.uuid && (itemUuid ? c === itemUuid : !still.has(c));
    });
    await expire(a, gone, "concentration ended");
  }
}

/** Combat ended: effects measured in turns of that combat end with it, unless they have time left. */
export async function onCombatEnd(combat) {
  if (!isActiveGM()) return;
  for (const actor of actorsInPlay(combat)) {
    const done = actor.effects.filter(managed).filter((e) => {
      const how = expiryOf(e);
      return ["turnStartSource", "turnEndSource", "turnStartTarget", "turnEndTarget", "turnEnd", "saveEnds"].includes(how) && e.duration?.combat === combat.id && !e.duration?.seconds;
    });
    await expire(actor, done, "combat ended");
  }
}

/* ------------------------------------------------------------------ */
/* time left, for the bar                                              */
/* ------------------------------------------------------------------ */

const fmtTime = (s) => (s >= 3600 ? `${Math.ceil(s / 3600)}h` : s >= 60 ? `${Math.ceil(s / 60)}m` : `${Math.max(0, Math.ceil(s))}s`);

/** { short, long } describing when an effect ends. */
export function timeLeft(e, actor) {
  const how = expiryOf(e);
  const src = F(e, "sourceName") || "the caster";
  const self = F(e, "source") === actor?.uuid;
  const who = self ? "your" : `${src}'s`;
  const longs = {
    turnStartSource: `Until the start of ${who} next turn`,
    turnEndSource: `Until the end of ${who} next turn`,
    turnStartTarget: "Until the start of your next turn",
    turnEndTarget: "Until the end of your next turn",
    turnEnd: self ? "Until the end of this turn" : `Until the end of ${src}'s turn`,
  };
  if (longs[how]) return { short: "turn", long: longs[how] };
  const parts = [];
  let short = "";
  const combat = game.combat?.started ? game.combat : null;
  const end = combat ? combatEnd(e, combat) : null;
  if (end) {
    const left = Math.max(end.round - combat.round, 0);
    short = left >= 1 ? `${left}r` : "<1r";
    parts.push(left >= 1 ? `${left} round${left === 1 ? "" : "s"} left` : "Ends this round");
  } else {
    const limit = timeLimit(e);
    if (limit != null) {
      const left = (e.duration?.startTime ?? game.time.worldTime) + limit - game.time.worldTime;
      short = fmtTime(left);
      parts.push(`${fmtTime(left)} left`);
    }
  }
  if (how === "saveEnds") { short ||= "save"; const s = F(e, "save") ?? {}; parts.push(`Ends on a successful ${String(s.ability ?? "").toUpperCase()} save (DC ${s.dc}) at the end of your turn`); }
  if (F(e, "concentration")) { short ||= "conc"; parts.push(`Lasts while ${self ? "you concentrate" : `${src} concentrates`}`); }
  if (!parts.length) parts.push("Until removed");
  return { short, long: parts.join(". ") };
}

/* ------------------------------------------------------------------ */
/* manual removal                                                      */
/* ------------------------------------------------------------------ */

/** May this user take this effect off this actor by hand? */
export function canRemove(effect, actor) {
  if (game.user.isGM) return true;
  if (!actor?.isOwner) return false;
  if (!isDebuff(effect, actor)) return true;
  return (setting("manualRemove") ?? "owners") === "owners";
}

/** Ask, then remove. */
export async function removeByHand(effect, actor) {
  if (!canRemove(effect, actor)) {
    ui.notifications.info(`Only the GM can remove ${effect.name}.`);
    return false;
  }
  const debuff = isDebuff(effect, actor);
  const ok = await wowConfirm({
    title: debuff ? "Remove debuff" : "Cancel aura",
    icon: effect.img,
    text: `Remove ${effect.name} from ${actor.name}?`,
    detail: F(effect, "concentration") && F(effect, "source") === actor.uuid ? "Other creatures keep their copies until the caster's concentration ends." : timeLeft(effect, actor).long,
    yes: "Remove",
    no: "Keep",
  });
  if (!ok) { playSound("cancel"); return false; }
  playSound("unselect");
  if (actor.isOwner) await actor.deleteEmbeddedDocuments("ActiveEffect", [effect.id]);
  else await request(activeGM()?.id, "deleteEffect", { uuid: effect.uuid }, 10000);
  if (setting("combatLog") !== false) {
    ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="azc-log azc-log-fade"><div class="azc-log-body"><span class="azc-fx-name ${debuff ? "debuff" : "buff"}">${esc(effect.name)}</span> was removed from <b>${esc(actor.name)}</b> by ${esc(game.user.name)}.</div></div>` });
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* the buff bar                                                        */
/* ------------------------------------------------------------------ */

/** Effects shown on the bar: the actor's own (not passive item) effects that have a duration, a status, or were applied by an ability. */
export function shownEffects(actor) {
  return (actor?.effects?.contents ?? [...(actor?.effects ?? [])]).filter((e) => {
    if (e.disabled || e.isSuppressed) return false;
    const d = e.duration ?? {};
    const statuses = e.statuses?.size ?? e.statuses?.length ?? 0;
    return F(e, "applied") || F(e, "generic") || expiryOf(e) || d.rounds || d.turns || d.seconds || statuses;
  });
}

const plain = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export class BuffBar {
  constructor(getActor) {
    this.getActor = getActor;
    this.el = document.createElement("div");
    this.el.id = "azc-buffs";
    this.el.className = "azc-buffs";
    document.body.appendChild(this.el);
    this.el.addEventListener("contextmenu", (ev) => this._onRemove(ev));
    this.el.addEventListener("dblclick", (ev) => this._onRemove(ev));
    this.render();
  }

  _onRemove(ev) {
    const icon = ev.target.closest(".azc-buff");
    if (!icon) return;
    ev.preventDefault();
    const actor = this.getActor();
    const effect = actor?.effects?.get(icon.dataset.id);
    if (effect) removeByHand(effect, actor);
  }

  render() {
    if (setting("buffBar") === false) { this.el.hidden = true; return; }
    const actor = this.getActor();
    const list = actor ? shownEffects(actor) : [];
    this.el.hidden = !list.length;
    if (!list.length) { this.el.innerHTML = ""; return; }
    const icon = (e) => {
      const debuff = isDebuff(e, actor);
      const t = timeLeft(e, actor);
      const src = F(e, "sourceName");
      const desc = plain(e.description).slice(0, 220);
      const tip = `<div class="azc-buff-tip"><b class="${debuff ? "debuff" : "buff"}">${esc(e.name)}</b>${desc ? `<p>${esc(desc)}${desc.length >= 220 ? "…" : ""}</p>` : ""}${src ? `<p class="src">From ${esc(src)}${F(e, "itemName") && F(e, "itemName") !== e.name ? ` (${esc(F(e, "itemName"))})` : ""}</p>` : ""}<p class="time">${esc(t.long)}</p><p class="hint">${canRemove(e, actor) ? "Right-click to remove" : "Only the GM can remove this"}</p></div>`;
      return `<div class="azc-buff ${debuff ? "debuff" : "buff"}" data-id="${e.id}" data-tooltip="${esc(tip)}" data-tooltip-direction="DOWN">
        <img src="${esc(e.img ?? "icons/svg/aura.svg")}" alt="">${t.short ? `<span class="azc-buff-time">${esc(t.short)}</span>` : ""}</div>`;
    };
    const buffs = list.filter((e) => !isDebuff(e, actor));
    const debuffs = list.filter((e) => isDebuff(e, actor));
    this.el.innerHTML = `
      ${buffs.length ? `<div class="azc-buff-row">${buffs.map(icon).join("")}</div>` : ""}
      ${debuffs.length ? `<div class="azc-buff-row debuffs">${debuffs.map(icon).join("")}</div>` : ""}`;
  }
}
