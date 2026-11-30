/**
 * Azeroth Character Creator — the "Build" steps (like a D&D Beyond builder):
 * level & subclass, background, ability scores, spells, equipment.
 * Pure rendering: state + a prepared view model (ctx.build) → HTML.
 */
import { CLASSES, SPECIES } from "./data.js";
import { ABILITY_KEYS, ABILITY_LABEL, STANDARD_ARRAY, POINT_COST, finalScores, pointsSpent, mod } from "./rules.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
const SCHOOL = { abj: "Abjuration", con: "Conjuration", div: "Divination", enc: "Enchantment", evo: "Evocation", ill: "Illusion", nec: "Necromancy", trs: "Transmutation" };

export const defaultBuild = () => ({
  level: null, classUuid: "", subclassUuid: "", speciesUuid: "", backgroundUuid: "",
  abilities: { method: "standard", standard: {}, point: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }, manual: {}, rolled: [], rollAssign: {} },
  spells: [], equipment: "gear", gold: "", apply: true,
});

function noRules(what) {
  return `<div class="acc-empty-rules"><i class="fa-solid fa-book"></i> No ${what} were found. The builder uses your world's items (anything you import with the Book Importer) and the dnd5e system's SRD compendiums. Make sure the dnd5e SRD compendiums are available, or import the content first. You can skip this step and add it on the sheet later.</div>`;
}

const sourceTag = (o) => (o?.source ? `<span class="acc-src">${esc(o.source)}</span>` : "");

/* --------------------------------- level --------------------------------- */

