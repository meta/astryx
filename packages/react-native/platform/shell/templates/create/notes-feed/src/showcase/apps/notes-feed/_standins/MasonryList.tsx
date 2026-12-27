// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ScrollView, StyleSheet, useWindowDimensions, View} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewProps,
  StyleProp,
  ViewStyle,
} from 'react-native';

export interface MasonryPlacement {
  readonly index: number;
  readonly column: number;
  /** From the top of the grid (under the header and the top padding). */
  readonly top: number;
  readonly height: number;
}

export interface MasonryLayout {
  readonly placements: readonly MasonryPlacement[];
  /** The tallest column, without a trailing gap. */
  readonly height: number;
}

/** Places items of `heights` in `columns` columns `gap` apart: each into the shortest column, ties to the leading one. */
export function masonryLayout(
  heights: readonly number[],
  columns: number,
  gap: number,
): MasonryLayout {
  const bottoms = Array.from({length: Math.max(1, columns)}, () => 0);
  const placements = heights.map((height, index) => {
    let column = 0;
    for (let candidate = 1; candidate < bottoms.length; candidate++) {
      if (bottoms[candidate]! < bottoms[column]!) {
        column = candidate;
      }
    }
    const top = bottoms[column]!;
    bottoms[column] = top + height + gap;
    return {index, column, top, height};
  });
  const tallest = Math.max(...bottoms);
  return {placements, height: heights.length > 0 ? tallest - gap : 0};
}

/** The lead in the direction of travel: this long at the current speed, between `MIN_LEAD` and `MAX_LEAD` viewports. */
const LEAD_SECONDS = 0.35;
const MIN_LEAD = 2;
const MAX_LEAD = 4;
/** At rest (and on the side the list moves away from): viewports kept mounted above and below the visible region. */
const REST_ABOVE = 1;
const REST_BELOW = 2;

/**
 * The lead, in viewports, for a list moving at `velocity` points per second (positive: down) with a visible height of
 * `viewport`: 0.35 s of travel, two to four viewports, in half-viewport steps (so a fling changes it a few times, not
 * per frame); signed by the direction; 0 below one viewport per second (at rest or barely moving).
 */
export function masonryLead(velocity: number, viewport: number): number {
  const height = Math.max(1, viewport);
  if (Math.abs(velocity) < height) {
    return 0;
  }
  const lead = Math.min(
    MAX_LEAD,
    Math.max(MIN_LEAD, (Math.abs(velocity) * LEAD_SECONDS) / height),
  );
  return (Math.sign(velocity) * Math.round(lead * 2)) / 2;
}

/**
 * The mounted range in scroll-content coordinates for a list at `offset` (its quantised scroll offset) with a visible
 * height of `viewport` and a signed `lead` (`masonryLead`): the side the list moves towards mounts the lead, the other
 * keeps its rest margin.
 */
export function masonryRange(
  offset: number,
  viewport: number,
  lead: number,
): {from: number; to: number} {
  const above = lead < 0 ? Math.max(REST_ABOVE, -lead) : REST_ABOVE;
  const below = lead > 0 ? Math.max(REST_BELOW, lead) : REST_BELOW;
  return {from: offset - viewport * above, to: offset + viewport * (1 + below)};
}

/** The placements within `[from, to]` (grid coordinates). */
export function masonryWindow(
  placements: readonly MasonryPlacement[],
  from: number,
  to: number,
): MasonryPlacement[] {
  return placements.filter(
    item => item.top + item.height >= from && item.top <= to,
  );
}

const styles = StyleSheet.create({cell: {position: 'absolute'}});

interface MasonryCellProps<T> {
  cellKey: string;
  item: T;
  index: number;
  top: number;
  start: number;
  width: number;
  renderItem: MasonryListProps<T>['renderItem'];
  onMeasure: (key: string, height: number) => void;
}

/** One placed cell. Memoised: a window move or a re-layout re-renders only the cells whose item or place changed. */
function MasonryCellImpl<T>({
  cellKey,
  item,
  index,
  top,
  start,
  width,
  renderItem,
  onMeasure,
}: MasonryCellProps<T>): React.JSX.Element {
  const onLayout = useCallback(
    (event: LayoutChangeEvent) =>
      onMeasure(cellKey, event.nativeEvent.layout.height),
    [cellKey, onMeasure],
  );
  return (
    <View onLayout={onLayout} style={[styles.cell, {top, start, width}]}>
      {renderItem({item, index, width})}
    </View>
  );
}
const MasonryCell = React.memo(MasonryCellImpl) as typeof MasonryCellImpl;

