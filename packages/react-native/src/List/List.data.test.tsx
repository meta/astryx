// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List data mode (library addition: List's recycling engine, not a second
 * list): the windowing arithmetic, the window following the scroll, a row's own state starting fresh for each item
 * (review: a tap count from row 1 showed on row 73), row reuse as an opt-in, measured rows, List's look, grids, refresh
 * and load more, in-flow rows inside an owner's ScrollView. The benchmark at the end counts mounts.
 */
import React from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const ScrollContext = (
  ScrollView as unknown as {
    Context: React.Context<{horizontal: boolean} | null>;
  }
).Context;
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {findByTestID, press} from '../../test/tree';
import {useRowPosition} from '../internal/composition';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {
  filledWindow,
  poolFor,
  rowAt,
  rowOffsets,
  rowWindow,
  slotOf,
} from './internal/window';
import {List, type ListHandle} from './List';
import {
  ChromeScrollProvider,
  createChromeScroll,
  useProvidedChromeScroll,
  type ChromeScroll,
} from '../platform/chromeScroll';
import {ListItem} from './ListItem';

const DATA = Array.from({length: 1200}, (_, index) => ({
  id: `r${index}`,
  title: `Row ${index}`,
}));
type Item = (typeof DATA)[number];

/** A row that counts how often it is mounted and how often it is given a new item. */
function counter() {
  const counts = {mounts: 0, updates: 0};
  function Row({title}: {title: string}): React.JSX.Element {
    React.useEffect(() => {
      counts.mounts += 1;
    }, []);
    React.useEffect(() => {
      counts.updates += 1;
    }, [title]);
    return <Text>{title}</Text>;
  }
  return {counts, Row};
}

/** A row with state of its own: a tap count. */
function Tapped({item}: {item: Item}): React.JSX.Element {
  const [taps, setTaps] = React.useState(0);
  return (
    <Pressable
      testID={`tap-${item.id}`}
      onPress={() => setTaps(value => value + 1)}>
      <Text>{`${item.title}: ${taps}`}</Text>
    </Pressable>
  );
}

const scrollView = (root: ReactTestInstance) => findByTestID(root, 'list');
const layoutList = (root: ReactTestInstance, height: number) =>
  act(() =>
    scrollView(root).props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height}},
    }),
  );
const scrollTo = (root: ReactTestInstance, y: number) =>
  act(() =>
    scrollView(root).props.onScroll({nativeEvent: {contentOffset: {x: 0, y}}}),
  );
/** The recycler's anchor view (maintainVisibleContentPosition's target): its top, or null when the list has none. */
const anchorView = (root: ReactTestInstance): {top: number} | null => {
  const found = root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.pointerEvents === 'none' &&
      ((StyleSheet.flatten(node.props.style) as {top?: number} | undefined)
        ?.top ?? 0) >=
        2 ** 20,
  );
  return found.length > 0
    ? {top: (StyleSheet.flatten(found[0]!.props.style) as {top: number}).top}
    : null;
};
/** True when the node sits in a parked slot (kept for reuse off screen at the parked offset, hidden from assistive technology; a row's own hidden text column is not one). */
const isParked = (node: ReactTestInstance | null): boolean => {
  for (let at: ReactTestInstance | null = node; at !== null; at = at.parent) {
    if (
      typeof at.type === 'string' &&
      at.props.accessibilityElementsHidden === true &&
      (StyleSheet.flatten(at.props.style) as {top?: number} | undefined)
        ?.top === -1e6
    ) {
      return true;
    }
  }
  return false;
};
/** The rows drawn live (parked slots excluded). */
const drawnTitles = (root: ReactTestInstance) =>
  root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.children === 'string' &&
        /^Row \d+$/.test(node.props.children) &&
        !isParked(node),
    )
    .map(node => Number(String(node.props.children).slice(4)));

