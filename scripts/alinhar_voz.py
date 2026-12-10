# Encaixa cada frase de uma voz nova (outra língua) no início da frase correspondente do vídeo original.
# Primeiras palavras podem ser dadas pelo tempo na voz original (ex.: 14.42). ENTRADA=<wav> troca o voz-orig.wav.
# Uso: python3 scripts/alinhar_voz.py <pasta audio-final/x> "<1ª palavra de cada frase separadas por |>" "<inícios no vídeo, s, separados por ,>" [duração]
# Entrada: <pasta>/voz-orig.wav + words-orig.json. Saída: <pasta>/voz.wav (já no tempo do vídeo) + words.json (tempo do vídeo).
import json, os, sys, numpy as np
sys.path.insert(0, __file__.rsplit("/", 2)[0] + "/audio")
from dsp import read_wav, write_wav, SR, fades
pasta, primeiras, inicios = sys.argv[1], sys.argv[2].split("|"), [float(x) for x in sys.argv[3].split(",")]
DUR = float(sys.argv[4]) if len(sys.argv) > 4 else 30.0
W = json.load(open(f"{pasta}/words-orig.json"))
idx, k = [], 0
for sw in primeiras:
    if "@" in sw or sw.replace(".", "").isdigit():  # pelo tempo: a palavra que começa mais perto desse instante
        tm = float(sw.split("@")[-1]); k = min(range(len(W)), key=lambda j: abs(W[j][1] - tm))
    else:
        while W[k][0] != sw: k += 1
    idx.append(k); k += 1
idx.append(len(W))
x, _ = read_wav(f"{pasta}/" + os.environ.get("ENTRADA", "voz-orig.wav")); x = x[0]
N = int(DUR * SR); out = np.zeros(N); WO = []; fim_ant = 0
for i in range(len(idx) - 1):
    a, b = idx[i], idx[i + 1]
    t0 = max(0.0, W[a][1] - 0.06)
    t1 = (W[b - 1][2] + W[b][1]) / 2 if b < len(W) else len(x) / SR
    seg = fades(x[int(t0 * SR):int(t1 * SR)], 0.01, 0.04)
    shift = max(inicios[i], fim_ant + float(os.environ.get("GAP", "0.18"))) - W[a][1]
    p = int((t0 + shift) * SR); n = min(len(seg), N - p); out[p:p + n] += seg[:n]
    for j in range(a, b): WO.append([W[j][0], round(W[j][1] + shift, 3), round(W[j][2] + shift, 3)])
    fim_ant = W[b - 1][2] + shift
    print(f"frase {i+1}: '{W[a][0]}…' {W[a][1]+shift:.2f}s → {fim_ant:.2f}s")
assert fim_ant < DUR - 0.05, "a última frase passou do fim do vídeo"
write_wav(f"{pasta}/voz.wav", out, 16)
json.dump(WO, open(f"{pasta}/words.json", "w"), ensure_ascii=False)
