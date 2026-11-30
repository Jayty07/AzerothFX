"""
Synthesizes the built-in sound set for Azeroth FX and Azeroth Combat.
Every sound is generated from scratch (noise, oscillators, plucked strings, bells), so the
files are original and free to ship. Run:  python3 tools/make_sounds.py   (needs numpy, scipy, ffmpeg)
"""
import os, subprocess, tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
rng = np.random.default_rng(7)

def t(d): return np.arange(int(SR * d)) / SR
def noise(d): return rng.uniform(-1, 1, int(SR * d))
def env(d, a=0.005, decay=0.2, shape=1.0):
    x = t(d); e = np.minimum(1, x / max(a, 1e-4)) * np.exp(-np.maximum(0, x - a) / decay)
    return e ** shape
def bell_env(d, peak=0.4):
    x = t(d) / d; return np.sin(np.pi * np.clip(x / peak, 0, 1) * 0.5) ** 2 * np.clip((1 - x) / (1 - peak), 0, 1) ** 1.5
def bp(x, lo, hi, order=2): b, a = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], "band"); return signal.lfilter(b, a, x)
def lp(x, f, order=2): b, a = signal.butter(order, f / (SR / 2), "low"); return signal.lfilter(b, a, x)
def hp(x, f, order=2): b, a = signal.butter(order, f / (SR / 2), "high"); return signal.lfilter(b, a, x)
def sweep_bp(x, f0, f1, q=3.0):
    """Band-pass with a moving center (processed in blocks)."""
    out = np.zeros_like(x); n = len(x); block = 512
    for i in range(0, n, block):
        fc = f0 * (f1 / f0) ** (i / max(n - 1, 1)); bw = fc / q
        lo, hi = max(30, fc - bw), min(SR / 2 - 100, fc + bw)
        b, a = signal.butter(2, [lo / (SR / 2), hi / (SR / 2)], "band")
        seg = x[max(0, i - 1024):i + block]
        y = signal.lfilter(b, a, seg)[-len(x[i:i + block]):]
        out[i:i + block] = y
    return out
def sine(f, d, phase=0):
    f = np.broadcast_to(f, t(d).shape) if np.ndim(f) else f
    if np.ndim(f): return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)
    return np.sin(2 * np.pi * f * t(d) + phase)
def glide(f0, f1, d): return np.geomspace(f0, f1, int(SR * d))
def bell(f, d, decay=0.6, partials=((1, 1), (2.76, 0.5), (5.4, 0.25), (8.93, 0.12))):
    return sum(a * sine(f * r, d) * env(d, 0.002, decay / r ** 0.5) for r, a in partials)
def pluck(f, d, damp=0.996):
    n = int(SR * d); p = int(SR / f); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]; buf[i % p] = damp * 0.5 * (buf[i % p] + buf[(i + 1) % p])
    return out
def reverb(x, wet=0.25, times=(0.029, 0.037, 0.041, 0.053), fb=0.45):
    y = np.copy(x)
    for dt in times:
        dl = int(SR * dt); z = np.zeros(len(x) + dl * 8); z[:len(x)] += x
        for k in range(1, 8): z[dl * k:dl * k + len(x)] += x * (fb ** k)
        y = y + wet / len(times) * z[:len(x)]
    return y
def pad(x, d): out = np.zeros(int(SR * d)); out[:min(len(x), len(out))] = x[:len(out)]; return out
def mix(*parts):
    n = max(len(p) for p in parts); out = np.zeros(n)
    for p in parts: out[:len(p)] += p
    return out
def norm(x, peak=0.85):
    x = x - np.mean(x); m = np.max(np.abs(x)) or 1; x = x / m * peak
    fade = int(SR * 0.01); x[-fade:] *= np.linspace(1, 0, fade); return x
def crackle(d, rate=60, hpf=2500):
    x = np.zeros(int(SR * d))
    for i in rng.integers(0, len(x) - 200, int(rate * d)): x[i:i + 60] += rng.uniform(-1, 1) * np.exp(-np.arange(60) / 8)
    return hp(x, hpf)

