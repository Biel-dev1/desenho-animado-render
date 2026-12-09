// "Du warst einmal der jüngste Mensch der Welt" — short de ~30 s em 3D, versões DE e PT, com loop no final.
// Três lugares num mundo só: berçário (origem), praça (x + 1000) e o globo no espaço (x + 2000).
// Toda a coreografia está no tempo da narração ALEMÃ (s). A versão PT é esticada pelas âncoras ANCH_PT.
import * as THREE from "three";
import { Char, toon, Face } from "../dumont3d/chars";
import { NOINK } from "../pisa/ink";
import { Baby, crown, sparkles, burst, crib, CRIB_TOP } from "./baby";

export const FPS = 30;
export type Lang = "de" | "pt";
// [tempo na voz PT, tempo na coreografia (voz DE)]
const ANCH_PT: [number, number][] = [
  [0, 0], [3.36, 3.12], [6.35, 5.44], [7.24, 6.0], [10.4, 8.96], [13.31, 11.84], [14.36, 13.28], [16.08, 15.2],
  [17.84, 16.96], [19.24, 17.8], [20.52, 19.44], [21.52, 20.72], [22.44, 21.8], [23.68, 23.28], [26.43, 25.72],
  [27.52, 27.23], [30.2, 29.7],
];
export const DUR: Record<Lang, number> = { de: 29.7, pt: 30.2 };
export const TOTALS: Record<Lang, number> = { de: Math.round(DUR.de * FPS), pt: Math.round(DUR.pt * FPS) };
const interp = (x: number, A: [number, number][], i: 0 | 1) => {
  const j = 1 - i;
  if (x <= A[0][i]) return A[0][j];
  for (let k = 0; k < A.length - 1; k++) if (x <= A[k + 1][i]) { const u = (x - A[k][i]) / (A[k + 1][i] - A[k][i]); return A[k][j] + u * (A[k + 1][j] - A[k][j]); }
  return A[A.length - 1][j] + (x - A[A.length - 1][i]);
};
/** quadro do vídeo → tempo da coreografia (s) */
export const storyT = (f: number, lang: Lang) => {
  const t = f / FPS;
  if (lang === "de") return Math.min(t, DUR.de);
  return Math.min(interp(t, ANCH_PT, 0), DUR.de);
};
/** tempo da coreografia → tempo no vídeo (s), pra flashes e som */
export const videoT = (ts: number, lang: Lang) => (lang === "de" ? ts : interp(ts, ANCH_PT, 1));

// batidas (tempo da coreografia = voz DE)
export const T = {
  todos: 3.12, geboren: 6.0, alle: 8.96, stell: 11.84, sekunde: 13.28, anderes: 15.2, doch: 16.96, nasce: 17.8,
  platz: 19.44, uber: 19.9, natur: 20.72, winzig: 21.8, irgendwo: 23.28, naechste: 25.72, deshalb: 27.23, end: 29.7,
};
export type Shot = { id: number; a: number; b: number; place: "ward" | "plaza" | "globe" };
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: T.todos, place: "ward" },
  { id: 2, a: T.todos, b: 5.44, place: "ward" },
  { id: 3, a: 5.44, b: T.stell, place: "plaza" },
  { id: 4, a: T.stell, b: T.doch, place: "ward" },
  { id: 5, a: T.doch, b: T.natur, place: "ward" },
  { id: 6, a: T.natur, b: T.irgendwo, place: "ward" },
  { id: 7, a: T.irgendwo, b: T.deshalb, place: "globe" },
  { id: 8, a: T.deshalb, b: 99, place: "ward" },
];
export const shotAt = (t: number) => SHOTS.find((s) => t >= s.a && t < s.b) ?? SHOTS[SHOTS.length - 1];
/** flashes brancos (tempo da coreografia) nas trocas de lugar */
export const FLASH_T = [5.44, T.stell, T.irgendwo, T.deshalb];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const eo = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** estica com mola: passa um pouco do ponto e volta */
const pop = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return u <= 0 ? 0 : 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };
const PX = 1000, GX = 2000;

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep?: [number, number]) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
};
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, o: { cast?: boolean; noink?: boolean } = {}) => {
  const x = new THREE.Mesh(g, m); x.position.copy(pos); x.castShadow = o.cast ?? false; x.receiveShadow = true;
  if (o.noink) x.layers.set(NOINK);
  return x;
};
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const toonTex = (map: THREE.Texture) => new THREE.MeshToonMaterial({ map, gradientMap: (toon("#fff") as THREE.MeshToonMaterial).gradientMap });

