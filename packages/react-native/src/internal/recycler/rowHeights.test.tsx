// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The recycling engine's per-row sizing and row types, on a sectioned photo grid (month header rows and photo rows of
 * 3, 5 or 7 cells): a height function places every row at its exact offset with no measuring; a row whose height is not
 * usable is measured instead, with one development warning; one fixed number places every row at that height; slots of one type are
 * never handed to rows of another, through a fling to the end and back; an Animated style renders the scroller as an
 * Animated.ScrollView.
 */
import React from 'react';
import {Animated, ScrollView, StyleSheet, Text, View} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {hasAnimatedValue, Recycler, type RecyclerProps} from './Recycler';

type Row =
  | {kind: 'header'; id: string; title: string}
  | {kind: 'photos'; id: string; cells: number};

/** Twelve months, each a header row and photo rows of 3, 5 and 7 cells. */
function sectionedGrid(months = 12, rowsPerMonth = 9): Row[] {
  const rows: Row[] = [];
  for (let month = 0; month < months; month += 1) {
    rows.push({kind: 'header', id: `m${month}`, title: `Month ${month}`});
    for (let row = 0; row < rowsPerMonth; row += 1) {
      rows.push({
        kind: 'photos',
        id: `m${month}-r${row}`,
        cells: [3, 5, 7][row % 3]!,
      });
    }
  }
  return rows;
}

const HEADER = 44;
/** A photo row is square cells across a 390 pt width. */
const photoHeight = (cells: number) => Math.round((390 / cells) * 100) / 100;
const heightOf = (row: Row) =>
  row.kind === 'header' ? HEADER : photoHeight(row.cells);

function mount<T>(props: RecyclerProps<T>): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Recycler<T> {...props} />);
  });
  return tree;
}
const scroller = (tree: ReactTestRenderer) => tree.root.findByType(ScrollView);
const layout = (tree: ReactTestRenderer, height: number) =>
  act(() =>
    scroller(tree).props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height}},
    }),
  );
const scrollTo = (tree: ReactTestRenderer, y: number) =>
  act(() =>
    scroller(tree).props.onScroll({
      nativeEvent: {
        contentOffset: {x: 0, y},
        contentSize: {width: 390, height: 1e6},
        layoutMeasurement: {width: 390, height: 800},
      },
    }),
  );

const PARKED = -1e6;
/** The live slot views: absolutely placed host views at a row's offset (the anchor and parked slots excluded). */
function liveSlots(
  tree: ReactTestRenderer,
): {top: number; height: number | undefined; node: ReactTestInstance}[] {
  return scroller(tree)
    .findAll(node => {
      if (typeof node.type !== 'string') {
        return false;
      }
      const style = StyleSheet.flatten(node.props.style) as
        {position?: string; top?: number} | undefined;
      return (
        style?.position === 'absolute' &&
        typeof style.top === 'number' &&
        style.top !== PARKED &&
        style.top < 2 ** 20 &&
        node.props.pointerEvents !== 'none'
      );
    })
    .map(node => {
      const style = StyleSheet.flatten(node.props.style) as {
        top: number;
        height?: number;
      };
      return {top: style.top, height: style.height, node};
    });
}
const label = (node: ReactTestInstance) =>
  node
    .findAll(
      child =>
        typeof child.type === 'string' &&
        typeof child.props.children === 'string',
    )
    .map(child => String(child.props.children))[0];

function renderRow(row: Row): React.ReactNode {
  return row.kind === 'header' ? (
    <Text>{row.title}</Text>
  ) : (
    <Text>{`${row.id} ×${row.cells}`}</Text>
  );
}

