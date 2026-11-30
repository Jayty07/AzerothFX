/**
 * Azeroth FX — WoW class animations and sounds for dnd5e, played with Sequencer.
 */
import { PROFILES } from "./recipes.js";
import { MODULE_ID, detectProfile, schoolFor, classifyAttack } from "./classify.js";
import { registerAuraHooks, refreshAll, refresh, statusList, clearToken, preview, StatusAuraConfig, injectAuraStyles, STYLES, PRESETS } from "./auras.js";
import { onAttackRoll, onActivityUse, test, resolve, recipe, showcase } from "./play.js";

/** Sound categories. Each becomes a setting with an audio file picker. */
export const SOUND_KEYS = {
  "melee.swing": "Melee swing (weapon whoosh)",
  "melee.slashing": "Melee hit: slashing (swords, axes)",
  "melee.bludgeoning": "Melee hit: bludgeoning (maces, hammers)",
  "melee.piercing": "Melee hit: piercing (daggers, spears)",
  "melee.unarmed": "Unarmed strike (Monk)",
  "ranged.bow": "Bow release",
  "ranged.crossbow": "Crossbow release",
  "ranged.gun": "Gunshot",
  "ranged.thrown": "Thrown weapon",
  "impact.physical": "Ranged hit (arrow, bullet)",
  miss: "Miss",
  crit: "Critical hit sting",
  heal: "Healing",
  "school.fire": "Spell: fire",
  "school.frost": "Spell: frost",
  "school.arcane": "Spell: arcane",
  "school.shadow": "Spell: shadow",
  "school.void": "Spell: void (Shadow Priest)",
  "school.holy": "Spell: holy",
  "school.nature": "Spell: nature",
  "school.lightning": "Spell: lightning (Shaman)",
  "school.fel": "Spell: fel (Warlock, Demon Hunter)",
  "school.unholy": "Spell: unholy (Death Knight)",
  "school.lunar": "Spell: lunar (Druid)",
  "school.chi": "Spell: chi (Monk)",
  "school.draconic": "Spell: draconic (Evoker)",
};

Hooks.once("init", () => {
  const reg = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: true, ...data });

  reg("enabled", { name: "Enable animations and sounds", type: Boolean, default: true });
  reg("volume", { name: "Sound volume", type: Number, default: 0.6, range: { min: 0, max: 1, step: 0.05 } });
  reg("playMisses", { name: "Play miss sounds", type: Boolean, default: true });
  reg("castCircles", { name: "Spell cast circles under the caster", type: Boolean, default: true });
  reg("critShake", { name: "Screen shake on Warrior and Death Knight crits", type: Boolean, default: true });
  reg("recipeOverrides", {
    name: "Recipe overrides (JSON)",
    hint: 'Swap any animation without editing code, e.g. {"school.fel.projectile": "jb2a.eldritch_blast.green"}. Keys match scripts/recipes.js.',
    type: String,
    default: "",
  });
  // status-effect auras
  const auraChange = () => { if (canvas?.ready) refreshAll(); };
  reg("auraEngine", {
    name: "Status auras",
    hint: "Show an aura on tokens for each active status effect (poisoned, stunned, burning...). Automatic uses Token Magic FX when it's active and a built-in halo otherwise.",
    type: String, default: "auto",
    choices: { auto: "Automatic", tokenmagic: "Token Magic FX filters", native: "Built-in halo only", off: "Off" },
    onChange: auraChange,
  });
  reg("auraMarkers", { name: "Status markers (JB2A)", hint: "Adds an animated marker for some statuses: hearts for charmed, chains for restrained, runes for concentration.", type: Boolean, default: true, onChange: auraChange });
  game.settings.register(MODULE_ID, "statusAuraConfig", { scope: "world", config: false, type: Object, default: {}, onChange: auraChange });
  game.settings.registerMenu(MODULE_ID, "statusAuraMenu", {
    name: "Status auras", label: "Customize status auras", hint: "Turn auras on or off per status and pick each one's style and color.",
    icon: "fa-solid fa-circle-radiation", type: StatusAuraConfig, restricted: true,
  });

  game.settings.register(MODULE_ID, "debug", { name: "Debug logging", hint: "Log every chosen recipe to the console (F12).", scope: "client", config: true, type: Boolean, default: false });

  for (const [key, label] of Object.entries(SOUND_KEYS)) {
    reg(`sound-${key.replace(/\./g, "-")}`, {
      name: `Sound — ${label}`,
      hint: "A built-in sound is set by default. Pick any audio file (or a Sequencer database path) to replace it, or clear the box for silence.",
      type: String,
      default: `modules/${MODULE_ID}/sounds/${key.replace(/\./g, "-")}.ogg`,
      filePicker: "audio",
    });
  }
});