// ------------------------------------------------------------------ relógio de parede
const clockFace = canvasTex(512, 512, (g) => {
  g.fillStyle = "#fffdf6"; g.beginPath(); g.arc(256, 256, 250, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2a2230";
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0, r1 = big ? 196 : 214;
    g.save(); g.translate(256, 256); g.rotate(a); g.fillRect(big ? -7 : -3, -232, big ? 14 : 6, 232 - r1); g.restore();
  }
  g.font = "800 62px Helvetica, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  for (let h = 1; h <= 12; h++) { const a = (h / 12) * Math.PI * 2; g.fillText(String(h), 256 + Math.sin(a) * 152, 256 - Math.cos(a) * 152); }
});
const makeClock = () => {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.12, 48), toon("#e0663b")); rim.rotation.x = Math.PI / 2; rim.castShadow = true;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.58, 48), new THREE.MeshBasicMaterial({ map: clockFace, toneMapped: false }));
  face.position.z = 0.065; face.layers.set(NOINK);
  const hand = (len: number, w: number, col: string, z: number, name: string) => {
    const h = new THREE.Group(); h.name = name;
    const m = new THREE.Mesh(box(w, len, 0.015), new THREE.MeshBasicMaterial({ color: col })); m.position.y = len / 2 - 0.06; m.layers.set(NOINK);
    h.add(m); h.position.z = z; return h;
  };
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), new THREE.MeshBasicMaterial({ color: "#c8323f" })); hub.rotation.x = Math.PI / 2; hub.position.z = 0.1; hub.layers.set(NOINK);
  g.add(rim, face, hand(0.32, 0.05, "#2a2230", 0.075, "hour"), hand(0.46, 0.035, "#2a2230", 0.08, "min"), hand(0.52, 0.016, "#c8323f", 0.088, "sec"), hub);
  return g;
};

// ------------------------------------------------------------------ globo
const earthTex = canvasTex(1024, 512, (g) => {
  g.fillStyle = "#2f7fd0"; g.fillRect(0, 0, 1024, 512);
  const blob = (x: number, y: number, rx: number, ry: number, col: string) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  const land = "#5fb04a", dark = "#4a9a3c";
  // continentes de desenho animado (manchas sobrepostas)
  const C: [number, number, number, number][] = [
    [200, 150, 90, 60], [240, 200, 60, 50], [170, 120, 60, 40], // América do Norte
    [300, 320, 45, 80], [320, 280, 50, 40], // América do Sul
    [520, 140, 50, 35], [560, 120, 70, 30], // Europa
    [540, 270, 70, 90], [580, 230, 60, 50], // África
    [700, 140, 140, 60], [760, 200, 80, 50], [820, 120, 90, 40], // Ásia
    [860, 350, 60, 35], // Austrália
  ];
  for (const [x, y, rx, ry] of C) { blob(x, y, rx, ry, land); blob(x + rx * 0.2, y + ry * 0.25, rx * 0.5, ry * 0.4, dark); }
  blob(512, 500, 600, 30, "#f4f7fb"); blob(512, 10, 600, 25, "#f4f7fb");
});

// ------------------------------------------------------------------ céu
const SKY: Record<string, [string, string]> = { ward: ["#2f73cf", "#bcd6f0"], plaza: ["#2f73cf", "#bcd6f0"], globe: ["#060a24", "#1a2260"] };
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float u = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(u,0.7)),1.0);} ",
});

// posições
const CRIBS: [number, number][] = [[-3, -2], [-1.5, -2], [0, -2], [1.5, -2], [3, -2], [-2.25, -3.6], [-0.75, -3.6], [0.75, -3.6], [2.25, -3.6]];
const A_I = 1, B_I = 2; // bebê A (o anterior) e B ("você")
const ONESIES = ["#f2c14e", "#f29bb8", "#7ec8f0", "#9ad37a", "#c3a0e8", "#f0a060", "#8fd8c8", "#f2c14e", "#f29bb8"];
const SKINS = ["#ffd9b8", "#f6caa0", "#ffd9b8", "#c99067", "#ffe0c8", "#8a5a3c", "#f1c7a0", "#e9b98e", "#ffd9b8"];
const HAIRS = ["#c9893a", "#3a2418", "#6a4a30", "#1d1612", "#e0b060", "#1d1612", "#5a3b2a", "#2a201a", "#c9893a"];
const CLOCK_POS = V(-0.75, 2.45, -5.85);

