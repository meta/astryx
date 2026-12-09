// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file roundnessSweep.ts
 * @input The Lucide test model
 * @output Exports run, once, WEIGHTS and ROUNDNESS
 * @position Internal to Lab tests; used by roundness.test.ts
 *
 * Renders every test icon at roundness 0, 0.5 and 1 and weight -0.25, 0 and
 * +0.25, and collects every render that breaks a roundness invariant.
 * Lucide has no authored sharp master, so roundness 0 renders as drawn and
 * flags; roundness 1 is generated.
 */

import * as G from './geometry';
import * as H from './harness';

export const WEIGHTS = [-0.25, 0, 0.25];
export const ROUNDNESS = [0, 0.5, 1];

export interface SweepResult {
  icons: number;
  renders: number;
  structure: string[];
  overflow: string[];
  crossings: string[];
  /** New crossings at points where the drawn loop already touches itself. */
  pinchCrossings: string[];
  clearance: string[];
  /** Renders at roundness 0.5 that differ from the plain render. */
  noop: string[];
  changed: Record<number, number>;
  held: Record<number, number>;
  iconsChanged: Record<number, number>;
  /** Renders at roundness 0 that differ from the plain render. */
  sharpChanged: string[];
  flagged: number;
  needSharpMaster: number;
}

export function run(): SweepResult {
  const model = H.lucideModel();
  const names = Object.keys(model.icons);
  const res: SweepResult = {
    icons: names.length,
    renders: 0,
    structure: [],
    overflow: [],
    crossings: [],
    pinchCrossings: [],
    clearance: [],
    noop: [],
    changed: {0: 0, 1: 0},
    held: {0: 0, 1: 0},
    iconsChanged: {0: 0, 1: 0},
    sharpChanged: [],
    flagged: 0,
    needSharpMaster: names.filter(
      n => H.R.sharpFeatures(H.masterOf(model.icons[n])) > 0,
    ).length,
  };
  for (const n of names) {
    const icon = model.icons[n];
    for (const w of WEIGHTS) {
      const base = H.render(icon, {weight: w});
      const stroke = 2 + 2 * base.delta;
      const baseOver = H.frameOverflow(base.loops);
      const baseCross = G.crossings(base.loops);
      const baseClear = G.pairClearance(base.loops, stroke);
      for (const r of ROUNDNESS) {
        const out = H.render(icon, {weight: w, roundness: r});
        res.renders++;
        const at = `${n} weight ${w} roundness ${r}`;
        if (r === 0.5) {
          if (out.svg !== base.svg) {
            res.noop.push(at);
          }
          continue;
        }
        if (r === 0) {
          if (out.svg !== base.svg) {
            res.sharpChanged.push(at);
          }
          if (out.roundFlag) {
            res.flagged++;
          }
          continue;
        }
        res.changed[r] += out.roundChanged || 0;
        res.held[r] += out.roundHeld || 0;
        if (out.svg !== base.svg) {
          res.iconsChanged[r]++;
        }
        if (
          out.surfaces !== base.surfaces ||
          out.holes !== base.holes ||
          out.loops.length !== base.loops.length
        ) {
          res.structure.push(at);
          continue;
        }
        if (H.frameOverflow(out.loops) > baseOver + 0.005) {
          res.overflow.push(at);
        }
        if (G.crossings(out.loops) > baseCross) {
          (G.selfTouches(base.loops, 0.02)
            ? res.pinchCrossings
            : res.crossings
          ).push(at);
        }
        for (const [k, d] of G.pairClearance(out.loops, stroke)) {
          const before = baseClear.get(k) ?? stroke;
          if (d < Math.min(before, stroke) - 0.02) {
            res.clearance.push(
              `${at}: loops ${k} ${before.toFixed(2)}u -> ${d.toFixed(2)}u`,
            );
            break;
          }
        }
      }
    }
  }
  return res;
}

let cached: SweepResult | null = null;

/** The sweep result, computed once per test run. */
export function once(): SweepResult {
  if (!cached) {
    cached = run();
  }
  return cached;
}
