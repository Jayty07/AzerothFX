"""
Synthesizes the Character Creator's built-in music loops (original, free to ship):
  menu.ogg      slow cinematic theme for the splash screen
  horde.ogg     war drums, low drone and a horn call
  alliance.ogg  noble strings and harp
  neutral.ogg   mystical pads, chimes and wind
Each file loops seamlessly. Run:  python3 tools/make_music.py   (needs numpy, scipy, ffmpeg)
"""
import os, subprocess, tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 32000
rng = np.random.default_rng(11)
NOTE = lambda n: 440.0 * 2 ** ((n - 69) / 12)  # MIDI note → Hz

def t(n): return np.arange(n) / SR
def lp(x, f, o=2): b, a = signal.butter(o, min(f, SR / 2 - 100) / (SR / 2), "low"); return signal.lfilter(b, a, x)
def hp(x, f, o=2): b, a = signal.butter(o, f / (SR / 2), "high"); return signal.lfilter(b, a, x)
def bp(x, lo, hi, o=2): b, a = signal.butter(o, [lo / (SR / 2), hi / (SR / 2)], "band"); return signal.lfilter(b, a, x)
def adsr(n, a, d, s, r):
    e = np.ones(n) * s
    A, D, R = int(a * SR), int(d * SR), int(r * SR)
    A = min(A, n); e[:A] = np.linspace(0, 1, A) if A else e[:A]
    D2 = min(D, n - A); e[A:A + D2] = np.linspace(1, s, D2) if D2 else e[A:A + D2]
    if R and n > R: e[-R:] *= np.linspace(1, 0, R)
    return e
def saw(f, n, detune=0.0):
    ph = np.cumsum(np.full(n, f * (1 + detune)) / SR)
    return 2 * (ph % 1) - 1
def sine(f, n, vib=0.0, rate=5.0):
    fr = f * (1 + vib * np.sin(2 * np.pi * rate * t(n)))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR)
def ensemble(f, n, voices=5, spread=0.006, cutoff=1800):
    return lp(sum(saw(f, n, (i - voices // 2) * spread / voices) for i in range(voices)) / voices, cutoff)
def bell(f, n, decay=1.2):
    x = t(n)
    return sum(a * np.sin(2 * np.pi * f * r * x) * np.exp(-x / (decay / r ** 0.6)) for r, a in ((1, 1), (2.76, .45), (5.4, .2), (8.9, .08)))
def pluck(f, n, damp=0.995):
    p = max(2, int(SR / f)); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]; buf[i % p] = damp * 0.5 * (buf[i % p] + buf[(i + 1) % p])
    return out
def drum(n, f0=90, f1=40, decay=0.35, noise=0.4):
    x = t(n); f = f1 + (f0 - f1) * np.exp(-x / 0.05)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / decay)
    hit = lp(rng.uniform(-1, 1, n), 1200) * np.exp(-x / 0.03) * noise
    return body + hit
def reverb(x, wet=0.3, times=(0.043, 0.061, 0.079, 0.097, 0.113), fb=0.55):
    y = x.copy()
    for d in times:
        dl = int(SR * d); z = np.zeros_like(x)
        for k in range(1, 9):
            if dl * k >= len(x): break
            z[dl * k:] += x[:len(x) - dl * k] * fb ** k
        y += wet / len(times) * lp(z, 5000)
    return y
def place(buf, snd, at):
    i = int(at * SR)
    if i >= len(buf): return
    m = min(len(snd), len(buf) - i); buf[i:i + m] += snd[:m]

def loopify(x, tail):
    """x holds the loop plus a tail; fold the tail back onto the start so the loop is seamless."""
    n = len(x) - tail
    out = x[:n].copy(); out[:tail] += x[n:]
    return out

def chord_pad(notes, n, cutoff=1600, a=1.2, r=1.2, voices=5):
    return sum(ensemble(NOTE(m), n, voices, cutoff=cutoff) for m in notes) * adsr(n, a, 0.5, 0.85, r) / len(notes)

# ------------------------------------------------------------------ horde
def horde():
    bpm = 84; beat = 60 / bpm; bars = 16; L = bars * 4 * beat; tail = int(4 * SR); N = int(L * SR) + tail
    mix = np.zeros(N)
    # drone: D and A, growling
    drone = (ensemble(NOTE(38), N, 4, cutoff=500) + 0.6 * ensemble(NOTE(45), N, 4, cutoff=500)) * (0.8 + 0.2 * np.sin(2 * np.pi * t(N) / (8 * beat)))
    mix += 0.35 * drone
    # war drums: big hits on 1 and the "and" of 3, smaller toms between
    for bar in range(bars + 1):
        b0 = bar * 4 * beat
        for off, f0, amp in ((0, 80, 1.0), (2.5, 80, 0.8), (1, 140, 0.35), (3, 140, 0.35), (3.5, 160, 0.3)):
            place(mix, amp * drum(int(1.2 * SR), f0, f0 * 0.45, 0.4 if f0 < 100 else 0.18), b0 + off * beat)
        if bar % 4 == 3:
            for k in range(4): place(mix, 0.45 * drum(int(0.6 * SR), 180, 90, 0.12), b0 + (2 + k * 0.5) * beat)
    # horn call (D dorian), every 4 bars
    phrase = [(62, 1.5), (65, 0.5), (67, 1), (69, 2), (67, 1), (65, 1), (62, 3)]
    for start in (4, 12):
        tt = start * 4 * beat
        for m, d in phrase:
            n = int(d * beat * SR)
            horn = lp(saw(NOTE(m), n) * 0.6 + saw(NOTE(m) * 1.003, n) * 0.4, 1400) * adsr(n, 0.08, 0.2, 0.75, 0.25)
            horn *= 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t(n))
            place(mix, 0.28 * horn, tt); tt += d * beat
    mix = reverb(mix, 0.35)
    return loopify(mix, tail)

# ------------------------------------------------------------------ alliance
def alliance():
    bpm = 72; beat = 60 / bpm; bars = 16; L = bars * 4 * beat; tail = int(4 * SR); N = int(L * SR) + tail
    mix = np.zeros(N)
    prog = [[50, 57, 62, 66], [45, 57, 61, 64], [47, 54, 59, 62], [43, 55, 59, 62]]  # D – A – Bm – G
    for bar in range(bars + 1):
        ch = prog[bar % 4]; n = int(4 * beat * SR * 1.25)
        place(mix, 0.5 * chord_pad(ch, n, 1700, 0.8, 1.0), bar * 4 * beat)
        place(mix, 0.25 * lp(saw(NOTE(ch[0] - 12), n), 300) * adsr(n, 0.3, 0.5, 0.8, 0.8), bar * 4 * beat)
        # harp arpeggio
        arp = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12, ch[1] + 24, ch[2] + 12, ch[3] + 12, ch[2] + 12]
        for k, m in enumerate(arp):
            place(mix, 0.16 * pluck(NOTE(m), int(1.4 * SR), 0.996), bar * 4 * beat + k * beat / 2)
        if bar % 4 == 0: place(mix, 0.5 * drum(int(1.5 * SR), 70, 50, 0.6, 0.15), bar * 4 * beat)
    # a brass-like melody over bars 8-15
    mel = [(74, 2), (76, 1), (78, 1), (81, 3), (79, 1), (78, 2), (76, 2), (74, 4)]
    tt = 8 * 4 * beat
    for m, d in mel:
        n = int(d * beat * SR)
        place(mix, 0.16 * lp(saw(NOTE(m - 12), n), 1800) * adsr(n, 0.12, 0.3, 0.8, 0.3), tt); tt += d * beat
    mix = reverb(mix, 0.45)
    return loopify(mix, tail)