export function renderLevel(state, ctx) {
  const c = CLASSES[state.classKey];
  const b = state.build ?? defaultBuild();
  const vm = ctx.build ?? {};
  if (!c) return { main: `<h2 class="acc-title">Level & subclass</h2><p>Choose a class first.</p>`, side: "" };
  const level = b.level ?? (c.hero ? 3 : 1);
  const levels = Array.from({ length: 20 }, (_, n) => n + 1).map((n) => `<button type="button" class="acc-level ${n === level ? "selected" : ""} ${c.hero && n < 3 ? "acc-level-warn" : ""}" data-action="pick" data-field="build.level" data-value="${n}">${n}</button>`).join("");
  const classSel = vm.classOpts?.length
    ? `<select name="build.classUuid">${vm.classOpts.map((o) => `<option value="${esc(o.uuid)}" ${o.uuid === vm.classUuid ? "selected" : ""}>${esc(o.name)} (${esc(o.source)})</option>`).join("")}</select>`
    : noRules(`${c.base} class items`);
  const subSel = vm.subOpts?.length
    ? `<select name="build.subclassUuid"><option value="none" ${vm.subUuid === "none" ? "selected" : ""}>Choose later</option>${vm.subOpts.map((o) => `<option value="${esc(o.uuid)}" ${o.uuid === vm.subUuid ? "selected" : ""}>${esc(o.name)} (${esc(o.source)})${vm.guide?.subclass && o.name.toLowerCase() === vm.guide.subclass.toLowerCase() ? " ★" : ""}</option>`).join("")}</select>`
    : `<p class="acc-note">No ${esc(c.base)} subclasses found yet. Import the book's subclasses with the Book Importer, or add one on the sheet later.</p>`;
  const g = vm.guide;
  const guide = g ? `<div class="acc-guide"><div class="acc-guide-title"><i class="fa-solid fa-signs-post"></i> The book's ${esc(state.spec)} ${esc(c.label)} guide</div>
      <ul>${g.subclass ? `<li><b>Subclass:</b> ${esc(g.subclass)}</li>` : ""}${g.masteries?.length ? `<li><b>Weapon Mastery:</b> ${esc(g.masteries.join(", "))}</li>` : ""}${g.fightingStyle ? `<li><b>Fighting Style:</b> ${esc(g.fightingStyle)}</li>` : ""}${g.cantrips?.length ? `<li><b>Cantrips:</b> ${esc(g.cantrips.join(", "))}</li>` : ""}${g.spells?.length ? `<li><b>Spells:</b> ${esc(g.spells.join(", "))}</li>` : ""}${g.feats?.length ? `<li><b>Feats to consider:</b> ${esc(g.feats.join(", "))}</li>` : ""}</ul></div>` : "";
  const coming = vm.coming?.length ? `<div class="acc-coming"><div class="acc-guide-title"><i class="fa-solid fa-stairs"></i> Book features you'll get by level ${level}</div>
      <ol>${vm.coming.map((f) => `<li class="${f.level > level ? "later" : ""}"><span class="acc-coming-lv">${f.level}</span> ${esc(f.name)} <small>${esc(f.from)}</small></li>`).join("")}</ol></div>` : "";
  const main = `<h2 class="acc-title">Level & subclass</h2>
    <label class="acc-label">Starting level</label>
    <div class="acc-levels">${levels}</div>
    ${c.hero && level < 3 ? `<p class="acc-warn"><i class="fa-solid fa-crown"></i> ${esc(c.label)} is a hero class: the book starts it at level 3 or higher. Starting lower needs your GM's OK.</p>` : ""}
    <div class="acc-build-row">
      <div><label class="acc-label">${esc(c.label)} plays as a ${esc(c.base)}</label>${classSel}</div>
      <div><label class="acc-label">Subclass ${c.subLevel > 1 ? `(at level ${c.subLevel})` : "(from level 1)"}</label>${subSel}</div>
    </div>
    ${guide}${coming}`;
  const side = `<h3>Level & subclass</h3>
    <p>Pick your starting level and subclass. When you create the character, dnd5e's own level-up steps run for each level, so you'll choose hit points, skills, ability score improvements and feats along the way, just like leveling up on a sheet.</p>
    <p>Book features are added at the right level automatically, both now and every time you level up later.</p>`;
  return { main, side };
}

/* ------------------------------- background ------------------------------ */

export function renderBackground(state, ctx) {
  const b = state.build ?? defaultBuild();
  const vm = ctx.build ?? {};
  const opts = vm.bgOpts ?? [];
  if (!opts.length) return { main: `<h2 class="acc-title">Background</h2>${noRules("backgrounds")}`, side: "" };
  const tiles = opts.map((o) => `
    <button type="button" class="acc-origin acc-bg ${o.uuid === vm.bgUuid ? "selected" : ""}" data-action="pick" data-field="build.backgroundUuid" data-value="${esc(o.uuid)}">
      <span class="acc-origin-name">${esc(o.name)}${vm.bgSuggested && o.name.toLowerCase() === vm.bgSuggested.toLowerCase() ? ' <i class="fa-solid fa-star" title="Suggested by your origin"></i>' : ""}</span><span class="acc-origin-meta">${esc(o.source)}</span>
    </button>`).join("");
  const main = `<h2 class="acc-title">Background</h2>
    ${vm.bgSuggested ? `<p class="acc-note">Your origin suggests <b>${esc(vm.bgSuggested)}</b> ★.</p>` : ""}
    <div class="acc-origin-grid">${tiles}</div>`;
  const side = `<h3>Background</h3><p>In the 2024 rules your background gives your ability score increases, an Origin feat, skill proficiencies and starting equipment. You choose the details (which abilities get +2 and +1, for example) when the character is created.</p>`;
  return { main, side };
}

/* ----------------------------- ability scores ---------------------------- */

export function renderAbilities(state, ctx) {
  const b = state.build ?? defaultBuild();
  const ab = b.abilities ?? defaultBuild().abilities;
  const c = CLASSES[state.classKey];
  const tabs = [["standard", "Standard array"], ["point", "Point buy"], ["roll", "Roll"], ["manual", "Manual"]].map(([v, l]) => `<button type="button" class="acc-chip ${ab.method === v ? "selected" : ""}" data-action="pick" data-field="build.abilities.method" data-value="${v}">${l}</button>`).join("");
  const scores = finalScores(ab);
  let editor = "";
  if (ab.method === "point") {
    const left = 27 - pointsSpent(ab);
    editor = `<p class="acc-points ${left < 0 ? "bad" : ""}">Points left: <b>${left}</b> of 27</p>
      <div class="acc-ab-grid">${ABILITY_KEYS.map((k) => {
        const v = Number(ab.point?.[k] ?? 8);
        return `<div class="acc-ab"><div class="acc-ab-name">${ABILITY_LABEL[k]}</div>
          <div class="acc-ab-pb"><button type="button" data-action="ability" data-op="dec" data-key="${k}" ${v <= 8 ? "disabled" : ""}>−</button><span class="acc-ab-val">${v}</span><button type="button" data-action="ability" data-op="inc" data-key="${k}" ${v >= 15 || left < (POINT_COST[v + 1] ?? 99) - (POINT_COST[v] ?? 0) ? "disabled" : ""}>+</button></div>
          <div class="acc-ab-mod">${sign(mod(v))}</div><small>cost ${POINT_COST[v]}</small></div>`;
      }).join("")}</div>`;
  } else if (ab.method === "manual") {
    editor = `<div class="acc-ab-grid">${ABILITY_KEYS.map((k) => `<div class="acc-ab"><div class="acc-ab-name">${ABILITY_LABEL[k]}</div>
      <input type="number" min="3" max="20" name="build.abilities.manual.${k}" value="${esc(ab.manual?.[k] ?? "")}">
      <div class="acc-ab-mod">${scores[k] ? sign(mod(scores[k])) : "—"}</div></div>`).join("")}</div>`;
  } else {
    const pool = ab.method === "roll" ? ab.rolled ?? [] : STANDARD_ARRAY;
    if (ab.method === "roll" && !pool.length) editor = `<p class="acc-note">Roll 4d6 six times, dropping the lowest die each time, then assign the results.</p>`;
    const used = new Map();
    for (const k of ABILITY_KEYS) {
      const v = ab.method === "roll" ? ab.rollAssign?.[k] : ab.standard?.[k];
      if (v !== "" && v != null) used.set(String(v), (used.get(String(v)) ?? 0) + 1);
    }
    const dupe = ab.method === "standard" ? [...used.entries()].some(([v, n]) => n > STANDARD_ARRAY.filter((x) => String(x) === v).length) : [...used.values()].some((n) => n > 1);
    editor += `${ab.method === "roll" ? `<div class="acc-rolled">${pool.map((v, i) => `<span class="acc-die">${v}</span>`).join("")}<button type="button" class="acc-btn acc-btn-small" data-action="ability" data-op="roll"><i class="fa-solid fa-dice"></i> ${pool.length ? "Roll again" : "Roll"}</button></div>` : ""}
      ${pool.length ? `<div class="acc-ab-grid">${ABILITY_KEYS.map((k) => {
        const cur = ab.method === "roll" ? ab.rollAssign?.[k] : ab.standard?.[k];
        const assigned = ab.method === "roll" ? ab.rollAssign ?? {} : ab.standard ?? {};
        const opts = pool.map((v, i) => {
          const val = ab.method === "roll" ? i : v;
          const other = ABILITY_KEYS.find((o) => o !== k && assigned[o] !== "" && assigned[o] != null && String(assigned[o]) === String(val));
          return `<option value="${val}" ${String(cur) === String(val) ? "selected" : ""}>${v}${other ? ` (${ABILITY_LABEL[other].slice(0, 3).toUpperCase()}, swap)` : ""}</option>`;
        }).join("");
        return `<div class="acc-ab"><div class="acc-ab-name">${ABILITY_LABEL[k]}</div>
          <select name="build.abilities.${ab.method === "roll" ? "rollAssign" : "standard"}.${k}"><option value="">—</option>${opts}</select>
          <div class="acc-ab-mod">${scores[k] ? sign(mod(scores[k])) : "—"}</div></div>`;
      }).join("")}</div>` : ""}
      ${dupe ? `<p class="acc-warn"><i class="fa-solid fa-circle-exclamation"></i> Each number can be used once.</p>` : pool.length ? `<p class="acc-note">Each number can be used once. Picking one that's already taken swaps the two.</p>` : ""}`;
  }
  const main = `<h2 class="acc-title">Ability scores</h2>
    <div class="acc-chips">${tabs}</div>
    ${c ? `<button type="button" class="acc-btn acc-btn-small" data-action="ability" data-op="suggest"><i class="fa-solid fa-wand-magic-sparkles"></i> Suggest for a ${esc(c.label)} (${esc(c.base)})</button>` : ""}
    ${editor}`;
  const side = `<h3>Ability scores</h3><p>These are your base scores. Your background's increases (+2 and +1, or +1 to three) are added when the character is created, and level-up steps can raise them further.</p>
    <table class="acc-ab-summary">${ABILITY_KEYS.map((k) => `<tr><th>${ABILITY_LABEL[k]}</th><td>${scores[k] ?? "—"}</td><td>${scores[k] ? sign(mod(scores[k])) : ""}</td></tr>`).join("")}</table>`;
  return { main, side };
}

/* --------------------------------- spells -------------------------------- */

export function renderSpells(state, ctx) {
  const b = state.build ?? defaultBuild();
  const vm = ctx.build ?? {};
  const c = CLASSES[state.classKey];
  if (!c) return { main: `<h2 class="acc-title">Spells</h2><p>Choose a class first.</p>`, side: "" };
  if (vm.maxLevel == null || vm.maxLevel < 0) return { main: `<h2 class="acc-title">Spells</h2><p>${esc(c.label)}s (${esc(c.base)}s) don't prepare spells from a class list. Any spells from your subclass or species are added automatically. Skip ahead.</p>`, side: "" };
  const opts = vm.spellOpts ?? [];
  if (!opts.length) return { main: `<h2 class="acc-title">Spells</h2>${noRules("spells")}`, side: "" };
  const chosen = new Set(b.spells ?? []);
  const byLevel = new Map();
  for (const sp of opts) { if (!byLevel.has(sp.level)) byLevel.set(sp.level, []); byLevel.get(sp.level).push(sp); }
  const nCan = opts.filter((s) => s.level === 0 && chosen.has(s.uuid)).length;
  const nSp = opts.filter((s) => s.level > 0 && chosen.has(s.uuid)).length;
  const groups = [...byLevel.entries()].sort((a, b) => a[0] - b[0]).map(([lv, list]) => `
    <div class="acc-group"><div class="acc-group-title">${lv ? `Level ${lv}` : "Cantrips"}</div>
      <div class="acc-spell-grid">${list.map((sp) => `<label class="acc-spell ${chosen.has(sp.uuid) ? "on" : ""}">
        <input type="checkbox" data-action="spell" data-uuid="${esc(sp.uuid)}" ${chosen.has(sp.uuid) ? "checked" : ""}>
        ${sp.img ? `<img src="${esc(sp.img)}" alt="">` : ""}<span class="acc-spell-name">${esc(sp.name)}${sp.recommended ? ' <i class="fa-solid fa-star" title="Recommended by the book for your specialization"></i>' : ""}</span>
        <small>${esc(SCHOOL[sp.school] ?? "")}${sp.rank === 0 ? " · your world" : ""}</small></label>`).join("")}</div></div>`).join("");
  const main = `<h2 class="acc-title">Spells</h2>
    <div class="acc-spell-head">
      <span>Cantrips <b>${nCan}</b>${vm.counts?.cantrips != null ? ` / ${vm.counts.cantrips}` : ""}</span>
      <span>Spells <b>${nSp}</b>${vm.counts?.spells != null ? ` / ${vm.counts.spells}` : ""}</span>
      ${vm.recommended?.length ? `<button type="button" class="acc-btn acc-btn-small" data-action="spellRec"><i class="fa-solid fa-star"></i> Use the book's picks</button>` : ""}
      <button type="button" class="acc-btn acc-btn-small" data-action="spellClear">Clear</button>
    </div>
    ${groups}`;
  const side = `<h3>Spells</h3><p>Choose the cantrips and spells your ${esc(c.base)} starts with${vm.counts?.cantrips != null || vm.counts?.spells != null ? "; the numbers come from your class" : ""}. Spells up to level ${vm.maxLevel} are shown.</p>
    <p>★ marks the book's recommendations for a ${esc(state.spec)} ${esc(c.label)}. Spells your subclass always has prepared are added automatically.</p>`;
  return { main, side };
}

