/**
 * Azeroth Combat — what happens when an ability icon is clicked:
 * confirm → ready stance (aura or weapons) → target selection → automatic resolution.
 */
import { MODULE_ID, playSound, stopSound } from "./sounds.js";
import { wowConfirm } from "./ui.js";
import { Stance } from "./stance.js";
import { TargetingSession } from "./targeting.js";
import { requirements, targetableActivities, kindOf, elementOf, ELEMENT_COLORS, tokenDistanceFt } from "./requirements.js";
import { resolveActivity } from "./automation.js";

const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ACTIVITY_LABEL = { attack: "Attack", save: "Saving throw", damage: "Damage", heal: "Healing", utility: "Use", check: "Check", enchant: "Enchant", summon: "Summon", transform: "Transform", forward: "Use" };

export function tokenFor(actor) {
  const controlled = canvas.tokens?.controlled?.find((t) => t.actor === actor);
  if (controlled) return controlled;
  const active = actor?.getActiveTokens?.(true) ?? actor?.getActiveTokens?.() ?? [];
  return active[0] ?? null;
}

function stanceWeapons(actor, item, kind) {
  if (kind === "ranged") return [{ img: item.img, hand: "main" }];
  if (kind !== "melee") return [];
  const weapons = [{ img: item.img, hand: "main" }];
  const offhand = actor.items.find((i) => i.id !== item.id && i.type === "weapon" && i.system?.equipped && /m$/i.test(i.system?.type?.value ?? "") && !i.system?.properties?.has?.("two"));
  if (offhand && !item.system?.properties?.has?.("two")) weapons.push({ img: offhand.img, hand: "off" });
  return weapons;
}

function setTargets(tokens) {
  const keep = new Set(tokens);
  for (const t of Array.from(game.user.targets)) if (!keep.has(t)) t.setTarget(false, { releaseOthers: false });
  for (const t of tokens) if (!t.isTargeted) t.setTarget(true, { releaseOthers: false });
}

function elementColor(item, activity, actor) {
  const afx = game.modules.get("azeroth-fx")?.active ? game.modules.get("azeroth-fx")?.api : null;
  let school = null;
  try { school = afx?.schoolFor?.(activity, afx.getProfile?.(actor)); } catch { /* older Azeroth FX */ }
  const kind = kindOf(item, activity);
  if (kind === "melee" || kind === "ranged") return ELEMENT_COLORS.physical;
  return ELEMENT_COLORS[elementOf(item, activity, school)] ?? "#ffd100";
}

/**
 * @param {Item} item
 * @param {object} opts { token, presetTargets: Token[], auto: skip the confirm popup }
 */
export async function castItem(item, opts = {}) {
  const actor = item?.actor;
  if (!actor) return null;
  const token = opts.token ?? tokenFor(actor);
  if (!token) {
    ui.notifications.warn(`Azeroth Combat: put ${actor.name}'s token on the scene first.`);
    return null;
  }

  const activities = targetableActivities(item);
  let activity = activities[0] ?? null;
  let kind = kindOf(item, activity);
  let color = elementColor(item, activity, actor);
  let req = requirements(item, activity);

  const verb0 = kind === "spell" ? "Cast" : kind === "melee" || kind === "ranged" ? "Attack with" : "Use";
  // Self-targeted with a single option: one confirmation, asked after the player's own token lights up.
  const askSelfLater = !opts.auto && !opts.presetTargets && req.mode === "self" && activities.length <= 1;
  if (!opts.auto && !askSelfLater) {
    const verb = kind === "spell" ? "Cast" : kind === "melee" || kind === "ranged" ? "Attack with" : "Use";
    const answer = await wowConfirm({
      title: item.name,
      icon: item.img,
      text: `${verb} ${item.name}?`,
      detail: req.summary,
      yes: kind === "spell" ? "Cast" : kind === "feature" ? "Use" : "Attack",
      no: "Cancel",
      color,
      choices: activities.length > 1 ? activities.map((a) => ({ value: a.id, label: a.name || ACTIVITY_LABEL[a.type] || a.type })) : null,
    });
    const ok = typeof answer === "object" ? answer.ok : answer;
    if (!ok) return null;
    if (typeof answer === "object" && answer.choice) {
      activity = item.system.activities.get(answer.choice) ?? activity;
      kind = kindOf(item, activity);
      color = elementColor(item, activity, actor);
      req = requirements(item, activity);
    }
  }

  // nothing to aim (passive features, items with no activities)
  if (!activity) return item.use?.();

  const stance = setting("stance") ? new Stance(token, { kind, color, weapons: stanceWeapons(actor, item, kind) }) : null;
  const readyKey = kind === "melee" ? "ready-melee" : kind === "ranged" ? "ready-ranged" : "ready-spell";
  let readySound = null;
  let targets = null;
  document.body.classList.add("azc-casting");
  try {
    await stance?.start();
    readySound = await playSound(readyKey, { loop: readyKey === "ready-spell" });

    if (opts.presetTargets) {
      targets = opts.presetTargets.filter(Boolean);
      await sleep(350);
    } else if (req.mode === "self") {
      if (!opts.auto) {
        token.setTarget?.(true, { releaseOthers: true });
        const ok = await wowConfirm({
          title: item.name,
          icon: item.img,
          text: `${verb0} ${item.name} on yourself?`,
          detail: `Target: ${token.name} (you)${req.summary ? ` · ${req.summary}` : ""}`,
          yes: kind === "spell" ? "Cast" : "Use",
          no: "Cancel",
          color,
        });
        if (!ok) { token.setTarget?.(false, { releaseOthers: false }); playSound("cancel"); return null; }
        playSound("confirm");
      } else await sleep(350);
      targets = [token];
    } else if (req.mode === "none") {
      targets = [];
      await sleep(350);
    } else {
      const res = await new TargetingSession({ token, item, req, color }).run();
      if (!res.confirmed) return null;
      targets = res.targets;
    }
  } finally {
    stance?.end();
    stopSound(readySound);
    document.body.classList.remove("azc-casting");
  }

  setTargets(targets ?? []);
  const d = canvas.dimensions;
  const pxPerFt = d.distancePixels ?? d.size / d.distance;
  const info = (t) => ({ x: t.center.x, y: t.center.y, size: Math.max(t.document.width ?? 1, t.document.height ?? 1) });
  const longRange = new Set(
    req.longFt && req.longFt > req.rangeFt
      ? (targets ?? []).filter((t) => tokenDistanceFt(info(token), info(t), pxPerFt, d.distance) > req.rangeFt).map((t) => t.id)
      : []
  );
  return resolveActivity({ token, item, activity, req, targets: targets ?? [], longRange });
}
