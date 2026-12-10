// "Das perfekte Abendessen" — 45 s, 3D, suspense; DE + PT (10/12).
// Restaurante num mundo só. Tempos em segundos do VÍDEO (voz alemã começa em 0,3 s).
// Depois de 45 s vêm as duas cenas das opções (1 e 2), renderizadas inteiras e cortadas no meio
// na etapa separada (scripts/jantar_final.py) pra virar a tela dividida.
import * as THREE from "three";
import { Char, toon } from "../dumont3d/chars";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const DUR = 45.0;
export const OPT_LEN = 5.34;               // cada opção = do "Eins" (39,66) até 45 s
export const OPT1 = DUR, OPT2 = DUR + OPT_LEN;
export const TOTAL = Math.round((DUR + 2 * OPT_LEN) * FPS);
export const SPLIT_AT = 39.66;             // começa a tela dividida

export const T = {
  stell: 0.3, kerzen: 3.86, lacht: 5.3, denkst: 6.26, kellner: 8.42, laechelt: 9.44, mustert: 10.56, schon: 11.98, dich: 13.16,
  schreibt: 14.2, mitten: 15.34, schaust: 16.98, steckt: 18.68, ploetzlich: 20.14, bauch: 21.78, verschw: 23.18,
  fuenf: 23.96, essen: 25.14, sorgen: 26.74, halbe: 28.36, frau: 30.38, niemand: 31.36, drehst: 32.92, siehst: 34.06,
  kuessen: 36.28, ehering: 37.04, was: 38.76, eins: 39.66, zwei: 41.24,
};

type V3 = [number, number, number];
type Shot = { id: number; a: number; b: number; p0: V3; l0: V3; f0: number; p1: V3; l1: V3; f1: number; blur: number; ease?: "in" | "out" };
// câmera de cada plano: começo (p0, l0, fov0) -> fim (p1, l1, fov1). Alguns planos seguem objetos (ver update()).
const S = (id: number, a: number, b: number, p0: V3, l0: V3, f0: number, p1: V3, l1: V3, f1: number, blur = 11): Shot => ({ id, a, b, p0, l0, f0, p1, l1, f1, blur });
export const SHOTS: Shot[] = [
  S(1, 0, 2.3, [0.3, 1.75, 4.6], [0, 1.0, -0.2], 40, [0.1, 1.6, 3.4], [-0.2, 1.05, -0.1], 38, 5),
  S(2, 2.3, T.kerzen, [1.7, 1.65, 2.4], [-0.5, 1.1, 0], 40, [1.5, 1.62, 2.15], [-0.55, 1.12, 0], 38, 8),
  S(3, T.kerzen, T.lacht, [0.0, 1.5, 1.9], [0.05, 0.95, 0], 40, [0.0, 1.45, 1.7], [0.05, 0.97, 0], 38, 8),
  S(4, T.lacht, T.denkst, [-1.3, 1.6, 1.9], [0.6, 1.1, 0], 40, [-1.2, 1.58, 1.75], [0.6, 1.12, 0], 38, 8),
  S(5, T.denkst, T.kellner, [1.3, 1.6, 1.9], [-0.6, 1.1, 0], 40, [1.2, 1.58, 1.75], [-0.6, 1.12, 0], 38, 8),
  S(6, T.kellner, T.mustert, [-1.9, 1.65, 2.9], [0.4, 1.2, 0.3], 40, [-1.6, 1.6, 2.5], [0.45, 1.25, 0.4], 38, 7),
  S(7, T.mustert, T.schon, [-1.1, 1.7, -2.5], [0.55, 1.3, 0.6], 44, [-1.0, 1.68, -2.35], [0.55, 1.3, 0.6], 42, 7),
  S(8, T.schon, T.dich, [-0.6, 1.55, -2.1], [0.45, 1.25, 0.5], 42, [-0.55, 1.55, -1.95], [0.45, 1.27, 0.5], 40, 7),
  S(9, T.dich, T.schreibt, [1.4, 1.7, -1.9], [-0.55, 1.15, 0.25], 42, [1.3, 1.68, -1.8], [-0.6, 1.15, 0.25], 40, 7),
  S(10, T.schreibt, T.schaust, [0, 0, 0], [0, 0, 0], 30, [0, 0, 0], [0, 0, 0], 28, 15),                 // segue o bloquinho
  S(11, T.schaust, T.steckt, [0.8, 1.65, 2.1], [-0.5, 1.05, 0], 40, [0.7, 1.62, 1.95], [-0.5, 1.07, 0], 38, 8),
  S(12, T.steckt, T.ploetzlich, [0, 0, 0], [0, 0, 0], 34, [0, 0, 0], [0, 0, 0], 32, 13),              // segue o papel
  S(13, T.ploetzlich, T.bauch, [-2.2, 1.7, 1.0], [0.6, 1.0, 0], 40, [-2.05, 1.68, 0.95], [0.6, 1.02, 0], 38, 7),
  S(14, T.bauch, T.verschw, [0.9, 1.7, 3.9], [-0.3, 1.1, -0.4], 42, [0.6, 1.65, 3.6], [-1.0, 1.1, -0.6], 42, 6),
  S(15, T.verschw, T.fuenf, [1.6, 1.9, 2.0], [-3.0, 1.1, -1.2], 42, [1.5, 1.9, 1.9], [-3.8, 1.1, -1.5], 42, 6),
  S(16, T.fuenf, T.essen, [-3.3, 1.9, -0.6], [-4.0, 2.1, -3.45], 42, [-3.35, 1.92, -0.8], [-4.0, 2.1, -3.45], 40, 6),
  S(17, T.essen, T.sorgen, [0.05, 2.25, 0.9], [0, 0.74, -0.05], 42, [0.05, 2.1, 0.8], [0, 0.74, -0.05], 40, 8),
  S(18, T.sorgen, T.halbe, [2.6, 1.9, 3.9], [-1.6, 1.0, -0.6], 42, [2.2, 1.85, 3.6], [-3.0, 1.0, -1.2], 42, 5),
  S(19, T.halbe, T.frau, [-4.35, 1.6, 0.35], [-5.3, 1.3, -1.9], 40, [-4.45, 1.58, 0.1], [-5.35, 1.3, -1.9], 37, 9),
  S(20, T.frau, 32.2, [-3.5, 1.6, -3.0], [-5.3, 1.25, -1.95], 42, [-3.6, 1.6, -3.0], [-5.3, 1.25, -1.95], 40, 8),
  S(21, 32.2, T.siehst, [-4.2, 1.58, 0.0], [-5.0, 1.4, -1.65], 38, [-5.8, 1.75, -2.5], [4.0, 1.35, -1.5], 32, 4),
  S(22, T.siehst, T.kuessen, [-4.4, 1.6, -1.6], [5.0, 1.45, -1.45], 30, [1.2, 1.55, -1.55], [5.0, 1.5, -1.45], 30, 8),
  S(23, T.kuessen, T.ehering, [-2.9, 1.65, -1.2], [-5.0, 1.3, -1.6], 40, [-3.1, 1.63, -1.25], [-5.0, 1.32, -1.6], 38, 8),
  S(24, T.ehering, T.was, [0, 0, 0], [0, 0, 0], 30, [0, 0, 0], [0, 0, 0], 26, 16),                     // segue a aliança
  S(25, T.was, DUR, [-2.8, 1.65, -1.2], [-5.0, 1.3, -1.6], 40, [-3.0, 1.63, -1.25], [-5.0, 1.32, -1.6], 38, 8),
  // opções (enquadradas no MEIO: a etapa final corta 540 px do centro)
  S(31, OPT1, OPT2, [1.4, 1.55, -1.5], [-0.6, 1.2, -1.5], 44, [2.6, 1.55, -1.5], [0.6, 1.2, -1.5], 44, 6),
  S(32, OPT2, 999, [0.85, 1.48, 0.0], [-0.72, 1.2, 0], 40, [0.6, 1.45, 0.0], [-0.72, 1.22, 0], 36, 10),
];
export const shotAt = (t: number) => SHOTS.find((s) => t >= s.a && t < s.b) ?? SHOTS[SHOTS.length - 1];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const VA = (a: V3) => V(a[0], a[1], a[2]);
/** 0 -> 1 entre a e b (suave) */
const k = (t: number, a: number, b: number) => sm((t - a) / (b - a));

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
const GRADMAP = (toon("#fff") as THREE.MeshToonMaterial).gradientMap;
const toonTex = (map: THREE.Texture) => new THREE.MeshToonMaterial({ map, gradientMap: GRADMAP });
const glow = (c: string, mult = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(mult), toneMapped: true });