describe('List data mode', () => {
  it('window arithmetic: offsets, the row at an offset, the window with overscan, slots, the pool and the filled window', () => {
    const offsets = rowOffsets([10, 20, 30, 40]);
    expect(Array.from(offsets)).toEqual([0, 10, 30, 60, 100]);
    expect([
      rowAt(offsets, 0),
      rowAt(offsets, 9.9),
      rowAt(offsets, 10),
      rowAt(offsets, 99),
      rowAt(offsets, 500),
    ]).toEqual([0, 0, 1, 3, 3]);
    expect(
      rowWindow(rowOffsets(new Array(100).fill(50)), 1000, 500, 1, 12),
    ).toEqual({first: 10, last: 40});
    expect(rowWindow(rowOffsets(new Array(100).fill(50)), 0, 0, 1, 12)).toEqual(
      {first: 0, last: 11},
    );
    expect(rowWindow(rowOffsets([]), 0, 500, 1, 12)).toEqual({
      first: 0,
      last: -1,
    });
    expect(filledWindow({first: 10, last: 40}, 32, 100)).toEqual({
      first: 10,
      last: 41,
    });
    expect(filledWindow({first: 80, last: 99}, 32, 100)).toEqual({
      first: 68,
      last: 99,
    });
    expect(filledWindow({first: 0, last: 4}, 32, 5)).toEqual({
      first: 0,
      last: 4,
    });
    const window = {first: 37, last: 60};
    const pool = poolFor(0, window);
    const slots = Array.from({length: window.last - window.first + 1}, (_, k) =>
      slotOf(window.first + k, pool),
    );
    expect(new Set(slots).size).toBe(slots.length);
    expect(poolFor(40, {first: 0, last: 9})).toBe(40);
  });

  it('draws only the rows near the viewport and follows the scroll; it is its own scroller (role list)', () => {
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA}
        itemHeight={50}
        renderItem={item => <Text>{item.title}</Text>}
      />,
    );
    expect(scrollView(tree.root).props.accessibilityRole).toBe('list');
    layoutList(tree.root, 500);
    // 500 pt viewport, the adaptive draw distance at rest (a viewport, at least 900 pt each way): rows 0–27.
    expect(drawnTitles(tree.root).sort((x, y) => x - y)).toEqual(
      Array.from({length: 28}, (_, k) => k),
    );
    scrollTo(tree.root, 5000);
    expect(Math.min(...drawnTitles(tree.root))).toBe(82);
    expect(Math.max(...drawnTitles(tree.root))).toBe(127);
    for (let y = 5000; y <= 1200 * 50; y += 100) {
      scrollTo(tree.root, y);
    }
    expect(Math.max(...drawnTitles(tree.root))).toBe(1199);
  });

  it('its ref scrolls and draws the rows at the target in the same render (no frame of undrawn rows), keeping an offset under the top inset', () => {
    const ref = React.createRef<ListHandle>();
    const tree = renderWithTheme(
      <List
        id="list"
        ref={ref}
        data={DATA}
        itemHeight={50}
        renderItem={item => <Text>{item.title}</Text>}
      />,
    );
    layoutList(tree.root, 500);
    // No scroll event follows: the rows at 20,000 are drawn by the jump itself.
    act(() => ref.current!.scrollToOffset({offset: 20000}));
    expect(drawnTitles(tree.root)).toEqual(
      expect.arrayContaining(Array.from({length: 10}, (_, k) => 400 + k)),
    );
    act(() => ref.current!.scrollToOffset({offset: -96}));
    expect(drawnTitles(tree.root)).toContain(0);
  });

  it('a jump from a parent layout effect in the render that changes the rows (a column change) draws the new rows at the new offset in that commit', () => {
    function Grid({
      rowHeight,
      target,
    }: {
      rowHeight: number;
      target: number;
    }): React.JSX.Element {
      const ref = React.useRef<ListHandle>(null);
      const rows = React.useMemo(
        () => DATA.map(item => ({...item, height: rowHeight})),
        [rowHeight],
      );
      React.useLayoutEffect(() => {
        if (target > 0) {
          ref.current?.scrollToOffset({offset: target});
        }
      }, [rows, target]);
      return (
        <List
          id="list"
          ref={ref}
          data={rows}
          keyOf={row => row.id}
          itemHeight={row => row.height}
          renderItem={row => <Text>{row.title}</Text>}
        />
      );
    }
    const tree = renderWithTheme(<Grid rowHeight={50} target={0} />);
    layoutList(tree.root, 500);
    // New rows (taller) and a jump past the old content's end (1,200 × 50 = 60,000): the handle sees the new offsets.
    act(() =>
      tree.update(themedElement(<Grid rowHeight={100} target={100000} />)),
    );
    expect(drawnTitles(tree.root)).toEqual(
      expect.arrayContaining(Array.from({length: 5}, (_, k) => 1000 + k)),
    );
  });

  it('scrollToIndex and scrollToEnd never go above the top; scrollToOffset keeps an offset above 0 on iOS only', () => {
    const mountWith = () => {
      const ref = React.createRef<ListHandle>();
      const sent: number[] = [];
      const capture = (node: unknown) => {
        if (node !== null && typeof node === 'object') {
          (node as {scrollTo: (to: {y: number}) => void}).scrollTo = to =>
            sent.push(to.y);
        }
      };
      const tree = renderWithTheme(
        <List
          id="list"
          ref={ref}
          data={DATA}
          itemHeight={50}
          renderItem={item => <Text>{item.title}</Text>}
          scrollProps={{ref: capture}}
        />,
      );
      layoutList(tree.root, 500);
      return {ref, sent};
    };
    const ios = jest.replaceProperty(
      Platform,
      'OS',
      'ios' as typeof Platform.OS,
    );
    try {
      const {ref, sent} = mountWith();
      act(() => ref.current!.scrollToIndex({index: 0, viewPosition: 1}));
      act(() => ref.current!.scrollToOffset({offset: -96}));
      expect(sent).toEqual([0, -96]);
    } finally {
      ios.restore();
    }
    const android = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    );
    try {
      const {ref, sent} = mountWith();
      act(() => ref.current!.scrollToOffset({offset: -96}));
      expect(sent).toEqual([0]);
    } finally {
      android.restore();
    }
  });

  it('on Android a jump past the end the native scroller has lands through the anchor view in the mount that draws its rows (a command would run before the mount items and stop at the old end); iOS sends it', () => {
    function Grid({
      rowHeight,
      target,
      capture,
    }: {
      rowHeight: number;
      target: number;
      capture: (node: unknown) => void;
    }): React.JSX.Element {
      const ref = React.useRef<ListHandle>(null);
      const rows = React.useMemo(
        () => DATA.map(item => ({...item, height: rowHeight})),
        [rowHeight],
      );
      React.useLayoutEffect(() => {
        if (target > 0) {
          ref.current?.scrollToOffset({offset: target});
        }
      }, [rows, target]);
      return (
        <List
          id="list"
          ref={ref}
          data={rows}
          keyOf={row => row.id}
          itemHeight={row => row.height}
          renderItem={row => <Text>{row.title}</Text>}
          scrollProps={{ref: capture}}
        />
      );
    }
    const run = (os: 'ios' | 'android') => {
      const platform = jest.replaceProperty(
        Platform,
        'OS',
        os as typeof Platform.OS,
      );
      try {
        const sent: number[] = [];
        const capture = (node: unknown) => {
          if (node !== null && typeof node === 'object') {
            (node as {scrollTo: (to: {y: number}) => void}).scrollTo = to =>
              sent.push(to.y);
          }
        };
        const tree = renderWithTheme(
          <Grid rowHeight={50} target={0} capture={capture} />,
        );
        layoutList(tree.root, 500);
        const contentSize = (height: number) =>
          act(() =>
            scrollView(tree.root).props.onContentSizeChange(390, height),
          );
        const nativeScroll = (y: number, height: number) =>
          act(() =>
            scrollView(tree.root).props.onScroll({
              nativeEvent: {
                contentOffset: {x: 0, y},
                contentSize: {width: 390, height},
              },
            }),
          );
        contentSize(60000);
        scrollTo(tree.root, 20000);
        const anchorTop = () => anchorView(tree.root)?.top;
        const before = anchorTop();
        // Taller rows (a grid that drops columns) and a jump past the old end (60,000 − 500), from 20,000.
        act(() =>
          tree.update(
            themedElement(
              <Grid rowHeight={100} target={100000} capture={capture} />,
            ),
          ),
        );
        expect(drawnTitles(tree.root)).toEqual(
          expect.arrayContaining(Array.from({length: 5}, (_, k) => 1000 + k)),
        );
        if (os === 'android') {
          expect(sent).toEqual([]);
          expect(anchorTop()).toBe((before ?? 0) + 80000);
          // An event from before that mount (the native content still 60,000) leaves the target rows drawn.
          nativeScroll(20000, 60000);
          expect(drawnTitles(tree.root)).toEqual(
            expect.arrayContaining(Array.from({length: 5}, (_, k) => 1000 + k)),
          );
          contentSize(120000);
          nativeScroll(100000, 120000);
          act(() => jest.runOnlyPendingTimers());
          expect(sent).toEqual([]);
        } else {
          expect(anchorTop()).toBeUndefined();
          contentSize(120000);
          act(() => jest.runOnlyPendingTimers());
        }
        // A jump the native scroller can already reach: on Android it lands through the anchor view too (a command can
        // run frames before the mount that draws its rows), on iOS it is sent.
        const settled = anchorTop();
        act(() =>
          tree.update(
            themedElement(
              <Grid rowHeight={100} target={50000} capture={capture} />,
            ),
          ),
        );
        if (os === 'android') {
          expect(anchorTop()).toBe((settled ?? 0) - 50000);
          expect(sent).toEqual([]);
          nativeScroll(50000, 120000);
          act(() => jest.runOnlyPendingTimers());
          expect(sent).toEqual([]);
          // No scroll event shows a jump landed (the native side did not move): sent once, well after the mount.
          act(() =>
            tree.update(
              themedElement(
                <Grid rowHeight={200} target={200000} capture={capture} />,
              ),
            ),
          );
          contentSize(240000);
          expect(sent).toEqual([]);
          act(() => jest.runOnlyPendingTimers());
          expect(sent).toEqual([200000]);
          // The scroller stopped elsewhere after the mount (it had moved on): sent once from there, nothing more.
          act(() =>
            tree.update(
              themedElement(
                <Grid rowHeight={300} target={300000} capture={capture} />,
              ),
            ),
          );
          contentSize(360000);
          nativeScroll(299000, 360000);
          act(() => jest.runOnlyPendingTimers());
          nativeScroll(300000, 360000);
          expect(sent).toEqual([200000, 300000]);
        } else {
          expect(anchorTop()).toBe(settled);
        }
        return sent;
      } finally {
        platform.restore();
      }
    };
    expect(run('android')).toEqual([200000, 300000]);
    expect(run('ios')).toEqual([100000, 50000]);
  });

  it("on Android a jump in the render after a content shrink (a grid gaining columns, deep in it) keeps the target rows drawn through the native clamp's scroll event, which reaches JavaScript after the jump; a jump no event shows landed is sent once more", () => {
    function Grid({
      rowHeight,
      target,
      capture,
    }: {
      rowHeight: number;
      target: number;
      capture: (node: unknown) => void;
    }): React.JSX.Element {
      const ref = React.useRef<ListHandle>(null);
      const rows = React.useMemo(
        () => DATA.map(item => ({...item, height: rowHeight})),
        [rowHeight],
      );
      React.useLayoutEffect(() => {
        if (target > 0) {
          ref.current?.scrollToOffset({offset: target});
        }
      }, [rows, target]);
      return (
        <List
          id="list"
          ref={ref}
          data={rows}
          keyOf={row => row.id}
          itemHeight={row => row.height}
          renderItem={row => <Text>{row.title}</Text>}
          scrollProps={{ref: capture}}
        />
      );
    }
    const android = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    );
    try {
      const sent: number[] = [];
      const capture = (node: unknown) => {
        if (node !== null && typeof node === 'object') {
          (node as {scrollTo: (to: {y: number}) => void}).scrollTo = to =>
            sent.push(to.y);
        }
      };
      const tree = renderWithTheme(
        <Grid rowHeight={100} target={0} capture={capture} />,
      );
      layoutList(tree.root, 500);
      act(() => scrollView(tree.root).props.onContentSizeChange(390, 120000));
      scrollTo(tree.root, 110000);
      // The rows halve (120,000 → 60,000) and the jump goes to 30,000, which the native content still reaches: a command.
      act(() =>
        tree.update(
          themedElement(
            <Grid rowHeight={50} target={30000} capture={capture} />,
          ),
        ),
      );
      expect(sent).toEqual([30000]);
      const target = Array.from({length: 5}, (_, k) => 600 + k);
      expect(drawnTitles(tree.root)).toEqual(expect.arrayContaining(target));
      // The clamp to the new end (59,500) is reported after the jump: the target rows stay drawn.
      scrollTo(tree.root, 59500);
      expect(drawnTitles(tree.root)).toEqual(expect.arrayContaining(target));
      expect(drawnTitles(tree.root)).not.toContain(1190);
      // At the target the jump ends and the window follows the scroll again.
      scrollTo(tree.root, 30000);
      scrollTo(tree.root, 40000);
      expect(drawnTitles(tree.root)).toEqual(
        expect.arrayContaining(Array.from({length: 5}, (_, k) => 800 + k)),
      );
      act(() => jest.runOnlyPendingTimers());
      expect(sent).toEqual([30000]);
      // With no shrink to report, a jump inside the native content lands through the anchor view in the mount that
      // draws its rows; an event from before that mount leaves the rows drawn; no event at the target: sent once.
      const anchorBefore = anchorView(tree.root)?.top ?? 0;
      act(() =>
        tree.update(
          themedElement(
            <Grid rowHeight={50} target={10000} capture={capture} />,
          ),
        ),
      );
      expect(sent).toEqual([30000]);
      expect(anchorView(tree.root)?.top).toBe(anchorBefore - 30000);
      const near = Array.from({length: 5}, (_, k) => 200 + k);
      expect(drawnTitles(tree.root)).toEqual(expect.arrayContaining(near));
      scrollTo(tree.root, 40000);
      expect(drawnTitles(tree.root)).toEqual(expect.arrayContaining(near));
      expect(sent).toEqual([30000]);
      act(() => jest.runOnlyPendingTimers());
      expect(sent).toEqual([30000, 10000]);
    } finally {
      android.restore();
    }
  });

  it("on Android the anchor view and the scroller's maintainVisibleContentPosition come with a scroll handle only (exact heights, no handle: neither)", () => {
    const android = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    );
    try {
      const plain = renderWithTheme(
        <List
          id="list"
          data={DATA}
          itemHeight={50}
          renderItem={item => <Text>{item.title}</Text>}
        />,
      );
      expect(anchorView(plain.root)).toBeNull();
      expect(
        scrollView(plain.root).props.maintainVisibleContentPosition,
      ).toBeUndefined();
      const ref = React.createRef<ListHandle>();
      const handled = renderWithTheme(
        <List
          id="list"
          ref={ref}
          data={DATA}
          itemHeight={50}
          renderItem={item => <Text>{item.title}</Text>}
        />,
      );
      layoutList(handled.root, 500);
      const top = anchorView(handled.root)?.top;
      expect(
        scrollView(handled.root).props.maintainVisibleContentPosition,
      ).toEqual({minIndexForVisible: 0});
      // Scrolling and recycling never move it.
      for (let y = 0; y <= 20000; y += 1000) {
        scrollTo(handled.root, y);
      }
      expect(anchorView(handled.root)?.top).toBe(top);
    } finally {
      android.restore();
    }
  });

  it('content that shrinks far under the offset (a grid gaining columns, no jump) draws the rows at the new end in that render and sends the scroller there; a small overshoot (a rest under a bottom inset) stays', () => {
    const sent: number[] = [];
    const capture = (node: unknown) => {
      if (node !== null && typeof node === 'object') {
        (node as {scrollTo: (to: {y: number}) => void}).scrollTo = to =>
          sent.push(to.y);
      }
    };
    const view = (count: number) => (
      <List
        id="list"
        data={DATA.slice(0, count)}
        itemHeight={50}
        renderItem={item => <Text>{item.title}</Text>}
        scrollProps={{ref: capture}}
      />
    );
    const tree = renderWithTheme(view(1200));
    layoutList(tree.root, 500);
    // Resting 100 pt past the end (as under a bottom bar's inset): one row less leaves 150 pt past the end, kept.
    scrollTo(tree.root, 59600);
    act(() => tree.update(themedElement(view(1199))));
    expect(sent).toEqual([]);
    // Deep in the list, the content drops to 100 rows (5,000 pt): the last rows are drawn at once, the scroller follows.
    scrollTo(tree.root, 40000);
    act(() => tree.update(themedElement(view(100))));
    expect(sent).toEqual([4500]);
    expect(drawnTitles(tree.root)).toEqual(
      expect.arrayContaining(Array.from({length: 10}, (_, k) => 90 + k)),
    );
    // A scroll past the end with the content unchanged (a bounce) is never moved.
    scrollTo(tree.root, 5200);
    act(() => tree.update(themedElement(view(100))));
    expect(sent).toEqual([4500]);
  });

  it('on Android a far shrink draws the rows at the new end in that render and leaves the scroll to the native clamp', () => {
    const android = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    );
    try {
      const sent: number[] = [];
      const capture = (node: unknown) => {
        if (node !== null && typeof node === 'object') {
          (node as {scrollTo: (to: {y: number}) => void}).scrollTo = to =>
            sent.push(to.y);
        }
      };
      const view = (count: number) => (
        <List
          id="list"
          data={DATA.slice(0, count)}
          itemHeight={50}
          renderItem={item => <Text>{item.title}</Text>}
          scrollProps={{ref: capture}}
        />
      );
      const tree = renderWithTheme(view(1200));
      layoutList(tree.root, 500);
      scrollTo(tree.root, 40000);
      act(() => tree.update(themedElement(view(100))));
      expect(sent).toEqual([]);
      expect(drawnTitles(tree.root)).toEqual(
        expect.arrayContaining(Array.from({length: 10}, (_, k) => 90 + k)),
      );
    } finally {
      android.restore();
    }
  });

  it('Android draws further ahead at rest (its first window tick lands later: a fast fling from rest outran 900 pt): 1,200 pt each way', () => {
    const android = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    );
    try {
      const tree = renderWithTheme(
        <List
          id="list"
          data={DATA}
          itemHeight={50}
          renderItem={item => <Text>{item.title}</Text>}
        />,
      );
      layoutList(tree.root, 500);
      // 500 pt viewport + 1,200 pt ahead at rest: rows 0–33 (iOS: 0–27, the 900 pt floor).
      expect(drawnTitles(tree.root).sort((x, y) => x - y)).toEqual(
        Array.from({length: 34}, (_, k) => k),
      );
    } finally {
      android.restore();
    }
  });

  it("its own scroller opts into Android nested scrolling (a drag on the rows inside a page's ScrollView scrolls the List); iOS gets no prop", () => {
    const draw = () =>
      renderWithTheme(
        <List
          id="list"
          data={DATA}
          itemHeight={56}
          renderItem={item => <Text>{item.title}</Text>}
        />,
      );
    const android = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    );
    try {
      expect(scrollView(draw().root).props.nestedScrollEnabled).toBe(true);
      // An insetGrouped List wraps its rows in a card: the scroller inside still opts in.
      const grouped = renderWithTheme(
        <List
          id="list"
          variant="insetGrouped"
          header="Files"
          footer="End"
          data={DATA}
          itemHeight={56}
          renderItem={item => <Text>{item.title}</Text>}
        />,
      );
      const scroller = grouped.root.findAll(
        node => node.type === ('RCTScrollView' as unknown as typeof node.type),
      );
      expect(scroller).toHaveLength(1);
      expect(scroller[0]!.props.nestedScrollEnabled).toBe(true);
    } finally {
      android.restore();
    }
    const ios = jest.replaceProperty(
      Platform,
      'OS',
      'ios' as typeof Platform.OS,
    );
    try {
      expect(scrollView(draw().root).props.nestedScrollEnabled).toBeUndefined();
    } finally {
      ios.restore();
    }
  });

  it("review: a row's own state belongs to its item — a tap count on row 1 does not show on the row that takes its slot", () => {
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA}
        itemHeight={50}
        keyOf={item => item.id}
        renderItem={item => <Tapped item={item} />}
      />,
    );
    layoutList(tree.root, 500);
    press(findByTestID(tree.root, 'tap-r1'));
    press(findByTestID(tree.root, 'tap-r1'));
    const words = (id: string) =>
      findByTestID(tree.root, id).findAll(
        node => typeof node.props.children === 'string',
      )[0]!.props.children;
    expect(words('tap-r1')).toBe('Row 1: 2');
    // Scroll until row 1's slot holds another row.
    for (let y = 100; y <= 3600; y += 100) {
      scrollTo(tree.root, y);
    }
    expect(words('tap-r73')).toBe('Row 73: 0');
    // Without keyOf the index keys the row: the same holds.
    const byIndex = renderWithTheme(
      <List
        id="list"
        data={DATA}
        itemHeight={50}
        renderItem={item => <Tapped item={item} />}
      />,
    );
    layoutList(byIndex.root, 500);
    press(findByTestID(byIndex.root, 'tap-r1'));
    for (let y = 100; y <= 3600; y += 100) {
      scrollTo(byIndex.root, y);
    }
    expect(
      findByTestID(byIndex.root, 'tap-r73').findAll(
        node => typeof node.props.children === 'string',
      )[0]!.props.children,
    ).toBe('Row 73: 0');
  });

  it('hasRowReuse keeps row components across items (no new mounts after the pool fills; props change instead)', () => {
    const {counts, Row} = counter();
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA}
        itemHeight={50}
        hasRowReuse
        renderItem={item => <Row title={item.title} />}
      />,
    );
    layoutList(tree.root, 500);
    scrollTo(tree.root, 5000);
    const filled = counts.mounts;
    for (let y = 5000; y <= 1200 * 50; y += 100) {
      scrollTo(tree.root, y);
    }
    expect(counts.mounts).toBe(filled);
    // The moving window's rows (500 pt + up to 1,500 pt ahead + the rows kept behind) plus the parked pool.
    expect(counts.mounts).toBeLessThanOrEqual(70);
    expect(counts.updates).toBeGreaterThan(1100);
  });

  it('a row keeps its component while it stays in the window', () => {
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA}
        itemHeight={50}
        renderItem={item => <Text testID={`t-${item.id}`}>{item.title}</Text>}
      />,
    );
    layoutList(tree.root, 500);
    const before = findByTestID(tree.root, 't-r10');
    scrollTo(tree.root, 300);
    expect(findByTestID(tree.root, 't-r10')).toBe(before);
  });

  it('measures rows without an exact height, and the rows below move to the measured offsets', () => {
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA.slice(0, 50)}
        estimatedItemHeight={40}
        renderItem={item => <Text>{item.title}</Text>}
      />,
    );
    layoutList(tree.root, 400);
    const slotOfRow = (row: number) =>
      tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function' &&
            node.findAll(inner => inner.props.children === `Row ${row}`)
              .length > 0,
        )
        .at(-1)!;
    const topOf = (row: number) => flattenedStyle(slotOfRow(row)).top;
    expect(topOf(1)).toBe(40);
    act(() =>
      slotOfRow(0).props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 72}},
      }),
    );
    act(() => jest.runOnlyPendingTimers());
    expect(topOf(1)).toBe(72);
    // A row not measured yet sits at the measured rows' mean height (72), not the 40 pt estimate.
    expect(topOf(2)).toBe(144);
  });

  it("rows read List's look: ListItem rows draw the same dividers from data as from children", () => {
    const hairlines = (root: ReactTestInstance) =>
      root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).height === neutralTheme.light.size.borderWidth,
      ).length;
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA.slice(0, 5)}
        hasDividers
        itemHeight={56}
        renderItem={item => <ListItem label={item.title} />}
      />,
    );
    layoutList(tree.root, 400);
    const children = renderWithTheme(
      <List hasDividers>
        {DATA.slice(0, 5).map(item => (
          <ListItem key={item.id} label={item.title} />
        ))}
      </List>,
    );
    expect(hairlines(tree.root)).toBe(hairlines(children.root));
    expect(hairlines(tree.root)).toBeGreaterThan(0);
  });

  it('a grid: numColumns items per row, the last row partly filled', () => {
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA.slice(0, 7)}
        numColumns={3}
        itemHeight={100}
        renderItem={item => <Text>{item.title}</Text>}
      />,
    );
    layoutList(tree.root, 600);
    expect(drawnTitles(tree.root).sort((x, y) => x - y)).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
  });

  it('pull to refresh and load more (once per data length)', () => {
    const onRefresh = jest.fn();
    const onEndReached = jest.fn();
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA.slice(0, 30)}
        itemHeight={50}
        onRefresh={onRefresh}
        isRefreshing
        onEndReached={onEndReached}
        renderItem={item => <Text>{item.title}</Text>}
      />,
    );
    expect(scrollView(tree.root).props.refreshControl.props.refreshing).toBe(
      true,
    );
    layoutList(tree.root, 500);
    expect(onEndReached).not.toHaveBeenCalled();
    scrollTo(tree.root, 1000);
    expect(onEndReached).toHaveBeenCalledTimes(1);
    scrollTo(tree.root, 1000 - 50);
    expect(onEndReached).toHaveBeenCalledTimes(1);
  });

  it("inside an owner's ScrollView the items are drawn in flow (every row, no own scroller)", () => {
    // React Native sets ScrollView.Context for every ScrollView; the test renderer's mock does not, so it is provided here.
    const tree = renderWithTheme(
      <ScrollContext.Provider value={{horizontal: false}}>
        <List
          id="list"
          data={DATA.slice(0, 40)}
          renderItem={item => <Text>{item.title}</Text>}
        />
      </ScrollContext.Provider>,
    );
    expect(drawnTitles(tree.root).length).toBe(40);
    expect(findByTestID(tree.root, 'list').props.onScroll).toBeUndefined();
  });

  it("a grid inside an owner's ScrollView keeps its columns: wrapping cells, numColumns to a row, each at its item's position", () => {
    const seen: Array<{index: number; count: number} | null> = [];
    function Cell({title}: {title: string}): React.JSX.Element {
      seen.push(useRowPosition());
      return <Text>{title}</Text>;
    }
    const tree = renderWithTheme(
      <ScrollContext.Provider value={{horizontal: false}}>
        <List
          id="list"
          data={DATA.slice(0, 7)}
          numColumns={3}
          renderItem={item => <Cell title={item.title} />}
        />
      </ScrollContext.Provider>,
    );
    expect(drawnTitles(tree.root)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    // One wrapping row of cells, each a third of the width.
    const wrap = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).flexWrap === 'wrap',
    )[0]!;
    const cells = wrap.children.filter(
      (child): child is ReactTestInstance => typeof child !== 'string',
    );
    expect(cells.length).toBe(7);
    expect(
      cells.every(cell => flattenedStyle(cell).width === `${100 / 3}%`),
    ).toBe(true);
    expect(seen.map(position => position?.index)).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
    expect(seen.every(position => position?.count === 7)).toBe(true);
  });

  it("review: a grid in flow keys its rows and cells by the items' keys, so a cell's own state stays with its item when the data changes", () => {
    const items = DATA.slice(0, 6);
    const grid = (data: ReadonlyArray<Item>) => (
      <ScrollContext.Provider value={{horizontal: false}}>
        <List
          id="list"
          data={data}
          numColumns={3}
          keyOf={item => item.id}
          renderItem={item => <Tapped item={item} />}
        />
      </ScrollContext.Provider>
    );
    const tree = renderWithTheme(grid(items));
    press(findByTestID(tree.root, 'tap-r4'));
    const words = (id: string) =>
      findByTestID(tree.root, id).findAll(
        node => typeof node.props.children === 'string',
      )[0]!.props.children;
    expect(words('tap-r4')).toBe('Row 4: 1');
    // Remove the first item: every item moves one cell back (row 4 into the first row).
    act(() => tree.update(themedElement(grid(items.slice(1)))));
    expect(words('tap-r4')).toBe('Row 4: 1');
    expect(words('tap-r3')).toBe('Row 3: 0');
  });

  it('benchmark: scrolling 1,200 rows keeps a bounded set of rows mounted; with row reuse it mounts only the pool', () => {
    const live = {now: 0, peak: 0};
    function Live({title}: {title: string}): React.JSX.Element {
      React.useEffect(() => {
        live.now += 1;
        live.peak = Math.max(live.peak, live.now);
        return () => {
          live.now -= 1;
        };
      }, []);
      return <Text>{title}</Text>;
    }
    const tree = renderWithTheme(
      <List
        id="list"
        data={DATA}
        itemHeight={56}
        renderItem={item => <Live title={item.title} />}
      />,
    );
    layoutList(tree.root, 800);
    for (let y = 0; y <= 1200 * 56; y += 400) {
      scrollTo(tree.root, y);
    }
    expect(live.peak).toBeLessThan(60);
    const reuse = counter();
    const reused = renderWithTheme(
      <List
        id="list"
        data={DATA}
        itemHeight={56}
        hasRowReuse
        renderItem={item => <reuse.Row title={item.title} />}
      />,
    );
    layoutList(reused.root, 800);
    for (let y = 0; y <= 1200 * 56; y += 400) {
      scrollTo(reused.root, y);
    }
    const all = counter();
    renderWithTheme(
      <View>
        {DATA.map(item => (
          <all.Row key={item.id} title={item.title} />
        ))}
      </View>,
    );
    expect(all.counts.mounts).toBe(1200);
    expect(reuse.counts.mounts).toBeLessThan(60);
    if (process.env.RECYCLE_BENCH) {
      console.log(
        JSON.stringify({
          resetPeakMounted: live.peak,
          reuseMounts: reuse.counts.mounts,
          allMounts: all.counts.mounts,
        }),
      );
    }
  });
});

