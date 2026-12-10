# Som do short "Das perfekte Abendessen" (10/12): voz + suspense baixinho + murmúrio do restaurante.
# Regras do usuário: UM efeito sonoro por vez (nunca empilhado), música bem baixa, voz limpa.
#   0–8 s     murmúrio + talheres (um tilintar de cada vez), piano romântico bem leve
#   8–24 s    murmúrio baixo, a música vira suspense (drone grave)
#   24–32,2   tique-taque (acelera com o relógio) — único efeito; o suspense sobe junto
#   32,2–32,9 SILÊNCIO total antes do "Du drehst dich um"
#   32,9–45   drone tenso + uma pancada grave no beijo + um "ting" na aliança; acorde sem resolver no fim
# Uso: python3 jantar_som.py de|pt  -> ../audio-final/jantar-<lang>/mix.wav (48 kHz, 45,0 s)
import os, sys
import numpy as np
from dsp import SR, ns, tt, rng, lp, hp, bp, fades, place, write_wav, read_wav, dbg, pan, peq, shelf, colored, smooth_noise
from instruments import m2f, pad, glock
from sfx_gen import clink

AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(AQUI, "..")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
import json
CENA = json.load(open(os.path.join(BASE, "audio-final", f"jantar-{LANG}", "cena.json")))
_A = np.array(CENA["anch"])
F = lambda old: float(np.interp(old, _A[:, 1], _A[:, 0]))  # tempo da coreografia -> tempo do vídeo novo
DUR = CENA["dur"]
N = ns(DUR)
r = rng(23)
SIL_A, SIL_B = F(32.2), F(32.92)  # silêncio antes da virada
T = {k_: F(v_) for k_, v_ in dict(kellner=8.42, fuenf=23.96, halbe=28.36, siehst=34.06, kuessen=36.28, ehering=37.04, was=38.76, eins=39.66).items()}

# ---------------------------------------------------------------- voz (as duas já vêm no tempo do vídeo)
v, _ = read_wav(os.path.join(BASE, "audio-final", f"jantar-{LANG}", "voz.wav"))
vv = hp(v[0][:N], 75)
if LANG == "de":  # Ben Zimmer: já vem limpo e brilhante; só tira um pouco de "caixa"
    vv = peq(vv, 350, -1.5, 1.0)
else:  # Gabriel: um pouco de presença
    vv = peq(vv, 320, -2.0, 1.0)
    vv = peq(vv, 3000, 3.0, 0.8)
    vv = shelf(vv, 7000, 1.5, "high")
voz = np.zeros((2, N)); place(voz, vv, 0.0)

def env_lin(pts):
    x = np.zeros(N); tt_ = np.arange(N) / SR
    ts, vs = zip(*pts)
    return np.interp(tt_, ts, vs)

# ---------------------------------------------------------------- música
def piano(f, vel=0.6, dur=3.0):
    t = tt(dur); y = np.zeros_like(t)
    for k_ in range(1, int(min(12, 8000 / f)) + 1):
        tau = 2.2 * (220 / f) ** 0.45 / (1 + 0.35 * (k_ - 1))
        y += (1 / k_ ** 1.2) * np.exp(-t / tau) * np.sin(2 * np.pi * k_ * f * np.sqrt(1 + 0.0004 * k_ * k_) * t + r.uniform(0, 6.28))
    y += lp(r.standard_normal(len(t)), 1800) * np.exp(-t / 0.004) * 0.06 * vel
    return fades(lp(y, 2500 + 3000 * vel) * vel, 0.002, 0.3)

mus = np.zeros((2, N))
# (a) 0–8,4: piano romântico, bem leve (Fmaj7 - Em7 - Dm7 - C)
beat = 60 / 84
chs = [[53, 60, 64, 69], [52, 59, 62, 67], [50, 57, 60, 65], [48, 55, 60, 64]]
for b in range(4):
    t0 = 0.15 + b * 4 * beat * 0.75
    if t0 > T["kellner"] - 0.5: break
    root, *up = chs[b]
    place(mus, pan(piano(m2f(root - 12), 0.4, 3.5), -0.2), t0)
    for i, n in enumerate(up * 2):
        tt0 = t0 + i * beat * 0.375
        if tt0 < T["kellner"] - 0.3: place(mus, pan(piano(m2f(n + 12 * (i >= 3)), 0.22, 2.0), 0.2 * (i % 2 * 2 - 1)), tt0)
# (b) 8,4–32,2: drone de suspense em ré menor, sobe com o relógio
dr_len = SIL_A - T["kellner"] + 0.5
drone = pad([m2f(38), m2f(45), m2f(50)], dr_len, 0.5, r, att=1.5, rel=0.3, warm=500)
place(mus, drone, T["kellner"])
# nota que sobe de meio em meio tom (tensão) 24–32
for i, n in enumerate([62, 63, 64, 65, 66, 67]):
    t0 = T["fuenf"] + i * 1.35
    place(mus, pad([m2f(n), m2f(n + 1)], 1.6, 0.18 + i * 0.05, r, att=0.4, rel=0.4, warm=1200, detune=12), t0)
