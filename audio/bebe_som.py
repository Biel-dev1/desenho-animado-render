# Som do short "jüngste Mensch der Welt" (09/12): voz + caixinha de música curiosa + efeitos sintetizados.
# Uso: python3 bebe_som.py de|pt   -> ../audio-final/bebe-<lang>/mix.wav (48 kHz, duração exata do vídeo)
import sys, os, subprocess, json
import numpy as np
from dsp import SR, ns, tt, rng, lp, hp, bp, fades, place, st, write_wav, read_wav, dbg, pan, peq, shelf
from instruments import musicbox, glock, pluck, pad, triangle, m2f
from sfx_gen import whoosh

LANG = sys.argv[1]
AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(AQUI, "..")
DUR = {"de": 29.7, "pt": 30.2}[LANG]
ANCH_PT = [(0, 0), (3.36, 3.12), (6.35, 5.44), (7.24, 6.0), (10.4, 8.96), (13.31, 11.84), (14.36, 13.28), (16.08, 15.2),
           (17.84, 16.96), (19.24, 17.8), (20.52, 19.44), (21.52, 20.72), (22.44, 21.8), (23.68, 23.28), (26.43, 25.72),
           (27.52, 27.23), (30.2, 29.7)]
def vt(ts):
    """tempo da coreografia (voz DE) -> tempo no vídeo"""
    if LANG == "de":
        return ts
    return float(np.interp(ts, [b for a, b in ANCH_PT], [a for a, b in ANCH_PT]))
T = dict(todos=3.12, geboren=6.0, alle=8.96, stell=11.84, sekunde=13.28, anderes=15.2, doch=16.96, nasce=17.8,
         platz=19.44, uber=19.9, natur=20.72, winzig=21.8, irgendwo=23.28, naechste=25.72, deshalb=27.23, end=29.7)
N = ns(DUR)
r = rng(7)

# ---------------------------------------------------------------- voz
voz_mp3 = os.path.join(BASE, "public", "bebe", f"voz-{LANG}.mp3")
voz_wav = os.path.join(BASE, "audio-final", f"bebe-{LANG}", "voz.wav")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", voz_mp3, "-ar", str(SR), "-ac", "1", voz_wav], check=True)
v, _ = read_wav(voz_wav)
vv = v[0]
if LANG == "de":
    # voz alemã vinha abafada: grave demais e buraco nos médios (600-2000 Hz). Limpa o grave e devolve a presença.
    vv = hp(vv, 95)
    vv = shelf(vv, 220, -3.5, "low")
    vv = peq(vv, 380, -2.0, 1.2)
    vv = peq(vv, 1300, 4.5, 0.7)
    vv = peq(vv, 3200, 2.5, 1.0)
    vv = shelf(vv, 8000, 1.5, "high")
voz = np.zeros((2, N)); place(voz, vv[: N], 0.0)

# ---------------------------------------------------------------- efeitos
fx = np.zeros((2, N))
def tick(vel=0.5, tock=False):
    d = 0.06; t = tt(d)
    f = 2400 if not tock else 1700
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.006) + hp(r.standard_normal(len(t)), 3000) * np.exp(-t / 0.002) * 0.6
    y += np.sin(2 * np.pi * 820 * t) * np.exp(-t / 0.012) * 0.4
    return fades(y * vel, 0.0003, 0.01)
def popsnd(vel=0.8):
    d = 0.25; t = tt(d)
    f = 260 * np.exp(-t / 0.04) + 140
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.05)
    y += lp(r.standard_normal(len(t)), 2500) * np.exp(-t / 0.008) * 0.5
    return fades(y * vel, 0.0005, 0.03)
def sparkle(t0, n=6, base=84, vel=0.35, step=0.045, buf=fx):
    notes = [0, 4, 7, 12, 16, 19, 24]
    for i in range(n):
        place(buf, pan(glock(m2f(base + notes[i % len(notes)]), vel * (1 - i * 0.06), r, 1.2), (i % 3 - 1) * 0.4), t0 + i * step)
def whsh(t0, dur=0.45, vel=0.5):
    place(fx, st(whoosh(dur, r, peak=0.45)) * vel, t0 - dur * 0.6)

# cena 1: brilho da coroa
sparkle(vt(0.05), n=4, base=88, vel=0.18)
# cena 2: coroas pipocando ("vale pra todo mundo")
for k in range(9):
    tk = vt(T["todos"] + 0.25 + k * 0.18)
    place(fx, popsnd(0.35), tk)
    place(fx, pan(glock(m2f(76 + [0, 2, 4, 7, 9, 12, 14, 16, 19][k]), 0.28, r, 1.0), (k % 3 - 1) * 0.5), tk + 0.02)
# trocas de lugar
for ts in [5.44, T["stell"], T["irgendwo"], T["deshalb"]]:
    whsh(vt(ts), 0.5, 0.55)
# praça: "oooh" da multidão vira um acorde de glock + estalo
place(fx, pad([m2f(60), m2f(64), m2f(67)], 0.6, 0.12, r, att=0.05, rel=0.6)[:, :], vt(T["alle"]))
sparkle(vt(T["alle"] + 0.25), n=5, base=79, vel=0.22)
# relógio: tique-taque a cada segundo enquanto estamos no berçário (cenas 4-6); mais alto no close
s = int(np.floor(T["stell"] - T["nasce"]))
while T["nasce"] + s < T["winzig"]:
    ts = T["nasce"] + s
    if ts >= T["stell"]:
        close = ts < 14.6
        place(fx, pan(tick(0.55 if close else 0.32, tock=s % 2 == 0), -0.2), vt(ts))
    s += 1
