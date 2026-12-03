// The bridge between the panel's params and the develop param bag. Every key
// is a scalar under the stage id. The pass's draw count isn't one of them: the
// stage works it out on every frame (drawsFor), the count Size needs while
// Amount is up and 0 otherwise, so a photo at Amount 0 runs nothing; the
// inline gates on it too, which keeps the stage a bit-exact no-op when the
// prepass is skipped and the host binds another texture as its result.

import { DEFAULT_PARAMS, drawCount, effectActive, type Params } from "./model";
import type { UniformValue } from "./safelight";

export const EXT_ID = "glow";
export const STAGE_ID = `${EXT_ID}.glow`;

export const SCALAR = ["amount", "size", "threshold"] as const;
export type Scalar = (typeof SCALAR)[number];

export const KEY: Readonly<Record<Scalar, string>> = Object.fromEntries(
  SCALAR.map((k) => [k, `${STAGE_ID}.${k}`]),
) as Record<Scalar, string>;

/** The stage's derived uniform: the pass's draw count. */
export const DRAWS = "draws";

export interface Range {
  min: number;
  max: number;
  step: number;
}

export const RANGE: Readonly<Record<Scalar, Range>> = {
  amount: { min: 0, max: 100, step: 1 },
  size: { min: 0, max: 100, step: 1 },
  threshold: { min: 0, max: 100, step: 1 },
};

/** Every qualified key. */
export function allKeys(): string[] {
  return SCALAR.map((k) => KEY[k]);
}

export type Bag = Record<string, unknown>;
export type Patch = Record<string, number>;

function num(v: unknown, range: Range, fallback: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return v < range.min ? range.min : v > range.max ? range.max : v;
}

function readWith(value: (k: Scalar) => unknown): Params {
  return {
    amount: num(value("amount"), RANGE.amount, DEFAULT_PARAMS.amount),
    size: num(value("size"), RANGE.size, DEFAULT_PARAMS.size),
    threshold: num(value("threshold"), RANGE.threshold, DEFAULT_PARAMS.threshold),
  };
}

/** The panel's params from a bag; the defaults for anything missing or foreign. */
export function readParams(bag: Bag): Params {
  return readWith((k) => bag[KEY[k]]);
}

/** The draw count a frame takes for the stage's other uniform values, by key. */
export function drawsFor(values: Readonly<Record<string, UniformValue>>): number {
  const p = readWith((k) => values[k]);
  return effectActive(p) ? drawCount(p.size) : 0;
}

/** The bag's keys for a parameter set. */
export function bagPatch(p: Params): Patch {
  return {
    [KEY.amount]: p.amount,
    [KEY.size]: p.size,
    [KEY.threshold]: p.threshold,
  };
}

export function resetPatch(): Patch {
  return bagPatch(DEFAULT_PARAMS);
}
