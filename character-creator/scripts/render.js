/**
 * Azeroth Character Creator — pure rendering functions (state → HTML strings).
 * No Foundry globals here, so it can be tested outside Foundry.
 */
import {
  FACTIONS, SPECIES, CLASSES, ORIGINS, STORY_TIES, LOCATIONS, NATIONS, IDENTITY, SECTIONS, STEPS,
  BACKGROUNDS, ELEMENT_COLORS, speciesFaction, beatsFor,
} from "./data.js";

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
      <div class="acc-brand"><i class="fa-solid fa-dragon"></i> Azeroth<br><small>Character Creator</small></div>
      ${nav}
      <div class="acc-progress" title="Questions answered">
        <div class="acc-progress-bar" style="width:${Math.round((answeredCount(state) / questionCount()) * 100)}%"></div>
        <span>${answeredCount(state)} / ${questionCount()} details written</span>
      </div>
    </nav>
    <main class="acc-main" data-step="${step.id}">${main}</main>
    <aside class="acc-side">${side}</aside>
    <footer class="acc-foot">
      <button type="button" class="acc-btn" data-action="back" ${idx <= 0 ? "disabled" : ""}><i class="fa-solid fa-chevron-left"></i> Back</button>
      <span class="acc-step-count">Step ${idx + 1} of ${STEPS.length}: ${esc(step.label)}</span>
      ${step.id === "review"
        ? `<button type="button" class="acc-btn acc-btn-gold" data-action="create"><i class="fa-solid fa-feather-pointed"></i> ${state.options?.mode && state.options.mode !== "new" ? "Update character" : "Create character"}</button>`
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
    case "faction": return renderFaction(state);
    case "species": return renderSpecies(state);
    case "class": return renderClass(state, ctx);
    case "origin": return renderOrigin(state);
    case "identity": return renderIdentity(state);
    case "review": return renderReview(state, ctx);
    default: return renderSection(state, id);
  }
}

/* ------------------------------ faction ----------------------------- */

function renderFaction(state) {
  const cards = Object.entries(FACTIONS).map(([key, f]) => `
    <button type="button" class="acc-faction-card acc-fc-${key} ${state.faction === key ? "selected" : ""}" data-action="pick" data-field="faction" data-value="${key}">
      <i class="${f.icon} acc-crest"></i>
      <span class="acc-faction-name">${esc(f.label)}</span>
      <span class="acc-faction-motto">${esc(f.motto)}</span>
    </button>`).join("");
  const f = FACTIONS[state.faction];
  return {
    main: `<h2 class="acc-title">Choose your allegiance</h2><div class="acc-faction-row">${cards}</div>`,
    side: f
      ? `<h3>${esc(f.label)}</h3><p>${esc(f.blurb)}</p><p class="acc-note">Honor's End is a Horde-focused campaign. Alliance and neutral characters have their own ways into the party.</p>`
      : `<h3>Welcome to Azeroth</h3><p>Every hero begins with a banner. Choose the side your character stands with when the war begins. You can still pick any species and class.</p>`,
  };
}

/* ------------------------------ species ----------------------------- */

function renderSpecies(state) {
  const order = ["horde", "both", "alliance"];
  const groups = { horde: "Horde", both: "Either faction", alliance: "Alliance" };
  const main = order.map((g) => {
    const tiles = Object.entries(SPECIES).filter(([, s]) => s.faction === g).map(([key, s]) => `
      <button type="button" class="acc-tile ${state.species === key ? "selected" : ""}" data-action="pick" data-field="species" data-value="${key}">
        <span class="acc-tile-crest"><i class="${s.icon}"></i></span><span class="acc-tile-name">${esc(s.label)}</span>
      </button>`).join("");
    return `<div class="acc-group"><div class="acc-group-title">${groups[g]}</div><div class="acc-tile-grid">${tiles}</div></div>`;
  }).join("");

  const s = SPECIES[state.species];
  let side = `<h3>Choose a species</h3><p>D&D: World of Warcraft offers 16 species. Species tied to a faction can still join the other side, as outsiders with a story to tell.</p>`;
  if (s) {
    const lean = speciesFaction(state.species, state.speciesOption);
    const mismatch = state.faction && lean !== "both" && state.faction !== "neutral" && lean !== state.faction;
    side = `<h3>${esc(s.label)}</h3>
      <p>${esc(s.blurb)}</p>
      <p><strong>Homeland:</strong> ${esc(s.homeland)}</p>
      <label class="acc-label">${esc(s.optionLabel)}</label>
      <input type="text" name="speciesOption" list="acc-species-options" value="${esc(state.speciesOption)}" placeholder="Choose or write your own">
      <datalist id="acc-species-options">${s.options.map((o) => `<option value="${esc(o)}"></option>`).join("")}</datalist>
      ${mismatch ? `<p class="acc-warn"><i class="fa-solid fa-circle-exclamation"></i> ${esc(s.label)} usually stand with the ${esc(FACTIONS[lean]?.label)}. That's allowed: you'll be an outsider in the ${esc(FACTIONS[state.faction].label)}, and the Origin step has stories for that.</p>` : ""}
      <p class="acc-note">Use the book's species page for traits and starting renown.</p>`;
  }
  return { main: `<h2 class="acc-title">Choose your species</h2>${main}`, side };
}

