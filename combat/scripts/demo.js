/**
 * Azeroth Combat — a hands-off demo of one move, for showcases (the character creator's
 * "Watch on the battlefield"). It plays the real flow without using anything:
 * popup → ready stance → banner + target highlight (or area) → Confirm → Azeroth FX hit
 * → damage number and status aura. Only the current user sees it; nothing is changed.
 *
 * plan: { label, question, yes, target: "self"|"enemy"|"area", stance: "melee"|"ranged"|"spell",
 *         weapons: [{ shape, hand }], color, banner, area: { shape, size, fromSelf },
 *         float, floatKind, status: { key, id?, name, color, style }, beat }
 */
import { MODULE_ID, playSound, stopSound } from "./sounds.js";
import { esc, Banner, ConfirmButton } from "./ui.js";
import { Stance, toNum, gRing, gDisc, gPoly, blur } from "./stance.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A token, or a stand-in for a bare map point, that Stance and the aura preview can use. */
function standIn(tokenOrPoint, id) {
  if (tokenOrPoint?.document) return tokenOrPoint;
  const size = canvas.grid?.size ?? 100;
  const c = tokenOrPoint;
  return { id, center: { x: c.x, y: c.y }, x: c.x - size / 2, y: c.y - size / 2, w: size, h: size, visible: true, destroyed: false, document: { elevation: 0, sort: 0, hidden: false } };
}

/** A popup that presses its own Yes button. */
async function autoPopup({ title, text, detail, yes, color }, ms = 900) {
  const wrap = document.createElement("div");
  wrap.className = "azc-modal-backdrop azc-demo";
  wrap.innerHTML = `<div class="azc-popup" style="--azc-el:${esc(color)}">
      ${title ? `<div class="azc-popup-title">${esc(title)}</div>` : ""}
      <div class="azc-popup-text">${esc(text)}</div>
      ${detail ? `<div class="azc-popup-detail">${esc(detail)}</div>` : ""}
      <div class="azc-popup-buttons"><button type="button" class="azc-btn" data-v="yes">${esc(yes)}</button><button type="button" class="azc-btn">Cancel</button></div>
    </div>`;
  document.body.appendChild(wrap);
  await sleep(ms);
  wrap.querySelector('[data-v="yes"]').classList.add("pressed");
  playSound("confirm");
  await sleep(220);
  wrap.remove();
}

function scrollText(point, text, fill, size = 32) {
  try {
    canvas.interface.createScrollingText(point, text, {
      anchor: CONST.TEXT_ANCHOR_POINTS?.TOP ?? 1, direction: CONST.TEXT_ANCHOR_POINTS?.TOP ?? 1,
      fontSize: size, fill, stroke: 0x000000, strokeThickness: 4, jitter: 0.1, duration: 1800,
    });
  } catch { /* older core */ }
}

/** Ground highlight: target ring, self ring, or the area shape. */
function groundMarks(kind, from, to, plan) {
  const g = new PIXI.Graphics();
  const f = blur(1.5);
  if (f) g.filters = [f];
  canvas.interface.addChild(g);
  const size = canvas.grid?.size ?? 100;
  const ppf = canvas.dimensions.distancePixels ?? size / canvas.dimensions.distance;
  const col = toNum(plan.color);
  let t = 0;
  let locked = false;
  const draw = () => {
    t += 0.05;
    g.clear();
    const pulse = 1 + Math.sin(t * 4) * 0.05;
    if (kind === "enemy") {
      gRing(g, to.x, to.y, size * 0.62 * pulse, 4, locked ? 0xff4a3d : 0xffd100, 0.95);
      gDisc(g, to.x, to.y, size * 0.55, locked ? 0xff4a3d : 0xffd100, 0.18);
    } else if (kind === "self") {
      gRing(g, from.x, from.y, size * 0.66 * pulse, 4, 0x3fc7eb, 0.95);
      gDisc(g, from.x, from.y, size * 0.6, 0x3fc7eb, 0.18);
    } else if (plan.area) {
      const a = plan.area;
      const alpha = locked ? 0.35 : 0.22 + Math.sin(t * 5) * 0.06;
      const ang = Math.atan2(to.y - from.y, to.x - from.x);
      if (a.shape === "cone") {
        const r = a.size * ppf, half = Math.atan(0.5);
        gPoly(g, [from.x, from.y, from.x + Math.cos(ang - half) * r, from.y + Math.sin(ang - half) * r, from.x + Math.cos(ang + half) * r, from.y + Math.sin(ang + half) * r], col, alpha);
      } else if (a.shape === "line") {
        const r = a.size * ppf, w = 2.5 * ppf, nx = -Math.sin(ang) * w, ny = Math.cos(ang) * w;
        const ex = from.x + Math.cos(ang) * r, ey = from.y + Math.sin(ang) * r;
        gPoly(g, [from.x + nx, from.y + ny, ex + nx, ey + ny, ex - nx, ey - ny, from.x - nx, from.y - ny], col, alpha);
      } else {
        const c = a.fromSelf ? from : to;
        gDisc(g, c.x, c.y, a.size * ppf + (a.fromSelf ? size / 2 : 0), col, alpha);
        gRing(g, c.x, c.y, a.size * ppf + (a.fromSelf ? size / 2 : 0), 3, col, 0.9);
      }
    }
  };
  const tick = () => draw();
  canvas.app.ticker.add(tick);
  return { lock: () => { locked = true; playSound("select"); }, end: () => { canvas.app.ticker.remove(tick); g.destroy(); } };
}

