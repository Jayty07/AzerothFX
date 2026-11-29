/**
 * Azeroth Combat — the standard actions every creature can take
 * (Dodge, Dash, Disengage, Help, Hide, Search, Ready, Grapple, Shove, Stand Up, Study, Influence, Use an Object).
 *
 * Self-targeted actions always show the player's own token highlighted and ask
 * "…on yourself?" before anything happens.
 */
import { MODULE_ID, playSound, stopSound } from "./sounds.js";
import { wowConfirm, esc } from "./ui.js";
import { Stance } from "./stance.js";
import { TargetingSession } from "./targeting.js";
import { requestSave } from "./automation.js";
import { request, activeGM } from "./socket.js";
import { tokenFor } from "./cast.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const GOLD = "#ffd100";

/* Effect lifetimes:
 *   "turnEnd"   — removed when the actor's turn ends (Dash, Disengage)
 *   "turnStart" — removed when the actor's next turn starts (Dodge, Ready, Help) */
export const GENERIC_ACTIONS = [
  { id: "dodge", name: "Dodge", icon: "fa-solid fa-shield-halved", color: "#3fc7eb", self: true, cost: "Action",
    text: "Until the start of your next turn, attack rolls against you have disadvantage and you make Dexterity saving throws with advantage (lost if you are incapacitated or your speed is 0)." },
  { id: "dash", name: "Dash", icon: "fa-solid fa-person-running", color: "#fff468", self: true, cost: "Action",
    text: "For the rest of this turn your speed is doubled." },
  { id: "disengage", name: "Disengage", icon: "fa-solid fa-person-walking-arrow-right", color: "#aad372", self: true, cost: "Action",
    text: "For the rest of this turn your movement doesn't provoke opportunity attacks." },
  { id: "hide", name: "Hide", icon: "fa-solid fa-user-ninja", color: "#8788ee", self: true, cost: "Action",
    text: "Make a Dexterity (Stealth) check while heavily obscured or behind cover. On a 15 or higher you are hidden until you're found or make noise." },
  { id: "search", name: "Search", icon: "fa-solid fa-magnifying-glass", color: "#c69b6d", self: true, cost: "Action",
    text: "Make a Wisdom check to spot something: Perception, Insight, Medicine or Survival." },
  { id: "study", name: "Study", icon: "fa-solid fa-book-open-reader", color: "#3fc7eb", self: true, cost: "Action",
    text: "Make an Intelligence check to recall or work something out: Arcana, History, Investigation, Nature or Religion." },
  { id: "ready", name: "Ready", icon: "fa-solid fa-hourglass-half", color: "#ff7c0a", self: true, cost: "Action",
    text: "Choose a trigger and a response. When the trigger happens before your next turn, you can take the response with your reaction." },
  { id: "help", name: "Help", icon: "fa-solid fa-handshake-angle", color: "#33937f", self: false, cost: "Action", rangeFt: 5, affects: "creature",
    text: "Pick a creature within 5 feet. Its next ability check or attack roll before your next turn has advantage." },
  { id: "grapple", name: "Grapple", icon: "fa-solid fa-hand-fist", color: "#c41e3a", self: false, cost: "Attack", rangeFt: 5, affects: "enemy",
    text: "Unarmed strike: a creature within reach, no more than one size larger than you, makes a Strength or Dexterity save (DC 8 + your Strength modifier + proficiency bonus) or is grappled." },
  { id: "shove", name: "Shove", icon: "fa-solid fa-hand", color: "#c41e3a", self: false, cost: "Attack", rangeFt: 5, affects: "enemy",
    text: "Unarmed strike: a creature within reach, no more than one size larger than you, makes a Strength or Dexterity save (same DC) or is pushed 5 feet or knocked prone." },
  { id: "influence", name: "Influence", icon: "fa-solid fa-comments", color: "#f48cba", self: true, cost: "Action",
    text: "Make a Charisma check to sway a creature: Deception, Intimidation, Performance or Persuasion (or Wisdom (Animal Handling) for a beast)." },
  { id: "object", name: "Use an Object", icon: "fa-solid fa-hand-sparkles", color: "#e6cc80", self: true, cost: "Action",
    text: "Interact with a second object, or use an object that needs your action (a lever, a potion you hand to someone, a device)." },
  { id: "stand", name: "Stand Up", icon: "fa-solid fa-person-arrow-up-from-line", color: "#ffffff", self: true, cost: "Half your speed", needsStatus: "prone",
    text: "Spend half your movement to stand up from prone." },
];