S = {}
# ---------------------------------- weapons ----------------------------------
S["melee-swing"] = sweep_bp(noise(0.38), 350, 2600, 2.5) * bell_env(0.38, 0.55)
S["melee-slashing"] = mix(hp(noise(0.12), 2500) * env(0.12, 0.001, 0.03), 0.5 * bell(2150, 0.45, 0.18, ((1, 1), (1.58, 0.6), (2.43, 0.4))), 0.7 * sine(glide(130, 70, 0.2), 0.2) * env(0.2, 0.001, 0.05))
S["melee-bludgeoning"] = mix(1.2 * sine(glide(85, 42, 0.45), 0.45) * env(0.45, 0.001, 0.12), 0.6 * lp(noise(0.2), 900) * env(0.2, 0.001, 0.04))
S["melee-piercing"] = mix(hp(noise(0.06), 3500) * env(0.06, 0.0005, 0.012), 0.45 * bell(1850, 0.3, 0.08), 0.5 * sine(glide(160, 90, 0.12), 0.12) * env(0.12, 0.001, 0.03))
S["melee-unarmed"] = mix(lp(noise(0.18), 700) * env(0.18, 0.001, 0.035), 0.9 * sine(glide(110, 60, 0.18), 0.18) * env(0.18, 0.001, 0.05))
S["ranged-bow"] = mix(0.8 * pluck(98, 0.55, 0.993) * env(0.55, 0.001, 0.12), 0.5 * pad(sweep_bp(noise(0.4), 900, 3200, 3) * bell_env(0.4, 0.3), 0.55))
S["ranged-crossbow"] = mix(0.7 * hp(noise(0.03), 1500) * env(0.03, 0.0005, 0.008), 0.6 * pluck(160, 0.4, 0.99) * env(0.4, 0.001, 0.08), 0.45 * pad(sweep_bp(noise(0.3), 1200, 3800, 3) * bell_env(0.3, 0.25), 0.4))
gun = mix(1.0 * noise(0.9) * env(0.9, 0.0003, 0.05), 1.3 * sine(glide(75, 38, 0.5), 0.5) * env(0.5, 0.0005, 0.12), 0.6 * hp(noise(0.05), 3000) * env(0.05, 0.0002, 0.01))
S["ranged-gun"] = reverb(lp(gun, 6000), 0.5, (0.07, 0.11, 0.16, 0.23), 0.5)
S["ranged-thrown"] = sweep_bp(noise(0.45), 500, 1800, 3) * bell_env(0.45, 0.5) * (0.6 + 0.4 * np.sin(2 * np.pi * 16 * t(0.45)))
S["impact-physical"] = mix(0.9 * sine(glide(170, 90, 0.25), 0.25) * env(0.25, 0.001, 0.05), 0.5 * bp(noise(0.08), 800, 3500) * env(0.08, 0.0005, 0.015))
S["miss"] = sweep_bp(noise(0.24), 1200, 4200, 3) * bell_env(0.24, 0.45)
crit_sting = sum(0.35 * bell(f, 0.9, 0.5) for f in (880, 1108.7, 1318.5)) * np.concatenate([np.zeros(int(SR * 0.08)), np.ones(int(SR * 0.82))])[:int(SR * 0.9)]
S["crit"] = mix(1.1 * sine(glide(95, 40, 0.5), 0.5) * env(0.5, 0.001, 0.14), 0.6 * lp(noise(0.25), 1200) * env(0.25, 0.001, 0.05), crit_sting)
arp = np.zeros(int(SR * 1.1))
for i, f in enumerate((523.3, 659.3, 784, 1046.5)):
    s = int(SR * 0.09 * i); b = 0.5 * bell(f, 0.8, 0.45); arp[s:s + len(b)] += b[:len(arp) - s]
S["heal"] = reverb(arp + 0.15 * sine(1046.5 * (1 + 0.003 * np.sin(2 * np.pi * 6 * t(1.1))), 1.1) * bell_env(1.1, 0.3), 0.35)