/* -------------------------------- equipment ------------------------------ */

export function renderEquipment(state, ctx) {
  const b = state.build ?? defaultBuild();
  const vm = ctx.build ?? {};
  const main = `<h2 class="acc-title">Equipment</h2>
    <label class="acc-choice ${b.equipment !== "gold" ? "selected" : ""}"><input type="radio" name="build.equipment" value="gear" ${b.equipment !== "gold" ? "checked" : ""}>
      <span><b>Starting equipment</b><br><small>Take the gear your class${vm.bgUuid ? " and background" : ""} start with. Where you get a choice, the first option is taken; swap items on the sheet anytime.</small></span></label>
    <label class="acc-choice ${b.equipment === "gold" ? "selected" : ""}"><input type="radio" name="build.equipment" value="gold" ${b.equipment === "gold" ? "checked" : ""}>
      <span><b>Starting gold</b><br><small>Buy your own gear instead.</small>
      <input type="number" min="0" name="build.gold" value="${esc(b.gold || vm.wealth || 100)}"> gp</span></label>`;
  const side = `<h3>Equipment</h3><p>Starting equipment comes from your class and background as listed in their rules. Prefer to shop? Take the gold.</p>`;
  return { main, side };
}

/* ------------------------------ review rows ------------------------------ */

export function buildSummaryRows(state, ctx) {
  const b = state.build ?? defaultBuild();
  const vm = ctx.build ?? {};
  const c = CLASSES[state.classKey];
  const scores = finalScores(b.abilities);
  const name = (list, uuid) => list?.find((o) => o.uuid === uuid)?.name ?? "";
  return [
    ["Level", c ? `${b.level ?? (c.hero ? 3 : 1)} ${c.base}` : ""],
    ["Subclass", vm.subUuid && vm.subUuid !== "none" ? name(vm.subOpts, vm.subUuid) : "Choose later"],
    ["Background", name(vm.bgOpts, vm.bgUuid)],
    ["Rules species", name(vm.speciesOpts, vm.speciesUuid) || (SPECIES[state.species] ? "Add later" : "")],
    ["Ability scores", ABILITY_KEYS.every((k) => scores[k]) ? ABILITY_KEYS.map((k) => `${k.toUpperCase()} ${scores[k]}`).join(" · ") : ""],
    ["Spells", vm.maxLevel >= 0 ? `${(b.spells ?? []).length} chosen` : "—"],
    ["Equipment", b.equipment === "gold" ? `${b.gold || vm.wealth || 100} gp` : "Starting equipment"],
  ];
}
