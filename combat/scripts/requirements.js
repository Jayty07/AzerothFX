/**
 * Azeroth Combat — reads an item's dnd5e activity data and works out what the
 * player has to select: nothing (self), targets (how many, what kind, how far),
 * or an area to place. Pure functions, no Foundry globals.
 */

export const ELEMENT_COLORS = {
  physical: "#e6e6e6", fire: "#ff7a1a", frost: "#6fd0ff", arcane: "#c77dff", shadow: "#8a4dff", void: "#7b3fe0",
  holy: "#ffe680", nature: "#6fe36f", lightning: "#7ec8ff", fel: "#7dff3a", unholy: "#a6e35a", lunar: "#d8ecff",
  chi: "#3ff3c0", draconic: "#ffb347",
};

const DAMAGE_ELEMENT = {
  fire: "fire", cold: "frost", force: "arcane", lightning: "lightning", thunder: "lightning", acid: "nature",
  poison: "nature", necrotic: "shadow", radiant: "holy", psychic: "void",
};
const SCHOOL_ELEMENT = { evo: "arcane", abj: "holy", nec: "shadow", con: "arcane", div: "holy", enc: "void", ill: "arcane", trs: "nature" };

const AREA_SHAPES = {
  radius: "circle", sphere: "circle", cylinder: "circle", circle: "circle", emanation: "circle",
  cone: "cone",
  cube: "square", square: "square", rect: "square",
  line: "line", wall: "line", ray: "line",
};

/** The activity to run when the icon is clicked: attacks first, then saves, damage, heals. */
export function targetableActivities(item) {
  const order = ["attack", "save", "damage", "heal", "check", "utility", "enchant", "summon", "transform", "forward"];
  const list = Array.from(item?.system?.activities ?? []);
  return list.sort((a, b) => (order.indexOf(a.type) + 99) % 99 - (order.indexOf(b.type) + 99) % 99);
}

/** melee | ranged | spell | feature */
export function kindOf(item, activity) {
  if (item?.type === "spell") return "spell";
  if (item?.type === "weapon") {
    const ranged = activity?.attack?.type?.value === "ranged" || /r$/i.test(item.system?.type?.value ?? "");
    return ranged ? "ranged" : "melee";
  }
  if (activity?.attack?.type?.classification === "spell") return "spell";
  if (activity?.attack?.type?.value === "melee") return "melee";
  if (activity?.attack?.type?.value === "ranged") return "ranged";
  return "feature";
}

/** Element for a spell or feature (Azeroth FX's answer wins when it's installed). */
export function elementOf(item, activity, afxSchool) {
  if (afxSchool && ELEMENT_COLORS[afxSchool]) return afxSchool;
  const types = [
    ...(activity?.damage?.parts ?? []).flatMap((p) => Array.from(p?.types ?? [])),
    ...Array.from(item?.system?.damage?.base?.types ?? []),
  ];
  const t = types.find((x) => DAMAGE_ELEMENT[x]);
  if (t) return DAMAGE_ELEMENT[t];
  if (activity?.type === "heal") return "holy";
  return SCHOOL_ELEMENT[item?.system?.school] ?? "arcane";
}

const has = (set, v) => (set?.has ? set.has(v) : Array.isArray(set) ? set.includes(v) : false);

/**
 * Targeting requirements.
 * Returns { mode: "self"|"targets"|"area"|"none", kind, rangeFt, longFt, count, any,
 *           affects: "enemy"|"ally"|"creature"|"any", area: {shape, sizeFt, widthFt, fromSelf}, banner, summary }
 */
export function requirements(item, activity) {
  const kind = kindOf(item, activity);
  const tgt = activity?.target ?? {};
  const tpl = tgt.template ?? {};
  const aff = tgt.affects ?? {};
  const range = activity?.range ?? {};
  const units = range.units ?? item?.system?.range?.units ?? "";

  let rangeFt = Number(range.value ?? item?.system?.range?.value ?? 0) || 0;
  if (units === "touch") rangeFt = 5;
  if (units === "self") rangeFt = 0;
  if (units === "mi") rangeFt *= 5280;
  let longFt = Number(item?.system?.range?.long ?? range.long ?? 0) || null;
  if (kind === "melee") {
    rangeFt = Number(item?.system?.range?.reach ?? 0) || (has(item?.system?.properties, "rch") ? 10 : 5);
    longFt = null;
  }

  const shape = AREA_SHAPES[tpl.type] ?? null;
  const sizeFt = Number(tpl.size) || 0;
  const widthFt = Number(tpl.width) || 5;
  const affectsRaw = aff.type || (activity?.type === "heal" ? "ally" : "creature");
  const affects = affectsRaw === "ally" ? "ally" : affectsRaw === "enemy" ? "enemy" : affectsRaw === "self" ? "self" : affectsRaw === "any" ? "any" : "creature";
  const countRaw = Number(aff.count);
  const count = countRaw > 0 ? countRaw : 1;
  const any = !countRaw && aff.choice === false && !!shape; // "all creatures in the area"

  let mode;
  if (shape && sizeFt) mode = "area";
  else if (affects === "self" || (units === "self" && !shape)) mode = "self";
  else if (!activity) mode = "none";
  else if (["attack", "save", "damage", "heal", "check"].includes(activity.type) || kind === "melee" || kind === "ranged") mode = "targets";
  else if (rangeFt > 0 && countRaw > 0) mode = "targets";
  else mode = "none";

  const area = shape ? { shape, sizeFt, widthFt, fromSelf: units === "self" || rangeFt === 0 } : null;
  const req = { mode, kind, rangeFt, longFt, count, any, affects, area, units };
  req.banner = bannerText(item, req);
  req.summary = summaryText(item, activity, req);
  return req;
}

