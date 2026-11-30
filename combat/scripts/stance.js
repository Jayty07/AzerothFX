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

/**
 * A weapon silhouette drawn with PIXI (for showcases and items without art).
 * Points along +x, centered on the grip, `len` pixels long.
 */
export function weaponShape(shape, len, accent = 0xffd100) {
  const g = new PIXI.Graphics();
  const L = len, metal = 0xd9dce3, wood = 0x7a4a22;
  const poly = (pts, color, lw = 1.5) => gPoly(g, pts.map((v, i) => v * L), color, 1, lw, 1);
  switch (shape) {
    case "axe":
      poly([-0.5, -0.025, 0.45, -0.025, 0.45, 0.025, -0.5, 0.025], wood);
      poly([0.28, 0.02, 0.46, 0.02, 0.5, 0.3, 0.36, 0.34, 0.26, 0.2], metal);
      poly([0.3, -0.02, 0.44, -0.02, 0.42, -0.18, 0.32, -0.16], metal);
      break;
    case "hammer":
      poly([-0.5, -0.025, 0.36, -0.025, 0.36, 0.025, -0.5, 0.025], wood);
      poly([0.34, -0.17, 0.5, -0.17, 0.5, 0.17, 0.34, 0.17], metal);
      break;
    case "dagger":
      poly([-0.2, -0.03, -0.05, -0.03, -0.05, 0.03, -0.2, 0.03], wood);
      poly([-0.05, -0.1, -0.02, -0.1, -0.02, 0.1, -0.05, 0.1], metal);
      poly([-0.02, -0.05, 0.3, 0, -0.02, 0.05], metal);
      break;
    case "glaive": {
      // warglaive (original design), the same outline as the character creator's: a blade at each end tilted
      // slightly toward the wielder, a guard in the middle, the handle behind it. That drawing's "away" is -y;
      // here it points along +x, so (x, y) → (-y, x) / 120, centered on the handle.
      const m = (x, y) => [-y / 120, x / 120];
      const bez = (a, b, c, d, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n, u = 1 - t;
        return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
      });
      const shape = (pts, color, lw = 1.2) => poly(pts.flatMap(([x, y]) => m(x, y)), color, lw);
      shape([[-10, -3], [10, -3], [10, 4], [-10, 4]], wood, 1);
      for (const k of [1, -1]) {
        const blade = [...bez([10, -17], [30, -27], [53, -20], [68, 8]), ...bez([68, 8], [52, -6], [32, -8], [12, -6]).slice(1)];
        shape(blade.map(([x, y]) => [x * k, y]), metal);
        shape(bez([12, -18.5], [31, -27.5], [52, -21], [66, 4], 8).flatMap(([x, y], i, a) => (i === a.length - 1 ? [[x * k, y]] : [[x * k, y]])).concat(
          bez([66, 4], [52, -19], [31, -24.5], [12, -15.5], 8).map(([x, y]) => [x * k, y])), 0x7dff3a, 0.5);
      }
      shape([[0, -25], [13, -19], [15, -7], [0, -2], [-15, -7], [-13, -19]], 0x3d4a2e, 1.3);
      gDisc(g, ...m(0, -13).map((v) => v * L), L * 0.03, 0x7dff3a, 1);
      break;
    }
    case "fist":
      gDisc(g, 0, 0, L * 0.16, accent, 0.9);
      gRing(g, 0, 0, L * 0.22, 2, accent, 0.6);
      break;
    case "claw":
      for (const dy of [-0.12, 0, 0.12]) poly([-0.1, dy - 0.02, 0.35, dy - 0.05, 0.42, dy, 0.35, dy + 0.01, -0.1, dy + 0.02], accent, 1);
      break;
    case "bow":
      if (typeof g.lineStyle === "function") {
        g.lineStyle(L * 0.05, wood, 1); g.moveTo(0, -L * 0.45); g.quadraticCurveTo(L * 0.4, 0, 0, L * 0.45);
        g.lineStyle(1.5, 0xeeeeee, 1); g.moveTo(0, -L * 0.45); g.lineTo(0, L * 0.45); g.lineStyle(0);
      } else {
        g.moveTo(0, -L * 0.45).quadraticCurveTo(L * 0.4, 0, 0, L * 0.45).stroke({ width: L * 0.05, color: wood });
        g.moveTo(0, -L * 0.45).lineTo(0, L * 0.45).stroke({ width: 1.5, color: 0xeeeeee });
      }
      break;
    case "gun":
      poly([-0.05, -0.04, 0.5, -0.04, 0.5, 0.03, -0.05, 0.03], 0x55585e);
      poly([-0.45, -0.02, -0.05, -0.05, -0.05, 0.08, -0.45, 0.12], wood);
      break;
    default: // sword
      poly([-0.45, -0.03, -0.2, -0.03, -0.2, 0.03, -0.45, 0.03], wood);
      poly([-0.2, -0.12, -0.16, -0.12, -0.16, 0.12, -0.2, 0.12], metal);
      poly([-0.16, -0.045, 0.42, -0.045, 0.5, 0, 0.42, 0.045, -0.16, 0.045], metal);
  }
  return g;
}

export class Stance {
  /**
   * @param {Token} token
   * @param {object} o  { kind: "melee"|"ranged"|"spell"|"feature", color: "#hex", weapons: [{ img, hand: "main"|"off" }] }
   */
  constructor(token, { kind, color, weapons = [], aimAt = null }) {
    this.token = token;
    this.aimAt = aimAt; // a point (or a function returning one) to aim at instead of the mouse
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
      if (w?.shape) {
        const g = weaponShape(w.shape, size * (w.hand === "off" ? 0.62 : 0.78), this.color);
        g.__hand = w.hand;
        g.__iconOffset = 0;
        (this.kind === "ranged" ? this.front : this.behind).addChild(g);
        this.sprites.push(g);
        continue;
      }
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
    const fixed = typeof this.aimAt === "function" ? this.aimAt() : this.aimAt;
    const m = fixed ?? mousePoint({ x: c.x + 100, y: c.y });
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
