/**
 * Azeroth Character Creator — pure rendering functions (state → HTML strings).
 * No Foundry globals here, so it can be tested outside Foundry.
 */
import {
  FACTIONS, SPECIES, CLASSES, ORIGINS, STORY_TIES, LOCATIONS, NATIONS, IDENTITY, SECTIONS, STEPS,
  BACKGROUNDS, ELEMENT_COLORS, speciesFaction, beatsFor, specInfo,
} from "./data.js";

import { renderLevel, renderBackground, renderAbilities, renderSpells, renderEquipment, buildSummaryRows, defaultBuild } from "./build-steps.js";
import { finalScores, ABILITY_KEYS } from "./rules.js";

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const multiline = (v) => esc(v).replace(/\n/g, "<br>");

export function defaultState() {
  return {
    step: "faction",
    faction: null,
    species: null,
    speciesOption: "",
    classKey: null,
    spec: null,
    origin: null,
    originFilter: "mine",
    customOrigin: { name: "", region: "", summary: "", background: "" },
    tie: "",
    customTie: "",
    identity: {},
    answers: {},
    options: { journal: true, assign: true, mode: "new" },
    build: defaultBuild(),
  };
}

/* ------------------------------ helpers ----------------------------- */

export function getAnswer(state, key, part) {
  const a = state.answers?.[key];
  if (part) return (a && typeof a === "object" ? a[part] : "") ?? "";
  return typeof a === "string" ? a : "";
}

export function questionCount() {
  let total = IDENTITY.length;
  for (const s of SECTIONS) for (const q of s.questions) total += q.parts ? q.parts.length : 1;
  return total;
}

export function answeredCount(state) {
  let n = IDENTITY.filter((f) => String(state.identity?.[f.key] ?? "").trim()).length;
  for (const s of SECTIONS)
    for (const q of s.questions) {
      if (q.parts) n += q.parts.filter((p) => String(getAnswer(state, q.key, p.key)).trim()).length;
      else if (String(getAnswer(state, q.key)).trim()) n += 1;
    }
  return n;
}

export function selectedOrigin(state) {
  if (state.origin === "custom") {
    const c = state.customOrigin ?? {};
    return { id: "custom", name: c.name || "Custom origin", region: c.region || "", summary: c.summary || "", background: c.background || "", renown: "", hook: "", faction: state.faction, custom: true };
  }
  return ORIGINS.find((o) => o.id === state.origin) ?? null;
}

export function validate(state) {
  const problems = [];
  // an existing character only needs a name; the rest can be filled in over time
  if (state.editing) {
    if (!String(state.identity?.name ?? "").trim()) problems.push(["identity", "Give your character a name."]);
    return problems;
  }
  if (!state.faction) problems.push(["faction", "Choose a faction."]);
  if (!state.species) problems.push(["species", "Choose a species."]);
  if (!state.classKey) problems.push(["class", "Choose a class."]);
  const cls = CLASSES[state.classKey];
  if (cls?.requires && state.species !== cls.requires) problems.push(["class", `${cls.label} can only be played as a ${SPECIES[cls.requires].label} in the book.`]);
  if (!state.origin) problems.push(["origin", "Choose an origin, or write your own."]);
  if (state.origin === "custom" && !String(state.customOrigin?.name ?? "").trim()) problems.push(["origin", "Give your custom origin a name."]);
  if (!String(state.identity?.name ?? "").trim()) problems.push(["identity", "Give your character a name."]);
  return problems;
}

function stepDone(state, id) {
  switch (id) {
    case "faction": return !!state.faction;
    case "species": return !!state.species;
    case "class": return !!state.classKey;
    case "origin": return !!state.origin && (state.origin !== "custom" || !!String(state.customOrigin?.name ?? "").trim());
    case "identity": return !!String(state.identity?.name ?? "").trim();
    case "level": return !!state.build?.level;
    case "background": return state.build?.backgroundUuid === "custom" ? !!String(state.build?.customBg?.name ?? "").trim() : !!state.build?.backgroundUuid;
    case "abilities": { const sc = finalScores(state.build?.abilities); return ABILITY_KEYS.every((k) => sc[k]); }
    case "spells": return !!state.build?.spells?.length;
    case "equipment": return !!state.build?.equipmentChosen;
    case "review": return false;
    default: {
      const s = SECTIONS.find((x) => x.id === id);
      if (!s) return false;
      return s.questions.some((q) => (q.parts ? q.parts.some((p) => String(getAnswer(state, q.key, p.key)).trim()) : String(getAnswer(state, q.key)).trim()));
    }
  }
}

/* ------------------------------- layout ----------------------------- */

