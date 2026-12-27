// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableRow — one row of cells (core TableRow).
 * @input children (TableCell / TableHeaderCell); onClick, isSelected, accessibilityLabel, accessibilityValue,
 *   accessibilityHint (library additions: a pressable or selected row, as AstryxKit's InvoiceLineRow and the web's row
 *   hover card and selection plugin); id/isHidden
 * @output a row View: in the body and footer, one element named with each cell's column ("Name: Alice Chen, Role:
 *   Engineer") when every cell is words, else its cells stay separate; dividers between rows, the
 *   stripe on even-numbered body rows, the hover wash on body rows when the Table has hasHover (pointer enter/leave).
 *   With `onClick` the row is a Pressable button: one element named `accessibilityLabel` (else the composed cell words),
 *   with `accessibilityValue` (the other cells) and `accessibilityHint`, the row press model (useRowPressFeedback: the
 *   iOS fill, the Android ripple) and the selected state and wash when `isSelected`
 * @position inside TableHeader, TableBody or TableFooter (reads TableSectionContext and its own position there)
 * RN/system control: none fits (React Native has no table elements); a View, or the library Pressable when it presses.
 *   Hover uses the View pointer events (onPointerEnter/onPointerLeave): touch has no hover, so it only shows with a pointer.
 * Composition: reads its position before giving its cells theirs (withPositions), so both levels stay distinct.
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  checkSlotChildren,
  usePosition,
  withPositions,
} from '../internal/composition';
import {
  hasRowDividers,
  useTableContext,
  useTableSection,
} from './internal/context';
import {columnWords} from './internal/columnWords';
import {RowCellsContext, type RowCellsValue} from './internal/rowA11y';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {Pressable} from '../platform/Pressable';
import {useRowPressFeedback} from '../platform/useRowPressFeedback';
import {useStrings} from '../i18n/strings';
import type {TableRowCoreProps} from './TableRow.contract';
import {useTableRowStyles} from './TableRow.styles';
import {useTableStyles} from './Table.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {screenReaderElementProps} from '../internal/screenReaderElement';

/** The accessibility action a pressable row in a selection offers (its checkbox is not reachable from the row element). */
export const TOGGLE_SELECTION_ACTION = 'toggleSelection';

export type TableRowProps = TableRowCoreProps & RNBaseProps;

export function TableRow({
  children,
  onClick: onClickProp,
  onPress,
  isSelected = false,
  isChecked,
  onCheckedChange,
  accessibilityLabel,
  accessibilityValue,
  accessibilityHint,
  ...base
}: TableRowProps): React.JSX.Element {
  useInspectable('TableRow', base);
  const onClick = pressHandler(onPress, onClickProp);
  const s = useTableRowStyles();
  const t = useTableStyles();
  const table = useTableContext();
  const section = useTableSection();
  const position = usePosition();
  const [isHovered, setHovered] = React.useState(false);
  const isLast = position === null || position.index === position.count - 1;
  const divider =
    section === 'header'
      ? table.dividers !== 'none'
      : hasRowDividers(table.dividers) && !isLast;
  const isBody = section === 'body';
  // "even-numbered rows": the 2nd, 4th … row of the body (index 1, 3 …).
  const isStripe =
    isBody && table.isStriped && position !== null && position.index % 2 === 1;
  const isPressable = isBody && onClick !== undefined;
  const hover = isBody && (table.hasHover || isPressable);
  const baseProps = baseTargetProps(base);
  const strings = useStrings();
  const feedback = useRowPressFeedback();
  // A pressable row is a press target: at least MIN_TOUCH_TARGET tall (t.pressableRow) and in the development audit.
  const ref = React.useRef<HostInstance>(null);
  useTargetAudit(ref, {component: 'TableRow'});

  // Body and footer rows: the words each cell reports. When every cell is words, the row is one element named with
  // each cell's column ("Name: Alice Chen, Role: Engineer"); a cell holding a control keeps the cells separate.
  const [cells, setCells] = React.useState<
    ReadonlyArray<string | null | undefined>
  >([]);
  const report = React.useCallback(
    (index: number, words: string | null | undefined) => {
      setCells(current => {
        if (current[index] === words) {
          return current;
        }
        const copy = [...current];
        copy[index] = words;
        return copy;
      });
    },
    [],
  );
  const cellCount = React.Children.toArray(children).length;
  const reported = cells.slice(0, cellCount);
  const allWords =
    section !== 'header' &&
    cellCount > 0 &&
    reported.length === cellCount &&
    reported.every(words => typeof words === 'string');
  const composed = allWords
    ? composeLabel(
        strings,
        reported.map((words, index) =>
          columnWords(strings, table.headers[index], words ?? ''),
        ),
      )
    : '';
  // A pressable row is one element whatever its cells hold (a control in it would be unreachable; the caller names the
  // row and says what pressing does); a plain row is one element only when every cell is words.
  const label = isPressable ? (accessibilityLabel ?? composed) : composed;
  const isGrouped = isPressable || label !== '';
  const rowCells = React.useMemo<RowCellsValue>(
    () => ({report, isGrouped}),
    [report, isGrouped],
  );
  checkSlotChildren('TableRow', 'children', children, [
    'TableCell',
    'TableHeaderCell',
  ]);
  const style = [
    s.row,
    isPressable && t.pressableRow,
    divider && s.rowDivider,
    isStripe && s.striped,
    isBody && isSelected && t.selected,
    hover && isHovered && s.hovered,
    baseProps.style,
  ];
  const content = (
    <RowCellsContext.Provider value={rowCells}>
      {withPositions(children)}
    </RowCellsContext.Provider>
  );
  if (isPressable) {
    return (
      <Pressable
        {...baseProps}
        ref={ref}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        {...(accessibilityValue !== undefined
          ? {accessibilityValue: {text: accessibilityValue}}
          : null)}
        {...(accessibilityHint !== undefined ? {accessibilityHint} : null)}
        accessibilityState={{
          selected: isSelected,
          ...(isChecked !== undefined ? {checked: isChecked} : null),
        }}
        {...(onCheckedChange
          ? {
              accessibilityActions: [
                {
                  name: TOGGLE_SELECTION_ACTION,
                  label: isChecked ? strings.deselectRow : strings.selectRow,
                },
              ],
              onAccessibilityAction: (event: {
                nativeEvent: {actionName: string};
              }) =>
                event.nativeEvent.actionName === TOGGLE_SELECTION_ACTION
                  ? onCheckedChange(!(isChecked ?? false))
                  : undefined,
            }
          : null)}
        onPress={() => {
          feedback.release();
          onClick();
        }}
        {...feedback.pressableProps}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        style={style}>
        {state => (
          <>
            {feedback.layer(state, null)}
            {content}
          </>
        )}
      </Pressable>
    );
  }
  return (
    <View
      {...baseProps}
      role="row"
      {...(isGrouped
        ? {
            ...screenReaderElementProps(),
            accessibilityLabel: label,
            ...(isBody && isSelected
              ? {accessibilityState: {selected: true}}
              : null),
          }
        : null)}
      {...(hover
        ? {
            onPointerEnter: () => setHovered(true),
            onPointerLeave: () => setHovered(false),
          }
        : null)}
      style={style}>
      {content}
    </View>
  );
}
TableRow.astryxPart = 'TableRow';
