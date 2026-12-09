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
import { BabyWorld, FLASH_T, Lang, storyT, videoT, focusAt, blurAt, TOTALS, FPS } from "./scene";
import { WORDS } from "./words";

export { TOTALS };

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();

const Inner: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = storyT(useCurrentFrame(), lang);
  const { camera, scene } = useThree();
  const world = useMemo(() => new BabyWorld(), []);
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

// ------------------------------------------------------------------ legendas (grupos de até 3 palavras)
type Chunk = { words: [string, number, number][]; a: number; b: number };
const chunks = (lang: Lang): Chunk[] => {
  const W = WORDS[lang], out: Chunk[] = [];
  let cur: [string, number, number][] = [];
  W.forEach((w, i) => {
    cur.push(w);
    const end = /[.,:!?…]$/.test(w[0]) || cur.length >= 3 || i === W.length - 1;
    if (end) { out.push({ words: cur, a: cur[0][1] - 0.06, b: 0 }); cur = []; }
  });
  out.forEach((c, i) => { c.b = i < out.length - 1 ? out[i + 1].a : 999; });
  return out;
};
const CH: Record<Lang, Chunk[]> = { de: chunks("de"), pt: chunks("pt") };

const Captions: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = useCurrentFrame() / FPS;
  const c = CH[lang].find((x) => t >= x.a && t < x.b);
  if (!c) return null;
  const k = Math.min(1, (t - c.a) / 0.12);
  const scale = 0.86 + 0.14 * (1 - (1 - k) ** 3) + (k < 1 ? 0 : 0);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
      <div style={{ position: "absolute", top: 1180, left: 0, width: 1080, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "0 26px",
        transform: `scale(${scale})`, transformOrigin: "50% 50%", padding: "0 50px", boxSizing: "border-box" }}>
        {c.words.map(([w, a], i) => {
          const on = t >= a - 0.03;
          const isNow = on && (i === c.words.length - 1 || t < c.words[i + 1][1] - 0.03);
          return (
            <span key={i} style={{ fontFamily: "'Arial Black', 'Liberation Sans', Arial, Helvetica, sans-serif", fontWeight: 900, fontSize: 104, lineHeight: 1.12,
              color: isNow ? "#ffd93b" : "#ffffff", WebkitTextStroke: "16px #120d16", paintOrder: "stroke fill", letterSpacing: 1,
              textShadow: "0 8px 0 rgba(0,0,0,.35)", opacity: on ? 1 : 0.0, textTransform: "uppercase" }}>{w}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const BebeShort: React.FC<{ lang: Lang }> = ({ lang }) => {
  const f = useCurrentFrame();
  const FL = FLASH_T.map((x) => Math.round(videoT(x, lang) * FPS));
  const flash = FL.reduce((a, F) => (f >= F && f < F + 4 ? [0.9, 0.6, 0.3, 0.1][f - F] : a), 0);
  return (
    <AbsoluteFill style={{ background: "#bcd6f0" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.1, far: 1500 }}>
        <Inner lang={lang} />
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      <Captions lang={lang} />
    </AbsoluteFill>
  );
};
