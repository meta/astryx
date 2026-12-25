// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartLegend.tsx
 * @input Legend items plus logical position and alignment; inside Chart, the
 *   chart's series highlight
 * @output Standalone chart legend component; inside Chart, the hover and
 *   keyboard input that highlights a series
 * @position Can be used inside Chart via the `legend` prop, or independently
 *
 * @example
 * ```
 * <Chart
 *   data={data}
 *   xKey="month"
 *   series={series}
 *   legend={{position: 'top', alignment: 'start'}}
 * />
 * ```
 */

'use client';

import {useContext, useId, useRef} from 'react';
import * as stylex from '@stylexjs/stylex';
import {HStack, Text, useTranslator, VStack} from '@astryxdesign/core';
import {useListFocus} from '@astryxdesign/core/hooks';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {focusOutlineStyles} from '@astryxdesign/core/utils/focusOutline.stylex';
import {ChartSwatch, swatchVariantForType} from './ChartSwatch';
import type {LegendHighlightBehavior, LegendItem} from './legend';
import {
  ChartBuiltInLegendContext,
  ChartSeriesHighlightContext,
  type HighlightItem,
  type SeriesHighlightStore,
} from './seriesHighlight';

export type {LegendHighlightBehavior, LegendItem};

export type LegendPosition = 'top' | 'bottom' | 'start' | 'end';
export type LegendAlignment = 'start' | 'center' | 'end';

export interface ChartLegendProps {
  /** Legend items to display */
  items?: LegendItem[];
  /** Position of the legend relative to the chart. Default: 'bottom' */
  position?: LegendPosition;
  /** Alignment of the legend within its position. Default: 'start' */
  alignment?: LegendAlignment;
  /**
   * Inside Chart, whether pointing at or focusing a derived legend item
   * highlights its series: `'series'` dims the other series while the item
   * is hovered or has keyboard focus, and `'none'` turns that off. It
   * applies to a derived legend with two or more items on a chart with no
   * heatmap; caller-supplied `items` never highlight. A ChartLegend rendered
   * outside Chart ignores it.
   * @default 'series'
   */
  highlightBehavior?: LegendHighlightBehavior;
}

const ITEM_SELECTOR = '[role="listitem"]';

const styles = stylex.create({
  // The item starts its own stacking context, so the hit area can sit under
  // the item's content: the label stays selectable.
  item: {
    position: 'relative',
    isolation: 'isolate',
  },
  // The hit area reaches halfway into the gap to each neighbouring item, so
  // a pointer between two items is always over one of them.
  rowHitArea: {
    '::before': {
      content: '""',
      position: 'absolute',
      zIndex: -1,
      insetBlock: `calc(${spacingVars['--spacing-3']} / -2)`,
      insetInline: `calc(${spacingVars['--spacing-3']} / -2)`,
    },
  },
  columnHitArea: {
    '::before': {
      content: '""',
      position: 'absolute',
      zIndex: -1,
      insetBlock: `calc(${spacingVars['--spacing-3']} / -2)`,
      insetInline: 0,
    },
  },
});

/** A pointer that hovers: a mouse, or a pen that does not touch the surface. */
function isHoverPointer(event: React.PointerEvent): boolean {
  return (
    event.pointerType === 'mouse' ||
    (event.pointerType === 'pen' && event.buttons === 0)
  );
}

