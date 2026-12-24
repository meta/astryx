// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SegmentedControl — one choice from a few mutually exclusive segments, all visible at once (core SegmentedControl).
 * @input label (never drawn), value + onChange(value), children (SegmentedControlItem), size, layout,
 *   isDisabled + disabledMessage; id/isHidden on the track
 * @output a muted track holding the segments; the selected one is a raised pill; a leading VisuallyHidden name
 * @position switching a value or a mode in place (not page navigation; TabList for that)
 * RN/system control: drawn from tokens with Pressable segments and the platform's press feedback by default. iOS under a
 *   native opt-in (the theme's `native.presentation`, iOS Default; the provider's `nativePresentation`, e.g.
 *   `{SegmentedControl: 'adaptive-native'}`) with the controls package: UISegmentedControl (platform AstryxSegmentedControl),
 *   the segments' titles (or an icon for a hidden label), the selected index and per-segment disabled crossing. The
 *   drawn segments stay wherever the native control would cut a title (UIKit truncates): at large text (AX1 and up),
 *   once its fitting width exceeds the room (that sticks for the control) — and with a disabled reason (the native control
 *   cannot show it). Android keeps the drawn segments (Material's segmented button is not linked).
 * Accessibility: X5 group pattern: the track (role `radiogroup`) is not an element; the label is a VisuallyHidden text
 *   read first; each segment is a radio named by its label (even when hidden or truncated), checked when selected.
 * Large text (AX1 and up, `useStackAtLargeText`), or a label that would break inside a word (many narrow segments): the track wraps, so a segment that does not fit starts a new row and
 *   the rows' segments grow to fill it. Once every segment has reported its one-line width and the row its room, the rows
 *   are balanced by count (4 → 2 + 2, 5 → 3 + 2; one row when all fit), never a lone segment stretched across the last
 *   row; until then (first layout, or a renderer without layout events) the track wraps greedily. Order, roles and the
 *   checked state are unchanged: the rows are plain layout views inside the radiogroup. At every text size a label never cuts: wider than its segment, it wraps at word
 *   breaks and the segment grows taller (a library divergence, listed in the upstream gaps).
 * Composition: SegmentedControlContext (value, select, size, layout, reason, wraps); B01 ConnectedGroupContext (`flush`: the
 *   track draws the frame, segments draw none, disabled with the control) and withPositions (PositionContext).
 */
import React from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren, withPositions} from '../internal/composition';
import {
  ConnectedGroupContext,
  type ConnectedGroupValue,
} from '../internal/connectedGroup';
import {useControlledWarning} from '../internal/controlled';
import {useHaptics} from '../platform/haptics';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {
  useNativeControl,
  usePresentation,
} from '../platform/presentation/usePresentation';
import {useAstryx} from '../theme/useAstryx';
import {useAstryxContextValue} from '../theme/internal/state';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import type {SegmentedControlCoreProps} from './SegmentedControl.contract';
import {useComponentOverrides} from '../theme/componentOverrides';
import {useSegmentedControlStyles} from './SegmentedControl.styles';
import {balancedRowSizes} from './internal/balancedRows';
import {
  SegmentedControlContext,
  type SegmentedControlContextValue,
} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';
import type {SegmentedControlItemProps} from './SegmentedControlItem';

export type SegmentedControlProps = SegmentedControlCoreProps & RNBaseProps;

type SegmentItem = {
  value: string;
  label: string;
  isLabelHidden: boolean;
  icon?: string;
  isDisabled: boolean;
};

/**
 * The SegmentedControlItem children's props, in order, for the native control (fragments flattened); null when another
 * element stands among them (a wrapper component may render items the native control cannot read: the drawn track,
 * which reads them through context, shows them all).
 */
function segmentItems(children: React.ReactNode): SegmentItem[] | null {
  const items: SegmentItem[] = [];
  let readable = true;
  const visit = (node: React.ReactNode) => {
    React.Children.forEach(node, child => {
      if (!React.isValidElement(child)) {
        return;
      }
      if (child.type === React.Fragment) {
        visit((child.props as {children?: React.ReactNode}).children);
        return;
      }
      const type = child.type as {astryxPart?: string};
      if (type.astryxPart !== 'SegmentedControlItem') {
        readable = false;
        return;
      }
      const props = child.props as SegmentedControlItemProps;
      items.push({
        value: props.value,
        label: props.label,
        isLabelHidden: props.isLabelHidden === true,
        isDisabled: props.isDisabled === true,
        ...(props.icon !== undefined ? {icon: props.icon} : null),
      });
    });
  };
  visit(children);
  return readable ? items : null;
}

