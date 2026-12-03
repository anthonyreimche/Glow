// The bag bridge as a contract: the keys, what a foreign or partial bag reads
// as, the clamps, and the draw count the stage works out from its values.

import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS, drawCount } from "../src/model";
import { EXT_ID, KEY, RANGE, STAGE_ID, allKeys, bagPatch, drawsFor, readParams, resetPatch } from "../src/params";

describe("keys", () => {
  it("live under the stage id, the controls only", () => {
    expect(EXT_ID).toBe("glow");
    expect(STAGE_ID).toBe("glow.glow");
    expect(KEY.amount).toBe("glow.glow.amount");
    expect(KEY.size).toBe("glow.glow.size");
    expect(KEY.threshold).toBe("glow.glow.threshold");
    expect(allKeys()).toEqual([KEY.amount, KEY.size, KEY.threshold]);
  });

  it("pins the slider ranges", () => {
    expect(RANGE.amount).toEqual({ min: 0, max: 100, step: 1 });
    expect(RANGE.size).toEqual({ min: 0, max: 100, step: 1 });
    expect(RANGE.threshold).toEqual({ min: 0, max: 100, step: 1 });
  });
});

describe("readParams", () => {
  it("reads the defaults from an empty bag", () => {
    expect(readParams({})).toEqual(DEFAULT_PARAMS);
  });

  it("reads each key, defaulting foreign values and clamping", () => {
    expect(readParams({ [KEY.amount]: 40, [KEY.size]: "x", [KEY.threshold]: 250 })).toEqual({
      amount: 40,
      size: 30,
      threshold: 100,
    });
    expect(readParams({ [KEY.amount]: -5, [KEY.size]: Number.NaN, [KEY.threshold]: Number.POSITIVE_INFINITY })).toEqual({
      amount: 0,
      size: 30,
      threshold: 80,
    });
  });
});

describe("bagPatch / resetPatch", () => {
  it("writes the controls and nothing the stage works out", () => {
    expect(bagPatch({ amount: 35, size: 30, threshold: 50 })).toEqual({ [KEY.amount]: 35, [KEY.size]: 30, [KEY.threshold]: 50 });
  });

  it("round-trips through the bag", () => {
    const p = { amount: 12, size: 77, threshold: 3 };
    expect(readParams(bagPatch(p))).toEqual(p);
  });

  it("resets to the defaults", () => {
    expect(resetPatch()).toEqual({ [KEY.amount]: 0, [KEY.size]: 30, [KEY.threshold]: 80 });
  });
});

describe("drawsFor", () => {
  it("is the draw count Size needs while Amount is up, from the stage's uniform values", () => {
    expect(drawsFor({ amount: 35, size: 30, threshold: 50 })).toBe(drawCount(30));
    expect(drawsFor({ amount: 35, size: 100, threshold: 50 })).toBe(10);
    expect(drawsFor({ amount: 35, size: 0, threshold: 50 })).toBe(1);
  });

  it("is none at Amount 0, so the stage is idle", () => {
    expect(drawsFor({ amount: 0, size: 100, threshold: 0 })).toBe(0);
  });

  it("clamps what it reads, as the panel does", () => {
    expect(drawsFor({ amount: 35, size: 400, threshold: 50 })).toBe(10);
    expect(drawsFor({ amount: -3, size: 30, threshold: 50 })).toBe(0);
  });
});
