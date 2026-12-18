// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file labelRoom.ts
 * @input Reports from category axes: each axis's edge, the room its labels
 *   need and the targets of its shortened labels
 * @output Exports the store that collects the reports, the context that
 *   carries it with each edge's room cap, and the helpers Chart uses to turn
 *   the reports into its insets
 * @position Private to Chart and ChartAxis. A category axis reports when it
 *   commits; Chart reads each edge's largest room before the chart paints,
 *   and a small layer after the svg reads the targets.
 */

import {createSharedContext} from '@astryxdesign/core/internal/shared-context';
import type {AxisEdge} from './categoryLabelFit';
import type {
  TruncationTargetBox,
  TruncationTargetRotation,
} from './internal/TruncationTarget';
import type {ScaleBand} from 'd3-scale';
import type {ChartMargin} from './types';

/** The share of the chart's height a top or bottom axis's labels may take. */
const HORIZONTAL_EDGE_SHARE = 0.25;
/** The share of the chart's width a left or right axis's labels may take. */
const VERTICAL_EDGE_SHARE = 0.3;

export type EdgeRooms = Readonly<Partial<Record<AxisEdge, number>>>;

export interface LabelTarget {
  readonly key: string;
  /** The label's estimated box, in CSS pixels from the svg's top left. */
  readonly box: TruncationTargetBox;
  /** The label's turn when it draws at an angle. */
  readonly rotation?: TruncationTargetRotation;
  readonly text: string;
}

export interface AxisLabelReport {
  readonly edge: AxisEdge;
  readonly room: number;
  readonly targets: readonly LabelTarget[];
}

export interface LabelRoomStore {
  set(id: string, report: AxisLabelReport): void;
  remove(id: string): void;
  subscribe(listener: () => void): () => void;
  getRooms(): EdgeRooms;
  getTargets(): readonly LabelTarget[];
}

const NO_ROOMS: EdgeRooms = Object.freeze({});
const NO_TARGETS: readonly LabelTarget[] = Object.freeze([]);

export function getNoRooms(): EdgeRooms {
  return NO_ROOMS;
}

export function getNoTargets(): readonly LabelTarget[] {
  return NO_TARGETS;
}

const EDGES: readonly AxisEdge[] = ['top', 'right', 'bottom', 'left'];

function sameRooms(a: EdgeRooms, b: EdgeRooms): boolean {
  return EDGES.every(edge => a[edge] === b[edge]);
}

function targetKey(target: LabelTarget): string {
  const {box, rotation} = target;
  return [
    target.key,
    box.x,
    box.y,
    box.width,
    box.height,
    rotation?.angle ?? 0,
    rotation?.originX ?? 0,
    rotation?.originY ?? 0,
    target.text,
  ].join('\u0000');
}

function sameTargets(
  a: readonly LabelTarget[],
  b: readonly LabelTarget[],
): boolean {
  return (
    a.length === b.length &&
    a.every((target, i) => targetKey(target) === targetKey(b[i]))
  );
}

/**
 * Collects the reports of a chart's category axes. Its snapshots keep their
 * identity while their values stay the same, so a report that changes
 * nothing re-renders nothing.
 */
