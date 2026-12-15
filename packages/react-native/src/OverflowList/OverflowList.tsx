// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * OverflowList — a row that shows as many items as fit and collapses the rest into a "more" menu (core OverflowList).
 * @input children, onOverflowChange, gap, minVisibleItems, maxVisibleItems, maxRows, collapseFrom, behavior;
 *   id/isHidden
 * @output A row View (not an element) of the visible items plus, when some collapse, an overflow indicator: a
 *   MoreMenu named "<n> more" whose rows are the collapsed items (their `label`, `icon`, `onClick`, `href`,
 *   `isDisabled` props)
 * @position Tab rows, breadcrumb trails, filter chips, action bars
 * RN/system control: none fits (no RN view collapses its children). Measured with `onLayout`: the available width (the
 *   row itself for 'observeSelf'; an outer box that stretches while the row hugs its items for 'observeParent') and
 *   every item's natural width from an invisible copy of the items (hidden from touches and screen readers), so a
 *   collapsed item keeps a width to come back with. Rows are packed in order; `maxRows` assumes rows of equal height.
 * Core's `overflowRenderer` returned web UI; here it returns RN content drawn
 *   instead of the MoreMenu (the ruler measures it with every item collapsed, its widest likely form). The indicator
 *   keeps its width: when minVisibleItems forces more than fits, the shown items shrink, never the indicator.
 */
import React from 'react';
import {View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {spaceValue} from '../Stack/Stack.styles';
import {useAstryx} from '../theme/useAstryx';
import type {
  OverflowItem,
  OverflowListCoreProps,
} from './OverflowList.contract';
import {fitCount} from './internal/fit';
import {overflowOption} from './internal/option';
import {useOverflowListStyles} from './OverflowList.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type OverflowListProps = OverflowListCoreProps & RNBaseProps;

export function OverflowList({
  children,
  onOverflowChange,
  gap = 2,
  minVisibleItems = 0,
  maxVisibleItems,
  maxRows,
  collapseFrom = 'end',
  behavior = 'observeSelf',
  overflowRenderer,
  id,
  isHidden,
}: OverflowListProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('OverflowList', inspectBase);
  const s = useOverflowListStyles();
  const a = useAstryx();
  const strings = useStrings();
  const items = React.Children.toArray(children);
  const count = items.length;
  const keys = items.map((item, index) =>
    React.isValidElement(item) && item.key != null
      ? String(item.key)
      : `item-${index}`,
  );
  const spacing = spaceValue(a, gap);

  const [available, setAvailable] = React.useState<number | null>(null);
  const [widths, setWidths] = React.useState<Readonly<Record<string, number>>>(
    {},
  );
  const [indicatorWidth, setIndicatorWidth] = React.useState<number | null>(
    null,
  );
  const onAvailable = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setAvailable(current => (current === width ? current : width));
  };
  const measureItem = (key: string) => (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setWidths(current =>
      current[key] === width ? current : {...current, [key]: width},
    );
  };

  const floor = Math.min(Math.max(0, minVisibleItems), count);
  const cap = Math.max(floor, Math.min(count, maxVisibleItems ?? count));
  const measured =
    available !== null &&
    indicatorWidth !== null &&
    keys.every(key => widths[key] !== undefined);
  const fromEnd = collapseFrom === 'end';
  const visible = measured
    ? fitCount({
        widths: keys.map(key => widths[key] ?? 0),
        indicator: indicatorWidth,
        available,
        gap: spacing,
        rows: Math.max(1, maxRows ?? 1),
        floor,
        cap,
        fromEnd,
      })
    : cap;
  const shownIndexes = fromEnd
    ? [...Array(visible).keys()]
    : [...Array(visible).keys()].map(index => count - visible + index);
  const hidden: OverflowItem[] = items
    .map((child, index) => ({child, index}))
    .filter(({index}) => !shownIndexes.includes(index));

  // Report membership changes only (not unrelated re-renders): the collapsed set, or [] once it widens back out.
  const report = React.useRef(onOverflowChange);
  report.current = onOverflowChange;
  const signature = hidden.map(item => keys[item.index]).join('\u0000');
  const lastSignature = React.useRef('');
  const hiddenRef = React.useRef(hidden);
  hiddenRef.current = hidden;
  React.useEffect(() => {
    if (signature === lastSignature.current) {
      return;
    }
    lastSignature.current = signature;
    report.current?.(hiddenRef.current);
  }, [signature]);

  const indicatorLabel = (n: number) =>
    formatMessage(strings.moreCount, {count: formatNumber(strings, n)});
  const indicator =
    hidden.length > 0 ? (
      <View key="overflow-indicator" style={s.indicator}>
        {overflowRenderer !== undefined ? (
          overflowRenderer(hidden)
        ) : (
          <MoreMenu
            label={indicatorLabel(hidden.length)}
            alignment={fromEnd ? 'end' : 'start'}
            items={hidden.map(item => overflowOption(item, indicatorLabel(1)))}
            {...(id !== undefined ? {id: `${id}-more`} : null)}
          />
        )}
      </View>
    ) : null;
  const shown = shownIndexes.map(index => (
    <View key={keys[index]} style={s.shownItem}>
      {items[index]}
    </View>
  ));
  const wraps = (maxRows ?? 1) > 1;
  const row = (
    <View
      style={[
        s.row,
        wraps && s.wrap,
        {gap: spacing},
        behavior === 'observeParent' && s.hug,
      ]}
      {...(behavior === 'observeSelf' ? {onLayout: onAvailable} : null)}>
      {fromEnd ? shown : null}
      {indicator}
      {fromEnd ? null : shown}
    </View>
  );
  // The invisible copy every width is read from (children at their natural width, and a sample indicator).
  const ruler = (
    <View
      style={s.ruler}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...(id !== undefined ? {testID: `${id}-ruler`} : null)}>
      {items.map((item, index) => (
        <View
          key={keys[index]}
          style={s.item}
          onLayout={measureItem(keys[index] ?? `item-${index}`)}
          {...(id !== undefined ? {testID: `${id}-ruler-${index}`} : null)}>
          {item}
        </View>
      ))}
      <View
        style={s.item}
        onLayout={event => {
          const width = event.nativeEvent.layout.width;
          setIndicatorWidth(current => (current === width ? current : width));
        }}
        {...(id !== undefined ? {testID: `${id}-ruler-indicator`} : null)}>
        {overflowRenderer !== undefined ? (
          overflowRenderer(items.map((child, index) => ({child, index})))
        ) : (
          <MoreMenu label={indicatorLabel(count)} items={[]} />
        )}
      </View>
    </View>
  );
  const baseProps = baseTargetProps(inspectBase);
  return (
    <View
      accessible={false}
      {...baseProps}
      style={[s.root, baseProps.style]}
      {...(behavior === 'observeParent' ? {onLayout: onAvailable} : null)}>
      {row}
      {ruler}
    </View>
  );
}
