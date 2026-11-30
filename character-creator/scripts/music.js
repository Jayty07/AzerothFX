/**
 * Azeroth Character Creator — music while the creator is open.
 * One track per mood: "menu" (the splash screen, or before a faction is chosen) and one per faction.
 * Each can be an audio file or a Foundry playlist ("playlist:Name"), set in the module settings.
 * Plays for this user only, crossfades on faction changes, and fades the scene's music down meanwhile.
 */
export const MODULE_ID = "azeroth-character-creator";
export const MOODS = { menu: "Splash screen and before a faction is chosen", horde: "Horde", alliance: "Alliance", neutral: "Neutral" };
const setting = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };
const AH = () => foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
const FADE = 1500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The tracks for a mood: [path, ...]. A playlist gives its sounds in order (shuffled if the playlist shuffles). */
export function tracksFor(mood) {
  const v = String(setting(`music-${mood}`) ?? "").trim();
  if (!v) return [];
  const m = /^playlist:\s*(.+)$/i.exec(v);
  if (m) {
    const name = m[1].trim().toLowerCase();
    const pl = game.playlists?.find((p) => p.name.toLowerCase() === name || p.id === m[1].trim());
    const list = (pl?.sounds?.contents ?? [...(pl?.sounds ?? [])]).map((s) => s.path ?? s.src).filter(Boolean);
    if (pl?.mode === CONST.PLAYLIST_MODES?.SHUFFLE) list.sort(() => Math.random() - 0.5);
    return list;
  }
  return [v];
}

function fade(sound, to, ms = FADE) {
  if (!sound) return Promise.resolve();
  try {
    if (typeof sound.fade === "function") return Promise.resolve(sound.fade(to, { duration: ms })).catch(() => {});
  } catch { /* fall through */ }
  try { sound.volume = to; } catch { /* gone */ }
  return Promise.resolve();
}

function onEnd(sound, fn) {
  try {
    if (typeof sound.addEventListener === "function") sound.addEventListener("end", fn, { once: true });
    else if (typeof sound.on === "function") sound.on("end", fn, { once: true });
  } catch { /* no end events */ }
}

export class MusicPlayer {
  constructor() {
    this.mood = null;
    this.sound = null;
    this.ducked = [];
    this.token = 0;
  }

  get volume() { return Math.max(0, Math.min(1, Number(setting("musicVolume") ?? 0.5))); }
  get enabled() { return setting("musicEnabled") !== false; }

  /** Play a mood's music (crossfading from the current one). Same mood: nothing changes. */
  async play(mood) {
    if (!this.enabled) return this.stop();
    if (!MOODS[mood]) mood = "menu";
    if (mood === this.mood && this.sound) return;
    this.mood = mood;
    const token = ++this.token;
    this.duck();
    const old = this.sound;
    this.sound = null;
    if (old) fade(old, 0).then(() => { try { old.stop(); } catch { /* gone */ } });
    const tracks = tracksFor(mood);
    if (!tracks.length) return;
    await this._playTrack(tracks, 0, token);
  }

  async _playTrack(tracks, i, token) {
    if (token !== this.token) return;
    const single = tracks.length === 1;
    let sound = null;
    try {
      sound = await AH()?.play({ src: tracks[i % tracks.length], volume: 0, loop: single, autoplay: true }, false);
    } catch (err) {
      console.warn(`${MODULE_ID} | music couldn't play`, tracks[i], err);
      return;
    }
    if (!sound) return;
    if (token !== this.token) { try { sound.stop(); } catch { /* gone */ } return; }
    this.sound = sound;
    fade(sound, this.volume);
    if (!single) onEnd(sound, () => this._playTrack(tracks, i + 1, token));
  }

  /** Change the volume of what's playing (the volume setting). */
  setVolume() { if (this.sound) fade(this.sound, this.volume, 300); }

  /** Fade out and stop; bring the scene's music back. */
  async stop() {
    this.token++;
    this.mood = null;
    const s = this.sound;
    this.sound = null;
    this.unduck();
    if (s) { await fade(s, 0, 900); try { s.stop(); } catch { /* gone */ } }
  }

  /** Fade the scene's playlist music down for this user while the creator plays. */
  duck() {
    if (setting("musicDuck") === false || this.ducked.length) return;
    for (const pl of game.playlists?.playing ?? []) {
      for (const ps of pl.sounds ?? []) {
        const snd = ps.sound;
        if (!ps.playing || !snd) continue;
        this.ducked.push({ snd, volume: snd.volume });
        fade(snd, 0, FADE);
      }
    }
  }

  unduck() {
    const list = this.ducked;
    this.ducked = [];
    for (const { snd, volume } of list) fade(snd, volume, FADE);
  }
}

export const music = new MusicPlayer();

/** Settings: a track per mood (world), and volume / on-off / scene ducking per player. */
export function registerMusicSettings() {
  game.settings.register(MODULE_ID, "musicEnabled", { name: "Character creator music", hint: "Play music while the Azeroth Character Creator is open. It changes with the faction you choose.", scope: "client", config: true, type: Boolean, default: true, onChange: (v) => { if (!v) music.stop(); } });
  game.settings.register(MODULE_ID, "musicVolume", { name: "Character creator music volume", scope: "client", config: true, type: Number, range: { min: 0, max: 1, step: 0.05 }, default: 0.5, onChange: () => music.setVolume() });
  game.settings.register(MODULE_ID, "musicDuck", { name: "Fade the scene's music while the creator is open", scope: "client", config: true, type: Boolean, default: true });
  for (const [mood, label] of Object.entries(MOODS)) {
    game.settings.register(MODULE_ID, `music-${mood}`, {
      name: `Music: ${label}`,
      hint: `An audio file, or a playlist written as playlist:Name. A built-in track is set by default; use music you have the right to use. Clear the box for silence.`,
      scope: "world", config: true, type: String, filePicker: "audio",
      default: `modules/${MODULE_ID}/music/${mood}.ogg`,
    });
  }
}
