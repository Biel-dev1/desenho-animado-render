# Voz final do "Cruzar" (10/12): alonga 3 pausas (antes de "e nem percebeu", antes de "E você também" e o silêncio
# da virada) e corta logo depois de "provavelmente" pro loop. Saída: audio-final/cruzar-pt/voz.wav + words.json.
import json, os, sys
import numpy as np
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE + "/audio")
from dsp import read_wav, write_wav, SR
D = BASE + "/audio-final/cruzar-pt/"
x, _ = read_wav(D + "narr.wav"); x = x[0]
W = json.load(open(BASE + "/out/trc/audio-final__cruzar-pt__narr.wav.json"))
W[0][0] = "…você"; W[-1][0] = "provavelmente…"
INS = [(4.62, 0.30), (43.40, 0.45), (44.62, 0.85)]   # (onde, quanto em s) — dentro das pausas medidas
FIM = 54.06                                           # logo depois do "provavelmente" (voz some em 54,02)
out, prev = [], 0
for at, d in INS:
    i = int(at * SR); out += [x[prev:i], np.zeros(int(d * SR))]; prev = i
out.append(x[prev:int(FIM * SR)])
y = np.concatenate(out)
n = int(0.03 * SR); y[-n:] *= np.linspace(1, 0, n)
write_wav(D + "voz.wav", y[None, :], 16)
def nt(t): return t + sum(d for at, d in INS if t >= at)
WW = [[w, round(nt(a), 3), round(nt(b), 3)] for w, a, b in W]
json.dump(WW, open(D + "words.json", "w"), ensure_ascii=False)
print("voz", len(y) / SR, "s; última palavra", WW[-1])
