// Bebês 3D no mesmo estilo dos bonecos do Santos Dumont: cabeção cor de pele, corpinho de feijão no macacão,
// bracinhos e perninhas gordinhos, rosto desenhado em canvas (camada NOINK). Sentado, pernas pra frente.
import * as THREE from "three";
import { NOINK } from "../pisa/ink";
import { toon, faceTex, Face } from "../dumont3d/chars";

const BODY = (() => {
  const pts = [[0, 0], [0.2, 0.02], [0.29, 0.12], [0.3, 0.26], [0.26, 0.4], [0.18, 0.5], [0, 0.54]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 36);
  g.scale(1, 1, 0.9);
  return g;
})();
const cap = (len: number, r: number) => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2, 0); return g; };
const G = {
  head: new THREE.SphereGeometry(0.33, 40, 28),
  arm: cap(0.16, 0.075),
  leg: cap(0.14, 0.09),
  hand: new THREE.SphereGeometry(0.075, 14, 10),
  foot: new THREE.SphereGeometry(0.095, 14, 10),
  face: new THREE.PlaneGeometry(0.56, 0.56),
};

export type BabyPose = { t?: number; face?: Face; blink?: number; mouth?: number; armL?: number; armR?: number; bounce?: number; tilt?: number; kick?: number };

export class Baby {
  root = new THREE.Group();
  inner = new THREE.Group();
  head = new THREE.Group();
  armL = new THREE.Group(); armR = new THREE.Group();
  legL = new THREE.Group(); legR = new THREE.Group();
  crownSlot = new THREE.Group();
  faceMat: THREE.MeshBasicMaterial;
  constructor(onesie: string, skin = "#ffd9b8", hair = "#6a4a30", scale = 0.55) {
    const add = (m: THREE.Mesh, p: THREE.Object3D) => { m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
    add(new THREE.Mesh(BODY, toon(onesie)), this.inner);
    // barriguinha com um botão
    const btn = add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), toon("#ffffff")), this.inner); btn.position.set(0, 0.3, 0.27);
    // cabeça
    add(new THREE.Mesh(G.head, toon(skin)), this.head).scale.set(1, 0.96, 0.95);
    for (const s of [-1, 1]) { const ear = add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), toon(skin)), this.head); ear.position.set(0.32 * s, -0.02, 0); ear.scale.set(0.6, 1, 0.8); }
    // topetinho de cabelo enrolado
    const tuft = add(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.03, 8, 16, Math.PI * 1.5), toon(hair)), this.head);
    tuft.position.set(0.02, 0.33, 0.06); tuft.rotation.set(0.2, 0, 0.6);
    const fuzz = add(new THREE.Mesh(new THREE.SphereGeometry(0.315, 30, 14, 0, Math.PI * 2, 0, Math.PI * 0.22), toon(hair)), this.head);
    fuzz.position.y = 0.035; fuzz.rotation.x = -0.25;
    this.faceMat = new THREE.MeshBasicMaterial({ map: faceTex("smile", false, 0), transparent: true, depthWrite: false });
    const face = new THREE.Mesh(G.face, this.faceMat);
    face.position.set(0, -0.03, 0.312); face.layers.set(NOINK); face.renderOrder = 2;
    this.head.add(face);
    this.head.position.y = 0.78;
    this.crownSlot.position.y = 0.27; this.head.add(this.crownSlot);
    this.inner.add(this.head);
    // bracinhos
    for (const [a, s] of [[this.armL, -1], [this.armR, 1]] as [THREE.Group, number][]) {
      add(new THREE.Mesh(G.arm, toon(onesie)), a);
      const h = add(new THREE.Mesh(G.hand, toon(skin)), a); h.position.y = -0.22;
      a.position.set(0.25 * s, 0.42, 0.02);
      this.inner.add(a);
    }
    // perninhas pra frente (sentado)
    for (const [l, s] of [[this.legL, -1], [this.legR, 1]] as [THREE.Group, number][]) {
      add(new THREE.Mesh(G.leg, toon(onesie)), l);
      const f = add(new THREE.Mesh(G.foot, toon(onesie)), l); f.position.set(0, -0.2, 0.03); f.scale.set(1, 0.8, 1.2);
      l.position.set(0.13 * s, 0.1, 0.08); l.rotation.x = -Math.PI / 2 + 0.15;
      this.inner.add(l);
    }
    this.root.add(this.inner);
    this.root.scale.setScalar(scale);
  }
  pose(p: BabyPose) {
    const t = p.t ?? 0, b = p.bounce ?? 0;
    const br = 1 + Math.sin(t * 2.6) * 0.015;
    this.inner.scale.set(1 + b * 0.08, br * (1 - b * 0.1), 1 + b * 0.08);
    this.inner.position.y = Math.max(0, b) * 0.12;
    this.armL.rotation.set(0, 0, -(p.armL ?? 0.35) - Math.sin(t * 3.1) * 0.05);
    this.armR.rotation.set(0, 0, (p.armR ?? 0.35) + Math.sin(t * 3.3 + 1) * 0.05);
    const k = p.kick ?? 0;
    this.legL.rotation.x = -Math.PI / 2 + 0.15 + Math.sin(t * 9) * 0.25 * k;
    this.legR.rotation.x = -Math.PI / 2 + 0.15 - Math.sin(t * 9) * 0.25 * k;
    this.head.rotation.z = (p.tilt ?? 0) + Math.sin(t * 1.6) * 0.04;
    this.head.rotation.x = Math.sin(t * 1.1 + 2) * 0.03;
    this.faceMat.map = faceTex(p.face ?? "smile", false, p.blink ?? 0, Math.round((p.mouth ?? 0) * 3) / 3);
  }
}