export function createLabelRoomStore(): LabelRoomStore {
  const reports = new Map<string, AxisLabelReport>();
  const listeners = new Set<() => void>();
  let rooms: EdgeRooms = NO_ROOMS;
  let targets: readonly LabelTarget[] = NO_TARGETS;

  const emit = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  // React detaches a changed ref callback and attaches the new one in the
  // same commit. A removal waits for the end of that task, so a report that
  // the axis replaces is never seen as gone.
  const pendingRemovals = new Set<string>();
  const flushRemovals = () => {
    let removed = false;
    for (const id of pendingRemovals) {
      removed = reports.delete(id) || removed;
    }
    pendingRemovals.clear();
    if (removed) {
      emit();
    }
  };

  return {
    set(id, report) {
      pendingRemovals.delete(id);
      reports.set(id, report);
      emit();
    },
    remove(id) {
      if (!reports.has(id)) {
        return;
      }
      if (pendingRemovals.size === 0) {
        queueMicrotask(flushRemovals);
      }
      pendingRemovals.add(id);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getRooms() {
      const next: Partial<Record<AxisEdge, number>> = {};
      for (const {edge, room} of reports.values()) {
        next[edge] = Math.max(next[edge] ?? 0, room);
      }
      if (!sameRooms(rooms, next)) {
        rooms = Object.freeze(next);
      }
      return rooms;
    },
    getTargets() {
      const next = Array.from(reports.values()).flatMap(
        report => report.targets,
      );
      if (!sameTargets(targets, next)) {
        targets = next.length === 0 ? NO_TARGETS : Object.freeze(next);
      }
      return targets;
    },
  };
}

/** The most inset each edge's labels may take: the base, or the edge's share. */
export function labelRoomCaps(
  base: ChartMargin,
  chartHeight: number,
  chartWidth: number,
): ChartMargin {
  return {
    top: Math.max(base.top, chartHeight * HORIZONTAL_EDGE_SHARE),
    bottom: Math.max(base.bottom, chartHeight * HORIZONTAL_EDGE_SHARE),
    left: Math.max(base.left, chartWidth * VERTICAL_EDGE_SHARE),
    right: Math.max(base.right, chartWidth * VERTICAL_EDGE_SHARE),
  };
}

/**
 * Each edge's inset: its base, or the room its category axes report, at most
 * its cap and never below its base.
 */
export function applyLabelRooms(
  base: ChartMargin,
  rooms: EdgeRooms,
  caps: ChartMargin,
): ChartMargin {
  const resolve = (edge: AxisEdge) => {
    const room = rooms[edge];
    return room == null
      ? base[edge]
      : Math.max(base[edge], Math.min(room, caps[edge]));
  };
  if (EDGES.every(edge => rooms[edge] == null)) {
    return base;
  }
  return {
    top: resolve('top'),
    right: resolve('right'),
    bottom: resolve('bottom'),
    left: resolve('left'),
  };
}

/** How far below the drawn plot height a side axis plans, in px. */
export const SIDE_PLAN_MARGIN = 1e-6;

/**
 * The plot height that a left or right category axis plans its bands with:
 * the height left when each top or bottom edge with a category axis takes
 * its room cap. The real plot is never shorter, and the value does not
 * depend on the top and bottom rooms, so a side axis's room cannot feed back
 * into itself through them.
 */
export function sideAxisPlotHeight({
  height,
  base,
  caps,
  rooms,
  allowance,
}: {
  /** The chart's outer height. */
  height: number;
  base: ChartMargin;
  caps: ChartMargin;
  rooms: EdgeRooms;
  /** The title allowance outside each edge's label room. */
  allowance: {readonly top: number; readonly bottom: number};
}): number {
  const top = rooms.top == null ? base.top : caps.top;
  const bottom = rooms.bottom == null ? base.bottom : caps.bottom;
  // Stay below the drawn height when the two differ only by rounding.
  return Math.max(
    0,
    height - top - bottom - allowance.top - allowance.bottom - SIDE_PLAN_MARGIN,
  );
}

/**
 * The center of each band of `scale` on a plot `planHeight` tall, in the
 * band direction of `scale`. The result depends only on the domain, the
 * padding and `planHeight`, never on the drawn plot height, so a side axis
 * makes the same fit decisions at every drawn height. Chart's planned height
 * is a little below the drawn height, so each planned band is smaller than
 * its drawn band.
 */
export function sideBandCenters(
  scale: ScaleBand<string>,
  planHeight: number,
): number[] {
  const [start, end] = scale.range();
  const planned = scale
    .copy()
    .range(start <= end ? [0, planHeight] : [planHeight, 0]);
  const half = planned.bandwidth() / 2;
  return scale.domain().map(value => (planned(value) ?? 0) + half);
}

export interface ChartLabelRoomValue {
  readonly store: LabelRoomStore;
  /** Each edge's room cap. */
  readonly caps: ChartMargin;
  /** The plot height that left and right category axes plan with. */
  readonly sidePlotHeight: number;
  /**
   * The base insets. The drawn insets are never smaller, and they do not
   * depend on any label room, so a side axis plans the room past its first
   * and last rows with them.
   */
  readonly base: ChartMargin;
  /** The svg's CSS anchor name, which label targets position from. */
  readonly anchorName: string;
}

/** What a category axis needs from Chart to fit its labels. Package-private. */
export const ChartLabelRoomContext =
  createSharedContext<ChartLabelRoomValue | null>(
    'ChartLabelRoomContext',
    1,
    null,
  );
ChartLabelRoomContext.displayName = 'ChartLabelRoomContext';