export function ChartLegend({
  items = [],
  position = 'bottom',
  alignment = 'start',
}: ChartLegendProps) {
  const t = useTranslator();
  const id = useId();
  // Only the legend Chart renders itself takes part; a ChartLegend a caller
  // renders inside Chart stays plain.
  const isBuiltIn = useContext(ChartBuiltInLegendContext);
  const chartHighlight = useContext(ChartSeriesHighlightContext);
  const highlight = isBuiltIn ? chartHighlight : null;
  // Inside Chart, the derived items and the highlight items are one list.
  const highlightItems =
    highlight?.items && highlight.items.length === items.length
      ? highlight.items
      : null;
  const store = highlight?.store;
  const applies = highlightItems != null && store != null;
  // The pointer that started the hover source. Only its exit ends the source,
  // and any exit of it does: a pen that touches the surface and then leaves
  // ends the hover it started without contact.
  const hoverPointer = useRef<number | null>(null);
  const isVertical = position === 'start' || position === 'end';

  const {listRef, handleKeyDown, handleFocus} = useListFocus<HTMLElement>({
    itemSelector: ITEM_SELECTOR,
    orientation: 'both',
    wrap: true,
    hasHomeEnd: true,
    hasRovingTabIndex: true,
    onEscape: () => store?.endAll(),
  });

  if (items.length === 0) {
    return null;
  }

  const legendItems = items.map((item, i) => {
    const target = highlightItems?.[i];
    const labelId = `${id}-label-${i}`;
    return (
      // A highlight item's key differs from a plain one's, so the rows
      // remount when the highlight starts or stops applying, and no tab stop
      // the roving focus stamped outlives it.
      <LegendRow
        key={target?.key ?? `${item.label}-${i}`}
        item={item}
        labelId={labelId}
        target={target}
        isVertical={isVertical}
      />
    );
  });

  const listProps = {
    role: 'list',
    'aria-label': t('@astryx.chartLegend.label'),
    ...(applies && highlightItems && store
      ? {
          ref: listRef,
          onKeyDown: (event: React.KeyboardEvent) => {
            handleKeyDown(event);
            if (isNavigationKey(event.key)) {
              startFocusSource(store, highlightItems, event.currentTarget);
            }
          },
          onFocus: (event: React.FocusEvent) => {
            handleFocus(event);
            const index = itemIndexOf(event.target, event.currentTarget);
            if (index < 0) {
              return;
            }
            if ((event.target as Element).matches(':focus-visible')) {
              store.start('focus', highlightItems[index].key);
            } else {
              // Focus from a pointer press: no item has keyboard focus now.
              store.end('focus');
            }
          },
          onBlur: (event: React.FocusEvent) => {
            const next = event.relatedTarget as Node | null;
            if (!next || !event.currentTarget.contains(next)) {
              store.end('focus');
            }
          },
          onPointerOver: (event: React.PointerEvent) => {
            if (!isHoverPointer(event)) {
              return;
            }
            const index = itemIndexOf(event.target, event.currentTarget);
            if (index >= 0) {
              hoverPointer.current = event.pointerId;
              store.start('hover', highlightItems[index].key);
            }
          },
          onPointerOut: (event: React.PointerEvent) => {
            if (event.pointerId !== hoverPointer.current) {
              return;
            }
            // Into another item, a pointer that can hover moves the source
            // there on its pointerover; anything else ends the source.
            const next = event.relatedTarget as Element | null;
            if (
              !isHoverPointer(event) ||
              itemIndexOf(next, event.currentTarget) < 0
            ) {
              hoverPointer.current = null;
              store.end('hover');
            }
          },
          onPointerCancel: (event: React.PointerEvent) => {
            if (event.pointerId === hoverPointer.current) {
              hoverPointer.current = null;
              store.end('hover');
            }
          },
        }
      : {}),
  };

  if (isVertical) {
    return (
      <VStack gap={3} hAlign={alignment} {...listProps}>
        {legendItems}
      </VStack>
    );
  }

  return (
    <HStack
      gap={3}
      justify={alignment}
      vAlign="center"
      wrap="wrap"
      {...listProps}>
      {legendItems}
    </HStack>
  );
}

function isNavigationKey(key: string): boolean {
  return (
    key === 'ArrowRight' ||
    key === 'ArrowLeft' ||
    key === 'ArrowDown' ||
    key === 'ArrowUp' ||
    key === 'Home' ||
    key === 'End'
  );
}

/** The index of the legend item that holds `node`, or -1. */
function itemIndexOf(node: EventTarget | null, list: Element): number {
  const item = node instanceof Element ? node.closest(ITEM_SELECTOR) : null;
  if (!item || !list.contains(item)) {
    return -1;
  }
  return Array.from(list.querySelectorAll(ITEM_SELECTOR)).indexOf(item);
}

/**
 * After Escape, the focus stays on an item with no source; the next arrow
 * key, Home or End starts the focus source again, also when it lands on the
 * item that already has focus.
 */
function startFocusSource(
  store: SeriesHighlightStore,
  items: readonly HighlightItem[],
  list: Element,
): void {
  const index = itemIndexOf(document.activeElement, list);
  if (index >= 0 && document.activeElement?.matches(':focus-visible')) {
    store.start('focus', items[index].key);
  }
}

interface LegendRowProps {
  readonly item: LegendItem;
  readonly labelId: string;
  readonly target: HighlightItem | undefined;
  readonly isVertical: boolean;
}

function LegendRow({item, labelId, target, isVertical}: LegendRowProps) {
  const highlights = target != null;
  return (
    <HStack
      gap={1}
      vAlign="center"
      role="listitem"
      {...(highlights
        ? {
            'aria-labelledby': labelId,
            xstyle: [
              styles.item,
              isVertical ? styles.columnHitArea : styles.rowHitArea,
              focusOutlineStyles.focusVisible,
            ],
          }
        : {})}>
      <ChartSwatch
        color={item.color}
        variant={swatchVariantForType(item.type)}
      />
      <Text type="supporting" id={highlights ? labelId : undefined}>
        {item.label}
      </Text>
    </HStack>
  );
}