# batida grave tipo coração, acelerando com o relógio
t0, iv = T["fuenf"], 0.9
while t0 < SIL_A - 0.1:
    tb = tt(0.35); th = np.sin(2 * np.pi * (48 + 30 * np.exp(-tb / 0.03)) * tb) * np.exp(-tb / 0.12)
    g = 0.5 + 0.5 * (t0 - T["fuenf"]) / (SIL_A - T["fuenf"])
    place(mus, pan(th * g, 0), t0); place(mus, pan(th * g * 0.6, 0), t0 + 0.22)
    t0 += iv; iv = max(0.5, iv * 0.95)
# (c) depois do silêncio: drone frio + pancada no beijo; acorde sem resolver até o fim
place(mus, pad([m2f(37), m2f(44), m2f(49), m2f(52)], DUR - SIL_B, 0.55, r, att=0.25, rel=0.1, warm=450, detune=9), SIL_B)
tb = tt(2.5); boom = np.sin(2 * np.pi * (38 + 40 * np.exp(-tb / 0.05)) * tb) * np.exp(-tb / 0.7) + lp(r.standard_normal(len(tb)), 300) * np.exp(-tb / 0.15) * 0.4
place(mus, pan(boom * 1.6, 0), T["siehst"] - 0.05)
place(mus, pad([m2f(61), m2f(64), m2f(68)], DUR - T["was"], 0.3, r, att=1.5, rel=0.1, warm=1500, detune=10, trem=lambda t: 1 - 0.25 * (0.5 + 0.5 * np.sin(2 * np.pi * 5.5 * t))), T["was"])
# envelope geral da música (silêncio total antes da virada)
menv = env_lin([(0, 1), (SIL_A - 0.12, 1), (SIL_A, 0), (SIL_B, 0), (SIL_B + 0.08, 1), (DUR - 0.05, 1), (DUR, 0)])
mus *= menv[None, :]

# ---------------------------------------------------------------- ambiente: murmúrio do restaurante (cama baixa, some no silêncio)
amb = np.zeros((2, N))
n = ns(SIL_A)
bab = np.zeros(n)
for i in range(6):  # "vozes" ao longe: ruído filtrado em formantes, ligando e desligando
    f0 = r.uniform(350, 900)
    src = bp(colored(n, r, 0.5), f0 * 0.7, f0 * 1.8)
    gate = np.clip(smooth_noise(n, r, 1.6) * 1.6 + 0.2, 0, 1)
    bab += src * gate
bab = lp(bab, 2200)
aenv = env_lin([(0, 0), (0.4, 1), (T["kellner"], 1), (T["kellner"] + 1, 0.6), (T["fuenf"], 0.45), (SIL_A - 0.15, 0.35), (SIL_A, 0)])[:n]
place(amb, np.stack([bab * aenv, np.roll(bab, 700) * aenv]), 0)

# ---------------------------------------------------------------- efeitos (UM por vez)
fx = np.zeros((2, N))
# talheres: tilintares soltos só no começo
for t0 in [F(x_) for x_ in [0.9, 2.6, 4.4, 6.9]]:
    c = clink(r, f0=r.uniform(2600, 3800), dur=0.18, bright=0.7)
    place(fx, pan(c * 0.6, r.uniform(-0.5, 0.5)), t0)
# tique-taque acelerando com o relógio (24 -> 32,2)
t0, iv, tk = T["fuenf"], 0.5, 0
while t0 < SIL_A - 0.08:
    c = clink(r, f0=2100 if tk % 2 == 0 else 1700, dur=0.06, bright=0.3)
    c = bp(c, 900, 5000) * (0.55 if tk % 2 else 0.7)
    place(fx, pan(c, -0.15), t0)
    tk += 1; t0 += iv
    if t0 < T["halbe"]: iv = max(0.16, iv * 0.93)
    else: iv = min(0.5, iv * 1.12)
# brilho da aliança: um "ting"
place(fx, pan(glock(m2f(88), 0.5, r, dur=1.6), 0.1), T["ehering"] + 0.15)

# ---------------------------------------------------------------- mixagem
envv = np.convolve(np.abs(voz[0]), np.ones(int(SR * 0.12)) / int(SR * 0.12), mode="same")
duck = np.where(envv > 0.01, dbg(-7), 1.0)
duck = np.convolve(duck, np.ones(int(SR * 0.3)) / int(SR * 0.3), mode="same")
rms = lambda x: float(np.sqrt(np.mean(x ** 2)) + 1e-9)
vr = rms(voz[0][envv > 0.01])
mus *= (vr / rms(mus[:, menv > 0.5])) * dbg(-24) * duck[None, :]
amb *= (vr / rms(amb[:, : n][:, aenv > 0.3])) * dbg(-31) * duck[None, :]
vpk = np.max(np.abs(voz))
fx *= vpk / np.max(np.abs(fx)) * dbg(-16)
mix = voz + mus + amb + fx
mix *= 0.9 / max(np.max(np.abs(mix)), 1e-6)
mix = np.stack([fades(mix[0], 0.002, 0.05), fades(mix[1], 0.002, 0.05)])
out = os.path.join(BASE, "audio-final", f"jantar-{LANG}", "mix.wav")
write_wav(out, mix, 16)
print(out, mix.shape[1] / SR)
