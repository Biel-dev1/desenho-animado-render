// "Eines Tages wird jemand deinen Namen zum letzten Mal aussprechen" — 30 s, 3D, melancólico, loop (10/12).
// Dois lugares num mundo só: o parque com o lago (origem; entardecer e noite) e a rua (x + 1000; dia nublado).
// Tempos em segundos do VÍDEO (a voz começa em 0,4 s).
import * as THREE from "three";
import { Char, toon, Pose } from "../dumont3d/chars";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const VOICE_OFFSET = 0.4;
export const DUR = 30.0;
export const TOTAL = Math.round(DUR * FPS);
export type Light = "dusk" | "cool" | "night";
export type Shot = { id: number; a: number; b: number; light: Light };
export const T = {
  eines: 0.48, aussprechen: 3.44, niemand: 4.56, freund: 7.44, vielleicht2: 8.4, mutter: 9.0, oder: 9.76,
  es: 12.24, kein: 14.4, einfach: 16.44, gespraech: 17.16, irgendwann: 19.28, stimme: 22.88, namen2: 24.6,
  verrueckt: 26.24, eines2: 27.88, jemand2: 28.92, end: DUR,
};
export const SHOTS: Shot[] = [
  { id: 1, a: 0, b: 4.5, light: "dusk" },
  { id: 2, a: 4.5, b: 6.4, light: "dusk" },
  { id: 3, a: 6.4, b: 8.25, light: "cool" },
  { id: 4, a: 8.25, b: 9.65, light: "cool" },
  { id: 5, a: 9.65, b: 12.15, light: "cool" },
  { id: 6, a: 12.15, b: 16.0, light: "cool" },
  { id: 7, a: 16.0, b: 19.15, light: "dusk" },
  { id: 8, a: 19.15, b: 22.9, light: "night" },
  { id: 9, a: 22.9, b: 26.2, light: "night" },
  { id: 10, a: 26.2, b: 99, light: "dusk" },
];
export const shotAt = (t: number) => SHOTS.find((s) => t >= s.a && t < s.b) ?? SHOTS[SHOTS.length - 1];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PX = 1000;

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

// ------------------------------------------------------------------ céu
const SKY: Record<Light, [string, string]> = { dusk: ["#2b3a6b", "#f0a77c"], cool: ["#6f88ad", "#cfd8e4"], night: ["#050918", "#16204a"] };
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
const LOOK_YOU = { shirt: "#3f6f7f", skin: "#f1c7a0", hat: "hair" as const, hair: "#3a2418" };
const LOOK_FRIEND = { shirt: "#a8564a", skin: "#e9b98e", hat: "curly" as const, hair: "#2a201a" };
const LOOK_MOM = { shirt: "#7a6a9a", skin: "#f1c7a0", hat: "bun" as const, hair: "#6a4a30", skirt: true };
const LOOK_OLD = { shirt: "#5a6a50", skin: "#ffe0bf", hat: "bowler" as const, hatCol: "#3a3430", hair: "#e4e4e4", mustache: true };

/** senta o boneco: coxa pra frente, canela pra baixo; quadril na altura do assento */
const sit = (c: Char, seatY: number) => {
  c.legL.root.rotation.x = c.legR.root.rotation.x = -1.45;
  c.legL.mid.rotation.x = c.legR.mid.rotation.x = 1.45;
  c.root.position.y = seatY - 0.62 * (c.root.scale.x) + 0.02;
};

// folhas caindo
const leafGeo = new THREE.PlaneGeometry(0.09, 0.06);
const LEAF_COLS = ["#c8742c", "#d89a3a", "#a84a2a", "#e0b048"];