// ------------------------------------------------------------------ bonecos
const LOOK_HUSB = { shirt: "#22325a", skin: "#f1c7a0", hat: "hair" as const, hair: "#22170f", collar: true };
const LOOK_WIFE = { shirt: "#b3242c", skin: "#f3cfae", hat: "hair" as const, hair: "#6b4226", skirt: true };
const LOOK_WAIT = { shirt: "#1c1a20", skin: "#eec39b", hat: "hair" as const, hair: "#120d0a", collar: true, tie: "#1c1a20", scale: 1.1 };
const LOOK_LADY = { shirt: "#4f7a6a", skin: "#e9b98e", hat: "bun" as const, hair: "#2a201a", skirt: true };

const KISS = (t: number) => ({ t, blink: 1, face: "kiss" as const, fwdL: 1.95, elbowL: 0.7, armL: 0.5, fwdR: 1.95, elbowR: 0.7, armR: 0.5, lean: 0.08, tilt: 0.18, nod: -0.22, hop: 0.06 });
const sit = (c: Char, seatY: number) => {
  c.legL.root.rotation.x = c.legR.root.rotation.x = -1.45;
  c.legL.mid.rotation.x = c.legR.mid.rotation.x = 1.45;
  c.root.position.y = seatY - 0.62 * c.root.scale.x + 0.02;
};
const blinkAt = (t: number, i: number) => { const q = (Math.round(t * FPS) + i * 37) % 83; return q === 0 || q === 3 ? 0.5 : q === 1 || q === 2 ? 1 : 0; };
const flap = (t: number, a: number, b: number, sp = 13) => (t >= a && t < b ? Math.abs(Math.sin((t - a) * sp)) : 0);

const chair = (wood: THREE.Material) => {
  const g = new THREE.Group();
  g.add(mesh(box(0.46, 0.05, 0.46), wood, V(0, 0.45, 0), { cast: true }));
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(mesh(box(0.045, 0.45, 0.045), wood, V(x, 0.22, z), { cast: true }));
  g.add(mesh(box(0.46, 0.5, 0.045), wood, V(0, 0.72, -0.21), { cast: true }));
  return g; // encosto em -z: gire o grupo pra ficar atrás de quem senta
};
const table = (w: number, d: number, wood: THREE.Material, cloth?: THREE.Material) => {
  const g = new THREE.Group();
  g.add(mesh(box(w, 0.05, d), wood, V(0, 0.72, 0), { cast: true }));
  if (cloth) g.add(mesh(box(w * 0.42, 0.006, d + 0.02), cloth, V(0, 0.748, 0)));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(box(0.06, 0.72, 0.06), wood, V(x * (w / 2 - 0.06), 0.36, z * (d / 2 - 0.06)), { cast: true }));
  return g;
};
const glass = (wine: string) => {
  const g = new THREE.Group();
  const gm = new THREE.MeshToonMaterial({ color: "#dfe8ee", gradientMap: GRADMAP, transparent: true, opacity: 0.45 });
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.008, 16), gm, V(0, 0.004, 0)));
  g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), gm, V(0, 0.05, 0)));
  g.add(mesh(new THREE.CylinderGeometry(0.042, 0.022, 0.09, 18, 1, true), gm, V(0, 0.135, 0)));
  g.add(mesh(new THREE.CylinderGeometry(0.034, 0.022, 0.04, 18), toon(wine), V(0, 0.112, 0)));
  // brilho no vidro (bloom)
  g.add(mesh(new THREE.PlaneGeometry(0.008, 0.06), glow("#fff4dc", 2.4), V(0.025, 0.14, 0.035), { noink: true }));
  return g;
};
const plate = (food: string[], steam: boolean) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.02, 28), toon("#f6f2ea"), V(0, 0.01, 0), { cast: true }));
  const meat = mesh(new THREE.SphereGeometry(0.075, 14, 10), toon(food[0]), V(-0.02, 0.03, 0.01), { cast: true }); meat.scale.set(1.3, 0.35, 0.9); g.add(meat);
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.SphereGeometry(0.028, 10, 8), toon(food[1]), V(0.06 + (i % 2) * 0.02, 0.035, -0.04 + i * 0.025)));
  g.userData.steam = steam;
  return g;
};

export class DinnerWorld {
  root = new THREE.Group();
  hemi = new THREE.HemisphereLight("#ffe2c0", "#4a3020", 0.8);
  key = new THREE.DirectionalLight("#ffd8a8", 1.2);
  pend: THREE.PointLight[] = []; bulbs: THREE.Mesh[] = [];
  candleL = new THREE.PointLight("#ffb060", 1.2, 2.5, 1.8);
  candle: THREE.Mesh; flame: THREE.Mesh;
  winMat: THREE.MeshBasicMaterial;
  husb: Char; wife: Char; waiter: Char; lady: Char;
  diners: { c: Char; ry: number; i: number }[] = [];
  menu: THREE.Group; pad: THREE.Mesh; note: THREE.Mesh; bag: THREE.Group; phone: THREE.Group;
  ring: THREE.Mesh; ringGlint: THREE.Mesh;
  plateH: THREE.Group; plateW: THREE.Group; steam: THREE.Mesh[] = [];
  handMin: THREE.Mesh; handHour: THREE.Mesh;
  ladyDoor: THREE.Group; kitchenDoor: THREE.Group;
  wifeChair: THREE.Group; husbChair: THREE.Group;
  fog = new THREE.Fog("#3a2a22", 14, 40);