export async function demo(plan, { source = null, target = null } = {}) {
  if (!canvas?.ready) return ui.notifications.warn("Open a scene first.");
  const grid = canvas.grid?.size ?? 100;
  const cx = canvas.stage?.pivot?.x ?? canvas.dimensions.width / 2;
  const cy = canvas.stage?.pivot?.y ?? canvas.dimensions.height / 2;
  const src = standIn(source ?? { x: cx - grid * 2.5, y: cy }, "azc-demo-src");
  const tgt = standIn(target ?? { x: cx + grid * 2.5, y: cy }, "azc-demo-tgt");
  const from = src.center, to = tgt.center;
  const self = plan.target === "self";
  const title = plan.label.replace(/ \(.*\)$/, "");

  // 1. popup (self moves light up the token first)
  let marks = null;
  if (self) marks = groundMarks("self", from, to, plan);
  await autoPopup({ title, text: plan.question, detail: self ? "Target: you" : plan.banner, yes: plan.yes, color: plan.color });

  // 2. ready stance
  const stance = new Stance(src, { kind: plan.stance, color: plan.color, weapons: plan.weapons ?? [], aimAt: to });
  await stance.start();
  const loop = await playSound(plan.stance === "melee" ? "ready-melee" : plan.stance === "ranged" ? "ready-ranged" : "ready-spell", { loop: plan.stance === "spell" });
  let banner = null, confirm = null;
  try {
    if (!self) {
      banner = new Banner();
      banner.update({ title, text: plan.banner, hint: "Showcase: watching how this move is aimed", color: plan.color });
      await sleep(500);
      marks = groundMarks(plan.target === "area" ? "area" : "enemy", from, to, plan);
      playSound("hover");
      await sleep(700);
      marks.lock();
      await sleep(400);
      confirm = new ConfirmButton(() => {}, "Confirm", { onCancel: () => {}, cancelLabel: "Cancel" });
      await sleep(650);
      confirm.el.classList.add("pressed");
      playSound("confirm");
      await sleep(250);
    } else {
      await sleep(500);
    }
  } finally {
    banner?.remove();
    confirm?.remove();
    marks?.end();
    stance.end();
    stopSound(loop);
  }

  // 3. the hit (Azeroth FX), then the number and the status it leaves
  const afx = game.modules.get("azeroth-fx")?.active ? game.modules.get("azeroth-fx").api : null;
  if (afx?.showcase && plan.beat) afx.showcase([plan.beat], { source: { x: from.x, y: from.y }, target: { x: to.x, y: to.y }, local: true, gap: 0 });
  await sleep(plan.stance === "melee" ? 700 : 1200);
  const who = self || plan.status?.self ? src : tgt;
  const fill = { heal: 0x1eff00, crit: 0xff8000, buff: 0xffd100 }[plan.floatKind] ?? 0xffffff;
  scrollText(who.center, plan.float, fill, plan.floatKind === "crit" ? 44 : 32);
  if (plan.status) {
    afx?.auras?.preview?.(who, plan.status, 3200);
    setTimeout(() => scrollText({ x: who.center.x, y: who.center.y - grid * 0.4 }, plan.status.name, toNum(plan.status.color), 24), 350);
  }
  await sleep(plan.status ? 2600 : 1600);
}
