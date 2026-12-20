// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Table library additions: sorting, selection, pressable rows, stacked rows, the bounded scroll with a sticky header,
 * loading and empty states, children-mode widths, and the hooks (useTableSort, useTableFilters,
 * useTableSelectionState). These tests check what the view tree sets, not what VoiceOver or TalkBack read or what a
 * device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {accessibilityOf, expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  textContent,
} from '../../test/tree';
import {Popover} from '../Popover/Popover';
import {Text} from '../Text/Text';
import {columnWidths} from './internal/columns';
import {compareRows, nextSort, sortRows} from './internal/sort';
import {
  pixel,
  proportional,
  Table,
  type TableSelection,
  type TableSortState,
} from './Table';
import {TABLE_CONTRACT} from './Table.contract';
import {TABLE_COLUMN_FLOORS} from './Table.styles';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableHeader} from './TableHeader';
import {TableHeaderCell} from './TableHeaderCell';
import {TableRow} from './TableRow';
import {useTableFilters} from './useTableFilters';
import {
  useTableSelectionState,
  type UseTableSelectionStateResult,
} from './useTableSelectionState';
import {useTableSort, type UseTableSortResult} from './useTableSort';

const ROWS = [
  {id: 'a', name: 'Alice', role: 'Engineer', tickets: 12},
  {id: 'b', name: 'Bob', role: 'Designer', tickets: 7},
  {id: 'c', name: 'Carol', role: 'PM', tickets: 30},
];
const COLUMNS = [
  {key: 'name', header: 'Name', sortable: true},
  {key: 'role', header: 'Role'},
  {key: 'tickets', header: 'Open', align: 'end' as const, sortable: true},
];
const NONE: TableSortState = [];
const sortedBy = (
  sortKey: string,
  direction: 'ascending' | 'descending' = 'ascending',
): TableSortState => [{sortKey, direction}];

/** A selection config over fixed keys (no state), for the Table's own behaviour. */
function selectionOf(
  keys: ReadonlyArray<string>,
  extra: Partial<Omit<TableSelection, 'onSelectItem' | 'onSelectAll'>> = {},
): TableSelection & {onSelectItem: jest.Mock; onSelectAll: jest.Mock} {
  const selected = new Set(keys);
  return {
    getIsItemSelected: row => selected.has(String(row.id)),
    getIsAllSelected: () => ROWS.every(row => selected.has(row.id)),
    getIsIndeterminate: () => selected.size > 0 && selected.size < ROWS.length,
    ...extra,
    onSelectItem: jest.fn(),
    onSelectAll: jest.fn(),
  };
}

function layout(root: ReactTestInstance, width: number) {
  act(() =>
    findByTestID(root, 't').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width, height: 200}},
    }),
  );
}

/** The body rows' first-cell words, in order. */
function names(root: ReactTestInstance): string[] {
  return findAllByRole(root, 'row')
    .slice(1)
    .map(
      row =>
        textContent(
          row.findAllByType('Text' as never, {deep: true})[0] ??
            textContent(row),
        ).split(/\s+/)[0] ?? '',
    )
    .filter(words => words !== '');
}

function headingButton(
  root: ReactTestInstance,
  words: string,
): ReactTestInstance {
  return findAllByRole(root, 'button').find(
    node => node.props.accessibilityLabel === words,
  )!;
}