# ------------------------------------------------------------------ neutral
def neutral():
    L = 40.0; tail = int(4 * SR); N = int(L * SR) + tail
    mix = np.zeros(N)
    chords = [[50, 57, 64, 69], [48, 55, 62, 67], [46, 53, 60, 65], [48, 55, 62, 69]]  # Dsus – Csus – Bbsus – C
    seg = L / 4
    for i in range(5):
        ch = chords[i % 4]; n = int(seg * SR * 1.4)
        place(mix, 0.45 * chord_pad(ch, n, 1100, 3.0, 3.0, 3), i * seg)
    penta = [74, 76, 79, 81, 86, 88, 91]
    for k in range(26):
        at = rng.uniform(0, L); m = penta[rng.integers(len(penta))]
        place(mix, 0.07 * bell(NOTE(m), int(4 * SR), 1.8), at)
    wind = bp(rng.uniform(-1, 1, N), 300, 1400) * (0.5 + 0.5 * np.sin(2 * np.pi * t(N) / 13.3)) ** 2
    mix += 0.05 * wind
    mix = reverb(mix, 0.55)
    return loopify(mix, tail)

# ------------------------------------------------------------------ menu (splash screen)
def menu():
    bpm = 60; beat = 60 / bpm; bars = 12; L = bars * 4 * beat; tail = int(5 * SR); N = int(L * SR) + tail
    mix = np.zeros(N)
    prog = [[38, 50, 57, 62, 65], [34, 46, 53, 58, 62], [36, 48, 55, 60, 64], [33, 45, 52, 57, 61]]  # Dm – Bb – C – A
    for bar in range(bars + 1):
        ch = prog[bar % 4]; n = int(4 * beat * SR * 1.3)
        pad = chord_pad(ch[1:], n, 1300, 1.5, 1.5, 5)
        choir = sum(bp(saw(NOTE(m + 12), n, 0.002), 500, 1100) for m in ch[2:]) * adsr(n, 2.0, 0.5, 0.8, 1.5) / 3
        place(mix, 0.42 * pad + 0.2 * choir, bar * 4 * beat)
        place(mix, 0.3 * lp(saw(NOTE(ch[0]), n), 220) * adsr(n, 0.5, 0.5, 0.9, 1.0), bar * 4 * beat)
        if bar % 2 == 0: place(mix, 0.55 * drum(int(2.5 * SR), 55, 35, 1.0, 0.1), bar * 4 * beat)
    motif = [(74, 1), (77, 1), (81, 2), (79, 1), (77, 1), (76, 2)]
    for start in (4, 8):
        tt = start * 4 * beat
        for m, d in motif:
            place(mix, 0.09 * bell(NOTE(m), int(3 * SR), 1.5), tt); tt += d * beat
    mix = reverb(mix, 0.5)
    return loopify(mix, tail)

def write(name, x, folder):
    x = x - np.mean(x); x = x / (np.max(np.abs(x)) or 1) * 0.7
    st = np.stack([x, np.roll(x, int(0.012 * SR))], axis=1)  # a little width
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f: path = f.name
    wavfile.write(path, SR, (st * 32767).astype(np.int16))
    out = os.path.join(folder, f"{name}.ogg")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-c:a", "libvorbis", "-q:a", "2", out], check=True)
    os.remove(path)

if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    folder = os.path.join(root, "character-creator", "music")
    os.makedirs(folder, exist_ok=True)
    for name, fn in (("menu", menu), ("horde", horde), ("alliance", alliance), ("neutral", neutral)):
        write(name, fn(), folder); print("made", name)