const SKILLS = {
  search: [["prc", "Perception"], ["ins", "Insight"], ["med", "Medicine"], ["sur", "Survival"]],
  study: [["inv", "Investigation"], ["arc", "Arcana"], ["his", "History"], ["nat", "Nature"], ["rel", "Religion"]],
  influence: [["per", "Persuasion"], ["dec", "Deception"], ["itm", "Intimidation"], ["prf", "Performance"], ["ani", "Animal Handling"]],
};

export function availableActions(actor) {
  return GENERIC_ACTIONS.filter((a) => !a.needsStatus || actor?.statuses?.has?.(a.needsStatus));
}

/* ---------------------------- helpers ---------------------------- */

const hasStatus = (id) => !!CONFIG.statusEffects?.find?.((s) => s.id === id);

async function addEffect(actor, action, { status, changes = [], lasts = "turnStart", extra = {} } = {}) {
  const data = {
    name: action.name,
    img: CONFIG.statusEffects?.find?.((s) => s.id === status)?.img ?? "icons/svg/aura.svg",
    origin: actor.uuid,
    statuses: status && hasStatus(status) ? [status] : [],
    changes,
    duration: { rounds: 1, startRound: game.combat?.round, startTurn: game.combat?.turn },
    description: action.text,
    flags: { [MODULE_ID]: { generic: action.id, lasts, ...extra } },
  };
  // replace an older copy of the same action
  const old = actor.effects.filter((e) => e.getFlag(MODULE_ID, "generic") === action.id).map((e) => e.id);
  if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
  return actor.createEmbeddedDocuments("ActiveEffect", [data]);
}

async function chat(actor, action, body) {
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="azc-log"><div class="azc-log-head"><span class="azc-log-icon" style="--c:${action.color}"><i class="${action.icon}"></i></span><span>${esc(action.name)}</span></div><div class="azc-log-body">${body}</div></div>`,
  });
}

async function rollSkill(actor, skill) {
  if (typeof actor.rollSkill !== "function") return null;
  let r;
  try { r = await actor.rollSkill({ skill }, { configure: false }, {}); }
  catch { r = await actor.rollSkill(skill, { fastForward: true }); }
  return Array.isArray(r) ? r[0] : r;
}

function abilityMod(actor, key) { return Number(actor.system?.abilities?.[key]?.mod ?? 0); }
function saveBonus(actor, key) {
  const s = actor.system?.abilities?.[key]?.save;
  return Number(typeof s === "object" ? s?.value : s ?? abilityMod(actor, key));
}

/** The better of Strength and Dexterity saves (the target picks; this picks the best for them). */
export function bestGrappleSave(actor) {
  return saveBonus(actor, "dex") > saveBonus(actor, "str") ? "dex" : "str";
}

export function grappleDC(actor) {
  return 8 + abilityMod(actor, "str") + Number(actor.system?.attributes?.prof ?? 2);
}

/* ---------------------------- the flow ---------------------------- */

/**
 * Take a generic action. Self actions: stance glow on the token → "…on yourself?" → effect.
 * Targeted actions: targeting session (within 5 ft) → confirm targets → resolve.
 */
export async function takeAction(actionId, actor) {
  const action = GENERIC_ACTIONS.find((a) => a.id === actionId);
  if (!action || !actor) return null;
  const token = tokenFor(actor);
  if (!token) { ui.notifications.warn(`Azeroth Combat: put ${actor.name}'s token on the scene first.`); return null; }

  const stance = setting("stance") ? new Stance(token, { kind: "spell", color: action.color, weapons: [] }) : null;
  let snd = null;
  let target = null;
  document.body.classList.add("azc-casting");
  try {
    await stance?.start();
    snd = await playSound("ready-spell", { loop: true });
    if (action.self) {
      const choices = SKILLS[action.id]?.map(([value, label]) => ({ value, label })) ?? null;
      const answer = await wowConfirm({
        title: action.name,
        faIcon: action.icon,
        text: `${action.name} on yourself?`,
        detail: `${action.cost} · Target: ${token.name} (you). ${action.text}`,
        yes: action.name,
        no: "Cancel",
        color: action.color,
        choices,
      });
      const ok = typeof answer === "object" ? answer.ok : answer;
      if (!ok) { playSound("cancel"); return null; }
      action._choice = typeof answer === "object" ? answer.choice : null;
    } else {
      const req = {
        mode: "targets", kind: "feature", rangeFt: action.rangeFt ?? 5, longFt: null, count: 1, any: false,
        affects: action.affects ?? "creature", area: null, units: "ft",
        banner: `Select 1 ${action.affects === "enemy" ? "enemy" : "creature"} within ${action.rangeFt ?? 5} ft`,
        summary: `${action.cost} · within ${action.rangeFt ?? 5} ft`,
      };
      const res = await new TargetingSession({ token, item: { name: action.name, img: null }, req, color: action.color }).run();
      if (!res.confirmed || !res.targets?.length) return null;
      target = res.targets[0];
    }
  } finally {
    stance?.end();
    stopSound(snd);
    document.body.classList.remove("azc-casting");
  }
  playSound("confirm");
  return RESOLVE[action.id]?.(actor, action, { token, target, choice: action._choice });
}