place(fx, tick(0.85), vt(T["sekunde"]))
# nascimento: POP + brilhos + arpejo
place(fx, popsnd(1.0), vt(T["nasce"] - 0.03))
sparkle(vt(T["nasce"]), n=7, base=84, vel=0.33, step=0.05)
# coroa voando e pousando
whsh(vt(T["platz"] + 0.25), 0.5, 0.4)
place(fx, triangle(0.6, r, 1.4, 1760.0), vt(T["uber"]))
sparkle(vt(T["uber"]), n=4, base=91, vel=0.2)
# "winzigen Moment": tique-taque acelerando
tt0, tt1 = T["winzig"], T["irgendwo"] - 0.1
x, iv = tt0, 0.22
while x < tt1:
    place(fx, pan(tick(0.3 + 0.2 * (x - tt0) / (tt1 - tt0), tock=int(x * 50) % 2 == 0), 0.2), vt(x))
    x += iv; iv = max(0.045, iv * 0.86)
whsh(vt(T["irgendwo"] - 0.3), 0.6, 0.5)
# globo: cada nascimento é um "plim"
for i in range(26):
    tp = T["irgendwo"] + 0.25 + i * 0.14 + (i % 3) * 0.05
    if tp < T["deshalb"]:
        place(fx, pan(musicbox(m2f([84, 86, 88, 91, 93, 96][i % 6]), 0.16, r, 0.6), ((i * 0.37) % 1.6) - 0.8), vt(tp))
for k in range(5):  # a coroa pulando
    place(fx, popsnd(0.25), vt(T["irgendwo"] + 0.8 + k * (T["naechste"] - T["irgendwo"] - 0.8) / 5))
place(fx, glock(m2f(84), 0.5, r, 1.6), vt(T["naechste"]))
sparkle(vt(T["naechste"]), n=6, base=84, vel=0.25)
# final: coroa pousando de novo (o loop)
whsh(vt(T["end"] - 0.5), 0.7, 0.35)

# ---------------------------------------------------------------- música: caixinha de música curiosa (F maior, 100 bpm)
mus = np.zeros((2, N))
beat = 60 / 100
mel = [(72, 1), (77, 1), (76, 1), (72, 1), (74, 1), (77, 0.5), (79, 0.5), (81, 2),
       (79, 1), (77, 1), (76, 1), (74, 1), (72, 1), (74, 0.5), (76, 0.5), (77, 2)]
bass = [53, 53, 50, 50, 46, 46, 48, 48]
chords = [[65, 69, 72], [62, 65, 69], [58, 62, 65], [60, 64, 67]]
t0 = 0.0
while t0 < DUR:
    x = t0
    for n, d in mel:
        place(mus, pan(musicbox(m2f(n + 12), 0.30, r, 1.4), 0.15), x); x += d * beat
    for i, b in enumerate(bass):
        place(mus, pan(pluck(m2f(b - 12), 0.35, r, 1.2), -0.2), t0 + i * 2 * beat)
    for i, c in enumerate(chords):
        place(mus, pad([m2f(n) for n in c], 4 * beat * 0.95, 0.05, r, att=0.4, rel=0.6), t0 + i * 4 * beat)
    t0 += 16 * beat
# no globo a música fica mais "espacial" (só pad) e volta no final; no nascimento um respiro
env = np.ones(N)
def dip(a, b, g):
    ia, ib = ns(vt(a)), ns(vt(b)); env[ia:ib] = np.minimum(env[ia:ib], g)
dip(T["nasce"] - 0.4, T["nasce"] + 0.4, 0.4)
k = int(SR * 0.05); env = np.convolve(env, np.ones(k) / k, mode="same")
mus *= env[None, :]

# ---------------------------------------------------------------- mixagem: voz intocada, música abaixando sob a voz
vabs = np.abs(voz[0]); w = int(SR * 0.12)
envv = np.convolve(vabs, np.ones(w) / w, mode="same")
duck = np.where(envv > 0.01, dbg(-9), 1.0)
w2 = int(SR * 0.25); duck = np.convolve(duck, np.ones(w2) / w2, mode="same")
def rms(x): return float(np.sqrt(np.mean(x ** 2)) + 1e-9)
voz_r = rms(voz[0][envv > 0.01])
mus *= (voz_r / rms(mus)) * dbg(-27) ; mus *= duck[None, :]
fx *= (voz_r / max(rms(fx[:, np.abs(fx[0]) > 1e-4]), 1e-6)) * dbg(-9)
mix = voz + mus + fx
pk = np.max(np.abs(mix))
if pk > 0.95:
    mix *= 0.95 / pk
mix = fades(mix[0], 0.001, 0.004), fades(mix[1], 0.001, 0.004)
mix = np.stack(mix)
out = os.path.join(BASE, "audio-final", f"bebe-{LANG}", "mix.wav")
write_wav(out, mix, 16)
print(out, mix.shape[1] / SR, "s, pico", float(np.max(np.abs(mix))))
