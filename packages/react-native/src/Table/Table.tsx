// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Table — rows and columns with density, dividers, stripes and hover; data-driven or composed from parts (core Table).
 * @input data, columns ({key, header, width, align, renderCell, sortable, compare, filter, isStackedTitle,
 *   isHiddenWhenStacked}), idKey, density, dividers, isStriped, hasHover, verticalAlign, textOverflow, children
 *   (children mode); library additions: sort, defaultSort, onSortChange, isSortedExternally (sorting, core's
 *   TableSortState shape), selection (core's selection config from useTableSelectionState; `mode: 'single'` selects
 *   on press), onRowClick, rowAccessibility (pressable rows), stackBelow,
 *   renderStackedRow (rows as label: value cards on a narrow table), hasStickyHeader, maxHeight (the header stays while
 *   the rows scroll inside the table), isLoading, loadingLabel, emptyState; id/isHidden
 * @output a View (role table) around a horizontal React Native `ScrollView`: the header section, the body rows and, in
 *   children mode, whatever sections the caller composes. Columns get widths from the measured table width (core's
 *   floors and shares; in children mode from the header row's cells' `width`); the region scrolls sideways only when the
 *   floors no longer fit. Below `stackBelow` the rows are stacked cards (no header; a Sort menu when a column sorts)
 * @position screens and cards that show uniform records; on a phone usually wider than the screen, or stacked
 * RN/system control: none fits (no table view in RN core). Horizontal ScrollView for overflow; rows in flow, not
 *   virtualized; with maxHeight a vertical ScrollView whose header sticks (stickyHeaderIndices). Sorting, selection,
 *   filtering and row press are added here, where core has web-only plugins (useTableSortable, useTableSelection,
 *   useTableFiltering, useHoverCard): the heading cycles ascending → descending → off (AstryxKit's InvoiceHeaderRow),
 *   `multiple` selection is a checkbox column with select-all (core's selection plugin), `single` selects on press.
 * Composition: TableContext carries the visual props, the widths and the sorting; sections and rows pass position down.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {OwnedScrollView} from '../internal/OwnedScrollView';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import {CheckboxInput} from '../CheckboxInput/CheckboxInput';
import type {RNBaseProps} from '../contract/base';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {useAnnounceOnChange, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren} from '../internal/composition';
import {Pressable} from '../platform/Pressable';
import {useRowPressFeedback} from '../platform/useRowPressFeedback';
import {Skeleton} from '../Skeleton/Skeleton';
import {useStrings} from '../i18n/strings';
import {textRamp, textStyle} from '../theme/typography';
import {
  cellWords,
  columnWidths,
  longestWordFloors,
  resolveColumns,
  WORD_CHAR_EM,
} from './internal/columns';
import {
  TableContext,
  type TableAlign,
  type TableColumnSorting,
  type TableContextValue,
} from './internal/context';
import {nextSort, sortKeyOf, sortRows} from './internal/sort';
import type {
  TableColumn,
  TableColumnWidth,
  TableRowData,
  TableSortState,
} from './internal/types';
import type {TableCoreProps} from './Table.contract';
import {TABLE_COLUMN_FLOORS, useTableStyles} from './Table.styles';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableHeader} from './TableHeader';
import {TableHeaderCell} from './TableHeaderCell';
import {TableRow, TOGGLE_SELECTION_ACTION} from './TableRow';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {useAstryx} from '../theme/useAstryx';

export {pixel, proportional} from './internal/types';
export type {
  TableColumn,
  TableColumnFilter,
  TableColumnWidth,
  TableRowAccessibility,
  TableRowData,
  TableRowDescriber,
  TableSelection,
  TableSortableColumnConfig,
  TableSortDirection,
  TableSortEntry,
  TableSortState,
  TableStackedRenderer,
} from './internal/types';
import {screenReaderElementProps} from '../internal/screenReaderElement';
export {compareRows, nextSort, sortKeyOf, sortRows} from './internal/sort';

export type TableProps = TableCoreProps & RNBaseProps;

/** The checkbox column of a multiple selection: the control's touch target plus the cell padding. */
const SELECTION_COLUMN_KEY = '__astryxSelection';
const NO_SORT: TableSortState = [];

export function Table({
  data,
  columns,
  idKey,
  density = 'balanced',
  dividers = 'rows',
  isStriped = false,
  hasHover = false,
  verticalAlign = 'middle',
  textOverflow = 'wrap',
  children,
  sort: sortProp,
  defaultSort,
  onSortChange,
  isSortedExternally = false,
  selection,
  onRowClick,
  rowAccessibility,
  stackBelow,
  renderStackedRow,
  hasStickyHeader = false,
  maxHeight,
  isLoading = false,
  loadingLabel,
  emptyState,
  ...base
}: TableProps): React.JSX.Element {
  useInspectable('Table', base);
  const s = useTableStyles();
  const strings = useStrings();
  const [width, setWidth] = React.useState(0);
  const isData = data !== undefined;
  const given = React.useMemo(
    () => (isData ? resolveColumns(columns, data) : []),
    [isData, columns, data],
  );
  const a = useAstryx();
  const textScale = a.textScale;

  // ---- Sorting: controlled (`sort`) or uncontrolled (`defaultSort`), core's TableSortState (an array; entry 0 sorts);
  // a heading press cycles the column's direction. Sortable columns carry their sort key (`sortable.sortKey`, else key).
  const [ownSort, setOwnSort] = React.useState<TableSortState>(
    defaultSort ?? NO_SORT,
  );
  const isSortControlled = sortProp !== undefined;
  const sort = isSortControlled ? (sortProp ?? NO_SORT) : ownSort;
  const primarySort = sort[0];
  const setSort = React.useCallback(
    (next: TableSortState) => {
      if (!isSortControlled) {
        setOwnSort(next);
      }
      onSortChange?.(next);
    },
    [isSortControlled, onSortChange],
  );
  const cycleSort = React.useCallback(
    (sortKey: string) => setSort(nextSort(sort, sortKey)),
    [sort, setSort],
  );
  const hasSorting =
    isData && given.some(column => sortKeyOf(column) !== undefined);
  // The sort is said in words when it changes after the first render (AstryxKit announces it; the rows need not be
  // re-read): the heading's words (children mode reports them with the press), then the direction.
  const [childWords, setChildWords] = React.useState<
    Readonly<Record<string, string>>
  >({});
  const onChildSort = React.useCallback(
    (sortKey: string, words: string) => {
      if (words !== '') {
        setChildWords(current =>
          current[sortKey] === words ? current : {...current, [sortKey]: words},
        );
      }
      cycleSort(sortKey);
    },
    [cycleSort],
  );
  const sortedColumn = primarySort
    ? given.find(column => sortKeyOf(column) === primarySort.sortKey)
    : undefined;
  const sortedWords = primarySort
    ? sortedColumn
      ? (sortedColumn.header ?? sortedColumn.key)
      : (childWords[primarySort.sortKey] ?? primarySort.sortKey)
    : undefined;
  const sortWords = primarySort
    ? `${strings.sortBy} ${sortedWords}, ${primarySort.direction === 'ascending' ? strings.sortedAscending : strings.sortedDescending}`
    : undefined;
  const [sortAnnouncement, setSortAnnouncement] = React.useState<
    string | undefined
  >(undefined);
  const firstSort = React.useRef(true);
  React.useEffect(() => {
    if (firstSort.current) {
      firstSort.current = false;
      return;
    }
    setSortAnnouncement(sortWords ?? strings.sortNone);
  }, [sortWords, strings.sortNone]);
  useAnnounceOnChange(sortAnnouncement);

  // ---- Rows: sorted here unless the caller sorted them (`isSortedExternally`, or `useTableSort`).
  const rows = React.useMemo(
    () =>
      isData ? (isSortedExternally ? data : sortRows(data, sort, given)) : [],
    [isData, data, isSortedExternally, sort, given],
  );
  // A row's React key: its idKey value, else a stable id per row object (so a cell's state follows its row through a
  // sort or a filter, not its position; a new object for the same record is a new row, as without a key).
  const rowIds = React.useRef(new WeakMap<TableRowData, string>());
  const nextRowId = React.useRef(0);
  const keyOf = React.useCallback(
    (row: TableRowData) => {
      if (idKey !== undefined && cellWords(row[idKey]) !== '') {
        return cellWords(row[idKey]);
      }
      let id = rowIds.current.get(row);
      if (id === undefined) {
        id = `row-${nextRowId.current++}`;
        rowIds.current.set(row, id);
      }
      return id;
    },
    [idKey],
  );

  // ---- Selection (core's selection config): rows are identified by the item itself, so the selection follows a row
  // through a sort or a filter. `multiple` adds a checkbox column at the start; `single` selects on press.
  const selectionMode = selection?.mode ?? 'multiple';
  const isMultiple =
    isData && selection !== undefined && selectionMode === 'multiple';
  const isRowSelected = React.useCallback(
    (row: TableRowData) =>
      selection !== undefined && selection.getIsItemSelected(row),
    [selection],
  );
  const isSelectable = React.useCallback(
    (row: TableRowData) =>
      selection !== undefined &&
      (selection.getIsItemSelectable === undefined ||
        selection.getIsItemSelectable(row)),
    [selection],
  );
  const isEnabled = React.useCallback(
    (row: TableRowData) =>
      selection !== undefined &&
      (selection.getIsItemEnabled === undefined ||
        selection.getIsItemEnabled(row)),
    [selection],
  );
  const canSelect = React.useCallback(
    (row: TableRowData) => isSelectable(row) && isEnabled(row),
    [isSelectable, isEnabled],
  );
  const toggleRow = React.useCallback(
    (row: TableRowData) => {
      if (!selection || !canSelect(row)) {
        return;
      }
      const isSelected = !selection.getIsItemSelected(row);
      if (selectionMode === 'single' && isSelected) {
        for (const other of rows) {
          if (other !== row && selection.getIsItemSelected(other)) {
            selection.onSelectItem({item: other, isSelected: false});
          }
        }
      }
      selection.onSelectItem({item: row, isSelected});
    },
    [selection, canSelect, selectionMode, rows],
  );
  const hasSelectable = isMultiple && rows.some(canSelect);
  const allSelected =
    selection !== undefined &&
    isMultiple &&
    hasSelectable &&
    selection.getIsAllSelected();
  const someSelected =
    selection !== undefined &&
    isMultiple &&
    !allSelected &&
    (selection.getIsIndeterminate?.() ??
      rows.some(row => canSelect(row) && isRowSelected(row)));
  const selectionWidth =
    a.tokens.size.elementSm +
    2 * (s.padding[density].paddingHorizontal as number);
  const resolved = React.useMemo<ReadonlyArray<TableColumn>>(
    () =>
      isMultiple
        ? [
            {
              key: SELECTION_COLUMN_KEY,
              header: '',
              width: {kind: 'pixel', width: selectionWidth},
              align: 'center',
            },
            ...given,
          ]
        : given,
    [isMultiple, given, selectionWidth],
  );

  // ---- Widths. Wrapping body words: each column at least as wide as its longest word (estimated from the body font
  // size, grown with the text size), as core's table never breaks a word; truncating cells keep the plain floors.
  const fontSize = s.words[density].fontSize ?? a.tokens.font.size.base;
  const inset =
    2 * (s.padding[density].paddingHorizontal as number) +
    a.tokens.size.borderWidth;
  const wordFloors = React.useMemo(
    () =>
      isData && textOverflow === 'wrap'
        ? longestWordFloors(
            resolved,
            rows,
            fontSize * textScale * WORD_CHAR_EM,
            inset,
          )
        : [],
    [isData, textOverflow, resolved, rows, fontSize, textScale, inset],
  );
  // Children mode: the header row's cells report their `width`/`align`; with any width given, the columns are sized
  // from them (an omitted width is an equal share with the compact floor, as in data mode).
  const [childColumns, setChildColumns] = React.useState<
    ReadonlyArray<{width?: TableColumnWidth; align?: TableAlign} | undefined>
  >([]);
  const reportColumn = React.useCallback(
    (
      index: number,
      column: {width?: TableColumnWidth; align?: TableAlign} | undefined,
    ) => {
      setChildColumns(current => {
        const previous = current[index];
        if (
          previous === column ||
          (previous?.width === column?.width &&
            previous?.align === column?.align)
        ) {
          return current;
        }
        const copy = [...current];
        copy[index] = column;
        return copy;
      });
    },
    [],
  );
  const childHasWidths =
    !isData && childColumns.some(column => column?.width !== undefined);
  const childAsColumns = React.useMemo<ReadonlyArray<TableColumn>>(
    () =>
      childHasWidths
        ? childColumns.map((column, index) => ({
            key: `column-${index}`,
            ...(column?.width ? {width: column.width} : null),
            ...(column?.align ? {align: column.align} : null),
          }))
        : [],
    [childHasWidths, childColumns],
  );
  const widthColumns = isData ? resolved : childAsColumns;
  const widths = React.useMemo(
    () =>
      isData || childHasWidths
        ? columnWidths(
            widthColumns,
            width,
            TABLE_COLUMN_FLOORS,
            textScale,
            wordFloors,
          )
        : null,
    [isData, childHasWidths, widthColumns, width, textScale, wordFloors],
  );
  const total = widths?.reduce((sum, value) => sum + value, 0) ?? 0;
  const aligns = isData
    ? resolved.map(column => column.align)
    : childHasWidths
      ? childColumns.map(column => column?.align)
      : null;

  // ---- Stacked rows below `stackBelow` (never before the width is known), and at the large text sizes where a grid
  // no longer fits a phone (AstryxKit's DashTable stacks at every accessibility size; proposal B §3.3 threshold).
  const stacksAtLargeText = useStackAtLargeText();
  const isStacked =
    isData &&
    stackBelow !== undefined &&
    width > 0 &&
    (width < stackBelow || stacksAtLargeText);

  // Column names, reported by the header row's cells (both modes), so a body row reads "Name: Alice Chen, …".
  const [headers, setHeaders] = React.useState<
    ReadonlyArray<string | undefined>
  >([]);
  const reportHeader = React.useCallback(
    (index: number, words: string | null | undefined) => {
      const next =
        words === null || words === undefined || words.trim() === ''
          ? undefined
          : words.trim();
      setHeaders(current => {
        if (current[index] === next) {
          return current;
        }
        const copy = [...current];
        copy[index] = next;
        return copy;
      });
    },
    [],
  );
  const sorting = React.useMemo<ReadonlyArray<
    TableColumnSorting | undefined
  > | null>(
    () =>
      hasSorting
        ? resolved.map(column => {
            const sortKey = sortKeyOf(column);
            return sortKey !== undefined
              ? {
                  isSortable: true,
                  direction:
                    primarySort?.sortKey === sortKey
                      ? primarySort.direction
                      : null,
                  onPress: () => cycleSort(sortKey),
                }
              : undefined;
          })
        : null,
    [hasSorting, resolved, primarySort, cycleSort],
  );
  const filters = React.useMemo(
    () =>
      isData && resolved.some(column => column.filter)
        ? resolved.map(column => column.filter)
        : null,
    [isData, resolved],
  );
  const value = React.useMemo<TableContextValue>(
    () => ({
      density,
      dividers,
      isStriped,
      hasHover,
      verticalAlign,
      textOverflow,
      widths,
      aligns,
      headers,
      reportHeader,
      ...(isData ? null : {reportColumn}),
      sorting,
      filters,
      sort,
      ...(isData ? null : {onChildSort}),
    }),
    [
      density,
      dividers,
      isStriped,
      hasHover,
      verticalAlign,
      textOverflow,
      widths,
      aligns,
      headers,
      reportHeader,
      isData,
      reportColumn,
      sorting,
      filters,
      sort,
      onChildSort,
    ],
  );
  if (!isData) {
    checkSlotChildren('Table', 'children', children, [
      'TableHeader',
      'TableBody',
      'TableFooter',
    ]);
  }
  const baseProps = baseTargetProps(base);

  // ---- A row's spoken name: the caller's describer, else the title cell and the other cells as its value.
  const describe = React.useCallback(
    (row: TableRowData, index: number) => {
      const own = rowAccessibility?.(row, index) ?? {};
      const titleColumn =
        given.find(column => column.isStackedTitle) ?? given[0];
      const label =
        own.label ?? (titleColumn ? cellWords(row[titleColumn.key]) : '');
      const others = given
        .filter(column => column !== titleColumn && !column.renderCell)
        .map(column => cellWords(row[column.key]))
        .filter(words => words !== '');
      const valueWords =
        own.value ??
        (others.length > 0 ? others.join(strings.listSeparator) : undefined);
      return {
        label,
        ...(valueWords !== undefined ? {value: valueWords} : null),
        ...(own.hint !== undefined ? {hint: own.hint} : null),
      };
    },
    [rowAccessibility, given, strings.listSeparator],
  );
  const pressFor = React.useCallback(
    (row: TableRowData, index: number): (() => void) | undefined => {
      const selects =
        selection !== undefined && selectionMode === 'single' && canSelect(row);
      if (!onRowClick && !selects) {
        return undefined;
      }
      return () => {
        if (selects) {
          toggleRow(row);
        }
        onRowClick?.(row, index);
      };
    },
    [selection, selectionMode, canSelect, onRowClick, toggleRow],
  );
  // A pressable row in a multiple selection: the checkbox inside is not reachable by screen readers, so the row carries
  // the checked state and a "Select row" action instead (and the checkbox is hidden from them).
  const selectionActionFor = React.useCallback(
    (
      row: TableRowData,
    ):
      | {isChecked: boolean; onCheckedChange: (isChecked: boolean) => void}
      | undefined =>
      isMultiple && isSelectable(row)
        ? {isChecked: isRowSelected(row), onCheckedChange: () => toggleRow(row)}
        : undefined,
    [isMultiple, isSelectable, toggleRow, isRowSelected],
  );
  const rowLabel = React.useCallback(
    (row: TableRowData, index: number) =>
      selection?.getRowLabel?.(row) ?? describe(row, index).label,
    [selection, describe],
  );

  const renderCell = React.useCallback(
    (
      column: TableColumn,
      row: TableRowData,
      index: number,
      isHiddenFromReaders = false,
    ): React.ReactNode => {
      if (column.key === SELECTION_COLUMN_KEY) {
        if (!isSelectable(row)) {
          return null;
        }
        const checkbox = (
          <CheckboxInput
            label={`${strings.selectRow} ${rowLabel(row, index)}`}
            isLabelHidden
            size="sm"
            value={isRowSelected(row)}
            isDisabled={!isEnabled(row)}
            onChange={() => toggleRow(row)}
          />
        );
        return isHiddenFromReaders ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            {checkbox}
          </View>
        ) : (
          checkbox
        );
      }
      return column.renderCell
        ? column.renderCell(row, index)
        : cellWords(row[column.key]);
    },
    [
      isSelectable,
      strings.selectRow,
      rowLabel,
      isRowSelected,
      isEnabled,
      toggleRow,
    ],
  );

  const states = isData ? (
    isLoading ? (
      <LoadingRows
        key="body"
        columns={Math.max(1, given.length)}
        label={loadingLabel ?? strings.loadingRows}
      />
    ) : rows.length === 0 ? (
      <EmptyRows key="body">{emptyState}</EmptyRows>
    ) : null
  ) : null;

  const header =
    isData && !isStacked && resolved.length > 0 ? (
      <TableHeader key="header">
        <TableRow>
          {resolved.map(column =>
            column.key === SELECTION_COLUMN_KEY ? (
              <TableHeaderCell key={column.key}>
                <CheckboxInput
                  label={strings.selectAllRows}
                  isLabelHidden
                  size="sm"
                  value={
                    allSelected ? true : someSelected ? 'indeterminate' : false
                  }
                  isDisabled={!hasSelectable}
                  onChange={checked =>
                    selection?.onSelectAll({isAllSelected: checked})
                  }
                />
              </TableHeaderCell>
            ) : (
              <TableHeaderCell key={column.key}>
                {column.header ?? column.key}
              </TableHeaderCell>
            ),
          )}
        </TableRow>
      </TableHeader>
    ) : null;
  const content = isData ? (
    isStacked ? (
      <StackedRows
        rows={rows}
        columns={given}
        sort={sort}
        hasSorting={hasSorting}
        onSort={next => {
          if (!isSortControlled) {
            setOwnSort(next);
          }
          onSortChange?.(next);
        }}
        keyOf={keyOf}
        describe={describe}
        pressFor={pressFor}
        selectionActionFor={selectionActionFor}
        isRowSelected={isRowSelected}
        renderCell={renderCell}
        renderStackedRow={renderStackedRow}
        isMultiple={isMultiple}
        isSelectable={isSelectable}
        isEnabled={isEnabled}
        rowLabel={rowLabel}
        toggleRow={toggleRow}
        states={states}
      />
    ) : (
      // A keyed array, not a Fragment: the vertical scroller's `stickyHeaderIndices` reads its direct children, and a
      // Fragment would pin the header and the body together.
      [
        header,
        states ?? (
          <TableBody key="body">
            {rows.map((row, index) => (
              <DataRow
                key={keyOf(row)}
                row={row}
                index={index}
                columns={resolved}
                isSelected={isRowSelected(row)}
                pressFor={pressFor}
                describe={describe}
                selectionActionFor={selectionActionFor}
                renderCell={renderCell}
              />
            ))}
          </TableBody>
        ),
      ]
    )
  ) : (
    children
  );

  // With `maxHeight` the rows scroll inside the table and the header section sticks (the first child of the vertical
  // scroller); the horizontal scroller stays outside so the header and rows pan together.
  const scrollsRows = !isStacked && maxHeight !== undefined;
  const sticky = scrollsRows && hasStickyHeader && !isStacked;
  const inner = scrollsRows ? (
    <OwnedScrollView
      style={{maxHeight}}
      contentContainerStyle={s.content}
      {...(sticky && header !== null ? {stickyHeaderIndices: [0]} : null)}
      nestedScrollEnabled
      showsVerticalScrollIndicator>
      {content}
    </OwnedScrollView>
  ) : (
    content
  );

  return (
    <TableContext.Provider value={value}>
      <View
        {...baseProps}
        role="table"
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width)
        }
        style={[s.root, baseProps.style]}>
        {isStacked ? (
          <View style={s.content}>{inner}</View>
        ) : (
          <OwnedScrollView
            horizontal
            style={s.scroll}
            contentContainerStyle={[s.content, {minWidth: width}]}
            scrollEnabled={(!isData && !childHasWidths) || total > width}
            alwaysBounceHorizontal={false}
            showsHorizontalScrollIndicator={
              (!isData && !childHasWidths) || total > width
            }>
            {inner}
          </OwnedScrollView>
        )}
      </View>
    </TableContext.Provider>
  );
}

