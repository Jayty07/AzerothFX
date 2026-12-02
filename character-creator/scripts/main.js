/**
 * Azeroth Character Creator — entry point.
 */
import { CharacterCreator, MODULE_ID, onSocket } from "./app.js";
import { ArtConfig, invalidateArt, loadArt } from "./art.js";
import { registerMusicSettings, music } from "./music.js";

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
  game.settings.register(MODULE_ID, "artFolder", {
    name: "Art folder",
    hint: "A folder of faction, class and species images you have the right to use (for example art from a book you own, uploaded to your asset library), named after each one: horde.webp, warrior.webp, death-knight.png, elf.jpg. factions/, classes/ and species/ subfolders work too.",
    scope: "world", config: true, type: String, default: "", filePicker: "folder",
    onChange: () => { invalidateArt(); if (instance?.rendered) instance.render(); },
  });
  game.settings.register(MODULE_ID, "artMap", { scope: "world", config: false, type: Object, default: {}, onChange: () => { invalidateArt(); if (instance?.rendered) instance.render(); } });
  game.settings.registerMenu(MODULE_ID, "artMenu", {
    name: "Faction, class & species art", label: "Choose faction, class & species art", hint: "Pick an image for each faction, class and species, or see what the art folder matched.",
    icon: "fa-solid fa-image", type: ArtConfig, restricted: true,
  });
  registerMusicSettings();
  game.settings.register(MODULE_ID, "showSplash", { name: "Show the title screen", hint: "Open the character creator on a title screen, with Continue and Create New Character.", scope: "client", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "splashMotion", {
    name: "Title screen motion",
    hint: "Automatic plays the full animation, or Gentle when your computer asks for reduced motion. Gentle keeps the flames, embers, smoke, banners and clouds moving but leaves out the camera movement and lightning flashes. Still shows a single frame.",
    scope: "client", config: true, type: String, default: "auto",
    choices: { auto: "Automatic", full: "Full animation", gentle: "Gentle", still: "Still picture" },
    onChange: () => { if (instance?.rendered) instance.render(); },
  });
  game.settings.register(MODULE_ID, "splashArt", { name: "Title screen picture", hint: "Your own background picture for the title screen (use art you have the right to use). Leave empty for the built-in night sky.", scope: "world", config: true, type: String, default: "", filePicker: "image", onChange: () => { if (instance?.rendered) instance.render(); } });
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
  game.modules.get(MODULE_ID).api = { open: openCreator, CharacterCreator, loadArt, ArtConfig, music };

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