describe('recycler: exact heights per row', () => {
  it('places every row at the prefix sum of the function: exact offsets and heights, nothing measured, no position hold', () => {
    const data = sectionedGrid();
    const tree = mount({
      data,
      keyOf: row => row.id,
      itemHeight: heightOf,
      renderItem: renderRow,
    });
    layout(tree, 800);
    const expected = new Map<string, {top: number; height: number}>();
    let y = 0;
    for (const row of data) {
      const height = heightOf(row);
      expected.set(
        row.kind === 'header' ? row.title : `${row.id} ×${row.cells}`,
        {top: y, height},
      );
      y += height;
    }
    const slots = liveSlots(tree);
    expect(slots.length).toBeGreaterThan(10);
    for (const slot of slots) {
      expect({top: slot.top, height: slot.height}).toEqual(
        expected.get(label(slot.node)!),
      );
      // Exact rows are never measured.
      expect(slot.node.props.onLayout).toBeUndefined();
    }
    // Content height is the exact total; exact rows move nothing, so no maintainVisibleContentPosition.
    expect(
      StyleSheet.flatten(scroller(tree).props.contentContainerStyle),
    ).toMatchObject({height: y});
    expect(scroller(tree).props.maintainVisibleContentPosition).toBeUndefined();
  });

  it('a height that is not a finite number of at least 0 measures that row instead, with one development warning', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const data = sectionedGrid(2, 3);
    const bad = new Set(['m0-r1', 'm1']);
    const tree = mount({
      data,
      keyOf: row => row.id,
      itemHeight: row =>
        row.id === 'm0-r1' ? Number.NaN : row.id === 'm1' ? -5 : heightOf(row),
      estimatedItemHeight: 60,
      renderItem: renderRow,
    });
    layout(tree, 800);
    const warnings = warn.mock.calls.filter(call =>
      String(call[0]).includes('itemHeight'),
    );
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0]![0])).toContain('NaN');
    for (const slot of liveSlots(tree)) {
      const text = label(slot.node)!;
      const id = text.startsWith('Month')
        ? `m${text.slice(6)}`
        : text.split(' ')[0]!;
      if (bad.has(id)) {
        expect(slot.height).toBeUndefined();
        expect(typeof slot.node.props.onLayout).toBe('function');
      } else {
        expect(slot.height).toBe(heightOf(data.find(row => row.id === id)!));
        expect(slot.node.props.onLayout).toBeUndefined();
      }
    }
    // Rows that measure keep the visible rows in place, as measured lists do.
    expect(scroller(tree).props.maintainVisibleContentPosition).toBeDefined();
    // Measured: the NaN row reports 130 pt, and the rows below it move by its height less the 60 pt estimate.
    const below = () =>
      liveSlots(tree).find(slot => label(slot.node) === 'm0-r2 ×7')!.top;
    const before = below();
    const nanRow = liveSlots(tree).find(
      slot => label(slot.node) === 'm0-r1 ×5',
    )!;
    act(() => {
      nanRow.node.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 130}},
      });
      jest.runOnlyPendingTimers();
    });
    expect(below()).toBe(before + 70);
    // Another render does not warn again.
    act(() =>
      tree.update(
        <Recycler
          data={[...data]}
          keyOf={row => row.id}
          itemHeight={() => Number.POSITIVE_INFINITY}
          renderItem={renderRow}
        />,
      ),
    );
    expect(
      warn.mock.calls.filter(call => String(call[0]).includes('itemHeight')),
    ).toHaveLength(1);
    warn.mockRestore();
  });

  it('one fixed number is unchanged: every row that height, nothing measured, no position hold', () => {
    const data = sectionedGrid();
    const tree = mount({
      data,
      keyOf: row => row.id,
      itemHeight: 50,
      renderItem: renderRow,
    });
    layout(tree, 800);
    const slots = liveSlots(tree).sort((x, y) => x.top - y.top);
    expect(slots.map(slot => slot.top)).toEqual(slots.map((_, at) => at * 50));
    expect(
      slots.every(
        slot => slot.height === 50 && slot.node.props.onLayout === undefined,
      ),
    ).toBe(true);
    expect(scroller(tree).props.maintainVisibleContentPosition).toBeUndefined();
  });
});

