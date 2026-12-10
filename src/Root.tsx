import React from "react";
import { Composition } from "remotion";
import { PisaShort, PISA_FRAMES } from "./videos/pisa/Pisa";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { DumontShort, DUMONT_FRAMES } from "./videos/dumont3d/Dumont";
import { BebeShort, TOTALS as BEBE_FRAMES } from "./videos/bebe/Bebe";
import { NomeShort, NOME_FRAMES } from "./videos/nome/Nome";
import { CruzarShort, CRUZAR_FRAMES } from "./videos/cruzar/Cruzar";
import { JantarShort, framesFor } from "./videos/jantar/Jantar";
// Cada desenho novo: copie templates/pisa/ (2D) ou templates/dumont3d/ (3D) para src/videos/<nome>/, renomeie e registre aqui.
export const Root: React.FC = () => (
  <>
    <Composition id="PisaShort" component={PisaShort} durationInFrames={PISA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Dumont3D" component={DumontShort} durationInFrames={DUMONT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BebeDE" component={BebeShort} durationInFrames={BEBE_FRAMES.de} fps={30} width={1080} height={1920} defaultProps={{ lang: "de" as const }} />
    <Composition id="BebePT" component={BebeShort} durationInFrames={BEBE_FRAMES.pt} fps={30} width={1080} height={1920} defaultProps={{ lang: "pt" as const }} />
    <Composition id="JantarDE" component={JantarShort} durationInFrames={framesFor("de")} fps={30} width={1080} height={1920} defaultProps={{ lang: "de" as const }} />
    <Composition id="JantarPT" component={JantarShort} durationInFrames={framesFor("pt")} fps={30} width={1080} height={1920} defaultProps={{ lang: "pt" as const }} />
    <Composition id="NomeDE" component={NomeShort} durationInFrames={NOME_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CruzarPT" component={CruzarShort} durationInFrames={CRUZAR_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