describe('Table sorting', () => {
  it('contract: the sort, selection, row press, stacked, sticky and state props are library additions', () => {
    expect(TABLE_CONTRACT.divergesFromUpstream).toEqual(
      expect.arrayContaining([
        'sort',
        'defaultSort',
        'onSortChange',
        'isSortedExternally',
        'selection',
        'onRowClick',
        'rowAccessibility',
        'stackBelow',
        'renderStackedRow',
        'hasStickyHeader',
        'maxHeight',
        'isLoading',
        'loadingLabel',
        'emptyState',
      ]),
    );
    expect(Object.keys(TABLE_CONTRACT.core)).toEqual(
      expect.arrayContaining([
        'sort',
        'selection',
        'onRowClick',
        'stackBelow',
        'hasStickyHeader',
        'maxHeight',
        'isLoading',
        'emptyState',
      ]),
    );
  });

  it('nextSort cycles ascending, descending, off (core’s TableSortState array); another column starts ascending', () => {
    expect(nextSort(NONE, 'a')).toEqual(sortedBy('a'));
    expect(nextSort(undefined, 'a')).toEqual(sortedBy('a'));
    expect(nextSort(sortedBy('a'), 'a')).toEqual(sortedBy('a', 'descending'));
    expect(nextSort(sortedBy('a', 'descending'), 'a')).toEqual([]);
    expect(nextSort(sortedBy('a', 'descending'), 'b')).toEqual(sortedBy('b'));
  });

  it('compareRows: numbers by value, words by locale with numeric collation; sortRows is stable, keeps empty cells last and honours compare', () => {
    expect(compareRows({n: 2}, {n: 10}, 'n')).toBeLessThan(0);
    expect(compareRows({n: 'Person 2'}, {n: 'Person 10'}, 'n')).toBeLessThan(0);
    expect(compareRows({n: 'b'}, {n: 'A'}, 'n')).toBeGreaterThan(0);
    const rows = [{k: 'x', n: 2}, {k: 'y'}, {k: 'z', n: 1}, {k: 'w', n: 2}];
    expect(
      sortRows(rows, sortedBy('n'), [{key: 'n'}]).map(row => row.k),
    ).toEqual(['z', 'x', 'w', 'y']);
    expect(
      sortRows(rows, sortedBy('n', 'descending'), [{key: 'n'}]).map(
        row => row.k,
      ),
    ).toEqual(['x', 'w', 'z', 'y']);
    expect(sortRows(rows, NONE, [{key: 'n'}])).toBe(rows);
    const byLength = sortRows(
      [{k: 'ccc'}, {k: 'a'}, {k: 'bb'}],
      sortedBy('k'),
      [{key: 'k', compare: (a, b) => String(a.k).length - String(b.k).length}],
    );
    expect(byLength.map(row => row.k)).toEqual(['a', 'bb', 'ccc']);
    // A column sorting by another key (`sortable: {sortKey}`): the rows carry the key, so it is compared.
    const people = [
      {k: 'x', name: 'Zed Adams', last: 'Adams'},
      {k: 'y', name: 'Amy Young', last: 'Young'},
    ];
    expect(
      sortRows(people, sortedBy('last'), [
        {key: 'name', sortable: {sortKey: 'last'}},
      ]).map(row => row.k),
    ).toEqual(['x', 'y']);
  });

  it('a sortable heading is a button named by its words with the direction as its value; pressing cycles and reorders the rows; the change is announced', () => {
    const tree = renderWithTheme(
      <Table id="t" data={ROWS} idKey="id" columns={COLUMNS} />,
    );
    layout(tree.root, 400);
    const name = headingButton(tree.root, 'Name');
    expectAccessible(name, {
      role: 'button',
      label: 'Name',
      value: {text: ''},
      hint: 'Sorts by Name',
    });
    // An unsortable heading stays a heading element.
    expect(
      accessibilityOf(findByText(tree.root, 'Role')).label ??
        findAllByRole(tree.root, 'heading').some(
          node => node.props.accessibilityLabel === 'Role',
        ),
    ).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    press(headingButton(tree.root, 'Open'));
    expect(names(tree.root)).toEqual(['Bob', 'Alice', 'Carol']);
    expect(headingButton(tree.root, 'Open').props.accessibilityValue).toEqual({
      text: 'sorted ascending',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Sort by Open, sorted ascending',
    ]);
    press(headingButton(tree.root, 'Open'));
    expect(names(tree.root)).toEqual(['Carol', 'Alice', 'Bob']);
    expect(headingButton(tree.root, 'Open').props.accessibilityValue).toEqual({
      text: 'sorted descending',
    });
    press(headingButton(tree.root, 'Open'));
    expect(names(tree.root)).toEqual(['Alice', 'Bob', 'Carol']);
    expect(fakeAccessibilityInfo.announcements.at(-1)).toBe('None');
  });

  it('defaultSort starts the uncontrolled sort; a controlled sort with isSortedExternally reports presses and leaves the rows as given', () => {
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        defaultSort={sortedBy('tickets', 'descending')}
      />,
    );
    layout(tree.root, 400);
    expect(names(tree.root)).toEqual(['Carol', 'Alice', 'Bob']);
    const onSortChange = jest.fn();
    const controlled = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        sort={sortedBy('tickets', 'descending')}
        onSortChange={onSortChange}
        isSortedExternally
      />,
    );
    layout(controlled.root, 400);
    expect(names(controlled.root)).toEqual(['Alice', 'Bob', 'Carol']);
    press(headingButton(controlled.root, 'Open'));
    expect(onSortChange).toHaveBeenCalledWith([]);
    // Controlled: the heading keeps the given sort until the caller changes it.
    expect(
      headingButton(controlled.root, 'Open').props.accessibilityValue,
    ).toEqual({text: 'sorted descending'});
    expect(names(controlled.root)).toEqual(['Alice', 'Bob', 'Carol']);
    act(() =>
      controlled.update(
        themedElement(
          <Table
            id="t"
            data={ROWS}
            idKey="id"
            columns={COLUMNS}
            sort={sortedBy('name')}
            onSortChange={onSortChange}
            isSortedExternally
          />,
        ),
      ),
    );
    expect(
      headingButton(controlled.root, 'Name').props.accessibilityValue,
    ).toEqual({text: 'sorted ascending'});
    expect(
      headingButton(controlled.root, 'Open').props.accessibilityValue,
    ).toEqual({text: ''});
    // A sort set from outside is announced too (the rows changed under the reader).
    expect(fakeAccessibilityInfo.announcements.at(-1)).toBe(
      'Sort by Name, sorted ascending',
    );
  });

  it('a column with sortable {sortKey} sorts and reports by that key; its heading shows the direction', () => {
    const onSortChange = jest.fn();
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={[
          {key: 'name', header: 'Name', sortable: {sortKey: 'id'}},
          COLUMNS[1]!,
        ]}
        sort={sortedBy('id', 'descending')}
        onSortChange={onSortChange}
      />,
    );
    layout(tree.root, 400);
    expect(names(tree.root)).toEqual(['Carol', 'Bob', 'Alice']);
    expect(headingButton(tree.root, 'Name').props.accessibilityValue).toEqual({
      text: 'sorted descending',
    });
    press(headingButton(tree.root, 'Name'));
    expect(onSortChange).toHaveBeenCalledWith([]);
  });

  it('a filter adds a funnel named "Filter <column>", pressed while active, that calls onPress', () => {
    const onPress = jest.fn();
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={[
          {key: 'name', header: 'Name', filter: {isActive: true, onPress}},
          {key: 'role', header: 'Role'},
        ]}
      />,
    );
    layout(tree.root, 400);
    const funnel = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Filter Name',
      {deep: true},
    )[0]!;
    expect(funnel).toBeDefined();
    expect(accessibilityOf(funnel).hint).toBe('Filtered');
    press(funnel);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a filter with content opens it in a Popover from the funnel', () => {
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={[
          {
            key: 'name',
            header: 'Name',
            filter: {content: <Text>Name editor</Text>},
          },
          COLUMNS[1]!,
        ]}
      />,
    );
    layout(tree.root, 400);
    expect(() => findByText(tree.root, 'Name editor')).toThrow();
    const funnel = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Filter Name',
      {deep: true},
    )[0]!;
    expect(accessibilityOf(funnel).hint).toBeUndefined();
    // The Popover opens from a still touch on its trigger wrapper (the outermost touch-taking host under the Popover).
    const popover = tree.root.findAllByType(Popover)[0]!;
    const wrapper = popover.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onTouchStart === 'function',
      {deep: true},
    )[0]!;
    act(() =>
      wrapper.props.onTouchStart({
        nativeEvent: {pageX: 10, pageY: 10, touches: [{}]},
      }),
    );
    act(() => wrapper.props.onTouchEnd({nativeEvent: {}}));
    expect(findByText(tree.root, 'Name editor')).toBeDefined();
  });
});

