/**
 * Azeroth Character Creator — the Foundry window (ApplicationV2).
 */
import { STEPS, CLASSES } from "./data.js";
import { ArenaDirector, plansFor, playOnBattlefield } from "./demo.js";
import { loadArt } from "./art.js";
import { renderApp, defaultState, validate, buildBiography, detailsFields, selectedOrigin } from "./render.js";

export const MODULE_ID = "azeroth-character-creator";
const { ApplicationV2 } = foundry.applications.api;

const draftKey = () => `${MODULE_ID}.draft.${game.user?.id ?? "anon"}`;
function loadDraft() {
  try {
    const raw = localStorage.getItem(draftKey());
    return raw ? { ...defaultState(), ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}
function saveDraft(state) {
  try {
    localStorage.setItem(draftKey(), JSON.stringify(state));
  } catch {
    /* storage full or blocked */
  }
}

export class CharacterCreator extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "azeroth-character-creator",
    classes: ["azeroth-cc"],
    tag: "div",
    window: { title: "Azeroth Character Creator", icon: "fa-solid fa-dragon", resizable: true },
    position: { width: 1180, height: 780 },
    actions: {
      goto: CharacterCreator.onGoto,
      next: CharacterCreator.onNext,
      back: CharacterCreator.onBack,
      pick: CharacterCreator.onPick,
      showcase: CharacterCreator.onShowcase,
      create: CharacterCreator.onCreate,
      reset: CharacterCreator.onReset,
    },
  };

  constructor(options = {}) {
    super(options);
    this.draft = loadDraft() ?? defaultState();
    // a saved draft may point at a step that no longer exists (e.g. the removed "In practice" section)
    if (!STEPS.some((st) => st.id === this.draft.step)) this.draft.step = "faction";
    if (options.actor) this.draft.options.mode = options.actor.id;
    this._arenaTimer = null;
    this._bound = false;
  }

  /* ------------------------------ rendering ------------------------------ */

  async _renderHTML() {
    const owned = game.actors.filter((a) => a.type === "character" && a.isOwner).map((a) => ({ id: a.id, name: a.name }));
    const afx = !!game.modules.get("azeroth-fx")?.active && typeof game.modules.get("azeroth-fx")?.api?.showcase === "function";
    let art = null;
    try { art = await loadArt(); } catch (e) { console.warn("azeroth-character-creator | couldn't load art", e); }
    return renderApp(this.draft, { afx, ownedActors: owned, art });
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    if (!this._bound) {
      // one listener for every input; the content is re-rendered on each step
      const handler = (event) => this._onInput(event);
      this.element.addEventListener("input", handler);
      this.element.addEventListener("change", handler);
      this._bound = true;
    }
    this._startArena();
    this.element.querySelector(".acc-main")?.scrollTo?.(0, 0);
  }

  _onClose(options) {
    this._stopArena();
    super._onClose?.(options);
  }

  _onInput(event) {
    const el = event.target;
    const name = el?.name;
    if (!name) return;
    const value = el.type === "checkbox" ? el.checked : el.value;
    const path = name.split(".");
    let node = this.draft;
    for (let i = 0; i < path.length - 1; i++) {
      node[path[i]] ??= {};
      if (typeof node[path[i]] !== "object") node[path[i]] = {};
      node = node[path[i]];
    }
    node[path.at(-1)] = value;
    saveDraft(this.draft);
    // changing the species option can change faction warnings; re-render on change only
    if (event.type === "change" && (name === "speciesOption" || name === "options.mode")) this.render();
  }

  /* ------------------------------- arena -------------------------------- */

  _startArena() {
    this._stopArena();
    const arena = this.element.querySelector(".acc-arena");
    if (!arena || !this.draft.classKey) return;
    const plans = plansFor(this.draft.classKey, this.draft.spec);
    const items = [...this.element.querySelectorAll(".acc-beats li")];
    this._director = new ArenaDirector(this.element, plans, {
      onBeat: (n) => items.forEach((li, k) => {
        li.classList.toggle("active", k === n);
        li.classList.remove("pressed");
        if (k === n) { void li.offsetWidth; li.classList.add("pressed"); }
      }),
    });
    items.forEach((li, k) => li.addEventListener("click", () => this._director?.jump(k)));
    this._director.start();
  }

  _stopArena() {
    this._director?.stop();
    this._director = null;
  }

  /* ------------------------------- actions ------------------------------ */

  static onGoto(event, target) {
    this.draft.step = target.dataset.step;
    saveDraft(this.draft);
    this.render();
  }

  static onNext() {
    const idx = STEPS.findIndex((s) => s.id === this.draft.step);
    this.draft.step = STEPS[Math.min(idx + 1, STEPS.length - 1)].id;
    saveDraft(this.draft);
    this.render();
  }

  static onBack() {
    const idx = STEPS.findIndex((s) => s.id === this.draft.step);
    this.draft.step = STEPS[Math.max(idx - 1, 0)].id;
    saveDraft(this.draft);
    this.render();
  }

  static onPick(event, target) {
    const { field, value } = target.dataset;
    if (target.getAttribute("aria-disabled") === "true") {
      ui.notifications.warn("That class is only available to dracthyr in D&D: World of Warcraft.");
      return;
    }
    this.draft[field] = value;
    if (field === "species") this.draft.speciesOption = "";
    if (field === "classKey") this.draft.spec = CLASSES[value]?.specs?.[0] ?? null;
    saveDraft(this.draft);
    this.render();
  }

  static async onShowcase() {
    const afx = game.modules.get("azeroth-fx");
    const combat = game.modules.get("azeroth-combat");
    if (!afx?.active && !combat?.active) return ui.notifications.warn("Azeroth FX isn't active.");
    if (!canvas?.ready) return ui.notifications.warn("Open a scene first, then watch the showcase.");
    const plans = plansFor(this.draft.classKey, this.draft.spec);
    await this.minimize();
    const hint = canvas.tokens?.controlled?.length ? "" : " Tip: select a token (and target another) to watch it on them.";
    ui.notifications.info(`Showing ${CLASSES[this.draft.classKey].label} in combat. Only you can see this.${hint}`);
    try { await playOnBattlefield(plans); }
    finally { setTimeout(() => this.maximize(), combat?.active ? 600 : plans.length * 1700 + 1200); }
  }

  static async onReset() {
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Start over?" },
      content: "<p>Clear every choice and answer in this creator?</p>",
    });
    if (!ok) return;
    this.draft = defaultState();
    saveDraft(this.draft);
    this.render();
  }

  static async onCreate() {
    const problems = validate(this.draft);
    if (problems.length) {
      ui.notifications.warn(problems[0][1]);
      this.draft.step = problems[0][0];
      return this.render();
    }
    const payload = buildPayload(this.draft);
    const mode = this.draft.options.mode;

    try {
      let actor;
      if (mode && mode !== "new") {
        actor = game.actors.get(mode);
        if (!actor?.isOwner) throw new Error("You don't own that character.");
        await actor.update({ name: payload.name, "prototypeToken.name": payload.name, system: payload.system, [`flags.${MODULE_ID}`]: payload.flags[MODULE_ID] });
        if (this.draft.options.journal) await createDossier(payload, actor, game.user.id);
      } else if (game.user.can("ACTOR_CREATE")) {
        actor = await Actor.create({ ...payload, ownership: { default: 0, [game.user.id]: 3 } });
        if (this.draft.options.journal) await createDossier(payload, actor, game.user.id);
        if (this.draft.options.assign && !game.user.isGM) await game.user.update({ character: actor.id }).catch(() => {});
      } else {
        actor = await requestFromGM(payload, this.draft.options);
      }
      if (!actor) return;
      ui.notifications.info(`${payload.name} has entered Azeroth.`);
      localStorage.removeItem(draftKey());
      this.close();
      actor.sheet?.render(true);
    } catch (err) {
      console.error(`${MODULE_ID} |`, err);
      ui.notifications.error(`Couldn't save the character: ${err.message}`);
    }
  }
}