export function renderApp(state, ctx = {}) {
  const idx = STEPS.findIndex((s) => s.id === state.step);
  const step = STEPS[idx] ?? STEPS[0];
  const faction = state.faction ?? "neutral";
  let lastGroup = null;
  const nav = STEPS.map((s) => {
    const header = s.group !== lastGroup ? `<div class="acc-nav-group">${esc(s.group)}</div>` : "";
    lastGroup = s.group;
    const cls = ["acc-nav-step", s.id === step.id ? "active" : "", stepDone(state, s.id) ? "done" : ""].join(" ");
    return `${header}<button type="button" class="${cls}" data-action="goto" data-step="${s.id}">${s.icon ? `<span class="acc-nav-icon">${s.icon}</span>` : ""}<span>${esc(s.label)}</span>${stepDone(state, s.id) ? '<i class="fa-solid fa-check"></i>' : ""}</button>`;
  }).join("");

  const { main, side } = renderStep(state, step.id, ctx);
  return `
  <div class="acc-shell acc-faction-${faction}">
    <nav class="acc-nav">
      <button type="button" class="acc-brand" data-action="splash" data-tooltip="Back to the title screen"><i class="fa-solid fa-dragon"></i> Azeroth<br><small>Character Creator</small></button>
      ${nav}
      <div class="acc-progress" title="Questions answered">
        <div class="acc-progress-bar" style="width:${Math.round((answeredCount(state) / questionCount()) * 100)}%"></div>
        <span>${answeredCount(state)} / ${questionCount()} details written</span>
      </div>
    </nav>
    <main class="acc-main" data-step="${step.id}">${state.editing ? `<div class="acc-edit-banner"><i class="fa-solid fa-user-pen"></i> ${state.levelUpNote ? `<b>${esc(state.identity?.name || "Your character")}</b> reached level ${state.levelUpNote.to}! Pick any new spells, then <b>Save changes</b> on Review.` : `Editing <b>${esc(state.identity?.name || "your character")}</b>. Change any step, then <b>Save changes</b> on Review.`} <button type="button" class="acc-btn acc-btn-small" data-action="stopEdit">Stop editing</button></div>` : ""}${main}</main>
    <aside class="acc-side">${side}</aside>
    <footer class="acc-foot">
      <button type="button" class="acc-btn" data-action="back" ${idx <= 0 ? "disabled" : ""}><i class="fa-solid fa-chevron-left"></i> Back</button>
      <span class="acc-step-count">Step ${idx + 1} of ${STEPS.length}: ${esc(step.label)}</span>
      ${step.id === "review"
        ? `<button type="button" class="acc-btn acc-btn-gold" data-action="create"><i class="fa-solid fa-feather-pointed"></i> ${state.editing ? "Save changes" : state.options?.mode && state.options.mode !== "new" ? "Update character" : "Create character"}</button>`
        : `<button type="button" class="acc-btn acc-btn-gold" data-action="next">Next <i class="fa-solid fa-chevron-right"></i></button>`}
    </footer>
    ${datalists()}
  </div>`;
}

function datalists() {
  return `<datalist id="acc-locations">${LOCATIONS.map((l) => `<option value="${esc(l)}"></option>`).join("")}</datalist>
  <datalist id="acc-nations">${NATIONS.map((l) => `<option value="${esc(l)}"></option>`).join("")}</datalist>
  <datalist id="acc-backgrounds">${BACKGROUNDS.map((l) => `<option value="${esc(l)}"></option>`).join("")}</datalist>`;
}

export function renderStep(state, id, ctx = {}) {
  switch (id) {
    case "faction": return renderFaction(state, ctx);
    case "species": return renderSpecies(state, ctx);
    case "class": return renderClass(state, ctx);
    case "origin": return renderOrigin(state);
    case "identity": return renderIdentity(state);
    case "level": return renderLevel(state, ctx);
    case "background": return renderBackground(state, ctx);
    case "abilities": return renderAbilities(state, ctx);
    case "spells": return renderSpells(state, ctx);
    case "equipment": return renderEquipment(state, ctx);
    case "review": return renderReview(state, ctx);
    default: return renderSection(state, id);
  }
}

/* ------------------------------ faction ----------------------------- */

function renderFaction(state, ctx = {}) {
  const cards = Object.entries(FACTIONS).map(([key, f]) => {
    const art = ctx?.art?.faction?.[key];
    return `
    <button type="button" class="acc-faction-card acc-fc-${key} ${art ? "has-art" : ""} ${state.faction === key ? "selected" : ""}" data-action="pick" data-field="faction" data-value="${key}">
      ${art ? `<img class="acc-faction-art" src="${esc(art)}" alt="">` : `<i class="${f.icon} acc-crest"></i>`}
      <span class="acc-faction-name">${esc(f.label)}</span>
      <span class="acc-faction-motto">${esc(f.motto)}</span>
    </button>`;
  }).join("");
  const f = FACTIONS[state.faction];
  const art = ctx?.art?.faction?.[state.faction];
  return {
    main: `<h2 class="acc-title">Choose your allegiance</h2><div class="acc-faction-row">${cards}</div>`,
    side: f
      ? `${art ? `<div class="acc-side-art"><img src="${esc(art)}" alt="${esc(f.label)}"></div>` : ""}<h3>${esc(f.label)}</h3><p>${esc(f.blurb)}</p><p class="acc-note">Honor's End is a Horde-focused campaign. Alliance and neutral characters have their own ways into the party.</p>`
      : `<h3>Welcome to Azeroth</h3><p>Every hero begins with a banner. Choose the side your character stands with when the war begins. You can still pick any species and class.</p>`,
  };
}

/* ------------------------------ species ----------------------------- */

const artOf = (ctx, kind, key) => ctx?.art?.[kind]?.[key] ?? null;
const sideArt = (src, label) => (src ? `<div class="acc-side-art"><img src="${esc(src)}" alt="${esc(label)}"></div>` : "");

