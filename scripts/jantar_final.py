# Etapa SEPARADA do "Jantar": vídeo 3D limpo -> tela dividida no final + legenda palavra por palavra + som.
# Uso: python3 scripts/jantar_final.py <limpo.mp4> <de|pt> <saida.mp4>
import json, os, subprocess, sys

limpo, lang, saida = sys.argv[1:4]
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_C = json.load(open(f"{BASE}/audio-final/jantar-{lang}/cena.json"))
SPLIT, DUR, FREEZE = _C["split"], _C["dur"], 0.8
OPT1, OLEN = DUR, DUR - SPLIT
W = json.load(open(f"{BASE}/audio-final/jantar-{lang}/words.json"))
mix = f"{BASE}/audio-final/jantar-{lang}/mix.wav"
tmp = os.path.splitext(saida)[0]

def ts(t):
    t = max(0.0, t); return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"

# grupos de até 3 palavras (quebra na pontuação); palavra falada em AMARELO, o resto branco
grupos, cur = [], []
for i, w in enumerate(W):
    cur.append(w)
    if w[0][-1] in ".,:!?…" or len(cur) >= 3 or i == len(W) - 1:
        grupos.append(cur); cur = []
ev = []
for gi, g in enumerate(grupos):
    fim_g = grupos[gi + 1][0][1] - 0.02 if gi < len(grupos) - 1 else DUR
    fim_g = min(fim_g, g[-1][2] + 0.7)
    for wi, (w, a, b) in enumerate(g):
        a0 = a - 0.04
        b0 = g[wi + 1][1] - 0.04 if wi < len(g) - 1 else fim_g
        txt = " ".join((r"{\c&H0028D8FF&}" + x + r"{\c&H00FFFFFF&}") if j == wi else x for j, (x, _, _) in enumerate(g))
        ev.append(f"Dialogue: 0,{ts(a0)},{ts(b0)},Leg,,0,0,0,,{{\\an8\\pos(540,1400)}}{txt}")
# números grandes da tela dividida (ficam até o fim)
for n, x in [("1", 270), ("2", 810)]:
    ev.append(f"Dialogue: 1,{ts(SPLIT)},{ts(DUR)},Num,,0,0,0,,{{\\an8\\pos({x},170)\\fad(150,0)\\t(0,180,\\fscx125\\fscy125)\\t(180,360,\\fscx100\\fscy100)}}{n}")

ass = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Leg,DejaVu Sans,84,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,7,3,8,60,60,0,1
Style: Num,DejaVu Sans,300,&H0028D8FF,&H00FFFFFF,&H00000000,&H90000000,-1,0,0,0,100,100,0,0,1,14,6,8,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(ev) + "\n"
open(tmp + ".ass", "w").write(ass)

o2 = OPT1 + OLEN
fc = (
    f"[0:v]trim=0:{SPLIT},setpts=PTS-STARTPTS[main];"
    f"[0:v]trim={OPT1}:{OPT1 + OLEN - FREEZE},setpts=PTS-STARTPTS,crop=540:1920:270:0[o1];"
    f"[0:v]trim={o2}:{o2 + OLEN - FREEZE},setpts=PTS-STARTPTS,crop=540:1920:270:0[o2];"
    f"[o1][o2]hstack=2,drawbox=x=536:y=0:w=8:h=1920:color=white@0.9:t=fill,tpad=stop_mode=clone:stop_duration={FREEZE}[split];"
    f"[main][split]concat=n=2:v=1:a=0,trim=0:{DUR},ass={tmp}.ass[v]"
)
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", limpo, "-i", mix, "-filter_complex", fc, "-map", "[v]", "-map", "1:a:0",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30",
                "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-t", str(DUR), saida], check=True)
os.remove(tmp + ".ass")
print("ok:", saida)
