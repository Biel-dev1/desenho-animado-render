// "Cruzou com alguém" — 3D, PT, loop (10/12). Mesma cadeia de acabamento do Nome; cor fria/dourada por plano.
// Mesma cadeia de acabamento do Santos Dumont: contorno -> lente (pré + principal) -> [bloom, tone map NEUTRAL, cor].
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, GradeParams } from "../pisa/grade";
import { CrossWorld, focusAt, blurAt, lightAt, TOTAL, FPS } from "./scene";

export const CRUZAR_FRAMES = TOTAL;
// frio e dessaturado nas cenas de pressa; dourado na reflexão
const COLD: GradeParams = { ky: [0, 0.1, 0.28, 0.6, 0.835, 0.945, 1], sat: [0.8, 0.74, 0.78], tintS: [0.022, -0.006], tintM: [0.012, -0.004], tintH: [0.004, 0], vig: [0.16, 0.42] };
const setGrade = (fx: GradeEffect, key: string, p: GradeParams) => { const tag = fx as unknown as { _k?: string }; if (tag._k !== key) { fx.set(p); tag._k = key; } fx.amount = 1; };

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
  const world = useMemo(() => new CrossWorld(), []);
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
    const c = new EffectComposer(gl, { multisampling: (getInputProps() as { msaa?: number }).msaa ?? 4, frameBufferType: THREE.HalfFloatType });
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
  const L = lightAt(t);
  if (L === "golden" || L === "bus") setGrade(fx.grade, "golden", GRADES.golden);
  else if (L === "mall") setGrade(fx.grade, "day", GRADES.day);
  else setGrade(fx.grade, "cold", COLD);
  return <primitive object={world.root} dispose={null} />;
};

export const CruzarShort: React.FC = () => (
  <AbsoluteFill style={{ background: "#7d8ea6" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.1, far: 1500 }}>
      <Inner />
    </ThreeCanvas>
    {/* legenda NÃO entra no render 3D: é feita depois (scripts/legendas.py) */}
  </AbsoluteFill>
);