/* ------------------------------ saving ------------------------------- */

export function buildPayload(state) {
  const name = String(state.identity.name).trim();
  const details = detailsFields(state);
  const origin = selectedOrigin(state);
  return {
    name,
    type: "character",
    prototypeToken: { name, actorLink: true },
    system: {
      details: {
        biography: { value: buildBiography(state) },
        ...details,
      },
    },
    flags: {
      [MODULE_ID]: {
        version: 1,
        faction: state.faction,
        species: state.species,
        speciesOption: state.speciesOption,
        classKey: state.classKey,
        spec: state.spec,
        origin: origin?.id,
        customOrigin: state.origin === "custom" ? state.customOrigin : null,
        tie: state.customTie || state.tie,
        identity: state.identity,
        answers: state.answers,
      },
      // tell Azeroth FX which class theme to use
      "azeroth-fx": state.classKey ? { profile: state.classKey === "priest" && state.spec === "Shadow" ? "shadowPriest" : state.classKey } : {},
    },
  };
}

export async function createDossier(payload, actor, userId) {
  return JournalEntry.create({
    name: `Dossier: ${payload.name}`,
    ownership: { default: 0, [userId]: 3 },
    pages: [{ name: payload.name, type: "text", text: { content: payload.system.details.biography.value, format: 1 } }],
    flags: { [MODULE_ID]: { actorId: actor?.id } },
  });
}

