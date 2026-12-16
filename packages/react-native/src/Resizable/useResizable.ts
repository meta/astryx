// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useResizable — size state for one resizable region, connected to a ResizeHandle (core useResizable, reduced).
 * @input defaultSize (dp, or core's `percent(n, {min?, max?})` of `containerSize`), minSize, maxSize (dp), collapsible,
 *   collapsedSize, snaps, direction; containerSize (the measured container length, for a percent defaultSize)
 * @output {size, isCollapsed, props, collapse, expand, setSize}: `props` is the ResizableProps a ResizeHandle takes
 * @position beside a ResizeHandle between two panes; the pane reads `size` (width or height in dp)
 * Reduced from core (Resizable.doc.mjs `useResizable`): numbers in dp only. Percent sizes, `shrinkOrder` cascades
 * and `autoSaveId` persistence are not offered (ResizeHandle's gaps list them).
 */
import React from 'react';
import type {ResizableProps} from './ResizeHandle.contract';
import {resolveDrag} from './internal/drag';
import type {TableColumnWidth} from '../Table/internal/types';

/** A size as a share of the container (core `percent(value, {min, max})`), bounded by dp floors or ceilings. */
export interface ResizablePercent {
  readonly unit: 'percent';
  readonly value: number;
  readonly min?: number;
  readonly max?: number;
}

/** Core's `percent(40, {min: pixel(333)})` (pixel from Table): 40% of the container, at least 333 dp. */
export function percent(
  value: number,
  bounds: {readonly min?: Dp; readonly max?: Dp} = {},
): ResizablePercent {
  const min = dp(bounds.min);
  const max = dp(bounds.max);
  return {
    unit: 'percent',
    value,
    ...(min !== undefined ? {min} : null),
    ...(max !== undefined ? {max} : null),
  };
}

/** A dp size: a number, or Table's `pixel(n)` (core reuses that helper for resizable bounds). */
type Dp = number | TableColumnWidth;
const dp = (value: Dp | undefined): number | undefined =>
  value === undefined
    ? undefined
    : typeof value === 'number'
      ? value
      : value.kind === 'pixel'
        ? value.width
        : undefined;

/** A percent size resolved against the container (undefined until it is measured). */
export function resolvePercent(
  size: ResizablePercent,
  containerSize: number | undefined,
): number | undefined {
  if (containerSize === undefined || containerSize <= 0) {
    return undefined;
  }
  const raw = (containerSize * size.value) / 100;
  return Math.round(
    Math.min(size.max ?? Infinity, Math.max(size.min ?? -Infinity, raw)),
  );
}

export interface UseResizableOptions {
  /** dp, or core's `percent()` of `containerSize` (applied once the container is measured, until the region is resized). */
  readonly defaultSize?: Dp | ResizablePercent;
  readonly minSize?: number;
  readonly maxSize?: number;
  readonly collapsible?: boolean;
  readonly collapsedSize?: number;
  readonly snaps?: ReadonlyArray<number>;
  readonly direction?: 'horizontal' | 'vertical';
  /** The container's measured length on the resize axis (dp), for a percent `defaultSize`. */
  readonly containerSize?: number;
}

export interface UseResizableResult {
  readonly size: number;
  readonly isCollapsed: boolean;
  readonly props: ResizableProps;
  collapse(): void;
  expand(): void;
  setSize(size: number): void;
}

export function useResizable({
  defaultSize = 250,
  minSize = 50,
  maxSize = Infinity,
  collapsible = false,
  collapsedSize = 40,
  snaps = [],
  direction = 'horizontal',
  containerSize,
}: UseResizableOptions = {}): UseResizableResult {
  const startSize =
    typeof defaultSize === 'number'
      ? defaultSize
      : 'kind' in defaultSize
        ? (dp(defaultSize) ?? 250)
        : (resolvePercent(defaultSize, containerSize) ??
          defaultSize.min ??
          250);
  const [state, setState] = React.useState({
    size: Math.min(maxSize, Math.max(minSize, startSize)),
    isCollapsed: false,
  });
  const dragStart = React.useRef<{size: number; state: typeof state} | null>(
    null,
  );
  const restore = React.useRef(state.size);
  const options = {minSize, maxSize, collapsible, collapsedSize, snaps};
  // A percent defaultSize: applied in the first layout pass after the container is known (no visible jump), once, and
  // not after the region has been resized.
  const touched = React.useRef(false);
  const asPercent =
    typeof defaultSize === 'number' || 'kind' in defaultSize
      ? undefined
      : defaultSize;
  const percentApplied = React.useRef(
    asPercent === undefined ||
      resolvePercent(asPercent, containerSize) !== undefined,
  );
  const percentSize =
    asPercent === undefined
      ? undefined
      : resolvePercent(asPercent, containerSize);
  React.useLayoutEffect(() => {
    if (
      percentApplied.current ||
      touched.current ||
      percentSize === undefined
    ) {
      return;
    }
    percentApplied.current = true;
    setState({
      size: Math.min(maxSize, Math.max(minSize, percentSize)),
      isCollapsed: false,
    });
  }, [percentSize, minSize, maxSize]);
  const latest = React.useRef({state, options});
  latest.current = {state, options};

  const collapse = React.useCallback(() => {
    if (
      !latest.current.options.collapsible ||
      latest.current.state.isCollapsed
    ) {
      return;
    }
    restore.current = latest.current.state.size;
    setState({size: 0, isCollapsed: true});
  }, []);
  const expand = React.useCallback(() => {
    if (!latest.current.state.isCollapsed) {
      return;
    }
    const {minSize: min, maxSize: max} = latest.current.options;
    setState({
      size: Math.min(max, Math.max(min, restore.current)),
      isCollapsed: false,
    });
  }, []);
  const setSize = React.useCallback((size: number) => {
    touched.current = true;
    const {minSize: min, maxSize: max} = latest.current.options;
    setState({size: Math.min(max, Math.max(min, size)), isCollapsed: false});
  }, []);

  const props: ResizableProps = {
    _direction: direction,
    _size: state.size,
    _minSizePx: minSize,
    _maxSizePx: maxSize,
    _isCollapsed: state.isCollapsed,
    _collapsible: collapsible,
    _collapsedSize: collapsedSize,
    _snaps: snaps,
    _onResizeStart: () => {
      touched.current = true;
      const current = latest.current.state;
      if (!current.isCollapsed) {
        restore.current = current.size;
      }
      dragStart.current = {size: current.size, state: current};
    },
    _onResizeMove: delta => {
      const start = dragStart.current;
      if (!start) {
        return;
      }
      setState(resolveDrag(start.size, delta, latest.current.options));
    },
    _onResizeEnd: () => {
      dragStart.current = null;
    },
    _onResizeCancel: () => {
      const start = dragStart.current;
      dragStart.current = null;
      if (start) {
        setState(start.state);
      }
    },
    _onCollapse: collapse,
    _onExpand: expand,
  };
  return {
    size: state.size,
    isCollapsed: state.isCollapsed,
    props,
    collapse,
    expand,
    setSize,
  };
}
