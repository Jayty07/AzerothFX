/**
 * Azeroth Combat — the "ready" stance drawn on the caster's token while they pick targets.
 *   melee:  the weapon behind the token, pointing toward the mouse (dual wield: main hand
 *           at +45°, off hand back and to the left at +240°)
 *   ranged: the weapon in front of the token, aimed at the mouse
 *   spell:  a pulsing aura in the spell's element color
 * Drawn locally with PIXI so it follows the mouse smoothly. Works with PIXI v7 and v8.
 */
export const MODULE_ID = "azeroth-combat";

const setting = (k) => {
  try { return game.settings.get(MODULE_ID, k); } catch { return undefined; }
};
const loadTex = (src) => (foundry.canvas?.loadTexture ?? globalThis.loadTexture)(src);
export const toNum = (hex) => parseInt(String(hex ?? "#ffffff").replace("#", ""), 16) || 0xffffff;
const RAD = Math.PI / 180;

/* PIXI v7/v8 drawing helpers */
export function gRing(g, x, y, r, width, color, alpha = 1) {
  if (typeof g.lineStyle === "function") { g.lineStyle(width, color, alpha); g.drawCircle(x, y, r); g.lineStyle(0); }
  else g.circle(x, y, r).stroke({ width, color, alpha });
}
export function gDisc(g, x, y, r, color, alpha = 1) {
  if (typeof g.beginFill === "function") { g.beginFill(color, alpha); g.drawCircle(x, y, r); g.endFill(); }
  else g.circle(x, y, r).fill({ color, alpha });
}
export function gPoly(g, points, color, alpha = 0.25, lineWidth = 3, lineAlpha = 0.9) {
  if (typeof g.beginFill === "function") {
    g.lineStyle(lineWidth, color, lineAlpha); g.beginFill(color, alpha); g.drawPolygon(points); g.endFill(); g.lineStyle(0);
  } else g.poly(points).fill({ color, alpha }).stroke({ width: lineWidth, color, alpha: lineAlpha });
}
export function gArc(g, x, y, r, a0, a1, width, color, alpha = 1) {
  if (typeof g.lineStyle === "function") { g.lineStyle(width, color, alpha); g.arc(x, y, r, a0, a1); g.lineStyle(0); }
  else { g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r); g.arc(x, y, r, a0, a1).stroke({ width, color, alpha }); }
}
export function blur(strength) {
  try { return new PIXI.BlurFilter(strength); } catch { try { return new PIXI.BlurFilter({ strength }); } catch { return null; } }
}

/** Where to draw: just below (behind) or just above (in front of) tokens in the primary group. */
function attach(container, token, front) {
  const PCG = foundry.canvas?.groups?.PrimaryCanvasGroup ?? globalThis.PrimaryCanvasGroup;
  const base = PCG?.SORT_LAYERS?.TOKENS;
  if (canvas.primary && base != null) {
    container.sortLayer = base + (front ? 1 : -1);
    container.elevation = token.document?.elevation ?? 0;
    container.sort = token.document?.sort ?? 0;
    canvas.primary.addChild(container);
    canvas.primary.sortDirty = true;
  } else {
    (canvas.interface ?? canvas.stage).addChild(container);
  }
}

export function mousePoint(fallback) {
  const m = canvas.mousePosition;
  if (m && Number.isFinite(m.x)) return { x: m.x, y: m.y };
  return fallback;
}

export class Stance {
  /**
   * @param {Token} token
   * @param {object} o  { kind: "melee"|"ranged"|"spell"|"feature", color: "#hex", weapons: [{ img, hand: "main"|"off" }] }
   */
  constructor(token, { kind, color, weapons = [] }) {
    this.token = token;
    this.kind = kind;
    this.color = toNum(color);
    this.weapons = weapons;
    this.time = 0;
    this.sprites = [];
  }

  async start() {
    if (!canvas?.ready || !this.token) return;
    this.behind = new PIXI.Container();
    this.front = new PIXI.Container();
    attach(this.behind, this.token, false);
    attach(this.front, this.token, true);

    // every stance gets a soft ground glow; spells get the full aura
    this.glow = new PIXI.Graphics();
    const f = blur(8);
    if (f) this.glow.filters = [f];
    this.behind.addChild(this.glow);
    if (this.kind === "spell" || this.kind === "feature") {
      this.runes = new PIXI.Graphics();
      this.behind.addChild(this.runes);
    }

    const iconOffset = (Number(setting("iconAngle")) || 45) * RAD;
    const size = Math.max(this.token.w, this.token.h);
    for (const w of this.weapons) {
      if (!w?.img) continue;
      try {
        const tex = await loadTex(w.img);
        const s = new PIXI.Sprite(tex);
        s.anchor.set(0.5, 0.5);
        const scale = (size * (w.hand === "off" ? 0.62 : 0.78)) / Math.max(tex.width, tex.height, 1);
        s.scale.set(scale);
        s.alpha = 0.95;
        s.__hand = w.hand;
        s.__iconOffset = iconOffset;
        (this.kind === "ranged" ? this.front : this.behind).addChild(s);
        this.sprites.push(s);
      } catch (e) {
        console.warn(`${MODULE_ID} | couldn't load weapon art`, w.img, e);
      }
    }

    this._tick = (ticker) => this.update(typeof ticker === "number" ? ticker : ticker?.deltaTime ?? 1);
    canvas.app.ticker.add(this._tick);
    this.update(0);
  }

  update(delta = 1) {
    if (!this.token || this.token.destroyed) return this.end();
    this.time += delta / 60;
    const c = this.token.center;
    const m = mousePoint({ x: c.x + 100, y: c.y });
    const aim = Math.atan2(m.y - c.y, m.x - c.x);
    const size = Math.max(this.token.w, this.token.h);
    const pulse = 1 + Math.sin(this.time * 4) * 0.06;

    // ground glow
    this.glow.clear();
    gDisc(this.glow, c.x, c.y, size * 0.62 * pulse, this.color, this.kind === "spell" ? 0.45 : 0.22);

    // spell aura: two rings and rotating rune marks
    if (this.runes) {
      this.runes.clear();
      gRing(this.runes, c.x, c.y, size * 0.72 * pulse, 3, this.color, 0.9);
      gRing(this.runes, c.x, c.y, size * 0.58, 1.5, this.color, 0.6);
      const marks = 8;
      for (let i = 0; i < marks; i++) {
        const a = this.time * 0.8 + (i * Math.PI * 2) / marks;
        gArc(this.runes, c.x, c.y, size * 0.66, a, a + 0.22, 4, this.color, 0.85);
      }
    }

    // weapons: melee behind (main +45°, off +240°), ranged in front aimed at the mouse
    for (const s of this.sprites) {
      let angle;
      let radius;
      if (this.kind === "ranged") {
        angle = aim;
        radius = size * 0.42;
      } else if (s.__hand === "off") {
        angle = aim + 240 * RAD;
        radius = size * 0.3;
      } else {
        angle = aim + 45 * RAD;
        radius = size * 0.34;
      }
      s.position.set(c.x + Math.cos(angle) * radius, c.y + Math.sin(angle) * radius);
      // weapon icons are usually drawn blade-up-right; rotate so the blade points along the angle
      s.rotation = angle + s.__iconOffset;
    }
  }

  end() {
    if (this._tick) canvas.app?.ticker?.remove(this._tick);
    this._tick = null;
    for (const c of [this.behind, this.front]) {
      try { c?.parent?.removeChild(c); c?.destroy({ children: true }); } catch { /* already gone */ }
    }
    this.behind = this.front = null;
  }
}
