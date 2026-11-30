/**
 * Azeroth Combat — automatic resolution.
 *   attack: roll vs each target's AC → on a hit, offer on-hit reactions, roll and apply damage
 *   save:   roll damage once → each target's owner rolls the save vs the DC → full, half or none
 *   damage: roll and apply to every target
 *   heal:   roll healing and apply to every target (or yourself)
 * Then offers on-damage reactions and posts a WoW-style combat log to chat.
 */
import { MODULE_ID } from "./sounds.js";
import { request, activeGM, ownerOf } from "./socket.js";
import { offerReactions } from "./reactions.js";
import { chooseAttacks, rollAttackWith, choiceNote, helpEffects, attackSituation } from "./attack-prompt.js";
import { applyActivityEffects } from "./effects.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const ABILITY = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

export function acOf(actor) {
  return Number(actor?.system?.attributes?.ac?.value ?? 10);
}

/** DamageRoll[] → plain damage descriptions (serializable). */
export function toDamages(rolls) {
  return (rolls ?? []).map((r) => ({
    value: Math.max(0, Math.floor(r.total ?? 0)),
    type: r.options?.type ?? r.options?.types?.[0] ?? "bludgeoning",
    properties: Array.from(r.options?.properties ?? []),
  }));
}
const sumDamage = (d) => d.reduce((t, x) => t + x.value, 0);

/** Apply damage (or healing) to a token's actor; routed to the GM when we don't own it. */
export async function applyDamage(token, damages, multiplier = 1) {
  const actor = token?.actor;
  if (!actor || !damages?.length || multiplier === 0) return null;
  if (actor.isOwner) return applyLocal(actor, damages, multiplier);
  const gm = activeGM();
  if (!gm) { ui.notifications.warn("Azeroth Combat: a GM must be online to apply damage to that target."); return null; }
  return request(gm.id, "applyDamage", { actorUuid: actor.uuid, damages, multiplier }, 15000);
}

export async function applyLocal(actor, damages, multiplier = 1) {
  const list = damages.map((d) => ({ value: d.value, type: d.type, properties: new Set(d.properties ?? []) }));
  const before = actor.system?.attributes?.hp?.value;
  await actor.applyDamage(list, { multiplier });
  return { before, after: actor.system?.attributes?.hp?.value };
}

/** Roll a save for a target: its owning player rolls it (with a prompt), else the GM rolls it. */
export async function requestSave(token, ability, dc, sourceName) {
  const actor = token?.actor;
  if (!actor) return null;
  const owner = ownerOf(actor);
  const data = { actorUuid: actor.uuid, ability, dc, sourceName };
  if (!owner) return null;
  return request(owner.id, "rollSave", data, setting("promptTimeout") * 1000 || 30000);
}

/** Runs on the owner's client. */
export async function rollSaveLocal({ actorUuid, ability, dc, sourceName }, { prompt } = {}) {
  const actor = await fromUuid(actorUuid);
  if (!actor) return null;
  if (prompt) await prompt(actor);
  let roll;
  if (typeof actor.rollSavingThrow === "function") {
    const r = await actor.rollSavingThrow({ ability, target: dc }, { configure: false }, {});
    roll = Array.isArray(r) ? r[0] : r;
  } else {
    roll = await actor.rollAbilitySave(ability, { fastForward: true, targetValue: dc });
  }
  return roll ? { total: roll.total, success: roll.total >= dc } : null;
}

async function rollDamageFor(activity, { crit } = {}) {
  if (typeof activity.rollDamage !== "function") return [];
  const rolls = await activity.rollDamage({ isCritical: !!crit }, { configure: false }, {});
  return toDamages(Array.isArray(rolls) ? rolls : rolls ? [rolls] : []);
}

function setOnlyTarget(token) {
  for (const t of Array.from(game.user.targets)) if (t !== token) t.setTarget(false, { releaseOthers: false });
  if (token && !token.isTargeted) token.setTarget(true, { releaseOthers: false });
}

/**
 * Resolve an activity against targets. ctx: { token, item, activity, req, targets, skipUse, longRange: Set<tokenId> }
 */
