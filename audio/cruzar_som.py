# Som do short "Cruzou com alguém" (10/12): voz (Leandro, EQ forte) + piano e cordas misteriosos + cidade ao fundo.
# Regras do usuário: um efeito sonoro por vez, música baixa sob a voz, voz limpa.
# LOOP: tudo que passa do fim volta no começo (dobra a cauda); a nota final (lá) continua no começo.
# Uso: python3 cruzar_som.py -> ../audio-final/cruzar-pt/mix.wav (48 kHz, 55,9 s)
import os
import numpy as np
from dsp import SR, ns, tt, rng, lp, hp, bp, fades, place, write_wav, read_wav, dbg, pan, peq, shelf, colored, smooth_noise
from instruments import m2f, pad
import sfx_gen as G

AQUI = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(AQUI, "..", "audio-final", "cruzar-pt")
DUR = 55.9
N = ns(DUR)
M = ns(4.0)          # cauda que dobra pro começo
NT = N + M
r = rng(23)
T = np.arange(NT) / SR

def env(points, n=NT):
    """curva por pontos (t, valor), periódica no loop"""
    xs, ys = zip(*points)
    return np.interp(np.arange(n) / SR, xs, ys)

def loop_bed(make):
    """fundo contínuo que emenda: gera N+1 s e cruza o fim com o começo"""
    x = make(N + ns(1.0))
    m = ns(1.0); w = np.linspace(0, 1, m)
    y = x[..., :N].copy()
    y[..., :m] = x[..., :m] * w + x[..., N:N + m] * (1 - w)
    out = np.zeros(x.shape[:-1] + (NT,)); out[..., :N] = y
    return out

# ---------------------------------------------------------------- voz
v, _ = read_wav(os.path.join(D, "voz.wav"))
vv = hp(v[0], 90)
vv = shelf(vv, 220, -4.5, "low")
vv = peq(vv, 1200, 6.0, 0.7)
vv = peq(vv, 3000, 6.0, 0.8)
vv = shelf(vv, 6500, 4.0, "high")
voz = np.zeros((2, NT)); place(voz, vv, 0.0)

# ---------------------------------------------------------------- música: ré menor, 66 bpm
def piano(f, vel=0.6, dur=3.5):
    t = tt(dur); y = np.zeros_like(t)
    B = 0.0004 * (f / 260) ** 0.5
    for k in range(1, int(min(16, 9000 / f)) + 1):
        fk = k * f * np.sqrt(1 + B * k * k)
        ak = (1 / k ** 1.15) * (0.6 + 0.4 * vel) ** (k * 0.3)
        tau = 2.6 * (220 / f) ** 0.45 / (1 + 0.35 * (k - 1))
        y += ak * (np.exp(-t / tau) * 0.75 + np.exp(-t / (tau * 4)) * 0.25) * np.sin(2 * np.pi * fk * (1 + r.normal(0, 0.0004)) * t + r.uniform(0, 6.28))
    y += lp(r.standard_normal(len(t)), 1800) * np.exp(-t / 0.004) * 0.08 * vel
    return fades(lp(y * vel, 2500 + 4000 * vel), 0.002, 0.25)