/* ------------------------------- class ------------------------------ */

function renderClass(state, ctx) {
  const tiles = Object.entries(CLASSES).map(([key, c]) => {
    const locked = c.requires && state.species !== c.requires;
    return `<button type="button" class="acc-tile acc-class-tile ${state.classKey === key ? "selected" : ""} ${locked ? "locked" : ""}" style="--class-color:${c.color}" data-action="pick" data-field="classKey" data-value="${key}" ${locked ? `data-tooltip="Dracthyr only" aria-disabled="true"` : ""}>
      <span class="acc-tile-crest acc-class-crest">${esc(c.label.split(" ").map((w) => w[0]).join(""))}</span><span class="acc-tile-name">${esc(c.label)}</span>${c.hero ? '<span class="acc-hero-badge">Hero</span>' : ""}
    </button>`;
  }).join("");

  const c = CLASSES[state.classKey];
  const beats = c ? beatsFor(state.classKey, state.spec) : [];
  const arena = c ? renderArena(state.classKey, state.spec, state.faction) : `<div class="acc-arena-empty">Choose a class to see it fight.</div>`;
  const main = `<h2 class="acc-title">Choose your class</h2>
    <div class="acc-tile-grid acc-class-grid">${tiles}</div>
    <div class="acc-preview">
      <div class="acc-preview-head"><span><i class="fa-solid fa-film"></i> Combat preview</span>
      ${c ? (ctx.afx
        ? `<button type="button" class="acc-btn acc-btn-small" data-action="showcase"><i class="fa-solid fa-wand-sparkles"></i> Watch on the battlefield</button>`
        : `<span class="acc-note">Install Azeroth FX to watch this on the map.</span>`) : ""}</div>
      ${c ? `<p class="acc-note acc-preview-note">This is how each move plays with Azeroth Combat: confirm, ready stance, aim, Confirm, and the status it leaves. Click a move to replay it.</p>` : ""}
      ${arena}
      ${c ? `<ol class="acc-beats">${beats.map((b, i) => `<li data-beat="${i}" style="--fx:${ELEMENT_COLORS[b.element] ?? "#fff"}" data-tooltip="Play this move"><span class="acc-beat-icon"><i class="${beatIcon(b)}"></i>${b.crit ? '<b class="acc-beat-crit">!</b>' : ""}</span><span class="acc-beat-label">${esc(b.label)}</span></li>`).join("")}</ol>` : ""}
    </div>`;

  let side = `<h3>Choose a class</h3><p>The book brings all 13 World of Warcraft classes to D&D, built on the Player's Handbook classes with new subclasses and class skins.</p>`;
  if (c) {
    side = `<h3 style="color:${c.color}">${esc(c.label)}</h3>
      <p>${esc(c.blurb)}</p>
      <p><strong>D&D build:</strong> ${esc(c.build)}</p>
      <label class="acc-label">Specialization</label>
      <div class="acc-chips">${c.specs.map((sp) => `<button type="button" class="acc-chip ${state.spec === sp ? "selected" : ""}" data-action="pick" data-field="spec" data-value="${esc(sp)}">${esc(sp)}</button>`).join("")}</div>
      ${c.hero ? `<p class="acc-warn"><i class="fa-solid fa-crown"></i> Hero class: the book starts it at level 3 or higher. Check with your GM.</p>` : ""}
      ${c.requires && state.species !== c.requires ? `<p class="acc-warn"><i class="fa-solid fa-lock"></i> Only a ${esc(SPECIES[c.requires].label)} can be an ${esc(c.label)}. Change your species to unlock it.</p>` : ""}
      <p class="acc-note">Use the book's class pages for the exact rules.</p>`;
  }
  return { main, side };
}

