// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Table/internal/CellFrame.tsx
 * @input A cell's content, whether it heads a column, its base props, and (children mode) its own `width`, `align`,
 *   `sortKey` and `filter`
 * @output One cell View: the column's width (data mode, or children mode once the header row reported its widths),
 *   density padding, column divider, vertical and inline alignment, and the content (words as React Native Text, other
 *   content with SurroundingText). A heading over a sortable column is a button that cycles the sort (ascending,
 *   descending, off) and shows the direction beside its words (room kept while unsorted, so titles do not move, as
 *   AstryxKit's InvoiceHeaderRow); a column with a filter adds a funnel that opens the filter's content in a Popover
 *   (a sheet on a compact screen) or calls its `onPress`.
 * @position Private to the Table group (B14): TableCell and TableHeaderCell differ only in role and words.
 * Accessibility: React Native has no cell or column-header semantics, so a header-row cell is a heading
 *   element (role header) named by its words, and reports them as its column name; a sortable heading is instead a
 *   button named by its words whose value is the direction ("ascending") and whose hint says what it sorts; a body cell
 *   reports its words to its row and, when the row is not one element (a control in it), is an element named
 *   "Column: words" itself.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Icon} from '../../Icon/Icon';
import {IconButton} from '../../IconButton/IconButton';
import type {BaseTargetProps} from '../../internal/base';
import {usePosition} from '../../internal/composition';
import {SurroundingText} from '../../internal/surroundingText';
import {Pressable} from '../../platform/Pressable';
import {Popover} from '../../Popover/Popover';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useTableStyles} from '../Table.styles';
import {useStrings} from '../../i18n/strings';
import {columnWords} from './columnWords';
import {
  hasColumnDividers,
  type TableAlign,
  type TableColumnSorting,
  useTableContext,
  useTableSection,
} from './context';
import {spokenWords, useReportWords, useRowCells} from './rowA11y';
import type {TableColumnFilter, TableColumnWidth} from './types';
import {screenReaderElementProps} from '../../internal/screenReaderElement';

export interface CellFrameProps {
  isHeader: boolean;
  baseProps: BaseTargetProps;
  children: React.ReactNode;
  /** Children mode: the column's width (read from the header row's cells) and its alignment. */
  width?: TableColumnWidth;
  align?: TableAlign;
  /** Children mode: the column this heading sorts (the Table's `sort`/`onSortChange` apply). */
  sortKey?: string;
  /** Children mode: the heading's filter affordance. */
  filter?: TableColumnFilter;
}

