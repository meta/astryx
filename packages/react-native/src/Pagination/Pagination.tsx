// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Pagination — previous/next controls with page numbers, a range, a page count, dots or a page box (core Pagination).
 * @input page, onChange, totalItems, totalPages, hasMore, pageSize, pageSizeOptions, onPageSizeChange, variant,
 *   pageLabel, hasFirstLast, step, siblingCount, size, isDisabled, label; id/isHidden
 * @output a row of press controls (each a button named by its page or direction; the current page `selected`), the
 *   readout the variant asks for, an optional page-size Selector; the region name is read first
 * @position below tables, lists and card grids; dots under carousels
 * RN/system control: React Native `Pressable` controls drawn here (library Button cannot speak a name other than its
 *   words), B07's NumberInput for the page box (number pad, commits on blur or Enter, clamped to 1…N, adjustable),
 *   B13's Selector for page sizes. No system pager is
 *   in React Native core (UIPageControl is dots only and not exposed).
 * Composition: controlled only; every change reports the next page through onChange. Page-size changes report the
 *   size and reset to page 1.
 * Narrow widths (visual audit VA-7): the numbered row never wraps onto a second line. When the controls row, laid out
 *   in the width it is given, wraps, the `pages` variant shows fewer pages — first no siblings around the current page,
 *   then core's `compact` readout ("Page 3 of 10"); the `input` variant drops its first/last buttons, then the visible
 *   noun beside the box (the box keeps it as its name), then shows the compact readout; a `compact` row with first/last
 *   drops its first/last buttons — and tries the full row again when it is given more room than it wrapped at. Each fold remounts
 *   the controls row, so the folded row reports its own layout even when it still wraps at the same size (a view whose
 *   frame did not change sends no new layout event, which left a still-wrapping row stuck one fold short). Library
 *   divergence (core wraps or overflows), listed in the upstream gaps.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {RegionName} from '../Layout/internal/content';
import {NumberInput} from '../NumberInput/NumberInput';
import {Selector} from '../Selector/Selector';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {textRamp} from '../theme/typography';
import type {PaginationCoreProps} from './Pagination.contract';
import {usePaginationStyles} from './Pagination.styles';
import {PageButton} from './internal/PageButton';
import {
  canGoBack,
  canGoForward,
  coercePageSize,
  coerceStep,
  itemRange,
  pageCount,
  pageItems,
  strideTargets,
} from './internal/pages';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type PaginationProps = PaginationCoreProps & RNBaseProps;