describe('recycler: row types', () => {
  /** A row component kept across items (row reuse), so a slot handed to another type shows up as a kind change. */
  function tracker() {
    const crossed: string[] = [];
    function Cell({row}: {row: Row}): React.JSX.Element {
      const first = React.useRef(row.kind);
      if (first.current !== row.kind) {
        crossed.push(`${first.current}→${row.kind} at ${row.id}`);
      }
      return <View>{renderRow(row)}</View>;
    }
    return {crossed, Cell};
  }

  const fling = (tree: ReactTestRenderer, to: number, back: boolean) => {
    // 300 pt steps (7,000 pt/s at 60 Hz is ~117 pt a frame; a step per window tick is the harsher case).
    const now = jest.spyOn(Date, 'now');
    let t = 1000;
    now.mockImplementation(() => t);
    for (let y = 0; y <= to; y += 300) {
      t += 16;
      scrollTo(tree, y);
    }
    if (back) {
      for (let y = to; y >= 0; y -= 300) {
        t += 16;
        scrollTo(tree, y);
      }
    }
    now.mockRestore();
  };

  it('with itemType a header slot never becomes a photo row (or back), to the last row and back', () => {
    const data = sectionedGrid(40, 9);
    const total = data.reduce((sum, row) => sum + heightOf(row), 0);
    const {crossed, Cell} = tracker();
    const typeOf = (row: Row) => row.kind;
    const tree = mount<Row>({
      data,
      keyOf: row => row.id,
      typeOf,
      itemHeight: heightOf,
      reuseRows: true,
      slotOrder: 'stable',
      renderItem: row => <Cell row={row} />,
    });
    layout(tree, 800);
    fling(tree, total, true);
    expect(crossed).toEqual([]);
    // Every live row is drawn exactly once at its exact offset after the round trip (no blank, partial or overlapping row).
    const slots = liveSlots(tree).sort((x, y) => x.top - y.top);
    for (let at = 1; at < slots.length; at += 1) {
      expect(slots[at]!.top).toBeCloseTo(
        slots[at - 1]!.top + slots[at - 1]!.height!,
        5,
      );
    }
    expect(slots[0]!.top).toBe(0);
  });

  it('without a type the same round trip hands header slots to photo rows (the case itemType prevents)', () => {
    const data = sectionedGrid(40, 9);
    const total = data.reduce((sum, row) => sum + heightOf(row), 0);
    const {crossed, Cell} = tracker();
    const tree = mount<Row>({
      data,
      keyOf: row => row.id,
      itemHeight: heightOf,
      reuseRows: true,
      slotOrder: 'stable',
      renderItem: row => <Cell row={row} />,
    });
    layout(tree, 800);
    fling(tree, total, true);
    expect(crossed.length).toBeGreaterThan(0);
  });
});

describe('recycler: Animated scroller style', () => {
  it('detects Animated values in a style (objects, arrays, transforms)', () => {
    const value = new Animated.Value(1);
    expect(hasAnimatedValue({transform: [{scale: value}]})).toBe(true);
    expect(hasAnimatedValue([{flex: 1}, [{opacity: value}]])).toBe(true);
    expect(
      hasAnimatedValue({
        transform: [
          {
            translateY: value.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 10],
            }),
          },
        ],
      }),
    ).toBe(true);
    expect(
      hasAnimatedValue([{flex: 1}, {transform: [{scale: 2}]}, null, false]),
    ).toBe(false);
    expect(hasAnimatedValue(undefined)).toBe(false);
  });

  it('an Animated style renders the scroller as an Animated.ScrollView (same scroll handling); a plain style keeps ScrollView', () => {
    const data = sectionedGrid(4, 3);
    const scale = new Animated.Value(1);
    const onScroll = jest.fn();
    const animated = mount({
      data,
      keyOf: row => row.id,
      itemHeight: heightOf,
      renderItem: renderRow,
      scrollProps: {style: {transform: [{scale}]}, onScroll},
    });
    expect(animated.root.findAllByType(Animated.ScrollView)).toHaveLength(1);
    layout(animated, 800);
    scrollTo(animated, 300);
    expect(onScroll).toHaveBeenCalledTimes(1);
    const plain = mount({
      data,
      keyOf: row => row.id,
      itemHeight: heightOf,
      renderItem: renderRow,
      scrollProps: {style: {transform: [{scale: 1}]}},
    });
    expect(plain.root.findAllByType(Animated.ScrollView)).toHaveLength(0);
  });
});