export function CellFrame({
  isHeader,
  baseProps,
  children,
  width: ownWidth,
  align: ownAlign,
  sortKey,
  filter: ownFilter,
}: CellFrameProps): React.JSX.Element {
  const s = useTableStyles();
  const a = useAstryx();
  const table = useTableContext();
  const section = useTableSection();
  const position = usePosition();
  const index = position?.index ?? 0;
  const isLast = position === null || position.index === position.count - 1;
  const width = table.widths?.[index];
  const align = ownAlign ?? table.aligns?.[index];
  const words = isHeader
    ? s.headerWords[table.density]
    : s.words[table.density];
  const isWords = typeof children === 'string' || typeof children === 'number';
  const truncate =
    isHeader || (section === 'body' && table.textOverflow === 'truncate');
  const strings = useStrings();
  const row = useRowCells();
  // The words this cell is read as (null: it holds a control). A header-row cell names its column; every cell reports
  // to its row, which reads as one element when all its cells are words (internal/rowA11y).
  const spoken = spokenWords(children);
  const inHeaderRow = section === 'header';
  useReportWords(inHeaderRow ? table.reportHeader : undefined, index, spoken);
  useReportWords(row?.report, index, spoken);
  // Children mode: the header row's cells carry the columns' widths and alignments; the Table computes from them.
  const reportColumn = inHeaderRow ? table.reportColumn : undefined;
  React.useEffect(() => {
    if (!reportColumn) {
      return undefined;
    }
    reportColumn(
      index,
      ownWidth !== undefined || ownAlign !== undefined
        ? {
            ...(ownWidth !== undefined ? {width: ownWidth} : null),
            ...(ownAlign !== undefined ? {align: ownAlign} : null),
          }
        : undefined,
    );
    return () => reportColumn(index, undefined);
  }, [reportColumn, index, ownWidth, ownAlign]);
  const isHeading = isHeader && inHeaderRow;
  const cellName =
    spoken === null || spoken.trim() === ''
      ? undefined
      : isHeading
        ? spoken.trim()
        : columnWords(
            strings,
            isHeader ? undefined : table.headers[index],
            spoken,
          );
  // Sorting: data mode gives each column its sorting through the context; children mode names the key on the heading.
  const sorting: TableColumnSorting | undefined = isHeading
    ? (table.sorting?.[index] ??
      childSorting(
        table.sort,
        sortKey,
        table.onChildSort,
        isWords ? String(children) : '',
      ))
    : undefined;
  const isSortable = sorting?.isSortable === true && isWords;
  // The library's press feedback (iOS tint overlay, Android bounded ripple) on the heading button.
  const pressFeedback = usePressFeedback(a.tokens.radius.element);
  const filter = isHeading ? (ownFilter ?? table.filters?.[index]) : undefined;
  // A header-row cell is a heading element (`role="heading"`: React Native maps `columnheader` to nothing); a word cell
  // in a row that is not one element is an element named with its column. `role` wins over accessibilityRole. A
  // sortable heading (or one with a filter) holds controls instead, so the cell is not an element itself.
  const role = isHeading
    ? ('heading' as const)
    : isHeader
      ? ('columnheader' as const)
      : ('cell' as const);
  const holdsControls = isSortable || filter !== undefined;
  const named =
    cellName !== undefined &&
    !holdsControls &&
    (isHeading || row?.isGrouped !== true);
  const a11y = named
    ? {...screenReaderElementProps(), accessibilityLabel: cellName}
    : null;
  const direction = sorting?.direction ?? null;
  const headingWords = isWords ? String(children) : null;
  const sortValue =
    direction === 'ascending'
      ? strings.sortedAscending
      : direction === 'descending'
        ? strings.sortedDescending
        : '';
  const endAligned = align === 'end';

  const sortIndicator = isSortable ? (
    <View
      style={[
        s.sortIndicator,
        endAligned && s.sortIndicatorBeforeWords,
        direction === null && s.sortIndicatorHidden,
      ]}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Icon
        icon={direction === 'descending' ? 'arrowDown' : 'arrowUp'}
        size="xsm"
        color={direction === null ? 'secondary' : 'primary'}
      />
    </View>
  ) : null;

  const heading = isSortable ? (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={headingWords ?? ''}
      accessibilityValue={{text: sortValue}}
      accessibilityHint={`${strings.sortsBy} ${headingWords ?? ''}`}
      onPress={sorting?.onPress}
      hitSlop={s.sortHitSlop}
      android_ripple={pressFeedback.androidRipple}
      style={[s.sortButton, endAligned && s.sortButtonEnd, pressFeedback.clip]}>
      {state => (
        <>
          {endAligned ? sortIndicator : null}
          <RNText
            style={[
              words,
              s.cellText,
              direction !== null && s.headerWordsSorted,
            ]}
            {...textRamp('label')}
            numberOfLines={1}
            ellipsizeMode="tail">
            {headingWords}
          </RNText>
          {endAligned ? null : sortIndicator}
          {pressFeedback.overlay(state)}
        </>
      )}
    </Pressable>
  ) : null;

  const funnel = filter ? (
    <FilterFunnel filter={filter} column={headingWords ?? cellName ?? ''} />
  ) : null;

  return (
    <View
      {...baseProps}
      role={role}
      {...a11y}
      style={[
        s.cell,
        width !== undefined ? {width, minWidth: width} : s.flexCell,
        s.padding[table.density],
        section === 'body'
          ? s.verticalAlign[table.verticalAlign]
          : s.verticalAlign.middle,
        align !== undefined && s.align[align],
        hasColumnDividers(table.dividers) && !isLast && s.columnDivider,
        baseProps.style,
      ]}>
      {holdsControls ? (
        <View style={[s.headingControls, endAligned && s.headingControlsEnd]}>
          {heading ?? (
            <RNText
              style={[words, s.cellText]}
              {...textRamp('label')}
              numberOfLines={1}
              ellipsizeMode="tail">
              {headingWords}
            </RNText>
          )}
          {funnel}
        </View>
      ) : isWords ? (
        <RNText
          style={[words, s.cellText]}
          {...textRamp(isHeader ? 'label' : 'body')}
          {...(truncate
            ? {numberOfLines: 1, ellipsizeMode: 'tail' as const}
            : null)}>
          {String(children)}
        </RNText>
      ) : (
        <SurroundingText
          color={words.color ?? a.tokens.color.textPrimary}
          textStyle={words}>
          {align !== undefined ? (
            <View style={s.alignedContent[align]}>{children}</View>
          ) : (
            children
          )}
        </SurroundingText>
      )}
    </View>
  );
}

/** Children mode: a heading with a `sortKey` cycles the Table's sort through the context's `onChildSort`. */
function childSorting(
  sort: ReadonlyArray<{sortKey: string; direction: 'ascending' | 'descending'}>,
  sortKey: string | undefined,
  onChildSort: ((sortKey: string, words: string) => void) | undefined,
  words: string,
): TableColumnSorting | undefined {
  if (sortKey === undefined || !onChildSort) {
    return undefined;
  }
  const primary = sort[0];
  return {
    isSortable: true,
    direction: primary?.sortKey === sortKey ? primary.direction : null,
    onPress: () => onChildSort(sortKey, words),
  };
}

/** The funnel beside a heading: filled while the filter is active; opens the filter's content or calls its onPress. */
function FilterFunnel({
  filter,
  column,
}: {
  filter: TableColumnFilter;
  column: string;
}): React.JSX.Element {
  const strings = useStrings();
  const label =
    filter.accessibilityLabel ?? `${strings.filterColumn} ${column}`;
  const button = (
    <IconButton
      label={label}
      icon="funnel"
      size="sm"
      variant={filter.isActive ? 'secondary' : 'ghost'}
      isPressed={filter.isActive === true}
      {...(filter.isActive ? {accessibilityHint: strings.filterActive} : null)}
      {...(filter.onPress ? {onClick: filter.onPress} : null)}
    />
  );
  if (filter.content === undefined || filter.content === null) {
    return button;
  }
  return (
    <Popover
      content={filter.content}
      label={label}
      presentation="adaptive"
      alignment="end">
      {button}
    </Popover>
  );
}