export interface MasonryListProps<T> {
  data: readonly T[];
  keyExtractor: (item: T) => string;
  renderItem: (info: {
    item: T;
    index: number;
    width: number;
  }) => React.ReactElement;
  /** An item's height at `width` before it has been measured. */
  estimateHeight: (item: T, width: number) => number;
  columns?: number;
  /** Between columns and between items in a column. */
  gap: number;
  /** Around the grid (start, end, top and bottom). */
  padding: number;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  onEndReached?: () => void;
  /** How close to the end, in viewports, `onEndReached` fires (default 1; further while a fling leads towards the end). */
  endThreshold?: number;
  /** Scroll-view props (the navigation tier's `useScreenScrollProps`: insets, keyboard, pull to refresh). */
  scrollProps?: ScrollViewProps;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function MasonryList<T>({
  data,
  keyExtractor,
  renderItem,
  estimateHeight,
  columns = 2,
  gap,
  padding,
  header,
  footer,
  onEndReached,
  endThreshold = 1,
  scrollProps,
  contentContainerStyle,
  testID,
}: MasonryListProps<T>): React.JSX.Element {
  const screen = useWindowDimensions();
  const [size, setSize] = useState({
    width: screen.width,
    height: screen.height,
  });
  const [headerHeight, setHeaderHeight] = useState(0);
  const measured = useRef(new Map<string, number>());
  const [version, setVersion] = useState(0);
  const frame = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
      }
    },
    [],
  );
  const report = useCallback((key: string, height: number) => {
    const previous = measured.current.get(key);
    if (previous !== undefined && Math.abs(previous - height) < 0.5) {
      return;
    }
    measured.current.set(key, height);
    if (frame.current === null) {
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setVersion(value => value + 1);
      });
    }
  }, []);

  const columnWidth = Math.max(
    0,
    (size.width - padding * 2 - gap * (columns - 1)) / columns,
  );
  const layout = useMemo(
    () =>
      masonryLayout(
        data.map(
          item =>
            measured.current.get(keyExtractor(item)) ??
            estimateHeight(item, columnWidth),
        ),
        columns,
        gap,
      ),
    // `version` re-runs the placement when a measurement lands (the map itself is a ref).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, keyExtractor, estimateHeight, columnWidth, columns, gap, version],
  );
  const gridHeight = layout.height + padding * 2;

  // The scroll offset in quarter-viewport steps and the lead in half viewports: enough to keep the mounted window ahead
  // of the eye without a render per frame.
  const [view, setView] = useState({offset: 0, lead: 0});
  const offset = view.offset;
  const offsetRef = useRef(0);
  const leadRef = useRef(0);
  const last = useRef<{y: number; t: number; v: number} | null>(null);
  const endFor = useRef(-1);
  const checkEnd = useCallback(
    (y: number) => {
      if (!onEndReached || endFor.current === data.length) {
        return;
      }
      // A fling towards the end asks as far ahead as its lead reaches, so the next page is on its way before the fling
      // gets to the last card.
      const threshold = Math.max(endThreshold, leadRef.current);
      if (
        y + size.height >=
        headerHeight + gridHeight - size.height * threshold
      ) {
        endFor.current = data.length;
        onEndReached();
      }
    },
    [
      onEndReached,
      data.length,
      size.height,
      headerHeight,
      gridHeight,
      endThreshold,
    ],
  );
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const t =
        typeof event.timeStamp === 'number' && event.timeStamp > 0
          ? event.timeStamp
          : Date.now();
      const step = Math.max(1, size.height / 4);
      const quantised = Math.floor(y / step) * step;
      // Points per second since the previous event (0 for the first one or when no time has passed), smoothed over the
      // last few events so event-timing jitter does not flip the lead between steps.
      const previous = last.current;
      const raw =
        previous && t > previous.t
          ? ((y - previous.y) * 1000) / (t - previous.t)
          : 0;
      const velocity =
        previous && t - previous.t < 100 ? (previous.v + raw) / 2 : raw;
      last.current = {y, t, v: velocity};
      const lead = masonryLead(velocity, size.height);
      if (quantised !== offsetRef.current || lead !== leadRef.current) {
        offsetRef.current = quantised;
        leadRef.current = lead;
        setView(current =>
          current.offset === quantised && current.lead === lead
            ? current
            : {offset: quantised, lead},
        );
      }
      checkEnd(y);
    },
    [size.height, checkEnd],
  );
  // A first page shorter than the screen (a filtered feed) asks for more without a scroll.
  useEffect(() => checkEnd(offsetRef.current), [checkEnd]);

  const range = masonryRange(offset, size.height, view.lead);
  const mounted = masonryWindow(
    layout.placements,
    range.from - headerHeight - padding,
    range.to - headerHeight - padding,
  );

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setSize(current =>
      current.width === width && current.height === height
        ? current
        : {width, height},
    );
  }, []);

  return (
    <ScrollView
      {...scrollProps}
      contentContainerStyle={[
        scrollProps?.contentContainerStyle,
        contentContainerStyle,
      ]}
      onScroll={onScroll}
      scrollEventThrottle={16}
      onLayout={onLayout}
      testID={testID}>
      {header ? (
        <View
          onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}>
          {header}
        </View>
      ) : null}
      <View
        style={{height: gridHeight}}
        testID={testID ? `${testID}-grid` : undefined}>
        {mounted.map(placement => {
          const item = data[placement.index]!;
          const key = keyExtractor(item);
          return (
            <MasonryCell
              key={key}
              cellKey={key}
              item={item}
              index={placement.index}
              top={padding + placement.top}
              start={padding + placement.column * (columnWidth + gap)}
              width={columnWidth}
              renderItem={renderItem}
              onMeasure={report}
            />
          );
        })}
      </View>
      {footer}
    </ScrollView>
  );
}