export async function resolveActivity(ctx) {
  const { token, item, activity, req } = ctx;
  const targets = (ctx.targets ?? []).filter((t) => t?.actor);
  const log = [];

  // ask how to roll each attack before anything is spent, so Cancel costs nothing
  let choices = null;
  const melee = (activity.attack?.type?.value ?? "melee") === "melee";
  if (activity.type === "attack" && setting("automate") && targets.length) {
    choices = await chooseAttacks({ attacker: token, targets, item, melee, longRange: ctx.longRange });
    if (!choices) return null;
  }

  if (!ctx.skipUse) {
    const used = await activity.use({ create: { measuredTemplate: false } }, {}, {});
    if (used === undefined || used === false) return null; // cancelled (e.g. the slot dialog)
  }
  if (!setting("automate")) return null;

  const attacker = token;
  const outcomes = [];
  switch (activity.type) {
    case "attack": {
      const perTarget = (req?.count ?? 1) > 1 || targets.length > 1;
      let shared = null;
      for (const target of targets) {
        if (perTarget) setOnlyTarget(target);
        const choice = choices?.get(target.id) ?? { mode: attackSituation({ attacker, target, melee, longRange: ctx.longRange?.has(target.id) }).mode, bonus: "" };
        const atk = perTarget || !shared ? await rollAttackWith(activity, choice) : shared;
        shared ??= atk;
        if (!atk) continue;
        // the Help action is used up by this attack
        if (choice.mode === "advantage") {
          const help = helpEffects(token?.actor).map((e) => e.id);
          if (help.length) await token.actor.deleteEmbeddedDocuments("ActiveEffect", help).catch(() => {});
        }
        let ac = acOf(target.actor);
        let hit = atk.crit || (!atk.fumble && atk.total >= ac);
        let multiplier = 1;
        const entry = { target: target.name, roll: atk.total, ac, crit: atk.crit, fumble: atk.fumble };
        const note = choiceNote(choice);
        if (note) entry.note = note;

        if (hit && setting("reactions") && !atk.crit) {
          const r = await offerReactions("hit", { target, attacker, item, attackTotal: atk.total });
          const add = (t) => { entry.note = entry.note ? `${entry.note}; ${t}` : t; };
          if (r?.acBonus) { ac += r.acBonus; hit = atk.total >= ac; entry.ac = ac; add(`${r.name ?? "Reaction"}: +${r.acBonus} AC`); }
          if (r?.halve) { multiplier = 0.5; add(`${r.name ?? "Reaction"}: damage halved`); }
        }
        entry.hit = hit;
        outcomes.push({ token: target, outcome: hit ? "hit" : "miss", entry });
        if (hit && setting("autoDamage")) {
          const dmg = await rollDamageFor(activity, { crit: atk.crit });
          entry.damage = Math.floor(sumDamage(dmg) * multiplier);
          entry.types = [...new Set(dmg.map((d) => d.type))];
          if (setting("autoApply")) await applyDamage(target, dmg, multiplier);
          if (setting("reactions") && entry.damage > 0) offerReactions("damaged", { target, attacker, item });
        }
        log.push(entry);
      }
      if (perTarget) for (const t of targets) if (!t.isTargeted) t.setTarget(true, { releaseOthers: false });
      break;
    }
    case "save": {
      const abilities = Array.from(activity.save?.ability ?? []);
      const ability = abilities[0] ?? activity.save?.ability ?? "dex";
      const dc = Number(activity.save?.dc?.value ?? activity.save?.dc ?? 10);
      const onSave = activity.damage?.onSave ?? "half";
      const dmg = activity.damage?.parts?.length && setting("autoDamage") ? await rollDamageFor(activity) : [];
      for (const target of targets) {
        const save = await requestSave(target, ability, dc, item.name);
        const success = !!save?.success;
        const multiplier = success ? (onSave === "full" ? 1 : onSave === "half" ? 0.5 : 0) : 1;
        const entry = { target: target.name, save: save?.total ?? "—", dc, ability: ABILITY[ability] ?? ability, success, hit: !success };
        outcomes.push({ token: target, outcome: success ? "saved" : "failed", entry });
        if (dmg.length) {
          entry.damage = Math.floor(sumDamage(dmg) * multiplier);
          entry.types = [...new Set(dmg.map((d) => d.type))];
          if (setting("autoApply") && multiplier > 0) await applyDamage(target, dmg, multiplier);
          if (setting("reactions") && entry.damage > 0) offerReactions("damaged", { target, attacker, item });
        }
        log.push(entry);
      }
      break;
    }
    case "damage": {
      if (!setting("autoDamage")) break;
      const dmg = await rollDamageFor(activity);
      for (const target of targets) {
        const entry = { target: target.name, hit: true, damage: sumDamage(dmg), types: [...new Set(dmg.map((d) => d.type))] };
        outcomes.push({ token: target, outcome: "affected", entry });
        if (setting("autoApply")) await applyDamage(target, dmg, 1);
        if (setting("reactions") && entry.damage > 0) offerReactions("damaged", { target, attacker, item });
        log.push(entry);
      }
      break;
    }
    case "heal": {
      const heal = await rollDamageFor(activity);
      const list = targets.length ? targets : token ? [token] : [];
      for (const target of list) {
        const healing = heal.map((d) => ({ ...d, type: d.type === "temphp" ? "temphp" : "healing" }));
        if (setting("autoApply")) await applyDamage(target, healing, 1);
        const entry = { target: target.name, heal: sumDamage(healing), temp: healing.some((d) => d.type === "temphp") };
        outcomes.push({ token: target, outcome: "affected", entry });
        log.push(entry);
      }
      break;
    }
    case "utility": {
      // buffs and other uses: the effects go on every target (or the user)
      const list = targets.length ? targets : token ? [token] : [];
      for (const target of list) outcomes.push({ token: target, outcome: "affected", entry: { target: target.name, used: true } });
      break;
    }
    default:
      return null;
  }

  // buffs and debuffs from the activity
  const applied = await applyActivityEffects({ activity, item, token, outcomes });
  for (const o of outcomes) {
    const names = applied.get(o.token.id);
    if (!names?.length) continue;
    o.entry.effects = names;
    if (!log.includes(o.entry)) log.push(o.entry);
  }
  if (log.length && setting("combatLog")) await postLog(item, activity, attacker, log);
  return log;
}

