/**
 * Azeroth Character Creator — the splash screen: a landing page in the spirit of a game's login screen.
 * Original art only (a night sky, mountains, fog and embers drawn in CSS and SVG), or your own picture.
 */
import { CLASSES, SPECIES, FACTIONS } from "./data.js";
import { sceneBack, sceneFront, TAGLINE } from "./splash-scene.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Has the player started a character? */
export function hasProgress(state) {
  return !!(state.faction || state.species || state.classKey || state.origin || String(state.identity?.name ?? "").trim());
}

function draftLine(state) {
  const name = String(state.identity?.name ?? "").trim();
  const bits = [SPECIES[state.species]?.label, state.spec, CLASSES[state.classKey]?.label].filter(Boolean).join(" ");
  return [name || "Unnamed hero", bits].filter(Boolean).join(", ");
}

function embers(n = 26) {
  let out = "";
  for (let i = 0; i < n; i++) {
    const left = (i * 37) % 100, delay = ((i * 1.7) % 9).toFixed(2), dur = (7 + ((i * 13) % 7)).toFixed(1), size = 2 + (i % 3);
    out += `<span class="acc-ember" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s;width:${size}px;height:${size}px"></span>`;
  }
  return out;
}

function mountains() {
  return `<svg class="acc-splash-mountains" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
    <path class="far" d="M0 210 L90 150 L170 185 L260 110 L340 170 L430 95 L520 160 L600 120 L690 175 L780 100 L870 165 L960 115 L1050 170 L1130 135 L1200 160 L1200 300 L0 300 Z"/>
    <path class="mid" d="M0 245 L120 190 L210 230 L320 160 L420 225 L500 185 L610 240 L720 170 L820 230 L930 180 L1040 235 L1120 200 L1200 225 L1200 300 L0 300 Z"/>
    <path class="near" d="M0 275 L150 240 L260 268 L380 228 L520 270 L650 236 L790 272 L900 242 L1040 274 L1200 250 L1200 300 L0 300 Z"/>
  </svg>`;
}

/**
 * ctx: { splashArt, version, realm, musicOn, isGM, credits: bool }
 */
