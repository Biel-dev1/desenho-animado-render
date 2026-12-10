# Som do short "Eines Tages wird jemand deinen Namen…" (10/12): voz + piano emocional + vento leve na noite.
# Regras do usuário: nada de efeito sonoro empilhado; música bem baixa sob a voz; voz limpa.
# Uso: python3 nome_som.py de|pt  -> ../audio-final/nome-<lang>/mix.wav (48 kHz, 30,0 s)
import os, sys
import numpy as np
from dsp import SR, ns, tt, rng, lp, hp, fades, place, write_wav, read_wav, dbg, pan, peq, shelf, colored, smooth_noise
from instruments import m2f, pad

AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(AQUI, "..")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
DUR = 30.0
OFF = 0.4 if LANG == "de" else 0.0  # a voz PT já vem encaixada no tempo do vídeo (scripts/alinhar_voz.py)
N = ns(DUR)
r = rng(11)

# ---------------------------------------------------------------- voz (grave e calma; só um realce de presença)
v, _ = read_wav(os.path.join(BASE, "audio-final", f"nome-{LANG}", "voz.wav"))
vv = hp(v[0], 70)
if LANG == "de":  # Ben Zimmer: grave encorpado, só um realce de presença
    vv = shelf(vv, 170, -2.0, "low")
    vv = peq(vv, 1500, 3.0, 0.8)
    vv = peq(vv, 3600, 2.0, 1.0)
else:  # Leandro veio muito abafado (médios -17 dB): tira grave e devolve médios/agudos
    vv = hp(vv, 90)
    vv = shelf(vv, 220, -4.5, "low")
    vv = peq(vv, 1200, 6.0, 0.7)
    vv = peq(vv, 3000, 6.0, 0.8)
    vv = shelf(vv, 6500, 4.0, "high")
voz = np.zeros((2, N)); place(voz, vv[: N - ns(OFF)], OFF)

# ---------------------------------------------------------------- piano (aditivo, com inarmonicidade e martelo)
def piano(f, vel=0.6, dur=3.5):
    t = tt(dur)
    y = np.zeros_like(t)
    B = 0.0004 * (f / 260) ** 0.5
    K = int(min(16, 9000 / f))
    for k in range(1, K + 1):
        fk = k * f * np.sqrt(1 + B * k * k)
        ak = (1 / k ** 1.15) * (0.6 + 0.4 * vel) ** (k * 0.3)
        tau = 2.6 * (220 / f) ** 0.45 / (1 + 0.35 * (k - 1))
        det = 1 + r.normal(0, 0.0004)
        y += ak * (np.exp(-t / tau) * 0.75 + np.exp(-t / (tau * 4)) * 0.25) * np.sin(2 * np.pi * fk * det * t + r.uniform(0, 6.28))
    y += lp(r.standard_normal(len(t)), 1800) * np.exp(-t / 0.004) * 0.08 * vel
    y = lp(y, 2500 + 4000 * vel)
    return fades(y * vel, 0.002, 0.25)

mus = np.zeros((2, N))
beat = 60 / 72
# lá menor: Am - F - C - G (2 compassos cada); termina de novo em Am (loop)
prog = [(57, [57, 64, 69, 72]), (53, [53, 60, 65, 69]), (48, [55, 60, 64, 67]), (55, [55, 62, 67, 71])]
arp = [0, 1, 2, 3, 2, 1, 2, 1]
mel = {  # nota da melodia por compasso (bem esparsa)
    0: [(0, 76, 2), (2, 74, 2)], 1: [(0, 72, 4)], 2: [(0, 72, 2), (2, 69, 2)], 3: [(0, 69, 4)],
    4: [(0, 72, 2), (2, 71, 2)], 5: [(0, 67, 4)], 6: [(0, 74, 2), (2, 72, 2)], 7: [(0, 71, 4)],
    8: [(0, 76, 2), (2, 77, 1), (3, 76, 1)], 9: [(0, 79, 3)],
}
bar = 4 * beat
nbars = int(np.ceil(DUR / bar)) + 1
for b in range(nbars):
    t0 = b * bar
    if t0 >= DUR:
        break
    root, ch = prog[(b // 2) % 4]
    grow = np.clip((t0 - 20) / 8, 0, 1)  # cresce devagar no final
    place(mus, pan(piano(m2f(root - 12), 0.45 + 0.15 * grow, 4.5), -0.25), t0)
    for i, a in enumerate(arp):
        place(mus, pan(piano(m2f(ch[a]), 0.28 + 0.12 * grow, 2.5), (a - 1.5) * 0.15), t0 + i * beat / 2)
    for (bt, n, ln) in mel.get(b, []):
        place(mus, pan(piano(m2f(n), 0.42 + 0.18 * grow, 3.0), 0.15), t0 + bt * beat)
    if grow > 0:  # cordas bem suaves só no final
        place(mus, pad([m2f(n) for n in ch[1:]], bar * 0.98, 0.05 * grow, r, att=1.2, rel=1.0, warm=700), t0)

# ---------------------------------------------------------------- vento leve só na noite (único efeito)
fx = np.zeros((2, N))
a, b = 19.15, 26.2
n = ns(b - a)
wind = lp(colored(n, r, 1.0), 900) * (0.6 + 0.4 * smooth_noise(n, r, 0.4))
env = np.minimum(1, np.minimum(np.arange(n) / ns(0.8), (n - np.arange(n)) / ns(0.6)))
place(fx, np.stack([wind * env, np.roll(wind, 300) * env]), a)

# ---------------------------------------------------------------- mixagem
envv = np.convolve(np.abs(voz[0]), np.ones(int(SR * 0.12)) / int(SR * 0.12), mode="same")
duck = np.where(envv > 0.01, dbg(-9), 1.0)
duck = np.convolve(duck, np.ones(int(SR * 0.3)) / int(SR * 0.3), mode="same")
rms = lambda x: float(np.sqrt(np.mean(x ** 2)) + 1e-9)
vr = rms(voz[0][envv > 0.01])
mus *= (vr / rms(mus)) * dbg(-25)
# o piano respira mais no começo do loop (sem voz nos primeiros 0,4 s) e cresce no fim
mus *= duck[None, :]
fx *= (vr / rms(fx[:, np.abs(fx[0]) > 1e-5])) * dbg(-30)
mix = voz + mus + fx
mix *= 0.9 / max(np.max(np.abs(mix)), 1e-6)
mix = np.stack([fades(mix[0], 0.002, 0.004), fades(mix[1], 0.002, 0.004)])
out = os.path.join(BASE, "audio-final", f"nome-{LANG}", "mix.wav")
write_wav(out, mix, 16)
print(out, mix.shape[1] / SR)
