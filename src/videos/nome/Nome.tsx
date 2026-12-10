// "Du warst einmal der jüngste Mensch der Welt" — 3D, versões DE e PT, legenda grande, loop no final (09/12).
// Mesma cadeia de acabamento do Santos Dumont: contorno -> lente (pré + principal) -> [bloom, tone map NEUTRAL, cor].
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../pisa/grade";
import { NameWorld, focusAt, blurAt, TOTAL, FPS, VOICE_OFFSET } from "./scene";
import { WORDS } from "./words";

export const NOME_FRAMES = TOTAL;

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();

const Inner: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const { camera, scene } = useThree();
  const world = useMemo(() => new NameWorld(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const gl = useThree((st) => st.gl);
  const size = useThree((st) => st.size);
  const nopost = (getInputProps() as { nopost?: boolean }).nopost;
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(fx.ink);
    c.addPass(new EffectPass(camera, fx.lens.pre));
    c.addPass(new EffectPass(camera, fx.lens.main));
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.grade));
    return c;
  }, [gl, scene, camera, fx]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => { composer.removeAllPasses(); }, [composer]);
  useFrame((_, dt) => { if (nopost) gl.render(scene, camera); else composer.render(dt); }, 1);
  const cam = camera as THREE.PerspectiveCamera;
  world.update(t, cam, scene);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  const fp = focusAt(t, world);
  fx.lens.focus = Math.max(0.3, fp.sub(cam.position).dot(fwd));
  fx.lens.cInf = blurAt(t);
  gradeFor(fx.grade, "day");
  return <primitive object={world.root} dispose={null} />;
};

// ------------------------------------------------------------------ legendas calmas (até 4 palavras, aparecem suave)
type Chunk = { words: [string, number, number][]; a: number; b: number };
const CH: Chunk[] = (() => {
  const W = WORDS.map(([w, a, b]) => [w, a + VOICE_OFFSET, b + VOICE_OFFSET] as [string, number, number]), out: Chunk[] = [];
  let cur: [string, number, number][] = [];
  W.forEach((w, i) => {
    cur.push(w);
    const end = /[.,:!?…]$/.test(w[0]) || cur.length >= 4 || i === W.length - 1;
    if (end) { out.push({ words: cur, a: cur[0][1] - 0.08, b: 0 }); cur = []; }
  });
  out.forEach((c, i) => { c.b = i < out.length - 1 ? out[i + 1].a : 999; });
  return out;
})();

const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const c = CH.find((x) => t >= x.a && t < x.b);
  if (!c) return null;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 1400, left: 0, width: 1080, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "0 22px", padding: "0 70px", boxSizing: "border-box" }}>
        {c.words.map(([w, a], i) => {
          const k = Math.max(0, Math.min(1, (t - (a - 0.06)) / 0.22));
          return (
            <span key={i} style={{ fontFamily: "'Liberation Sans', Arial, Helvetica, sans-serif", fontWeight: 800, fontSize: 80, lineHeight: 1.2,
              color: "#ffffff", WebkitTextStroke: "10px rgba(10,12,24,0.9)", paintOrder: "stroke fill",
              textShadow: "0 4px 18px rgba(0,0,0,.45)", opacity: 0.12 + 0.88 * k, transform: `translateY(${(1 - k) * 8}px)`, display: "inline-block" }}>{w}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const NomeShort: React.FC = () => (
  <AbsoluteFill style={{ background: "#2b3a6b" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.1, far: 1500 }}>
      <Inner />
    </ThreeCanvas>
    {/* legenda NÃO entra no render 3D: é feita depois (scripts/legendas.py) */}
  </AbsoluteFill>
);