export function renderSplash(state, ctx = {}) {
  const progress = hasProgress(state);
  const fac = FACTIONS[state.faction];
  const realm = ctx.realm || "Honor's End";
  return `
  <div class="acc-splash ${ctx.splashArt ? "has-art" : ""} sc-${ctx.motion ?? "full"}" data-motion="${ctx.motion ?? "full"}">
    <div class="acc-splash-bg">
      <div class="acc-splash-cam">
        ${ctx.splashArt ? `<img class="acc-splash-art" src="${esc(ctx.splashArt)}" alt="">` : `${sceneBack()}<canvas class="sc-canvas-sky"></canvas>${sceneFront()}`}
        <canvas class="sc-canvas-front"></canvas>
      </div>
      <div class="sc-flash"></div>
      <div class="acc-splash-fog f1"></div><div class="acc-splash-fog f2"></div>
      <div class="acc-splash-vignette"></div>
    </div>

    <button type="button" class="acc-splash-mute" data-action="musicToggle" data-tooltip="${ctx.musicOn ? "Mute the music" : "Play the music"}"><i class="fa-solid ${ctx.musicOn ? "fa-volume-high" : "fa-volume-xmark"}"></i></button>

    <header class="acc-splash-title">
      <div class="acc-splash-crest"><i class="fa-solid fa-dragon"></i></div>
      <h1>Azeroth</h1>
      <div class="acc-splash-sub">Character Creator</div>
      <div class="acc-splash-banner">${esc(realm)}</div>
      <div class="acc-splash-tagline">${esc(ctx.tagline ?? TAGLINE)}</div>
    </header>

    <div class="acc-splash-center">
      ${progress ? `<button type="button" class="acc-splash-btn primary" data-action="splashContinue"><span>${ctx.editing ? "Continue Editing" : "Continue"}</span><small>${esc(draftLine(state))}</small></button>` : ""}
      <button type="button" class="acc-splash-btn ${progress ? "" : "primary"}" data-action="splashNew"><span>Create New Character</span></button>
      <button type="button" class="acc-splash-btn" data-action="splashPick"><span>Update Existing Character</span></button>
    </div>

    <aside class="acc-splash-realm">
      <div class="acc-splash-realm-head">Realm</div>
      <div class="acc-splash-realm-row"><span class="dot"></span><b>${esc(realm)}</b></div>
      <div class="acc-splash-realm-meta">Campaign · ${esc(game?.system?.title ?? "D&D 5e")}</div>
      ${fac ? `<div class="acc-splash-realm-meta">Your banner: <span class="acc-splash-fac acc-splash-fac-${esc(state.faction)}">${esc(fac.label)}</span></div>` : ""}
    </aside>

    <nav class="acc-splash-menu">
      ${ctx.isGM ? `<button type="button" class="acc-splash-small" data-action="splashOptions">Options</button>` : ""}
      <button type="button" class="acc-splash-small" data-action="splashCredits">Credits</button>
      <button type="button" class="acc-splash-small" data-action="splashQuit">Quit</button>
    </nav>

    <footer class="acc-splash-foot">
      <span>Azeroth Character Creator v${esc(ctx.version ?? "")}</span>
      <span class="acc-splash-legal">A fan-made tool for the Honor's End campaign. Not affiliated with or endorsed by Blizzard Entertainment.</span>
    </footer>

    ${ctx.picking ? `<div class="acc-splash-credits acc-splash-picker">
      <div class="acc-splash-credits-box">
        <h2>Your Characters</h2>
        ${(ctx.characters ?? []).length ? `<div class="acc-pick-list">${ctx.characters.map((c) => `
          <div class="acc-pick">
            <img src="${esc(c.img || "icons/svg/mystery-man.svg")}" alt="">
            <span class="acc-pick-name">${esc(c.name)}</span>
            <span class="acc-pick-line">${esc(c.line || "No class yet")}</span>
            ${c.made ? '<span class="acc-pick-tag">Made in the creator</span>' : "<span></span>"}
            <div class="acc-pick-actions">
              <button type="button" class="acc-splash-small" data-action="editActor" data-actor-id="${esc(c.id)}"><i class="fa-solid fa-user-pen"></i> Update</button>
              <button type="button" class="acc-splash-small acc-pick-level" data-action="levelActor" data-actor-id="${esc(c.id)}" ${c.canLevel ? "" : "disabled"}><i class="fa-solid fa-angles-up"></i> Level Up</button>
            </div>
          </div>`).join("")}</div>
          <p class="acc-note"><b>Update</b> changes anything about the character. <b>Level Up</b> opens dnd5e's level-up window; spellcasters then pick their new spells.</p>`
        : `<p>You don't have any characters yet. Create one first.</p>`}
        <div class="acc-pick-close"><button type="button" class="acc-splash-small" data-action="splashPick">Back</button></div>
      </div></div>` : ""}
    ${ctx.credits ? `<div class="acc-splash-credits" data-action="splashCredits">
      <div class="acc-splash-credits-box">
        <h2>Credits</h2>
        <p>Made for the <b>Honor's End</b> campaign, a Horde-focused adventure using <i>D&D: World of Warcraft</i>.</p>
        <p>Built on Foundry VTT and the dnd5e system. Animations through Sequencer and JB2A when installed.</p>
        <p>The music, sound effects and splash art were made for these modules. Art and music you add come from your own library.</p>
        <p class="acc-note">World of Warcraft and Warcraft are trademarks of Blizzard Entertainment. This module is unofficial.</p>
        <p class="acc-note">Click anywhere to close.</p>
      </div></div>` : ""}
  </div>`;
}