/** coroa dourada com pedrinhas (o "título" de mais jovem do mundo) */
export const crown = () => {
  const g = new THREE.Group();
  const gold = toon("#f2b632");
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.1, 28, 1, true), gold);
  (band.material as THREE.Material).side = THREE.DoubleSide;
  band.castShadow = true; g.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 4), gold);
    spike.position.set(Math.sin(a) * 0.155, 0.11, Math.cos(a) * 0.155); spike.castShadow = true;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), toon("#fff2b0"));
    ball.position.set(Math.sin(a) * 0.155, 0.18, Math.cos(a) * 0.155);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), toon(i % 2 ? "#e0405a" : "#3f8fe0"));
    gem.position.set(Math.sin(a) * 0.172, 0.0, Math.cos(a) * 0.172); gem.scale.set(1, 1, 0.5); gem.lookAt(0, 0, 0);
    g.add(spike, ball, gem);
  }
  return g;
};

/** brilhinhos (estrelas de 4 pontas) que estouram em volta de um ponto */
export const sparkles = (n = 10, col = "#fff6c0") => {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 0.25 : 1; i ? shape.lineTo(Math.sin(a) * r, Math.cos(a) * r) : shape.moveTo(0, r); }
  const geo = new THREE.ShapeGeometry(shape);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2), transparent: true, depthWrite: false, toneMapped: false });
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); m.layers.set(NOINK); g.add(m); }
  g.userData.mat = mat;
  return g;
};
/** posiciona os brilhinhos: k = 0..1 do estouro (0 = invisível no centro, 1 = sumiu) */
export const burst = (g: THREE.Group, k: number, radius = 0.6, size = 0.07, cam?: THREE.Camera) => {
  g.visible = k > 0 && k < 1;
  if (!g.visible) return;
  const mat = g.userData.mat as THREE.MeshBasicMaterial;
  mat.opacity = Math.min(1, (1 - k) * 2.2);
  g.children.forEach((m, i) => {
    const a = (i / g.children.length) * Math.PI * 2 + i * 0.7, e = Math.sin(i * 2.1) * 0.6;
    const r = radius * (1 - (1 - k) ** 3);
    m.position.set(Math.cos(a) * r * Math.cos(e), Math.sin(e) * r + 0.1 * k, Math.sin(a) * r * Math.cos(e) * 0.6);
    m.scale.setScalar(size * (1 - k * 0.6) * (0.7 + (i % 3) * 0.25));
    if (cam) m.quaternion.copy(cam.quaternion);
  });
};

/** berço de madeira branca (frente baixa pra câmera ver o bebê) */
export const crib = (sheet = "#bfe0f5") => {
  const g = new THREE.Group();
  const wood = toon("#fbf6ee");
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const W = 1.0, D = 0.62, H = 0.7;
  add(new THREE.BoxGeometry(W, 0.12, D), toon(sheet), 0, H, 0);
  add(new THREE.BoxGeometry(W + 0.06, 0.05, D + 0.06), wood, 0, H - 0.08, 0);
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) add(new THREE.BoxGeometry(0.07, H + 0.5, 0.07), wood, x, (H + 0.5) / 2, z);
  // grade de trás e dos lados
  for (let i = 1; i < 10; i++) add(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), wood, -W / 2 + (W * i) / 10, H + 0.27, -D / 2);
  for (const x of [-W / 2, W / 2]) for (let i = 1; i < 6; i++) add(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), wood, x, H + 0.27, -D / 2 + (D * i) / 6);
  add(new THREE.BoxGeometry(W, 0.05, 0.05), wood, 0, H + 0.48, -D / 2);
  for (const x of [-W / 2, W / 2]) add(new THREE.BoxGeometry(0.05, 0.05, D), wood, x, H + 0.48, 0);
  add(new THREE.BoxGeometry(W, 0.05, 0.05), wood, 0, H + 0.16, D / 2); // frente baixinha
  // travesseiro
  const pil = add(new THREE.SphereGeometry(0.2, 16, 10), toon("#ffffff"), 0, H + 0.1, -D / 2 + 0.12); pil.scale.set(1.3, 0.35, 0.6);
  return g;
};
export const CRIB_TOP = 0.76;
