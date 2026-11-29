/**
 * Azeroth Combat — the targeting session.
 *
 * While active it draws a reticle that follows the mouse, a range ring around
 * the caster, a glow on the hovered token and rings on selected ones (or an
 * area preview). Left-click selects (or places the area), right-click
 * unselects; right-click with nothing selected asks to exit. A banner at the
 * top explains what to pick, and a big Confirm button finishes.
 */
import { Banner, ConfirmButton, wowConfirm } from "./ui.js";
import { playSound } from "./sounds.js";
import { gRing, gDisc, gPoly, gArc, toNum, mousePoint } from "./stance.js";
import { pointInArea, tokenDistanceFt, rangeText, areaText } from "./requirements.js";

const RAD = Math.PI / 180;
const HINT_TARGETS = "Left-click: select   ·   Right-click: unselect   ·   Right-click with nothing selected: exit   ·   Esc: exit";
const HINT_AREA = "Move to aim   ·   Left-click: lock the area   ·   Right-click: unlock / exit   ·   Esc: exit";

export class TargetingSession {
  constructor({ token, item, req, color }) {
    this.token = token;
    this.item = item;
    this.req = req;
    this.color = color ?? "#ffd100";
    this.colorNum = toNum(this.color);
    this.hovered = null;
    this.warn = "";
    this.area = req.mode === "area" ? { origin: token.center, aim: token.center, locked: false } : null;
    this.time = 0;
    this.busy = false;
  }

  /** Resolves { confirmed, targets: Token[], area } */
  run() {
    return new Promise((resolve) => {
      this._resolve = resolve;
      this._begin();
    });
  }

  /* ------------------------------- setup ------------------------------- */