  constructor() {
    const R = this.root;
    R.add(this.hemi, this.key, this.key.target);
    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0003; this.key.shadow.normalBias = 0.02;
    const sc = this.key.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 40;
    this.key.position.set(-3, 9, 6); this.key.target.position.set(0, 0, 0);

    // ---------- sala: piso de tábuas, paredes creme com lambri, teto de vigas
    const floor = canvasTex(512, 512, (g) => {
      g.fillStyle = "#6e4329"; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 32) { g.fillStyle = y % 64 ? "#77492d" : "#6a3f26"; g.fillRect(0, y, 512, 30); g.fillStyle = "rgba(20,10,5,.55)"; g.fillRect(0, y + 30, 512, 2); g.fillRect(((y * 7) % 400) + 40, y, 2, 30); }
    }, [5, 5]);
    R.add(mesh(new THREE.PlaneGeometry(13, 10).rotateX(-Math.PI / 2), toonTex(floor), V(0, 0, 1)));
    const cream = toon("#d9c29a"), panel = toon("#5a3520"), beam = toon("#3e2616");
    // parede do fundo (z = -3.5) com janelão no meio (x -1.8..1.8, y 0.9..2.7)
    const H = 3.2, ZB = -3.5;
    R.add(mesh(box(4.7, H, 0.2), cream, V(-4.15, H / 2, ZB - 0.1)));
    R.add(mesh(box(4.7, H, 0.2), cream, V(4.15, H / 2, ZB - 0.1)));
    R.add(mesh(box(3.6, 0.9, 0.2), cream, V(0, 0.45, ZB - 0.1)));
    R.add(mesh(box(3.6, 0.5, 0.2), cream, V(0, 2.95, ZB - 0.1)));
    for (const x of [-6, 6]) R.add(mesh(box(0.2, H, 10), cream, V(x + Math.sign(x) * 0.1, H / 2, 1.5)));
    // lambri de madeira (até 1 m)
    R.add(mesh(box(12, 1.0, 0.04), panel, V(0, 0.5, ZB + 0.02)));
    for (const x of [-6, 6]) R.add(mesh(box(0.04, 1.0, 10), panel, V(x - Math.sign(x) * 0.02, 0.5, 1.5)));
    // teto e vigas
    R.add(mesh(box(12.4, 0.1, 10), toon("#4a2e1c"), V(0, H + 0.05, 1.5)));
    for (let z = -3; z <= 5; z += 1.6) R.add(mesh(box(12, 0.18, 0.16), beam, V(0, H - 0.09, z)));
    // janelão: rua ao anoitecer (vidro "pintado", sem luz da cena)
    const street = canvasTex(512, 256, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#28345e"); gr.addColorStop(0.55, "#7a5a7a"); gr.addColorStop(0.75, "#d88a5a"); gr.addColorStop(1, "#3a3036");
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      const hs = ["#3a3348", "#433a52", "#362f44"];
      for (let i = 0; i < 9; i++) {
        const x = i * 60 - 10, h = 110 + ((i * 37) % 50); g.fillStyle = hs[i % 3]; g.fillRect(x, 256 - h, 58, h);
        g.beginPath(); g.moveTo(x - 2, 256 - h); g.lineTo(x + 29, 256 - h - 26); g.lineTo(x + 60, 256 - h); g.fill();
        for (let wy = 256 - h + 14; wy < 230; wy += 26) for (const wx of [8, 34]) { g.fillStyle = (i + wy + wx) % 3 ? "#f2c46a" : "#2a2538"; g.fillRect(x + wx, wy, 14, 16); }
      }
      g.fillStyle = "#1e1a22"; g.fillRect(0, 236, 512, 20);
      g.fillStyle = "#ffd98a"; for (const x of [120, 380]) { g.fillRect(x, 150, 4, 90); g.beginPath(); g.arc(x + 2, 148, 9, 0, 7); g.fill(); }
    });
    this.winMat = new THREE.MeshBasicMaterial({ map: street });
    R.add(mesh(new THREE.PlaneGeometry(3.6, 1.8), this.winMat, V(0, 1.8, ZB - 0.15), { noink: true }));
    const frame = toon("#3a2416");
    for (const x of [-1.8, 0, 1.8]) R.add(mesh(box(0.08, 1.9, 0.12), frame, V(x, 1.8, ZB)));
    for (const y of [0.88, 1.8, 2.72]) R.add(mesh(box(3.7, 0.08, 0.12), frame, V(0, y, ZB)));
    R.add(mesh(box(3.8, 0.06, 0.3), frame, V(0, 0.86, ZB + 0.1)));
    // quadros na parede
    for (const [x, c] of [[-3.0, "#6a7a5a"], [3.2, "#7a5a4a"], [4.6, "#5a6a7a"]] as [number, string][]) {
      R.add(mesh(box(0.7, 0.55, 0.04), frame, V(x, 2.0, ZB + 0.03)));
      R.add(mesh(box(0.58, 0.43, 0.02), toon(c), V(x, 2.0, ZB + 0.06)));
    }

    // ---------- relógio de parede (perto do corredor do banheiro)
    const clockFace = canvasTex(256, 256, (g) => {
      g.fillStyle = "#f4ead2"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
      g.fillStyle = "#2a1d16"; g.font = "bold 34px serif"; g.textAlign = "center"; g.textBaseline = "middle";
      for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillText(String(i), 128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); }
    });
    const CK = V(-4.0, 2.4, ZB + 0.02);
    R.add(mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 40).rotateX(Math.PI / 2), toon("#3a2416"), CK.clone().add(V(0, 0, 0.02))));
    R.add(mesh(new THREE.CircleGeometry(0.29, 40), new THREE.MeshToonMaterial({ map: clockFace, gradientMap: GRADMAP }), CK.clone().add(V(0, 0, 0.055)), { noink: true }));
    const handG = (len: number, w: number) => { const g = box(w, len, 0.012); g.translate(0, len / 2 - 0.03, 0); return g; };
    this.handMin = mesh(handG(0.24, 0.018), toon("#1a1210"), CK.clone().add(V(0, 0, 0.07)), { noink: true });
    this.handHour = mesh(handG(0.16, 0.026), toon("#1a1210"), CK.clone().add(V(0, 0, 0.075)), { noink: true });
    R.add(this.handMin, this.handHour);

    // ---------- porta do banheiro feminino (parede esquerda, x = -6, z = -2.2) + placa
    const doorWood = toon("#5a3a26");
    const mkDoor = (hingeAt: THREE.Vector3, w: number, col: THREE.Material, sign?: THREE.Texture, port?: boolean) => {
      const g = new THREE.Group(); g.position.copy(hingeAt);
      const d = mesh(box(0.05, 2.05, w), col, V(0, 1.025, w / 2), { cast: true }); g.add(d);
      if (sign) { const s = mesh(new THREE.PlaneGeometry(0.36, 0.36).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: sign }), V(0.03, 1.55, w / 2), { noink: true }); g.add(s); }
      if (port) { const p = mesh(new THREE.CircleGeometry(0.16, 24).rotateY(Math.PI / 2), glow("#ffe6b0", 1.6), V(0.03, 1.5, w / 2), { noink: true }); g.add(p); }
      g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), toon("#c9a24a"), V(0.05, 1.0, w - 0.1)));
      return g;
    };
    const damen = canvasTex(256, 256, (g) => {
      g.fillStyle = "#2a1d16"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#f4ead2";
      g.beginPath(); g.arc(128, 62, 24, 0, 7); g.fill();
      g.beginPath(); g.moveTo(128, 90); g.lineTo(178, 178); g.lineTo(78, 178); g.closePath(); g.fill();
      g.fillRect(108, 176, 12, 34); g.fillRect(136, 176, 12, 34);
      g.font = "bold 40px sans-serif"; g.textAlign = "center"; g.fillText("DAMEN", 128, 246);
    });
    this.ladyDoor = mkDoor(V(-5.97, 0, -2.65), 0.92, doorWood, damen);
    R.add(this.ladyDoor);
    R.add(mesh(box(0.06, 2.25, 1.12), toon("#2e1c12"), V(-5.99, 1.12, -2.19)));
    // corredor estreito: duas paredinhas formando o nicho do banheiro
    R.add(mesh(box(0.3, H, 0.14), cream, V(-5.85, H / 2, -1.25)));

    // ---------- porta vai-e-vem da cozinha (parede direita, x = 6, z = -0.3)
    this.kitchenDoor = mkDoor(V(5.97, 0, -0.75), 0.9, toon("#4a2e1c"), undefined, true);
    this.kitchenDoor.rotation.y = Math.PI;
    this.kitchenDoor.position.set(5.97, 0, 0.15);
    R.add(this.kitchenDoor);
    R.add(mesh(box(0.06, 2.25, 1.1), toon("#2e1c12"), V(5.99, 1.12, -0.3)));

    // ---------- luminárias pendentes (luz quente) sobre as mesas
    const pendAt: V3[] = [[0, 2.25, 0], [-3.2, 2.3, 1.8], [3.2, 2.3, 1.9], [3.0, 2.3, -2.6], [5.0, 2.35, -1.5]];
    pendAt.forEach(([x, y, z], i) => {
      R.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, H - y, 6), toon("#1a1210"), V(x, (H + y) / 2 + 0.1, z)));
      R.add(mesh(new THREE.ConeGeometry(0.26, 0.22, 24, 1, true), new THREE.MeshToonMaterial({ color: "#2a3a30", gradientMap: GRADMAP, side: THREE.DoubleSide }), V(x, y + 0.1, z)));
      const b = mesh(new THREE.SphereGeometry(0.07, 12, 10), glow("#ffd9a0", 3), V(x, y, z), { noink: true }); R.add(b); this.bulbs.push(b);
      const l = new THREE.PointLight("#ffc27a", i === 0 ? 7 : 5, 6.5, 1.5); l.position.set(x, y - 0.05, z); R.add(l); this.pend.push(l);
    });

    // ---------- mesa do casal (origem)
    const wood = toon("#5a3520"), cloth = toon("#cbbfa6");
    R.add(table(1.1, 0.8, wood, cloth));
    this.husbChair = chair(wood); this.husbChair.position.set(-0.78, 0, 0); this.husbChair.rotation.y = Math.PI / 2; R.add(this.husbChair);
    this.wifeChair = chair(wood); this.wifeChair.position.set(0.78, 0, 0); this.wifeChair.rotation.y = -Math.PI / 2; R.add(this.wifeChair);
    // vela
    this.candle = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 16), toon("#f4ecd8"), V(0, 0.83, 0), { cast: true });
    this.candle.geometry.translate(0, 0, 0);
    R.add(this.candle);
    R.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 16), toon("#b08a3a"), V(0, 0.76, 0)));
    this.flame = mesh(new THREE.SphereGeometry(0.018, 10, 8), glow("#ffc060", 4), V(0, 0.93, 0), { noink: true });
    this.flame.scale.set(1, 2.1, 1);
    R.add(this.flame);
    this.candleL.position.set(0, 1.0, 0); R.add(this.candleL);
    // taças e garrafa
    const gW = glass("#6a0f1e"); gW.position.set(0.3, 0.75, -0.2); R.add(gW);
    const gH = glass("#6a0f1e"); gH.position.set(-0.3, 0.75, 0.2); R.add(gH);
    const bottle = new THREE.Group();
    bottle.add(mesh(new THREE.CylinderGeometry(0.04, 0.042, 0.24, 16), toon("#1e3a26"), V(0, 0.12, 0), { cast: true }));
    bottle.add(mesh(new THREE.CylinderGeometry(0.014, 0.03, 0.1, 12), toon("#1e3a26"), V(0, 0.29, 0)));
    bottle.add(mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.08, 16), toon("#efe2c0"), V(0, 0.12, 0)));
    bottle.position.set(0.05, 0.75, -0.3); R.add(bottle);
    // pratos (chegam em "Dein Essen kommt")
    this.plateH = plate(["#b06a2a", "#6a9a3a"], true); this.plateH.position.set(-0.3, 0.75, -0.02); R.add(this.plateH);
    this.plateW = plate(["#8a6a4a", "#7a8a6a"], false); this.plateW.position.set(0.3, 0.75, 0.04); R.add(this.plateW);
    for (let i = 0; i < 5; i++) { const s = mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.3, depthWrite: false }), V(0, 0, 0), { noink: true }); R.add(s); this.steam.push(s); }
    // bolsa da esposa (na cadeira dela, do lado da câmera)
    this.bag = new THREE.Group();
    this.bag.add(mesh(box(0.26, 0.17, 0.1), toon("#2a1a1a"), V(0, 0.085, 0), { cast: true }));
    this.bag.add(mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 20, Math.PI), toon("#c9a24a"), V(0, 0.17, 0)));
    this.bag.position.set(0.98, 0.5, 0.32); this.bag.rotation.y = 0.3; R.add(this.bag);

    // ---------- outras mesas com gente (murmúrio)
    const others: [number, number][] = [[-3.2, 1.8], [3.2, 1.9], [3.0, -2.6]];
    const dl = [
      { shirt: "#6a7a8a", skin: "#f1c7a0", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#8a6070", skin: "#c99067", hat: "bun" as const, hair: "#1d1612", skirt: true },
      { shirt: "#5a6a50", skin: "#ffe0bf", hat: "hair" as const, hair: "#d8d8d8", mustache: true }, { shirt: "#7a5a8a", skin: "#e9b98e", hat: "curly" as const, hair: "#2a201a", skirt: true },
      { shirt: "#4a5a6a", skin: "#8a5a3c", hat: "hair" as const, hair: "#1d1612" }, { shirt: "#9a7a50", skin: "#ffe0bf", hat: "bun" as const, hair: "#c9893a", skirt: true },
    ];
    others.forEach(([x, z], j) => {
      const t = table(0.9, 0.7, wood, cloth); t.position.set(x, 0, z); R.add(t);
      const cn = mesh(new THREE.SphereGeometry(0.02, 8, 6), glow("#ffc060", 4), V(x, 0.82, z), { noink: true }); cn.scale.set(1, 2, 1); R.add(cn);
      for (const s of [-1, 1]) {
        const ch = chair(wood); ch.position.set(x + s * 0.68, 0, z); ch.rotation.y = -s * Math.PI / 2; R.add(ch);
        const c = new Char(dl[j * 2 + (s > 0 ? 1 : 0)]); c.root.position.set(x + s * 0.62, 0, z); R.add(c.root);
        this.diners.push({ c, ry: -s * Math.PI / 2, i: j * 2 + (s > 0 ? 1 : 0) });
      }
    });

    // ---------- personagens principais
    this.husb = new Char(LOOK_HUSB); this.wife = new Char(LOOK_WIFE); this.waiter = new Char(LOOK_WAIT); this.lady = new Char(LOOK_LADY);
    R.add(this.husb.root, this.wife.root, this.waiter.root, this.lady.root);
    // esposa: cabelo solto até o ombro + brincos dourados + aliança na mão esquerda
    const hairBack = mesh(new THREE.CapsuleGeometry(0.27, 0.12, 6, 20), toon("#6b4226"), V(0, -0.1, -0.13), { cast: true });
    hairBack.scale.set(1.17, 1, 0.7); this.wife.head.add(hairBack); hairBack.scale.x = 1.05;
    const gold = glow("#f0c060", 1.3);
    for (const s of [-1, 1]) this.wife.head.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), gold, V(s * 0.3, -0.12, 0.05), { noink: true }));
    this.ring = mesh(new THREE.TorusGeometry(0.03, 0.011, 8, 20), glow("#f6c850", 1.6), V(0, -0.03, 0.02), { noink: true });
    this.ring.rotation.x = Math.PI / 2; this.wife.armL.tip.add(this.ring);
    this.ringGlint = mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.25, "rgba(255,220,140,.6)"); gr.addColorStop(1, "rgba(255,200,100,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.fillStyle = "rgba(255,255,240,.95)"; g.fillRect(60, 0, 8, 128); g.fillRect(0, 60, 128, 8);
    }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(3, 3, 3) }), V(0, 0, 0), { noink: true });
    R.add(this.ringGlint);
    // garçom: avental branco na cintura + peito de camisa branca
    this.waiter.hips.add(mesh(box(0.44, 0.58, 0.02), toon("#f3efe6"), V(0, 0.62, 0.2), { cast: true }));
    this.waiter.body.add(mesh(box(0.12, 0.3, 0.02), toon("#f3efe6"), V(0, 0.42, 0.175)));
    // bloquinho na mão esquerda do garçom, caneta na direita
    this.pad = mesh(box(0.13, 0.17, 0.012), new THREE.MeshBasicMaterial({ map: canvasTex(256, 330, (g) => {
      g.fillStyle = "#fbf7ec"; g.fillRect(0, 0, 256, 330); g.strokeStyle = "#b8c8e0"; g.lineWidth = 2;
      for (let y = 40; y < 330; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
      g.fillStyle = "#2a3a6a"; g.font = "italic 30px serif";
      ["Tisch 7", "1x Schnitzel", "1x Forelle", "1x Rotwein"].forEach((s, i) => g.fillText(s, 18, 32 + i * 34));
      g.fillStyle = "#c01818"; g.font = "bold italic 34px serif"; g.fillText("0176 482 913", 14, 205); g.fillText("Ruf mich an ♥", 20, 245);
    }) }), V(0, -0.06, 0.06), { noink: true });
    this.pad.rotation.set(-0.9, 0, Math.PI); this.waiter.armL.tip.add(this.pad);
    const pen = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 8), toon("#1a1a2a"), V(0, -0.05, 0.03)); pen.rotation.x = 1.2; this.waiter.hold.add(pen);
    // o papelzinho com o número (sai do bloquinho, vai pra mesa, depois pra bolsa)
    this.note = mesh(new THREE.PlaneGeometry(0.11, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(220, 140, (g) => {
      g.fillStyle = "#fbf7ec"; g.fillRect(0, 0, 220, 140); g.fillStyle = "#c01818"; g.font = "bold italic 34px serif"; g.fillText("0176 482", 12, 58); g.fillText("913 ♥", 40, 108);
    }) }), V(0, 0, 0), { noink: true });
    R.add(this.note);
    // cardápio do marido
    this.menu = new THREE.Group();
    this.menu.add(mesh(box(0.012, 0.36, 0.26), toon("#5a1a1a"), V(0, 0, 0), { cast: true }));
    this.menu.add(mesh(new THREE.PlaneGeometry(0.22, 0.3).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(200, 280, (g) => {
      g.fillStyle = "#f4ead2"; g.fillRect(0, 0, 200, 280); g.fillStyle = "#3a2416"; g.font = "bold 26px serif"; g.textAlign = "center"; g.fillText("Speisekarte", 100, 40);
      g.font = "16px serif"; for (let i = 0; i < 9; i++) g.fillRect(30, 70 + i * 22, 100 + ((i * 37) % 40), 6);
    }) }), V(-0.008, 0, 0), { noink: true }));
    R.add(this.menu);
    // celular do marido (na mão direita)
    this.phone = new THREE.Group();
    this.phone.add(mesh(box(0.075, 0.15, 0.012), toon("#1a1a22"), V(0, -0.07, 0.03)));
    this.phone.add(mesh(new THREE.PlaneGeometry(0.065, 0.13), glow("#9ec8ff", 1.3), V(0, -0.07, 0.037), { noink: true }));
    this.phone.rotation.x = -1.0;
    this.husb.hold.add(this.phone);
  }

  /** pose de tudo no tempo t (s do vídeo) */
  update(t: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): { focus: THREE.Vector3; blur: number; cold: number } {
    const s = shotAt(t);
    const opt = t >= OPT1;
    // frio: entra no silêncio antes do "Du drehst dich um"
    const cold = opt ? 1 : k(t, 32.3, 33.6);
    const hc = new THREE.Color("#ffe2c0").lerp(new THREE.Color("#7f95cc"), cold);
    this.hemi.color.copy(hc); this.hemi.groundColor.set(new THREE.Color("#4a3020").lerp(new THREE.Color("#141a30"), cold));
    this.hemi.intensity = lerp(0.85, 0.55, cold);
    this.key.color.set(new THREE.Color("#ffd8a8").lerp(new THREE.Color("#9fb4f0"), cold)); this.key.intensity = lerp(1.1, 0.9, cold);
    this.pend.forEach((l, i) => { l.color.set(new THREE.Color("#ffc27a").lerp(new THREE.Color("#b8c8ff"), cold)); l.intensity = lerp(i === 0 ? 7 : 5, 2.2, cold); });
    this.bulbs.forEach((b) => (b.material as THREE.MeshBasicMaterial).color.set(new THREE.Color("#ffd9a0").lerp(new THREE.Color("#c8d4ff"), cold).multiplyScalar(lerp(3, 1.6, cold))));
    this.winMat.color.set(new THREE.Color("#ffffff").lerp(new THREE.Color("#5a6aa8"), cold));
    this.fog.color.set(new THREE.Color("#3a2a22").lerp(new THREE.Color("#141a2e"), cold));
    scene.fog = this.fog; scene.background = new THREE.Color("#1a1210");

    // ---------- vela: diminui enquanto ela some
    const melt = opt ? (t >= OPT2 ? 0.35 : 1) : lerp(1, 0.35, k(t, T.fuenf, T.halbe));
    this.candle.scale.y = melt; this.candle.position.y = 0.76 + 0.08 * melt;
    const fl = 1 + Math.sin(t * 23) * 0.08 + Math.sin(t * 37) * 0.05;
    this.flame.position.y = 0.76 + 0.16 * melt + 0.03; this.flame.scale.set(fl, 2.1 * fl, fl);
    this.candleL.position.y = this.flame.position.y + 0.06; this.candleL.intensity = 1.2 * fl * (1 - 0.5 * cold);
    this.flame.visible = !(t >= OPT1 && t < OPT2);

    // ---------- relógio: anda normal, dispara entre "Fünf Minuten" e a meia hora
    const mins = 20 + (t < T.fuenf ? t / 60 : (t - T.fuenf) * 6 + (t - T.fuenf) ** 2 * 1.2);
    this.handMin.rotation.z = -(mins / 60) * Math.PI * 2; this.handHour.rotation.z = -((8 + mins / 60) / 12) * Math.PI * 2;

    // ---------- pratos
    const served = t >= T.essen - 0.3 && !(t >= OPT1 && t < OPT2);
    this.plateH.visible = this.plateW.visible = served;
    this.steam.forEach((m, i) => {
      m.visible = served && !opt && t < T.halbe;
      const ph = ((t * 0.45 + i / 5) % 1);
      m.position.set(-0.3 + Math.sin(t * 2 + i) * 0.03, 0.8 + ph * 0.35, -0.02 + Math.cos(t * 1.7 + i) * 0.02);
      m.scale.setScalar(0.6 + ph * 1.4); (m.material as THREE.MeshBasicMaterial).opacity = 0.28 * (1 - ph);
    });

    // ---------- outras mesas: conversam, riem (nas cenas frias ficam paradas e olhando)
    this.diners.forEach((d) => {
      d.c.root.rotation.y = d.ry;
      const on = Math.sin(t * 0.7 + d.i * 1.9) > 0;
      const m = !opt && cold < 0.5 && on ? flap(t, 0, 99, 9 + d.i) : 0;
      d.c.pose({ t: t + d.i, face: m > 0 ? "talk" : d.i % 3 === 0 ? "laugh" : "smile", mouth: m, blink: blinkAt(t, d.i + 10), fwdR: 0.7 + Math.sin(t * 1.3 + d.i) * 0.15, elbowR: 1.2, fwdL: 0.6, elbowL: 1.3 });
      sit(d.c, 0.47);
    });

    // ---------- marido
    const H = this.husb;
    this.phone.visible = (t >= T.halbe && t < T.frau + 0.6) && !opt;
    let hp = V(-0.72, 0, 0), hry = Math.PI / 2, hSit = true, hWalk: number | undefined;
    const hBase = { t: t + 1.3, blink: blinkAt(t, 2) } as const;
    let hPose: Parameters<Char["pose"]>[0] = { ...hBase, face: "smile", fwdL: 0.75, elbowL: 1.2, fwdR: 0.75, elbowR: 1.2, tilt: -0.04 };
    if (!opt) {
      if (t < T.kerzen) hPose = { ...hPose, face: "grin", nod: 0.02 };
      else if (t < T.lacht) { const m = flap(t, T.kerzen + 0.1, T.lacht, 12); hPose = { ...hPose, face: m > 0 ? "talk" : "grin", mouth: m, fwdR: 0.9 + Math.sin(t * 5) * 0.25, elbowR: 1.4, armR: 0.35 }; }
      else if (t < T.kellner) hPose = { ...hPose, face: t < T.denkst ? "laugh" : "proud", tilt: -0.12 + Math.sin(t * 1.2) * 0.03, nod: 0.04 };
      else if (t < T.schaust) {
        // ignorado: sorriso some, levanta a mão como quem quer pedir
        const ign = k(t, T.dich, T.dich + 0.4);
        hPose = { ...hPose, face: t < T.dich ? "smile" : "neutral", fwdR: lerp(0.75, 1.9, ign * (t < T.schreibt ? 1 : 0)), elbowR: lerp(1.2, 0.6, ign), tilt: lerp(0, 0.12, ign) };
      } else if (t < T.ploetzlich) hPose = { ...hPose, face: "neutral", fwdL: 1.05, elbowL: 1.35, fwdR: 1.05, elbowR: 1.35, nod: 0.22 };
      else if (t < T.sorgen) hPose = { ...hPose, face: t < T.bauch ? "shock" : "worried", tilt: t > T.bauch ? 0.1 : 0, nod: -0.02 };
      else if (t < T.halbe) {
        // levanta e vai atrás dela
        const u = k(t, T.sorgen, T.sorgen + 0.5);
        hSit = u < 0.5; hWalk = u >= 0.5 ? (t - T.sorgen) * 1.7 : undefined;
        const w = clamp01((t - T.sorgen - 0.45) / 1.3);
        hp = V(lerp(-0.72, -0.9, u), 0, lerp(0, 0.55, u)).lerp(V(-5.0, 0, -1.65), sm(w) * 0.55 + w * 0.45);
        hry = w > 0 ? Math.atan2(-5.0 - -0.9, -1.65 - 0.55) : Math.PI / 2 + u * 0.6;
        if (w >= 1) hWalk = undefined;
        hPose = { ...hBase, walk: hWalk, face: "worried", nod: 0.04 };
      } else if (t < T.drehst) {
        // na porta do banheiro, de frente pra porta (-x): celular, olha o relógio
        hSit = false; hp = V(-5.0, 0, -1.65); hry = -Math.PI / 2 + 0.95;
        const look = t > 29.4 && t < 30.2 ? 1 : 0;
        hPose = { ...hBase, face: t > T.niemand ? "shock" : "worried", fwdR: 1.05, elbowR: 1.7, nod: look ? -0.25 : 0.28, tilt: look ? 0 : 0.05 };
        if (t > T.frau + 0.6) hPose = { ...hPose, fwdR: 0.2, elbowR: 0.3, nod: 0 };
        H.head.rotation.y = 0;
      } else {
        // vira (32,92 -> 33,6) e vê
        hSit = false; hp = V(-5.0, 0, -1.65);
        const u = k(t, T.drehst, T.drehst + 0.75);
        hry = lerp(-Math.PI / 2 + 0.95, -Math.PI * 1.5, u);
        const shock = t > T.kuessen - 0.1 ? 1 : 0;
        hPose = { ...hBase, blink: shock ? 0 : blinkAt(t, 2), face: t < T.siehst ? "neutral" : t < T.was ? "shock" : "angry", fwdL: 0.15, fwdR: 0.15, armL: 0.25, armR: 0.25, elbowL: 0.4, elbowR: 0.4, lean: shock ? 0.05 : 0, nod: t > T.was ? 0.1 : 0 };
      }
    } else if (t < OPT2) {
      // opção 1: vai pra cima do garçom, punhos fechados
      hSit = false; const u = (t - OPT1) / OPT_LEN;
      hp = V(lerp(-2.6, 1.2, u), 0, -1.5); hry = Math.PI / 2;
      hPose = { ...hBase, walk: (t - OPT1) * 1.9, stride: 1.2, face: "angry", fwdL: 0.5, fwdR: 0.5, elbowL: 1.9, elbowR: 1.9, armL: 0.35, armR: 0.35, lean: -0.12, nod: 0.12 };
    } else {
      // opção 2: de volta à mesa, sorriso falso
      hPose = { ...hBase, face: "grin", blink: 0, fwdL: 0.75, elbowL: 1.2, fwdR: 0.95 + Math.sin(t * 1.5) * 0.04, elbowR: 1.5, tilt: 0.08 + Math.sin(t * 0.8) * 0.03, nod: -0.04 };
    }
    H.pose(hPose);
    H.root.position.copy(hp); H.root.rotation.y = hry;
    if (hSit) sit(H, 0.47); else H.root.position.y = 0;
    H.root.visible = true;
    // cardápio na frente dele (só enquanto lê)
    this.menu.visible = !opt && t >= T.dich + 0.6 && t < T.ploetzlich + 0.3;
    this.menu.position.set(-0.4, 1.06, 0); this.menu.rotation.set(0, 0, 0.35);

    // ---------- esposa
    const W = this.wife;
    let wp = V(0.72, 0, 0), wry = -Math.PI / 2, wSit = true, wVis = true;
    let wPose: Parameters<Char["pose"]>[0] = { t, blink: blinkAt(t, 1), face: "smile", fwdL: 0.75, elbowL: 1.25, fwdR: 0.75, elbowR: 1.25, tilt: 0.06 };
    this.ring.visible = true;
    if (!opt) {
      if (t < T.lacht) wPose = { ...wPose, face: t < T.kerzen ? "grin" : "smile", fwdR: t > T.kerzen - 0.3 ? 1.2 : 0.75, elbowR: t > T.kerzen - 0.3 ? 1.9 : 1.25 }; // segura a taça
      else if (t < T.kellner) wPose = { ...wPose, face: "laugh", lean: 0.1 + Math.abs(Math.sin(t * 7)) * 0.05 * (t < T.denkst + 0.6 ? 1 : 0.2), fwdL: 1.3, elbowL: 2.0, tilt: 0.15 };
      else if (t < T.steckt) wPose = { ...wPose, face: t < T.schreibt ? "grin" : "smile", tilt: -0.14, nod: -0.06, fwdR: 1.3, elbowR: 2.1 }; // mão no queixo, olhando o garçom
      else if (t < T.ploetzlich) {
        // pega o papel e guarda na bolsa (bolsa do lado +z dela = braço direito)
        const r = k(t, T.steckt, T.steckt + 0.5), d = k(t, T.steckt + 0.6, T.steckt + 1.2);
        wPose = { ...wPose, face: "grin", fwdR: lerp(1.0, 0.25, d), armR: lerp(0.2, 0.55, d), elbowR: lerp(0.5, 0.2, d) * (0.5 + 0.5 * r), nod: 0.1, tilt: 0.1 };
      } else if (t < T.verschw) {
        // dor de barriga exagerada, levanta rápido
        const up = k(t, T.bauch + 0.5, T.bauch + 0.9);
        const m = flap(t, T.bauch, T.verschw - 0.15, 12);
        wPose = { ...wPose, face: m > 0 ? "talk" : "worried", mouth: m, fwdL: 0.55, elbowL: 2.1, fwdR: 0.55, elbowR: 2.1, lean: lerp(-0.14 - Math.abs(Math.sin(t * 9)) * 0.04, -0.06, up), squash: lerp(0.06, 0, up), tilt: -0.15 };
        wSit = up < 0.5;
        if (t > T.bauch + 1.0) { const w = (t - T.bauch - 1.0) * 1.6; wp = V(0.72 - w * 0.95, 0, 0.55 - w * 0.28); wry = Math.atan2(-0.95, -0.28); wPose = { ...wPose, walk: w * 1.1, lean: -0.08 }; }
        else if (!wSit) wp = V(0.72, 0, 0.5);
      } else if (t < T.siehst - 0.3) { wVis = false; }
      else {
        // beijando o garçom do lado da cozinha (de frente pra +z; ele de frente pra -z)
        wSit = false; wp = V(5.0, 0, -1.78); wry = 0;
        wPose = KISS(t);
      }
    } else if (t < OPT2) {
      // opção 1: os dois ainda abraçados lá no fundo
      wSit = false; wp = V(5.0, 0, -1.78); wry = 0;
      wPose = KISS(t);
    } else wVis = false;
    W.root.visible = wVis;
    W.pose(wPose); W.root.position.copy(wp); W.root.rotation.y = wry;
    if (wSit) sit(W, 0.47); else W.root.position.y = 0;

    // ---------- garçom
    const G = this.waiter;
    let gp = V(0.55, 0, 0.88), gry = Math.PI - 0.22, gVis = true;
    let gPose: Parameters<Char["pose"]>[0] = { t: t + 0.7, blink: blinkAt(t, 3), face: "grin", fwdL: 1.15, elbowL: 1.0, fwdR: 1.1, elbowR: 1.2, tilt: 0.1, lean: -0.03 };
    if (!opt) {
      if (t < T.kellner) gVis = false;
      else if (t < T.laechelt) {
        // entra pela direita
        const u = (t - T.kellner) / (T.laechelt - T.kellner);
        gp = V(lerp(3.2, 0.55, u), 0, lerp(2.6, 0.88, u)); gry = Math.atan2(-2.65, -1.72);
        gPose = { ...gPose, walk: (t - T.kellner) * 1.6, fwdL: 0.9, elbowL: 1.1, fwdR: 0.2, elbowR: 0.3 };
      } else if (t < T.schreibt) {
        const look = t >= T.mustert && t < T.schon ? Math.sin((t - T.mustert) / (T.schon - T.mustert) * Math.PI) : 0; // olha de cima a baixo
        const m = flap(t, T.schon, T.dich - 0.2, 12);
        gPose = { ...gPose, face: m > 0 ? "talk" : "grin", mouth: m, nod: 0.05 + look * 0.4, tilt: 0.14, fwdR: 0.6 + (m > 0 ? 0.3 : 0), elbowR: 1.0 };
      } else if (t < T.schaust + 0.3) {
        // escreve (caneta mexendo)
        gPose = { ...gPose, face: "grin", nod: 0.3, fwdL: 1.15, elbowL: 1.0, fwdR: 1.05 + Math.sin(t * 22) * 0.04, elbowR: 1.25 + Math.sin(t * 17) * 0.06, armR: 0.05 };
      } else if (t < T.steckt) {
        // pisca pra ela e vai embora
        const u = clamp01((t - T.schaust - 0.6) / 1.4);
        gp = V(lerp(0.55, 3.6, u), 0, lerp(0.88, -0.2, u)); gry = u > 0 ? Math.atan2(3.05, -1.08) : gry;
        gPose = { ...gPose, walk: u > 0 ? (t - T.schaust) * 1.6 : undefined, face: "grin", blink: t < T.schaust + 0.5 ? 1 : blinkAt(t, 3) };
      } else if (t < T.siehst - 0.3) gVis = false;
      else { gp = V(5.0, 0, -1.2); gry = Math.PI; gPose = { t, blink: 1, face: "kiss", fwdL: 1.6, elbowL: 1.4, armL: 0.35, fwdR: 1.6, elbowR: 1.4, armR: 0.35, nod: 0.3, lean: -0.05 }; }
    } else if (t < OPT2) { gp = V(5.0, 0, -1.2); gry = Math.PI; gPose = { t, blink: 1, face: "kiss", fwdL: 1.6, elbowL: 1.4, armL: 0.35, fwdR: 1.6, elbowR: 1.4, armR: 0.35, nod: 0.3, lean: -0.05 }; }
    else gVis = false;
    G.root.visible = gVis; G.pose(gPose); G.root.position.copy(gp); G.root.rotation.y = gry;
    this.pad.visible = !opt && t < T.schaust + 0.6;

    // ---------- moça que sai do banheiro (balança a cabeça)
    const L = this.lady;
    const ladyOn = !opt && t >= T.frau - 0.2 && t < T.drehst;
    L.root.visible = ladyOn;
    const door = !opt && t > T.frau - 0.3 && t < T.frau + 0.9 ? Math.sin(clamp01((t - T.frau + 0.3) / 1.2) * Math.PI) : 0;
    this.ladyDoor.rotation.y = door * 1.3;
    if (ladyOn) {
      const u = k(t, T.frau - 0.2, T.frau + 0.6);
      L.root.position.set(lerp(-6.2, -5.35, u), 0, -2.3); L.root.rotation.y = t < T.frau + 0.6 ? Math.PI / 2 : Math.PI / 2 + 0.7;
      const m = flap(t, T.niemand - 0.05, T.niemand + 0.6, 12);
      L.pose({ t, walk: u < 1 ? t * 1.6 : undefined, face: m > 0 ? "talk" : "neutral", mouth: m, blink: blinkAt(t, 9), fwdR: 0.3, elbowR: 0.5 });
      L.head.rotation.y = t > T.niemand - 0.1 ? Math.sin((t - T.niemand) * 11) * 0.35 * Math.max(0, 1 - (t - T.niemand) / 1.2) : 0;
    } else L.head.rotation.y = 0;
    // porta da cozinha balança um pouco (alguém acabou de passar)
    this.kitchenDoor.rotation.y = Math.PI + (t > T.siehst - 0.4 && t < T.siehst + 2 && !opt ? Math.sin((t - T.siehst + 0.4) * 5) * 0.3 * Math.exp(-(t - T.siehst + 0.4) * 1.2) : 0);

    // ---------- papel com o número: bloquinho -> mesa -> mão dela -> bolsa
    this.root.updateMatrixWorld(true);
    const padW = this.pad.getWorldPosition(V(0, 0, 0));
    const tableSpot = V(0.42, 0.752, 0.18), bagSpot = V(0.98, 0.66, 0.32);
    const hand = W.armR.tip.getWorldPosition(V(0, 0, 0));
    this.note.visible = !opt && t >= T.mitten + 0.5 && t < T.steckt + 1.25;
    if (t < T.schaust + 0.4) { this.note.position.copy(padW).add(V(0.0, 0.004, 0.0)); this.note.quaternion.copy(this.pad.getWorldQuaternion(new THREE.Quaternion())); this.note.translateZ(0.008); this.note.translateY(-0.03); }
    else if (t < T.steckt + 0.45) { this.note.position.copy(tableSpot); this.note.rotation.set(-Math.PI / 2, 0, 0.4); }
    else { this.note.position.copy(hand).lerp(bagSpot, k(t, T.steckt + 0.7, T.steckt + 1.2)); this.note.rotation.set(-0.6, 0.3, 0.2); }

    // aliança: brilho
    const ringW = this.ring.getWorldPosition(V(0, 0, 0));
    this.ringGlint.position.copy(ringW).add(V(0, 0.01, 0));
    this.ringGlint.quaternion.copy(cam.quaternion);
    const g = t >= T.ehering && t < T.was ? 0.6 + 0.6 * Math.max(0, Math.sin((t - T.ehering) * 3.2)) : t >= T.siehst ? 0.25 : 0;
    this.ringGlint.visible = g > 0 && W.root.visible;
    this.ringGlint.scale.setScalar((0.4 + g * 0.8) * (s.id === 24 ? 2.2 : 1));

    // ---------- câmera
    const u = (t - s.a) / Math.max(0.01, s.b - s.a);
    const w = lerp(clamp01(u), sm(u), 0.4);
    let pos = VA(s.p0).lerp(VA(s.p1), w), look = VA(s.l0).lerp(VA(s.l1), w);
    let fov = lerp(s.f0, s.f1, w);
    if (s.id === 10) {
      if (t < T.mitten) { look = V(0.45, 1.1, 0.5); pos = V(-0.4 + w * 0.05, 1.75, -2.7); fov = 42; }   // garçom escrevendo, de frente
      else { look = padW.clone(); pos = padW.clone().add(V(-0.55, 0.32, 0.35)); fov = 34; }          // o número no papel
    }
    if (s.id === 12) { look = V(0.85, 0.8, 0.2); pos = V(2.1 - w * 0.08, 1.45, 1.9 - w * 0.06); fov = 40; }
    if (s.id === 24) { look = V(5.0, 1.45, -1.48); pos = V(2.6 + w * 0.2, 1.6, -1.5); fov = 30; }
    if (s.id === 21) {
      // gira devagar em volta dele até ficar atrás, olhando pra cozinha
      const q = sm((t - 32.35) / 1.55);
      const a = lerp(Math.atan2(1.65, 0.8), Math.atan2(-0.85, -0.8) + Math.PI * 2, q);
      const r = lerp(1.83, 1.17, q);
      pos = V(Math.max(-5.8, -5.0 + Math.cos(a) * r), lerp(1.58, 1.72, q), -1.65 + Math.sin(a) * r);
      look = V(-5.0, 1.45, -1.62).lerp(V(5.0, 1.4, -1.5), sm((t - 33.1) / 0.9));
      fov = lerp(38, 30, sm((t - 33.1) / 0.9));
    }
    if (s.id === 7) { const q = Math.sin(clamp01(u) * Math.PI); look = V(0.72, lerp(1.35, 0.72, q), 0); } // desce e sobe
    if (s.id === 31) { const hh = H.root.position; pos = V(hh.x + 2.4, 1.55, -1.4); look = V(hh.x, 1.15, -1.5); fov = 46; } // vem vindo na direção da câmera
    // tremidinha no choque
    const kick = false && t > T.kuessen && t < T.kuessen + 0.25 ? Math.sin(t * 90) * 0.01 * (1 - (t - T.kuessen) / 0.25) : 0;
    cam.position.copy(pos).add(V(0, kick, 0)); cam.up.set(0, 1, 0); cam.lookAt(look);
    cam.fov = fov; cam.near = 0.05; cam.far = 80; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // foco
    let focus = look.clone();
    if ([2, 5, 23, 25, 32].includes(s.id)) focus = H.head.getWorldPosition(V(0, 0, 0));
    if ([4, 13].includes(s.id)) focus = W.head.getWorldPosition(V(0, 0, 0));
    if ([8].includes(s.id)) focus = G.head.getWorldPosition(V(0, 0, 0));
    if (s.id === 3) focus = V(0.3, 0.88, -0.2);
    if (s.id === 11) focus = H.head.getWorldPosition(V(0, 0, 0));
    return { focus, blur: s.blur, cold };
  }
}