/* Players without "Create New Actors" permission ask an online GM to create it. */
const pending = new Map();
export function requestFromGM(payload, options) {
  const gm = game.users.activeGM ?? game.users.find((u) => u.isGM && u.active);
  if (!gm) {
    ui.notifications.error("A GM needs to be online to create your character. Your answers are saved; try again later.");
    return Promise.resolve(null);
  }
  const requestId = foundry.utils.randomID();
  game.socket.emit(`module.${MODULE_ID}`, { type: "create", requestId, userId: game.user.id, payload, options });
  ui.notifications.info("Sending your character to the GM…");
  return new Promise((resolve) => {
    pending.set(requestId, resolve);
    setTimeout(() => {
      if (pending.has(requestId)) {
        pending.delete(requestId);
        ui.notifications.error("The GM didn't respond. Your answers are saved; try again.");
        resolve(null);
      }
    }, 20000);
  });
}

export function onSocket(message) {
  if (!message) return;
  if (message.type === "created" && message.userId === game.user.id) {
    const resolve = pending.get(message.requestId);
    pending.delete(message.requestId);
    resolve?.(message.actorId ? game.actors.get(message.actorId) : null);
    return;
  }
  if (message.type === "create") {
    const isActiveGM = game.user.isGM && (game.users.activeGM ? game.users.activeGM.isSelf : true);
    if (!isActiveGM) return;
    handleCreateRequest(message);
  }
}

async function handleCreateRequest({ requestId, userId, payload, options }) {
  let actorId = null;
  try {
    const actor = await Actor.create({ ...payload, ownership: { default: 0, [userId]: 3 } });
    actorId = actor?.id ?? null;
    if (options?.journal) await createDossier(payload, actor, userId);
    if (options?.assign && actor) await game.users.get(userId)?.update({ character: actor.id });
    ui.notifications.info(`Azeroth Character Creator: created ${payload.name} for ${game.users.get(userId)?.name}.`);
  } catch (err) {
    console.error(`${MODULE_ID} | GM create failed`, err);
  }
  game.socket.emit(`module.${MODULE_ID}`, { type: "created", requestId, userId, actorId });
}