export class BabyWorld {
  root = new THREE.Group();
  sky: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.0);
  sun = new THREE.DirectionalLight("#fff3e0", 2.4);
  fog = new THREE.Fog("#bcd6f0", 40, 260);
  babies: Baby[] = [];
  cribs: THREE.Group[] = [];
  crowns: THREE.Group[] = [];
  heroCrown: THREE.Group;
  spark: THREE.Group; spark2: THREE.Group;
  clock: THREE.Group;
  pramBaby: Baby; pram: THREE.Group;
  crowd: { c: Char; x: number; z: number; ry: number }[] = [];
  earth: THREE.Mesh; globe = new THREE.Group();
  pings: { m: THREE.Mesh; ring: THREE.Mesh; t0: number; lat: number; lon: number }[] = [];
  stars: THREE.Points;
  ward = new THREE.Group(); plaza = new THREE.Group(); space = new THREE.Group();

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target, this.ward, this.plaza, this.space);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.02;

    // ============ BERÇÁRIO ============
    const W = this.ward;
    const floor = canvasTex(512, 512, (g) => {
      g.fillStyle = "#f3e6cf"; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "#ead9bb"; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 128, j * 128, 128, 128);
    }, [8, 8]);
    W.add(mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), toonTex(floor), V(0, 0, 0)));
    const wall = canvasTex(512, 512, (g) => {
      g.fillStyle = "#cfeee0"; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "#bfe4d3"; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 30, 512);
      g.fillStyle = "#fff7e0"; g.fillRect(0, 380, 512, 24);
    }, [4, 1]);
    W.add(mesh(new THREE.PlaneGeometry(16, 6), toonTex(wall), V(0, 3, -6)));
    for (const s of [-1, 1]) { const sw = mesh(new THREE.PlaneGeometry(16, 6), toonTex(wall), V(8 * s, 3, 2)); sw.rotation.y = -s * Math.PI / 2; W.add(sw); }
    W.add(mesh(box(16, 0.2, 16), toon("#fbf8f0"), V(0, 6, 2)));
    // janelas com céu
    for (const x of [-4.6, 3.4]) {
      W.add(mesh(box(2.2, 2.0, 0.12), toon("#fbf6ee"), V(x, 3.0, -5.95)));
      W.add(mesh(new THREE.PlaneGeometry(1.9, 1.7), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#5e93d9"); gr.addColorStop(1, "#cfe3f7"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        g.fillStyle = "#ffffff"; for (const [cx, cy] of [[70, 90], [180, 150]]) { g.beginPath(); g.ellipse(cx, cy, 40, 16, 0, 0, Math.PI * 2); g.fill(); }
      }), toneMapped: false }), V(x, 3.0, -5.88), { noink: true }));
      W.add(mesh(box(0.08, 1.8, 0.14), toon("#fbf6ee"), V(x, 3.0, -5.88)));
    }
    // varal de bandeirinhas
    for (let i = 0; i < 14; i++) {
      const f = mesh(new THREE.ConeGeometry(0.16, 0.32, 3), toon(ONESIES[i % ONESIES.length]), V(-5.2 + i * 0.8, 4.65 - Math.sin((i / 13) * Math.PI) * 0.35, -5.8));
      f.rotation.z = Math.PI; f.scale.z = 0.2; W.add(f);
    }
    this.clock = makeClock(); this.clock.position.copy(CLOCK_POS); W.add(this.clock);
    // berços + bebês + coroas
    CRIBS.forEach(([x, z], i) => {
      const c = crib(i === B_I ? "#bfe0f5" : ["#f9d9e4", "#fbeec0", "#d9efd0"][i % 3]); c.position.set(x, 0, z); W.add(c); this.cribs.push(c);
      const b = new Baby(i === B_I ? "#5fa8e8" : ONESIES[i], SKINS[i], HAIRS[i]);
      b.root.position.set(x, CRIB_TOP, z - 0.05); W.add(b.root); this.babies.push(b);
      const cr = crown(); cr.scale.setScalar(1.0); b.crownSlot.add(cr); this.crowns.push(cr);
    });
    // coroa "viajante" (a do título), solta no mundo
    this.heroCrown = crown(); this.heroCrown.scale.setScalar(0.55); R.add(this.heroCrown);
    this.spark = sparkles(12); this.spark2 = sparkles(10, "#ffe08a"); R.add(this.spark, this.spark2);
    // ursinho e brinquedos
    const bear = new THREE.Group();
    const bm = toon("#c98a4a");
    bear.add(mesh(new THREE.SphereGeometry(0.22, 16, 12), bm, V(0, 0.22, 0), { cast: true }), mesh(new THREE.SphereGeometry(0.16, 16, 12), bm, V(0, 0.52, 0), { cast: true }));
    for (const s of [-1, 1]) bear.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), bm, V(0.12 * s, 0.66, 0), { cast: true }));
    bear.position.set(4.4, 0, -1.2); W.add(bear);
    for (const [x, z, col] of [[-4.2, -0.8, "#e2453c"], [-3.8, -0.3, "#3f6fb5"], [4.0, -0.2, "#f2c14e"]] as [number, number, string][]) W.add(mesh(box(0.3, 0.3, 0.3), toon(col), V(x, 0.15, z), { cast: true }));

    // ============ PRAÇA ============
    const P = this.plaza;
    const stones = canvasTex(512, 512, (g) => {
      g.fillStyle = "#d9cbb4"; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = "rgba(120,100,80,.35)"; g.lineWidth = 4;
      for (let y = 0; y < 512; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < 512; x += 64) g.strokeRect(x, y, 64, 64);
    }, [24, 24]);
    P.add(mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), toonTex(stones), V(PX, 0, -20)));
    const houseCols = ["#e8b8a0", "#f3e0b0", "#c9d8a8", "#e0c290", "#f2c8c0", "#b8d0e0", "#ead6a8"];
    for (let i = 0; i < 12; i++) {
      const x = PX - 22 + i * 4, h = 6 + (i % 3) * 1.4, z = -14 - (i % 2) * 0.6;
      P.add(mesh(box(3.9, h, 4), toon(houseCols[i % houseCols.length]), V(x, h / 2, z), { cast: true }));
      const roof = mesh(new THREE.ConeGeometry(2.9, 2.2, 4), toon(i % 2 ? "#b4523a" : "#8a4434"), V(x, h + 1.1, z), { cast: true }); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.75; P.add(roof);
      for (const wx of [-0.9, 0.9]) for (let wy = 1.6; wy < h - 0.8; wy += 2) P.add(mesh(box(0.7, 0.9, 0.05), toon("#3f5f86"), V(x + wx, wy, z + 2.02)));
    }
    for (const [x, z] of [[-9, -9], [9, -9], [-13, -2], [13, -2]]) {
      P.add(mesh(new THREE.CylinderGeometry(0.2, 0.28, 2.4, 8), toon("#6b4a32"), V(PX + x, 1.2, z), { cast: true }));
      P.add(mesh(new THREE.SphereGeometry(1.6, 16, 12), toon("#4f9a3c"), V(PX + x, 3.2, z), { cast: true }));
    }
    // carrinho de bebê
    this.pram = new THREE.Group();
    const pc = toon("#5fa8e8");
    const tub = mesh(new THREE.SphereGeometry(0.5, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), pc, V(0, 0.85, 0), { cast: true }); tub.scale.set(1.25, 0.8, 0.85);
    (tub.material as THREE.Material).side = THREE.DoubleSide;
    const hood = mesh(new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI, 0, Math.PI / 2), toon("#3f80c0"), V(-0.25, 0.85, 0), { cast: true }); hood.rotation.y = Math.PI / 2; hood.scale.set(0.85, 1, 0.7);
    (hood.material as THREE.Material).side = THREE.DoubleSide;
    this.pram.add(tub, hood);
    for (const x of [-0.45, 0.45]) for (const z of [-0.35, 0.35]) { const w = mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 20), toon("#2a2730"), V(x, 0.2, z)); this.pram.add(w); }
    this.pram.add(mesh(box(0.04, 0.6, 0.04), toon("#2a2730"), V(-0.62, 1.05, 0)));
    this.pram.position.set(PX, 0, 0); this.pram.rotation.y = -Math.PI / 2; P.add(this.pram);
    this.pramBaby = new Baby("#5fa8e8", SKINS[B_I], HAIRS[B_I], 0.5);
    this.pramBaby.root.position.set(PX, 0.78, 0.05); P.add(this.pramBaby.root);
    // multidão em volta (todas as idades)
    const looks = [
      { shirt: "#e2453c", skin: "#ffe0bf", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#3f6fb5", skin: "#c99067", hat: "cap" as const, hatCol: "#f2c14e" },
      { shirt: "#8a5ad8", skin: "#f1c7a0", hat: "bun" as const, hair: "#d8d8d8" }, { shirt: "#2f9a5f", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612" },
      { shirt: "#f08a2c", skin: "#ffe0bf", hat: "bowler" as const, hatCol: "#3a2e2a", mustache: true, hair: "#e8e8e8" }, { shirt: "#e27aa0", skin: "#e9b98e", hat: "bun" as const, hair: "#2a201a", skirt: true },
      { shirt: "#2f8a8a", skin: "#ffe0bf", hat: "hair" as const, hair: "#c9893a", scale: 0.72 }, { shirt: "#f2c14e", skin: "#a8714a", hat: "cap" as const, hatCol: "#e2453c", scale: 0.68 },
      { shirt: "#7a4ab0", skin: "#ffe0bf", hat: "hair" as const, hair: "#e0e0e0", mustache: true }, { shirt: "#c46a2f", skin: "#f1c7a0", hat: "curly" as const, hair: "#5a3b2a", skirt: true },
      { shirt: "#3a6ab0", skin: "#c99067", hat: "top" as const, hatCol: "#1d1b22" }, { shirt: "#4a8a3a", skin: "#ffe0bf", hat: "bun" as const, hair: "#c9893a", scale: 0.75 },
    ];
    const N = 26;
    for (let i = 0; i < N; i++) {
      const ring = i < 10 ? 0 : i < 20 ? 1 : 2;
      const k = ring === 0 ? i / 10 : ring === 1 ? (i - 10) / 10 : (i - 20) / 6;
      const a = -Math.PI * 0.92 + k * Math.PI * 1.84 + ring * 0.13;
      const rr = 2.6 + ring * 1.5;
      const x = PX + Math.sin(a) * rr, z = -Math.cos(a) * rr * 0.9 - 0.3;
      if (z > 2.6) continue; // ninguém entre a câmera e o bebê
      const c = new Char(looks[i % looks.length]);
      c.root.position.set(x, 0, z); P.add(c.root);
      this.crowd.push({ c, x, z, ry: (i * 1.7) % (Math.PI * 2) });
    }

    // ============ ESPAÇO / GLOBO ============
    const S = this.space;
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(3, 64, 40), new THREE.MeshToonMaterial({ map: earthTex, gradientMap: (toon("#fff") as THREE.MeshToonMaterial).gradientMap }));
    this.earth.castShadow = false;
    this.globe.add(this.earth);
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(3.18, 48, 32), new THREE.MeshBasicMaterial({ color: "#9fd0ff", transparent: true, opacity: 0.18, side: THREE.BackSide }));
    atmo.layers.set(NOINK); this.globe.add(atmo);
    this.globe.position.set(GX, 0, 0); S.add(this.globe);
    const pingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#fff3a0").multiplyScalar(2.4), toneMapped: false });
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe27a").multiplyScalar(1.8), transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false });
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), pingMat); m.layers.set(NOINK);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 32), ringMat.clone()); ring.layers.set(NOINK);
      this.earth.add(m, ring);
      const lat = Math.sin(i * 12.9898) * 0.9, lon = (i * 2.399) % (Math.PI * 2);
      this.pings.push({ m, ring, t0: T.irgendwo + 0.25 + i * 0.14 + (i % 3) * 0.05, lat, lon });
    }
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const a = i * 2.399, b = Math.acos(1 - 2 * ((i * 0.618) % 1)); sp.push(GX + Math.sin(b) * Math.cos(a) * 80, Math.cos(b) * 80, Math.sin(b) * Math.sin(a) * 80); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: "#ffffff", size: 0.35, sizeAttenuation: true, fog: false }));
    this.stars.layers.set(NOINK); S.add(this.stars);
  }

  headPos(b: Baby) { b.root.updateMatrixWorld(true); return b.crownSlot.getWorldPosition(V(0, 0, 0)); }
  pingPos(i: number) {
    const p = this.pings[i]; const r = 3.02;
    const v = V(Math.cos(p.lat) * Math.sin(p.lon) * r, Math.sin(p.lat) * r, Math.cos(p.lat) * Math.cos(p.lon) * r);
    return v;
  }

  /** pose de tudo no tempo t da coreografia; devolve o ponto de foco */
  update(t: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): THREE.Vector3 {
    const s = shotAt(t);
    const c = camAt(t);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const place = s.place;
    this.ward.visible = place === "ward"; this.plaza.visible = place === "plaza"; this.space.visible = place === "globe";
    const [top, hor] = SKY[place];
    (skyMat.uniforms.top.value as THREE.Color).set(top); (skyMat.uniforms.hor.value as THREE.Color).set(hor);
    this.sky.position.copy(cam.position);
    const space = place === "globe";
    this.hemi.color.set(space ? "#9fb4ff" : "#fff3e6"); this.hemi.groundColor.set(space ? "#1a2260" : "#c9a88a"); this.hemi.intensity = space ? 0.5 : place === "ward" ? 1.25 : 1.05;
    this.sun.color.set(space ? "#fff0d8" : "#fff3e0"); this.sun.intensity = space ? 3.0 : place === "ward" ? 1.9 : 2.3;
    const focus = c.look.clone();
    const sunDir = space ? V(0.8, 0.35, 0.6).normalize() : V(0.45, 0.8, 0.5).normalize();
    this.sun.position.copy(focus).addScaledVector(sunDir, 60); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = place === "plaza" ? 14 : 8;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 5; sc.far = 140; sc.updateProjectionMatrix();
    this.fog.color.set(hor); this.fog.near = space ? 200 : 30; this.fog.far = space ? 900 : 200;
    scene.fog = this.fog; scene.background = null;

    const blink = (i: number) => { const k = (Math.round(t * FPS) + i * 37) % 67; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };

    // ---------- relógio: ponteiro dos segundos chega no 12 quando você nasce; depois dispara
    {
      let secA: number;
      if (t < T.winzig) secA = Math.floor(t - T.nasce) * 6;
      else { const u = t - T.winzig; secA = (Math.floor(T.winzig - T.nasce) * 6) + u * u * 260 + u * 90; }
      const sec = this.clock.getObjectByName("sec")!, min = this.clock.getObjectByName("min")!, hr = this.clock.getObjectByName("hour")!;
      sec.rotation.z = -(secA * Math.PI) / 180;
      min.rotation.z = -((150 + secA / 60) * Math.PI) / 180;
      hr.rotation.z = -((300 + secA / 720) * Math.PI) / 180;
    }

    // ---------- bebês do berçário
    this.babies.forEach((b, i) => {
      let vis = true;
      if (s.id === 4 && i === B_I) vis = false; // você ainda não nasceu
      let born = 1;
      if (s.id === 5 && i === B_I) born = t < T.nasce - 0.05 ? 0 : pop((t - (T.nasce - 0.05)) / 0.45);
      b.root.visible = vis && born > 0.001;
      this.cribs[i].visible = true;
      b.root.scale.setScalar(0.55 * Math.max(0.001, born));
      b.root.rotation.y = (s.id === 4 || s.id === 5) && (i === A_I || i === B_I) ? 0.7 : 0;
      let face: Face = i % 3 === 0 ? "smile" : i % 3 === 1 ? "grin" : "smile";
      let armL = 0.35, armR = 0.35, bounce = 0, kick = 0.3;
      if (i === B_I) {
        face = s.id === 5 ? (t < T.uber ? "shock" : "cheer") : s.id === 6 ? (t < T.winzig ? "cheer" : "shock") : s.id === 1 || s.id === 8 ? "grin" : "smile";
        if (s.id === 5 && t >= T.uber) { armL = armR = 2.4 + Math.sin(t * 9) * 0.3; bounce = Math.abs(Math.sin((t - T.uber) * 9)) * 0.5 * Math.max(0, 1 - (t - T.uber) / 1.2); kick = 1; }
        if (s.id === 6 && t < T.winzig) { armL = armR = 2.2 + Math.sin(t * 8) * 0.2; kick = 1; }
        if (s.id === 1 || s.id === 8) { armR = 0.9 + Math.sin(t * 3) * 0.15; }
      }
      if (i === A_I) {
        face = s.id === 4 ? (t > T.anderes - 0.1 ? "proud" : "smile") : s.id === 5 ? (t < T.platz ? "proud" : "shock") : "smile";
        if (s.id === 4 && t > T.anderes - 0.1) { armR = 1.6; }
        if (s.id === 5 && t >= T.platz) { armL = armR = 1.2; bounce = t < T.platz + 0.3 ? -0.3 : 0; }
      }
      // cena 2: coroas aparecendo uma a uma ("vale pra todo mundo")
      b.pose({ t: t + i * 0.7, face, blink: blink(i), armL, armR, bounce, kick });
      const cr = this.crowns[i];
      if (s.id === 2) {
        const order = [2, 0, 4, 6, 1, 8, 3, 5, 7].indexOf(i);
        const k = pop((t - (T.todos + 0.25 + order * 0.18)) / 0.35);
        cr.visible = k > 0.001; cr.scale.setScalar(Math.max(0.001, k));
        b.pose({ t: t + i * 0.7, face: k > 0.5 ? "cheer" : "smile", blink: blink(i), armL: k > 0.5 ? 2.2 : 0.35, armR: k > 0.5 ? 2.2 : 0.35, kick: 1, bounce: k > 0.5 && k < 1 ? 0.3 : 0 });
      } else cr.visible = false;
    });

    this.earth.rotation.y = (t - T.irgendwo) * 0.35 + 1.2;
    this.globe.rotation.z = 0.4;
    this.globe.updateMatrixWorld(true);

    // ---------- coroa viajante
    const HC = this.heroCrown;
    HC.visible = false;
    const B = this.babies[B_I], A = this.babies[A_I];
    const wob = (x: number) => Math.sin(x * 6) * 0.06;
    if (s.id === 1 || s.id === 6) {
      HC.visible = true; HC.position.copy(this.headPos(B)); HC.rotation.set(0, Math.sin(t * 1.3) * 0.3, wob(t) * 0.4);
      if (s.id === 6 && t > T.irgendwo - 0.55) { const u = clamp01((t - (T.irgendwo - 0.55)) / 0.55); HC.position.y += eo(u) * 2.4; HC.rotation.y += u * 6; }
      else if (s.id === 6 && t > T.winzig) { HC.rotation.z = Math.sin(t * 22) * 0.12 * clamp01((t - T.winzig) / 0.4); }
    } else if (s.id === 4) {
      HC.visible = true; HC.position.copy(this.headPos(A)); HC.rotation.set(0, Math.sin(t * 1.3) * 0.3, 0);
    } else if (s.id === 5) {
      HC.visible = true;
      const a = this.headPos(A), b = this.headPos(B);
      const u = clamp01((t - T.platz) / (T.uber - T.platz));
      const p = a.clone().lerp(b, sm(u)); p.y += Math.sin(Math.PI * u) * 0.9;
      HC.position.copy(p); HC.rotation.set(0, u * Math.PI * 4, Math.sin(Math.PI * u) * 0.4);
    } else if (s.id === 8) {
      HC.visible = true;
      const land = T.end - 0.35;
      const u = clamp01((t - (T.deshalb + 0.4)) / (land - (T.deshalb + 0.4)));
      const b = this.headPos(B);
      HC.position.set(b.x, b.y + (1 - eo(u)) * 1.6, b.z); HC.rotation.set(0, Math.sin(t * 1.3) * 0.3 + (1 - u) * 5, 0);
      if (u <= 0) HC.visible = false;
    } else if (s.id === 7) {
      // pula de nascimento em nascimento pelo globo
      HC.visible = true;
      this.globe.updateMatrixWorld(true);
      const hops = [3, 7, 11, 15, 19];
      const tt = t - (T.irgendwo + 0.2);
      if (tt < 0.6) { HC.position.set(GX - 1.5, 6.5 - eo(tt / 0.6) * 2.5, 2.5); HC.rotation.set(0, tt * 6, 0); HC.scale.setScalar(1.8); }
      else {
        const dur = (T.naechste - (T.irgendwo + 0.8)) / hops.length;
        const k = Math.min(hops.length - 1, Math.floor((tt - 0.6) / dur)), u = clamp01(((tt - 0.6) - k * dur) / dur);
        const from = k === 0 ? V(GX - 1.5, 4.0, 2.5) : this.earth.localToWorld(this.pingPos(hops[k - 1]).multiplyScalar(1.06));
        const to = this.earth.localToWorld(this.pingPos(hops[k]).multiplyScalar(1.06));
        const p = from.clone().lerp(to, sm(u)); p.addScaledVector(p.clone().sub(V(GX, 0, 0)).normalize(), 0.35 + Math.sin(Math.PI * u) * 1.4);
        if (t > T.naechste) { const last = this.earth.localToWorld(this.pingPos(hops[hops.length - 1]).multiplyScalar(1.06)); p.copy(last).addScaledVector(last.clone().sub(V(GX, 0, 0)).normalize(), 0.35); }
        HC.position.copy(p); HC.rotation.set(0.3, t * 3, 0); HC.scale.setScalar(t > T.naechste ? 1.8 * (1 + 0.3 * Math.max(0, 1 - (t - T.naechste) / 0.3)) : 1.8);
      }
    }
    if (s.id !== 7) HC.scale.setScalar(0.55);

    // ---------- brilhos
    const bornK = (t - T.nasce) / 0.8;
    if (s.id === 5 && bornK > 0 && bornK < 1) { this.spark.position.copy(this.headPos(B)).add(V(0, -0.1, 0)); burst(this.spark, bornK, 0.75, 0.08, cam); }
    else if (s.id === 5 && t > T.uber && t < T.uber + 0.7) { this.spark.position.copy(this.headPos(B)); burst(this.spark, (t - T.uber) / 0.7, 0.5, 0.06, cam); }
    else if (s.id === 2) { const k = ((t - T.todos - 0.25) % 0.6) / 0.6; this.spark.position.copy(this.headPos(this.babies[[2, 0, 4, 6, 1, 8, 3, 5, 7][Math.max(0, Math.floor((t - T.todos - 0.25) / 0.18)) % 9]])); burst(this.spark, k, 0.35, 0.04, cam); }
    else if (s.id === 8 && t > T.end - 0.4) { this.spark.position.copy(this.headPos(B)); burst(this.spark, (t - (T.end - 0.4)) / 0.6, 0.4, 0.05, cam); }
    else if (s.id === 1) { this.spark.position.copy(this.headPos(B)); burst(this.spark, (t + 0.2) / 0.9, 0.4, 0.05, cam); }
    else burst(this.spark, 0, 0, 0);
    if (s.id === 7 && t > T.naechste && t < T.naechste + 0.8) { this.spark2.position.copy(HC.position); burst(this.spark2, (t - T.naechste) / 0.8, 0.9, 0.12, cam); }
    else burst(this.spark2, 0, 0, 0);

    // ---------- praça
    if (place === "plaza") {
      const pb = this.pramBaby;
      pb.root.rotation.y = 0;
      pb.pose({ t, face: t > T.alle + 0.3 ? "cheer" : "smile", blink: blink(5), armL: t > T.alle + 0.3 ? 2.2 : 0.4, armR: t > T.alle + 0.3 ? 2.2 : 0.4, kick: 1 });
      this.crowd.forEach((p, i) => {
        const turnT = T.alle - 0.2 + (i % 6) * 0.06;
        const u = eo((t - turnT) / 0.35);
        const toBaby = Math.atan2(PX - p.x, 0 - p.z);
        let d = toBaby - p.ry; d = Math.atan2(Math.sin(d), Math.cos(d));
        p.c.root.rotation.y = p.ry + d * u;
        const react = t > turnT + 0.25;
        const hopk = react ? Math.abs(Math.sin((t - turnT) * 7 + i)) * Math.max(0, 1 - (t - turnT - 0.25) / 1.4) : 0;
        p.c.pose({ t: t + i, face: react ? (i % 3 === 0 ? "shock" : i % 3 === 1 ? "laugh" : "smile") : i % 2 ? "talk" : "smile", mouth: react ? 0 : Math.abs(Math.sin(t * 9 + i)) * (i % 2), blink: blink(i + 9),
          hop: hopk * 0.08, lean: react ? -0.06 : 0, armL: react && i % 2 ? 1.0 : 0.2, armR: react && i % 3 === 0 ? 0.9 : 0.2, fwdR: react && i % 2 === 0 ? 0.8 : 0, elbowR: react ? 1.2 : 0.25, nod: react ? 0.12 : 0 });
      });
    }

    // ---------- globo
    if (place === "globe") {
      this.pings.forEach((p, i) => {
        const v = this.pingPos(i);
        const k = (t - p.t0) / 0.9;
        p.m.position.copy(v); p.ring.position.copy(v.clone().multiplyScalar(1.005)); p.ring.quaternion.setFromUnitVectors(V(0, 0, 1), v.clone().normalize());
        const on = k > 0;
        p.m.visible = on; p.m.scale.setScalar(on ? (k < 0.2 ? pop(k / 0.2) : 1) : 0.001);
        p.ring.visible = on && k < 1; p.ring.scale.setScalar(1 + clamp01(k) * 4); (p.ring.material as THREE.MeshBasicMaterial).opacity = 1 - clamp01(k);
      });
    }
    return focus;
  }
}

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number };
// close do "você" de coroa — é o primeiro e o último quadro (loop)
const HERO_A: Key = { t: 0, pos: [0.22, 1.36, -0.55], look: [0, 1.2, -2.05], fov: 34 };
const KEYS: Record<number, Key[]> = {
  1: [HERO_A, { t: T.todos, pos: [0.12, 1.3, -0.95], look: [0, 1.18, -2.05], fov: 31, roll: 0.02 }],
  2: [
    { t: T.todos, pos: [0.3, 2.15, 1.7], look: [0, 0.95, -2.7], fov: 46 },
    { t: 5.44, pos: [0.15, 1.95, 1.25], look: [0, 1.0, -2.7], fov: 44, roll: -0.02 },
  ],
  3: [
    { t: 5.44, pos: [PX + 0.05, 1.35, 1.05], look: [PX, 1.0, 0.0], fov: 40 },
    { t: T.geboren + 0.4, pos: [PX + 0.1, 1.45, 1.45], look: [PX, 1.0, 0.0], fov: 40 },
    { t: T.alle - 0.3, pos: [PX + 0.3, 4.6, 8.6], look: [PX, 0.9, -1.2], fov: 50 },
    { t: T.stell, pos: [PX - 0.4, 5.6, 10.0], look: [PX, 0.8, -1.4], fov: 52, roll: 0.03 },
  ],
  4: [
    { t: T.stell, pos: [CLOCK_POS.x + 0.15, CLOCK_POS.y - 0.05, -3.4], look: [CLOCK_POS.x, CLOCK_POS.y, -5.85], fov: 36 },
    { t: 14.0, pos: [CLOCK_POS.x + 0.05, CLOCK_POS.y - 0.08, -3.9], look: [CLOCK_POS.x, CLOCK_POS.y, -5.85], fov: 32 },
    { t: 14.6, pos: [1.5, 1.6, -0.55], look: [-1.5, 1.05, -2.2], fov: 40 },
    { t: T.doch, pos: [1.25, 1.55, -0.75], look: [-1.5, 1.05, -2.15], fov: 36 },
  ],
  5: [
    { t: T.doch, pos: [1.45, 1.6, -0.6], look: [-1.0, 1.05, -2.15], fov: 42 },
    { t: T.nasce + 0.4, pos: [1.2, 1.5, -0.8], look: [-0.9, 1.1, -2.1], fov: 40 },
    { t: T.natur, pos: [1.1, 1.5, -0.9], look: [-0.9, 1.15, -2.1], fov: 38, roll: -0.02 },
  ],
  6: [
    { t: T.natur, pos: [0.4, 1.3, -0.5], look: [-0.15, 1.3, -2.4], fov: 40 },
    { t: T.winzig + 0.2, pos: [0.35, 1.3, -0.65], look: [-0.2, 1.33, -2.5], fov: 37, roll: 0.03 },
    { t: T.irgendwo, pos: [0.3, 1.32, -0.75], look: [-0.25, 1.4, -2.6], fov: 35, roll: -0.03 },
  ],
  7: [
    { t: T.irgendwo, pos: [GX + 2.5, 3.0, 19.0], look: [GX, 0.6, 0], fov: 40 },
    { t: T.naechste, pos: [GX + 0.6, 1.8, 16.0], look: [GX, 0.5, 0], fov: 40, roll: 0.03 },
    { t: T.deshalb, pos: [GX - 0.6, 1.2, 14.5], look: [GX, 0.4, 0], fov: 38 },
  ],
  8: [
    { t: T.deshalb, pos: [0.5, 1.55, 0.6], look: [0, 1.2, -2.05], fov: 40 },
    { ...HERO_A, t: T.end },
  ],
};
export const camAt = (t: number): Cam => {
  const s = shotAt(t), ks = KEYS[s.id];
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  let u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const w = s.id === 8 ? eo(u) * 0.35 + sm(u) * 0.65 : sm(u);
  const L = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const kicks = [T.sekunde, T.nasce, T.uber, T.naechste];
  const kick = kicks.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * 0.025 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.x += kick;
  return { pos, look: L(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
export const focusAt = (t: number, w: BabyWorld): THREE.Vector3 => {
  const s = shotAt(t);
  if (s.place === "plaza") return w.pramBaby.root.position.clone().add(V(0, 0.4, 0));
  if (s.place === "globe") return V(GX, 0, 2.6);
  if (s.id === 4 && t < 14.6) return CLOCK_POS.clone();
  if (s.id === 2) return V(0, 1.0, -2);
  if (s.id === 4 || s.id === 5) return w.babies[s.id === 5 && t > T.nasce ? 2 : 1].root.position.clone().add(V(0, 0.45, 0));
  return w.babies[2].root.position.clone().add(V(0, 0.45, 0));
};
/** quanto desfoque por cena (px a 1080) */
export const blurAt = (t: number) => {
  const s = shotAt(t);
  if (s.place === "globe") return 0;
  if (s.id === 2) return 4;
  if (s.id === 3) return t < T.geboren + 0.8 ? 12 : 5;
  if (s.id === 4 && t < 14.6) return 10;
  return 12;
};