/* ------------------------------ combat log ---------------------------- */

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function postLog(item, activity, token, log) {
  const gains = (e) => (e.effects?.length ? ` <span class="azc-log-gains">${e.used ? "" : "and "}gains ${e.effects.map((n) => `<span class="azc-fx-name${n.debuff ? " debuff" : ""}">${esc(n.name ?? n)}</span>`).join(", ")}</span>` : "");
  const lines = log.map((e) => {
    if (e.used) return `<li><b>${esc(e.target)}</b>${gains(e)}.</li>`;
    if (e.heal != null) return `<li class="azc-log-heal"><b>${esc(e.target)}</b> is healed for <span class="azc-num">${e.heal}</span>${e.temp ? " temporary hit points" : ""}${gains(e)}.</li>`;
    if (e.save != null) {
      const res = e.success ? `<span class="azc-ok">saves</span>` : `<span class="azc-bad">fails</span>`;
      const dmg = e.damage != null ? ` and takes <span class="azc-num">${e.damage}</span> ${esc(e.types?.join("/") ?? "")} damage` : "";
      return `<li><b>${esc(e.target)}</b> ${res} (${esc(e.ability)} ${e.save} vs DC ${e.dc})${dmg}${gains(e)}.</li>`;
    }
    const outcome = e.crit ? `<span class="azc-crit">CRITICAL HIT</span>` : e.hit ? `<span class="azc-ok">hits</span>` : e.fumble ? `<span class="azc-bad">fumbles</span>` : `<span class="azc-bad">misses</span>`;
    const vs = e.roll != null ? ` (${e.roll} vs AC ${e.ac})` : "";
    const dmg = e.damage != null ? ` for <span class="azc-num">${e.damage}</span> ${esc(e.types?.join("/") ?? "")} damage` : "";
    return `<li>${outcome} <b>${esc(e.target)}</b>${vs}${dmg}${gains(e)}.${e.note ? ` <i>${esc(e.note)}</i>` : ""}</li>`;
  }).join("");
  const content = `<div class="azc-log"><div class="azc-log-head"><img src="${esc(item.img)}" alt=""><span>${esc(item.name)}</span></div><ul>${lines}</ul></div>`;
  return ChatMessage.create({ content, speaker: ChatMessage.getSpeaker({ token: token?.document, actor: item.actor }) });
}