interface DataRowProps {
  row: TableRowData;
  index: number;
  columns: ReadonlyArray<TableColumn>;
  isSelected: boolean;
  pressFor: (row: TableRowData, index: number) => (() => void) | undefined;
  describe: (
    row: TableRowData,
    index: number,
  ) => {label: string; value?: string; hint?: string};
  selectionActionFor: (
    row: TableRowData,
  ) =>
    | {isChecked: boolean; onCheckedChange: (isChecked: boolean) => void}
    | undefined;
  renderCell: (
    column: TableColumn,
    row: TableRowData,
    index: number,
    isHiddenFromReaders?: boolean,
  ) => React.ReactNode;
}

/**
 * One body row in data mode, memoized: a row re-renders when its own data, position, selection or the Table's row
 * callbacks change, not when another row's does (the callbacks are stable until the sort, selection or press props
 * change).
 */
const DataRow = React.memo(function DataRowView({
  row,
  index,
  columns,
  isSelected,
  pressFor,
  describe,
  selectionActionFor,
  renderCell,
}: DataRowProps): React.JSX.Element {
  const press = pressFor(row, index);
  const spoken = press ? describe(row, index) : null;
  const action = press ? selectionActionFor(row) : undefined;
  return (
    <TableRow
      isSelected={isSelected}
      {...(press
        ? {
            onClick: press,
            ...(spoken?.label !== undefined
              ? {accessibilityLabel: spoken.label}
              : null),
          }
        : null)}
      {...(spoken?.value !== undefined
        ? {accessibilityValue: spoken.value}
        : null)}
      {...(spoken?.hint !== undefined
        ? {accessibilityHint: spoken.hint}
        : null)}
      {...(action ?? null)}>
      {columns.map(column => (
        <TableCell key={column.key}>
          {renderCell(column, row, index, press !== undefined)}
        </TableCell>
      ))}
    </TableRow>
  );
}) as React.MemoExoticComponent<(props: DataRowProps) => React.JSX.Element> & {
  astryxPart: string;
};
// A TableRow by composition, so TableBody's slot check reads it as one.
DataRow.astryxPart = 'TableRow';