const noun = (affects, n) => {
  const base = { enemy: "enemy", ally: "ally", creature: "target", any: "target", self: "target" }[affects] ?? "target";
  if (n === 1) return base;
  return base === "enemy" ? "enemies" : base === "ally" ? "allies" : `${base}s`;
};

export function rangeText(req) {
  if (req.kind === "melee") return `within reach (${req.rangeFt} ft)`;
  if (req.units === "touch") return "within touch";
  if (req.longFt && req.longFt > req.rangeFt) return `within ${req.rangeFt} ft (up to ${req.longFt} ft at disadvantage)`;
  if (req.rangeFt) return `within ${req.rangeFt} ft`;
  return "";
}

export function areaText(area) {
  if (!area) return "";
  const s = area.sizeFt;
  switch (area.shape) {
    case "circle": return `${s}-foot-radius area`;
    case "cone": return `${s}-foot cone`;
    case "square": return `${s}-foot square`;
    case "line": return `${s}-foot line, ${area.widthFt} feet wide`;
    default: return `${s}-foot area`;
  }
}

function bannerText(item, req) {
  const name = item?.name ?? "Ability";
  if (req.mode === "area") {
    if (req.area.fromSelf && (req.area.shape === "cone" || req.area.shape === "line")) return `${name}: aim the ${areaText(req.area)} with your mouse, click to lock it, then Confirm.`;
    if (req.area.fromSelf) return `${name}: the ${areaText(req.area)} surrounds you. Click to lock it, then Confirm.`;
    return `${name}: place the ${areaText(req.area)} ${rangeText(req)}, then Confirm.`;
  }
  if (req.mode === "targets") {
    const upTo = req.count > 1 ? `up to ${req.count} ` : "1 ";
    return `${name}: select ${upTo}${noun(req.affects, req.count)} ${rangeText(req)}.`.replace(/\s+\./, ".");
  }
  return `${name}`;
}

function summaryText(item, activity, req) {
  const bits = [];
  const time = activity?.activation?.type ?? item?.system?.activation?.type;
  if (time) bits.push({ action: "1 action", bonus: "Bonus action", reaction: "Reaction", minute: "1 minute", hour: "1 hour" }[time] ?? time);
  if (req.mode === "area") bits.push(areaText(req.area));
  if (req.mode === "targets") bits.push(`${req.count > 1 ? `Up to ${req.count}` : "1"} ${noun(req.affects, req.count)}`);
  const r = rangeText(req);
  if (r && req.mode !== "self") bits.push(r.replace(/^within /, "Range "));
  if (req.mode === "self") bits.push("Self");
  if (item?.type === "spell") {
    const lvl = item.system?.level;
    bits.unshift(lvl ? `Level ${lvl} spell` : "Cantrip");
  }
  return bits.filter(Boolean).join(" · ");
}

/* ----------------------------- geometry ------------------------------ */

/** Is a point (canvas px) inside an area? origin/aim in px, sizes in px. */
export function pointInArea(pt, area, origin, aim, px) {
  const dx = pt.x - origin.x;
  const dy = pt.y - origin.y;
  const size = area.sizeFt * px;
  switch (area.shape) {
    case "circle":
      return Math.hypot(dx, dy) <= size;
    case "square":
      return Math.abs(dx) <= size / 2 && Math.abs(dy) <= size / 2;
    case "cone": {
      const dist = Math.hypot(dx, dy);
      if (dist > size || dist === 0) return dist === 0 ? false : false;
      const dir = Math.atan2(aim.y - origin.y, aim.x - origin.x);
      let diff = Math.atan2(dy, dx) - dir;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      return Math.abs(diff) <= (53.13 / 2) * (Math.PI / 180);
    }
    case "line": {
      const dir = Math.atan2(aim.y - origin.y, aim.x - origin.x);
      const along = dx * Math.cos(dir) + dy * Math.sin(dir);
      const across = -dx * Math.sin(dir) + dy * Math.cos(dir);
      return along >= 0 && along <= size && Math.abs(across) <= (area.widthFt * px) / 2;
    }
    default:
      return false;
  }
}

/** Edge-to-edge distance in feet between two tokens given centers (px), sizes (grid squares), px per foot and grid distance. */
export function tokenDistanceFt(a, b, pxPerFt, gridFt = 5) {
  const centerFt = Math.hypot(a.x - b.x, a.y - b.y) / pxPerFt;
  const pad = ((Math.max(a.size, 1) - 1) + (Math.max(b.size, 1) - 1)) * (gridFt / 2);
  return Math.max(0, centerFt - pad);
}
