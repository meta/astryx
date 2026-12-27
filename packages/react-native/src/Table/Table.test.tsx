// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Table. These tests check what the view tree sets (column widths, sections, dividers, stripes, roles, scrolling), not
 * what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {Button} from '../Button/Button';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {
  cellWords,
  columnWidths,
  longestWordFloors,
  resolveColumns,
} from './internal/columns';
import {pixel, proportional, Table} from './Table';
import {TABLE_CONTRACT} from './Table.contract';
import {examples} from './Table.examples';
import {TABLE_COLUMN_FLOORS} from './Table.styles';
import {ComposedSample} from './internal/samples';

const DATA = [
  {id: 'a', name: 'Alice', role: 'Engineer'},
  {id: 'b', name: 'Bob', role: 'Designer'},
  {id: 'c', name: 'Carol', role: 'PM'},
];
const COLUMNS = [
  {key: 'name', header: 'Name'},
  {key: 'role', header: 'Role'},
];

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, a: a as Astryx};
}

function layout(root: ReactTestInstance, width: number) {
  act(() =>
    findByTestID(root, 't').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width, height: 200}},
    }),
  );
}

function scroller(root: ReactTestInstance): ReactTestInstance {
  return root.findAll(node => (node.type as unknown) === 'RCTScrollView', {
    deep: true,
  })[0]!;
}

