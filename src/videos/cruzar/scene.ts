// "Você provavelmente já cruzou com alguém que poderia mudar sua vida" — 3D, PT, 55,9 s, LOOP (10/12).
// Quatro lugares num mundo só: a rua (origem: calçada, faixa, ponto de ônibus, porta de prédio), o metrô (x + 1000),
// o ônibus por dentro (x + 2000) e o shopping com a escada rolante (x + 3000).
// Loop: o 1º quadro = o último. Nos planos 1, 2 e 19 tudo anda no tempo tt (t, ou t - DUR no fim) em câmera lenta.
import * as THREE from "three";
import { Char, toon, suitcase, Look } from "../dumont3d/chars";
import { NOINK } from "../pisa/ink";
import { getInputProps } from "remotion";

export const FPS = 30;
export const DUR = 55.9;
export const TOTAL = Math.round(DUR * FPS);
export type Light = "cold" | "golden" | "bus" | "metro" | "mall" | "dusk";
export type Shot = { id: number; a: number; b: number; light: Light };
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: 5.05, light: "cold" },        // gancho: a um passo de se cruzar
  { id: 2, a: 5.05, b: 6.6, light: "cold" },      // "e nem percebeu"
  { id: 3, a: 6.6, b: 8.4, light: "metro" },      // explicação: metrô
  { id: 4, a: 8.4, b: 10.9, light: "cold" },      // faixa de pedestres vista de cima
  { id: 5, a: 10.9, b: 13.4, light: "cold" },     // ponto de ônibus ("encontro bobo")
  { id: 6, a: 13.4, b: 15.45, light: "cold" },    // ombros que se esbarram ("conversa de dois minutos")
  { id: 7, a: 15.45, b: 17.55, light: "cold" },   // rostos desfocados ("nem lembra o rosto")
  { id: 8, a: 17.55, b: 20.65, light: "bus" },    // (1) ônibus
  { id: 9, a: 20.65, b: 25.35, light: "cold" },   // (2) informação na rua
  { id: 10, a: 25.35, b: 28.5, light: "cold" },   // (3) porta
  { id: 11, a: 28.5, b: 31.45, light: "mall" },   // (4) escada rolante, aberto
  { id: 12, a: 31.45, b: 34.25, light: "mall" },  // (4) olhares quase se cruzam
  { id: 13, a: 34.25, b: 36.75, light: "golden" }, // melhor amigo
  { id: 14, a: 36.75, b: 38.25, light: "golden" }, // amor da sua vida
  { id: 15, a: 38.25, b: 42.55, light: "golden" }, // oportunidade
  { id: 16, a: 42.55, b: 44.35, light: "golden" }, // ela passou (olha pra trás)
  { id: 17, a: 44.35, b: 46.4, light: "golden" },  // e você também (os dois pequenos)
  { id: 18, a: 46.4, b: 52.4, light: "dusk" },     // virada: faixa ao entardecer, cidade some
  { id: 19, a: 52.4, b: 99, light: "cold" },       // volta pra calçada = 1º quadro
];
export const shotAt = (t: number) => SHOTS.find((s) => t >= s.a && t < s.b) ?? SHOTS[SHOTS.length - 1];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mod = (a: number, n: number) => ((a % n) + n) % n;
export const PM = 1000, PB = 2000, PS = 3000;   // metrô, ônibus, shopping
const SLOW = 0.45;                               // câmera lenta do começo/fim
/** tempo do loop: no fim conta negativo, pra emendar com o começo */
export const loopT = (t: number) => (t >= 40 ? t - DUR : t);

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep?: [number, number]) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
};
const GM = (toon("#fff") as THREE.MeshToonMaterial).gradientMap;
const toonTex = (map: THREE.Texture) => new THREE.MeshToonMaterial({ map, gradientMap: GM });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, o: { cast?: boolean; noink?: boolean } = {}) => {
  const x = new THREE.Mesh(g, m); x.position.copy(pos); x.castShadow = o.cast ?? false; x.receiveShadow = true;
  if (o.noink) x.layers.set(NOINK);
  return x;
};
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const glass = (op = 0.22, col = "#bcd6e6") => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false });