const RESOLVE = {
  async dodge(actor, action) {
    await addEffect(actor, action, { status: "dodging", lasts: "turnStart" });
    return chat(actor, action, `<b>${esc(actor.name)}</b> takes the Dodge action. Attacks against them have disadvantage until their next turn.`);
  },
  async dash(actor, action) {
    const mv = actor.system?.attributes?.movement ?? {};
    const changes = ["walk", "fly", "swim", "climb", "burrow"].filter((k) => Number(mv[k]) > 0)
      .map((k) => ({ key: `system.attributes.movement.${k}`, mode: CONST.ACTIVE_EFFECT_MODES.MULTIPLY, value: "2" }));
    await addEffect(actor, action, { status: "dashing", changes, lasts: "turnEnd" });
    return chat(actor, action, `<b>${esc(actor.name)}</b> dashes: speed ${Number(mv.walk) ? `${mv.walk * 2} ft` : "doubled"} this turn.`);
  },
  async disengage(actor, action) {
    await addEffect(actor, action, { status: "disengaged", lasts: "turnEnd" });
    return chat(actor, action, `<b>${esc(actor.name)}</b> disengages. Their movement won't provoke opportunity attacks this turn.`);
  },
  async hide(actor, action) {
    const roll = await rollSkill(actor, "ste");
    const total = roll?.total ?? null;
    if (total != null && total >= 15) await addEffect(actor, action, { status: "hiding", lasts: "manual", extra: { dc: total } });
    return chat(actor, action, total == null ? `<b>${esc(actor.name)}</b> tries to hide.`
      : total >= 15 ? `<b>${esc(actor.name)}</b> is <span class="azc-ok">hidden</span> (Stealth ${total}). Creatures need a Perception of ${total} or higher to find them.`
      : `<b>${esc(actor.name)}</b> <span class="azc-bad">fails to hide</span> (Stealth ${total}).`);
  },
  async search(actor, action, { choice }) { return skillAction(actor, action, choice ?? "prc"); },
  async study(actor, action, { choice }) { return skillAction(actor, action, choice ?? "inv"); },
  async influence(actor, action, { choice }) { return skillAction(actor, action, choice ?? "per"); },
  async ready(actor, action) {
    const trigger = await promptText(action, "What's the trigger, and what will you do?", "When the orc steps through the door, I attack it.");
    await addEffect(actor, action, { lasts: "turnStart", extra: { trigger } });
    return chat(actor, action, `<b>${esc(actor.name)}</b> readies an action${trigger ? `: <i>${esc(trigger)}</i>` : "."} It uses their reaction when the trigger happens.`);
  },
  async object(actor, action) {
    const what = await promptText(action, "Which object, and what do you do with it?", "I pull the lever by the portcullis.");
    return chat(actor, action, `<b>${esc(actor.name)}</b> uses an object${what ? `: <i>${esc(what)}</i>` : "."}`);
  },
  async stand(actor, action) {
    if (actor.statuses?.has("prone")) await actor.toggleStatusEffect("prone", { active: false });
    return chat(actor, action, `<b>${esc(actor.name)}</b> stands up (half their movement).`);
  },
  async help(actor, action, { target }) {
    const ta = target?.actor;
    if (!ta) return null;
    if (ta.isOwner) await addEffect(ta, { ...action, name: `Helped by ${actor.name}` }, { lasts: "turnStart", extra: { helper: actor.uuid } });
    return chat(actor, action, `<b>${esc(actor.name)}</b> helps <b>${esc(target.name)}</b>: their next ability check or attack roll before ${esc(actor.name)}'s next turn has advantage.`);
  },
  async grapple(actor, action, { target }) { return contest(actor, action, target, "grapple"); },
  async shove(actor, action, { target }) { return contest(actor, action, target, "shove"); },
};

async function skillAction(actor, action, skill) {
  const label = Object.values(SKILLS).flat().find(([k]) => k === skill)?.[1] ?? skill;
  const roll = await rollSkill(actor, skill);
  return chat(actor, action, `<b>${esc(actor.name)}</b> takes the ${esc(action.name)} action: ${esc(label)}${roll ? ` <span class="azc-num">${roll.total}</span>` : ""}.`);
}

