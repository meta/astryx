// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageList's row metrics (internal): the offsets FlatList reasons over, from the rows' MEASURED heights, with an
 * assumed height only for rows that have not been laid out yet.
 *
 * Why the list measures its own cells: it mounts at its end (`initialScrollIndex`), and React Native's VirtualizedList
 * needs `getItemLayout` for that — without it the first commit lays the tail out with no room above it, then re-windows
 * over stale offsets (the build-56 stall: most of the thread rendered in one burst). But with `getItemLayout` set,
 * VirtualizedList stops measuring cells altogether (it attaches no cell layout callback and reads every offset from
 * `getItemLayout`), so a constant guess placed EVERY row by the guess: rows taller than it pushed the real offset past
 * the guessed content end, VirtualizedList found no row at the offset and reset its window to the first rows, unmounting
 * the rows on screen (on a drag the transcript jumped). Here every cell reports its own height through
 * the list's `CellRendererComponent` (a plain View with the cell's onLayout, the same layout events VirtualizedList
 * itself listens to when it measures), and `getItemLayout` answers from those heights: exact for every row laid out,
 * the assumed height only for rows never rendered — so the offsets FlatList reasons over follow the real layout and
 * the content end it knows grows with it.
 */
import React from 'react';
import {
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

/** Measured cell heights by key, and the offsets of the rows in the list's current order (built when first asked for). */
export class RowMetrics {
  private readonly lengths = new Map<string, number>();
  private keys: readonly string[] = [];
  private offsets: Float64Array | null = null;
  private base = 0;

  constructor(private readonly assumed: number) {}

  /** The rows in order (their keys); a change of order or membership rebuilds the offsets on the next read. */
  setKeys(keys: readonly string[]): void {
    if (keys === this.keys) {
      return;
    }
    const same =
      keys.length === this.keys.length &&
      keys.every((key, i) => key === this.keys[i]);
    this.keys = keys;
    if (same) {
      return;
    }
    this.offsets = null;
    // Heights of rows that left the list are dropped (a replaced thread, removed messages): the map holds the current rows only.
    if (this.lengths.size > 0) {
      const present = new Set(keys);
      for (const key of this.lengths.keys()) {
        if (!present.has(key)) {
          this.lengths.delete(key);
        }
      }
    }
  }

  /** The content above the first row (the content container's top padding and the list header, when one shows). */
  setBase(base: number): void {
    if (base === this.base) {
      return;
    }
    this.base = base;
    this.offsets = null;
  }

  /** A cell's measured height (its row and the separator under it). Returns whether it changed. */
  record(key: string, length: number): boolean {
    if (this.lengths.get(key) === length) {
      return false;
    }
    this.lengths.set(key, length);
    this.offsets = null;
    return true;
  }

  /** Whether the row with this key has been laid out (its height is known). */
  isMeasured(key: string): boolean {
    return this.lengths.has(key);
  }

  /** FlatList's `getItemLayout`: the measured height and offset where known, the assumed height for rows never laid out. */
  layout(index: number): {length: number; offset: number; index: number} {
    const offsets = this.build();
    const i = Math.min(Math.max(0, index), Math.max(0, this.keys.length - 1));
    return {length: offsets[i + 1]! - offsets[i]!, offset: offsets[i]!, index};
  }

  private build(): Float64Array {
    if (this.offsets !== null && this.offsets.length === this.keys.length + 1) {
      return this.offsets;
    }
    const offsets = new Float64Array(this.keys.length + 1);
    let y = this.base;
    for (let i = 0; i < this.keys.length; i += 1) {
      offsets[i] = y;
      y += this.lengths.get(this.keys[i]!) ?? this.assumed;
    }
    offsets[this.keys.length] = y;
    this.offsets = offsets;
    return offsets;
  }
}

/** The list's cell-height recorder, reached by its cells (MeasuredCell) through context. */
export const RowMetricsContext = React.createContext<
  ((key: string, length: number) => void) | null
>(null);

/** The list's row-focus report: the key of the cell that keyboard focus moved into (focus events bubble from its views). */
export const RowFocusContext = React.createContext<
  ((key: string) => void) | null
>(null);

type CellProps = {
  cellKey: string;
  index?: number;
  item?: unknown;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  // RN types this handler's event as the DOM FocusEvent in VirtualizedList's CellRendererProps and as its own event on
  // View; `never` accepts either handler (a consumer's typecheck runs against RN's published types).
  onFocusCapture?: (event: never) => void;
  children?: React.ReactNode;
};

/**
 * FlatList's `CellRendererComponent`: the cell's View (as VirtualizedList renders it), reporting its laid-out height to
 * the list's row metrics, and passing the layout on when VirtualizedList asks for it too. It reports keyboard focus
 * moving into the cell to the list (RowFocusContext).
 */
export function MeasuredCell({
  cellKey,
  style,
  onLayout,
  onFocusCapture,
  children,
}: CellProps): React.JSX.Element {
  const record = React.useContext(RowMetricsContext);
  const reportFocus = React.useContext(RowFocusContext);
  const handleFocus = React.useCallback(
    () => reportFocus?.(cellKey),
    [cellKey, reportFocus],
  );
  const handleLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      record?.(cellKey, event.nativeEvent.layout.height);
      onLayout?.(event);
    },
    [cellKey, onLayout, record],
  );
  return (
    <View
      style={style}
      onLayout={handleLayout}
      {...(reportFocus ? {onFocus: handleFocus} : null)}
      {...(onFocusCapture ? {onFocusCapture: onFocusCapture as never} : null)}>
      {children}
    </View>
  );
}