// ------------------------------------------------------------------ céu
const SKY: Record<Light, [string, string]> = {
  cold: ["#7d8ea6", "#d3dae2"], golden: ["#5b6aa6", "#ffc17e"], bus: ["#6a72aa", "#ffb878"],
  metro: ["#2a2e36", "#3a3f48"], mall: ["#e8e2d8", "#f2ede4"], dusk: ["#2e3a66", "#b9a3b4"],
};
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 0.1, -1) }, sunCol: { value: new THREE.Color() }, sunK: { value: 0 } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunK; varying vec3 vP;
    void main(){ float u = clamp(vP.y*1.8,0.0,1.0); vec3 c = mix(hor, top, pow(u,0.6));
      float d = max(dot(normalize(vP), normalize(sunDir)), 0.0);
      c += sunCol * sunK * (pow(d, 600.0) * 2.5 + pow(d, 12.0) * 0.35);
      gl_FragColor = vec4(c,1.0);} `,
});

// ------------------------------------------------------------------ bonecos
const LOOK_HERO: Look = { shirt: "#868a92", skin: "#e9b98e", hat: "hair", hair: "#2e2018" };          // casaco cinza
const LOOK_STRANGER: Look = { shirt: "#3c4658", skin: "#c99067", hat: "bun", hair: "#22170f" };        // casaco azul-escuro + cachecol amarelo
const ANON: Look[] = [
  { shirt: "#5a6270", skin: "#f1c7a0", hat: "hair", hair: "#5a3b2a" }, { shirt: "#7a5a4a", skin: "#8a5a3c", hat: "curly", hair: "#1d1612" },
  { shirt: "#6a6a7e", skin: "#ffe0bf", hat: "bun", hair: "#c9893a", skirt: true }, { shirt: "#4a5a5a", skin: "#c99067", hat: "cap", hatCol: "#3a3a44" },
  { shirt: "#7e6a70", skin: "#e9b98e", hat: "hair", hair: "#1d1612" }, { shirt: "#505a68", skin: "#f1c7a0", hat: "bowler", hatCol: "#2a2a30", hair: "#d0d0d0" },
  { shirt: "#8a7a64", skin: "#6e4a32", hat: "hair", hair: "#141010" }, { shirt: "#5e5468", skin: "#ffe0bf", hat: "bun", hair: "#3a2418", skirt: true },
  { shirt: "#64705a", skin: "#e9b98e", hat: "curly", hair: "#4a2a1a" }, { shirt: "#3f4450", skin: "#c99067", hat: "hair", hair: "#2a201a", tie: "#7a2a2a", collar: true },
  { shirt: "#7a6a5a", skin: "#f1c7a0", hat: "cap", hatCol: "#5a3030" }, { shirt: "#5a5a62", skin: "#8a5a3c", hat: "bun", hair: "#141010", skirt: true },
  { shirt: "#6e6458", skin: "#ffe0bf", hat: "hair", hair: "#8a5a30" }, { shirt: "#485060", skin: "#e9b98e", hat: "curly", hair: "#2a1d16" },
  { shirt: "#806660", skin: "#c99067", hat: "hair", hair: "#1d1612" }, { shirt: "#566a6a", skin: "#f1c7a0", hat: "bun", hair: "#6a4a30", skirt: true },
];
const LOOK_FRIEND: Look = { shirt: "#a8564a", skin: "#c99067", hat: "curly", hair: "#1d1612" };
const LOOK_LOVE: Look = { shirt: "#8a6a8a", skin: "#f1c7a0", hat: "hair", hair: "#5a3020" };
const LOOK_MENTOR: Look = { shirt: "#3a3e4a", skin: "#e9b98e", hat: "hair", hair: "#c8c8c8", tie: "#8a6a2a", collar: true, mustache: true };
const LOOK_SEAT: Look = { shirt: "#6a7a5a", skin: "#ffe0bf", hat: "bun", hair: "#2a1d16" };
const LOOK_ASK: Look = { shirt: "#7a5a3a", skin: "#8a5a3c", hat: "cap", hatCol: "#2f4a6a" };
const LOOK_DOOR: Look = { shirt: "#5a6a8a", skin: "#e9b98e", hat: "bun", hair: "#8a5a30", skirt: true };
const LOOK_ESC: Look = { shirt: "#7a4a5a", skin: "#f1c7a0", hat: "hair", hair: "#3a2418" };

/** senta o boneco: coxa pra frente, canela pra baixo */
const sit = (c: Char, seatY: number) => {
  c.legL.root.rotation.x = c.legR.root.rotation.x = -1.45;
  c.legL.mid.rotation.x = c.legR.mid.rotation.x = 1.45;
  c.root.position.y = seatY - 0.62 + 0.02;
};

/** fone, mochila e celular do protagonista */
const dressHero = (c: Char) => {
  const dark = toon("#23252c");
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.022, 8, 28, Math.PI), dark);
  band.position.y = 0.04; band.castShadow = true; c.head.add(band);
  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 18), dark);
    cup.rotation.z = Math.PI / 2; cup.position.set(0.3 * s, 0.02, 0); cup.castShadow = true; c.head.add(cup);
  }
  const bag = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.16, 4, 12), toon("#2f3644")); b.scale.set(1.15, 1, 0.6); b.castShadow = true;
  bag.add(b); bag.position.set(0, 0.36, -0.2); c.body.add(bag);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(box(0.04, 0.34, 0.03), toon("#2f3644")); st.position.set(0.1 * s, 0.42, 0.16); st.rotation.x = 0.25; c.body.add(st); }
  const phone = new THREE.Group();
  const ph = new THREE.Mesh(box(0.075, 0.012, 0.14), toon("#15161a")); ph.castShadow = true;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.125), new THREE.MeshBasicMaterial({ color: new THREE.Color("#cfe6ff").multiplyScalar(1.6) }));
  scr.rotation.x = -Math.PI / 2; scr.position.y = 0.0065; scr.layers.set(NOINK);
  phone.add(ph, scr); phone.position.set(0, -0.06, 0.05); phone.rotation.set(-0.9, 0, 0);
  c.hold.add(phone);
  return { bag };
};
const dressStranger = (c: Char) => {
  const y = toon("#e9b632");
  const s = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.07, 10, 24), y);
  s.rotation.x = Math.PI / 2; s.position.y = 0.6; s.scale.set(1.05, 1, 0.9); s.castShadow = true; c.body.add(s);
  const tail = new THREE.Mesh(box(0.11, 0.34, 0.045), y); tail.position.set(0.08, 0.42, 0.16); tail.rotation.set(0.15, 0, 0.08); tail.castShadow = true; c.body.add(tail);
};

/** um carro simples (caixa + cabine + rodas) */
const car = (col: string) => {
  const g = new THREE.Group();
  g.add(mesh(box(4.0, 0.75, 1.8), toon(col), V(0, 0.65, 0), { cast: true }));
  g.add(mesh(box(2.2, 0.6, 1.6), toon(col), V(-0.2, 1.3, 0), { cast: true }));
  g.add(mesh(box(2.0, 0.45, 1.62), toon("#3a4656"), V(-0.2, 1.3, 0)));
  for (const x of [-1.3, 1.3]) for (const z of [-0.85, 0.85]) { const w = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 16), toon("#1a1a1e"), V(x, 0.33, z)); w.rotation.x = Math.PI / 2; g.add(w); }
  return g;
};

type Lane = { x: number; z: number; y?: number; ax: "x" | "z"; dir: number; v: number; lo?: number; hi?: number };
// calçada: pista de trás (perto das fachadas) e a do meio
const STREET: Lane[] = ([
  { x: -6, z: -3.2, ax: "x", dir: 1, v: 1.1 }, { x: 3, z: -3.0, ax: "x", dir: -1, v: 1.0 }, { x: 9, z: -3.55, ax: "x", dir: 1, v: 1.2 },
  { x: -12, z: -3.35, ax: "x", dir: -1, v: 0.95 }, { x: 15, z: -2.9, ax: "x", dir: -1, v: 1.05 }, { x: -18, z: -3.1, ax: "x", dir: 1, v: 1.0 },
  { x: -2.2, z: -3.7, ax: "x", dir: -1, v: 1.15 }, { x: 20, z: -3.3, ax: "x", dir: 1, v: 1.1 }, { x: -25, z: -3.0, ax: "x", dir: -1, v: 1.05 },
  { x: 25, z: -3.6, ax: "x", dir: -1, v: 0.9 },
] as Lane[]).map((l) => ({ ...l, lo: -32, hi: 32 }));
const STREET_MID: Lane[] = ([
  { x: -9, z: -0.7, ax: "x", dir: -1, v: 1.05 }, { x: 6, z: -0.6, ax: "x", dir: 1, v: 1.0 }, { x: -20, z: -0.8, ax: "x", dir: 1, v: 1.1 },
  { x: 14, z: -0.75, ax: "x", dir: -1, v: 1.15 }, { x: -30, z: -2.2, ax: "x", dir: 1, v: 1.0 },
] as Lane[]).map((l) => ({ ...l, lo: -32, hi: 32 }));
const METRO: Lane[] = [
  { x: PM - 3.2, z: -1.7, ax: "x", dir: 1, v: 1.3 }, { x: PM + 2.8, z: -1.3, ax: "x", dir: -1, v: 1.25 }, { x: PM - 1.6, z: -0.6, ax: "x", dir: 1, v: 1.4 },
  { x: PM + 2.2, z: 1.4, ax: "x", dir: -1, v: 1.3 }, { x: PM - 2.6, z: 2.6, ax: "x", dir: 1, v: 1.35 }, { x: PM + 0.5, z: -2.2, ax: "x", dir: -1, v: 1.2 },
  { x: PM + 3.6, z: 2.0, ax: "x", dir: -1, v: 1.45 }, { x: PM - 0.6, z: 3.2, ax: "x", dir: 1, v: 1.25 },
];
const CROSS: Lane[] = [
  { x: 24.3, z: -1.0, ax: "z", dir: 1, v: 1.2 }, { x: 25.7, z: 9.4, ax: "z", dir: -1, v: 1.1 }, { x: 24.9, z: 0.2, ax: "z", dir: 1, v: 1.0 },
  { x: 26.2, z: 7.6, ax: "z", dir: -1, v: 1.25 }, { x: 23.8, z: 1.6, ax: "z", dir: 1, v: 1.15 }, { x: 25.2, z: 10.6, ax: "z", dir: -1, v: 1.05 },
  { x: 26.6, z: 5.8, ax: "z", dir: -1, v: 1.0 }, { x: 24.0, z: -2.4, ax: "z", dir: 1, v: 1.1 }, { x: 25.6, z: 2.8, ax: "z", dir: 1, v: 1.2 },
  { x: 24.6, z: 8.5, ax: "z", dir: -1, v: 1.15 },
];
// rostos passando rente à câmera (plano 7) — vêm na direção da câmera (-x)
const NEAR: Lane[] = [
  { x: -8, z: -2.5, ax: "x", dir: -1, v: 1.25 }, { x: -5.5, z: -0.6, ax: "x", dir: -1, v: 1.15 }, { x: -3, z: -2.3, ax: "x", dir: -1, v: 1.3 },
  { x: -10.5, z: -0.8, ax: "x", dir: -1, v: 1.2 }, { x: -1, z: -0.5, ax: "x", dir: -1, v: 1.1 },
];
const MALL: Lane[] = [
  { x: PS - 12, z: -4.0, ax: "x", dir: 1, v: 1.0 }, { x: PS + 3, z: -4.6, ax: "x", dir: -1, v: 1.05 }, { x: PS - 4, z: -3.6, ax: "x", dir: 1, v: 0.95 },
  { x: PS + 8, y: 5, z: -2.6, ax: "x", dir: 1, v: 0.9, lo: PS + 6, hi: PS + 22 }, { x: PS + 16, y: 5, z: -3.4, ax: "x", dir: -1, v: 1.0, lo: PS + 6, hi: PS + 22 },
];

export class CrossWorld {
  root = new THREE.Group();
  sky: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.0);
  sun = new THREE.DirectionalLight("#fff3e0", 2.4);
  fog = new THREE.Fog("#bcd6f0", 40, 260);
  hero: Char; stranger: Char; heroBag: THREE.Object3D;
  pool: Char[] = [];
  friend: Char; love: Char; mentor: Char; seat: Char; ask: Char; door: Char; esc: Char;
  doorPanel: THREE.Group; train: THREE.Group; outside: THREE.Group; cars: THREE.Group;
  lamps: THREE.Mesh[] = [];

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true; const sm0 = (getInputProps() as { sombra?: number }).sombra ?? 2048; this.sun.shadow.mapSize.set(sm0, sm0);
    this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.02;

    // ============ RUA ============
    const sidewalk = canvasTex(256, 256, (g) => {
      g.fillStyle = "#b9b4aa"; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "rgba(70,66,60,.35)"; g.lineWidth = 3;
      for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    }, [40, 3]);
    R.add(mesh(new THREE.PlaneGeometry(140, 4.4).rotateX(-Math.PI / 2), toonTex(sidewalk), V(0, 0.12, -2.0)));
    R.add(mesh(new THREE.PlaneGeometry(140, 3.4).rotateX(-Math.PI / 2), toonTex(sidewalk), V(0, 0.12, 9.7)));
    R.add(mesh(box(140, 0.14, 0.25), toon("#9a968e"), V(0, 0.06, 0.12)));
    R.add(mesh(box(140, 0.14, 0.25), toon("#9a968e"), V(0, 0.06, 7.9)));
    const asphalt = canvasTex(256, 256, (g) => { g.fillStyle = "#55575c"; g.fillRect(0, 0, 256, 256); g.fillStyle = "rgba(255,255,255,.04)"; for (let i = 0; i < 400; i++) g.fillRect((i * 53) % 256, (i * 97) % 256, 2, 2); }, [40, 4]);
    R.add(mesh(new THREE.PlaneGeometry(140, 8).rotateX(-Math.PI / 2), toonTex(asphalt), V(0, 0, 4)));
    for (let x = -68; x < 68; x += 4) if (Math.abs(x - 25) > 3) R.add(mesh(box(2, 0.01, 0.15), toon("#d8d4c8"), V(x, 0.01, 4)));
    // faixa de pedestres em x = 25
    for (let z = 0.6; z < 7.6; z += 0.9) R.add(mesh(box(3.2, 0.012, 0.5), toon("#e8e4da"), V(25, 0.012, z)));
    // prédios dos dois lados (a porta do plano 10 fica no prédio de x = 12)
    const fac = ["#b7a894", "#9ea6ae", "#a99484", "#8f9a94", "#b4a4a0", "#a2a096", "#959cab"];
    const win = toon("#4c5a6c"), sill = toon("#e6e0d6");
    const building = (x: number, w: number, h: number, zf: number, side: 1 | -1, i: number, door = true) => {
      const d = 6, zc = zf - side * d / 2;
      R.add(mesh(box(w - 0.1, h, d), toon(fac[i % fac.length]), V(x, h / 2, zc), { cast: true }));
      R.add(mesh(box(w, 0.35, d + 0.3), toon("#6a5f56"), V(x, h + 0.17, zc)));
      R.add(mesh(box(w - 0.1, 0.5, 0.12), toon("#5e544c"), V(x, 3.4, zf + side * 0.06)));
      for (let wx = -w / 2 + 1.0; wx <= w / 2 - 0.9; wx += 1.6) for (let wy = 4.6; wy < h - 0.8; wy += 2.2) {
        R.add(mesh(box(0.85, 1.2, 0.05), win, V(x + wx, wy, zf + side * 0.03)));
        R.add(mesh(box(1.0, 0.08, 0.12), sill, V(x + wx, wy - 0.65, zf + side * 0.06)));
      }
      if (door) {
        R.add(mesh(box(w * 0.55, 2.4, 0.05), toon("#3e4a58"), V(x + w * 0.1, 1.35, zf + side * 0.03)));   // vitrine/porta
        R.add(mesh(box(w * 0.55 + 0.2, 0.12, 0.1), toon("#2a2a30"), V(x + w * 0.1, 2.6, zf + side * 0.06)));
      }
    };
    for (let x = -64, j = 0; x < 64; j++) { const w = 5 + (j * 41) % 4; building(x + w / 2, w, 11 + (j * 29) % 9, 11.4, -1, j + 3); x += w; }
    let i = 0;
    for (let x = -64; x < 64; i++) {
      let w = 5 + (i * 37) % 4; const h = 9 + (i * 53) % 9;
      if (x < 15 && x + w > 9) {
        if (9 - x > 0.6) { w = 9 - x; building(x + w / 2, w, h, -4.2, 1, i); }
        // prédio da porta (plano 10): fachada em pedaços, porta de vidro aberta no meio, saguão escuro atrás
        const h2 = 12;
        R.add(mesh(box(6, h2, 6), toon("#a9a39a"), V(12, h2 / 2, -10.95), { cast: true }));  // atrás do saguão
        R.add(mesh(box(2.0, h2, 0.4), toon("#a9a39a"), V(10.0, h2 / 2, -4.4)));
        R.add(mesh(box(2.0, h2, 0.4), toon("#a9a39a"), V(14.0, h2 / 2, -4.4)));
        R.add(mesh(box(2.0, h2 - 2.6, 0.4), toon("#a9a39a"), V(12, 2.6 + (h2 - 2.6) / 2, -4.4)));
        R.add(mesh(box(2.0, 2.6, 0.05), toon("#1e2229"), V(12, 1.3, -4.38 - 3.5)));               // fundo do saguão
        R.add(mesh(new THREE.PlaneGeometry(2, 3.8).rotateX(-Math.PI / 2), toon("#3a3632"), V(12, 0.13, -6.3)));
        for (const s of [-1, 1]) R.add(mesh(box(0.05, 2.6, 3.6), toon("#2a2c33"), V(12 + s * 0.98, 1.3, -6.2)));
        R.add(mesh(box(2.0, 0.05, 3.6), toon("#2a2c33"), V(12, 2.6, -6.2)));
        R.add(mesh(box(2.2, 0.16, 0.5), toon("#2a2a30"), V(12, 2.66, -4.2)));
        R.add(mesh(box(0.95, 2.3, 0.04), glass(0.3, "#a9c4d8"), V(12.5, 1.27, -4.22), { noink: true }));   // metade fechada
        R.add(mesh(box(0.06, 2.4, 0.08), toon("#2a2a30"), V(12.02, 1.3, -4.22)));
        for (let wy = 4.6; wy < h2 - 0.8; wy += 2.2) for (const wx of [-1.6, 0, 1.6]) R.add(mesh(box(0.85, 1.2, 0.05), win, V(12 + wx, wy, -4.18)));
        x = 15; continue;
      }
      building(x + w / 2, w, h, -4.2, 1, i);
      x += w;
    }
    // porta de vidro (abre pra fora, dobradiça em x = 11.05)
    this.doorPanel = new THREE.Group();
    this.doorPanel.add(mesh(box(0.9, 2.3, 0.04), glass(0.3, "#a9c4d8"), V(0.45, 1.27, 0), { noink: true }));
    for (const [px, py, w, h] of [[0.02, 1.27, 0.05, 2.3], [0.88, 1.27, 0.05, 2.3], [0.45, 2.4, 0.9, 0.06], [0.45, 0.15, 0.9, 0.06]] as number[][]) this.doorPanel.add(mesh(box(w, h, 0.06), toon("#2a2a30"), V(px, py, 0)));
    this.doorPanel.add(mesh(box(0.04, 0.4, 0.05), toon("#c8c0a8"), V(0.8, 1.2, 0.06)));
    this.doorPanel.position.set(11.05, 0, -4.22); R.add(this.doorPanel);
    // ponto de ônibus em x = -20
    const shelter = new THREE.Group();
    shelter.add(mesh(box(3.6, 0.1, 1.5), toon("#3a4048"), V(0, 2.55, 0), { cast: true }));
    shelter.add(mesh(box(3.4, 1.9, 0.04), glass(0.22), V(0, 1.45, -0.7), { noink: true }));
    for (const x of [-1.75, 1.75]) shelter.add(mesh(box(0.08, 2.5, 0.08), toon("#2a2c33"), V(x, 1.3, -0.7), { cast: true }));
    shelter.add(mesh(box(1.6, 0.06, 0.4), toon("#6a5a4a"), V(0.6, 0.55, -0.45)));
    shelter.add(mesh(box(0.7, 1.4, 0.06), toon("#d9a648"), V(-1.2, 1.4, -0.66)));    // cartaz
    shelter.position.set(-20, 0.12, -1.2); R.add(shelter);
    // árvores e postes na calçada
    for (let x = -60; x <= 60; x += 9) {
      if (Math.abs(x - 25) < 4 || Math.abs(x + 20) < 3 || Math.abs(x - 12) < 2 || (x > -9 && x < -3)) continue;
      R.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.6, 8), toon("#5a3f2c"), V(x + 0.5, 1.3, -0.1), { cast: true }));
      R.add(mesh(new THREE.SphereGeometry(1.0, 12, 10), toon("#5f7a52"), V(x + 0.5, 3.1, -0.1), { cast: true }));
    }
    for (let x = -64; x <= 64; x += 16) {
      R.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8), toon("#2a2c33"), V(x + 4.5, 2.3, 0.35), { cast: true }));
      const l = mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: "#d8d2c4" }), V(x + 4.5, 4.65, 0.35), { noink: true });
      R.add(l); this.lamps.push(l);
    }
    // carros parados no sinal (só aparecem nos planos da faixa)
    this.cars = new THREE.Group();
    const cc = ["#8a3a3a", "#3a5a8a", "#d8d4c8", "#4a4a50", "#6a7a5a", "#2a2a30"];
    ([[19.5, 2.0], [13.8, 2.0], [8.1, 2.0], [30.5, 6.0], [36.2, 6.0], [42, 6.0]] as [number, number][]).forEach(([x, z], k) => {
      const c = car(cc[k]); c.position.set(x, 0, z); if (z > 4) c.rotation.y = Math.PI; this.cars.add(c);
    });
    R.add(this.cars);

    // ============ METRÔ (x + 1000) ============
    const tile = canvasTex(256, 256, (g) => { g.fillStyle = "#cfd4d2"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "rgba(90,100,100,.35)"; g.lineWidth = 3; for (let k = 0; k <= 256; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); } }, [20, 2]);
    R.add(mesh(new THREE.PlaneGeometry(80, 16).rotateX(-Math.PI / 2), toon("#8e8a84"), V(PM, 0, 5)));
    R.add(mesh(box(80, 0.06, 0.35), toon("#d8b840"), V(PM, 0.03, -2.85)));                  // faixa amarela da borda
    R.add(mesh(box(80, 1.2, 0.2), toon("#6a6660"), V(PM, -0.6, -3.1)));
    R.add(mesh(new THREE.PlaneGeometry(80, 4).rotateX(-Math.PI / 2), toon("#3a3632"), V(PM, -1.2, -5.0)));
    R.add(mesh(new THREE.PlaneGeometry(80, 6), toonTex(tile), V(PM, 1.8, -7.0)));
    R.add(mesh(box(80, 1.0, 0.1), toon("#3a6a8a"), V(PM, 2.3, -6.95)));
    R.add(mesh(new THREE.PlaneGeometry(80, 6), toonTex(tile), V(PM, 1.8, 13)).rotateY(Math.PI));
    R.add(mesh(new THREE.PlaneGeometry(80, 22).rotateX(Math.PI / 2), toon("#5a5c60"), V(PM, 4.6, 3)));
    for (let x = -36; x <= 36; x += 6) {
      R.add(mesh(box(0.5, 4.6, 0.5), toon("#8a8e94"), V(PM + x, 2.3, -1.2), { cast: true }));
      R.add(mesh(box(2.4, 0.08, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color("#f4f8ff").multiplyScalar(1.4) }), V(PM + x + 3, 4.52, 1.0), { noink: true }));
    }
    this.train = new THREE.Group();
    this.train.add(mesh(box(60, 3.0, 2.8), toon("#c6cad0"), V(0, 0.3, 0), { cast: true }));
    this.train.add(mesh(box(60.1, 0.35, 2.82), toon("#2f6aa8"), V(0, -0.5, 0)));
    for (let x = -28; x <= 28; x += 2.2) this.train.add(mesh(box(1.5, 0.9, 2.84), toon("#2e3640"), V(x, 0.75, 0)));
    this.train.position.set(PM, 0.4, -5.0); R.add(this.train);

    // ============ ÔNIBUS POR DENTRO (x + 2000), anda pra +x ============
    const bus = new THREE.Group();
    const bodyC = toon("#d9d4c8"), seatC = toon("#4a5a7a"), pole = toon("#c9a640");
    bus.add(mesh(box(12, 0.1, 2.5), toon("#55524c"), V(0, -0.05, 0)));
    bus.add(mesh(box(12, 0.1, 2.5), bodyC, V(0, 2.35, 0)));
    for (const s of [-1, 1]) {
      bus.add(mesh(box(12, 0.95, 0.08), bodyC, V(0, 0.47, 1.2 * s)));
      bus.add(mesh(box(12, 0.45, 0.08), bodyC, V(0, 2.1, 1.2 * s)));
      for (let x = -6; x <= 6; x += 1.5) bus.add(mesh(box(0.14, 1.0, 0.1), bodyC, V(x, 1.4, 1.2 * s), { cast: true }));
      bus.add(mesh(box(12, 0.9, 0.02), glass(0.1, "#ffe0b8"), V(0, 1.4, 1.18 * s), { noink: true }));
    }
    for (let x = -5; x <= 4; x += 0.95) for (const z of [-0.78, -0.3, 0.3, 0.78]) {
      bus.add(mesh(box(0.42, 0.1, 0.44), seatC, V(x, 0.45, z), { cast: true }));
      bus.add(mesh(box(0.1, 0.62, 0.44), seatC, V(x - 0.24, 0.76, z), { cast: true }));
    }
    for (const x of [-5.5, 3.0]) bus.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.35, 8), pole, V(x, 1.17, 0.05), { cast: true }));
    bus.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 12, 8).rotateZ(Math.PI / 2), pole, V(0, 1.95, 0.05)));
    bus.position.set(PB, 0, 0); R.add(bus);
    // lá fora: prédios, árvores e postes passando (o grupo anda pra -x)
    this.outside = new THREE.Group();
    this.outside.add(mesh(new THREE.PlaneGeometry(400, 60).rotateX(-Math.PI / 2), toon("#6a6a6a"), V(0, -0.95, 0)));
    for (let k = 0; k < 40; k++) {
      const h = 6 + (k * 37) % 10;
      this.outside.add(mesh(box(5, h, 5), toon(fac[k % fac.length]), V(-100 + k * 5.4, h / 2 - 0.9, -13), { cast: true }));
      if (k % 2 === 0) {
        this.outside.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8), toon("#5a3f2c"), V(-100 + k * 5.4 + 2, 0.2, -6.5)));
        this.outside.add(mesh(new THREE.SphereGeometry(1.1, 12, 10), toon("#6f8a4c"), V(-100 + k * 5.4 + 2, 2.0, -6.5)));
      }
    }
    this.outside.position.set(PB, 0, 0); R.add(this.outside);

    // ============ SHOPPING (x + 3000) ============
    const floor = canvasTex(256, 256, (g) => { g.fillStyle = "#e2dbd0"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "rgba(120,110,100,.25)"; g.lineWidth = 2; for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); } }, [30, 10]);
    R.add(mesh(new THREE.PlaneGeometry(80, 24).rotateX(-Math.PI / 2), toonTex(floor), V(PS, 0, 0)));
    R.add(mesh(box(40, 0.4, 14), toon("#e8e2d8"), V(PS + 25, 4.8, -2), { cast: true }));            // piso de cima
    R.add(mesh(box(40, 0.4, 3), toon("#e8e2d8"), V(PS - 15, 4.8, -6.5)));
    R.add(mesh(box(40, 0.9, 0.04), glass(0.25), V(PS + 25, 5.45, 5.0), { noink: true }));
    R.add(mesh(box(40, 0.06, 0.08), toon("#9a9590"), V(PS + 25, 5.9, 5.0)));
    const store = ["#c9694a", "#4a7a9a", "#d8a840", "#6a9a6a", "#9a5a7a", "#4a8a8a"];
    for (let k = 0; k < 10; k++) {
      const x = PS - 22 + k * 5;
      R.add(mesh(box(4.6, 4.4, 0.3), toon("#efe9de"), V(x, 2.2, -8.2)));
      R.add(mesh(box(3.6, 2.6, 0.05), toon("#5a6878"), V(x, 1.4, -8.0)));
      R.add(mesh(box(3.8, 0.6, 0.1), toon(store[k % store.length]), V(x, 3.25, -7.98)));
      R.add(mesh(box(4.6, 3.6, 0.3), toon("#efe9de"), V(x + 25, 6.8, -8.2)));
      R.add(mesh(box(3.6, 2.4, 0.05), toon("#5a6878"), V(x + 25, 6.3, -8.0)));
      R.add(mesh(box(3.8, 0.5, 0.1), toon(store[(k + 3) % store.length]), V(x + 25, 7.8, -7.98)));
    }
    R.add(mesh(new THREE.PlaneGeometry(80, 24).rotateX(Math.PI / 2), toon("#f2eee6"), V(PS, 9.5, 0)));
    for (let x = -30; x <= 30; x += 5) R.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color("#fff6e4").multiplyScalar(1.5) }), V(PS + x, 9.45, 0), { noink: true }));
    for (const [x, z] of [[-9, 3], [-12, -3], [9, 6], [-16, 4]]) {
      R.add(mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.6, 14), toon("#8a6a50"), V(PS + x, 0.3, z), { cast: true }));
      R.add(mesh(new THREE.SphereGeometry(0.7, 12, 10), toon("#5f8a52"), V(PS + x, 1.1, z), { cast: true }));
    }
    // escadas rolantes: sobem de x = -5 (chão) até x = +5 (piso de cima). z = +0,7 sobe, z = -0,7 desce
    const steps = canvasTex(64, 256, (g) => { g.fillStyle = "#5c5f66"; g.fillRect(0, 0, 64, 256); g.fillStyle = "#3a3c42"; for (let k = 0; k < 256; k += 16) g.fillRect(0, k, 64, 5); }, [1, 14]);
    const L = Math.hypot(10, 5), ang = Math.atan2(5, 10);
    for (const z of [-0.7, 0.7]) {
      const run = mesh(box(L, 0.08, 1.0), toonTex(steps.clone()), V(PS, 2.5, z)); run.rotation.z = ang; R.add(run);
      const under = mesh(box(L, 0.7, 1.0), toon("#8a8c92"), V(PS + 0.15, 2.1, z)); under.rotation.z = ang; R.add(under);
      for (const s of [-1, 1]) {
        const g = mesh(box(L, 0.85, 0.03), glass(0.2), V(PS, 3.0, z + s * 0.52), { noink: true }); g.rotation.z = ang; R.add(g);
        const rail = mesh(box(L + 0.6, 0.07, 0.09), toon("#1e1f24"), V(PS, 3.45, z + s * 0.52)); rail.rotation.z = ang; R.add(rail);
        const sk = mesh(box(L, 0.2, 0.05), toon("#b9bcc2"), V(PS, 2.58, z + s * 0.52)); sk.rotation.z = ang; R.add(sk);
      }
    }
    R.add(mesh(box(1.4, 0.12, 2.6), toon("#b9bcc2"), V(PS - 5.6, 0.06, 0)));
    R.add(mesh(box(1.4, 0.12, 2.6), toon("#b9bcc2"), V(PS + 5.6, 5.06, 0)));

    // ============ GENTE ============
    this.hero = new Char(LOOK_HERO); this.heroBag = dressHero(this.hero).bag;
    this.stranger = new Char(LOOK_STRANGER); dressStranger(this.stranger);
    R.add(this.hero.root, this.stranger.root);
    for (let k = 0; k < 16; k++) { const c = new Char(ANON[k]); this.pool.push(c); R.add(c.root); }
    this.friend = new Char(LOOK_FRIEND); this.love = new Char(LOOK_LOVE); this.mentor = new Char(LOOK_MENTOR);
    this.seat = new Char(LOOK_SEAT); this.ask = new Char(LOOK_ASK); this.door = new Char(LOOK_DOOR); this.esc = new Char(LOOK_ESC);
    this.mentor.hold.add(suitcase("#4a3428"));
    R.add(this.friend.root, this.love.root, this.mentor.root, this.seat.root, this.ask.root, this.door.root, this.esc.root);
  }

  /** pose de tudo no tempo t (s do vídeo) */
  update(t: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const s = shotAt(t);
    const c = camAt(t);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.08; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const L = s.light;
    const [top, hor] = SKY[L];
    (skyMat.uniforms.top.value as THREE.Color).set(top); (skyMat.uniforms.hor.value as THREE.Color).set(hor);
    this.sky.position.copy(cam.position);
    const warm = L === "golden" || L === "bus";
    const sunDir = warm ? V(-1, 0.16, 0.35).normalize() : L === "dusk" ? V(-1, 0.25, -0.4).normalize() : V(0.35, 0.9, 0.45).normalize();
    (skyMat.uniforms.sunDir.value as THREE.Vector3).copy(L === "bus" ? V(-0.4, 0.15, -1).normalize() : sunDir);
    (skyMat.uniforms.sunCol.value as THREE.Color).set("#ffd29a");
    skyMat.uniforms.sunK.value = warm ? 1 : 0;
    const P: Record<Light, { hc: string; hg: string; hi: number; sc: string; si: number }> = {
      cold: { hc: "#dfe6f0", hg: "#8a8c90", hi: 1.25, sc: "#eef2f8", si: 1.15 },
      golden: { hc: "#ffdcc0", hg: "#7a6078", hi: 1.3, sc: "#ffb36b", si: 2.4 },
      bus: { hc: "#ffe2c4", hg: "#5a4a50", hi: 1.0, sc: "#ffb070", si: 2.0 },
      metro: { hc: "#e4eef4", hg: "#6a6c70", hi: 1.3, sc: "#f2f6ff", si: 0.9 },
      mall: { hc: "#fff4e6", hg: "#a09a90", hi: 1.35, sc: "#fff2de", si: 0.9 },
      dusk: { hc: "#9aa4cc", hg: "#3a3448", hi: 0.9, sc: "#e8b0a0", si: 0.9 },
    };
    const p = P[L];
    this.hemi.color.set(p.hc); this.hemi.groundColor.set(p.hg); this.hemi.intensity = p.hi;
    this.sun.color.set(p.sc); this.sun.intensity = p.si;
    const focus = c.look.clone();
    const sd = L === "bus" ? V(-0.35, 0.45, -1).normalize() : sunDir;
    this.sun.position.copy(focus).addScaledVector(sd, 60); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = s.id === 4 || s.id === 18 || s.id === 17 || s.id === 11 ? 18 : 9;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 5; sc.far = 140; sc.updateProjectionMatrix();
    this.lamps.forEach((l) => (l.material as THREE.MeshBasicMaterial).color.set(L === "dusk" ? new THREE.Color("#ffd9a0").multiplyScalar(2.5) : new THREE.Color("#d8d2c4")));
    this.fog.color.set(hor);
    this.fog.near = L === "metro" || L === "mall" ? 30 : 30; this.fog.far = L === "dusk" ? 160 : L === "metro" || L === "mall" ? 120 : 220;
    scene.fog = this.fog; scene.background = null;

    const blink = (k: number) => { const q = (Math.round(t * FPS) + k * 37) % 83; return q === 0 || q === 3 ? 0.5 : q === 1 || q === 2 ? 1 : 0; };
    const flap = (a: number, b: number, k = 12) => (t >= a && t < b ? Math.abs(Math.sin((t - a) * k)) : 0);
    const H = this.hero, S = this.stranger;
    const all = [H, S, this.friend, this.love, this.mentor, this.seat, this.ask, this.door, this.esc, ...this.pool];
    all.forEach((ch) => { ch.root.visible = false; ch.root.rotation.set(0, 0, 0); ch.head.rotation.y = 0; ch.hips.rotation.y = 0; ch.root.position.y = 0; });
    this.heroBag.visible = true;
    this.doorPanel.rotation.y = 0;
    this.train.visible = s.id === 3; this.outside.visible = s.id === 8;
    this.cars.visible = s.id === 4 || s.id === 18;

    /** o protagonista andando (olhando o celular) */
    const heroWalk = (x: number, z: number, ry: number, phase: number, tb: number) => {
      H.root.visible = true; H.root.position.set(x, 0.12, z); H.root.rotation.y = ry;
      H.pose({ t: tb, walk: phase, stride: 0.85, fwdR: 0.95, elbowR: 1.45, armR: 0.08, nod: 0.38, face: "neutral", blink: blink(1) });
    };
    const strangerWalk = (x: number, z: number, ry: number, phase: number, tb: number, face: "neutral" | "smile" = "neutral") => {
      S.root.visible = true; S.root.position.set(x, 0.12, z); S.root.rotation.y = ry;
      S.pose({ t: tb, walk: phase, stride: 0.9, face, blink: blink(2), nod: 0.04 });
    };
    /** figurantes andando em pistas */
    let used = 0;
    const lanes = (ls: Lane[], tb: number, k = 1, y0 = 0.12) => {
      ls.forEach((l, j) => {
        if (used >= this.pool.length) return;
        const ch = this.pool[used++];
        const d = l.dir * l.v * k * tb;
        let x = l.x, z = l.z;
        if (l.ax === "x") { x = l.x + d; if (l.lo !== undefined) x = l.lo + mod(x - l.lo, l.hi! - l.lo); }
        else { z = l.z + d; }
        ch.root.visible = true; ch.root.position.set(x, (l.y ?? 0) + y0, z);
        ch.root.rotation.y = l.ax === "x" ? (l.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (l.dir > 0 ? 0 : Math.PI);
        ch.pose({ t: tb + j, walk: (l.v * k * tb) / 1.25 + j * 0.37, stride: 0.9, face: "neutral", blink: blink(j + 5), nod: 0.04 });
      });
    };
    /** figurante parado (esperando) */
    const stand = (x: number, z: number, ry: number, j: number, y0 = 0.12) => {
      if (used >= this.pool.length) return;
      const ch = this.pool[used++];
      ch.root.visible = true; ch.root.position.set(x, y0, z); ch.root.rotation.y = ry;
      ch.pose({ t: t + j, face: "neutral", blink: blink(j + 20), fwdR: j % 2 ? 0.9 : 0.2, elbowR: j % 2 ? 1.4 : 0.4, nod: j % 2 ? 0.3 : 0.02 });
      return ch;
    };

    const id = s.id;
    // ---------------- 1, 2, 19: a calçada (loop em câmera lenta)
    if (id === 1 || id === 2 || id === 19) {
      const tt = loopT(t), k = SLOW, v = 0.95;
      heroWalk(-0.55 + v * k * tt, -1.75, Math.PI / 2, (v * k * tt) / 1.25, tt);
      strangerWalk(0.55 - v * k * tt, -1.05, -Math.PI / 2, (v * k * tt) / 1.25 + 0.5, tt + 3);
      lanes(STREET, tt, k);
    }
    // ---------------- 3: metrô
    if (id === 3) {
      const tb = t - s.a;
      H.root.visible = true; H.root.position.set(PM + 0.2, 0, 0.5); H.root.rotation.y = 0.25;
      H.pose({ t, fwdR: 0.95, elbowR: 1.45, armR: 0.08, nod: 0.4, face: "neutral", blink: blink(1) });
      S.root.visible = true; S.root.position.set(PM - 1.3, 0, -2.4); S.root.rotation.y = 0.5;
      S.pose({ t: t + 2, face: "neutral", blink: blink(2) });
      lanes(METRO, tb, 1, 0);
      this.train.position.x = PM + 70 - 32 * tb;
    }
    // ---------------- 4 e 18: faixa de pedestres vista de cima
    if (id === 4 || id === 18) {
      const tb = t - s.a, k = id === 18 ? 0.6 : 1;
      heroWalk(25.1, -1.4 + 1.0 * k * tb, 0, (1.0 * k * tb) / 1.25, t);
      if (id === 4) strangerWalk(26.0, 9.6 - 1.0 * tb, Math.PI, tb / 1.25, t);
      else { H.root.visible = false; }
      lanes(CROSS, tb, k);
      if (id === 18) lanes(STREET.slice(0, 6).map((l) => ({ ...l, x: l.x + 22 })), t, 0.6);
    }
    // ---------------- 5: ponto de ônibus
    if (id === 5) {
      H.root.visible = true; H.root.position.set(-19.6, 0.12, -0.35); H.root.rotation.y = -1.0;
      H.pose({ t, fwdR: 0.95, elbowR: 1.45, armR: 0.08, nod: 0.42, face: "neutral", blink: blink(1) });
      S.root.visible = true; S.root.position.set(-20.5, 0.12, -2.9); S.root.rotation.y = 0.2;
      S.pose({ t: t + 2, face: "neutral", blink: blink(2), tilt: 0.05 });
      stand(-21.3, -1.0, 0.1, 1); stand(-18.2, -1.1, -0.2, 2);
      lanes(STREET, t, 1);
    }
    // ---------------- 6: ombros que se esbarram (encontro em x = -8 aos 14,35 s)
    if (id === 6) {
      const u = t - 14.35, v = 1.05;
      const bump = Math.exp(-((u - 0.02) ** 2) / 0.02);
      heroWalk(-8 + v * u, -1.62, Math.PI / 2, (v * u) / 1.25, t);
      H.root.rotation.z = -0.06 * bump; H.root.position.z -= 0.05 * bump;
      const a = this.pool[used++];
      a.root.visible = true; a.root.position.set(-8 - v * u, 0.12, -1.22 + 0.05 * bump); a.root.rotation.y = -Math.PI / 2; a.root.rotation.z = 0.06 * bump;
      a.pose({ t, walk: (v * u) / 1.25 + 0.5, stride: 0.9, face: "neutral", blink: blink(9), nod: 0.04 });
      lanes(STREET, t, 1);
    }
    // ---------------- 7: rostos passando desfocados; ele no meio, de costas
    if (id === 7) {
      const tb = t - s.a;
      heroWalk(-9.0 + 0.9 * tb, -1.55, Math.PI / 2, (0.9 * tb) / 1.25, t);
      lanes(NEAR, tb, 1);
      lanes(STREET, t, 1);
    }
    // ---------------- 8: dentro do ônibus (ele olha a janela; a moça do lado olha pra ele)
    if (id === 8) {
      this.outside.position.x = PB + 40 - 7 * (t - s.a);
      this.heroBag.visible = false;
      H.root.visible = true; H.root.position.set(PB - 0.28, 0, -0.78); H.root.rotation.y = Math.PI / 2;
      H.pose({ t, fwdR: 0.5, elbowR: 1.2, fwdL: 0.3, elbowL: 1.0, face: "neutral", blink: blink(1), tilt: -0.05 });
      sit(H, 0.5); H.head.rotation.y = 0.95;
      const glance = sm((t - 18.3) / 0.35) * (1 - sm((t - 19.9) / 0.4));
      const n = this.seat;
      n.root.visible = true; n.root.position.set(PB - 0.28, 0, -0.3); n.root.rotation.y = Math.PI / 2;
      n.pose({ t: t + 1, fwdR: 0.35, elbowR: 1.2, fwdL: 0.35, elbowL: 1.2, face: glance > 0.5 ? "smile" : "neutral", blink: blink(3), tilt: 0.08 * glance });
      sit(n, 0.5); n.head.rotation.y = 0.75 * glance;
      // gente em pé no corredor, lá atrás
      const st = [[PB + 2.2, 0.1, -Math.PI / 2], [PB + 3.3, 0.0, -Math.PI / 2 - 0.4], [PB + 4.2, 0.05, -Math.PI / 2]];
      st.forEach(([x, z, ry], j) => { const ch = stand(x, z, ry, j + 3, 0); if (ch) ch.pose({ t: t + j, fwdR: 2.6, elbowR: 0.3, face: "neutral", blink: blink(j + 30) }); });
    }
    // ---------------- 9: alguém pede informação; ele responde olhando o celular
    if (id === 9) {
      const x0 = -35;
      H.root.visible = true; H.root.position.set(x0, 0.12, -1.75); H.root.rotation.y = Math.PI / 2 - 0.25;
      const ans = flap(22.4, 24.6, 11);
      const pointL = sm((t - 23.2) / 0.3) * (1 - sm((t - 24.3) / 0.3));
      H.pose({ t, fwdR: 0.95, elbowR: 1.45, armR: 0.08, nod: 0.42, face: ans > 0 ? "talk" : "neutral", mouth: ans, blink: blink(1), armL: 0.18 + 0.9 * pointL, fwdL: 0.4 * pointL, elbowL: 0.25 });
      const A = this.ask;
      const arrive = sm((t - s.a) / 0.9);
      A.root.visible = true; A.root.position.set(x0 + 1.05 + (1 - arrive) * 1.2, 0.12, -1.45); A.root.rotation.y = -Math.PI / 2 + 0.25;
      const q = flap(20.75, 22.1, 11);
      const thanks = sm((t - 24.7) / 0.3);
      A.pose({ t: t + 1, walk: arrive < 1 ? (t - s.a) * 0.9 : undefined, face: q > 0 ? "talk" : thanks > 0.5 ? "smile" : "neutral", mouth: q, blink: blink(4),
        fwdR: 0.6 + 0.3 * Math.sin(t * 3) * (q > 0 ? 1 : 0), elbowR: 1.2, tilt: 0.06, nod: thanks > 0.5 ? 0.12 : 0 });
      lanes(STREET, t, 1);
      lanes(STREET_MID.slice(0, 3), t, 1);
    }
    // ---------------- 10: segura a porta; ele sai sem olhar
    if (id === 10) {
      const tb = t - s.a;
      this.doorPanel.rotation.y = -1.35;
      const zH = -6.8 + 1.05 * tb;
      const turn = sm((zH + 3.6) / 1.2);  // sai do prédio (+z) e vira pra calçada (+x)
      heroWalk(11.55 + 0.9 * turn * Math.max(0, zH + 3.6), Math.min(zH, -3.0 + 0.3 * turn), turn * Math.PI / 2 * 0.85, (1.05 * tb) / 1.25, t);
      const D = this.door;
      D.root.visible = true; D.root.position.set(10.5, 0.12, -3.3); D.root.rotation.y = Math.PI / 2;
      const follow = clamp01((t - 26.6) / 1.4);
      const hurt = t > 27.6;
      D.pose({ t, face: hurt ? "worried" : "smile", blink: blink(5), fwdR: 1.3, armR: 0.1, elbowR: 0.25, tilt: hurt ? 0.08 : 0, nod: hurt ? 0.08 : 0 });
      D.head.rotation.y = -0.25 - 0.75 * follow;
      lanes(STREET, t, 1);
    }
    // ---------------- 11, 12: escada rolante (ele sobe em z = +0,7; a pessoa desce em z = -0,7; cruzam aos 31,6 s)
    if (id === 11 || id === 12) {
      const sp = 0.07;   // fração da escada por segundo
      const sU = 0.5 + sp * (t - 31.6), sD = 0.5 - sp * (t - 31.6);
      const onEsc = (ch: Char, u: number, z: number, ry: number) => {
        const uu = clamp01(u);
        ch.root.visible = true; ch.root.position.set(PS - 5 + 10 * uu, 5 * uu + 0.12, z); ch.root.rotation.y = ry;
      };
      onEsc(H, sU, 0.7, Math.PI / 2);
      H.pose({ t, fwdR: 0.95, elbowR: 1.45, armR: 0.08, nod: 0.38, face: "neutral", blink: blink(1), fwdL: 0.25, elbowL: 0.5 });
      // olha de relance (31,5) e desvia o olhar ("desviou", 32,04)
      const peek = sm((t - 31.35) / 0.25) * (1 - sm((t - 31.95) / 0.2));
      const away = sm((t - 32.0) / 0.35);
      H.head.rotation.y = 0.5 * peek - 0.35 * away;
      H.head.rotation.x = 0.38 - 0.3 * peek + 0.12 * away;
      const E = this.esc;
      onEsc(E, sD, -0.7, -Math.PI / 2);
      const look = sm((t - 30.4) / 0.5);
      E.pose({ t: t + 1, face: look > 0.5 ? "smile" : "neutral", blink: blink(6), fwdL: 0.25, elbowL: 0.5, nod: 0.0 });
      E.head.rotation.y = 0.85 * look;
      // ela (cachecol) lá em cima, andando, desfocada
      strangerWalk(PS + 9 + 0.8 * (t - 28.5), -1.6, Math.PI / 2, (0.8 * (t - 28.5)) / 1.25, t);
      S.root.position.y = 5.0;
      lanes(MALL, t - 28.5, 1, 0);
      MALL.forEach((l, j) => { const ch = this.pool[used - MALL.length + j]; if (ch && l.y) ch.root.position.y = 5.0; });
      stand(PS - 8, 2.2, 0.6, 7, 0);
    }
    // ---------------- 13-15: rostos em close na luz dourada (câmera lenta)
    if (id >= 13 && id <= 15) {
      const tb = t - s.a, k = 0.5;
      lanes(STREET, t, k);
      lanes(STREET_MID, t, k);
      if (id === 13) {
        const F = this.friend; F.root.visible = true;
        F.root.position.set(-2.2 - 0.95 * k * tb, 0.12, -1.75); F.root.rotation.y = -Math.PI / 2 + 0.35;
        F.pose({ t, walk: (0.95 * k * tb) / 1.25, stride: 0.8, face: tb > 1.4 ? "laugh" : "grin", blink: blink(7), tilt: 0.07, nod: -0.04 });
      }
      if (id === 14) {
        const Lv = this.love; Lv.root.visible = true;
        Lv.root.position.set(6.2, 0.12, -3.0); Lv.root.rotation.y = -0.4;
        const turnIn = sm(tb / 0.9);
        Lv.pose({ t, face: "smile", blink: blink(8), tilt: -0.1 * turnIn, nod: 0.05 });
        Lv.head.rotation.y = -0.6 + 0.6 * turnIn;
      }
      if (id === 15) {
        const M = this.mentor; M.root.visible = true;
        M.root.position.set(-4.0 - 0.9 * k * tb, 0.12, -2.0); M.root.rotation.y = -Math.PI / 2;
        const nod = Math.exp(-((t - 40.1) ** 2) / 0.05) * 0.18;
        M.pose({ t, walk: (0.9 * k * tb) / 1.25, stride: 0.75, face: "smile", blink: blink(9), nod: nod - 0.02, fwdR: 0.05, elbowR: 0.15 });
        M.head.rotation.y = 0.7 * sm((tb - 0.8) / 0.8);
      }
    }
    // ---------------- 16: ela se afasta e olha uma vez por cima do ombro
    if (id === 16) {
      const tb = t - s.a, k = 0.55;
      strangerWalk(-5.6 - 0.95 * k * tb, -1.6, -Math.PI / 2, (0.95 * k * tb) / 1.25, t);
      const back = sm((t - 42.95) / 0.5) * (1 - sm((t - 44.05) / 0.4));
      S.head.rotation.y = 1.25 * back; S.hips.rotation.y += 0.35 * back;
      lanes(STREET, t, k);
      lanes(STREET_MID.slice(0, 3), t, k);
    }
    // ---------------- 17: os dois pequenos, cada um pro seu lado
    if (id === 17) {
      const tb = t - s.a, k = 0.6;
      strangerWalk(-7.3 - 0.95 * k * tb, -1.6, -Math.PI / 2, (0.95 * k * tb) / 1.25, t);
      heroWalk(4.0 + 0.95 * k * tb, -1.7, Math.PI / 2, (0.95 * k * tb) / 1.25, t);
      lanes(STREET, t, k);
      lanes(STREET_MID, t, k);
    }
    // ---------------- 19: lanes já feitos com o bloco 1/2
    return focus;
  }
}

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number };
// 1º quadro = último quadro: de lado, na altura do peito, os dois a um passo de se cruzar
const HERO: Key = { t: 0, pos: [0, 1.32, 5.0], look: [0, 1.12, -1.4], fov: 33 };
const KEYS: Record<number, Key[]> = {
  1: [HERO, { t: 5.05, pos: [0.35, 1.3, 4.3], look: [0.3, 1.12, -1.4], fov: 32 }],
  2: [{ t: 5.05, pos: [4.7, 1.62, -0.85], look: [1.7, 1.3, -1.75], fov: 32 }, { t: 6.6, pos: [4.8, 1.62, -0.8], look: [2.1, 1.3, -1.75], fov: 31 }],
  3: [{ t: 6.6, pos: [PM + 0.6, 1.8, 9.2], look: [PM, 1.2, 0], fov: 44 }, { t: 8.4, pos: [PM + 0.4, 1.78, 8.6], look: [PM, 1.2, 0], fov: 43 }],
  4: [{ t: 8.4, pos: [29, 11, 9], look: [25, 0, 3.5], fov: 42 }, { t: 10.9, pos: [28.4, 10.6, 8.6], look: [25, 0, 3.8], fov: 40 }],
  5: [{ t: 10.9, pos: [-18.7, 1.5, 3.3], look: [-19.7, 1.3, -0.4], fov: 34 }, { t: 13.4, pos: [-18.9, 1.5, 2.8], look: [-19.7, 1.3, -0.4], fov: 32 }],
  6: [{ t: 13.4, pos: [-11.7, 1.45, -1.35], look: [-7.5, 1.25, -1.42], fov: 36 }, { t: 15.45, pos: [-9.7, 1.45, -1.35], look: [-5.4, 1.25, -1.42], fov: 36 }],
  7: [{ t: 15.45, pos: [-13.8, 1.55, -1.45], look: [-6, 1.45, -1.6], fov: 34 }, { t: 17.55, pos: [-13.4, 1.55, -1.45], look: [-6, 1.45, -1.6], fov: 33 }],
  8: [{ t: 17.55, pos: [PB - 4.3, 2.1, 0.5], look: [PB - 0.1, 1.15, -0.65], fov: 46 }, { t: 20.65, pos: [PB - 3.9, 2.06, 0.45], look: [PB - 0.1, 1.15, -0.65], fov: 44 }],
  9: [{ t: 20.65, pos: [-34.4, 1.5, 3.4], look: [-34.5, 1.2, -1.6], fov: 36 }, { t: 25.35, pos: [-34.5, 1.5, 2.9], look: [-34.5, 1.2, -1.6], fov: 34 }],
  10: [{ t: 25.35, pos: [13.6, 1.6, 1.9], look: [11.2, 1.15, -3.7], fov: 44 }, { t: 28.5, pos: [13.5, 1.6, 1.6], look: [11.5, 1.15, -3.4], fov: 43 }],
  11: [{ t: 28.5, pos: [PS + 1.5, 3.2, 10.5], look: [PS, 2.4, 0], fov: 42 }, { t: 31.45, pos: [PS + 1.0, 3.0, 9.6], look: [PS + 0.2, 2.6, 0], fov: 40 }],
  12: [{ t: 31.45, pos: [PS - 2.5, 3.85, 2.1], look: [PS, 3.95, -0.1], fov: 36 }, { t: 34.25, pos: [PS - 2.4, 3.85, 1.95], look: [PS + 0.2, 4.0, -0.1], fov: 34 }],
  13: [{ t: 34.25, pos: [-4.8, 1.6, -0.5], look: [-2.4, 1.38, -1.75], fov: 34 }, { t: 36.75, pos: [-5.4, 1.58, -0.55], look: [-3.4, 1.38, -1.75], fov: 33 }],
  14: [{ t: 36.75, pos: [5.2, 1.6, -0.75], look: [6.2, 1.42, -3.0], fov: 30 }, { t: 38.25, pos: [5.3, 1.6, -0.9], look: [6.2, 1.42, -3.0], fov: 29 }],
  15: [{ t: 38.25, pos: [-4.6, 1.6, 1.4], look: [-4.3, 1.35, -2.0], fov: 32 }, { t: 42.55, pos: [-6.6, 1.6, 1.2], look: [-6.2, 1.38, -2.0], fov: 30 }],
  16: [{ t: 42.55, pos: [-1.6, 1.75, -1.1], look: [-6.5, 1.3, -1.6], fov: 34 }, { t: 44.35, pos: [-1.8, 1.8, -1.1], look: [-7.0, 1.3, -1.6], fov: 33 }],
  17: [{ t: 44.35, pos: [-1.5, 3.2, 7.5], look: [-1.5, 0.8, -1.6], fov: 44 }, { t: 46.4, pos: [-1.5, 8.5, 10.6], look: [-1.5, 0.4, -1.6], fov: 46 }],
  18: [{ t: 46.4, pos: [19.5, 15, 9.8], look: [25, 0, 3.5], fov: 50 }, { t: 52.4, pos: [19.0, 17.5, 10.2], look: [25, 0, 3.5], fov: 48 }],
  19: [{ t: 52.4, pos: [0, 1.6, 10.0], look: [0, 1.12, -1.4], fov: 42 }, { ...HERO, t: DUR }],
};
export const camAt = (t: number): Cam => {
  const s = shotAt(t), ks = KEYS[s.id];
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  // movimento lento e constante; o último plano freia ao chegar no 1º quadro, o 1º sai devagar
  const w = s.id === 19 ? 1 - (1 - clamp01(u)) ** 1.5 : s.id === 1 ? clamp01(u) ** 2 : lerp(clamp01(u), sm(u), 0.35);
  const Lr = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  return { pos: Lr(a.pos, b.pos), look: Lr(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
export const focusAt = (t: number, w: CrossWorld): THREE.Vector3 => {
  const s = shotAt(t);
  const head = (c: Char) => c.root.position.clone().add(V(0, 1.45, 0));
  switch (s.id) {
    case 1: case 19: return V(0, 1.2, -1.4);
    case 4: case 17: case 18: return camAt(t).look;
    case 13: return head(w.friend);
    case 14: return head(w.love);
    case 15: return head(w.mentor);
    case 16: return head(w.stranger);
    case 12: return w.esc.root.position.clone().lerp(w.hero.root.position, 0.5).add(V(0, 1.45, 0));
    case 11: return V(PS, 2.6, 0.7);
    case 8: return V(PB - 0.3, 1.15, -0.5);
    case 9: return V(-34.5, 1.35, -1.6);
    case 10: return w.hero.root.position.clone().add(V(0, 1.3, 0));
    case 2: return head(w.stranger);
    default: return head(w.hero);
  }
};
export const blurAt = (t: number) => {
  const s = shotAt(t);
  if (s.id === 4 || s.id === 18) return 0;
  if (s.id === 17 || s.id === 11) return 4;
  if (s.id === 7) return 16;
  if (s.id >= 13 && s.id <= 16) return 15;
  if (s.id === 1 || s.id === 19) return 9;
  return 12;
};
export const lightAt = (t: number) => shotAt(t).light;