# ---------------------------------- schools ----------------------------------
S["school-fire"] = mix(0.8 * sweep_bp(noise(1.0), 250, 1400, 1.5) * bell_env(1.0, 0.3), 0.5 * crackle(1.0, 90, 2000) * bell_env(1.0, 0.4), 0.5 * lp(noise(1.0), 180) * bell_env(1.0, 0.35))
frost = sum(0.25 * bell(f, 0.9, 0.35, ((1, 1), (2.01, 0.4), (3.98, 0.2))) for f in (2093, 2637, 3136, 3951))
S["school-frost"] = mix(reverb(frost * bell_env(0.9, 0.15), 0.4), 0.6 * np.concatenate([np.zeros(int(SR * 0.62)), hp(noise(0.12), 2500) * env(0.12, 0.0005, 0.03)]))
vib = 1 + 0.01 * np.sin(2 * np.pi * 5.5 * t(0.95))
S["school-arcane"] = reverb(sum(0.3 * sine(glide(f, f * 1.5, 0.95) * vib, 0.95) for f in (440, 554.4, 659.3)) * bell_env(0.95, 0.35) + 0.25 * sweep_bp(noise(0.95), 800, 5000, 4) * bell_env(0.95, 0.4), 0.35)
saw = lambda f, d: signal.sawtooth(2 * np.pi * f * t(d))
S["school-shadow"] = mix(lp(0.5 * saw(55, 1.0) + 0.5 * saw(55.7, 1.0) + 0.4 * saw(82.4, 1.0), 400) * bell_env(1.0, 0.45), 0.35 * bp(noise(1.0), 1500, 4000) * bell_env(1.0, 0.5) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * t(1.0))))
void = lp(saw(glide(110, 45, 1.0), 1.0) * sine(37, 1.0), 600) * bell_env(1.0, 0.3)
S["school-void"] = reverb(mix(void, 0.3 * bp(noise(1.0), 200, 900) * bell_env(1.0, 0.6)), 0.4)
choir = sum(0.25 * lp(saw(f * (1 + 0.002 * k), 1.1), 2200) for k, f in enumerate((261.6, 329.6, 392, 523.3)))
S["school-holy"] = reverb(mix(choir * bell_env(1.1, 0.35), 0.45 * bell(1046.5, 1.1, 0.7)), 0.45)
S["school-nature"] = mix(0.6 * bp(noise(0.9), 2500, 7000) * bell_env(0.9, 0.3) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t(0.9))), 0.5 * bell(392, 0.9, 0.4, ((1, 1), (3.0, 0.3), (5.1, 0.1))), 0.3 * bell(587.3, 0.9, 0.3, ((1, 1), (3.0, 0.3))))
zap = crackle(0.5, 400, 1500) * env(0.5, 0.001, 0.15)
S["school-lightning"] = mix(1.0 * zap, 0.8 * pad(np.concatenate([np.zeros(int(SR * 0.15)), lp(noise(0.85), 220) * env(0.85, 0.02, 0.3)]), 1.0))
roar = np.tanh(3 * bp(noise(1.0), 250, 900)) * bell_env(1.0, 0.3)
S["school-fel"] = mix(0.8 * roar, 0.4 * crackle(1.0, 120, 3000) * bell_env(1.0, 0.5), 0.3 * sine(glide(220, 110, 1.0), 1.0) * bell_env(1.0, 0.4))
bub = bp(noise(1.0), 150, 700) * (0.4 + 0.6 * (np.sin(2 * np.pi * 9 * t(1.0)) > 0.6))
S["school-unholy"] = mix(0.7 * lp(saw(glide(70, 52, 1.0), 1.0), 300) * bell_env(1.0, 0.4), 0.5 * bub * bell_env(1.0, 0.5))
S["school-lunar"] = reverb(mix(0.4 * sum(sine(f * (1 + 0.004 * np.sin(2 * np.pi * 4 * t(1.0))), 1.0) for f in (659.3, 987.8)) * bell_env(1.0, 0.4), 0.35 * bell(1318.5, 1.0, 0.6)), 0.5)
S["school-chi"] = mix(0.6 * sweep_bp(noise(0.9), 600, 2400, 3) * bell_env(0.9, 0.3), 0.5 * bell(196, 0.9, 0.8, ((1, 1), (2.32, 0.5), (4.25, 0.3))))
S["school-draconic"] = mix(0.8 * np.tanh(2 * sweep_bp(noise(1.0), 180, 700, 2)) * bell_env(1.0, 0.3), 0.4 * crackle(1.0, 70, 2500) * bell_env(1.0, 0.5))

