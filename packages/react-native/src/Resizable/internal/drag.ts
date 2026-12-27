// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Resizable/internal/drag.ts
 * @position Private to useResizable (B11): where a drag settles (collapse threshold, clamp to the bounds, snap points).
 */
import {RESIZE_SNAP_DISTANCE} from '../ResizeHandle.styles';

export interface DragBounds {
  readonly minSize: number;
  readonly maxSize: number;
  readonly collapsible: boolean;
  readonly collapsedSize: number;
  readonly snaps: ReadonlyArray<number>;
}

/** The size a drag of `delta` from `start` settles on: collapsed below the collapse threshold, else clamped and snapped. */
export function resolveDrag(
  start: number,
  delta: number,
  o: DragBounds,
): {size: number; isCollapsed: boolean} {
  const raw = start + delta;
  if (o.collapsible && raw < o.collapsedSize) {
    return {size: 0, isCollapsed: true};
  }
  const clamped = Math.min(o.maxSize, Math.max(o.minSize, raw));
  const snap = o.snaps.find(
    point => Math.abs(point - clamped) <= RESIZE_SNAP_DISTANCE,
  );
  return {size: snap ?? clamped, isCollapsed: false};
}