describe("List.scrollProps (a screen's scroll props on a data-mode List that owns its scroller)", () => {
  const rows = DATA.slice(0, 300);
  const row = (item: Item) => <Text>{item.title}</Text>;
  /** The List's own chrome scroll source: the provider it puts around its scroller. */
  const ownSource = (root: ReactTestInstance) =>
    root.findAllByType(ChromeScrollProvider).pop()!.props
      .source as ChromeScroll;
  /** The absolutely placed slot that holds row `n`. */
  const slotTop = (root: ReactTestInstance, n: number) => {
    let at: ReactTestInstance | null = root.find(
      node =>
        typeof node.type === 'string' && node.props.children === `Row ${n}`,
    );
    while (
      at !== null &&
      !(
        typeof at.type === 'string' &&
        flattenedStyle(at).position === 'absolute'
      )
    ) {
      at = at.parent;
    }
    return flattenedStyle(at!);
  };

  it("reaches the recycler's ScrollView: insets and behaviour pass through; ref, onLayout and onContentSizeChange compose with the List's chrome scroll source; onScroll composes with the window", () => {
    const ref = jest.fn();
    const onScroll = jest.fn();
    const onLayout = jest.fn();
    const onContentSizeChange = jest.fn();
    const tree = renderWithTheme(
      <List
        id="list"
        data={rows}
        itemHeight={50}
        renderItem={row}
        scrollProps={{
          nativeID: 'screen-target',
          contentInsetAdjustmentBehavior: 'automatic',
          contentInset: {bottom: 83},
          scrollIndicatorInsets: {top: 52, bottom: 83},
          keyboardDismissMode: 'on-drag',
          keyboardShouldPersistTaps: 'always',
          scrollToOverflowEnabled: true,
          ref,
          onScroll,
          onLayout,
          onContentSizeChange,
        }}
      />,
    );
    const scroller = scrollView(tree.root);
    expect(scroller.props).toMatchObject({
      nativeID: 'screen-target',
      testID: 'list',
      accessibilityRole: 'list',
      contentInsetAdjustmentBehavior: 'automatic',
      contentInset: {bottom: 83},
      scrollIndicatorInsets: {top: 52, bottom: 83},
      keyboardDismissMode: 'on-drag',
      keyboardShouldPersistTaps: 'always',
      scrollToOverflowEnabled: true,
    });
    expect(ref).toHaveBeenCalled();
    expect(ref.mock.calls[0]![0]).not.toBeNull();
    const source = ownSource(tree.root);
    expect(source.isFed()).toBe(true);
    layoutList(tree.root, 700);
    act(() => scroller.props.onContentSizeChange(390, 15000));
    expect(onLayout).toHaveBeenCalledTimes(1);
    expect(onContentSizeChange).toHaveBeenCalledWith(390, 15000);
    expect(source.getViewport()).toMatchObject({
      height: 700,
      contentHeight: 15000,
    });
    scrollTo(tree.root, 5000);
    expect(onScroll).toHaveBeenCalledTimes(1);
    expect(drawnTitles(tree.root)).toContain(110);
    // Without scrollProps the List keeps its own defaults (keyboard taps handled, its id as the nativeID).
    const plain = scrollView(
      renderWithTheme(
        <List id="list" data={rows} itemHeight={50} renderItem={row} />,
      ).root,
    );
    expect(plain.props).toMatchObject({
      nativeID: 'list',
      keyboardShouldPersistTaps: 'handled',
      accessibilityRole: 'list',
    });
  });

  it('the useScreenScrollProps shape fits: its content padding puts the first row below drawn top chrome and the last row above a drawn tab bar', () => {
    const tree = renderWithTheme(
      <List
        id="list"
        data={rows}
        itemHeight={50}
        header={<Text>Header</Text>}
        renderItem={row}
        scrollProps={{
          contentContainerStyle: {
            paddingTop: 116,
            paddingBottom: 83,
            paddingLeft: 44,
            paddingRight: 44,
          },
        }}
      />,
    );
    layoutList(tree.root, 700);
    expect(slotTop(tree.root, 0)).toMatchObject({
      top: 116,
      left: 44,
      right: 44,
    });
    expect(slotTop(tree.root, 2)).toMatchObject({top: 116 + 100});
    const content = StyleSheet.flatten(
      scrollView(tree.root).props.contentContainerStyle,
    ) as {height: number; paddingTop?: number};
    expect(content.height).toBe(116 + 300 * 50 + 83);
    expect(content.paddingTop).toBeUndefined();
  });

  it("merges with the List's defaults: the List's onRefresh, role and Android nested scrolling win; a screen refreshControl applies otherwise", () => {
    const screenRefresh = (
      <RefreshControl refreshing={false} onRefresh={() => undefined} />
    );
    const withOwn = renderWithTheme(
      <List
        id="list"
        data={rows}
        itemHeight={50}
        renderItem={row}
        onRefresh={() => undefined}
        isRefreshing
        scrollProps={{refreshControl: screenRefresh, accessibilityRole: 'none'}}
      />,
    );
    expect(scrollView(withOwn.root).props.refreshControl.props.refreshing).toBe(
      true,
    );
    expect(scrollView(withOwn.root).props.accessibilityRole).toBe('list');
    const screenOnly = renderWithTheme(
      <List
        id="list"
        data={rows}
        itemHeight={50}
        renderItem={row}
        scrollProps={{refreshControl: screenRefresh}}
      />,
    );
    expect(scrollView(screenOnly.root).props.refreshControl).toBe(
      screenRefresh,
    );
    const android = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    );
    try {
      const tree = renderWithTheme(
        <List
          id="list"
          data={rows}
          itemHeight={50}
          renderItem={row}
          scrollProps={{nestedScrollEnabled: false}}
        />,
      );
      expect(scrollView(tree.root).props.nestedScrollEnabled).toBe(true);
    } finally {
      android.restore();
    }
  });

  it("provides its scroller as the chrome scroll source of what it holds (its header windows against the List's scroll, not the screen's)", () => {
    const screen = createChromeScroll();
    let seen: ChromeScroll | null = null;
    function Probe(): React.JSX.Element {
      seen = useProvidedChromeScroll();
      return <Text>probe</Text>;
    }
    const tree = renderWithTheme(
      <ChromeScrollProvider source={screen}>
        <List
          id="list"
          data={rows}
          itemHeight={50}
          header={<Probe />}
          renderItem={row}
          scrollProps={{onScroll: jest.fn()}}
        />
      </ChromeScrollProvider>,
    );
    expect(seen).not.toBeNull();
    expect(seen).not.toBe(screen);
    expect(seen).toBe(ownSource(tree.root));
    expect(seen!.isFed()).toBe(true);
  });

  it("is ignored when the List flows inside a parent's scroll (that scroller takes the screen's props)", () => {
    const ref = jest.fn();
    const onScroll = jest.fn();
    const tree = renderWithTheme(
      <ScrollContext.Provider value={{horizontal: false}}>
        <List
          id="list"
          data={rows.slice(0, 20)}
          renderItem={row}
          scrollProps={{
            ref,
            onScroll,
            contentContainerStyle: {paddingTop: 116},
            nativeID: 'screen-target',
          }}
        />
      </ScrollContext.Provider>,
    );
    expect(drawnTitles(tree.root).length).toBe(20);
    expect(tree.root.findAllByType(ScrollView)).toHaveLength(0);
    expect(
      tree.root.findAll(node => node.props.nativeID === 'screen-target'),
    ).toHaveLength(0);
    expect(ref).not.toHaveBeenCalled();
  });
});