async function promptText(action, question, placeholder) {
  const answer = await wowConfirm({ title: action.name, faIcon: action.icon, text: question, input: placeholder, yes: "OK", no: null, color: action.color });
  return typeof answer === "object" ? answer.input ?? "" : "";
}

async function contest(actor, action, target, kind) {
  const ta = target?.actor;
  if (!ta) return null;
  const dc = grappleDC(actor);
  const ability = bestGrappleSave(ta);
  const save = await requestSave(target, ability, dc, action.name);
  const success = !!save?.success;
  const abil = ability === "dex" ? "Dexterity" : "Strength";
  let outcome;
  if (success) outcome = `<span class="azc-ok">resists</span>`;
  else if (kind === "grapple") {
    await setStatus(target, "grappled", true);
    outcome = `<span class="azc-bad">is grappled</span>`;
  } else {
    const answer = await wowConfirm({
      title: "Shove", faIcon: action.icon, text: `${target.name} failed the save. Push or knock down?`,
      choices: [{ value: "prone", label: "Knock prone" }, { value: "push", label: "Push 5 feet away" }], yes: "Do it", no: null, color: action.color,
    });
    const choice = typeof answer === "object" ? answer.choice : "prone";
    if (choice === "push") { await pushToken(target, actor, 5); outcome = `<span class="azc-bad">is pushed 5 feet</span>`; }
    else { await setStatus(target, "prone", true); outcome = `<span class="azc-bad">is knocked prone</span>`; }
  }
  return chat(actor, action, `<b>${esc(actor.name)}</b> tries to ${kind} <b>${esc(target.name)}</b>: ${abil} save ${save?.total ?? "—"} vs DC ${dc}, and ${esc(target.name)} ${outcome}.`);
}

/** Toggle a status on any token: directly if we own it, otherwise through the GM. */
export async function setStatus(token, status, active) {
  const actor = token?.actor;
  if (!actor) return;
  if (actor.isOwner) return actor.toggleStatusEffect(status, { active });
  const gm = activeGM();
  if (gm) return request(gm.id, "setStatus", { actorUuid: actor.uuid, status, active }, 10000);
}

/** Push a token straight away from another, by feet (GM moves it when needed). */
export async function pushToken(token, from, feet) {
  const src = tokenFor(from);
  const d = canvas.dimensions;
  const dx = token.center.x - (src?.center.x ?? token.center.x);
  const dy = token.center.y - (src?.center.y ?? token.center.y - 1);
  const len = Math.hypot(dx, dy) || 1;
  const px = (feet / d.distance) * d.size;
  let x = token.document.x + (dx / len) * px;
  let y = token.document.y + (dy / len) * px;
  const snapped = canvas.grid.getSnappedPoint?.({ x, y }, { mode: CONST.GRID_SNAPPING_MODES?.TOP_LEFT_VERTEX ?? 0 }) ?? { x, y };
  const update = { x: snapped.x, y: snapped.y };
  if (token.document.isOwner) return token.document.update(update, { [`${MODULE_ID}.noOpportunity`]: true });
  const gm = activeGM();
  if (gm) return request(gm.id, "moveToken", { tokenUuid: token.document.uuid, ...update }, 10000);
}

/* --------------------------- expiry (GM) -------------------------- */

/** Removes generic-action effects when their lifetime ends. Runs on the active GM. */
export async function expireGenericEffects(combat, prevCombatantId) {
  const current = combat.combatant?.actor;
  const previous = prevCombatantId ? combat.combatants.get(prevCombatantId)?.actor : null;
  const remove = async (actor, lasts) => {
    if (!actor) return;
    const ids = actor.effects.filter((e) => e.getFlag(MODULE_ID, "lasts") === lasts).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  };
  await remove(previous, "turnEnd");
  await remove(current, "turnStart");
  // "Helped by X" ends when the helper's turn starts
  if (current) {
    for (const t of canvas.tokens?.placeables ?? []) {
      const a = t.actor;
      const ids = a?.effects.filter((e) => e.getFlag(MODULE_ID, "helper") === current.uuid).map((e) => e.id) ?? [];
      if (ids.length) await a.deleteEmbeddedDocuments("ActiveEffect", ids);
    }
  }
}

export function isDodging(actor) {
  return !!actor?.statuses?.has?.("dodging") || !!actor?.effects?.some?.((e) => !e.disabled && e.getFlag?.(MODULE_ID, "generic") === "dodge");
}
export function isDisengaged(actor) {
  return !!actor?.statuses?.has?.("disengaged") || !!actor?.effects?.some?.((e) => !e.disabled && e.getFlag?.(MODULE_ID, "generic") === "disengage");
}
