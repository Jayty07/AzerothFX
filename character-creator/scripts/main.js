/**
 * Azeroth Character Creator — entry point.
 */
import { CharacterCreator, MODULE_ID, onSocket } from "./app.js";

let instance = null;
export function openCreator(options = {}) {
  if (instance?.rendered) {
    instance.bringToFront?.();
    return instance;
  }
  instance = new CharacterCreator(options);
  instance.render(true);
  return instance;
}

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "autoOpen", {
    name: "Open the creator for players without a character",
    hint: "When a player with no assigned character joins, open the Azeroth Character Creator for them.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });
});

Hooks.once("ready", () => {
  game.socket.on(`module.${MODULE_ID}`, onSocket);
  game.modules.get(MODULE_ID).api = { open: openCreator, CharacterCreator };

  if (!game.user.isGM && !game.user.character && game.settings.get(MODULE_ID, "autoOpen")) {
    setTimeout(() => openCreator(), 1500);
  }
});

/* A button at the top of the Actors sidebar. */
Hooks.on("renderActorDirectory", (app, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".azeroth-cc-open")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "azeroth-cc-open";
  button.innerHTML = '<i class="fa-solid fa-dragon"></i> Azeroth Character Creator';
  button.addEventListener("click", (event) => {
    event.preventDefault();
    openCreator();
  });
  const actions = root.querySelector(".header-actions") ?? root.querySelector(".directory-header");
  if (actions) actions.appendChild(button);
  else root.prepend(button);
});
