/**
 * Azeroth Character Creator — stand-in tokens for "Watch on the battlefield".
 * When you haven't selected a token (and targeted another), the showcase still needs someone to
 * swing and something to hit. These draw your hero (class art, or class color and initials) and a
 * training dummy on the map, for you only: nothing is added to the scene, and they go away after.
 */

const loadTex = (src) => (foundry.canvas?.loadTexture ?? globalThis.loadTexture)?.(src);
const toNum = (hex) => parseInt(String(hex ?? "#c9a227").replace("#", ""), 16) || 0xc9a227;
const isV8 = (g) => typeof g.beginFill !== "function";

function disc(g, x, y, r, color, alpha = 1) {
  if (isV8(g)) g.circle(x, y, r).fill({ color, alpha });
  else { g.beginFill(color, alpha); g.drawCircle(x, y, r); g.endFill(); }
}
function ring(g, x, y, r, width, color, alpha = 1) {
  if (isV8(g)) g.circle(x, y, r).stroke({ width, color, alpha });
  else { g.lineStyle(width, color, alpha); g.drawCircle(x, y, r); g.lineStyle(0); }
}
function ellipse(g, x, y, rx, ry, color, alpha) {
  if (isV8(g)) g.ellipse(x, y, rx, ry).fill({ color, alpha });
  else { g.beginFill(color, alpha); g.drawEllipse(x, y, rx, ry); g.endFill(); }
}
function line(g, x1, y1, x2, y2, width, color, alpha = 1) {
  if (isV8(g)) g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width, color, alpha });
  else { g.lineStyle(width, color, alpha); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineStyle(0); }
}

function label(text, size) {
  const style = { fontFamily: "Signika", fontSize: Math.max(14, size * 0.18), fill: 0xffffff, stroke: 0x000000, strokeThickness: 4, align: "center" };
  let t;
  try { t = new PIXI.Text({ text, style: { ...style, stroke: { color: 0x000000, width: 4 } } }); } catch { t = null; }
  if (!t || t.text !== text) t = new PIXI.Text(text, style);
  t.anchor?.set?.(0.5, 0);
  return t;
}

/** Same layer as tokens, so Azeroth FX's effects play on top (falls back to the interface layer). */
function attach(c) {
  const PCG = foundry.canvas?.groups?.PrimaryCanvasGroup ?? globalThis.PrimaryCanvasGroup;
  const base = PCG?.SORT_LAYERS?.TOKENS;
  if (canvas.primary && base != null) {
    c.sortLayer = base; c.elevation = 0; c.sort = 0; c.zIndex = 0;
    canvas.primary.addChild(c);
    canvas.primary.sortDirty = true;
  } else (canvas.interface ?? canvas.stage).addChild(c);
}

function heroToken(p, size, { art, color, initials, name }) {
  const c = new PIXI.Container();
  c.position.set(p.x, p.y);
  const r = size * 0.45;
  const g = new PIXI.Graphics();
  ellipse(g, size * 0.04, size * 0.08, r * 1.02, r * 0.95, 0x000000, 0.35);
  disc(g, 0, 0, r, toNum(color), 1);
  c.addChild(g);
  const face = new PIXI.Container();
  c.addChild(face);
  const fallback = label(initials, size * 2.2);
  fallback.anchor?.set?.(0.5, 0.5);
  face.addChild(fallback);
  if (art) {
    Promise.resolve(loadTex(art)).then((tex) => {
      if (!tex || c.destroyed) return;
      const s = new PIXI.Sprite(tex);
      s.anchor.set(0.5, 0.15);
      const k = (2 * r) / Math.min(tex.width || 1, tex.height || 1);
      s.scale.set(k);
      s.position.set(0, -r * 0.7);
      const mask = new PIXI.Graphics();
      disc(mask, 0, 0, r - 2, 0xffffff, 1);
      c.addChild(mask);
      s.mask = mask;
      face.removeChildren();
      face.addChild(s);
    }).catch(() => {});
  }
  const rim = new PIXI.Graphics();
  ring(rim, 0, 0, r, Math.max(3, size * 0.05), toNum(color), 1);
  ring(rim, 0, 0, r + Math.max(2, size * 0.03), 2, 0x000000, 0.8);
  c.addChild(rim);
  const t = label(name, size);
  t.position.set(0, r + 4);
  c.addChild(t);
  return c;
}

function dummyToken(p, size) {
  const c = new PIXI.Container();
  c.position.set(p.x, p.y);
  const r = size * 0.42;
  const g = new PIXI.Graphics();
  ellipse(g, size * 0.04, size * 0.08, r * 1.02, r * 0.95, 0x000000, 0.35);
  disc(g, 0, 0, r, 0xb22222, 1);
  disc(g, 0, 0, r * 0.74, 0xf2e6c8, 1);
  disc(g, 0, 0, r * 0.48, 0xb22222, 1);
  disc(g, 0, 0, r * 0.22, 0xf2e6c8, 1);
  ring(g, 0, 0, r, 3, 0x3a1a0a, 1);
  line(g, -r * 0.95, 0, r * 0.95, 0, 2, 0x6b4a22, 0.6);
  line(g, 0, -r * 0.95, 0, r * 0.95, 2, 0x6b4a22, 0.6);
  c.addChild(g);
  const t = label("Training Dummy", size);
  t.position.set(0, r + 4);
  c.addChild(t);
  return c;
}

/**
 * Where the showcase happens and who stands there.
 * Uses your selected token and target when you have them; otherwise points in the middle of your view,
 * with stand-in tokens drawn on them. Returns { source, target, end() }.
 */
export function stageShowcase({ art = null, color = "#c9a227", initials = "?", name = "You" } = {}) {
  const real = canvas.tokens?.controlled?.[0] ?? null;
  const tgt = Array.from(game.user.targets ?? []).find((t) => t !== real) ?? null;
  const size = canvas.grid?.size ?? 100;
  const cx = canvas.stage?.pivot?.x ?? canvas.dimensions.width / 2;
  const cy = canvas.stage?.pivot?.y ?? canvas.dimensions.height / 2;
  const made = [];
  let source = real, target = tgt;
  try {
    if (!source) {
      source = { x: cx - size * 2.5, y: cy };
      made.push(heroToken(source, size, { art, color, initials, name }));
    }
    if (!target) {
      const from = source.center ?? source;
      target = { x: from.x + size * 5, y: from.y };
      made.push(dummyToken(target, size));
    }
    made.forEach(attach);
  } catch (err) {
    console.warn("azeroth-character-creator | couldn't draw the showcase tokens", err);
  }
  return {
    source, target,
    end: () => made.forEach((c) => { try { c.parent?.removeChild(c); c.destroy({ children: true }); } catch { /* gone */ } }),
  };
}
