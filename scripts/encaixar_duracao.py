# Encurta pausas e acelera a voz até caber numa duração. A maior pausa (ex.: [long pause]) vira PAUSA_DRAMA s.
# Uso: python3 scripts/encaixar_duracao.py <entrada.wav> <saida.wav> <duracao_alvo_s> [pausa_max=0.3] [pausa_drama=1.0]
import sys, subprocess, numpy as np
sys.path.insert(0, __file__.rsplit("/", 2)[0] + "/audio")
from dsp import read_wav, write_wav, SR, fades
src, dst, alvo = sys.argv[1], sys.argv[2], float(sys.argv[3])
pmax = float(sys.argv[4]) if len(sys.argv) > 4 else 0.3
pdrama = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
x, _ = read_wav(src); x = x[0]
hop = int(0.01 * SR)
e = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)])
lim = 10 ** (float(__import__("os").environ.get("SIL_DB", "-40")) / 20)
sil = e < lim
# trechos de silêncio (em blocos de 10 ms)
runs, i = [], 0
while i < len(sil):
    if sil[i]:
        j = i
        while j < len(sil) and sil[j]: j += 1
        runs.append((i, j)); i = j
    else: i += 1
runs = [(a, b) for a, b in runs if (b - a) * 0.01 >= 0.12 and a > 0]
drama = max(runs[:-1], key=lambda r: r[1] - r[0]) if len(runs) > 1 else None
pec, last = [], 0
for a, b in runs:
    dur = (b - a) * 0.01
    keep = pdrama if (a, b) == drama else min(dur, pmax)
    if b >= len(sil) - 1: keep = 0.05  # silêncio do final
    cut_a = a * hop + int(keep / 2 * SR); cut_b = b * hop - int(keep / 2 * SR)
    pec.append(x[last:cut_a]); last = cut_b
pec.append(x[last:])
y = np.concatenate([fades(p, 0.003, 0.003) for p in pec if len(p) > 0])
tmp = dst + ".tmp.wav"; write_wav(tmp, y, 16)
d1 = len(y) / SR
# a pausa dramática não deve encolher: acelera só o resto
fator = (d1 - pdrama) / (alvo - pdrama) if d1 > alvo else 1.0
print(f"sem pausas longas: {d1:.2f}s; acelerando {fator:.3f}x; pausa dramática em {drama[0]*0.01 if drama else '-'}s")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", tmp, "-af", f"atempo={fator:.4f}", "-ar", str(SR), dst], check=True)
subprocess.run(["rm", "-f", tmp])
z, _ = read_wav(dst); print(f"final: {z.shape[1]/SR:.2f}s")