export class NameWorld {
  root = new THREE.Group();
  sky: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.0);
  sun = new THREE.DirectionalLight("#fff3e0", 2.4);
  lamp = new THREE.PointLight("#ffc77a", 0, 9, 1.6);
  lampBulb: THREE.Mesh;
  fog = new THREE.Fog("#bcd6f0", 40, 260);
  you: Char; friend: Char;
  walkers: { c: Char; x0: number; z: number; sp: number; dir: number }[] = [];
  // rua
  s1: Char; s2: Char; mom: Char; youStreet: Char; old: Char; youCafe: Char;
  extras: { c: Char; x: number; z: number; ry: number; talk: boolean }[] = [];
  leaves: THREE.Mesh[] = [];
  water: THREE.Mesh;

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.02;

    // ============ PARQUE ============
    const grass = canvasTex(512, 512, (g) => {
      g.fillStyle = "#6a9a52"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) { g.strokeStyle = i % 3 ? "rgba(40,90,40,.3)" : "rgba(190,210,120,.25)"; g.lineWidth = 3; const x = (i * 97) % 512, y = (i * 211) % 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 12); g.stroke(); }
    }, [40, 40]);
    R.add(mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), toonTex(grass), V(0, 0, 40)));
    // caminho
    const path = canvasTex(256, 256, (g) => { g.fillStyle = "#cdbb9a"; g.fillRect(0, 0, 256, 256); g.fillStyle = "rgba(120,100,80,.18)"; for (let i = 0; i < 300; i++) g.fillRect((i * 53) % 256, (i * 97) % 256, 3, 3); }, [20, 1]);
    R.add(mesh(new THREE.PlaneGeometry(60, 2.2).rotateX(-Math.PI / 2), toonTex(path), V(0, 0.01, 1.9)));
    // lago
    this.water = mesh(new THREE.PlaneGeometry(260, 140).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: "#3e5f8a", gradientMap: (toon("#fff") as THREE.MeshToonMaterial).gradientMap }), V(0, -0.05, -75));
    R.add(this.water);
    R.add(mesh(box(260, 0.3, 0.6), toon("#8a8070"), V(0, 0.0, -5.2)));
    // grade de ferro na beira
    for (let x = -14; x <= 14; x += 1.2) R.add(mesh(box(0.05, 0.9, 0.05), toon("#2a2a30"), V(x, 0.45, -4.9)));
    R.add(mesh(box(28, 0.06, 0.06), toon("#2a2a30"), V(0, 0.88, -4.9)));
    // margem do outro lado: árvores e prédios ao longe (silhuetas)
    for (let i = 0; i < 26; i++) {
      const x = -90 + i * 7.3 + (i % 3) * 2, h = 10 + ((i * 37) % 16);
      R.add(mesh(box(6, h, 5), toon(["#4a4a66", "#3f4560", "#55506a"][i % 3]), V(x, h / 2, -150 - (i % 2) * 6)));
    }
    for (let i = 0; i < 20; i++) R.add(mesh(new THREE.SphereGeometry(3 + (i % 3), 10, 8), toon("#3f5a48"), V(-60 + i * 6.5, 2, -142)));
    // banco
    const wood = toon("#7a5236"), iron = toon("#26262c");
    const bench = new THREE.Group();
    for (let i = 0; i < 3; i++) bench.add(mesh(box(1.9, 0.05, 0.13), wood, V(0, 0.45, -0.18 + i * 0.15), { cast: true }));
    for (let i = 0; i < 2; i++) { const b = mesh(box(1.9, 0.12, 0.04), wood, V(0, 0.7 + i * 0.17, 0.28), { cast: true }); b.rotation.x = -0.18; bench.add(b); }
    for (const x of [-0.85, 0.85]) { bench.add(mesh(box(0.06, 0.45, 0.5), iron, V(x, 0.22, 0.02), { cast: true })); bench.add(mesh(box(0.06, 0.5, 0.06), iron, V(x, 0.7, 0.3), { cast: true })); }
    bench.position.set(0, 0, 0); R.add(bench);
    // poste de luz
    R.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 10), iron, V(1.7, 1.8, 0.4), { cast: true }));
    this.lampBulb = mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffe2b0" }), V(1.7, 3.65, 0.4), { noink: true });
    R.add(this.lampBulb);
    R.add(mesh(new THREE.ConeGeometry(0.32, 0.25, 12), iron, V(1.7, 3.85, 0.4)));
    this.lamp.position.set(1.7, 3.5, 0.4); R.add(this.lamp);
    this.lamp.castShadow = false;
    // árvores do parque
    for (const [x, z, s] of [[-4.5, 0.5, 1.3], [5.5, 1, 1.1], [-8, 4, 1.5], [9, 5, 1.4], [-3, 7, 1.2], [4, 9, 1.5], [-12, -2, 1.6], [13, -1, 1.5]] as [number, number, number][]) {
      R.add(mesh(new THREE.CylinderGeometry(0.15 * s, 0.22 * s, 2.6 * s, 8), toon("#5a3f2c"), V(x, 1.3 * s, z), { cast: true }));
      R.add(mesh(new THREE.SphereGeometry(1.4 * s, 14, 10), toon(["#c0782e", "#a8642a", "#6f8a3c"][Math.abs(Math.round(x)) % 3]), V(x, 3.1 * s, z), { cast: true }));
    }
    // os dois no banco (de frente pro lago = -z)
    this.you = new Char(LOOK_YOU); this.friend = new Char(LOOK_FRIEND);
    this.you.root.position.set(0.42, 0, 0); this.friend.root.position.set(-0.42, 0, 0);
    this.you.root.rotation.y = this.friend.root.rotation.y = Math.PI;
    R.add(this.you.root, this.friend.root);
    // gente passando no caminho (cena 2)
    const wl = [
      { shirt: "#556070", skin: "#f1c7a0", hat: "hair" as const, hair: "#2a201a" }, { shirt: "#8a6a50", skin: "#c99067", hat: "cap" as const, hatCol: "#3a3a44" },
      { shirt: "#6a5a7a", skin: "#ffe0bf", hat: "bun" as const, hair: "#c9893a", skirt: true }, { shirt: "#4a6a5a", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612" },
    ];
    wl.forEach((l, i) => { const c = new Char(l); R.add(c.root); this.walkers.push({ c, x0: [-7, 4, -2, 9][i], z: 1.65 + (i % 2) * 0.5, sp: 0.95 + (i % 3) * 0.12, dir: i % 2 ? -1 : 1 }); });
    // folhas
    for (let i = 0; i < 46; i++) {
      const m = new THREE.Mesh(leafGeo, new THREE.MeshBasicMaterial({ color: LEAF_COLS[i % 4], side: THREE.DoubleSide }));
      m.layers.set(NOINK); R.add(m); this.leaves.push(m);
    }

    // ============ RUA (dia nublado) ============
    const cob = canvasTex(512, 512, (g) => {
      g.fillStyle = "#9a958c"; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = "rgba(60,55,50,.35)"; g.lineWidth = 4;
      for (let y = 0; y < 512; y += 48) for (let x = (y / 48) % 2 ? 24 : 0; x < 512; x += 48) g.strokeRect(x, y, 48, 48);
    }, [40, 10]);
    R.add(mesh(new THREE.PlaneGeometry(120, 30).rotateX(-Math.PI / 2), toonTex(cob), V(PX, 0, 0)));
    R.add(mesh(box(120, 0.15, 2.4), toon("#b8b2a6"), V(PX, 0.07, -4.6)));
    const hc = ["#c9b8a0", "#a8b4b8", "#b8a090", "#9aa8a0", "#c4b0a8", "#b0a898", "#a0a8b8"];
    for (let i = 0; i < 14; i++) {
      const x = PX - 26 + i * 4.1, h = 7 + (i % 3) * 1.5;
      R.add(mesh(box(4.0, h, 5), toon(hc[i % hc.length]), V(x, h / 2, -8.3), { cast: true }));
      R.add(mesh(box(4.2, 0.3, 5.2), toon("#6a5a50"), V(x, h + 0.15, -8.3)));
      for (const wx of [-1.0, 1.0]) for (let wy = 3.3; wy < h - 0.6; wy += 2.0) {
        R.add(mesh(box(0.8, 1.1, 0.05), toon("#4f6078"), V(x + wx, wy, -5.78)));
        R.add(mesh(box(0.95, 0.08, 0.1), toon("#efe9de"), V(x + wx, wy - 0.6, -5.75)));
      }
      R.add(mesh(box(0.95, 2.0, 0.06), toon(["#5a3a2a", "#3a4a5a", "#4a5a3a"][i % 3]), V(x, 1.0, -5.77)));
    }
    // porta da mãe (casa i=4) — moldura clara
    R.add(mesh(box(1.15, 2.2, 0.04), toon("#efe9de"), V(PX - 26 + 4 * 4.1, 1.1, -5.79)));
    // café com toldo
    const cx = PX + 6;
    const awn = mesh(box(4.0, 0.08, 1.6), toon("#8a3a3a"), V(cx, 2.7, -5.0), { cast: true }); awn.rotation.x = 0.25; R.add(awn);
    const table = new THREE.Group();
    table.add(mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 20), toon("#efe9de"), V(0, 1.05, 0), { cast: true }));
    table.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 8), iron, V(0, 0.52, 0), { cast: true }));
    for (const x of [-0.15, 0.14]) { table.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.09, 12), toon("#ffffff"), V(x, 1.12, 0.05), { cast: true })); }
    table.position.set(cx, 0, -2.2); R.add(table);
    // árvores e postes na calçada
    for (let i = 0; i < 6; i++) {
      R.add(mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.4, 8), toon("#5a3f2c"), V(PX - 20 + i * 8, 1.2, -3.6), { cast: true }));
      R.add(mesh(new THREE.SphereGeometry(1.1, 12, 10), toon("#5f7a48"), V(PX - 20 + i * 8, 3.0, -3.6), { cast: true }));
    }
    this.s1 = new Char(LOOK_YOU); this.s2 = new Char(LOOK_FRIEND);
    this.mom = new Char(LOOK_MOM); this.youStreet = new Char(LOOK_YOU);
    this.old = new Char(LOOK_OLD); this.youCafe = new Char(LOOK_YOU);
    R.add(this.s1.root, this.s2.root, this.mom.root, this.youStreet.root, this.old.root, this.youCafe.root);
    const el = [
      { shirt: "#6a7a8a", skin: "#f1c7a0", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#8a7060", skin: "#c99067", hat: "bun" as const, hair: "#1d1612", skirt: true },
      { shirt: "#5a6a7a", skin: "#ffe0bf", hat: "cap" as const, hatCol: "#4a4a50" }, { shirt: "#7a5a6a", skin: "#e9b98e", hat: "curly" as const, hair: "#2a201a" },
      { shirt: "#607060", skin: "#8a5a3c", hat: "hair" as const, hair: "#1d1612" }, { shirt: "#8a8070", skin: "#ffe0bf", hat: "bowler" as const, hatCol: "#3a3430", hair: "#d8d8d8" },
    ];
    const ex: [number, number, number, boolean][] = [[-14, -3.9, 0.9, true], [-13.2, -3.9, -2.2, true], [-3, -4.2, 0.3, false], [2.5, -1.0, 2.6, true], [3.3, -1.1, -0.6, true], [11, -4.0, 1.4, false]];
    ex.forEach(([x, z, ry, talk], i) => { const c = new Char(el[i]); R.add(c.root); this.extras.push({ c, x: PX + x, z, ry, talk }); });
  }

  /** pose de tudo no tempo t (s do vídeo); devolve o ponto de foco */
  update(t: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): THREE.Vector3 {
    const s = shotAt(t);
    const c = camAt(t);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const L = s.light;
    const [top, hor] = SKY[L];
    (skyMat.uniforms.top.value as THREE.Color).set(top); (skyMat.uniforms.hor.value as THREE.Color).set(hor);
    this.sky.position.copy(cam.position);
    const sunDir = L === "dusk" ? V(0.25, 0.1, -1).normalize() : L === "cool" ? V(0.4, 0.85, 0.35).normalize() : V(-0.4, 0.7, -0.5).normalize();
    (skyMat.uniforms.sunDir.value as THREE.Vector3).copy(sunDir);
    (skyMat.uniforms.sunCol.value as THREE.Color).set(L === "dusk" ? "#ffd29a" : "#dfe8ff");
    skyMat.uniforms.sunK.value = L === "dusk" ? 1 : L === "night" ? 0.25 : 0;
    this.hemi.color.set(L === "dusk" ? "#a8b4e0" : L === "cool" ? "#e4ebf5" : "#5a6aa8");
    this.hemi.groundColor.set(L === "dusk" ? "#6a5068" : L === "cool" ? "#8a8a88" : "#141a30");
    this.hemi.intensity = L === "dusk" ? 0.75 : L === "cool" ? 1.15 : 0.32;
    this.sun.color.set(L === "dusk" ? "#ffad66" : L === "cool" ? "#eef3fb" : "#8fa6e0");
    this.sun.intensity = L === "dusk" ? 2.6 : L === "cool" ? 1.3 : 0.45;
    const focus = c.look.clone();
    this.sun.position.copy(focus).addScaledVector(sunDir, 60); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = s.id === 6 ? 16 : 9;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 5; sc.far = 140; sc.updateProjectionMatrix();
    const night = L === "night";
    this.lamp.intensity = night ? 14 : 0;
    (this.lampBulb.material as THREE.MeshBasicMaterial).color.set(night ? new THREE.Color("#ffd9a0").multiplyScalar(3) : new THREE.Color("#d8d2c4"));
    (this.water.material as THREE.MeshToonMaterial).color.set(L === "dusk" ? "#6a5f8a" : night ? "#141c38" : "#4a6280");
    this.fog.color.set(hor); this.fog.near = night ? 15 : 35; this.fog.far = night ? 90 : 220;
    scene.fog = this.fog; scene.background = null;

    const blink = (i: number) => { const k = (Math.round(t * FPS) + i * 37) % 83; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
    const flap = (a: number, b: number, k = 13) => (t >= a && t < b ? Math.abs(Math.sin((t - a) * k)) : 0);
    const park = s.id <= 2 || s.id >= 7;
    const benchPeople = s.id === 1 || s.id === 2 || s.id === 7 || s.id === 10;
    // ---------- banco
    this.you.root.visible = this.friend.root.visible = benchPeople;
    if (benchPeople) {
      // o amigo fala; "você" escuta e sorri, às vezes responde
      const fTalk = flap(T.eines, T.aussprechen + 0.85) + flap(5.0, 6.2) + flap(16.3, 18.6) + flap(T.verrueckt, T.jemand2 + 0.6);
      const yTalk = flap(19.2, 19.2) ;
      this.friend.pose({ t, face: fTalk > 0 ? "talk" : "smile", mouth: fTalk, blink: blink(1), tilt: 0.06, armR: 0.3, fwdR: fTalk > 0 ? 0.5 + Math.sin(t * 2) * 0.1 : 0.35, elbowR: 1.2, fwdL: 0.35, elbowL: 1.1 });
      this.you.pose({ t: t + 1.3, face: yTalk > 0 ? "talk" : "smile", mouth: yTalk, blink: blink(2), tilt: -0.1 + Math.sin(t * 0.7) * 0.03, nod: 0.06, fwdL: 0.35, elbowL: 1.1, fwdR: 0.35, elbowR: 1.1 });
      this.friend.root.rotation.y = Math.PI - 0.25; this.you.root.rotation.y = Math.PI + 0.2;
      sit(this.friend, 0.47); sit(this.you, 0.47);
    }
    // ---------- gente passando (cena 2)
    this.walkers.forEach((w, i) => {
      w.c.root.visible = s.id === 2;
      if (s.id !== 2) return;
      const x = w.x0 + w.dir * w.sp * (t - 4.5) * 1.1;
      w.c.root.position.set(x, 0, w.z); w.c.root.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      w.c.pose({ t, walk: t * 1.6 * w.sp + i * 0.4, face: "neutral", blink: blink(i + 4), nod: 0.05 });
    });
    // ---------- folhas caindo no parque
    this.leaves.forEach((m, i) => {
      m.visible = park && (night || i % 2 === 0);
      if (!m.visible) return;
      const span = 9, fall = 3.4, sp = 0.35 + (i % 5) * 0.06;
      const ph = ((t * sp + i * 0.137) % 1 + 1) % 1;
      const bx = ((i * 2.31) % span) - span / 2 + (s.id >= 8 && s.id <= 9 ? 1.2 : 0);
      const bz = ((i * 1.73) % 6) - 3.2;
      m.position.set(bx + Math.sin(t * 1.3 + i) * 0.4, 0.1 + fall * (1 - ph) + 0.4, bz + Math.cos(t * 0.9 + i) * 0.25);
      m.rotation.set(t * 1.7 + i, t * 1.1 + i * 2, t * 0.8);
    });
    // ---------- rua
    const street = s.id >= 3 && s.id <= 6;
    for (const ch of [this.s1, this.s2, this.mom, this.youStreet, this.old, this.youCafe]) ch.root.visible = street;
    this.extras.forEach((e) => (e.c.root.visible = street));
    if (street) {
      // dois amigos andando e conversando
      const wx = PX - 10 + (t - 6.4) * 0.95;
      this.s1.root.position.set(wx, 0, -1.2); this.s2.root.position.set(wx - 0.05, 0, -0.35);
      this.s1.root.rotation.y = this.s2.root.rotation.y = Math.PI / 2;
      const a1 = flap(6.6, 7.6, 11), a2 = flap(7.7, 8.25, 11) + flap(12.2, 13.5, 11);
      this.s1.pose({ t, walk: t * 1.55, face: a1 > 0 ? "talk" : "smile", mouth: a1, blink: blink(3), tilt: 0.1 });
      this.s2.pose({ t: t + 0.5, walk: t * 1.55 + 0.5, face: a2 > 0 ? "talk" : "laugh", mouth: a2, blink: blink(4), tilt: -0.1 });
      // mãe na porta chamando; "você" indo embora
      const dx = PX - 26 + 4 * 4.1;
      this.mom.root.position.set(dx, 0, -5.4); this.mom.root.rotation.y = 0.15;
      const call = flap(8.45, 9.5, 9);
      this.mom.pose({ t, face: call > 0 ? "talk" : "smile", mouth: call, blink: blink(5), fwdR: 1.9, elbowR: 2.2, armR: 0.5, lean: -0.04 });
      this.youStreet.root.position.set(dx + 1.1 + (t - 8.25) * 0.9, 0, -2.7); this.youStreet.root.rotation.y = Math.PI / 2;
      this.youStreet.pose({ t, walk: t * 1.5, face: "smile", blink: blink(6) });
      // café: o senhor conversando com você
      this.old.root.position.set(PX + 5.5, 0, -2.2); this.old.root.rotation.y = Math.PI / 2 + 0.25;
      this.youCafe.root.position.set(PX + 6.5, 0, -2.15); this.youCafe.root.rotation.y = -Math.PI / 2 - 0.2;
      const o = flap(9.8, 11.2, 10), y = flap(11.3, 12.15, 10);
      this.old.pose({ t, face: o > 0 ? "talk" : "laugh", mouth: o, blink: blink(7), fwdR: 0.8, elbowR: 1.4, lean: -0.05, nod: o > 0 ? 0.05 : 0 });
      this.youCafe.pose({ t: t + 2, face: y > 0 ? "talk" : "smile", mouth: y, blink: blink(8), fwdL: 0.8, elbowL: 1.5 });
      // gente conversando na rua
      this.extras.forEach((e, i) => {
        e.c.root.position.set(e.x, 0, e.z); e.c.root.rotation.y = e.ry;
        const m = e.talk ? flap(0, 99, 9 + i) * (Math.sin(t * 0.8 + i * 2) > 0 ? 1 : 0) : 0;
        e.c.pose({ t: t + i, face: m > 0 ? "talk" : i % 2 ? "smile" : "neutral", mouth: m, blink: blink(i + 10), walk: e.talk ? undefined : t * 1.4 + i, fwdR: e.talk ? 0.4 + Math.sin(t * 2 + i) * 0.2 : 0, elbowR: 1.0 });
        if (!e.talk) { e.c.root.position.x = e.x + Math.sin(e.ry) * (t - 12) * 1.0; e.c.root.position.z = e.z + Math.cos(e.ry) * (t - 12) * 0.0; e.c.root.rotation.y = Math.PI / 2 * Math.sign(Math.sin(e.ry)); }
      });
    }
    return focus;
  }
}

