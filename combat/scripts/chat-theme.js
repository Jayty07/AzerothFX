/**
 * Azeroth Combat — World of Warcraft chat theme.
 * Toggles a body class (the styles live in styles/chat.css) and colors each speaker's name by
 * their WoW class, with WoW's chat colors for whispers, emotes and out-of-character talk.
 */
const CLASS_COLORS = {
  warrior: "#C69B6D", paladin: "#F48CBA", hunter: "#AAD372", rogue: "#FFF468", priest: "#FFFFFF",
  shadowpriest: "#FFFFFF", deathknight: "#C41E3A", shaman: "#0070DD", mage: "#3FC7EB", warlock: "#8788EE",
  monk: "#00FF98", druid: "#FF7C0A", demonhunter: "#A330C9", evoker: "#33937F",
};
// the D&D class a character plays as, when no WoW class is set
const DND_COLORS = {
  fighter: "#C69B6D", barbarian: "#C69B6D", paladin: "#F48CBA", ranger: "#AAD372", rogue: "#FFF468", cleric: "#FFFFFF",
  wizard: "#3FC7EB", sorcerer: "#33937F", warlock: "#8788EE", monk: "#00FF98", druid: "#FF7C0A", bard: "#FF7C0A", artificer: "#C69B6D",
};

/** A speaker's class color, or null. */
export function classColor(actor) {
  if (!actor) return null;
  const wow = actor.getFlag?.("azeroth-character-creator", "classKey") ?? actor.getFlag?.("azeroth-fx", "profile");
  if (wow) {
    const c = CLASS_COLORS[String(wow).toLowerCase().replace(/[^a-z]/g, "")];
    if (c) return c;
  }
  const cls = actor.items?.find?.((i) => i.type === "class");
  return cls ? DND_COLORS[String(cls.system?.identifier ?? cls.name).toLowerCase()] ?? null : null;
}

/** "whisper" | "emote" | "ooc" | "roll" | "ic" for a chat message. */
export function messageKind(message) {
  if (message?.whisper?.length) return "whisper";
  const style = message?.style ?? message?.type;
  const S = CONST.CHAT_MESSAGE_STYLES ?? CONST.CHAT_MESSAGE_TYPES ?? {};
  if (style === S.EMOTE) return "emote";
  if (style === S.OOC) return "ooc";
  if (message?.isRoll || message?.rolls?.length) return "roll";
  return "ic";
}

let hooked = false;

function decorate(message, html) {
  const el = html instanceof HTMLElement ? html : html?.[0];
  if (!el) return;
  el.classList.add(`azc-msg-${messageKind(message)}`);
  const actor = message.speakerActor ?? (message.speaker?.actor ? game.actors?.get(message.speaker.actor) : null);
  const color = classColor(actor);
  if (color) el.style.setProperty("--azc-name", color);
}

export function applyChatTheme(on) {
  document.body.classList.toggle("azc-wow-chat", !!on);
  if (hooked) return;
  hooked = true;
  Hooks.on("renderChatMessageHTML", decorate); // v13+
  Hooks.on("renderChatMessage", decorate); // v12
  // messages already on screen
  for (const li of document.querySelectorAll("#chat-log .chat-message, .chat-log .chat-message")) {
    const msg = game.messages?.get(li.dataset.messageId);
    if (msg) decorate(msg, li);
  }
}
