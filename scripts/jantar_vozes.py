# Monta a voz final do "Jantar" em velocidade NORMAL: narração crua + falas dos personagens com voz própria.
# Só encurta pausas longas (máx 0,4 s); a pausa antes da virada fica com 1,0 s.
# Saída por língua: voz.wav, words.json (tempo do vídeo), cena.json (âncoras novo->antigo, duração, início da tela dividida)
import json, os, sys, numpy as np
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE + "/audio")
from dsp import read_wav, write_wav, SR, fades

OFF, GAPMAX, DRAMA, HOLD = 0.3, 0.26, 1.0, 0.8
OLD = [0.00, 2.36, 3.56, 4.86, 5.96, 8.12, 9.14, 11.68, 12.86, 13.90, 15.04, 16.68, 18.38, 19.84, 21.48, 22.88, 23.66, 24.36, 24.84, 25.76, 26.44, 28.06, 30.08, 31.06, 32.62, 34.40, 35.18, 35.98, 36.74, 38.46, 39.36, 40.94, 43.16]
CFG = {
    "de": dict(raw=[0.00, 3.16, 4.66, 6.30, 7.72, 10.72, 12.08, 15.28, 16.88, 18.18, 19.68, 21.86, 23.94, 25.80, 27.84, 29.48, 30.88, 31.92, 32.52, 33.70, 34.80, 36.70, 39.30, 40.60, 43.10, 45.66, 46.76, 47.78, 48.88, 51.04, 52.36, 54.36, 57.32],
               quotes=[(15.28, 16.50, "garcom", ["Schon", "entschieden,", "meine", "Dame?"]),
                       (27.84, 29.48, "esposa", ["Auuu…", "Bauchschmerzen!", "Bestell", "schon", "mal", "für", "mich."]),
                       (40.60, 41.62, "moca", ["Da", "ist", "niemand", "drin."])],
               drama=41.62, fix={"5": "Fünf", "Minuten,": "Minuten.", "10.": "Zehn.", "ihres": "Ihres", "1.": "Eins:", "2.": "Zwei:"}),
    "pt": dict(raw=[0.00, 2.86, 4.08, 6.38, 7.94, 11.14, 12.42, 15.46, 16.82, 18.78, 19.96, 22.04, 24.02, 25.62, 27.58, 29.32, 30.40, 31.70, 32.62, 33.82, 34.92, 37.16, 39.76, 40.96, 43.90, 46.10, 47.42, 48.58, 50.10, 52.12, 54.58, 57.42, 61.44],
               quotes=[(15.46, 16.64, "garcom", ["Já", "decidiu,", "moça?"]),
                       (27.58, 29.32, "esposa", ["Aiii…", "Dor", "de", "barriga!", "Pede", "pra", "mim."]),
                       (40.96, 42.18, "moca", ["Não", "tem", "ninguém", "aí."])],
               drama=42.18, fix={"5": "Cinco", "minutos,": "minutos.", "10,": "Dez.", "1.": "Um:", "2.": "Dois:"}),
}
# começo da 1ª palavra falada em cada fala de personagem (tempos do ElevenLabs) e as palavras com tempo
CLIP = {"de": {"garcom": [0.24, 0.48, 1.12, 1.44], "esposa": [1.52, 2.56, 4.347, 4.56, 4.72, 4.88, 5.04], "moca": [0.16, 0.32, 0.56, 0.96]},
        "pt": {"garcom": [0.24, 0.40, 0.96], "esposa": [0.88, 1.84, 2.08, 2.293, 3.60, 3.84, 4.00], "moca": [0.24, 0.40, 0.68, 1.16]}}

for lang, c in CFG.items():
    W = json.load(open(f"{BASE}/audio-final/jantar-{lang}/narr-words.json"))
    x, _ = read_wav(f"{BASE}/audio-final/jantar-{lang}/narr.wav"); x = x[0]
    # sequência de itens: palavras da narração (fora das falas) e falas dos personagens
    items = []
    qs = sorted(c["quotes"])
    qi = 0
    for w, a, b in W:
        if qi < len(qs) and a >= qs[qi][0] - 0.01:
            if a <= qs[qi][1] + 0.01:
                if not items or items[-1][0] != "clip" or items[-1][1] != qs[qi]:
                    items.append(("clip", qs[qi]))
                continue
            qi += 1
        items.append(("w", (c["fix"].get(w, w), a, b)))
    out, words, mp = [], [], []   # mp: (tempo cru, tempo novo) pra mapear as âncoras
    cur = OFF; prev_end_raw = None
    def put(seg):
        global cur
        out.append((cur, seg)); cur += len(seg) / SR
    for k, it in enumerate(items):
        if it[0] == "w":
            w, a, b = it[1]
            if prev_end_raw is not None:
                gap = a - prev_end_raw
                keep = DRAMA if abs(prev_end_raw - c["drama"]) < 0.05 or (k > 0 and items[k - 1][0] == "clip" and items[k - 1][1][2] == "moca") else min(gap, GAPMAX)
                cur += max(0.0, keep) if gap > 0 else 0
            mp.append((a, cur))
            seg = x[int(a * SR):int(b * SR)]
            words.append([w, round(cur, 3), round(cur + (b - a), 3)])
            put(fades(seg, 0.004, 0.006)); prev_end_raw = b
        else:
            q0, q1, who, qw = it[1]
            cur += 0.15
            mp.append((q0, cur))
            y, _ = read_wav(f"{BASE}/audio-final/jantar-vozes/{who}-{lang}.wav"); y = y[0]
            st = CLIP[lang][who]; t0 = max(0, st[0] - 0.05)
            y = y[int(t0 * SR):]
            for j, ww in enumerate(qw):
                a = st[j] - t0; b = (st[j + 1] - t0 - 0.04) if j < len(st) - 1 else len(y) / SR - 0.05
                words.append([ww, round(cur + a, 3), round(cur + b, 3)])
            put(fades(y, 0.004, 0.02)); prev_end_raw = q1
            if who != "moca": cur += 0.05
    dur = round(cur + HOLD, 2)
    buf = np.zeros(int(dur * SR) + 10)
    for t, s in out: p = int(t * SR); buf[p:p + len(s)] += s
    write_wav(f"{BASE}/audio-final/jantar-{lang}/voz.wav", buf, 16)
    json.dump(words, open(f"{BASE}/audio-final/jantar-{lang}/words.json", "w"), ensure_ascii=False)
    rt, nt = zip(*mp)
    new = [float(np.interp(r, rt, nt)) for r in c["raw"]]
    anch = [[0.0, 0.0]] + [[round(n, 3), round(o + 0.3, 3)] for n, o in zip(new, OLD)][1:] + [[dur, 45.0]]
    split = new[30]  # "Eins" / "Um"
    json.dump({"dur": dur, "split": round(split, 3), "anch": anch}, open(f"{BASE}/audio-final/jantar-{lang}/cena.json", "w"))
    print(lang, "duração", dur, "tela dividida em", round(split, 2))