describe('Table rows: press and selection', () => {
  it('onRowClick makes each body row one button: named by the first column, valued by the other word cells, hinted by rowAccessibility', () => {
    const onRowClick = jest.fn();
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        onRowClick={onRowClick}
        rowAccessibility={() => ({hint: 'Opens the person'})}
      />,
    );
    layout(tree.root, 400);
    const rows = findAllByRole(tree.root, 'button').filter(node =>
      ['Alice', 'Bob', 'Carol'].includes(node.props.accessibilityLabel),
    );
    expect(rows).toHaveLength(3);
    expectAccessible(rows[0]!, {
      role: 'button',
      label: 'Alice',
      value: {text: 'Engineer, 12'},
      hint: 'Opens the person',
      state: {selected: false},
    });
    press(rows[1]!);
    expect(onRowClick).toHaveBeenCalledWith(ROWS[1], 1);
    // Cells inside a pressable row add no element of their own.
    expect(
      rows[0]!.findAll(
        node => node.props.accessible === true && node !== rows[0],
        {deep: true},
      ),
    ).toHaveLength(0);
  });

  it('multiple selection adds a checkbox column with select-all (unchecked, mixed, checked); a row checkbox reports its item; unselectable and disabled rows', () => {
    const selection = selectionOf(['b'], {
      getIsItemSelectable: row => row.id !== 'c',
      getIsItemEnabled: row => row.id !== 'a',
    });
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        selection={selection}
      />,
    );
    layout(tree.root, 400);
    const checkboxes = findAllByRole(tree.root, 'checkbox');
    // Select-all, Alice (disabled), Bob; Carol is not selectable and has none.
    expect(checkboxes).toHaveLength(3);
    expect(accessibilityOf(checkboxes[0]!).label).toBe('Select all rows');
    expect(accessibilityOf(checkboxes[0]!).state.checked).toBe('mixed');
    expect(accessibilityOf(checkboxes[1]!)).toEqual(
      expect.objectContaining({
        label: 'Select row Alice',
        state: expect.objectContaining({checked: false, disabled: true}),
      }),
    );
    expect(accessibilityOf(checkboxes[2]!)).toEqual(
      expect.objectContaining({
        label: 'Select row Bob',
        state: expect.objectContaining({checked: true}),
      }),
    );
    // The selected row takes the selected wash (its cells hold a control, so the row is not one element).
    const rows = findAllByRole(tree.root, 'row').slice(1);
    expect(flattenedStyle(rows[1]!).backgroundColor).toBeDefined();
    expect(flattenedStyle(rows[0]!).backgroundColor).toBeUndefined();
    press(checkboxes[0]!);
    expect(selection.onSelectAll).toHaveBeenLastCalledWith({
      isAllSelected: true,
    });
    press(checkboxes[2]!);
    expect(selection.onSelectItem).toHaveBeenLastCalledWith({
      item: ROWS[1],
      isSelected: false,
    });
    press(checkboxes[1]!);
    expect(selection.onSelectItem).toHaveBeenCalledTimes(1);
    const all = selectionOf(['a', 'b', 'c']);
    act(() =>
      tree.update(
        themedElement(
          <Table
            id="t"
            data={ROWS}
            idKey="id"
            columns={COLUMNS}
            selection={all}
          />,
        ),
      ),
    );
    expect(
      accessibilityOf(findAllByRole(tree.root, 'checkbox')[0]!).state.checked,
    ).toBe(true);
    press(findAllByRole(tree.root, 'checkbox')[0]!);
    expect(all.onSelectAll).toHaveBeenLastCalledWith({isAllSelected: false});
  });

  it('without idKey a row’s React key follows the row object through a sort (a cell’s state stays with its row)', () => {
    function Counter({label}: {label: string}) {
      const [count, setCount] = React.useState(0);
      return (
        <RNText
          onPress={() => setCount(count + 1)}>{`${label} ${count}`}</RNText>
      );
    }
    const columns = [
      COLUMNS[0]!,
      {
        key: 'count',
        header: 'Count',
        renderCell: (row: Readonly<Record<string, unknown>>) => (
          <Counter label={String(row.name)} />
        ),
      },
      COLUMNS[2]!,
    ];
    const tree = renderWithTheme(
      <Table id="t" data={ROWS} columns={columns} />,
    );
    layout(tree.root, 400);
    act(() => findByText(tree.root, 'Alice 0').props.onPress());
    expect(findByText(tree.root, 'Alice 1')).toBeDefined();
    press(headingButton(tree.root, 'Open'));
    expect(names(tree.root)).toEqual(['Bob', 'Alice', 'Carol']);
    // Alice moved to the second row and kept her count; Bob, now first, has his own.
    expect(findByText(tree.root, 'Alice 1')).toBeDefined();
    expect(findByText(tree.root, 'Bob 0')).toBeDefined();
  });

  it('a selection follows its row through a sort (rows are identified by the item, not the position)', () => {
    const selection = selectionOf(['b']);
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        columns={COLUMNS}
        selection={selection}
        defaultSort={sortedBy('tickets', 'descending')}
      />,
    );
    layout(tree.root, 400);
    expect(names(tree.root)).toEqual(['Carol', 'Alice', 'Bob']);
    const checked = findAllByRole(tree.root, 'checkbox').filter(
      node => accessibilityOf(node).state.checked === true,
    );
    expect(checked.map(node => node.props.accessibilityLabel)).toEqual([
      'Select row Bob',
    ]);
    press(headingButton(tree.root, 'Name'));
    expect(names(tree.root)).toEqual(['Alice', 'Bob', 'Carol']);
    expect(
      findAllByRole(tree.root, 'checkbox')
        .filter(node => accessibilityOf(node).state.checked === true)
        .map(node => node.props.accessibilityLabel),
    ).toEqual(['Select row Bob']);
  });

  it('a pressable row in a multiple selection carries the checked state and a "Select row" action; its checkbox is hidden from readers', () => {
    const selection = selectionOf(['b']);
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        selection={selection}
        onRowClick={() => undefined}
      />,
    );
    layout(tree.root, 400);
    const bob = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Bob',
    )!;
    expect(bob.props.accessibilityState).toEqual(
      expect.objectContaining({selected: true, checked: true}),
    );
    expect(bob.props.accessibilityActions).toEqual([
      {name: 'toggleSelection', label: 'Deselect row'},
    ]);
    const alice = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Alice',
    )!;
    expect(alice.props.accessibilityActions).toEqual([
      {name: 'toggleSelection', label: 'Select row'},
    ]);
    act(() =>
      bob.props.onAccessibilityAction({
        nativeEvent: {actionName: 'toggleSelection'},
      }),
    );
    expect(selection.onSelectItem).toHaveBeenLastCalledWith({
      item: ROWS[1],
      isSelected: false,
    });
    const hidden = bob.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.importantForAccessibility === 'no-hide-descendants' &&
        node.props.accessibilityElementsHidden === true,
      {deep: true},
    );
    expect(
      hidden.some(node => findAllByRole(node, 'checkbox').length === 1),
    ).toBe(true);
    expect(
      findAllByRole(bob, 'checkbox').every(node =>
        hidden.some(
          host =>
            host === node || findAllByRole(host, 'checkbox').includes(node),
        ),
      ),
    ).toBe(true);
    // Stacked rows: the same state and action on the card.
    const stacked = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        selection={selection}
        onRowClick={() => undefined}
        stackBelow={480}
      />,
    );
    layout(stacked.root, 320);
    const card = findAllByRole(stacked.root, 'button').find(
      node => node.props.accessibilityLabel === 'Alice',
    )!;
    expect(card.props.accessibilityState).toEqual(
      expect.objectContaining({selected: false, checked: false}),
    );
    act(() =>
      card.props.onAccessibilityAction({
        nativeEvent: {actionName: 'toggleSelection'},
      }),
    );
    expect(selection.onSelectItem).toHaveBeenLastCalledWith({
      item: ROWS[0],
      isSelected: true,
    });
  });

  it('single selection: a press selects the row (and runs onRowClick) and clears the other; getIsItemSelectable keeps a row out', () => {
    const selection = selectionOf(['a'], {
      mode: 'single',
      getIsItemSelectable: row => row.id !== 'c',
    });
    const onRowClick = jest.fn();
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        selection={selection}
        onRowClick={onRowClick}
      />,
    );
    layout(tree.root, 400);
    const rows = findAllByRole(tree.root, 'button').filter(node =>
      ['Alice', 'Bob', 'Carol'].includes(node.props.accessibilityLabel),
    );
    expect(findAllByRole(tree.root, 'checkbox')).toHaveLength(0);
    expect(accessibilityOf(rows[0]!).state.selected).toBe(true);
    press(rows[1]!);
    expect(selection.onSelectItem.mock.calls).toEqual([
      [{item: ROWS[0], isSelected: false}],
      [{item: ROWS[1], isSelected: true}],
    ]);
    expect(onRowClick).toHaveBeenCalledWith(ROWS[1], 1);
    press(rows[2]!);
    expect(selection.onSelectItem).toHaveBeenCalledTimes(2);
    expect(onRowClick).toHaveBeenLastCalledWith(ROWS[2], 2);
  });

  it('children mode: a TableRow with onPress is a button with its own words and selected state', () => {
    const onPress = jest.fn();
    const tree = renderWithTheme(
      <Table>
        <TableBody>
          <TableRow
            onClick={onPress}
            isSelected
            accessibilityLabel="Notebook"
            accessibilityValue="2, $8.00"
            accessibilityHint="Opens the item">
            <TableCell>Notebook</TableCell>
            <TableCell>2</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    const row = findAllByRole(tree.root, 'button')[0]!;
    expectAccessible(row, {
      role: 'button',
      label: 'Notebook',
      value: {text: '2, $8.00'},
      hint: 'Opens the item',
      state: {selected: true},
    });
    press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
    const onCheckedChange = jest.fn();
    const checkable = renderWithTheme(
      <Table>
        <TableBody>
          <TableRow
            onClick={onPress}
            isChecked={false}
            onCheckedChange={onCheckedChange}
            accessibilityLabel="Notebook">
            <TableCell>Notebook</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    const checkableRow = findAllByRole(checkable.root, 'button')[0]!;
    expect(checkableRow.props.accessibilityState).toEqual(
      expect.objectContaining({checked: false}),
    );
    act(() =>
      checkableRow.props.onAccessibilityAction({
        nativeEvent: {actionName: 'toggleSelection'},
      }),
    );
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});

describe('Table stacked rows, bounded scroll and states', () => {
  it('below stackBelow the rows stack: no header, the title then "Header: value" lines, a Sort menu; above it the grid returns', () => {
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        stackBelow={480}
        onRowClick={() => undefined}
      />,
    );
    layout(tree.root, 320);
    expect(findAllByRole(tree.root, 'heading')).toHaveLength(0);
    // One "Role" label per card, and each value beside it.
    expect(
      tree.root.findAll(
        node =>
          (node.type as unknown) === 'Text' && textContent(node) === 'Role',
        {deep: true},
      ),
    ).toHaveLength(3);
    expect(findByText(tree.root, 'Engineer')).toBeDefined();
    const sortMenu = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Sort by',
    );
    expect(sortMenu).toBeDefined();
    const cards = findAllByRole(tree.root, 'button').filter(
      node => node.props.accessibilityLabel === 'Alice',
    );
    expect(cards).toHaveLength(1);
    expect(accessibilityOf(cards[0]!).value).toEqual({text: 'Engineer, 12'});
    layout(tree.root, 600);
    expect(findAllByRole(tree.root, 'heading').length).toBeGreaterThan(0);
  });

  it('at the large text sizes a table with stackBelow stacks whatever its width; without stackBelow it never stacks', () => {
    const large = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        stackBelow={320}
      />,
      {textScale: 1.6},
    );
    layout(large.root, 800);
    expect(findAllByRole(large.root, 'heading')).toHaveLength(0);
    const plain = renderWithTheme(
      <Table id="t" data={ROWS} idKey="id" columns={COLUMNS} />,
      {textScale: 1.6},
    );
    layout(plain.root, 320);
    expect(findAllByRole(plain.root, 'heading').length).toBeGreaterThan(0);
  });

  it('isHiddenWhenStacked drops a column from the card; renderStackedRow draws the card', () => {
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={[
          COLUMNS[0]!,
          {...COLUMNS[1]!, isHiddenWhenStacked: true},
          COLUMNS[2]!,
        ]}
        stackBelow={480}
      />,
    );
    layout(tree.root, 320);
    expect(() => findByText(tree.root, 'Engineer')).toThrow();
    const custom = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        stackBelow={480}
        renderStackedRow={row => <Text>{`Card ${String(row.name)}`}</Text>}
      />,
    );
    layout(custom.root, 320);
    expect(findByText(custom.root, 'Card Alice')).toBeDefined();
  });

  it('maxHeight puts the rows in a vertical scroller; hasStickyHeader sticks its first child (the header section)', () => {
    const tree = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        idKey="id"
        columns={COLUMNS}
        maxHeight={200}
        hasStickyHeader
      />,
    );
    layout(tree.root, 400);
    const scrollers = tree.root.findAll(
      node => (node.type as unknown) === 'RCTScrollView',
      {deep: true},
    );
    const vertical = scrollers.find(node => node.props.horizontal !== true)!;
    expect(vertical.props.stickyHeaderIndices).toEqual([0]);
    expect(vertical.props.style).toEqual(
      expect.objectContaining({maxHeight: 200}),
    );
    // The scroller's first child is the header section alone (a keyed array, not a Fragment), wrapped in React Native's
    // sticky header component; the body is the second child and scrolls under it.
    const container = React.Children.toArray(
      vertical.props.children,
    )[0] as React.ReactElement<{children: React.ReactNode}>;
    const children = React.Children.toArray(
      container.props.children,
    ) as React.ReactElement<{children?: React.ReactElement}>[];
    expect(children).toHaveLength(2);
    const first = children[0]!;
    expect(
      first.type === TableHeader || first.props.children?.type === TableHeader,
    ).toBe(true);
    expect(children[1]!.type).toBe(TableBody);
    const plain = renderWithTheme(
      <Table id="t" data={ROWS} idKey="id" columns={COLUMNS} />,
    );
    expect(
      plain.root
        .findAll(node => (node.type as unknown) === 'RCTScrollView', {
          deep: true,
        })
        .every(node => node.props.horizontal === true),
    ).toBe(true);
  });

  it('isLoading draws one busy element named by loadingLabel; an empty table draws "No rows" or the caller’s emptyState', () => {
    const loading = renderWithTheme(
      <Table
        id="t"
        data={ROWS}
        columns={COLUMNS}
        isLoading
        loadingLabel="Loading people"
      />,
    );
    const busy = loading.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityState?.busy === true &&
        node.props.accessibilityLabel === 'Loading people',
      {deep: true},
    );
    expect(busy).toHaveLength(1);
    expect(findAllByRole(loading.root, 'row')).toHaveLength(1);
    const empty = renderWithTheme(<Table id="t" data={[]} columns={COLUMNS} />);
    expect(findByText(empty.root, 'No rows')).toBeDefined();
    const custom = renderWithTheme(
      <Table
        id="t"
        data={[]}
        columns={COLUMNS}
        emptyState={<Text>Nothing here</Text>}
      />,
    );
    expect(findByText(custom.root, 'Nothing here')).toBeDefined();
    expect(() => findByText(custom.root, 'No rows')).toThrow();
  });
});

