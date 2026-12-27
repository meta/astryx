// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The cartesian chart frame LineChart, AreaChart and BarChart share (core charts' vocabulary: `title`, `subtitle`,
 * `legend`, the categorical palette): it measures its width, lays out the plot inside the axis labels (sized from the
 * labels and the text scale), draws the grid and the data with one `Vector` and the selection with a second (so
 * scrubbing redraws only the overlay), puts the axis words, the tooltip and the legend in Text (they grow with large
 * text and read in the theme's type), and runs the selection:
 *
 * - **Touch:** a press or a horizontal drag selects the nearest category (a light haptic each time it changes); a
 *   vertical drag is left to the enclosing scroll view. The plot is a drag owner (platform/dragOwner) for horizontal
 *   drags, so an enclosing native scroll view's pan (and the content-wide back swipe) leave them to the chart; the
 *   screen-edge back swipe still wins. The selection stays after the finger lifts, with its tooltip;
 *   a press on the same category clears it.
 * - **Screen readers:** the chart is one adjustable element named by `title` (when given), with a summary of every series (first,
 *   last, low and high, in the locale's numbers); swiping up or down moves the selection one category and reads its
 *   values. That is the RN stand-in for iOS's audio graph and core's hidden data table (neither is available here).
 * - **Direction:** the plot is physical left to right in every layout direction (drawing, labels, touches and the
 *   tooltip agree); the title and the legend follow the app's direction.
 *
 * The chart kinds give `draw(plot)` (the data, memoised on data, size and theme) and `overlay(plot, selected)`.
 */
import React from 'react';
import {
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  View,
} from 'react-native';
import {Heading} from '../../Heading/Heading';
import {formatMessage, useStrings} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import type {BaseTargetProps} from '../base';
import {useDragOwner} from '../../platform/dragOwner';
import type {GestureOwns} from '../../platform/gestureOwnerView';
import {useHaptics} from '../../platform/haptics';
import {shadowStyle} from '../../platform/shadowStyle';
import {Text} from '../../Text/Text';
import {useAstryx} from '../../theme/useAstryx';
import {Vector} from '../../Vector/Vector';
import type {VectorShape} from '../../Vector/scene';
import {
  formatCompact,
  labelIndices,
  linear,
  minMax,
  niceTicks,
  type Ticks,
} from './scale';

export type ChartSeriesInput = {
  /** A stable id (selection, keys). */
  id: string;
  /** The series' name (legend, tooltip, screen readers). */
  label: string;
  /** One value per category; null leaves a gap. */
  values: readonly (number | null)[];
  /** The resolved color. */
  color: string;
};

export type Plot = {
  /** The plot rectangle in the frame's points. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Value → y. */
  yOf: (v: number) => number;
  /** Category index → the x of its center. */
  xOf: (i: number) => number;
  /** The width each category gets. */
  band: number;
  ticks: Ticks;
};

export type ChartFrameProps = {
  title?: string | undefined;
  subtitle?: string | undefined;
  categories: readonly string[];
  series: readonly ChartSeriesInput[];
  height: number;
  /** The value domain the kind needs (stacked totals, a zero baseline, an explicit `yDomain`). */
  domain: readonly [number, number];
  /** Categories as bands (bars) rather than points at the ends (lines). */
  banded: boolean;
  formatValue?: ((v: number) => string) | undefined;
  showGrid: boolean;
  legend: boolean;
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
  /** The data (does not depend on the selection). */
  draw: (plot: Plot) => VectorShape[];
  /** The selection's marks over the data (rule, points, highlights); [] for none. */
  overlay: (plot: Plot, selected: number | null) => VectorShape[];
  /** The chart's base target (`baseTargetProps`: id, hidden, the inspector's ref). */
  rootProps?: BaseTargetProps | undefined;
  /** Values a tooltip row shows per series at an index (default: the series' own value). */
  valueAt?:
    ((series: ChartSeriesInput, index: number) => number | null) | undefined;
};

const GAP = 8;

/**
 * Whether the chart lets another responder (an enclosing scroll view) take the touch: not once it scrubs, and not once
 * the finger has moved mostly sideways (from the first points of movement, before the 6 pt scrub threshold), so a
 * vertical scroll view's pan cannot take a horizontal drag in its first points.
 */
export function chartYieldsTouch(state: {
  dragging: boolean;
  dx: number;
  dy: number;
}): boolean {
  if (state.dragging) {
    return false;
  }
  return !(Math.abs(state.dx) >= 2 && Math.abs(state.dx) > Math.abs(state.dy));
}

/**
 * A scrub plays a `select` tick per point only on charts with at most this many points (as a stepped Slider ticks every
 * step and a finer one only at its marks): past it the points are too close to feel apart, so a scrub plays nothing and a
 * press still ticks once.
 */
export const CHART_SCRUB_TICK_MAX_POINTS = 24;

/** Whether a scrub across a chart of `count` points ticks per point. */
export function chartScrubTicks(count: number): boolean {
  return count > 0 && count <= CHART_SCRUB_TICK_MAX_POINTS;
}

/** A horizontal drag on the plot is the chart's (scrubbing); vertical drags stay the page's. */
const SCRUB_OWNS: GestureOwns = Object.freeze({left: true, right: true});

/** The locale's compact numbers (core charts' compactNumber), unless the chart gives its own words. */
export function useValueFormat(
  formatValue: ((v: number) => string) | undefined,
): (v: number) => string {
  const {locale} = useStrings();
  return React.useMemo(
    () => formatValue ?? ((v: number) => formatCompact(v, locale)),
    [formatValue, locale],
  );
}

const longest = (words: readonly string[]): number => {
  let n = 1;
  for (const w of words) {
    if (w.length > n) {
      n = w.length;
    }
  }
  return n;
};

/**
 * The chart's text scale: `textScale` alone. It already carries the app's text-size override when one is set (else the
 * system's scale); multiplying by `typeScale` (the same override) counted it twice.
 */
export function chartTextScale(a: {readonly textScale: number}): number {
  return a.textScale;
}

export function ChartFrame(props: ChartFrameProps): React.JSX.Element {
  const {
    title,
    subtitle,
    categories,
    series,
    height,
    domain,
    banded,
    showGrid,
    legend,
    selectedIndex,
    onSelect,
    draw,
    overlay,
  } = props;
  const a = useAstryx();
  const strings = useStrings();
  const haptics = useHaptics();
  const formatValue = useValueFormat(props.formatValue);
  const c = a.tokens.color;
  const [width, setWidth] = React.useState(0);
  const onLayout = React.useCallback(
    (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width)),
    [],
  );
  const scale = chartTextScale(a);
  const fontSize = 12 * scale;
  const ticks = React.useMemo(
    () => niceTicks(domain[0], domain[1], height < 140 ? 3 : 5),
    [domain, height],
  );
  const tickWords = React.useMemo(
    () => ticks.values.map(v => formatCompact(v, strings.locale, ticks.step)),
    [ticks, strings.locale],
  );
  const left =
    Math.ceil(Math.max(2, longest(tickWords)) * fontSize * 0.72) + GAP + 4;
  const bottom = Math.ceil(fontSize * 1.4) + GAP;
  const top = Math.ceil(fontSize * 0.7);
  const right = banded ? 0 : Math.ceil(fontSize);
  const plotW = Math.max(0, width - left - right);
  const plotH = Math.max(0, height - top - bottom);
  const n = categories.length;
  const band = n > 0 ? (banded ? plotW / n : plotW / Math.max(1, n - 1)) : 0;
  const plot: Plot = React.useMemo(
    () => ({
      x: left,
      y: top,
      width: plotW,
      height: plotH,
      yOf: linear(ticks.min, ticks.max, top + plotH, top),
      xOf: (i: number) =>
        banded
          ? left + band * (i + 0.5)
          : n <= 1
            ? left + plotW / 2
            : left + band * i,
      band,
      ticks,
    }),
    [left, top, plotW, plotH, ticks, banded, band, n],
  );

  const indexAt = React.useCallback(
    (x: number): number | null => {
      if (n === 0 || plotW <= 0) {
        return null;
      }
      const raw = banded ? (x - left) / band - 0.5 : (x - left) / band;
      return Math.max(0, Math.min(n - 1, Math.round(raw)));
    },
    [n, plotW, banded, left, band],
  );

  // Touch: a press selects (or clears the same category); a horizontal drag scrubs.
  const state = React.useRef({
    dragging: false,
    startIndex: null as number | null,
    dx: 0,
    dy: 0,
  });
  const latest = React.useRef({selectedIndex, onSelect, indexAt, haptics, n});
  latest.current = {selectedIndex, onSelect, indexAt, haptics, n};
  const responder = React.useMemo(() => {
    const select = (i: number | null, isScrub: boolean) => {
      const l = latest.current;
      if (i !== l.selectedIndex) {
        // `select` (a value changed step by step: a picker tick), so a theme's token reaches the charts too; a scrub
        // ticks per point only on a chart with few enough points (chartScrubTicks).
        if (i !== null && (!isScrub || chartScrubTicks(l.n))) {
          l.haptics.select();
        }
        l.onSelect(i);
      }
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => chartYieldsTouch(state.current),
      onPanResponderGrant: () => {
        state.current = {
          dragging: false,
          startIndex: latest.current.selectedIndex,
          dx: 0,
          dy: 0,
        };
      },
      onPanResponderMove: (e, g) => {
        state.current.dx = g.dx;
        state.current.dy = g.dy;
        if (
          !state.current.dragging &&
          Math.abs(g.dx) > 6 &&
          Math.abs(g.dx) > Math.abs(g.dy)
        ) {
          state.current.dragging = true;
        }
        if (state.current.dragging) {
          select(latest.current.indexAt(e.nativeEvent.locationX), true);
        }
      },
      onPanResponderRelease: e => {
        if (!state.current.dragging) {
          const i = latest.current.indexAt(e.nativeEvent.locationX);
          select(i === state.current.startIndex ? null : i, false);
        }
        state.current.dragging = false;
      },
      onPanResponderTerminate: () => {
        state.current.dragging = false;
      },
    });
  }, []);

  const drag = useDragOwner({owns: SCRUB_OWNS, enabled: n > 0});
  const PlotFrame = drag.Frame;

  const valueAt =
    props.valueAt ?? ((s: ChartSeriesInput, i: number) => s.values[i] ?? null);

  // Screen readers: a summary, and the selection's values as the adjustable value.
  const summary = React.useMemo(() => {
    if (n === 0 || series.length === 0) {
      return strings.chartNoData;
    }
    const parts = [
      formatMessage(strings.chartSummary, {
        count: formatNumber(strings, n),
        series: formatNumber(strings, series.length),
      }),
    ];
    for (const s of series) {
      let first: number | null = null;
      let last: number | null = null;
      for (const v of s.values) {
        if (v == null) {
          continue;
        }
        if (first === null) {
          first = v;
        }
        last = v;
      }
      if (first === null || last === null) {
        continue;
      }
      const [low, high] = minMax(s.values);
      parts.push(
        formatMessage(strings.chartSeriesRange, {
          label: s.label,
          first: formatValue(first),
          last: formatValue(last),
          low: formatValue(low),
          high: formatValue(high),
        }),
      );
    }
    return parts.join('. ');
  }, [n, series, strings, formatValue]);
  const pointWords = (i: number) =>
    [
      categories[i] ?? '',
      ...series.map(s =>
        formatMessage(strings.chartPoint, {
          label: s.label,
          value: (v => (v == null ? '–' : formatValue(v)))(valueAt(s, i)),
        }),
      ),
    ].join(', ');
  const onAction = (e: AccessibilityActionEvent) => {
    if (n === 0) {
      return;
    }
    const cur = selectedIndex;
    if (e.nativeEvent.actionName === 'increment') {
      onSelect(cur === null ? 0 : Math.min(n - 1, cur + 1));
    } else if (e.nativeEvent.actionName === 'decrement') {
      onSelect(cur === null ? n - 1 : Math.max(0, cur - 1));
    }
  };

  const dataShapes = React.useMemo<VectorShape[]>(() => {
    if (width <= 0) {
      return [];
    }
    const out: VectorShape[] = [];
    if (showGrid) {
      for (const v of ticks.values) {
        const y = Math.round(plot.yOf(v)) + 0.5;
        out.push({
          d: `M${plot.x} ${y}H${plot.x + plot.width}`,
          stroke: v === 0 ? c.borderEmphasized : c.border,
          strokeWidth: 1,
          nonScalingStroke: true,
        });
      }
    }
    out.push(...draw(plot));
    return out;
  }, [width, showGrid, ticks, plot, c.border, c.borderEmphasized, draw]);
  const overlayShapes = React.useMemo<VectorShape[]>(
    () => (width > 0 ? overlay(plot, selectedIndex) : []),
    [width, overlay, plot, selectedIndex],
  );

  const xLabels = labelIndices(
    n,
    plotW,
    longest(categories) * fontSize * 0.6 + GAP * 2,
  );
  const tooltip =
    selectedIndex !== null && selectedIndex < n && width > 0
      ? selectedIndex
      : null;
  const tipWidth = Math.min(180 * scale, width / 2 - GAP);
  // Beside the rule, on the side with more room, so the selected points stay visible.
  const ruleX = tooltip === null ? 0 : plot.xOf(tooltip);
  const tipX =
    tooltip === null
      ? 0
      : ruleX > width / 2
        ? Math.max(0, ruleX - tipWidth - GAP)
        : Math.min(width - tipWidth, ruleX + GAP);

  return (
    <View {...props.rootProps}>
      {title || subtitle ? (
        <View style={styles.titles}>
          {title ? <Heading level={3}>{title}</Heading> : null}
          {subtitle ? <Text type="supporting">{subtitle}</Text> : null}
        </View>
      ) : null}
      <PlotFrame
        {...drag.frameProps}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={title ? `${title}. ${summary}` : summary}
        accessibilityValue={
          selectedIndex !== null && selectedIndex < n
            ? {text: pointWords(selectedIndex)}
            : undefined
        }
        accessibilityHint={n > 0 ? strings.chartAdjustHint : undefined}
        accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
        onAccessibilityAction={onAction}
        onLayout={onLayout}
        style={[styles.plot, {height}]}
        {...drag.touchProps}
        {...responder.panHandlers}>
        {width > 0 ? (
          <Vector width={width} height={height} shapes={dataShapes} />
        ) : null}
        {width > 0 && overlayShapes.length > 0 ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Vector width={width} height={height} shapes={overlayShapes} />
          </View>
        ) : null}
        <View
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {ticks.values.map((v, i) => (
            <View
              key={`y${i}`}
              style={[
                styles.yLabel,
                {top: plot.yOf(v) - fontSize * 0.75, width: left - GAP},
              ]}>
              <Text type="supporting" size="xsm" maxLines={1}>
                {tickWords[i] ?? ''}
              </Text>
            </View>
          ))}
          {xLabels.map(i => {
            // Banded labels sit centred under their band; point labels centre on their point, except the first and
            // last, which align to the plot's ends so they never leave it.
            const w = Math.max(48, Math.min(banded ? band : band * 2, 140));
            const cx = plot.xOf(i);
            const edge =
              !banded && n > 1
                ? i === 0
                  ? 'start'
                  : i === n - 1
                    ? 'end'
                    : null
                : null;
            const x =
              edge === 'start'
                ? plot.x
                : edge === 'end'
                  ? plot.x + plot.width - w
                  : Math.max(0, Math.min(width - w, cx - w / 2));
            return (
              <View
                key={`x${i}`}
                style={[
                  styles.xLabel,
                  {top: top + plotH + GAP / 2, left: x, width: w},
                  edge === 'start'
                    ? styles.alignStart
                    : edge === 'end'
                      ? styles.alignEnd
                      : null,
                ]}>
                <Text type="supporting" size="xsm" maxLines={1}>
                  {categories[i] ?? ''}
                </Text>
              </View>
            );
          })}
          {tooltip !== null ? (
            <View
              style={[
                styles.tip,
                {
                  left: tipX,
                  width: tipWidth,
                  backgroundColor: c.backgroundPopover,
                  borderColor: c.border,
                },
                shadowStyle(a.tokens.shadow.med),
              ]}>
              <Text weight="semibold" size="sm" maxLines={2}>
                {categories[tooltip] ?? ''}
              </Text>
              {series.map(s => {
                const v = valueAt(s, tooltip);
                return (
                  <View key={s.id} style={styles.tipRow}>
                    <View style={[styles.swatch, {backgroundColor: s.color}]} />
                    <View style={styles.tipLabel}>
                      <Text size="sm" color="secondary" maxLines={1}>
                        {s.label}
                      </Text>
                    </View>
                    <Text size="sm" weight="semibold">
                      {v == null ? '–' : formatValue(v)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      </PlotFrame>
      {legend ? (
        <ChartLegend
          items={series.map(s => ({id: s.id, label: s.label, color: s.color}))}
        />
      ) : null}
    </View>
  );
}

export function ChartLegend({
  items,
  selectedId,
  onSelect,
}: {
  items: readonly {id: string; label: string; color: string; detail?: string}[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}): React.JSX.Element {
  const strings = useStrings();
  return (
    <View
      style={styles.legend}
      accessibilityElementsHidden={onSelect === undefined}
      importantForAccessibility={
        onSelect === undefined ? 'no-hide-descendants' : 'auto'
      }>
      {items.map(item => (
        <View
          key={item.id}
          style={[
            styles.legendItem,
            selectedId != null && selectedId !== item.id ? styles.dimmed : null,
          ]}
          accessible={onSelect !== undefined}
          accessibilityRole={onSelect !== undefined ? 'button' : undefined}
          accessibilityLabel={
            item.detail ? `${item.label}, ${item.detail}` : item.label
          }
          accessibilityHint={
            onSelect !== undefined ? strings.chartLegendHint : undefined
          }
          accessibilityState={
            onSelect !== undefined
              ? {selected: selectedId === item.id}
              : undefined
          }
          onStartShouldSetResponder={
            onSelect !== undefined ? () => true : undefined
          }
          onResponderRelease={
            onSelect !== undefined ? () => onSelect(item.id) : undefined
          }>
          <View style={[styles.swatch, {backgroundColor: item.color}]} />
          <Text size="sm" color="secondary">
            {item.label}
          </Text>
          {item.detail ? (
            <Text size="sm" weight="semibold">
              {item.detail}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  titles: {gap: 2, marginBottom: 12},
  // The plot is physical in every layout direction: drawing, labels, touches and the tooltip share one model.
  plot: {direction: 'ltr'},
  yLabel: {position: 'absolute', left: 0, alignItems: 'flex-end'},
  xLabel: {position: 'absolute', alignItems: 'center'},
  alignStart: {alignItems: 'flex-start'},
  alignEnd: {alignItems: 'flex-end'},
  tip: {
    position: 'absolute',
    top: 0,
    padding: 10,
    gap: 4,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tipRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  tipLabel: {flex: 1, minWidth: 0},
  swatch: {width: 10, height: 10, borderRadius: 3},
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 16,
    rowGap: 6,
    marginTop: 10,
  },
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: 6},
  dimmed: {opacity: 0.45},
});
