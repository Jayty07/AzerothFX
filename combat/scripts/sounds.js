/**
 * Azeroth Combat — sound settings and playback (local to the player).
 */
export const MODULE_ID = "azeroth-combat";

export const SOUND_KEYS = {
  "ready-melee": "Ready stance: melee (drawing a weapon)",
  "ready-ranged": "Ready stance: ranged (drawing a bow, readying a gun)",
  "ready-spell": "Ready stance: spell channel (loops while you aim)",
  hover: "Hovering over a target",
  select: "Target selected",
  unselect: "Target unselected",
  place: "Area placed",
  confirm: "Confirm",
  cancel: "Cancel / exit selection",
  open: "Spellbook opened",
  click: "Action bar click",
};

export async function playSound(key, { loop = false, volume } = {}) {
  let src = "";
  try { src = game.settings.get(MODULE_ID, `sound-${key}`); } catch { return null; }
  if (!src) return null;
  const vol = volume ?? game.settings.get(MODULE_ID, "volume") ?? 0.6;
  const AH = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
  try {
    return await AH.play({ src, volume: vol, loop, autoplay: true }, false);
  } catch (e) {
    console.warn(`${MODULE_ID} | sound failed`, src, e);
    return null;
  }
}

export function stopSound(sound) {
  try { sound?.stop?.(); } catch { /* already stopped */ }
}