function renderSpecies(state, ctx = {}) {
  const order = ["horde", "both", "alliance"];
  const groups = { horde: "Horde", both: "Either faction", alliance: "Alliance" };
  const main = order.map((g) => {
    const tiles = Object.entries(SPECIES).filter(([, s]) => s.faction === g).map(([key, s]) => `
      <button type="button" class="acc-tile ${artOf(ctx, "species", key) ? "has-art" : ""} ${state.species === key ? "selected" : ""}" data-action="pick" data-field="species" data-value="${key}">
        ${artOf(ctx, "species", key) ? `<span class="acc-tile-crest acc-tile-portrait"><img src="${esc(artOf(ctx, "species", key))}" alt=""></span>` : `<span class="acc-tile-crest"><i class="${s.icon}"></i></span>`}<span class="acc-tile-name">${esc(s.label)}</span>
      </button>`).join("");
    return `<div class="acc-group"><div class="acc-group-title">${groups[g]}</div><div class="acc-tile-grid">${tiles}</div></div>`;
  }).join("");

  const s = SPECIES[state.species];
  let side = `<h3>Choose a species</h3><p>D&D: World of Warcraft offers 16 species. Species tied to a faction can still join the other side, as outsiders with a story to tell.</p>`;
  if (s) {
    const lean = speciesFaction(state.species, state.speciesOption);
    const mismatch = state.faction && lean !== "both" && state.faction !== "neutral" && lean !== state.faction;
    side = `${sideArt(artOf(ctx, "species", state.species), s.label)}<h3>${esc(s.label)}</h3>
      <p>${esc(s.blurb)}</p>
      <p><strong>Homeland:</strong> ${esc(s.homeland)}</p>
      <label class="acc-label">${esc(s.optionLabel)}</label>
      <input type="text" name="speciesOption" list="acc-species-options" value="${esc(state.speciesOption)}" placeholder="Choose or write your own">
      <datalist id="acc-species-options">${s.options.map((o) => `<option value="${esc(o)}"></option>`).join("")}</datalist>
      ${mismatch ? `<p class="acc-warn"><i class="fa-solid fa-circle-exclamation"></i> ${esc(s.label)} usually stand with the ${esc(FACTIONS[lean]?.label)}. That's allowed: you'll be an outsider in the ${esc(FACTIONS[state.faction].label)}, and the Origin step has stories for that.</p>` : ""}
      ${ctx.build?.speciesOpts?.length ? `<label class="acc-label">Rules for this species</label>
        <select name="build.speciesUuid"><option value="none" ${ctx.build.speciesUuid === "none" ? "selected" : ""}>Add later</option>${ctx.build.speciesOpts.map((o) => `<option value="${esc(o.uuid)}" ${o.uuid === ctx.build.speciesUuid ? "selected" : ""}>${esc(o.name)} (${esc(o.source)})</option>`).join("")}</select>
        <p class="acc-note">The species item adds its traits when the character is created. Import the book's species to see them here.</p>` : `<p class="acc-note">Use the book's species page for traits and starting renown.</p>`}`;
  }
  return { main: `<h2 class="acc-title">Choose your species</h2>${main}`, side };
}

/* ------------------------------- class ------------------------------ */