// ------------------------------------------------------------------ câmera (lenta: nada de corte no meio de cena)
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number };
// primeiro quadro = último quadro (loop): de frente pros dois no banco, o pôr do sol atrás da câmera
const HERO: Key = { t: 0, pos: [0.3, 1.25, -2.6], look: [0.05, 1.05, 0], fov: 38 };
const KEYS: Record<number, Key[]> = {
  1: [HERO, { t: 4.5, pos: [0.22, 1.22, -2.15], look: [0.02, 1.05, 0], fov: 36 }],
  2: [{ t: 4.5, pos: [6.0, 2.6, 6.5], look: [0, 0.8, 0.5], fov: 40 }, { t: 6.4, pos: [5.4, 2.9, 6.9], look: [0, 0.8, 0.5], fov: 39 }],
  3: [{ t: 6.4, pos: [PX - 9.2, 1.4, 3.2], look: [PX - 9.6, 1.1, -0.8], fov: 40 }, { t: 8.25, pos: [PX - 7.6, 1.4, 3.1], look: [PX - 7.9, 1.1, -0.8], fov: 40 }],
  4: [{ t: 8.25, pos: [PX - 8.6, 1.35, 1.8], look: [PX - 9.6, 1.3, -5.4], fov: 40 }, { t: 9.65, pos: [PX - 8.8, 1.35, 1.4], look: [PX - 9.6, 1.35, -5.4], fov: 38 }],
  5: [{ t: 9.65, pos: [PX + 6.0, 1.5, 0.6], look: [PX + 6.0, 1.35, -2.2], fov: 38 }, { t: 12.15, pos: [PX + 6.0, 1.48, 0.1], look: [PX + 6.0, 1.35, -2.2], fov: 35 }],
  6: [{ t: 12.15, pos: [PX + 2, 2.2, 9.5], look: [PX - 2, 1.2, -3], fov: 46 }, { t: 16.0, pos: [PX - 1, 4.6, 11.5], look: [PX - 2, 1.6, -3], fov: 46 }],
  7: [{ t: 16.0, pos: [0.15, 1.15, 2.6], look: [0, 1.0, -5], fov: 40 }, { t: 19.15, pos: [0.1, 1.2, 3.3], look: [0, 1.1, -5], fov: 40 }],
  8: [{ t: 19.15, pos: [0.9, 1.3, 3.0], look: [0.3, 0.7, 0], fov: 40 }, { t: 22.9, pos: [0.8, 1.35, 2.5], look: [0.3, 0.75, 0], fov: 38 }],
  9: [{ t: 22.9, pos: [3.5, 3.4, 7.5], look: [0.4, 0.8, 0], fov: 40 }, { t: 26.2, pos: [4.5, 4.6, 10.0], look: [0.4, 0.8, -0.5], fov: 40 }],
  10: [{ t: 26.2, pos: [0.42, 1.32, -3.6], look: [0.05, 1.05, 0], fov: 40 }, { ...HERO, t: DUR }],
};
export const camAt = (t: number): Cam => {
  const s = shotAt(t), ks = KEYS[s.id];
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  // movimento constante e lento (sem acelerar/frear no meio), suavizado só nas pontas
  const w = s.id === 10 ? 1 - (1 - clamp01(u)) ** 2 : lerp(clamp01(u), sm(u), 0.35);
  const Lr = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  return { pos: Lr(a.pos, b.pos), look: Lr(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
export const focusAt = (t: number, w: NameWorld): THREE.Vector3 => {
  const s = shotAt(t);
  if (s.id === 1 || s.id === 10) return V(0, 1.15, 0);
  if (s.id === 2 || s.id === 7) return V(0, 0.9, 0);
  if (s.id === 3) return w.s1.root.position.clone().add(V(0, 1.4, 0));
  if (s.id === 4) return w.mom.root.position.clone().add(V(0, 1.5, 0));
  if (s.id === 5) return V(PX + 6.0, 1.4, -2.2);
  if (s.id === 6) return V(PX - 1, 1.2, -2);
  return V(0.2, 0.7, 0);
};
export const blurAt = (t: number) => {
  const s = shotAt(t);
  if (s.id === 6 || s.id === 9 || s.id === 2) return 3;
  if (s.id === 7) return 6;
  return 11;
};
export type { Pose };
