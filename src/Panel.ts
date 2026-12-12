// The Develop panel: Amount, Size and Threshold — core sliders only, each
// explained in its tooltip. Sliders write the bag live and commit on release
// with their own label.
//
// It edits whatever useParamScope hands it: the photo's bag in the dock, a
// mask's in the Masking panel's Adjust tab. Nothing here measures the photo,
// so a mask's panel has every slider.

import { DEFAULT_PARAMS, type Params } from "./model";
import { RANGE, bagPatch, readParams } from "./params";
import { api, h } from "./runtime";

export interface SliderSpec {
  label: string;
  min: number;
  max: number;
  step: number;
  read(p: Params): number;
  write(p: Params, value: number): Params;
  commitLabel: string;
  tip: string;
}

export const SLIDERS: readonly SliderSpec[] = [
  {
    label: "Amount",
    ...RANGE.amount,
    read: (p) => p.amount,
    write: (p, amount) => ({ ...p, amount }),
    commitLabel: "amount",
    tip: "How much light spills from the bright areas",
  },
  {
    label: "Size",
    ...RANGE.size,
    read: (p) => p.size,
    write: (p, size) => ({ ...p, size }),
    commitLabel: "size",
    tip: "How far the glow reaches",
  },
  {
    label: "Threshold",
    ...RANGE.threshold,
    read: (p) => p.threshold,
    write: (p, threshold) => ({ ...p, threshold }),
    commitLabel: "threshold",
    tip: "Pixels brighter than this glow. At 0 the whole photo softens.",
  },
];

const snap = (v: number, step: number) => Number((Math.round(v / step) * step).toFixed(6));

export function GlowPanel() {
  const { Slider } = api().components;
  const { Stack } = api().ui;
  const scope = api().develop.useParamScope();
  const p = readParams(scope.getParams());
  const t = api().i18n.useT();

  const live = (): Params => readParams(scope.getParams());
  const apply = (next: Params) => scope.setParams(bagPatch(next));
  // Undo's step names are stored with the edit, so they stay English.
  const commit = (what: string) => scope.commit(`Glow ${what}`);

  const slider = (spec: SliderSpec) =>
    h(Slider, {
      key: spec.label,
      label: t(spec.label),
      title: t(spec.tip),
      value: snap(spec.read(p), spec.step),
      min: spec.min,
      max: spec.max,
      step: spec.step,
      defaultValue: spec.read(DEFAULT_PARAMS),
      onChange: (v: number) => apply(spec.write(live(), v)),
      onCommit: () => commit(spec.commitLabel),
    });

  // The dock's core panels inset 12 px; a mask's section card insets for us.
  const inset = scope.maskId === null ? { padding: 12 } : undefined;
  return h(Stack, { gap: 2, style: inset }, ...SLIDERS.map(slider));
}
