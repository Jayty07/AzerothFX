/**
 * Azeroth Character Creator — the "Build" steps (like a D&D Beyond builder):
 * level & subclass, background, ability scores, spells, equipment.
 * Pure rendering: state + a prepared view model (ctx.build) → HTML.
 */
import { CLASSES, SPECIES, originBackground } from "./data.js";
import { ABILITY_KEYS, ABILITY_LABEL, STANDARD_ARRAY, POINT_COST, finalScores, pointsSpent, mod, skillList } from "./rules.js";
import { selectedOrigin } from "./render.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
const SCHOOL = { abj: "Abjuration", con: "Conjuration", div: "Divination", enc: "Enchantment", evo: "Evocation", ill: "Illusion", nec: "Necromancy", trs: "Transmutation" };

export const defaultBuild = () => ({
  level: null, classUuid: "", subclassUuid: "", speciesUuid: "", backgroundUuid: "",
  customBg: { name: "", description: "", mode: "2-1", abilities: ["", "", ""], skills: ["", ""], tool: "", featUuid: "", featName: "", gold: 50, gear: "" },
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
  const custom = b.backgroundUuid === "custom";
  const origin = selectedOrigin(state);
  const ob = originBackground(origin);
  const fromOrigin = custom && !!b.customBg?.fromOrigin;
  const originTile = ob ? `
    <button type="button" class="acc-origin acc-bg acc-bg-origin ${fromOrigin ? "selected" : ""}" data-action="originBg">
      <span class="acc-origin-name"><i class="fa-solid fa-star"></i> ${esc(ob.name)}</span><span class="acc-origin-meta">From your origin${ob.type ? ` · like ${esc(ob.type)}` : ""}</span>
    </button>` : "";
  const tiles = originTile + opts.map((o) => `
    <button type="button" class="acc-origin acc-bg ${o.uuid === vm.bgUuid ? "selected" : ""}" data-action="pick" data-field="build.backgroundUuid" data-value="${esc(o.uuid)}">
      <span class="acc-origin-name">${esc(o.name)}${vm.bgSuggested && o.name.toLowerCase() === vm.bgSuggested.toLowerCase() ? ' <i class="fa-solid fa-star" title="Suggested by your origin"></i>' : ""}</span><span class="acc-origin-meta">${esc(o.source)}</span>
    </button>`).join("") + `
    <button type="button" class="acc-origin acc-bg acc-bg-custom ${custom && !fromOrigin ? "selected" : ""}" data-action="customBg">
      <span class="acc-origin-name"><i class="fa-solid fa-pen-nib"></i> Custom background</span><span class="acc-origin-meta">Make your own</span>
    </button>`;
  const main = `<h2 class="acc-title">Background</h2>
    ${ob ? `<p class="acc-note">Your origin comes with its own background, <b>${esc(ob.name)}</b> ★. Use it as it is, change any part of it, or pick another.</p>` : vm.bgSuggested ? `<p class="acc-note">Your origin suggests <b>${esc(vm.bgSuggested)}</b> ★.</p>` : ""}
    <div class="acc-origin-grid">${tiles}</div>
    ${custom ? customBackgroundForm(b.customBg ?? defaultBuild().customBg, vm) : ""}
    ${opts.length ? "" : noRules("backgrounds")}`;
  const side = fromOrigin
    ? `<h3>${esc(b.customBg?.name || ob?.name || "Your background")}</h3><p>${esc(origin?.summary ?? "")}</p><p>This background is made from your origin. It gives, like the 2024 backgrounds:</p><ul class="acc-list"><li>+2 and +1 among ${(b.customBg?.suggested ?? ob?.abilities ?? []).map((k) => ABILITY_LABEL[k]).join(", ")} (or +1 to all three);</li><li>two skills, a tool and an Origin feat;</li><li>starting gear and ${Number(b.customBg?.gold) || 0} GP.</li></ul><p>Change anything in the form. Once you edit it, it stays yours even if you change origins.</p>`
    : custom
    ? `<h3>Custom background</h3><p>Like the 2024 backgrounds, yours gives:</p><ul class="acc-list"><li>ability score increases: +2 and +1, or +1 to three abilities;</li><li>two skill proficiencies;</li><li>a tool proficiency;</li><li>an Origin feat;</li><li>starting equipment, or 50 GP to spend.</li></ul><p>When the character is created it becomes a background item on the sheet, and the increases, skills, tool, feat and gold are applied. Check the details with your GM.</p>`
    : `<h3>Background</h3><p>In the 2024 rules your background gives your ability score increases, an Origin feat, skill proficiencies and starting equipment. You choose the details (which abilities get +2 and +1, for example) when the character is created. Nothing fits? Make a custom background.</p>`;
  return { main, side };
}

function customBackgroundForm(bg, vm) {
  const abilitySel = (i, label) => `<label class="acc-cbg-field"><span>${label}</span><select name="build.customBg.abilities.${i}"><option value="">—</option>${ABILITY_KEYS.map((k) => `<option value="${k}" ${bg.abilities?.[i] === k ? "selected" : ""}>${ABILITY_LABEL[k]}</option>`).join("")}</select></label>`;
  const skills = skillList();
  const skillSel = (i) => `<select name="build.customBg.skills.${i}"><option value="">—</option>${skills.map(([k, l]) => `<option value="${k}" ${bg.skills?.[i] === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const three = bg.mode === "1-1-1";
  const abilities = (bg.abilities ?? []).filter(Boolean);
  const dupAb = new Set(abilities).size !== abilities.length;
  const sk = (bg.skills ?? []).filter(Boolean);
  const dupSk = new Set(sk).size !== sk.length;
  const feats = vm.featOpts ?? [];
  return `<div class="acc-cbg">
    ${bg.fromOrigin ? `<div class="acc-cbg-origin"><i class="fa-solid fa-star"></i> Made from your origin${bg.edited ? " (edited)" : ""}${bg.suggested?.length ? `. Its abilities: ${bg.suggested.map((k) => ABILITY_LABEL[k]).join(", ")}` : ""}. <button type="button" class="acc-btn acc-btn-small" data-action="originBg"><i class="fa-solid fa-rotate-left"></i> Reset to my origin</button></div>` : ""}
    <label class="acc-label">Name</label>
    <input type="text" name="build.customBg.name" value="${esc(bg.name)}" placeholder="Ex. Orgrimmar Gate Guard, Goblin Smuggler, Theramore Refugee">
    <label class="acc-label">Description</label>
    <textarea name="build.customBg.description" rows="3" placeholder="Who you were before adventuring, in a few sentences.">${esc(bg.description)}</textarea>
    <div class="acc-label">Ability score increases</div>
    <div class="acc-cbg-modes">
      <label class="acc-choice-inline"><input type="radio" name="build.customBg.mode" value="2-1" ${three ? "" : "checked"}> +2 to one, +1 to another</label>
      <label class="acc-choice-inline"><input type="radio" name="build.customBg.mode" value="1-1-1" ${three ? "checked" : ""}> +1 to three</label>
    </div>
    <div class="acc-cbg-row">${three ? abilitySel(0, "+1") + abilitySel(1, "+1") + abilitySel(2, "+1") : abilitySel(0, "+2") + abilitySel(1, "+1")}</div>
    ${dupAb ? `<p class="acc-warn"><i class="fa-solid fa-circle-exclamation"></i> Pick a different ability for each increase.</p>` : ""}
    <div class="acc-label">Skill proficiencies</div>
    <div class="acc-cbg-row">${skillSel(0)}${skillSel(1)}</div>
    ${dupSk ? `<p class="acc-warn"><i class="fa-solid fa-circle-exclamation"></i> Pick two different skills.</p>` : ""}
    <label class="acc-label">Tool proficiency</label>
    <input type="text" name="build.customBg.tool" value="${esc(bg.tool)}" placeholder="Ex. Thieves' Tools, Smith's Tools, a gaming set, a musical instrument">
    <label class="acc-label">Origin feat</label>
    ${feats.length
      ? `<select name="build.customBg.featUuid"><option value="">— None —</option>${feats.map((f) => `<option value="${esc(f.uuid)}" ${bg.featUuid === f.uuid ? "selected" : ""}>${esc(f.name)} (${esc(f.source)})</option>`).join("")}</select>${bg.featName && /\(/.test(bg.featName) ? `<p class="acc-note">Your origin's feat: ${esc(bg.featName)}. Choose the spell list when the feat's window opens.</p>` : ""}`
      : `<input type="text" name="build.customBg.featName" value="${esc(bg.featName)}" placeholder="Ex. Alert, Lucky, Tough"><p class="acc-note">No Origin feats were found in your world or the SRD; the name is written into the background, and you add the feat on the sheet.</p>`}
    <div class="acc-label">Starting equipment</div>
    <div class="acc-cbg-row">
      <label class="acc-cbg-field"><span>Gold (GP)</span><input type="number" min="0" name="build.customBg.gold" value="${esc(bg.gold ?? 50)}"></label>
    </div>
    <textarea name="build.customBg.gear" rows="2" placeholder="Gear your background brings, ex. a spear, a uniform, a horn. Written into the background; add the items on the sheet.">${esc(bg.gear)}</textarea>
  </div>`;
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
      <div class="acc-spell-grid">${list.map((sp) => `<button type="button" class="acc-spell ${chosen.has(sp.uuid) ? "on" : ""} ${b.viewSpell === sp.uuid ? "viewing" : ""}" data-action="spellView" data-uuid="${esc(sp.uuid)}" aria-pressed="${b.viewSpell === sp.uuid}">
        <span class="acc-spell-check">${chosen.has(sp.uuid) ? '<i class="fa-solid fa-check"></i>' : ""}</span>
        ${sp.img ? `<img src="${esc(sp.img)}" alt="">` : "<span></span>"}<span class="acc-spell-name">${esc(sp.name)}${sp.recommended ? ' <i class="fa-solid fa-star" title="Recommended by the book for your specialization"></i>' : ""}</span>
        <small>${esc(SCHOOL[sp.school] ?? "")}${sp.rank === 0 ? " · your world" : ""}</small></button>`).join("")}</div></div>`).join("");
  const main = `<h2 class="acc-title">Spells</h2>
    <div class="acc-spell-head">
      <span>Cantrips <b>${nCan}</b>${vm.counts?.cantrips != null ? ` / ${vm.counts.cantrips}` : ""}</span>
      <span>Spells <b>${nSp}</b>${vm.counts?.spells != null ? ` / ${vm.counts.spells}` : ""}</span>
      ${vm.recommended?.length ? `<button type="button" class="acc-btn acc-btn-small" data-action="spellRec"><i class="fa-solid fa-star"></i> Use the book's picks</button>` : ""}
      <button type="button" class="acc-btn acc-btn-small" data-action="spellClear">Clear</button>
    </div>
    ${groups}`;
  const help = `<p class="acc-note">★ marks the book's recommendations for a ${esc(state.spec)} ${esc(c.label)}. Spells your subclass always has prepared are added automatically. Spells up to level ${vm.maxLevel} are shown.</p>`;
  const d = vm.spellDetail && vm.spellDetail.uuid === b.viewSpell ? vm.spellDetail : null;
  let side;
  if (d) {
    const added = chosen.has(d.uuid);
    const cantrip = d.level === 0;
    const have = cantrip ? nCan : nSp;
    const cap = cantrip ? vm.counts?.cantrips : vm.counts?.spells;
    const full = !added && cap != null && have >= cap;
    const rec = opts.find((o) => o.uuid === d.uuid)?.recommended;
    const row = (label, value) => (value ? `<tr><th>${label}</th><td>${esc(value)}</td></tr>` : "");
    side = `<div class="acc-spell-card">
        <div class="acc-spell-card-head">${d.img ? `<img src="${esc(d.img)}" alt="">` : ""}<div><h3>${esc(d.name)}${rec ? ' <i class="fa-solid fa-star" title="Recommended by the book for your specialization"></i>' : ""}</h3>
          <div class="acc-spell-card-sub">${cantrip ? `${esc(d.school)} cantrip` : `Level ${d.level} ${esc(d.school)}`}${d.ritual ? " (ritual)" : ""}</div></div></div>
        <table class="acc-spell-facts">
          ${row("Casting time", d.activation)}${row("Range", d.range)}${row("Duration", `${d.concentration ? "Concentration, " : ""}${d.duration}`)}${row("Components", `${d.components}${d.materials ? ` (${d.materials})` : ""}`)}
        </table>
        <div class="acc-spell-desc">${d.description || "<p><i>No description.</i></p>"}</div>
        <button type="button" class="acc-btn acc-spell-add ${added ? "added" : ""}" data-action="spell" data-uuid="${esc(d.uuid)}">
          ${added ? '<i class="fa-solid fa-minus"></i> Remove from my spells' : '<i class="fa-solid fa-plus"></i> Add to my spells'}</button>
        ${full ? `<p class="acc-warn"><i class="fa-solid fa-circle-exclamation"></i> You already have ${have} of ${cap} ${cantrip ? "cantrips" : "spells"}. Remove one first, or check with your GM.</p>` : ""}
      </div>${help}`;
  } else {
    side = `<h3>Spells</h3><p>Click a spell to see what it does, then add it to your list. Choose the cantrips and spells your ${esc(c.base)} starts with${vm.counts?.cantrips != null || vm.counts?.spells != null ? "; the numbers come from your class" : ""}.</p>${help}`;
  }
  return { main, side };
}

/* -------------------------------- equipment ------------------------------ */

export function renderEquipment(state, ctx) {
  const b = state.build ?? defaultBuild();
  const vm = ctx.build ?? {};
  const main = `<h2 class="acc-title">Equipment</h2>
    <label class="acc-choice ${b.equipment !== "gold" ? "selected" : ""}"><input type="radio" name="build.equipment" value="gear" ${b.equipment !== "gold" ? "checked" : ""}>
      <span><b>Starting equipment</b><br><small>Take the gear your class${vm.bgUuid === "custom" ? ` starts with, plus your custom background's ${Number(b.customBg?.gold) || 0} GP` : vm.bgUuid ? " and background start with" : " starts with"}. Where you get a choice, the first option is taken; swap items on the sheet anytime.</small></span></label>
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
    ["Background", vm.bgUuid === "custom" ? `${b.customBg?.name || "Custom background"} (custom)` : name(vm.bgOpts, vm.bgUuid)],
    ["Rules species", name(vm.speciesOpts, vm.speciesUuid) || (SPECIES[state.species] ? "Add later" : "")],
    ["Ability scores", ABILITY_KEYS.every((k) => scores[k]) ? ABILITY_KEYS.map((k) => `${k.toUpperCase()} ${scores[k]}`).join(" · ") : ""],
    ["Spells", vm.maxLevel >= 0 ? `${(b.spells ?? []).length} chosen` : "—"],
    ["Equipment", b.equipment === "gold" ? `${b.gold || vm.wealth || 100} gp` : "Starting equipment"],
  ];
}