describe('Table children-mode widths and scaled pixel widths', () => {
  it('header cells’ width and align size the columns; a sortKey heading cycles the Table’s sort', () => {
    const onSortChange = jest.fn();
    const tree = renderWithTheme(
      <Table id="t" sort={NONE} onSortChange={onSortChange} isSortedExternally>
        <TableHeader>
          <TableRow>
            <TableHeaderCell width={proportional(1)} sortKey="item">
              Item
            </TableHeaderCell>
            <TableHeaderCell width={pixel(80)} align="end">
              Qty
            </TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Notebook</TableCell>
            <TableCell>2</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    layout(tree.root, 400);
    const cells = findAllByRole(tree.root, 'cell');
    expect(cells).toHaveLength(2);
    const widthOf = (cell: ReactTestInstance) =>
      Object.assign({}, ...[cell.props.style].flat(Infinity).filter(Boolean))
        .width;
    expect(widthOf(cells[0]!)).toBe(320);
    expect(widthOf(cells[1]!)).toBe(80);
    press(headingButton(tree.root, 'Item'));
    expect(onSortChange).toHaveBeenCalledWith(sortedBy('item'));
    // The announcement names the heading's words, not the sort key.
    act(() =>
      tree.update(
        themedElement(
          <Table
            id="t"
            sort={sortedBy('item')}
            onSortChange={onSortChange}
            isSortedExternally>
            <TableHeader>
              <TableRow>
                <TableHeaderCell width={proportional(1)} sortKey="item">
                  Item
                </TableHeaderCell>
                <TableHeaderCell width={pixel(80)} align="end">
                  Qty
                </TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Notebook</TableCell>
                <TableCell>2</TableCell>
              </TableRow>
            </TableBody>
          </Table>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements.at(-1)).toBe(
      'Sort by Item, sorted ascending',
    );
  });

  it('pixel(n, {maxTextScale}) grows with the text size up to the cap; plain pixel() stays', () => {
    const floors = TABLE_COLUMN_FLOORS;
    expect(
      columnWidths(
        [
          {key: 'a', width: pixel(100, {maxTextScale: 1.3})},
          {key: 'b', width: pixel(100)},
        ],
        400,
        floors,
        1.65,
      ),
    ).toEqual([130, 100]);
    expect(
      columnWidths(
        [{key: 'a', width: pixel(100, {maxTextScale: 1.3})}],
        400,
        floors,
        1.2,
      ),
    ).toEqual([120]);
    expect(
      columnWidths(
        [{key: 'a', width: pixel(100, {maxTextScale: 1.3})}],
        400,
        floors,
        0.9,
      ),
    ).toEqual([100]);
  });
});

describe('Table hooks', () => {
  function Probe<T>({
    use,
    onValue,
  }: {
    use: () => T;
    onValue: (value: T) => void;
  }) {
    onValue(use());
    return null;
  }

  it('useTableSort sorts the rows and hands the Table a controlled sort', () => {
    let state: UseTableSortResult<(typeof ROWS)[number]> | undefined;
    renderWithTheme(
      <Probe
        use={() =>
          useTableSort(ROWS, COLUMNS, {
            defaultSort: sortedBy('tickets', 'descending'),
          })
        }
        onValue={value => (state = value)}
      />,
    );
    expect(state!.rows.map(row => row.name)).toEqual(['Carol', 'Alice', 'Bob']);
    expect(state!.props).toEqual({
      sort: sortedBy('tickets', 'descending'),
      onSortChange: expect.any(Function),
      isSortedExternally: true,
    });
    act(() => state!.setSort(sortedBy('name')));
    expect(state!.rows.map(row => row.name)).toEqual(['Alice', 'Bob', 'Carol']);
    act(() => state!.setSort([]));
    expect(state!.rows).toBe(ROWS);
  });

  it('useTableFilters keeps the rows every active filter admits; set, clear and clearAll', () => {
    type Row = (typeof ROWS)[number];
    const definitions = {
      role: (value: string) => (row: Row) => row.role === value,
      minTickets: (value: number) => (row: Row) => row.tickets >= value,
    };
    let state:
      ReturnType<typeof useTableFilters<Row, typeof definitions>> | undefined;
    renderWithTheme(
      <Probe
        use={() => useTableFilters(ROWS, definitions)}
        onValue={value => (state = value)}
      />,
    );
    expect(state!.rows).toBe(ROWS);
    expect(state!.activeCount).toBe(0);
    act(() => state!.onFilterChange('minTickets', 10));
    expect(state!.rows.map(row => row.name)).toEqual(['Alice', 'Carol']);
    expect(state!.isActive('minTickets')).toBe(true);
    expect(state!.filters).toEqual({minTickets: 10});
    act(() => state!.onFilterChange('role', 'PM'));
    expect(state!.rows.map(row => row.name)).toEqual(['Carol']);
    expect(state!.activeCount).toBe(2);
    act(() => state!.onFilterChange('role', null));
    expect(state!.rows.map(row => row.name)).toEqual(['Alice', 'Carol']);
    act(() => state!.onFilterChange('role', 'PM'));
    act(() => state!.clear('role'));
    expect(state!.rows.map(row => row.name)).toEqual(['Alice', 'Carol']);
    act(() => state!.clearAll());
    expect(state!.rows).toBe(ROWS);
  });

  it('useTableSelectionState (core’s shape): selectionConfig answers by item, select-all keeps frozen keys, selectionState feeds the toolbar; single mode keeps one', () => {
    type Row = (typeof ROWS)[number];
    let result: UseTableSelectionStateResult | undefined;
    function Host({
      mode,
      enabled,
    }: {
      mode?: 'single' | 'multiple';
      enabled?: (row: Row) => boolean;
    }) {
      const [selectedKeys, setSelectedKeys] = React.useState<
        ReadonlySet<string>
      >(() => new Set(['a']));
      result = useTableSelectionState<Row>({
        data: ROWS,
        idKey: 'id',
        selectedKeys,
        setSelectedKeys,
        ...(mode ? {mode} : null),
        ...(enabled ? {getIsItemEnabled: enabled} : null),
      });
      return null;
    }
    renderWithTheme(<Host enabled={row => row.id !== 'a'} />);
    const config = () => result!.selectionConfig;
    expect(result!.selectionState).toEqual(
      expect.objectContaining({
        selectedKeys: ['a'],
        selectedCount: 1,
        hasSelection: true,
      }),
    );
    expect(config().getIsItemSelected(ROWS[0]!)).toBe(true);
    expect(config().getIsItemEnabled!(ROWS[0]!)).toBe(false);
    // Alice is selected but disabled (frozen): select-all is not complete, not mixed either — the actionable rows are b, c.
    expect(config().getIsAllSelected()).toBe(false);
    expect(config().getIsIndeterminate!()).toBe(false);
    act(() => config().onSelectItem({item: ROWS[1]!, isSelected: true}));
    expect(result!.selectionState.selectedKeys).toEqual(['a', 'b']);
    expect(config().getIsIndeterminate!()).toBe(true);
    act(() => config().onSelectAll({isAllSelected: true}));
    expect(result!.selectionState.selectedKeys).toEqual(['a', 'b', 'c']);
    expect(config().getIsAllSelected()).toBe(true);
    act(() => config().onSelectAll({isAllSelected: false}));
    // The frozen (disabled) key stays.
    expect(result!.selectionState.selectedKeys).toEqual(['a']);
    act(() => result!.selectionState.clearSelection());
    expect(result!.selectionState.selectedCount).toBe(0);
    renderWithTheme(<Host mode="single" />);
    expect(config().mode).toBe('single');
    act(() => config().onSelectItem({item: ROWS[1]!, isSelected: true}));
    expect(result!.selectionState.selectedKeys).toEqual(['b']);
    act(() => config().onSelectItem({item: ROWS[1]!, isSelected: false}));
    expect(result!.selectionState.selectedKeys).toEqual([]);
  });

  it('useTableSelectionState with a Table: the selection follows the row through a sort and select-all works on the rows on view', () => {
    function Host() {
      const [selectedKeys, setSelectedKeys] = React.useState<
        ReadonlySet<string>
      >(() => new Set(['b']));
      const {selectionConfig} = useTableSelectionState({
        data: ROWS,
        idKey: 'id',
        selectedKeys,
        setSelectedKeys,
      });
      return (
        <Table
          id="t"
          data={ROWS}
          idKey="id"
          columns={COLUMNS}
          selection={selectionConfig}
          defaultSort={sortedBy('tickets', 'descending')}
        />
      );
    }
    const tree = renderWithTheme(<Host />);
    layout(tree.root, 400);
    const checkedLabels = () =>
      findAllByRole(tree.root, 'checkbox')
        .filter(node => accessibilityOf(node).state.checked === true)
        .map(node => node.props.accessibilityLabel);
    expect(names(tree.root)).toEqual(['Carol', 'Alice', 'Bob']);
    expect(checkedLabels()).toEqual(['Select row Bob']);
    press(headingButton(tree.root, 'Name'));
    expect(names(tree.root)).toEqual(['Alice', 'Bob', 'Carol']);
    expect(checkedLabels()).toEqual(['Select row Bob']);
    press(findAllByRole(tree.root, 'checkbox')[0]!);
    expect(checkedLabels()).toEqual([
      'Select all rows',
      'Select row Alice',
      'Select row Bob',
      'Select row Carol',
    ]);
    press(findAllByRole(tree.root, 'checkbox')[3]!);
    expect(checkedLabels()).toEqual(['Select row Alice', 'Select row Bob']);
    expect(
      accessibilityOf(findAllByRole(tree.root, 'checkbox')[0]!).state.checked,
    ).toBe('mixed');
  });
});