/** Icon for a move in the preview's action-bar strip. */
function beatIcon(b) {
  if (b.weapon === "claw" || b.weapon === "bite") return "fa-solid fa-paw";
  if (b.weapon === "dagger") return "fa-solid fa-khanda";
  if (b.weapon === "flurry" || b.weapon === "unarmed") return "fa-solid fa-hand-fist";
  return { melee: "fa-solid fa-gavel", ranged: "fa-solid fa-bullseye", gun: "fa-solid fa-gun", projectile: "fa-solid fa-meteor", burst: "fa-solid fa-burst", heal: "fa-solid fa-hand-holding-heart", buff: "fa-solid fa-shield-heart" }[b.style] ?? "fa-solid fa-star";
}

/**
 * A 2D combat stage: the champion, a training dummy, an effects layer, and the
 * Azeroth Combat pieces (stance, range ring, reticle, area, popup, banner, Confirm, status aura).
 * scripts/demo.js drives it.
 */
export function renderArena(classKey, spec, faction) {
  const c = CLASSES[classKey];
  const pose = c.pose;
  const weapon = {
    melee: `<path class="acc-weapon" d="M150 92 L196 38" /><path class="acc-weapon-head" d="M190 30 L206 44 L198 52 Z" />`,
    ranged: `<path class="acc-weapon" d="M160 60 Q190 105 160 150" fill="none"/><path class="acc-string" d="M160 60 L160 150" />`,
    caster: `<path class="acc-weapon" d="M162 150 L172 52" /><circle class="acc-orb" cx="173" cy="48" r="9" />`,
  }[pose];
  return `
  <div class="acc-arena acc-arena-${faction ?? "neutral"}" data-class="${classKey}" style="--class-color:${c.color}">
    <svg viewBox="0 0 600 230" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(c.label)} combat preview">
      <defs>
        <radialGradient id="acc-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="white" stop-opacity="0.95"/><stop offset="45%" stop-color="var(--fx)" stop-opacity="0.85"/><stop offset="100%" stop-color="var(--fx)" stop-opacity="0"/></radialGradient>
        <radialGradient id="acc-st-glow" cx="50%" cy="50%" r="50%"><stop offset="40%" stop-color="var(--st)" stop-opacity="0"/><stop offset="80%" stop-color="var(--st)" stop-opacity="0.55"/><stop offset="100%" stop-color="var(--st)" stop-opacity="0"/></radialGradient>
        <linearGradient id="acc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" class="acc-sky-top"/><stop offset="100%" class="acc-sky-bottom"/></linearGradient>
      </defs>
      <rect x="0" y="0" width="600" height="230" fill="url(#acc-sky)"/>
      <path class="acc-hills" d="M0 170 Q80 130 160 160 T330 150 T480 158 T600 145 L600 230 L0 230 Z"/>
      <rect class="acc-ground" x="0" y="185" width="600" height="45"/>

      <!-- targeting on the ground -->
      <ellipse class="acc-range" cx="130" cy="188" rx="420" ry="44"/>
      <g class="acc-area">
        <ellipse class="ar-circle" cx="478" cy="182" rx="78" ry="18"/>
        <ellipse class="ar-burst" cx="130" cy="186" rx="120" ry="24"/>
        <path class="ar-cone" d="M150 160 L520 92 Q560 140 520 200 Z"/>
        <path class="ar-line" d="M150 112 L590 112 L590 142 L150 142 Z"/>
      </g>
      <ellipse class="acc-target-ring" cx="478" cy="188" rx="36" ry="8"/>
      <ellipse class="acc-self-ring" cx="130" cy="188" rx="42" ry="9"/>

      <!-- status auras -->
      <ellipse class="acc-status acc-status-target" cx="478" cy="130" rx="46" ry="70" fill="url(#acc-st-glow)"/>
      <ellipse class="acc-status acc-status-self" cx="130" cy="126" rx="48" ry="74" fill="url(#acc-st-glow)"/>

      <g class="acc-dummy">
        <rect x="474" y="96" width="8" height="92" class="acc-post"/>
        <rect x="452" y="110" width="52" height="10" rx="3" class="acc-post"/>
        <ellipse cx="478" cy="92" rx="18" ry="20" class="acc-sack"/>
        <ellipse cx="478" cy="140" rx="22" ry="30" class="acc-sack"/>
      </g>

      <!-- ready stance: spell aura and weapons held behind -->
      <g class="acc-stance">
        <g class="st-aura">
          <ellipse cx="130" cy="186" rx="46" ry="10" class="st-ring"/>
          <ellipse cx="130" cy="186" rx="34" ry="7" class="st-ring st-ring-2"/>
          <ellipse cx="130" cy="126" rx="40" ry="66" class="st-veil"/>
        </g>
        <g class="st-main" transform="translate(118 102) rotate(32)"></g>
        <g class="st-off" transform="translate(110 108) rotate(-38)"></g>
      </g>

      <g class="acc-champion acc-pose-${pose}">
        <ellipse cx="130" cy="188" rx="34" ry="6" class="acc-shadow"/>
        <path class="acc-cloak" d="M112 80 Q100 140 98 186 L162 186 Q158 140 148 80 Z"/>
        <path class="acc-body" d="M116 82 L144 82 L150 140 L110 140 Z"/>
        <path class="acc-legs" d="M114 140 L122 186 L130 186 L130 150 L132 186 L140 186 L146 140 Z"/>
        <circle class="acc-head" cx="130" cy="66" r="15"/>
        <path class="acc-arm" d="M144 92 L160 104"/>
        ${weapon}
      </g>
      <g class="acc-stance-front"><g class="st-front"></g></g>

      <g class="acc-fx">
        <circle class="fx-orb" cx="180" cy="100" r="13" fill="url(#acc-glow)"/>
        <path class="fx-trail" d="M180 100 L470 120"/>
        <path class="fx-arrow" d="M170 105 L196 105 M190 100 L198 105 L190 110"/>
        <circle class="fx-flash" cx="200" cy="96" r="14" fill="url(#acc-glow)"/>
        <path class="fx-streak" d="M205 100 L462 118"/>
        <path class="fx-slash" d="M440 70 Q500 110 455 170"/>
        <path class="fx-slash fx-slash-2" d="M505 72 Q450 115 500 168"/>
        <circle class="fx-impact" cx="478" cy="120" r="30" fill="url(#acc-glow)"/>
        <circle class="fx-burst" cx="478" cy="125" r="60" fill="url(#acc-glow)"/>
        <ellipse class="fx-aura" cx="130" cy="125" rx="46" ry="70"/>
        <g class="fx-heal"><circle cx="112" cy="170" r="5"/><circle cx="130" cy="176" r="4"/><circle cx="148" cy="168" r="5"/><circle cx="122" cy="160" r="3"/><circle cx="140" cy="158" r="3"/></g>
        <text class="fx-crit" x="478" y="52" text-anchor="middle">CRITICAL!</text>
        <text class="acc-float" x="478" y="70" text-anchor="middle"></text>
      </g>

      <!-- the aiming reticle -->
      <g class="acc-reticle" style="transform: translate(170px, 120px)">
        <circle r="15" class="rt-ring"/><circle r="3" class="rt-dot"/>
        <path class="rt-tick" d="M0 -22 L0 -12 M0 12 L0 22 M-22 0 L-12 0 M12 0 L22 0"/>
      </g>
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
      <p><strong>Suggested background:</strong> ${esc(o.background)}<br><strong>Suggested renown:</strong> ${esc(o.renown)}</p>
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
    <div class="acc-review-card" style="--class-color:${cls?.color ?? "#c9a227"}">
      <div class="acc-review-name">${esc(state.identity?.name || "Unnamed hero")}</div>
      <div class="acc-review-sub">${esc([sp?.label, cls?.label].filter(Boolean).join(" "))}${state.identity?.nickname ? ` · “${esc(state.identity.nickname)}”` : ""}</div>
      <table class="acc-review-table">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v ? esc(v) : '<span class="acc-missing">—</span>'}</td></tr>`).join("")}</table>
      <p>${answeredCount(state)} of ${questionCount()} character details written.</p>
    </div>
    ${problems.length ? `<div class="acc-problems"><strong>Before you can create this character:</strong><ul>${problems.map(([step, msg]) => `<li><a data-action="goto" data-step="${step}">${esc(msg)}</a></li>`).join("")}</ul></div>` : ""}`;
  const side = `<h3>Create</h3>
    <label class="acc-label">Save to</label>
    <select name="options.mode">
      <option value="new" ${state.options?.mode === "new" ? "selected" : ""}>A new character</option>
      ${owned.map((a) => `<option value="${esc(a.id)}" ${state.options?.mode === a.id ? "selected" : ""}>Update: ${esc(a.name)}</option>`).join("")}
    </select>
    <label class="acc-check"><input type="checkbox" name="options.journal" ${state.options?.journal ? "checked" : ""}> Also make a character dossier journal</label>
    <label class="acc-check"><input type="checkbox" name="options.assign" ${state.options?.assign ? "checked" : ""}> Make this my assigned character</label>
    <p class="acc-note">Everything you wrote goes into the character's biography. Then drag the book's species, class and background onto the sheet.</p>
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
