// The stage: one scene-linear stage on the host's stage/prepass framework
// that reads the current image. One pass, as many draws as Size needs (the
// derived `draws`, at most MAX_DRAWS), 26 fetches per pixel per draw; the host
// caches the result until a pass key, the source or anything upstream
// changes, so dragging Amount is a cache hit.

import { HELPERS_GLSL, INLINE_GLSL, PASS_GLSL } from "./glsl";
import { DEFAULT_PARAMS, MAX_DRAWS } from "./model";
import { DRAWS, RANGE, STAGE_ID, drawsFor } from "./params";
import type { ProcessingStageContribution, StagePass, UniformDeclaration } from "./safelight";

// Size and Threshold are declared on the stage too: core builds a stage's
// preset fields from its top-level uniforms and compares each with its
// default, and the pass keeps its own copy to read.
function sizeUniform(): UniformDeclaration {
  return { key: "size", glslType: "float", default: DEFAULT_PARAMS.size, range: { ...RANGE.size }, label: "Size" };
}

function thresholdUniform(): UniformDeclaration {
  return {
    key: "threshold",
    glslType: "float",
    default: DEFAULT_PARAMS.threshold,
    range: { ...RANGE.threshold },
    label: "Threshold",
  };
}

export function glowPass(): StagePass {
  return {
    glsl: PASS_GLSL,
    helpers: HELPERS_GLSL,
    iterations: { key: DRAWS, max: MAX_DRAWS },
    uniforms: [sizeUniform(), thresholdUniform()],
  };
}

export function glowStage(): ProcessingStageContribution {
  return {
    id: STAGE_ID,
    name: "Glow",
    // Light scatters before the tone curve; after local contrast (60), before
    // the colour ports (80–85).
    phase: "scene-linear",
    priority: 70,
    reads: "current",
    glsl: INLINE_GLSL,
    uniforms: [
      { key: "amount", glslType: "float", default: 0, range: { ...RANGE.amount }, label: "Amount" },
      sizeUniform(),
      thresholdUniform(),
      { key: DRAWS, glslType: "float", default: 0, derived: true },
    ],
    passes: [glowPass()],
    deriveUniforms: (values) => ({ [DRAWS]: drawsFor(values) }),
    presetScope: "global",
    // A mask's copy runs its own chain with the mask's values; its draw count
    // is zero until its Amount moves, so an untouched mask is skipped like the photo.
    mask: { maskable: true },
    dormantWhen: { amount: 0 },
  };
}

export function allStages(): ProcessingStageContribution[] {
  return [glowStage()];
}