Hooks.once("ready", () => {
  if (game.system.id !== "dnd5e") {
    console.warn(`${MODULE_ID} | This module needs the dnd5e system.`);
    return;
  }
  injectAuraStyles();
  registerAuraHooks();

  if (!game.modules.get("sequencer")?.active && game.user.isGM) {
    ui.notifications.warn("Azeroth FX: Sequencer isn't active, so only sounds will play. Enable Sequencer (and JB2A) for the animations.");
  }

  // dnd5e 5.x and 6.x
  Hooks.on("dnd5e.rollAttack", onAttackRoll);
  // dnd5e 4.x used the V2 name; duplicates are filtered out
  Hooks.on("dnd5e.rollAttackV2", onAttackRoll);
  Hooks.on("dnd5e.postUseActivity", (activity) => onActivityUse(activity));

  game.modules.get(MODULE_ID).api = {
    test,
    showcase,
    resolve,
    recipe,
    profiles: PROFILES,
    schoolFor,
    classifyAttack,
    auras: { refresh, refreshAll, statusList, clearToken, preview, styles: STYLES, presets: PRESETS },
    getProfile: (actor) => detectProfile(actor),
    setProfile: async (actor, key) => (key === "auto" ? actor.unsetFlag(MODULE_ID, "profile") : actor.setFlag(MODULE_ID, "profile", key)),
  };
  console.log(`${MODULE_ID} | ready`);
});

/* Token HUD button: pick the WoW class theme for this token's actor. */
Hooks.on("renderTokenHUD", (hud, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  const actor = hud.object?.actor ?? hud.document?.actor;
  if (!root || !actor || !(game.user.isGM || actor.isOwner)) return;
  const column = root.querySelector(".col.left") ?? root.querySelector(".left");
  if (!column || column.querySelector(".azeroth-fx-profile")) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "control-icon azeroth-fx-profile";
  button.dataset.tooltip = `Azeroth FX class theme: ${PROFILES[detectProfile(actor)]?.label ?? "Generic"}`;
  button.innerHTML = '<i class="fa-solid fa-wand-sparkles"></i>';
  button.addEventListener("click", (event) => {
    event.preventDefault();
    chooseProfile(actor);
  });
  column.appendChild(button);
});

async function chooseProfile(actor) {
  const current = actor.getFlag(MODULE_ID, "profile") ?? "auto";
  const detected = PROFILES[detectProfile(actor, { ignoreManual: true })]?.label ?? "Generic";
  const options = [`<option value="auto" ${current === "auto" ? "selected" : ""}>Automatic (detected: ${detected})</option>`]
    .concat(Object.entries(PROFILES).map(([k, p]) => `<option value="${k}" ${current === k ? "selected" : ""}>${p.label}</option>`))
    .join("");
  const DialogV2 = foundry.applications.api.DialogV2;
  const choice = await DialogV2.wait({
    window: { title: `Class theme: ${actor.name}` },
    content: `<p>Which World of Warcraft class should this character's animations and sounds follow?</p><div class="form-group"><select name="profile">${options}</select></div>`,
    buttons: [
      { action: "save", label: "Save", default: true, callback: (event, button) => button.form.elements.profile.value },
      { action: "cancel", label: "Cancel" },
    ],
    rejectClose: false,
  });
  if (!choice || choice === "cancel") return;
  if (choice === "auto") await actor.unsetFlag(MODULE_ID, "profile");
  else await actor.setFlag(MODULE_ID, "profile", choice);
  ui.notifications.info(`Azeroth FX: ${actor.name} now uses the ${PROFILES[choice]?.label ?? "automatic"} theme.`);
}
