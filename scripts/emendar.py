# Troca trechos de um vídeo por trechos re-renderizados (quadros exatos).
# Uso: python3 scripts/emendar.py <base.mp4> <saida.mp4> <ini-fim:trecho.mp4> [<ini-fim:trecho.mp4> ...]
import subprocess, sys
base, saida, *pecas = sys.argv[1:]
pecas = sorted(((int(p.split(":")[0].split("-")[0]), int(p.split(":")[0].split("-")[1]), p.split(":", 1)[1]) for p in pecas))
ins, fc, lab, cur = ["-i", base], [], [], 0
for k, (a, b, f) in enumerate(pecas, start=1):
    ins += ["-i", f]
    fc.append(f"[0:v]trim=start_frame={cur}:end_frame={a},setpts=PTS-STARTPTS[b{k}]"); lab.append(f"[b{k}]")
    fc.append(f"[{k}:v]setpts=PTS-STARTPTS[p{k}]"); lab.append(f"[p{k}]")
    cur = b + 1
fc.append(f"[0:v]trim=start_frame={cur},setpts=PTS-STARTPTS[fim]"); lab.append("[fim]")
fc.append("".join(lab) + f"concat=n={len(lab)}:v=1:a=0[v]")
subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(fc), "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-r", "30", saida], check=True)
print("ok", saida)
