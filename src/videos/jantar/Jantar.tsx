// "Das perfekte Abendessen" — 3D limpo (sem legenda e sem som): legenda, som e tela dividida vêm depois (scripts/jantar_final.py).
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
import { DinnerWorld, FPS, DUR, OPT_LEN } from "./scene";
import { CENA } from "./cena";

type Lang = "de" | "pt";
const optNew = (l: Lang) => CENA[l].dur - CENA[l].split;
export const framesFor = (l: Lang) => Math.round((CENA[l].dur + 2 * optNew(l)) * FPS);
/** tempo do vídeo novo (voz normal) -> tempo da coreografia */
const toOld = (l: Lang, tn: number) => {
  const c = CENA[l], A = c.anch as unknown as [number, number][];
  if (tn >= c.dur) { const k = Math.floor((tn - c.dur) / optNew(l)); const u = (tn - c.dur) / optNew(l) - k; return DUR + Math.min(k, 1) * OPT_LEN + u * OPT_LEN; }
  let i = 0; while (i < A.length - 2 && tn >= A[i + 1][0]) i++;
  const [n0, o0] = A[i], [n1, o1] = A[i + 1];
  return o0 + (o1 - o0) * Math.max(0, Math.min(1, (tn - n0) / (n1 - n0)));
};


const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();

const Inner: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = toOld(lang, useCurrentFrame() / FPS);
  const { camera, scene } = useThree();
  const world = useMemo(() => new DinnerWorld(), []);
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
  const r = world.update(t, cam, scene);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.2, r.focus.sub(cam.position).dot(fwd));
  fx.lens.cInf = r.blur;
  gradeFor(fx.grade, "day");
  return <primitive object={world.root} dispose={null} />;
};

export const JantarShort: React.FC<{ lang: Lang }> = ({ lang }) => (
  <AbsoluteFill style={{ background: "#1a1210" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.05, far: 80 }}>
      <Inner lang={lang} />
    </ThreeCanvas>
    {/* legenda NÃO entra no render 3D: é feita depois (scripts/legendas.py) */}
  </AbsoluteFill>
);