mus = np.zeros((2, NT))
beat = 60 / 66; bar = 4 * beat
END = 52.4                                     # daqui em diante: acorde suspenso, sem resolver
prog = [(50, [50, 57, 62, 65]), (46, [46, 53, 58, 62]), (41, [53, 57, 60, 65]), (48, [48, 55, 60, 64])]   # Dm Bb F C
arp = [0, 2, 1, 3, 2, 1]
grow = lambda t0: float(np.clip((t0 - 30) / 16, 0, 1))
b = 0
while b * bar < END - 0.2:
    t0 = b * bar
    root, ch = prog[(b // 2) % 4]
    g = grow(t0)
    place(mus, pan(piano(m2f(root - 12), 0.4 + 0.15 * g, 4.5), -0.25), t0)
    for i, a in enumerate(arp):
        tn = t0 + 0.3 + i * beat * 0.62
        if tn < END: place(mus, pan(piano(m2f(ch[a] + 12), 0.24 + 0.1 * g, 2.6), (a - 1.5) * 0.2), tn)
    if t0 >= 20:   # cordas entram devagar e crescem na reflexão
        place(mus, pad([m2f(n) for n in ch[1:]], min(bar, END - t0) * 0.98, 0.03 + 0.06 * g, r, att=1.4, rel=1.2, warm=750), t0)
    b += 1
# melodia bem esparsa só na reflexão (34-44 s) e no silêncio da virada
for tn, n in [(34.4, 74), (36.9, 72), (38.4, 77), (40.0, 76), (42.7, 74), (45.0, 69), (46.0, 72)]:
    place(mus, pan(piano(m2f(n), 0.38, 3.5), 0.15), tn)
# fim: Sib com nona e sétima maior, em aberto; o "lá" agudo segura e atravessa o corte
place(mus, pan(piano(m2f(34), 0.45, 5), -0.2), END)
for i, n in enumerate([46, 53, 57, 60, 62]):
    place(mus, pan(piano(m2f(n + 12), 0.3, 4.5), (i - 2) * 0.2), END + 0.15 + i * 0.22)
place(mus, pad([m2f(46), m2f(53), m2f(60), m2f(62)], DUR - END + 1.0, 0.07, r, att=1.0, rel=1.5, warm=700), END)
held = pad([m2f(69), m2f(81)], 8.0, 0.16, r, att=2.5, rel=2.0, warm=1100)       # 50,4 s até 2,5 s do começo seguinte
place(mus, held, DUR - 5.5)

# ---------------------------------------------------------------- cidade (fundo, emenda no loop)
def city(n):
    rr = rng(5)
    rumble = lp(colored(n, rr, 1.0), 500) * (0.7 + 0.3 * smooth_noise(n, rr, 0.15))
    hiss = bp(colored(n, rr, 0.5), 800, 3000) * 0.25
    out = np.stack([rumble + hiss, np.roll(rumble, 700) + np.roll(hiss, 300)])
    dur = n / SR
    for k in range(6):   # murmúrio de gente longe
        base, sc = (rr.uniform(100, 140), 1.0) if k % 2 else (rr.uniform(180, 230), 1.15)
        y = G.babble(dur, rr, base, sc, rr.uniform(3.8, 4.6), rr.uniform(0.5, 0.75), fmax=3200)
        out += pan(lp(y, 2600, 1) * rr.uniform(0.3, 0.6), rr.uniform(-0.8, 0.8))[:, :n]
    return out
cb = loop_bed(city)
cmuf = np.stack([lp(cb[0], 520), lp(cb[1], 520)])
SH = [(0, 1), (6.5, 1), (6.6, 0), (8.4, 0), (8.5, 1), (17.45, 1), (17.6, 0), (20.6, 0), (20.75, 1), (28.4, 1), (28.6, 0),
      (34.1, 0), (34.4, 1), (44.3, 1), (45.3, 0), (47.0, 0), (48.5, 0.35), (52.2, 0.35), (53.0, 1), (DUR, 1), (NT / SR, 1)]
k_city = env(SH)
golden = env([(0, 0), (34.0, 0), (34.4, 1), (46.4, 1), (46.5, 0), (NT / SR, 0)])
amb = (cb * (1 - golden) + cmuf * golden * 1.6) * k_city
# metrô (6,6-8,4): ronco do túnel; ônibus (17,55-20,65): motor; shopping (28,5-34,25): salão
def seg_env(a, b, fi=0.12, fo=0.15):
    return env([(0, 0), (a - fi, 0), (a, 1), (b, 1), (b + fo, 0), (NT / SR, 0)])
tun = lp(colored(NT, r, 1.2), 300) * 1.4
eng = (np.sin(2 * np.pi * 42 * T) * 0.5 + np.sin(2 * np.pi * 84 * T) * 0.25) * (0.8 + 0.2 * smooth_noise(NT, r, 0.5)) + lp(colored(NT, r, 1.0), 350) * 0.8
mall_m = sum(pan(lp(G.babble(DUR + 4, r, r.uniform(110, 230), 1.05, 4.2, 0.7, fmax=3000), 2200, 1), r.uniform(-0.7, 0.7))[:, :NT] for _ in range(5))
mall_m = mall_m + 0.5 * np.roll(mall_m, ns(0.09), axis=1) + 0.3 * np.roll(mall_m, ns(0.21), axis=1)
amb += pan(tun, 0) * seg_env(6.6, 8.4) + pan(eng, 0) * seg_env(17.55, 20.65) * 0.8 + mall_m * seg_env(28.5, 34.25) * 0.8

# ---------------------------------------------------------------- efeitos (um por vez)
fx = np.zeros((2, NT))
# passos dele em câmera lenta (planos 1, 2 e 19): um passo a cada meia volta da caminhada, no tempo do loop
v_slow = 0.95 * 0.45
for kk in range(-12, 12):
    tt_ = (kk * 0.5 + 0.25) * 1.25 / v_slow
    if -3.5 <= tt_ <= 6.5:
        place(fx, pan(lp(G.stroll_step(r, 0.3), 2200) * 0.5, 0.1), tt_ % DUR)
place(fx, pan(G.whoosh(2.0, r, peak=0.75, f_lo=120, f_hi=900, width=1.2, tail=0.5, air=0.08), 0.3), 6.75)           # metrô passando
place(fx, pan(bp(r.standard_normal(ns(0.25)), 300, 2500) * np.exp(-tt(0.25) / 0.05) * 0.5, 0), 14.33)            # ombro esbarrando
hs = hp(r.standard_normal(ns(0.9)), 1800) * np.minimum(1, tt(0.9) / 0.03) * np.exp(-tt(0.9) / 0.35)
place(fx, pan(hs * 0.45, -0.3), 17.62); place(fx, pan(G.push_thump(r) * 0.6, -0.3), 17.62)                                                     # porta do ônibus fechando

# ---------------------------------------------------------------- mixagem
rms = lambda x: float(np.sqrt(np.mean(x ** 2)) + 1e-9)
envv = np.convolve(np.abs(voz[0]), np.ones(ns(0.12)) / ns(0.12), mode="same")
vr = rms(voz[0][envv > 0.01])
duck = np.convolve(np.where(envv > 0.01, dbg(-8), 1.0), np.ones(ns(0.35)) / ns(0.35), mode="same")
mlev = env([(0, dbg(-23)), (2.5, dbg(-25)), (30, dbg(-23)), (44.3, dbg(-19)), (45.0, dbg(-13)), (46.4, dbg(-14)), (47.2, dbg(-19)), (52, dbg(-17)), (DUR, dbg(-15)), (NT / SR, dbg(-15))])
mus *= (vr / rms(mus[:, : N])) * mlev * duck[None, :]
amb *= (vr / rms(amb[:, ns(0.5):ns(6)])) * dbg(-27)
fx *= (vr / rms(fx[:, np.abs(fx[0]) > 1e-4])) * dbg(-22)
mix = voz + mus + amb + fx
# dobra a cauda: o que passa do fim continua no começo
out = mix[:, :N].copy()
out[:, :M] += (mus + fx)[:, N:N + M]
out *= 0.9 / max(np.max(np.abs(out)), 1e-6)
write_wav(os.path.join(D, "mix.wav"), out, 16)
print("ok", out.shape[1] / SR, "s")
