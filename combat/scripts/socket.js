/**
 * Azeroth Combat — request/reply messaging between clients.
 * Players can't change enemy actors, and saves should be rolled by whoever owns
 * the target, so work is routed to the right user and the answer comes back.
 */
import { MODULE_ID } from "./sounds.js";

const handlers = {};
const pending = new Map();
const CHANNEL = `module.${MODULE_ID}`;

export function onRequest(type, fn) {
  handlers[type] = fn;
}

export function initSocket() {
  game.socket.on(CHANNEL, async (msg) => {
    if (!msg || msg.to !== game.user.id) return;
    if (msg.kind === "reply") {
      const resolve = pending.get(msg.id);
      if (resolve) { pending.delete(msg.id); resolve(msg.result); }
      return;
    }
    let result = null;
    try { result = await handlers[msg.type]?.(msg.data, msg.from); }
    catch (e) { console.error(`${MODULE_ID} | ${msg.type} failed`, e); }
    game.socket.emit(CHANNEL, { kind: "reply", id: msg.id, to: msg.from, result });
  });
}

/** Ask a user to run a handler; resolves with its result, or null on timeout. */
export function request(userId, type, data, timeout = 30000) {
  if (!userId || userId === game.user.id) return Promise.resolve().then(() => handlers[type]?.(data, game.user.id));
  const id = foundry.utils.randomID();
  game.socket.emit(CHANNEL, { kind: "req", id, type, data, to: userId, from: game.user.id });
  return new Promise((resolve) => {
    pending.set(id, resolve);
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); resolve(null); } }, timeout);
  });
}

export function activeGM() {
  return game.users.activeGM ?? game.users.find((u) => u.isGM && u.active) ?? null;
}

export function isActiveGM() {
  const gm = activeGM();
  return !!gm && gm.id === game.user.id;
}

/** The user who should decide for an actor: an active player who owns it, else the active GM. */
export function ownerOf(actor) {
  const players = game.users.filter((u) => u.active && !u.isGM && actor?.testUserPermission?.(u, "OWNER"));
  return players.find((u) => u.character?.id === actor?.id) ?? players[0] ?? activeGM();
}