# ---------------------------------- interface ----------------------------------
U = {}
U["ready-melee"] = mix(0.7 * sweep_bp(noise(0.4), 1800, 6000, 6) * bell_env(0.4, 0.7), 0.3 * bell(2800, 0.4, 0.2, ((1, 1), (1.5, 0.5))))
U["ready-ranged"] = mix(0.6 * pluck(82, 0.45, 0.985) * bell_env(0.45, 0.1), 0.3 * lp(noise(0.45), 900) * bell_env(0.45, 0.6) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * t(0.45))))
hum_d = 2.0; base = sum(0.3 * sine(f, hum_d) for f in (220, 330, 440.5)) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.5 * t(hum_d)))
U["ready-spell"] = base * 0.6  # loops cleanly: whole cycles of every partial and the 0.5 Hz swell
U["hover"] = 0.6 * sine(2200, 0.05) * env(0.05, 0.001, 0.012)
U["select"] = mix(0.5 * sine(880, 0.09) * env(0.09, 0.001, 0.04), pad(np.concatenate([np.zeros(int(SR * 0.06)), 0.5 * sine(1318.5, 0.12) * env(0.12, 0.001, 0.05)]), 0.2))
U["unselect"] = mix(0.5 * sine(1318.5, 0.09) * env(0.09, 0.001, 0.04), pad(np.concatenate([np.zeros(int(SR * 0.06)), 0.5 * sine(880, 0.12) * env(0.12, 0.001, 0.05)]), 0.2))
U["place"] = mix(0.7 * sine(glide(160, 90, 0.2), 0.2) * env(0.2, 0.001, 0.05), 0.35 * bell(1046.5, 0.4, 0.2))
U["confirm"] = reverb(sum(0.3 * bell(f, 0.6, 0.35) for f in (659.3, 830.6, 987.8)), 0.3)
U["cancel"] = mix(0.45 * sine(392, 0.12) * env(0.12, 0.001, 0.05), pad(np.concatenate([np.zeros(int(SR * 0.08)), 0.45 * sine(293.7, 0.16) * env(0.16, 0.001, 0.07)]), 0.26))
U["open"] = 0.6 * bp(noise(0.35), 1500, 6000) * bell_env(0.35, 0.3) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 11 * t(0.35))))
U["click"] = mix(0.6 * hp(noise(0.02), 2000) * env(0.02, 0.0003, 0.004), 0.4 * sine(1500, 0.04) * env(0.04, 0.0005, 0.01))

def write(name, x, folder, loop=False):
    os.makedirs(folder, exist_ok=True)
    x = norm(np.asarray(x, dtype=np.float64), 0.6 if loop else 0.85)
    if loop: x[-int(SR * 0.01):] = x[-int(SR * 0.01):] / np.linspace(1, 0, int(SR * 0.01)).clip(1e-3)  # undo end fade for loops
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f: path = f.name
    wavfile.write(path, SR, (x * 32767).astype(np.int16))
    out = os.path.join(folder, f"{name}.ogg")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-c:a", "libvorbis", "-q:a", "3", out], check=True)
    os.remove(path)
    return out

if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for k, v in S.items(): write(k, v, os.path.join(root, "sounds"))
    for k, v in U.items(): write(k, v, os.path.join(root, "combat", "sounds"), loop=(k == "ready-spell"))
    print(f"{len(S)} effect sounds, {len(U)} interface sounds")