/** The empty body: the caller's `emptyState` (an EmptyState), else the catalog's "No rows" line. */
function EmptyRows({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useTableStyles();
  const strings = useStrings();
  if (children !== undefined && children !== null && children !== false) {
    return <View style={s.state}>{children}</View>;
  }
  return (
    <View
      style={s.state}
      {...screenReaderElementProps()}
      accessibilityLabel={strings.noRows}>
      <RNText style={s.stateWords} {...textRamp('body')}>
        {strings.noRows}
      </RNText>
    </View>
  );
}

/** The loading body: three skeleton rows, one busy element named `label` for screen readers. */
function LoadingRows({
  columns,
  label,
}: {
  columns: number;
  label: string;
}): React.JSX.Element {
  const s = useTableStyles();
  const a = useAstryx();
  // A skeleton line as tall as a body cell's line of words (the body type's line height, grown with the text size).
  const rowHeight = Math.round(
    textStyle(a, 'body').lineHeight ?? a.tokens.font.size.base * a.textScale,
  );
  return (
    <View
      style={[s.loadingRows, s.padding.balanced]}
      {...screenReaderElementProps()}
      accessibilityLabel={label}
      accessibilityState={{busy: true}}>
      {[0, 1, 2].map(row => (
        <View key={row} style={s.stackedLine}>
          {Array.from({length: Math.min(columns, 4)}, (_, column) => (
            <View key={column} style={s.flexCell}>
              <Skeleton height={rowHeight} index={row * 4 + column} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

interface StackedRowsProps {
  rows: ReadonlyArray<TableRowData>;
  columns: ReadonlyArray<TableColumn>;
  sort: TableSortState;
  hasSorting: boolean;
  onSort: (sort: TableSortState) => void;
  keyOf: (row: TableRowData) => string;
  describe: (
    row: TableRowData,
    index: number,
  ) => {label: string; value?: string; hint?: string};
  pressFor: (row: TableRowData, index: number) => (() => void) | undefined;
  selectionActionFor: (
    row: TableRowData,
  ) =>
    | {isChecked: boolean; onCheckedChange: (isChecked: boolean) => void}
    | undefined;
  isRowSelected: (row: TableRowData) => boolean;
  renderCell: (
    column: TableColumn,
    row: TableRowData,
    index: number,
  ) => React.ReactNode;
  renderStackedRow: TableCoreProps['renderStackedRow'];
  isMultiple: boolean;
  isSelectable: (row: TableRowData) => boolean;
  isEnabled: (row: TableRowData) => boolean;
  rowLabel: (row: TableRowData, index: number) => string;
  toggleRow: (row: TableRowData) => void;
  states: React.ReactNode;
}

/**
 * The stacked form (below `stackBelow`): no header; a Sort menu when a column sorts (AstryxKit's stacked sort menu);
 * each row one card — the title column's words, then "Header: value" lines for the others (renderCell content as the
 * value), a checkbox at the start of a multiple selection — pressable as a whole when the row presses.
 */
function StackedRows({
  rows,
  columns,
  sort,
  hasSorting,
  onSort,
  keyOf,
  describe,
  pressFor,
  selectionActionFor,
  isRowSelected,
  renderCell,
  renderStackedRow,
  isMultiple,
  isSelectable,
  isEnabled,
  rowLabel,
  toggleRow,
  states,
}: StackedRowsProps): React.JSX.Element {
  const s = useTableStyles();
  const strings = useStrings();
  const titleColumn =
    columns.find(column => column.isStackedTitle) ?? columns[0];
  const sortable = columns.filter(column => sortKeyOf(column) !== undefined);
  const primary = sort[0];
  const current = primary
    ? columns.find(column => sortKeyOf(column) === primary.sortKey)
    : undefined;
  const sortLabel = current
    ? `${strings.sortBy} ${current.header ?? current.key}`
    : strings.sortBy;
  return (
    <View style={s.body}>
      {hasSorting && sortable.length > 0 ? (
        <View style={s.stackedLine}>
          <DropdownMenu
            presentation="adaptive"
            button={{
              label: sortLabel,
              variant: 'secondary',
              size: 'sm',
              icon:
                primary?.direction === 'descending'
                  ? 'arrowDown'
                  : primary
                    ? 'arrowUp'
                    : 'arrowsUpDown',
            }}
            items={[
              // AstryxKit's sortMenu: the columns (with None) in one section, the direction in a second while a column sorts.
              {
                type: 'section',
                title: strings.sortBy,
                items: [
                  ...sortable.map(column => {
                    const sortKey = sortKeyOf(column) ?? column.key;
                    return {
                      label: column.header ?? column.key,
                      ...(primary?.sortKey === sortKey
                        ? {icon: 'check' as const}
                        : null),
                      onClick: () =>
                        onSort([
                          {
                            sortKey,
                            direction: primary?.direction ?? 'ascending',
                          },
                        ]),
                    };
                  }),
                  {
                    label: strings.sortNone,
                    ...(primary ? null : {icon: 'check' as const}),
                    onClick: () => onSort([]),
                  },
                ],
              },
              ...(primary
                ? [
                    {type: 'divider' as const},
                    {
                      type: 'section' as const,
                      items: (['ascending', 'descending'] as const).map(
                        direction => ({
                          label:
                            direction === 'ascending'
                              ? strings.sortedAscending
                              : strings.sortedDescending,
                          ...(primary.direction === direction
                            ? {icon: 'check' as const}
                            : null),
                          onClick: () =>
                            onSort([{sortKey: primary.sortKey, direction}]),
                        }),
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </View>
      ) : null}
      {states ??
        rows.map((row, index) => {
          const press = pressFor(row, index);
          const spoken = describe(row, index);
          const selected = isRowSelected(row);
          const action = press ? selectionActionFor(row) : undefined;
          const checkbox =
            isMultiple && isSelectable(row) ? (
              <CheckboxInput
                label={`${strings.selectRow} ${rowLabel(row, index)}`}
                isLabelHidden
                size="sm"
                value={selected}
                isDisabled={!isEnabled(row)}
                onChange={() => toggleRow(row)}
              />
            ) : null;
          const card = renderStackedRow ? (
            renderStackedRow(row, index)
          ) : (
            <View style={s.stackedRow}>
              <View style={s.stackedLine}>
                {checkbox ? (
                  press ? (
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants">
                      {checkbox}
                    </View>
                  ) : (
                    checkbox
                  )
                ) : null}
                <RNText
                  style={[s.stackedTitle, s.cellText]}
                  {...textRamp('label')}>
                  {titleColumn ? cellWords(row[titleColumn.key]) : ''}
                </RNText>
              </View>
              {columns
                .filter(
                  column =>
                    column !== titleColumn && !column.isHiddenWhenStacked,
                )
                .map(column => {
                  const content = renderCell(column, row, index);
                  return (
                    <View key={column.key} style={s.stackedLine}>
                      <RNText
                        style={s.stackedLabel}
                        {...textRamp('supporting')}>
                        {column.header ?? column.key}
                      </RNText>
                      {typeof content === 'string' ||
                      typeof content === 'number' ? (
                        <View style={s.stackedValueBox}>
                          <RNText
                            style={[s.stackedValue, s.cellText]}
                            {...textRamp('supporting')}>
                            {String(content)}
                          </RNText>
                        </View>
                      ) : (
                        <View style={s.stackedValueBox}>{content}</View>
                      )}
                    </View>
                  );
                })}
            </View>
          );
          return (
            <StackedRow
              key={keyOf(row)}
              isLast={index === rows.length - 1}
              isSelected={selected}
              {...(press
                ? {
                    onPress: press,
                    label: spoken.label,
                    ...(spoken.value !== undefined
                      ? {value: spoken.value}
                      : null),
                    ...(spoken.hint !== undefined ? {hint: spoken.hint} : null),
                    ...(action ? {action} : null),
                  }
                : {
                    label: spoken.label,
                    ...(spoken.value !== undefined
                      ? {value: spoken.value}
                      : null),
                  })}
              isGrouped={!isMultiple && !renderStackedRow}>
              {card}
            </StackedRow>
          );
        })}
    </View>
  );
}

function StackedRow({
  children,
  isLast,
  isSelected,
  onPress,
  label,
  value,
  hint,
  isGrouped,
  action,
}: {
  children: React.ReactNode;
  isLast: boolean;
  isSelected: boolean;
  onPress?: () => void;
  label: string;
  value?: string;
  hint?: string;
  isGrouped: boolean;
  action?: {isChecked: boolean; onCheckedChange: (isChecked: boolean) => void};
}): React.JSX.Element {
  const s = useTableStyles();
  const strings = useStrings();
  const feedback = useRowPressFeedback();
  const ref = React.useRef<HostInstance>(null);
  useTargetAudit(ref, {component: 'Table', part: 'stacked row'});
  const frame = [
    s.padding.balanced,
    !isLast && s.rowDivider,
    isSelected && s.selected,
  ];
  if (onPress) {
    return (
      <Pressable
        ref={ref}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        {...(value !== undefined ? {accessibilityValue: {text: value}} : null)}
        {...(hint !== undefined ? {accessibilityHint: hint} : null)}
        accessibilityState={{
          selected: isSelected,
          ...(action ? {checked: action.isChecked} : null),
        }}
        {...(action
          ? {
              accessibilityActions: [
                {
                  name: TOGGLE_SELECTION_ACTION,
                  label: action.isChecked
                    ? strings.deselectRow
                    : strings.selectRow,
                },
              ],
              onAccessibilityAction: event =>
                event.nativeEvent.actionName === TOGGLE_SELECTION_ACTION
                  ? action.onCheckedChange(!action.isChecked)
                  : undefined,
            }
          : null)}
        onPress={() => {
          feedback.release();
          onPress();
        }}
        {...feedback.pressableProps}
        style={[frame, s.pressableRow]}>
        {state => (
          <>
            {feedback.layer(state, null)}
            {children}
          </>
        )}
      </Pressable>
    );
  }
  return (
    <View
      style={frame}
      {...(isGrouped
        ? {
            ...screenReaderElementProps(),
            accessibilityLabel:
              value !== undefined ? `${label}, ${value}` : label,
            ...(isSelected ? {accessibilityState: {selected: true}} : null),
          }
        : null)}>
      {children}
    </View>
  );
}
