// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reorderAutoscroll.ts
 * @input How far to scroll on the next tick, and a way to scroll that far
 * @output `reorderAutoscroll`: a reorder drag's edge autoscroll, on UIKit's
 *   reorder tick (motion/uikit/reorder.ts) and the shared edge timer
 *   (utils/edgeAutoscroll.ts)
 * @position Read by List's reorder session (List/listReorderEngine.tsx), and
 *   by Lab collections through `@astryxdesign/core/internal/reorder-mode`,
 *   with
 *   `autoscrollStep` (List/reorderModel.ts) for each tick's distance
 */

import {motionNow} from '../utils/rowMotion';
import {reorder} from '../motion/uikit/reorder';
import {edgeAutoscroll, type EdgeAutoscroll} from '../utils/edgeAutoscroll';

/** What `reorderAutoscroll` takes. */
export interface ReorderAutoscrollOptions {
  /** The signed distance to scroll on the next tick; 0 stops the timer. */
  readonly step: () => number;
  /** Scrolls by `delta` and returns how far the content actually moved. */
  readonly apply: (delta: number) => number;
}

/** A reorder drag's edge autoscroll; idle until `update` finds a step. */
export function reorderAutoscroll({
  step,
  apply,
}: ReorderAutoscrollOptions): EdgeAutoscroll {
  return edgeAutoscroll({
    intervalMs: reorder.autoscroll.tickMs,
    // UIKit's run-loop timer: a late fire catches up one tick, and a longer
    // stall is skipped. Engines fire a 20 ms interval every 20 to 25 ms.
    catchUp: true,
    now: motionNow,
    step,
    apply,
  });
}