  _begin() {
    // start with a clean set of targets
    for (const t of Array.from(game.user.targets)) t.setTarget(false, { releaseOthers: false });

    const d = canvas.dimensions;
    this.pxPerFt = d.distancePixels ?? d.size / d.distance;
    this.gridFt = d.distance ?? 5;

    this.layer = new PIXI.Container();
    (canvas.interface ?? canvas.stage).addChild(this.layer);
    this.gRange = new PIXI.Graphics();
    this.gArea = new PIXI.Graphics();
    this.gMarks = new PIXI.Graphics();
    this.gReticle = new PIXI.Graphics();
    this.layer.addChild(this.gRange, this.gArea, this.gMarks, this.gReticle);

    this.banner = new Banner();
    this.confirm = new ConfirmButton(() => this._onConfirm(), "Confirm", {
      cancelLabel: `Cancel ${this.item.name}`.length > 26 ? "Cancel" : `Cancel ${this.item.name}`,
      onCancel: () => { if (!this.busy && !this._done) this._askExit(`Cancel ${this.item.name}?`, "Nothing is used or spent."); },
    });
    document.body.classList.add("azc-targeting");

    this._onDown = (e) => this._pointerDown(e);
    this._swallow = (e) => {
      if (e.target === canvas.app.view && (e.button === 0 || e.button === 2)) { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    this._onMenu = (e) => { if (e.target === canvas.app.view) e.preventDefault(); };
    this._onMove = (e) => this._pointerMove(e);
    this._onKey = (e) => {
      if (e.key === "Escape" && !document.querySelector(".azc-modal-backdrop")) { e.preventDefault(); e.stopImmediatePropagation(); this._askExit(`Cancel ${this.item.name}?`, "Nothing is used or spent."); }
    };
    document.addEventListener("pointerdown", this._onDown, true);
    document.addEventListener("mousedown", this._swallow, true);
    document.addEventListener("pointerup", this._swallow, true);
    document.addEventListener("mouseup", this._swallow, true);
    document.addEventListener("click", this._swallow, true);
    document.addEventListener("dblclick", this._swallow, true);
    document.addEventListener("contextmenu", this._onMenu, true);
    window.addEventListener("pointermove", this._onMove, true);
    document.addEventListener("keydown", this._onKey, true);

    this._tick = (t) => this._draw(typeof t === "number" ? t : t?.deltaTime ?? 1);
    canvas.app.ticker.add(this._tick);
    this.mouse = mousePoint(this.token.center);
    this._refreshBanner();
  }

  _cleanup() {
    document.removeEventListener("pointerdown", this._onDown, true);
    document.removeEventListener("mousedown", this._swallow, true);
    document.removeEventListener("pointerup", this._swallow, true);
    document.removeEventListener("mouseup", this._swallow, true);
    document.removeEventListener("click", this._swallow, true);
    document.removeEventListener("dblclick", this._swallow, true);
    document.removeEventListener("contextmenu", this._onMenu, true);
    window.removeEventListener("pointermove", this._onMove, true);
    document.removeEventListener("keydown", this._onKey, true);
    canvas.app?.ticker?.remove(this._tick);
    try { this.layer?.parent?.removeChild(this.layer); this.layer?.destroy({ children: true }); } catch {}
    this.banner?.remove();
    this.confirm?.remove();
    document.body.classList.remove("azc-targeting");
  }

  _finish(confirmed, targets = []) {
    if (this._done) return;
    this._done = true;
    this._cleanup();
    if (!confirmed) playSound("cancel");
    this._resolve({ confirmed, targets, area: this.area });
  }

  /* ------------------------------ helpers ------------------------------ */

  _info(token) {
    const size = Math.max(token.document?.width ?? 1, token.document?.height ?? 1);
    return { x: token.center.x, y: token.center.y, size };
  }

  distanceTo(token) {
    return tokenDistanceFt(this._info(this.token), this._info(token), this.pxPerFt, this.gridFt);
  }

  _maxRange() {
    return this.req.longFt && this.req.longFt > this.req.rangeFt ? this.req.longFt : this.req.rangeFt;
  }

  _tokenAt(pt) {
    const list = canvas.tokens.placeables.filter((t) => t.visible && t.actor && !t.document.hidden);
    for (let i = list.length - 1; i >= 0; i--) if (list[i].bounds?.contains(pt.x, pt.y)) return list[i];
    return null;
  }

  _selected() {
    return Array.from(game.user.targets);
  }

  _areaTokens() {
    if (!this.area) return [];
    const a = this.req.area;
    return canvas.tokens.placeables.filter((t) => {
      if (!t.visible || !t.actor || t.document.hidden) return false;
      if (t === this.token) return false;
      return pointInArea(t.center, a, this.area.origin, this.area.aim, this.pxPerFt);
    });
  }

  _refreshBanner() {
    const req = this.req;
    let counter = "";
    if (req.mode === "targets") counter = `Selected ${this._selected().length} / ${req.count}`;
    if (req.mode === "area") counter = `${this.area?.locked ? "Locked" : "Aiming"} · creatures in the area: ${this._areaTokens().length}`;
    this.banner.update({
      title: this.item.name,
      text: req.banner,
      counter,
      warn: this.warn,
      hint: req.mode === "area" ? HINT_AREA : HINT_TARGETS,
      color: this.color,
    });
    const ready = req.mode === "area" ? true : this._selected().length > 0;
    this.confirm.setEnabled(ready);
  }

  _flash(msg) {
    this.warn = msg;
    this._refreshBanner();
    clearTimeout(this._warnTimer);
    this._warnTimer = setTimeout(() => { this.warn = ""; if (!this._done) this._refreshBanner(); }, 2600);
  }

  /* ------------------------------- input ------------------------------- */

  _pointerMove(e) {
    if (this._done) return;
    const pt = canvas.canvasCoordinatesFromClient
      ? canvas.canvasCoordinatesFromClient({ x: e.clientX, y: e.clientY })
      : mousePoint(this.mouse);
    this.mouse = pt;
    if (this.req.mode === "targets") {
      const t = e.target === canvas.app.view ? this._tokenAt(pt) : null;
      if (t !== this.hovered) {
        this.hovered = t;
        if (t) playSound("hover", { volume: (game.settings.get("azeroth-combat", "volume") ?? 0.6) * 0.6 });
      }
    } else if (this.area && !this.area.locked) {
      this._aimArea(pt);
      this._refreshBannerThrottled();
    }
  }

  _refreshBannerThrottled() {
    if (this._bannerPending) return;
    this._bannerPending = true;
    requestAnimationFrame(() => { this._bannerPending = false; if (!this._done) this._refreshBanner(); });
  }

  _aimArea(pt) {
    const c = this.token.center;
    const a = this.req.area;
    if (a.fromSelf) {
      this.area.origin = { x: c.x, y: c.y };
      this.area.aim = pt;
      return;
    }
    // clamp the area's center to the spell's range
    const max = this.req.rangeFt * this.pxPerFt + Math.max(this.token.w, this.token.h) / 2;
    const dx = pt.x - c.x;
    const dy = pt.y - c.y;
    const dist = Math.hypot(dx, dy);
    const k = max > 0 && dist > max ? max / dist : 1;
    const p = { x: c.x + dx * k, y: c.y + dy * k };
    this.area.origin = p;
    this.area.aim = p;
  }

  async _pointerDown(e) {
    if (this._done || e.target !== canvas.app.view) return;
    if (e.button !== 0 && e.button !== 2) return; // middle button still pans
    e.preventDefault();
    e.stopImmediatePropagation();
    if (this.busy) return;
    const pt = canvas.canvasCoordinatesFromClient ? canvas.canvasCoordinatesFromClient({ x: e.clientX, y: e.clientY }) : this.mouse;
    if (e.button === 0) this._leftClick(pt);
    else await this._rightClick(pt);
  }

  _leftClick(pt) {
    if (this.req.mode === "area") {
      this._aimArea(pt);
      this.area.locked = true;
      playSound("place");
      return this._refreshBanner();
    }
    const t = this._tokenAt(pt);
    if (!t) return;
    if (t.isTargeted) return this._flash(`${t.name} is already selected. Right-click to unselect.`);
    if (t === this.token && this.req.affects === "enemy") return this._flash("You can't target yourself with this.");
    const max = this._maxRange();
    const dist = this.distanceTo(t);
    if (max > 0 && dist > max + 0.01) return this._flash(`${t.name} is out of range (${Math.round(dist)} ft away; ${rangeText(this.req)}).`);
    if (this._selected().length >= this.req.count) return this._flash(`You can select only ${this.req.count}. Right-click one to unselect it first.`);
    t.setTarget(true, { releaseOthers: false });
    playSound("select");
    const disp = t.document.disposition;
    if (this.req.affects === "enemy" && disp === 1) this._flash(`${t.name} is an ally.`);
    else if (this.req.affects === "ally" && disp === -1) this._flash(`${t.name} is hostile.`);
    else if (this.req.longFt && dist > this.req.rangeFt) this._flash(`Long range: the attack roll has disadvantage.`);
    else this._refreshBanner();
  }

  async _rightClick(pt) {
    if (this.req.mode === "area") {
      if (this.area.locked) {
        this.area.locked = false;
        playSound("unselect");
        this._aimArea(pt);
        return this._refreshBanner();
      }
      return this._askExit();
    }
    const t = this._tokenAt(pt);
    if (t?.isTargeted) {
      t.setTarget(false, { releaseOthers: false });
      playSound("unselect");
      return this._refreshBanner();
    }
    if (this._selected().length === 0) return this._askExit();
    this._flash("Right-click a selected target to unselect it.");
  }

  async _askExit(text = "Exit selection?", detail = "") {
    if (this.busy) return;
    this.busy = true;
    const yes = await wowConfirm({ title: this.item.name, text, detail, yes: "Yes", no: "No", color: this.color });
    this.busy = false;
    if (yes) this._finish(false);
  }

  async _onConfirm() {
    if (this.busy || this._done) return;
    const req = this.req;
    let targets;
    if (req.mode === "area") {
      targets = this._areaTokens();
    } else {
      targets = this._selected();
      if (!targets.length) return this._flash("Select at least one target first.");
    }
    this.busy = true;
    const detail = req.mode === "area"
      ? `${areaText(req.area)} · ${targets.length} creature${targets.length === 1 ? "" : "s"} inside${targets.length ? `: ${targets.map((t) => t.name).join(", ")}` : ""}`
      : targets.map((t) => (t === this.token ? `${t.name} (you)` : t.name)).join(", ");
    const self = targets.includes(this.token);
    const text = self && targets.length === 1 ? "Target yourself?" : self ? "Confirm targets? (This includes you.)" : "Confirm targets?";
    const yes = await wowConfirm({ title: this.item.name, text, detail, yes: "Yes", no: "No", color: this.color });
    this.busy = false;
    if (!yes) return;
    if (req.mode === "area") {
      for (const t of Array.from(game.user.targets)) t.setTarget(false, { releaseOthers: false });
      for (const t of targets) t.setTarget(true, { releaseOthers: false });
    }
    playSound("confirm");
    this._finish(true, targets);
  }

  /* ------------------------------- drawing ----------------------------- */

  _draw(delta) {
    if (this._done || !this.layer) return;
    this.time += delta / 60;
    const c = this.token.center;
    const col = this.colorNum;
    const pulse = 0.5 + Math.sin(this.time * 5) * 0.5;

    // range ring around the caster
    this.gRange.clear();
    const half = Math.max(this.token.w, this.token.h) / 2;
    if (this.req.rangeFt > 0 && !(this.req.mode === "area" && this.req.area.fromSelf)) {
      gRing(this.gRange, c.x, c.y, half + this.req.rangeFt * this.pxPerFt, 2, col, 0.55);
      if (this.req.longFt && this.req.longFt > this.req.rangeFt) gRing(this.gRange, c.x, c.y, half + this.req.longFt * this.pxPerFt, 1.5, col, 0.25);
    }

    // area preview
    this.gArea.clear();
    if (this.area) this._drawArea(this.gArea, col, pulse);

    // hovered and selected tokens
    this.gMarks.clear();
    const marks = this.req.mode === "area" ? this._areaTokens() : this._selected();
    for (const t of marks) {
      const r = Math.max(t.w, t.h) * 0.62;
      const red = t.document.disposition === 1 ? 0x5cff7a : 0xff3b30;
      gDisc(this.gMarks, t.center.x, t.center.y, r, red, 0.18);
      gRing(this.gMarks, t.center.x, t.center.y, r, 3, red, 0.95);
      for (let i = 0; i < 4; i++) {
        const a = this.time * 1.5 + (i * Math.PI) / 2;
        gArc(this.gMarks, t.center.x, t.center.y, r + 7, a, a + 0.5, 3, red, 0.9);
      }
    }
    if (this.hovered && !this.hovered.destroyed) {
      const t = this.hovered;
      const r = Math.max(t.w, t.h) * 0.58;
      const inRange = this._maxRange() <= 0 || this.distanceTo(t) <= this._maxRange() + 0.01;
      const hc = inRange ? 0xffd100 : 0x888888;
      gDisc(this.gMarks, t.center.x, t.center.y, r * (1 + pulse * 0.06), hc, 0.22 + pulse * 0.12);
      gRing(this.gMarks, t.center.x, t.center.y, r * (1 + pulse * 0.06), 4, hc, 0.95);
    }

    // reticle at the mouse
    this.gReticle.clear();
    if (this.req.mode === "targets" && this.mouse) {
      const m = this.mouse;
      const size = canvas.dimensions.size * 0.45;
      const inRange = this._maxRange() <= 0 || Math.hypot(m.x - c.x, m.y - c.y) <= half + this._maxRange() * this.pxPerFt;
      const rc = inRange ? col : 0xff3b30;
      gRing(this.gReticle, m.x, m.y, size, 2, rc, 0.9);
      for (let i = 0; i < 4; i++) {
        const a = -this.time * 1.2 + (i * Math.PI) / 2;
        gArc(this.gReticle, m.x, m.y, size + 6, a, a + 0.6, 3, rc, 0.95);
      }
      gDisc(this.gReticle, m.x, m.y, 3, rc, 1);
    }
  }

  _drawArea(g, col, pulse) {
    const a = this.req.area;
    const o = this.area.origin;
    const size = a.sizeFt * this.pxPerFt;
    const fill = this.area.locked ? 0.3 : 0.18 + pulse * 0.08;
    if (a.shape === "circle") {
      gDisc(g, o.x, o.y, size, col, fill);
      gRing(g, o.x, o.y, size, 3, col, 0.95);
      for (let i = 0; i < 6; i++) {
        const ang = this.time * 0.6 + (i * Math.PI) / 3;
        gArc(g, o.x, o.y, size * 0.85, ang, ang + 0.35, 3, col, 0.8);
      }
    } else if (a.shape === "square") {
      const h = size / 2;
      gPoly(g, [o.x - h, o.y - h, o.x + h, o.y - h, o.x + h, o.y + h, o.x - h, o.y + h], col, fill);
    } else if (a.shape === "cone") {
      const dir = Math.atan2(this.area.aim.y - o.y, this.area.aim.x - o.x);
      const halfAng = (53.13 / 2) * RAD;
      const pts = [o.x, o.y];
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const ang = dir - halfAng + (i * 2 * halfAng) / steps;
        pts.push(o.x + Math.cos(ang) * size, o.y + Math.sin(ang) * size);
      }
      gPoly(g, pts, col, fill);
    } else if (a.shape === "line") {
      const dir = Math.atan2(this.area.aim.y - o.y, this.area.aim.x - o.x);
      const w = (a.widthFt * this.pxPerFt) / 2;
      const nx = -Math.sin(dir) * w;
      const ny = Math.cos(dir) * w;
      const ex = o.x + Math.cos(dir) * size;
      const ey = o.y + Math.sin(dir) * size;
      gPoly(g, [o.x + nx, o.y + ny, ex + nx, ey + ny, ex - nx, ey - ny, o.x - nx, o.y - ny], col, fill);
    }
  }
}