function renderClass(state, ctx) {
  const tiles = Object.entries(CLASSES).map(([key, c]) => {
    const locked = c.requires && state.species !== c.requires;
    return `<button type="button" class="acc-tile acc-class-tile ${artOf(ctx, "class", key) ? "has-art" : ""} ${state.classKey === key ? "selected" : ""} ${locked ? "locked" : ""}" style="--class-color:${c.color}" data-action="pick" data-field="classKey" data-value="${key}" ${locked ? `data-tooltip="Dracthyr only" aria-disabled="true"` : ""}>
      ${artOf(ctx, "class", key) ? `<span class="acc-tile-crest acc-class-crest acc-tile-portrait"><img src="${esc(artOf(ctx, "class", key))}" alt=""></span>` : `<span class="acc-tile-crest acc-class-crest">${esc(c.label.split(" ").map((w) => w[0]).join(""))}</span>`}<span class="acc-tile-name">${esc(c.label)}</span>${c.hero ? '<span class="acc-hero-badge">Hero</span>' : ""}
    </button>`;
  }).join("");

  const c = CLASSES[state.classKey];
  const beats = c ? beatsFor(state.classKey, state.spec) : [];
  const arena = c ? renderArena(state.classKey, state.spec, state.faction, artOf(ctx, "class", state.classKey)) : `<div class="acc-arena-empty">Choose a class to see it fight.</div>`;
  const main = `<h2 class="acc-title">Choose your class</h2>
    <div class="acc-tile-grid acc-class-grid">${tiles}</div>
    <div class="acc-preview">
      <div class="acc-preview-head"><span><i class="fa-solid fa-film"></i> Combat preview${c && state.spec ? `: <b class="acc-preview-spec" style="color:${c.color}">${esc(state.spec)} ${esc(c.label)}</b>` : ""}</span>
      ${c ? (ctx.afx
        ? `<button type="button" class="acc-btn acc-btn-small" data-action="showcase"><i class="fa-solid fa-wand-sparkles"></i> Watch on the battlefield</button>`
        : `<span class="acc-note">Install Azeroth FX to watch this on the map.</span>`) : ""}</div>
      ${c ? `<p class="acc-note acc-preview-note">These are ${esc(state.spec ?? c.label)}'s signature moves, played the way Azeroth Combat runs them: confirm, ready stance, aim, Confirm, and the status each leaves. Pick another specialization to see its moves. Click a move to replay it.</p>` : ""}
      ${arena}
      ${c ? `<ol class="acc-beats">${beats.map((b, i) => `<li data-beat="${i}" style="--fx:${ELEMENT_COLORS[b.element] ?? "#fff"}" data-tooltip="Play this move"><span class="acc-beat-icon"><i class="${beatIcon(b)}"></i>${b.crit ? '<b class="acc-beat-crit">!</b>' : ""}</span><span class="acc-beat-label">${esc(b.label)}</span></li>`).join("")}</ol>` : ""}
    </div>`;

  let side = `<h3>Choose a class</h3><p>The book brings all 13 World of Warcraft classes to D&D, built on the Player's Handbook classes with new subclasses and class skins.</p>`;
  if (c) {
    side = `${sideArt(artOf(ctx, "class", state.classKey), c.label)}<h3 style="color:${c.color}">${esc(c.label)}</h3>
      <p>${esc(c.blurb)}</p>
      <p><strong>D&D build:</strong> ${esc(c.build)}</p>
      <label class="acc-label">Specialization</label>
      <div class="acc-chips">${c.specs.map((sp) => `<button type="button" class="acc-chip ${state.spec === sp ? "selected" : ""}" data-action="pick" data-field="spec" data-value="${esc(sp)}" data-tooltip="${esc(specInfo(state.classKey, sp)?.[0] ?? "")}">${esc(sp)}</button>`).join("")}</div>
      ${specInfo(state.classKey, state.spec) ? `<p class="acc-spec-info"><span class="acc-role acc-role-${specInfo(state.classKey, state.spec)[0].toLowerCase()}">${esc(specInfo(state.classKey, state.spec)[0])}</span> ${esc(specInfo(state.classKey, state.spec)[1])}</p>` : ""}
      ${c.hero ? `<p class="acc-warn"><i class="fa-solid fa-crown"></i> Hero class: the book starts it at level 3 or higher. Check with your GM.</p>` : ""}
      ${c.requires && state.species !== c.requires ? `<p class="acc-warn"><i class="fa-solid fa-lock"></i> Only a ${esc(SPECIES[c.requires].label)} can be an ${esc(c.label)}. Change your species to unlock it.</p>` : ""}
      <p class="acc-note">Use the book's class pages for the exact rules.</p>`;
  }
  return { main, side };
}

/* Overhead scene layout (SVG units; one grid square = 40 = 5 ft). scripts/demo.js uses the same numbers. */
export const SCENE = { w: 640, h: 280, grid: 40, token: 18, hero: { x: 180, y: 180 }, dummy: { x: 460, y: 100 }, meleeSpot: { x: 420, y: 140 } };

function scenery(faction) {
  const rock = (x, y, r, c = "#5b4a3c") => `<g class="ov-rock"><ellipse cx="${x + 3}" cy="${y + 4}" rx="${r}" ry="${r * 0.8}" fill="rgba(0,0,0,.35)"/><path d="M${x - r} ${y} Q${x - r * 0.8} ${y - r} ${x} ${y - r * 0.9} Q${x + r} ${y - r * 0.8} ${x + r} ${y} Q${x + r * 0.6} ${y + r * 0.8} ${x} ${y + r * 0.75} Q${x - r * 0.7} ${y + r * 0.8} ${x - r} ${y} Z" fill="${c}" stroke="rgba(0,0,0,.45)" stroke-width="1.5"/><path d="M${x - r * 0.4} ${y - r * 0.4} Q${x} ${y - r * 0.7} ${x + r * 0.4} ${y - r * 0.4}" stroke="rgba(255,255,255,.18)" stroke-width="2" fill="none"/></g>`;
  const crate = (x, y) => `<g class="ov-crate"><rect x="${x - 15}" y="${y - 15}" width="34" height="34" fill="rgba(0,0,0,.35)"/><rect x="${x - 17}" y="${y - 17}" width="34" height="34" fill="#8a5a2b" stroke="#3b2410" stroke-width="2"/><path d="M${x - 17} ${y - 17} L${x + 17} ${y + 17} M${x + 17} ${y - 17} L${x - 17} ${y + 17}" stroke="#5a3a18" stroke-width="3"/></g>`;
  const tree = (x, y, r) => `<g class="ov-tree"><circle cx="${x + 6}" cy="${y + 8}" r="${r}" fill="rgba(0,0,0,.35)"/>${[[0, 0, 1], [-0.45, -0.25, 0.65], [0.45, -0.2, 0.62], [0.05, 0.45, 0.6]].map(([dx, dy, k]) => `<circle cx="${x + dx * r}" cy="${y + dy * r}" r="${r * k}" fill="#2f5a22" stroke="#1d3a14" stroke-width="2"/>`).join("")}<circle cx="${x - r * 0.25}" cy="${y - r * 0.3}" r="${r * 0.3}" fill="rgba(160,220,110,.25)"/></g>`;
  const fire = (x, y) => `<g class="ov-fire"><circle cx="${x}" cy="${y}" r="26" fill="url(#ov-fireglow)"/>${[0, 72, 144, 216, 288].map((a) => `<circle cx="${x + Math.cos(a * Math.PI / 180) * 12}" cy="${y + Math.sin(a * Math.PI / 180) * 12}" r="4" fill="#555"/>`).join("")}<circle class="ov-flame" cx="${x}" cy="${y}" r="7" fill="#ffb347"/></g>`;
  const pillar = (x, y) => `<g class="ov-pillar"><circle cx="${x + 4}" cy="${y + 5}" r="16" fill="rgba(0,0,0,.4)"/><circle cx="${x}" cy="${y}" r="16" fill="#8d8a80" stroke="#4a4740" stroke-width="2"/><circle cx="${x}" cy="${y}" r="10" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/></g>`;
  if (faction === "horde") return rock(60, 60, 22, "#6b3d27") + rock(96, 248, 16, "#5e3522") + crate(590, 236) + fire(300, 246) + rock(590, 40, 14, "#6b3d27") + `<path d="M520 270 L540 236 M548 270 L560 240" stroke="#3b2410" stroke-width="4"/>`;
  if (faction === "alliance") return tree(56, 56, 34) + tree(600, 236, 30) + crate(300, 250) + tree(600, 34, 22) + `<path d="M0 262 Q120 236 230 250" stroke="#7d6a4a" stroke-width="16" fill="none" opacity=".6"/>`;
  return pillar(60, 60) + pillar(60, 240) + pillar(590, 40) + rock(590, 236, 18, "#6a6760") + crate(300, 250);
}

/** Icon for a move in the preview's action-bar strip. */
function beatIcon(b) {
  if (b.weapon === "claw" || b.weapon === "bite") return "fa-solid fa-paw";
  if (b.weapon === "warglaive") return b.style === "ranged" ? "fa-solid fa-circle-notch" : "fa-solid fa-moon";
  if (b.weapon === "dagger") return "fa-solid fa-khanda";
  if (b.weapon === "flurry" || b.weapon === "unarmed") return "fa-solid fa-hand-fist";
  return { melee: "fa-solid fa-gavel", ranged: "fa-solid fa-bullseye", gun: "fa-solid fa-gun", projectile: "fa-solid fa-meteor", burst: "fa-solid fa-burst", heal: "fa-solid fa-hand-holding-heart", buff: "fa-solid fa-shield-heart" }[b.style] ?? "fa-solid fa-star";
}

/**
 * The class preview: an overhead battle map with the hero's token and a training dummy,
 * plus the Azeroth Combat pieces (stance, reach ring, reticle, area, popup, banner,
 * Confirm, status aura). scripts/demo.js drives it.
 */
export function renderArena(classKey, spec, faction, heroArt = null) {
  const c = CLASSES[classKey];
  const f = faction ?? "neutral";
  const initials = c.label.split(" ").map((w) => w[0]).join("");
  const { hero, dummy, token: R } = SCENE;
  return `
  <div class="acc-arena acc-top acc-arena-${f}" data-class="${classKey}" data-spec="${esc(spec ?? "")}" style="--class-color:${c.color}">
    <svg viewBox="0 0 ${SCENE.w} ${SCENE.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(spec ? `${spec} ${c.label}` : c.label)} combat preview on a battle map">
      <defs>
        <pattern id="ov-ground-horde" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="#8a4a26"/><circle cx="12" cy="18" r="2" fill="#6e3618"/><circle cx="52" cy="60" r="3" fill="#9c5a30"/><circle cx="66" cy="14" r="1.6" fill="#5e2e14"/><path d="M4 70 L18 62 L26 66" stroke="#6a3416" stroke-width="1.5" fill="none"/><path d="M44 28 L56 34 L62 30" stroke="#6a3416" stroke-width="1.2" fill="none"/></pattern>
        <pattern id="ov-ground-alliance" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="#4f7a34"/><path d="M10 14 l2 -6 l2 6 M50 52 l2 -6 l2 6 M64 20 l2 -5 l2 5 M24 64 l2 -5 l2 5" stroke="#6a9a44" stroke-width="1.4" fill="none"/><circle cx="36" cy="30" r="1.8" fill="#e8e2a0"/><circle cx="70" cy="70" r="1.6" fill="#f0b8d8"/><circle cx="8" cy="44" r="2.5" fill="#44702c"/></pattern>
        <pattern id="ov-ground-neutral" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="#6f6a5e"/><path d="M0 40 H80 M40 0 V40 M20 40 V80 M60 40 V80" stroke="#57534a" stroke-width="2"/><circle cx="14" cy="16" r="2" fill="#7c776a"/><circle cx="58" cy="62" r="2.4" fill="#615c52"/></pattern>
        <pattern id="ov-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0 H0 V40" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1"/></pattern>
        <radialGradient id="ov-vignette" cx="50%" cy="50%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".55"/></radialGradient>
        <radialGradient id="ov-fireglow"><stop offset="0%" stop-color="#ffb347" stop-opacity=".9"/><stop offset="100%" stop-color="#ff5a00" stop-opacity="0"/></radialGradient>
        <radialGradient id="ov-hero-fill" cx="40%" cy="35%"><stop offset="0%" stop-color="color-mix(in srgb, var(--class-color) 70%, #fff)"/><stop offset="55%" stop-color="var(--class-color)"/><stop offset="100%" stop-color="color-mix(in srgb, var(--class-color) 35%, #000)"/></radialGradient>
        <radialGradient id="ov-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="white" stop-opacity="0.95"/><stop offset="45%" stop-color="var(--fx)" stop-opacity="0.85"/><stop offset="100%" stop-color="var(--fx)" stop-opacity="0"/></radialGradient>
        <radialGradient id="ov-st-glow" cx="50%" cy="50%" r="50%"><stop offset="55%" stop-color="var(--st)" stop-opacity="0"/><stop offset="82%" stop-color="var(--st)" stop-opacity="0.7"/><stop offset="100%" stop-color="var(--st)" stop-opacity="0"/></radialGradient>
        <filter id="ov-shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="2" dy="3" stdDeviation="2" flood-color="#000" flood-opacity=".6"/></filter>
      </defs>
      <g class="ov-map">
        <rect width="${SCENE.w}" height="${SCENE.h}" fill="url(#ov-ground-${f})"/>
        ${scenery(f)}
        <rect width="${SCENE.w}" height="${SCENE.h}" fill="url(#ov-grid)"/>
      </g>

      <g class="ov-groundfx">
        <circle class="ov-reach" cx="${hero.x}" cy="${hero.y}" r="58"/>
        <g class="acc-area"><circle class="ar-circle" r="100"/><circle class="ar-burst" r="98"/><path class="ar-cone" d=""/><path class="ar-line" d=""/></g>
        <circle class="acc-target-ring" cx="${dummy.x}" cy="${dummy.y}" r="${R + 6}"/>
      </g>

      <g class="ov-token ov-dummy" transform="translate(${dummy.x} ${dummy.y})">
        <circle class="acc-status acc-status-target" r="${R + 16}" fill="url(#ov-st-glow)"/>
        <g class="acc-dummy">
          <circle r="${R}" fill="#c9a86a" stroke="#b3261e" stroke-width="3" filter="url(#ov-shadow)"/>
          <circle r="${R - 6}" fill="none" stroke="#b3261e" stroke-width="3"/><circle r="${R - 12}" fill="#b3261e"/>
          <path d="M${-R + 3} 0 H${R - 3} M0 ${-R + 3} V${R - 3}" stroke="#7a5a2a" stroke-width="1.5" stroke-dasharray="3 3"/>
        </g>
        <g class="ov-status-icon" transform="translate(${-R + 2} ${-R + 2})"><rect x="-7" y="-7" width="14" height="14" rx="3"/><text y="4" text-anchor="middle"></text></g>
        <text class="ov-nameplate" y="${R + 14}" text-anchor="middle">Training Dummy</text>
      </g>

      <g class="ov-token ov-hero" style="transform: translate(${hero.x}px, ${hero.y}px)">
        <circle class="acc-status acc-status-self" r="${R + 16}" fill="url(#ov-st-glow)"/>
        <circle class="acc-self-ring" r="${R + 6}"/>
        <g class="acc-stance">
          <g class="st-aura"><circle r="${R + 10}" class="st-ring"/><circle r="${R + 4}" class="st-ring st-ring-2"/><circle r="${R + 16}" class="st-veil"/></g>
          <g class="st-main"></g><g class="st-off"></g>
        </g>
        <g class="ov-hero-body">
          <circle r="${R}" fill="url(#ov-hero-fill)" stroke="#111" stroke-width="1" filter="url(#ov-shadow)"/>
          ${heroArt ? `<clipPath id="ov-hero-clip"><circle r="${R - 1}"/></clipPath><image href="${esc(heroArt)}" x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}" preserveAspectRatio="xMidYMin slice" clip-path="url(#ov-hero-clip)"/>` : `<text class="ov-initials" y="6" text-anchor="middle">${esc(initials)}</text>`}
          <circle r="${R - 1.5}" fill="none" stroke="var(--class-color)" stroke-width="3"/>
          <circle r="${R + 1.5}" fill="none" stroke="#3fd06a" stroke-width="1.5" opacity=".85"/>
        </g>
        <g class="acc-stance-front"><g class="st-front"></g></g>
        <g class="ov-status-icon" transform="translate(${-R + 2} ${-R + 2})"><rect x="-7" y="-7" width="14" height="14" rx="3"/><text y="4" text-anchor="middle"></text></g>
        <text class="ov-nameplate" y="${R + 14}" text-anchor="middle">${esc(c.label)}</text>
      </g>

      <g class="acc-fx"></g>

      <g class="acc-reticle" style="transform: translate(${hero.x + 40}px, ${hero.y}px)">
        <circle r="15" class="rt-ring"/><circle r="3" class="rt-dot"/>
        <path class="rt-tick" d="M0 -22 L0 -12 M0 12 L0 22 M-22 0 L-12 0 M12 0 L22 0"/>
      </g>
      <rect class="ov-vignette" width="${SCENE.w}" height="${SCENE.h}" fill="url(#ov-vignette)" pointer-events="none"/>
    </svg>
    <div class="acc-ab-banner"><div class="acc-ab-title"></div><div class="acc-ab-text"></div></div>
    <div class="acc-ab-popup"><div class="acc-ab-q"></div><div class="acc-ab-btns"><span class="acc-ab-btn acc-ab-yes">Cast</span><span class="acc-ab-btn">Cancel</span></div></div>
    <div class="acc-ab-confirm"><span class="acc-ab-go">Confirm</span><span class="acc-ab-cancel"><i class="fa-solid fa-xmark"></i> <span>Cancel</span></span></div>
    <div class="acc-ab-status"></div>
    <div class="acc-arena-caption"><span class="acc-arena-beat"></span></div>
  </div>`;
}

/* ------------------------------ origin ------------------------------ */

function renderOrigin(state) {
  const showAll = state.originFilter === "all";
  const visible = ORIGINS.filter((o) => showAll || o.faction === "neutral" || !state.faction || state.faction === "neutral" || o.faction === state.faction);
  const regions = [...new Set(visible.map((o) => `${o.faction}|${o.region}`))];
  const order = { horde: 0, alliance: 1, neutral: 2 };
  regions.sort((a, b) => order[a.split("|")[0]] - order[b.split("|")[0]] || a.localeCompare(b));
  const cards = regions.map((r) => {
    const [fac, region] = r.split("|");
    const list = visible.filter((o) => o.faction === fac && o.region === region).map((o) => `
      <button type="button" class="acc-origin ${state.origin === o.id ? "selected" : ""} acc-of-${o.faction}" data-action="pick" data-field="origin" data-value="${o.id}">
        <span class="acc-origin-name">${esc(o.name)}</span><span class="acc-origin-meta">${esc(o.background)} · ${esc(FACTIONS[o.faction].label)}</span>
      </button>`).join("");
    return `<div class="acc-group"><div class="acc-group-title">${esc(region)}</div><div class="acc-origin-grid">${list}</div></div>`;
  }).join("");

  const main = `<h2 class="acc-title">Where do you come from?</h2>
    <div class="acc-filter">
      <button type="button" class="acc-chip ${!showAll ? "selected" : ""}" data-action="pick" data-field="originFilter" data-value="mine">My faction and neutral</button>
      <button type="button" class="acc-chip ${showAll ? "selected" : ""}" data-action="pick" data-field="originFilter" data-value="all">All of Azeroth</button>
    </div>
    ${cards}
    <div class="acc-group"><div class="acc-group-title">Your own story</div>
      <button type="button" class="acc-origin acc-origin-custom ${state.origin === "custom" ? "selected" : ""}" data-action="pick" data-field="origin" data-value="custom">
        <span class="acc-origin-name"><i class="fa-solid fa-pen-nib"></i> Write your own origin</span><span class="acc-origin-meta">Any place, any past</span>
      </button>
    </div>`;

  const o = selectedOrigin(state);
  let side = `<h3>Choose an origin</h3><p>Every origin is a real place in Azeroth with a hook into the Honor's End story. Or write your own.</p>`;
  if (o?.custom) {
    const c = state.customOrigin ?? {};
    side = `<h3>Your own origin</h3>
      <label class="acc-label">Origin name</label><input type="text" name="customOrigin.name" value="${esc(c.name)}" placeholder="Ex. Smuggler of the Southfury">
      <label class="acc-label">Region</label><input type="text" name="customOrigin.region" list="acc-locations" value="${esc(c.region)}" placeholder="Ex. Durotar">
      <label class="acc-label">Suggested background</label><input type="text" name="customOrigin.background" list="acc-backgrounds" value="${esc(c.background)}" placeholder="Ex. Criminal">
      <label class="acc-label">Your story</label><textarea name="customOrigin.summary" rows="4" placeholder="Where you're from and what brought you to the war.">${esc(c.summary)}</textarea>`;
  } else if (o) {
    side = `<h3>${esc(o.name)}</h3><p class="acc-origin-region">${esc(o.region)} · ${esc(FACTIONS[o.faction].label)}</p>
      <p>${esc(o.summary)}</p>
      <p><strong>Background:</strong> ${esc(o.name)}, made from this origin (like ${esc(o.background)}). You can change it in the Background step.<br><strong>Suggested renown:</strong> ${esc(o.renown)}</p>
      <p class="acc-hook"><i class="fa-solid fa-link"></i> ${esc(o.hook)}</p>`;
  }
  side += `<hr><label class="acc-label">Personal tie to the story (optional)</label>
    <select name="tie"><option value="">Choose a tie, or write one below</option>${STORY_TIES.map((t) => `<option value="${esc(t)}" ${state.tie === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
    <textarea name="customTie" rows="2" placeholder="Or write your own tie to a character in the story">${esc(state.customTie)}</textarea>`;
  return { main, side };
}

/* ----------------------------- identity ----------------------------- */

function renderIdentity(state) {
  const fields = IDENTITY.map((f) => `
    <div class="acc-field ${f.required ? "required" : ""}">
      <label class="acc-label">${esc(f.label)}${f.required ? " *" : ""}</label>
      <input type="text" name="identity.${f.key}" value="${esc(state.identity?.[f.key])}" placeholder="${esc(f.hint)}" ${f.list ? `list="acc-${f.list}"` : ""}>
    </div>`).join("");
  return {
    main: `<h2 class="acc-title">Who are they?</h2><div class="acc-field-grid">${fields}</div>`,
    side: `<h3>Identity</h3><p>Only the name is required. Everything else helps your GM weave you into the story.</p><p class="acc-note">Place of birth and Nationality suggest real places in Azeroth as you type, but you can write anything.</p>`,
  };
}

/* ------------------------------ sections ---------------------------- */

function renderSection(state, id) {
  const s = SECTIONS.find((x) => x.id === id);
  if (!s) return { main: "", side: "" };
  const qs = s.questions.map((q) => {
    if (q.parts) {
      const parts = q.parts.map((p) => `
        <div class="acc-part"><label class="acc-sublabel">${esc(p.label)}</label>
        <textarea name="answers.${q.key}.${p.key}" rows="2">${esc(getAnswer(state, q.key, p.key))}</textarea></div>`).join("");
      return `<div class="acc-question"><div class="acc-q">${esc(q.label)}</div>${q.hint ? `<div class="acc-hint">${esc(q.hint)}</div>` : ""}<div class="acc-parts">${parts}</div></div>`;
    }
    const input = q.short
      ? `<input type="text" name="answers.${q.key}" value="${esc(getAnswer(state, q.key))}">`
      : `<textarea name="answers.${q.key}" rows="${q.tall ? 10 : 3}">${esc(getAnswer(state, q.key))}</textarea>`;
    return `<div class="acc-question"><div class="acc-q">${esc(q.label)}</div><div class="acc-hint">${esc(q.hint ?? "")}</div>${input}</div>`;
  }).join("");
  return {
    main: `<h2 class="acc-title">${s.icon} ${esc(s.title)}</h2>${qs}`,
    side: `<h3>${s.icon} ${esc(s.title)}</h3><p>Answer as much or as little as you like. Short notes are fine; you can come back any time before you create the character.</p><p class="acc-note">Your answers save automatically in this browser.</p>`,
  };
}

/* ------------------------------- review ----------------------------- */

function renderReview(state, ctx) {
  const problems = validate(state);
  const cls = CLASSES[state.classKey];
  const sp = SPECIES[state.species];
  const o = selectedOrigin(state);
  const rows = [
    ["Name", state.identity?.name],
    ["Faction", FACTIONS[state.faction]?.label],
    ["Species", sp ? `${sp.label}${state.speciesOption ? ` (${state.speciesOption})` : ""}` : ""],
    ["Class", cls ? `${cls.label}${state.spec ? ` — ${state.spec}` : ""}` : ""],
    ["Origin", o ? `${o.name}${o.region ? `, ${o.region}` : ""}` : ""],
    ["Story tie", state.customTie || state.tie],
  ];
  const owned = ctx.ownedActors ?? [];
  const main = `<h2 class="acc-title">Review your hero</h2>
    <div class="acc-review-card ${artOf(ctx, "class", state.classKey) || artOf(ctx, "species", state.species) ? "has-art" : ""}" style="--class-color:${cls?.color ?? "#c9a227"}">
      ${artOf(ctx, "class", state.classKey) || artOf(ctx, "species", state.species) ? `<div class="acc-review-art">${[artOf(ctx, "species", state.species), artOf(ctx, "class", state.classKey)].filter(Boolean).map((src) => `<img src="${esc(src)}" alt="">`).join("")}</div>` : ""}
      <div class="acc-review-name">${esc(state.identity?.name || "Unnamed hero")}</div>
      <div class="acc-review-sub">${esc([sp?.label, cls?.label].filter(Boolean).join(" "))}${state.identity?.nickname ? ` · “${esc(state.identity.nickname)}”` : ""}</div>
      <table class="acc-review-table">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v ? esc(v) : '<span class="acc-missing">—</span>'}</td></tr>`).join("")}</table>
      <div class="acc-review-sub2">Build</div>
      <table class="acc-review-table">${buildSummaryRows(state, ctx).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v ? esc(v) : '<span class="acc-missing">—</span>'}</td></tr>`).join("")}</table>
      <p>${answeredCount(state)} of ${questionCount()} character details written.</p>
    </div>
    ${problems.length ? `<div class="acc-problems"><strong>Before you can create this character:</strong><ul>${problems.map(([step, msg]) => `<li><a data-action="goto" data-step="${step}">${esc(msg)}</a></li>`).join("")}</ul></div>` : ""}`;
  const editing = state.editing ? owned.find((a) => a.id === state.editing) ?? { name: state.identity?.name || "your character" } : null;
  const side = editing ? `<h3>Save changes</h3>
    <p>Saving updates <b>${esc(editing.name)}</b>: name, details, faction, species, class and story notes.</p>
    <p class="acc-note">When you save, you'll see what changes on the sheet (species, background, level, subclass, spells, gear) and can untick anything. The creator's part of the biography is updated; anything you wrote yourself stays.</p>
    <button type="button" class="acc-btn acc-btn-gold acc-btn-wide" data-action="levelActor" data-actor-id="${esc(state.editing)}"><i class="fa-solid fa-angles-up"></i> Level up</button>
    <label class="acc-check"><input type="checkbox" name="options.replaceBio" ${state.options?.replaceBio ? "checked" : ""}> Rewrite the whole biography</label>
    <label class="acc-check"><input type="checkbox" name="options.journal" ${state.options?.journal ? "checked" : ""}> Also make a character dossier journal</label>
    <p class="acc-note">Nothing is removed unless you replace it, and the character is never leveled down. Ability scores change only if you edited them here.</p>
    <button type="button" class="acc-btn acc-btn-ghost" data-action="stopEdit"><i class="fa-solid fa-arrow-left"></i> Stop editing</button>`
    : `<h3>Create</h3>
    <label class="acc-label">Save to</label>
    <select name="options.mode">
      <option value="new" ${state.options?.mode === "new" ? "selected" : ""}>A new character</option>
      ${owned.map((a) => `<option value="${esc(a.id)}" ${state.options?.mode === a.id ? "selected" : ""}>Update: ${esc(a.name)}</option>`).join("")}
    </select>
    <label class="acc-check"><input type="checkbox" name="options.journal" ${state.options?.journal ? "checked" : ""}> Also make a character dossier journal</label>
    <label class="acc-check"><input type="checkbox" name="options.assign" ${state.options?.assign ? "checked" : ""}> Make this my assigned character</label>
    <label class="acc-check"><input type="checkbox" name="build.apply" ${state.build?.apply !== false ? "checked" : ""}> Build the sheet now: class, subclass, species, background, level-ups, spells and equipment</label>
    <p class="acc-note">Everything you wrote goes into the character's biography. With "Build the sheet now", dnd5e's level-up windows open one after another for your choices (hit points, skills, feats); book features arrive at the right levels.</p>
    <button type="button" class="acc-btn acc-btn-ghost" data-action="reset"><i class="fa-solid fa-rotate-left"></i> Start over</button>`;
  return { main, side };
}

/* ------------------------------ biography --------------------------- */

export function buildBiography(state) {
  const cls = CLASSES[state.classKey];
  const sp = SPECIES[state.species];
  const o = selectedOrigin(state);
  const fac = FACTIONS[state.faction];
  const row = (k, v) => (v ? `<tr><th>${esc(k)}</th><td>${multiline(v)}</td></tr>` : "");
  let html = `<h2>${esc(state.identity?.name || "Unnamed hero")}</h2>`;
  html += `<table>${row("Faction", fac?.label)}${row("Species", sp ? `${sp.label}${state.speciesOption ? ` (${state.speciesOption})` : ""}` : "")}${row("Class", cls ? `${cls.label}${state.spec ? ` — ${state.spec}` : ""}` : "")}${row("D&D build", cls?.build)}${row("Origin", o ? `${o.name}${o.region ? `, ${o.region}` : ""}` : "")}${row("Suggested background", o?.background)}${row("Suggested renown", o?.renown)}${row("Story tie", state.customTie || state.tie)}</table>`;
  if (o?.summary) html += `<p>${multiline(o.summary)}</p>`;
  if (o?.hook) html += `<p><em>Campaign hook:</em> ${esc(o.hook)}</p>`;

  const idRows = IDENTITY.filter((f) => f.key !== "name").map((f) => row(f.label, state.identity?.[f.key])).join("");
  if (idRows) html += `<h3>Identity</h3><table>${idRows}</table>`;

  for (const s of SECTIONS) {
    let body = "";
    for (const q of s.questions) {
      if (q.parts) {
        const parts = q.parts.map((p) => [p.label, getAnswer(state, q.key, p.key)]).filter(([, v]) => String(v).trim());
        if (parts.length) body += `<p><strong>${esc(q.label)}</strong></p><ul>${parts.map(([l, v]) => `<li><em>${esc(l)}</em> ${multiline(v)}</li>`).join("")}</ul>`;
      } else {
        const v = getAnswer(state, q.key);
        if (String(v).trim()) body += `<p><strong>${esc(q.label)}</strong><br>${multiline(v)}</p>`;
      }
    }
    if (body) html += `<h3>${s.icon} ${esc(s.title)}</h3>${body}`;
  }
  return html;
}

/* Short fields for dnd5e's built-in character details. */
export function detailsFields(state) {
  const a = (k) => getAnswer(state, k);
  return {
    gender: state.identity?.gender ?? "",
    age: state.identity?.age ?? "",
    height: state.identity?.height ?? "",
    appearance: a("looks_overall"),
    trait: a("pers_kind"),
    ideal: a("psy_worldview"),
    bond: a("id_drives"),
    flaw: a("pers_weaknesses"),
  };
}
