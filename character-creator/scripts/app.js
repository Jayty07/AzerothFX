/**
 * Azeroth Character Creator — the Foundry window (ApplicationV2).
 */
import { STEPS, CLASSES, originBackground } from "./data.js";
import { ArenaDirector, plansFor, playOnBattlefield } from "./demo.js";
import { loadArt } from "./art.js";
import { music } from "./music.js";
import { renderSplash, hasProgress } from "./splash.js";
import { SplashFX, splashMotion } from "./splash-scene.js";
import { draftFromActor, draftSnapshot, editableCharacters } from "./edit.js";
import { planSheetChanges, confirmChanges, applyChanges, mergeBiography, levelInfo, levelUpOnce, castsSpells } from "./sync.js";
import { prepareBuild, buildCharacter } from "./setup.js";
import { defaultBuild } from "./build-steps.js";
import { finalScores, suggestStandard, POINT_COST, pointsSpent, spellDetail } from "./rules.js";
import { renderApp, defaultState, validate, buildBiography, detailsFields, selectedOrigin } from "./render.js";

export const MODULE_ID = "azeroth-character-creator";
const { ApplicationV2 } = foundry.applications.api;

const draftKey = (actorId = null) => `${MODULE_ID}.draft.${game.user?.id ?? "anon"}${actorId ? `.edit.${actorId}` : ""}`;
function loadDraft(actorId = null) {
  try {
    const raw = localStorage.getItem(draftKey(actorId));
    return raw ? { ...defaultState(), ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}
function saveDraft(state) {
  try {
    localStorage.setItem(draftKey(state?.editing), JSON.stringify(state));
  } catch {
    /* storage full or blocked */
  }
}

/** Match an Origin feat name ("Magic Initiate (Druid)") to a feat item in the rules. */
function matchFeat(name, featOpts = []) {
  const n = String(name ?? "").toLowerCase();
  if (!n) return "";
  const base = n.replace(/\s*\(.*\)$/, "");
  return (featOpts.find((f) => f.name.toLowerCase() === n) ?? featOpts.find((f) => f.name.toLowerCase() === base) ?? featOpts.find((f) => f.name.toLowerCase().startsWith(base)))?.uuid ?? "";
}

/** Fill the custom background from the chosen origin (its own background). */
export function applyOriginBackground(draft, featOpts = []) {
  const origin = selectedOrigin(draft);
  const ob = originBackground(origin);
  if (!ob) return false;
  draft.build.backgroundUuid = "custom";
  draft.build.customBg = {
    name: ob.name, description: ob.description, mode: "2-1",
    abilities: [...ob.abilities], skills: [...ob.skills], tool: ob.tool,
    featUuid: matchFeat(ob.feat, featOpts), featName: ob.feat, gold: ob.gold, gear: ob.gear,
    fromOrigin: ob.originId, suggested: [...ob.abilities], edited: false,
  };
  return true;
}

/** The origin's background follows the origin until the player picks another background or edits it. */
function followsOrigin(build) {
  return !build.backgroundUuid || (build.backgroundUuid === "custom" && build.customBg?.fromOrigin && !build.customBg?.edited);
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
      ability: CharacterCreator.onAbility,
      spell: CharacterCreator.onSpell,
      spellView: CharacterCreator.onSpellView,
      originBg: CharacterCreator.onOriginBg,
      splash: CharacterCreator.onSplash,
      splashNew: CharacterCreator.onSplashNew,
      splashContinue: CharacterCreator.onSplashContinue,
      splashOptions: CharacterCreator.onSplashOptions,
      splashCredits: CharacterCreator.onSplashCredits,
      splashPick: CharacterCreator.onSplashPick,
      editActor: CharacterCreator.onEditActor,
      levelActor: CharacterCreator.onLevelActor,
      stopEdit: CharacterCreator.onStopEdit,
      splashQuit: CharacterCreator.onSplashQuit,
      musicToggle: CharacterCreator.onMusicToggle,
      customBg: CharacterCreator.onCustomBg,
      spellRec: CharacterCreator.onSpellRec,
      spellClear: CharacterCreator.onSpellClear,
      reset: CharacterCreator.onReset,
    },
  };

  constructor(options = {}) {
    super(options);
    this.draft = loadDraft() ?? defaultState();
    // a saved draft may point at a step that no longer exists (e.g. the removed "In practice" section)
    if (!STEPS.some((st) => st.id === this.draft.step)) this.draft.step = "faction";
    // drafts saved before the builder existed
    this.draft.build = foundry.utils.mergeObject(defaultBuild(), this.draft.build ?? {}, { inplace: false });
    if (options.actor) this.draft = loadDraft(options.actor.id) ?? draftFromActor(options.actor);
    this._arenaTimer = null;
    this._bound = false;
    let splash = true;
    try { splash = game.settings.get("azeroth-character-creator", "showSplash") !== false; } catch { /* default on */ }
    this._splash = splash && !options.actor && !options.skipSplash;
    this._credits = false;
    this._picking = false;
  }

  /* ------------------------------ rendering ------------------------------ */

  async _renderHTML() {
    if (this._splash) {
      const get = (k) => { try { return game.settings.get("azeroth-character-creator", k); } catch { return undefined; } };
      return renderSplash(this.draft, {
        splashArt: String(get("splashArt") ?? "").trim() || null,
        version: game.modules.get("azeroth-character-creator")?.version ?? "",
        realm: game.world?.title || "Honor's End",
        musicOn: get("musicEnabled") !== false,
        isGM: !!game.user?.isGM,
        credits: this._credits,
        picking: this._picking,
        characters: editableCharacters(),
        editing: this.draft.editing ? game.actors.get(this.draft.editing)?.name ?? null : null,
        motion: splashMotion(get("splashMotion")),
      });
    }
    const owned = game.actors.filter((a) => a.type === "character" && a.isOwner).map((a) => ({ id: a.id, name: a.name }));
    const afx = !!game.modules.get("azeroth-fx")?.active && typeof game.modules.get("azeroth-fx")?.api?.showcase === "function";
    let art = null;
    try { art = await loadArt(); } catch (e) { console.warn("azeroth-character-creator | couldn't load art", e); }
    if (this.draft.origin && !this.draft.build?.backgroundUuid) applyOriginBackground(this.draft);
    let build = {};
    try { build = await prepareBuild(this.draft); } catch (e) { console.warn("azeroth-character-creator | builder", e); }
    if (this.draft.step === "spells" && this.draft.build?.viewSpell) {
      try { build.spellDetail = await spellDetail(this.draft.build.viewSpell); } catch (e) { console.warn("azeroth-character-creator | spell details", e); }
    }
    // link the origin's feat once the rules are loaded
    const cb = this.draft.build?.customBg;
    if (cb?.fromOrigin && !cb.featUuid && cb.featName && build.featOpts?.length) {
      cb.featUuid = matchFeat(cb.featName, build.featOpts);
      if (cb.featUuid) saveDraft(this.draft);
    }
    this._build = build;
    if (this.draft.step === "equipment") this.draft.build.equipmentChosen = true;
    return renderApp(this.draft, { afx, ownedActors: owned, art, build });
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
    this.element.classList.toggle("acc-on-splash", !!this._splash);
    let motionSetting = "auto";
    try { motionSetting = game.settings.get("azeroth-character-creator", "splashMotion") ?? "auto"; } catch { /* default */ }
    this.element.classList.toggle("acc-motion-still", motionSetting === "still");
    music.play(this._splash ? "menu" : this.draft.faction ?? "menu");
    this._fx?.stop();
    this._fx = null;
    if (this._splash) {
      const root = this.element.querySelector(".acc-splash");
      if (root) { this._fx = new SplashFX(root, { motion: root.dataset.motion }); this._fx.start(); }
      return;
    }
    this._startArena();
    // back to the top only when the step changes (not when picking a spell, say)
    if (this._shownStep !== this.draft.step) this.element.querySelector(".acc-main")?.scrollTo?.(0, 0);
    this._shownStep = this.draft.step;
  }

  _onClose(options) {
    this._stopArena();
    this._fx?.stop();
    music.stop();
    super._onClose?.(options);
  }

  _onInput(event) {
    const el = event.target;
    const name = el?.name;
    if (!name) return;
    if (el.dataset.action) return; // spell checkboxes are handled as actions
    if (el.type === "radio" && !el.checked) return;
    const value = el.type === "checkbox" ? el.checked : el.value;
    const path = name.split(".");
    let node = this.draft;
    for (let i = 0; i < path.length - 1; i++) {
      node[path[i]] ??= {};
      if (typeof node[path[i]] !== "object") node[path[i]] = {};
      node = node[path[i]];
    }
    if (name.startsWith("build.customBg.") && this.draft.build?.customBg) this.draft.build.customBg.edited = true;
    if (name.startsWith("build.abilities.") && this.draft.build) this.draft.build.abilitiesEdited = true;
    // standard array and rolled scores: each number once. Picking one another ability has swaps the two.
    if (/^build\.abilities\.(standard|rollAssign)\.\w+$/.test(name) && value !== "") {
      const key = path.at(-1);
      const holder = Object.keys(node).find((k) => k !== key && String(node[k]) === String(value));
      if (holder) node[holder] = node[key] ?? "";
    }
    node[path.at(-1)] = value;
    saveDraft(this.draft);
    // changing the species option can change faction warnings; re-render on change only
    if (name.startsWith("build.equipment") || name === "build.gold") node.equipmentChosen = true;
    if (event.type === "change" && (name === "speciesOption" || name === "options.mode" || (name.startsWith("build.") && el.tagName === "SELECT") || el.type === "radio")) this.render();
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
    if (field.includes(".")) {
      foundry.utils.setProperty(this.draft, field, field === "build.level" ? Number(value) : value);
      if (field === "build.level") this.draft.build.spells = (this.draft.build.spells ?? []);
      saveDraft(this.draft);
      return this.render();
    }
    this.draft[field] = value;
    if (field === "species") { this.draft.speciesOption = ""; this.draft.build.speciesUuid = ""; }
    if (field === "classKey") Object.assign(this.draft.build, { classUuid: "", subclassUuid: "", spells: [] });
    if (field === "classKey") this.draft.spec = CLASSES[value]?.specs?.[0] ?? null;
    if (field === "origin" && followsOrigin(this.draft.build)) applyOriginBackground(this.draft, this._build?.featOpts);
    saveDraft(this.draft);
    this.render();
  }

  /** "Background from your origin" tile, and "Reset to my origin". */
  static onOriginBg() {
    applyOriginBackground(this.draft, this._build?.featOpts);
    saveDraft(this.draft);
    this.render();
  }

  /* ------------------------------ splash screen ------------------------------ */

  static onSplash() { this._splash = true; this._credits = false; this.render(); }

  static async onSplashNew() {
    if (this.draft.editing) this.draft = loadDraft() ?? defaultState();
    if (hasProgress(this.draft)) {
      const ok = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Create a new character?" },
        content: "<p>Start over with a new character? Your current draft will be cleared.</p>",
      });
      if (!ok) return;
      this.draft = defaultState();
      this.draft.build = foundry.utils.mergeObject(defaultBuild(), this.draft.build ?? {}, { inplace: false });
    }
    this.draft.step = "faction";
    saveDraft(this.draft);
    this._splash = false;
    this.render();
  }

  static onSplashContinue() { this._splash = false; this.render(); }

  /** "Update Existing Character": show the list. */
  static onSplashPick() { this._picking = !this._picking; this.render(); }

  /** Load a character into the creator for editing. */
  static onEditActor(event, target) {
    const actor = game.actors.get(target.dataset.actorId);
    if (!actor?.isOwner) return ui.notifications.warn("You can only update characters you own.");
    // an unsaved edit of the same character is picked up where it was left
    this.draft = loadDraft(actor.id) ?? draftFromActor(actor);
    this.draft.build = foundry.utils.mergeObject(defaultBuild(), this.draft.build ?? {}, { inplace: false });
    this.draft.editing = actor.id;
    this.draft.options = { ...(this.draft.options ?? {}), mode: actor.id };
    saveDraft(this.draft);
    this._picking = false;
    this._splash = false;
    this.render();
  }

  /**
   * Level Up: one level through dnd5e's window. Spellcasters then land on the spell step (editing this
   * character) to pick new spells; everyone else sees their sheet.
   */
  static async onLevelActor(event, target) {
    const actor = game.actors.get(target.dataset.actorId ?? this.draft.editing);
    if (!actor?.isOwner) return ui.notifications.warn("You can only level characters you own.");
    const info = levelInfo(actor);
    if (!info.classes.length) return ui.notifications.warn(`${actor.name} has no class yet. Use Update to choose one.`);
    if (info.capped) return ui.notifications.info(`${actor.name} is already level 20.`);
    let cls = info.classes[0];
    if (info.classes.length > 1) {
      const pick = await foundry.applications.api.DialogV2.wait({
        window: { title: `Level up ${actor.name}` },
        content: `<p>Which class gains the level?</p><select name="cls">${info.classes.map((c) => `<option value="${c.id}">${foundry.utils.escapeHTML?.(c.name) ?? c.name} (level ${c.system?.levels ?? 1})</option>`).join("")}</select>`,
        buttons: [{ action: "ok", label: "Level up", default: true, callback: (e, b) => b.form.elements.cls.value }, { action: "cancel", label: "Cancel" }],
        rejectClose: false,
      });
      if (!pick || pick === "cancel") return;
      cls = actor.items.get(pick);
    }
    this._picking = false;
    await this.minimize?.();
    let result = null;
    try { result = await levelUpOnce(actor, cls); } catch (err) { console.error(`${MODULE_ID} |`, err); }
    await this.maximize?.();
    if (!result) { this.render(); return; }
    ui.notifications.info(`${actor.name} is now a level ${result.to} ${cls.name}.`);
    if (castsSpells(actor.items.get(cls.id))) {
      this.draft = loadDraft(actor.id) ?? draftFromActor(actor);
      this.draft.build = foundry.utils.mergeObject(defaultBuild(), this.draft.build ?? {}, { inplace: false });
      this.draft.build.level = Math.max(Number(this.draft.build.level) || 0, result.to);
      this.draft.editing = actor.id;
      this.draft.options = { ...(this.draft.options ?? {}), mode: actor.id };
      this.draft.levelUpNote = { name: cls.name, from: result.from, to: result.to };
      this.draft.step = "spells";
      saveDraft(this.draft);
      this._splash = false;
    } else {
      actor.sheet?.render(true);
    }
    this.render();
  }

  /** Leave edit mode (unsaved changes stay saved for next time) and go back to the title screen. */
  static onStopEdit() {
    this.draft = loadDraft() ?? defaultState();
    this.draft.build = foundry.utils.mergeObject(defaultBuild(), this.draft.build ?? {}, { inplace: false });
    this._splash = true;
    this.render();
  }

  static onSplashOptions() {
    const SC = foundry.applications?.settings?.SettingsConfig;
    try { (SC ? new SC() : game.settings.sheet).render(true); } catch { game.settings.sheet?.render(true); }
  }

  static onSplashCredits() { this._credits = !this._credits; this.render(); }

  static onSplashQuit() { this.close(); }

  static async onMusicToggle() {
    const on = game.settings.get("azeroth-character-creator", "musicEnabled") !== false;
    await game.settings.set("azeroth-character-creator", "musicEnabled", !on);
    if (on) music.stop();
    this.render();
  }

  /** A blank custom background. */
  static onCustomBg() {
    this.draft.build.backgroundUuid = "custom";
    this.draft.build.customBg = { ...defaultBuild().customBg };
    saveDraft(this.draft);
    this.render();
  }

  static async onAbility(event, target) {
    this.draft.build.abilitiesEdited = true;
    const ab = this.draft.build.abilities;
    const op = target.dataset.op;
    const k = target.dataset.key;
    if (op === "inc" || op === "dec") {
      const v = Number(ab.point[k] ?? 8) + (op === "inc" ? 1 : -1);
      if (v < 8 || v > 15) return;
      const trial = { ...ab, point: { ...ab.point, [k]: v } };
      if (pointsSpent(trial) > 27) return;
      ab.point[k] = v;
    } else if (op === "roll") {
      const rolls = [];
      for (let i = 0; i < 6; i++) { const r = await new Roll("4d6kh3").evaluate(); rolls.push(r.total); }
      ab.rolled = rolls.sort((a, b) => b - a);
      ab.rollAssign = {};
    } else if (op === "suggest") {
      const c = CLASSES[this.draft.classKey];
      const sug = suggestStandard(c?.base);
      if (ab.method === "point") {
        const order = Object.entries(sug).sort((a, b) => b[1] - a[1]).map(([key]) => key);
        const plan = [15, 15, 13, 10, 10, 8];
        order.forEach((key, i) => { ab.point[key] = plan[i]; });
      } else if (ab.method === "roll" && ab.rolled?.length) {
        const order = Object.entries(sug).sort((a, b) => b[1] - a[1]).map(([key]) => key);
        order.forEach((key, i) => { ab.rollAssign[key] = String(i); });
      } else {
        ab.method = ab.method === "manual" ? "manual" : "standard";
        if (ab.method === "manual") ab.manual = { ...sug }; else ab.standard = Object.fromEntries(Object.entries(sug).map(([key, v]) => [key, String(v)]));
      }
    }
    saveDraft(this.draft);
    this.render();
  }

  static onSpell(event, target) {
    const set = new Set(this.draft.build.spells ?? []);
    if (target.checked ?? !set.has(target.dataset.uuid)) set.add(target.dataset.uuid); else set.delete(target.dataset.uuid);
    this.draft.build.spells = [...set];
    saveDraft(this.draft);
    this.render();
  }

  /** Show a spell's details in the side panel. */
  static onSpellView(event, target) {
    this.draft.build.viewSpell = target.dataset.uuid;
    saveDraft(this.draft);
    this.render();
  }

  static onSpellRec() {
    const set = new Set(this.draft.build.spells ?? []);
    for (const u of this._build?.recommended ?? []) set.add(u);
    this.draft.build.spells = [...set];
    saveDraft(this.draft);
    this.render();
  }

  static onSpellClear() {
    this.draft.build.spells = [];
    saveDraft(this.draft);
    this.render();
  }

  static async onShowcase() {
    const afx = game.modules.get("azeroth-fx");
    const combat = game.modules.get("azeroth-combat");
    if (!afx?.active && !combat?.active) return ui.notifications.warn("Azeroth FX isn't active.");
    if (!canvas?.ready) return ui.notifications.warn("Open a scene first, then watch the showcase.");
    const cls = CLASSES[this.draft.classKey];
    const plans = plansFor(this.draft.classKey, this.draft.spec);
    let art = null;
    try { art = (await loadArt())?.class?.[this.draft.classKey] ?? null; } catch { /* no art */ }
    const who = {
      art, color: cls.color,
      initials: cls.label.split(" ").map((w) => w[0]).join(""),
      name: String(this.draft.identity?.name ?? "").trim() || `${this.draft.spec ? `${this.draft.spec} ` : ""}${cls.label}`,
    };
    await this.minimize();
    const own = canvas.tokens?.controlled?.length;
    ui.notifications.info(`Showing ${this.draft.spec ? `${this.draft.spec} ` : ""}${cls.label} in combat. Only you can see this.${own ? "" : " Select a token (and target another) to watch it on them instead."}`);
    try { await playOnBattlefield(plans, who); }
    finally { setTimeout(() => this.maximize(), 400); }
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
        const flags = foundry.utils.deepClone(payload.flags[MODULE_ID]);
        const upd = { name: payload.name, "prototypeToken.name": payload.name };
        for (const [k, v] of Object.entries(payload.system.details)) if (k !== "biography" && v) upd[`system.details.${k}`] = v;
        // the creator's part of the biography is updated in place; the player's own writing around it stays
        const oldFlags = actor.getFlag(MODULE_ID) ?? {};
        const prevGen = oldFlags.bioHtml ?? (oldFlags.draft ? buildBiography({ ...defaultState(), ...oldFlags.draft }) : null);
        const bio = mergeBiography(actor.system?.details?.biography?.value ?? "", prevGen, payload.system.details.biography.value, !!this.draft.options.replaceBio);
        if (bio !== null) upd["system.details.biography.value"] = bio;
        else { flags.bioHtml = oldFlags.bioHtml ?? null; ui.notifications.info("The biography was edited on the sheet, so it was left as it is. Tick \"Rewrite the whole biography\" to replace it."); }
        upd[`flags.${MODULE_ID}`] = flags;
        if (payload.flags["azeroth-fx"]?.profile) upd["flags.azeroth-fx.profile"] = payload.flags["azeroth-fx"].profile;
        await actor.update(upd);
        if (this.draft.options.journal) await createDossier(payload, actor, game.user.id);
        if (this.draft.options.assign && !game.user.isGM) await game.user.update({ character: actor.id }).catch(() => {});
      } else if (game.user.can("ACTOR_CREATE")) {
        actor = await Actor.create({ ...payload, ownership: { default: 0, [game.user.id]: 3 } });
        if (this.draft.options.journal) await createDossier(payload, actor, game.user.id);
        if (this.draft.options.assign && !game.user.isGM) await game.user.update({ character: actor.id }).catch(() => {});
      } else {
        actor = await requestFromGM(payload, this.draft.options);
      }
      if (!actor) return;
      const editing = !!this.draft.editing;
      ui.notifications.info(editing ? `${payload.name} is updated.` : `${payload.name} has entered Azeroth.`);
      const draft = foundry.utils.deepClone(this.draft);
      if (editing) {
        // what changes on the sheet: the player picks, then dnd5e's windows run
        let changes = [];
        try { changes = await planSheetChanges(actor, draft); } catch (e) { console.warn(`${MODULE_ID} | sheet changes`, e); }
        let ids = [];
        try { ids = await confirmChanges(actor, changes); } catch (e) { console.warn(`${MODULE_ID} | sheet changes dialog`, e); }
        localStorage.removeItem(draftKey(this.draft.editing));
        this.close();
        actor.sheet?.render(true);
        if (ids?.length) { await applyChanges(actor, changes, ids); ui.notifications.info(`${actor.name}'s sheet is updated.`); }
        return;
      }
      localStorage.removeItem(draftKey(this.draft.editing));
      this.close();
      actor.sheet?.render(true);
      if (draft.build?.apply !== false && actor.isOwner) await buildCharacter(actor, draft);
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
        // everything chosen in the creator, so "Update Existing Character" brings it back
        draft: draftSnapshot(state),
        bioHtml: buildBiography(state),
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