describe('Table', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; plugins and ARIA row props web-only; typed rows and columns', () => {
    const core = TABLE_CONTRACT.core;
    expect([
      core.density?.default,
      core.dividers?.default,
      core.isStriped?.default,
      core.hasHover?.default,
      core.verticalAlign?.default,
      core.textOverflow?.default,
    ]).toEqual(['balanced', 'rows', false, false, 'middle', 'wrap']);
    expect(TABLE_CONTRACT.webOnly).toEqual(
      expect.arrayContaining([
        'plugins',
        'rowIndexStart',
        'rowCount',
        'xstyle',
      ]),
    );
    expect(TABLE_CONTRACT.typeOverrides).toEqual(['data', 'columns', 'idKey']);
  });

  it('column widths: equal shares, floors, fixed and weighted columns; overflow when the floors do not fit', () => {
    const floors = TABLE_COLUMN_FLOORS;
    expect(floors).toEqual({omitted: 60, proportional: 120});
    expect(columnWidths([{key: 'a'}, {key: 'b'}], 300, floors)).toEqual([
      150, 150,
    ]);
    expect(columnWidths([{key: 'a'}, {key: 'b'}], 100, floors)).toEqual([
      60, 60,
    ]);
    expect(
      columnWidths([{key: 'a', width: pixel(100)}, {key: 'b'}], 300, floors),
    ).toEqual([100, 200]);
    expect(
      columnWidths(
        [
          {key: 'a', width: proportional(2)},
          {key: 'b', width: proportional(1)},
        ],
        600,
        floors,
      ),
    ).toEqual([400, 200]);
    expect(
      columnWidths(
        [
          {key: 'a', width: proportional(3)},
          {key: 'b', width: proportional(1)},
        ],
        400,
        floors,
      ),
    ).toEqual([280, 120]);
    expect(
      columnWidths(
        [
          {key: 'a', width: proportional(1, {minWidth: 80})},
          {key: 'b', width: proportional(1)},
        ],
        150,
        floors,
      ),
    ).toEqual([80, 120]);
    // The floors grow with the text size (AX1 ≈ 1.65), so large words overflow into a sideways scroll; pixel widths stay.
    expect(columnWidths([{key: 'a'}, {key: 'b'}], 100, floors, 1.65)).toEqual([
      99, 99,
    ]);
    expect(
      columnWidths(
        [
          {key: 'a', width: proportional(1, {minWidth: 80})},
          {key: 'b', width: pixel(72)},
        ],
        100,
        floors,
        1.65,
      ),
    ).toEqual([132, 72]);
    expect(columnWidths([{key: 'a'}, {key: 'b'}], 100, floors, 0.8)).toEqual([
      60, 60,
    ]);
    // A column is never narrower than its longest word (core's CSS min-content): the estimate grows with the text size.
    const words = longestWordFloors(
      [
        {key: 'role', header: 'Role'},
        {key: 'n', header: 'N', renderCell: () => null},
      ],
      [{role: 'Engineer', n: 'Unreadable'}],
      10,
      24,
    );
    expect(words).toEqual([8 * 10 + 24, 1 * 10 + 24]);
    expect(
      columnWidths([{key: 'role'}, {key: 'n'}], 200, floors, 1, [104, 0]),
    ).toEqual([104, 96]);
    expect(resolveColumns(undefined, DATA).map(column => column.key)).toEqual([
      'id',
      'name',
      'role',
    ]);
    expect(resolveColumns(undefined, [])).toEqual([]);
    expect([
      cellWords(null),
      cellWords(3),
      cellWords(true),
      cellWords({}),
      cellWords('x'),
    ]).toEqual(['', '3', 'true', '', 'x']);
  });

  it('data mode: a header of column headings, one row per record, words or renderCell content', () => {
    const renderCell = jest.fn(
      (row: Readonly<Record<string, unknown>>, index: number) => (
        <RNText>{`${String(row.name)}#${index}`}</RNText>
      ),
    );
    const {tree} = render(
      <Table
        id="t"
        data={DATA}
        idKey="id"
        columns={[...COLUMNS, {key: 'tag', header: 'Tag', renderCell}]}
      />,
    );
    expect(
      findAllByRole(tree.root, 'heading').map(
        node => findByText(node, /.+/).props.children,
      ),
    ).toEqual(['Name', 'Role', 'Tag']);
    expect(findAllByRole(tree.root, 'row').length).toBe(4);
    expect(findAllByRole(tree.root, 'cell').length).toBe(9);
    expect(findByText(tree.root, 'Bob#1')).toBeTruthy();
    expect(renderCell).toHaveBeenCalledWith(DATA[2], 2);
    const auto = render(<Table data={DATA} />).tree;
    expect(
      findAllByRole(auto.root, 'heading').map(
        node => findByText(node, /.+/).props.children,
      ),
    ).toEqual(['id', 'name', 'role']);
  });

  it('a column’s alignment places rich content too (a Badge keeps its own top-start self-alignment)', () => {
    const {tree} = render(
      <Table
        data={DATA}
        columns={[
          {
            key: 'name',
            align: 'end',
            renderCell: row => <Badge label={String(row.name)} />,
          },
        ]}
      />,
    );
    const badge = tree.root.findAllByType(Badge)[0]!;
    let box = badge.parent;
    while (box && (box.type as unknown) !== 'View') {
      box = box.parent;
    }
    expect(flattenedStyle(box!)).toMatchObject({alignSelf: 'flex-end'});
  });

  it('data mode: cells take the column widths from the measured width; the region scrolls only when the floors overflow', () => {
    const {tree} = render(
      <Table id="t" data={DATA} columns={COLUMNS} textOverflow="truncate" />,
    );
    layout(tree.root, 300);
    expect(
      findAllByRole(tree.root, 'cell').map(cell => flattenedStyle(cell).width),
    ).toEqual([150, 150, 150, 150, 150, 150]);
    expect(scroller(tree.root).props.scrollEnabled).toBe(false);
    layout(tree.root, 100);
    expect(flattenedStyle(findAllByRole(tree.root, 'cell')[0]!).width).toBe(60);
    expect(scroller(tree.root).props.scrollEnabled).toBe(true);
    expect(scroller(tree.root).props.horizontal).toBe(true);
    // Wrapping words: a column keeps its longest word ("Alice", "Engineer"), wider than the 60 dp floor.
    const wrapping = render(
      <Table id="t" data={DATA} columns={COLUMNS} />,
    ).tree;
    layout(wrapping.root, 100);
    const [name, role] = findAllByRole(wrapping.root, 'cell').map(
      cell => flattenedStyle(cell).width as number,
    );
    expect(name!).toBeGreaterThan(60);
    expect(role!).toBeGreaterThan(name!);
  });

  it('density: cell padding and words; header cells semibold in textSecondary', () => {
    const {tree, a} = render(
      <Table data={DATA} columns={COLUMNS} density="compact" />,
    );
    const cell = findAllByRole(tree.root, 'cell')[0]!;
    expect(flattenedStyle(cell)).toMatchObject({
      paddingVertical: a.tokens.space.s1,
      paddingHorizontal: a.tokens.space.s2,
    });
    // Core TableCell: body text at every density; core TableHeaderCell: label size.
    expect(flattenedStyle(findByText(cell, 'Alice')).fontSize).toBe(
      a.tokens.font.body.size,
    );
    const heading = findByText(tree.root, 'Name');
    expect(flattenedStyle(heading).fontSize).toBe(a.tokens.font.label.size);
    expect(flattenedStyle(heading).color).toBe(a.tokens.color.textSecondary);
    expect(flattenedStyle(heading).fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.semibold)
        .fontWeight,
    );
    const spacious = findAllByRole(
      render(<Table data={DATA} columns={COLUMNS} density="spacious" />).tree
        .root,
      'cell',
    )[0]!;
    expect(flattenedStyle(spacious)).toMatchObject({
      paddingVertical: a.tokens.space.s3,
      paddingHorizontal: a.tokens.space.s4,
    });
  });

  it('dividers: rows between body rows and under the header; columns between cells; grid both; none neither', () => {
    const {tree, a} = render(<Table data={DATA} columns={COLUMNS} />);
    const rows = findAllByRole(tree.root, 'row');
    expect(rows.map(row => flattenedStyle(row).borderBottomWidth)).toEqual([
      a.tokens.size.borderWidth,
      a.tokens.size.borderWidth,
      a.tokens.size.borderWidth,
      undefined,
    ]);
    expect(
      findAllByRole(tree.root, 'cell').map(
        cell => flattenedStyle(cell).borderEndWidth,
      )[0],
    ).toBeUndefined();
    const columns = render(
      <Table data={DATA} columns={COLUMNS} dividers="columns" />,
    ).tree;
    expect(
      findAllByRole(columns.root, 'cell')
        .slice(0, 2)
        .map(cell => flattenedStyle(cell).borderEndWidth),
    ).toEqual([a.tokens.size.borderWidth, undefined]);
    expect(
      flattenedStyle(findAllByRole(columns.root, 'row')[1]!).borderBottomWidth,
    ).toBeUndefined();
    const grid = render(
      <Table data={DATA} columns={COLUMNS} dividers="grid" />,
    ).tree;
    expect(
      flattenedStyle(findAllByRole(grid.root, 'row')[1]!).borderBottomWidth,
    ).toBe(a.tokens.size.borderWidth);
    expect(
      flattenedStyle(findAllByRole(grid.root, 'cell')[0]!).borderEndWidth,
    ).toBe(a.tokens.size.borderWidth);
    const none = render(
      <Table data={DATA} columns={COLUMNS} dividers="none" />,
    ).tree;
    expect(
      findAllByRole(none.root, 'row').every(
        row => flattenedStyle(row).borderBottomWidth === undefined,
      ),
    ).toBe(true);
  });

  it('isStriped washes even-numbered body rows; hasHover washes a body row under the pointer', () => {
    const {tree, a} = render(
      <Table data={DATA} columns={COLUMNS} isStriped hasHover />,
    );
    const body = findAllByRole(tree.root, 'row').slice(1);
    expect(body.map(row => flattenedStyle(row).backgroundColor)).toEqual([
      undefined,
      a.tokens.color.backgroundMuted,
      undefined,
    ]);
    act(() => body[2]!.props.onPointerEnter({}));
    expect(
      flattenedStyle(findAllByRole(tree.root, 'row')[3]!).backgroundColor,
    ).toBe(a.tokens.color.overlayHover);
    act(() => findAllByRole(tree.root, 'row')[3]!.props.onPointerLeave({}));
    expect(
      flattenedStyle(findAllByRole(tree.root, 'row')[3]!).backgroundColor,
    ).toBeUndefined();
    expect(
      findAllByRole(
        render(<Table data={DATA} columns={COLUMNS} />).tree.root,
        'row',
      )[1]!.props.onPointerEnter,
    ).toBeUndefined();
    expect(
      findAllByRole(tree.root, 'row')[0]!.props.onPointerEnter,
    ).toBeUndefined();
  });

  it('verticalAlign moves body cell content; textOverflow truncates body words; header words always one line', () => {
    const {tree} = render(
      <Table
        data={DATA}
        columns={COLUMNS}
        verticalAlign="top"
        textOverflow="truncate"
      />,
    );
    expect(
      flattenedStyle(findAllByRole(tree.root, 'cell')[0]!).justifyContent,
    ).toBe('flex-start');
    expect(
      flattenedStyle(findAllByRole(tree.root, 'heading')[0]!).justifyContent,
    ).toBe('center');
    expect(findByText(tree.root, 'Alice').props.numberOfLines).toBe(1);
    const wrap = render(<Table data={DATA} columns={COLUMNS} />).tree;
    expect(findByText(wrap.root, 'Alice').props.numberOfLines).toBeUndefined();
    expect(findByText(wrap.root, 'Name').props.numberOfLines).toBe(1);
  });

  it('children mode: sections are row groups; cells share the row; no footer rule and no header fill (core draws neither)', () => {
    const {tree} = render(<ComposedSample />);
    expect(findAllByRole(tree.root, 'rowgroup').length).toBe(3);
    const cell = findAllByRole(tree.root, 'cell')[0]!;
    expect(flattenedStyle(cell)).toMatchObject({
      flexGrow: 1,
      flexBasis: 0,
      minWidth: 60,
    });
    expect(
      flattenedStyle(findAllByRole(tree.root, 'rowgroup')[2]!).borderTopWidth,
    ).toBeUndefined();
    expect(
      flattenedStyle(findAllByRole(tree.root, 'rowgroup')[0]!).backgroundColor,
    ).toBeUndefined();
  });

  it('accessibility: header cells are heading elements; each body row is one element read with its column names', () => {
    const {tree} = render(<Table id="t" data={DATA} columns={COLUMNS} />);
    expectAccessible(findByTestID(tree.root, 't'), {role: 'table'});
    const headings = findAllByRole(tree.root, 'heading');
    expect(
      headings.map(node => [
        node.props.accessible,
        node.props.accessibilityLabel,
      ]),
    ).toEqual([
      [true, 'Name'],
      [true, 'Role'],
    ]);
    const rows = findAllByRole(tree.root, 'row');
    // The header row is not one element (its headings are); each body row is, so a swipe reads one row at a time.
    expect(rows[0]!.props.accessible).toBeUndefined();
    expect(
      rows
        .slice(1)
        .map(row => [row.props.accessible, row.props.accessibilityLabel]),
    ).toEqual([
      [true, 'Name: Alice, Role: Engineer'],
      [true, 'Name: Bob, Role: Designer'],
      [true, 'Name: Carol, Role: PM'],
    ]);
    // Cells of a row read as one element add no element of their own.
    expect(
      findAllByRole(tree.root, 'cell').every(
        cell => cell.props.accessible === undefined,
      ),
    ).toBe(true);
    expect(focusableNodes(tree.root)).toHaveLength(2 + 3);
  });

  it('accessibility: renderCell words (a Badge or StatusDot label) join the row; a control keeps the cells separate, each named with its column', () => {
    const columns = [
      {key: 'name', header: 'Name'},
      {
        key: 'status',
        header: 'Status',
        renderCell: (row: Readonly<Record<string, unknown>>) => (
          <Badge label={String(row.role)} />
        ),
      },
    ];
    const words = render(
      <Table data={DATA.slice(0, 1)} columns={columns} />,
    ).tree;
    expect(findAllByRole(words.root, 'row')[1]!.props.accessibilityLabel).toBe(
      'Name: Alice, Status: Engineer',
    );
    const withControl = [
      {key: 'name', header: 'Name'},
      {
        key: 'act',
        header: 'Action',
        renderCell: () => <Button label="Edit" onClick={() => undefined} />,
      },
    ];
    const tree = render(
      <Table data={DATA.slice(0, 1)} columns={withControl} />,
    ).tree;
    const row = findAllByRole(tree.root, 'row')[1]!;
    expect(row.props.accessible).toBeUndefined();
    const cells = findAllByRole(tree.root, 'cell');
    expectAccessible(cells[0]!, {label: 'Name: Alice', accessible: true});
    expect(cells[1]!.props.accessible).toBeUndefined();
    expect(
      focusableNodes(row).map(node => node.props.accessibilityLabel),
    ).toEqual(['Name: Alice', 'Edit']);
  });

  it('accessibility: children mode reads the same way; column names come from the strings template', () => {
    const tree = renderWithTheme(<ComposedSample />, {
      strings: {cellWithColumn: '{column} – {value}'},
    });
    const rows = findAllByRole(tree.root, 'row');
    expect(rows.map(row => row.props.accessibilityLabel ?? null)).toEqual([
      null,
      'Item – Notebook, Qty – 2, Price – $8.00',
      'Item – Pens, Qty – 10, Price – $4.50',
      'Item – Total, Qty – 12, Price – $12.50',
    ]);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(render(<Table id="t" data={DATA} />).tree.root, 't').props
        .nativeID,
    ).toBe('t');
    const hidden = findByTestID(
      render(<Table id="t" data={DATA} isHidden />).tree.root,
      't',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Table data={DATA} />);
    act(() => tree.update(themedElement(<Table data={DATA.slice(0, 1)} />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Table data={DATA} columns={COLUMNS} isStriped dividers="grid" />,
      root => [
        findAllByRole(root, 'row')[2]!,
        findAllByRole(root, 'cell')[0]!,
        findByText(root, 'Name'),
        findByText(root, 'Alice'),
      ],
      {
        // Core's documented 60 dp column floor (Table.doc.mjs), the same under every theme.
        allowEqual: ['width', 'minWidth'],
      },
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Table id="t" data={DATA} />);
    });
    expect(findByTestID(tree!.root, 't')).toBeTruthy();
  });
});