export function SegmentedControl({
  value,
  onChange,
  label,
  size = 'md',
  layout = 'hug',
  isDisabled = false,
  disabledMessage,
  children,
  ...base
}: SegmentedControlProps): React.JSX.Element {
  useInspectable('SegmentedControl', base, undefined, size);
  const s = useSegmentedControlStyles();
  // Theme component overrides (DECISIONS I13): the track.
  const o = useComponentOverrides('SegmentedControl', {size});
  useControlledWarning('SegmentedControl', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  checkSlotChildren('SegmentedControl', 'children', children, [
    'SegmentedControlItem',
  ]);
  const haptics = useHaptics();
  // A label that would break inside a word (many narrow segments) switches the track to wrapping, as at large text: each
  // segment then keeps its words' width and a segment that does not fit starts a new row. It stays on for this control
  // (a wider container later, e.g. after rotating, still lays the segments in one row when they fit, as wrapping does).
  // Scripts without spaces between words (Chinese, Japanese, Thai) wrap between letters, so a long label there switches
  // to wrapping too: rows of segments rather than one tall segment.
  const [brokeWord, setBrokeWord] = React.useState(false);
  const reportWordBreak = React.useCallback(() => setBrokeWord(true), []);
  const wraps = useStackAtLargeText() || brokeWord;
  // Balanced rows (a wrapping track): the segments' one-line widths and the room inside the track, from layout events;
  // the row sizes change state only when they change (a settled layout, not motion).
  const naturalWidths = React.useRef<(number | undefined)[]>([]);
  const rowRoom = React.useRef<number | null>(null);
  const rowGap = React.useRef(0);
  const [rowSizes, setRowSizes] = React.useState<number[] | null>(null);
  const rebalance = React.useCallback(() => {
    const next = balancedRowSizes(
      naturalWidths.current,
      rowRoom.current,
      rowGap.current,
    );
    setRowSizes(previous =>
      previous !== null &&
      next !== null &&
      previous.length === next.length &&
      previous.every((size, index) => size === next[index])
        ? previous
        : next === null
          ? previous
          : next,
    );
  }, []);
  const reportNaturalWidth = React.useCallback(
    (index: number, width: number) => {
      if (
        naturalWidths.current[index] !== undefined &&
        Math.abs(naturalWidths.current[index]! - width) < 0.5
      ) {
        return;
      }
      naturalWidths.current[index] = width;
      rebalance();
    },
    [rebalance],
  );
  const onRowLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const width = event.nativeEvent.layout.width;
      if (rowRoom.current !== null && Math.abs(rowRoom.current - width) < 0.5) {
        return;
      }
      rowRoom.current = width;
      rebalance();
    },
    [rebalance],
  );
  const latest = React.useRef({value, onChange, haptics});
  latest.current = {value, onChange, haptics};
  // A segment change plays `select`; a tap on the selected segment changes nothing and plays nothing.
  const select = React.useCallback((next: string) => {
    if (next === latest.current.value) {
      return;
    }
    latest.current.haptics.select();
    latest.current.onChange(next);
  }, []);
  // A theme that prefers platform controls (iOS Default) draws the fallback in iOS 26's capsule shape.
  const themePresentation =
    useAstryxContextValue().inputs.theme.native?.presentation;
  const platformShape =
    themePresentation !== undefined && themePresentation !== 'none';
  const context = React.useMemo<SegmentedControlContextValue>(
    () => ({
      value,
      select,
      size,
      layout,
      wraps,
      reportWordBreak,
      reportNaturalWidth,
      disabledMessage,
      platformShape,
    }),
    [
      value,
      select,
      size,
      layout,
      wraps,
      reportWordBreak,
      reportNaturalWidth,
      disabledMessage,
      platformShape,
    ],
  );
  const group = React.useMemo<ConnectedGroupValue>(
    () => ({
      orientation: 'horizontal',
      isDisabled,
      join: 'flush',
      isMemberPressScaled: false,
    }),
    [isDisabled],
  );
  const baseProps = baseTargetProps(base);

  // The native control (iOS, opted in): the items read from the children, the selection as an index.
  const a = useAstryx();
  const presentation = usePresentation('SegmentedControl');
  const NativeSegmented = useNativeControl('SegmentedControl');
  const [nativeTooWide, setNativeTooWide] = React.useState(false);
  const room = React.useRef<number | null>(null);
  const fitting = React.useRef<number | null>(null);
  const checkFit = React.useCallback(() => {
    if (
      room.current !== null &&
      fitting.current !== null &&
      fitting.current > room.current + 0.5
    ) {
      setNativeTooWide(true);
    }
  }, []);
  const items = React.useMemo(() => segmentItems(children), [children]);
  const nativeReady =
    presentation === 'native' &&
    NativeSegmented !== null &&
    !wraps &&
    !nativeTooWide &&
    !(isDisabled && disabledMessage !== undefined) &&
    items !== null &&
    items.length > 0;
  if (nativeReady && items !== null) {
    const selectedIndex = items.findIndex(item => item.value === value);
    return (
      <View
        accessible={false}
        {...baseProps}
        style={[s.nativeRoom, s.layout[layout], baseProps.style]}
        onLayout={event => {
          room.current = event.nativeEvent.layout.width;
          checkFit();
        }}>
        <VisuallyHidden>{label}</VisuallyHidden>
        <NativeSegmented
          items={items}
          selectedIndex={selectedIndex}
          onSelect={index => {
            // UIKit's own feel: no library haptic on the native control (a tap plays none; its slide plays its ticks).
            const item = items[index];
            if (item !== undefined && item.value !== latest.current.value) {
              latest.current.onChange(item.value);
            }
          }}
          layout={layout}
          size={size}
          isDisabled={isDisabled}
          colorScheme={a.mode}
          onFittingSize={fit => {
            fitting.current = fit.width;
            checkFit();
          }}
          {...(layout === 'fill' ? {style: s.nativeFill} : null)}
        />
      </View>
    );
  }

  const positioned = React.Children.toArray(withPositions(children));
  if (naturalWidths.current.length !== positioned.length) {
    naturalWidths.current.length = positioned.length;
  }
  // The gap between segments (and between rows): the track's own, after theme overrides and the app's style.
  const trackStyle = [
    s.track,
    s.size[size],
    s.layout[layout],
    wraps && s.wrap,
    platformShape && (wraps ? s.platformWrappedTrack[size] : s.platformTrack),
    o.root,
    baseProps.style,
  ];
  const flat: ViewStyle =
    (StyleSheet.flatten(trackStyle) as ViewStyle | undefined) ?? {};
  const gap =
    typeof flat.columnGap === 'number'
      ? flat.columnGap
      : typeof flat.gap === 'number'
        ? flat.gap
        : 0;
  rowGap.current = gap;
  const rowGapStyle = {gap};
  // Balanced only when the sizes cover exactly these segments and need more than one row; otherwise one row (wrapping
  // greedily until measured). With balanced rows a hugging track spans its container, as a wrapped one already does.
  const balanced =
    wraps &&
    rowSizes !== null &&
    rowSizes.length > 1 &&
    rowSizes.reduce((sum, n) => sum + n, 0) === positioned.length
      ? rowSizes
      : null;
  let content: React.ReactNode = positioned;
  if (wraps) {
    if (balanced === null) {
      content = (
        <View style={[s.row, s.wrap, rowGapStyle]} onLayout={onRowLayout}>
          {positioned}
        </View>
      );
    } else {
      let start = 0;
      content = balanced.map((count, row) => {
        const end = start + count;
        const segments = positioned.filter(
          (_, index) => index >= start && index < end,
        );
        start = end;
        return (
          <View
            key={`row-${row}`}
            style={[s.row, rowGapStyle]}
            {...(row === 0 ? {onLayout: onRowLayout} : null)}>
            {segments}
          </View>
        );
      });
    }
  }

  return (
    <View
      accessible={false}
      accessibilityRole="radiogroup"
      {...baseProps}
      style={[
        ...trackStyle,
        wraps && s.rows,
        balanced !== null && s.layout.fill,
        wraps && o.root,
        wraps && baseProps.style,
      ]}>
      <VisuallyHidden>{label}</VisuallyHidden>
      <SegmentedControlContext.Provider value={context}>
        <ConnectedGroupContext.Provider value={group}>
          {content}
        </ConnectedGroupContext.Provider>
      </SegmentedControlContext.Provider>
    </View>
  );
}