export function Pagination({
  page,
  onChange,
  totalItems,
  totalPages,
  hasMore,
  pageSize: pageSizeProp,
  pageSizeOptions,
  onPageSizeChange,
  variant = 'pages',
  pageLabel,
  hasFirstLast,
  step: stepProp,
  siblingCount = 1,
  size = 'md',
  isDisabled = false,
  label: labelProp,
  ...base
}: PaginationProps): React.JSX.Element {
  useInspectable('Pagination', base, variant, size);
  const s = usePaginationStyles();
  const strings = useStrings();
  const label = labelProp ?? strings.pagination;
  const n = (value: number) => formatNumber(strings, value);
  const pageSize = coercePageSize(pageSizeProp);
  const step = coerceStep(stepProp);
  const count = pageCount(totalItems, totalPages, pageSize);
  const targets = strideTargets(page, step, count);
  const go = (next: number) => {
    if (!isDisabled && next !== page) {
      onChange(next);
    }
  };
  // How far a `pages` row folds to stay on one line: 0 as asked, 1 no siblings, 2 the compact readout.
  // A folded row is narrower, so a shrink-wrapped root narrows with it: only more room than the width the row wrapped
  // at unfolds it (no fold and unfold loop).
  const [fold, setFold] = React.useState(0);
  const width = React.useRef(0);
  const wrappedAt = React.useRef(Infinity);
  const rowHeight = s.buttonSize[size].height;
  const onRootLayout = (event: LayoutChangeEvent) => {
    width.current = event.nativeEvent.layout.width;
    if (width.current > wrappedAt.current + 0.5) {
      wrappedAt.current = Infinity;
      setFold(0);
    }
  };
  // `input`: 1 no first/last, 2 no visible noun, 3 the compact readout. `compact` with first/last: 1 drops them.
  const folds =
    variant === 'pages'
      ? 2
      : variant === 'input'
        ? 3
        : variant === 'compact' && hasFirstLast === true
          ? 1
          : 0;
  const onControlsLayout = (event: LayoutChangeEvent) => {
    if (
      folds === 0 ||
      count === undefined ||
      event.nativeEvent.layout.height <= rowHeight + 0.5
    ) {
      return;
    }
    wrappedAt.current = Math.min(wrappedAt.current, width.current);
    setFold(current => Math.min(folds, current + 1));
  };
  const shown =
    (variant === 'pages' && fold === 2) || (variant === 'input' && fold === 3)
      ? 'compact'
      : variant;
  const pageName = (value: number) =>
    composeLabel(strings, [
      formatMessage(strings.pageNumber, {page: n(value)}),
      value === page && strings.currentPage,
    ]);

  const showFirstLast =
    count !== undefined &&
    fold === 0 &&
    (variant === 'input'
      ? hasFirstLast !== false
      : variant === 'compact' && hasFirstLast === true);
  const nav = (kind: 'first' | 'prev' | 'next' | 'last') => {
    const back = kind === 'first' || kind === 'prev';
    const enabled =
      !isDisabled &&
      (back ? canGoBack(page) : canGoForward(page, count, hasMore));
    const target =
      kind === 'first'
        ? 1
        : kind === 'last'
          ? (count ?? page)
          : kind === 'prev'
            ? targets.prev
            : targets.next;
    const name =
      kind === 'first'
        ? strings.firstPage
        : kind === 'last'
          ? strings.lastPage
          : step > 1
            ? formatMessage(
                kind === 'prev' ? strings.backPages : strings.forwardPages,
                {count: n(step)},
              )
            : kind === 'prev'
              ? strings.previous
              : strings.next;
    const icon =
      kind === 'first'
        ? 'chevronsLeft'
        : kind === 'last'
          ? 'chevronsRight'
          : kind === 'prev'
            ? 'chevronLeft'
            : 'chevronRight';
    return (
      <PageButton
        key={kind}
        part={kind}
        name={name}
        size={size}
        icon={icon}
        isDisabled={!enabled}
        onActivate={() => go(target)}
      />
    );
  };

  const readout = (words: string) => (
    <RNText key="readout" style={s.info} {...textRamp('body')}>
      {words}
    </RNText>
  );

  let middle: React.ReactNode = null;
  if (shown === 'pages') {
    const items =
      count !== undefined
        ? pageItems(page, count, fold === 1 ? 0 : siblingCount)
        : [page];
    middle = items.map(item =>
      typeof item === 'number' ? (
        <PageButton
          key={item}
          part="page"
          name={pageName(item)}
          size={size}
          words={n(item)}
          isCurrent={item === page}
          isDisabled={isDisabled}
          onActivate={() => go(item)}
        />
      ) : (
        <RNText
          key={item}
          style={[s.words[size], s.ellipsis, s.ellipsisSize[size]]}
          accessibilityElementsHidden
          importantForAccessibility="no">
          …
        </RNText>
      ),
    );
  } else if (variant === 'count') {
    const range = itemRange(page, pageSize, totalItems);
    middle = readout(
      totalItems !== undefined
        ? formatMessage(strings.itemRangeOf, {
            start: n(range.start),
            end: n(range.end),
            total: n(totalItems),
          })
        : formatMessage(strings.itemRange, {
            start: n(range.start),
            end: n(range.end),
          }),
    );
  } else if (shown === 'compact') {
    middle = readout(
      count !== undefined
        ? formatMessage(strings.pageOf, {page: n(page), count: n(count)})
        : formatMessage(strings.pageNumber, {page: n(page)}),
    );
  } else if (variant === 'dots') {
    middle =
      count !== undefined ? (
        <View key="dots" style={s.dots}>
          {Array.from({length: count}, (_, index) => index + 1).map(value => (
            <PageButton
              key={value}
              part="dot"
              name={pageName(value)}
              size={size}
              isDot
              isCurrent={value === page}
              isDisabled={isDisabled}
              onActivate={() => go(value)}
            />
          ))}
        </View>
      ) : null;
  } else if (shown === 'input') {
    const noun = pageLabel ?? strings.page;
    const ramp = textRamp(size === 'sm' ? 'supporting' : 'label');
    // "Page [ n ] / N": the noun is drawn beside the box and names it; a typed page commits on blur or Enter, clamped.
    middle = (
      <View key="input" style={s.inputRow}>
        {fold < 2 ? (
          <RNText
            style={[s.words[size], s.readout]}
            {...ramp}
            importantForAccessibility="no"
            accessibilityElementsHidden>
            {noun}
          </RNText>
        ) : null}
        <View style={s.pageField[size]}>
          <NumberInput
            label={noun}
            isLabelHidden
            value={page}
            onChange={go}
            min={1}
            {...(count !== undefined ? {max: count} : null)}
            isIntegerOnly
            size={size}
            isDisabled={isDisabled || count === undefined}
          />
        </View>
        {count !== undefined ? (
          <RNText style={[s.words[size], s.readout]} {...ramp}>
            {formatMessage(strings.pageTotal, {count: n(count)})}
          </RNText>
        ) : null}
      </View>
    );
  }

  const sizes =
    pageSizeOptions !== undefined && pageSizeOptions.length > 0 ? (
      <View style={s.pageSizeField[size]}>
        <Selector
          label={strings.itemsPerPage}
          isLabelHidden
          size={size}
          isDisabled={isDisabled}
          options={pageSizeOptions.map(option => ({
            value: String(option),
            label: n(option),
          }))}
          value={String(pageSize)}
          onChange={next => {
            const chosen = Number(next);
            if (
              next === '' ||
              !Number.isFinite(chosen) ||
              chosen === pageSize
            ) {
              return;
            }
            onPageSizeChange?.(chosen);
            if (page !== 1) {
              onChange(1);
            }
          }}
        />
      </View>
    ) : null;

  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[s.root, baseProps.style]}
      onLayout={onRootLayout}>
      <RegionName label={label} />
      {sizes}
      <View
        key={`controls-${fold}`}
        style={s.controls}
        onLayout={onControlsLayout}
        {...(base.id !== undefined ? {testID: `${base.id}-controls`} : null)}>
        {showFirstLast ? nav('first') : null}
        {nav('prev')}
        {middle}
        {nav('next')}
        {showFirstLast ? nav('last') : null}
      </View>
    </View>
  );
}
