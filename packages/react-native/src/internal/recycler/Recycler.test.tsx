// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The internal recycling engine: its arithmetic (offsets, windows, the adaptive draw distance, sticky pins), the slot
 * pool (a row keeps its slot, rows that enter reuse slots of their type, parked slots are capped) and the component —
 * a one-row data change draws one row, a data change draws the visible rows first and the off-screen ones a frame
 * later, scrolling inside the window renders nothing, slots are drawn in row order with parked ones hidden from
 * assistive technology, scrollToIndex makes the target live in the same render that scrolls, an end-anchored list opens
 * at its end, and the sticky row that owns the top stays mounted and pins through a native-driver interpolation.
 */
import React from 'react';
import {Animated, Platform, ScrollView, StyleSheet, Text} from 'react-native';

const StyleSheetFlatten = (style: unknown) =>
  StyleSheet.flatten(style as never) as {top?: number};
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  drawDistance,
  keepDistance,
  keepDrawn,
  limitGrowth,
  prefixOffsets,
  rowAtOffset,
  rowsBetween,
  screenReaderDistance,
  stickyAt,
  stickyRange,
} from './geometry';
import {InertView} from '../../../platform/src/focus/InertView';
import {Pressable} from '../../platform/Pressable';
import {SlotPool} from './pool';
import {splitContentPadding} from './contentPadding';
import {Recycler, type RecyclerHandle, type RecyclerProps} from './Recycler';

type Item = {id: string; title: string; done: boolean};
const items = (count: number): Item[] =>
  Array.from({length: count}, (_, index) => ({
    id: `r${index}`,
    title: `Row ${index}`,
    done: false,
  }));

function mount<T>(
  props: RecyclerProps<T>,
  ref?: React.Ref<RecyclerHandle>,
): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <Recycler<T> {...props} {...(ref !== undefined ? {ref} : null)} />,
    );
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
        layoutMeasurement: {width: 390, height: 500},
      },
    }),
  );
const isParked = (node: ReactTestInstance | null): boolean => {
  for (let at: ReactTestInstance | null = node; at !== null; at = at.parent) {
    if (
      typeof at.type === 'string' &&
      at.props.accessibilityElementsHidden === true
    ) {
      return true;
    }
  }
  return false;
};
const texts = (tree: ReactTestRenderer, live = true) =>
  tree.root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.children === 'string' &&
        /^(✓ |○ )?Row \d+$/.test(node.props.children) &&
        isParked(node) !== live,
    )
    .map(node => String(node.props.children));
const rowNumbers = (tree: ReactTestRenderer) =>
  texts(tree).map(text => Number(text.replace(/^\D+/, '')));

describe('recycler geometry', () => {
  it('offsets, the row at an offset and the rows between two offsets', () => {
    const offsets = prefixOffsets(4, row => [10, 20, 30, 40][row]!);
    expect(Array.from(offsets)).toEqual([0, 10, 30, 60, 100]);
    expect([
      rowAtOffset(offsets, 0),
      rowAtOffset(offsets, 9.9),
      rowAtOffset(offsets, 10),
      rowAtOffset(offsets, 500),
    ]).toEqual([0, 0, 1, 3]);
    expect(rowsBetween(offsets, 10, 60)).toEqual({first: 1, last: 2});
    expect(rowsBetween(offsets, 0, 0)).toEqual({first: 0, last: -1});
  });

  it('the draw distance: fixed each way; adaptive a viewport each way at rest (at least 900 pt) and leaning ahead while moving', () => {
    expect(drawDistance(500, 0, {fixedViewports: 1})).toEqual({
      before: 500,
      after: 500,
    });
    // A viewport each way at rest: a full-screen list draws more than a short one.
    expect(drawDistance(2000, 0)).toEqual({before: 2000, after: 2000});
    // At least 900 pt each way (a short list's viewport is less than a fling from rest outruns); a platform whose window
    // ticks land later passes its own floor (List on Android: 1,200 pt).
    expect(drawDistance(500, 0)).toEqual({before: 900, after: 900});
    expect(drawDistance(874, 0)).toEqual({before: 900, after: 900});
    expect(drawDistance(500, 0, {restMinPoints: 1200})).toEqual({
      before: 1200,
      after: 1200,
    });
    expect(drawDistance(500, 0, {restMinPoints: 0})).toEqual({
      before: 500,
      after: 500,
    });
    expect(
      drawDistance(500, 0, {restMinPoints: 0, restViewports: 0.3}),
    ).toEqual({before: 150, after: 150});
    // Moving: 0.25 s of travel ahead (never less than the rest distance), half the rest distance behind.
    expect(drawDistance(500, 2400)).toEqual({before: 450, after: 900});
    expect(drawDistance(500, -2400)).toEqual({before: 900, after: 450});
    expect(drawDistance(874, 7000)).toEqual({before: 450, after: 1748});
    // Capped at two viewports ahead, but never under the rest distance (a 300 pt list: 900, not 600).
    expect(drawDistance(500, 100000).after).toBe(1000);
    expect(drawDistance(300, 100000).after).toBe(900);
    expect(
      drawDistance(500, 100000, {
        restMinPoints: 1200,
        leadSeconds: 0.35,
        maxAheadViewports: 3,
      }).after,
    ).toBe(1500);
    // Growth per render capped (shrinking is immediate).
    expect(
      limitGrowth({before: 150, after: 150}, {before: 75, after: 600}, 125),
    ).toEqual({before: 75, after: 275});
    expect(limitGrowth(null, {before: 75, after: 600}, 125)).toEqual({
      before: 75,
      after: 600,
    });
  });

  it('scales with the viewport: the rows drawn at rest cover a fling from rest until its first window tick lands', () => {
    // Model of a first tick: it lands 3 frames after its scroll event plus a frame per 8 rows it draws (the rows from the
    // rest distance out to the lead; 60 pt rows), while the fling moves at the velocity clamp (8,000 pt/s). A short
    // list, a full-screen phone list and a tablet list.
    const uncovered = (
      viewport: number,
      policy?: Parameters<typeof drawDistance>[2],
    ) => {
      const rest = drawDistance(viewport, 0, policy).after;
      const lead = drawDistance(viewport, 8000, policy).after;
      const landsAfter = (3 + Math.ceil((lead - rest) / 60) / 8) / 60;
      return Math.max(0, 8000 * landsAfter - rest);
    };
    expect([384, 874, 1366].map(viewport => uncovered(viewport))).toEqual([
      0, 0, 0,
    ]);
    // The previous rule (0.3 viewport / 360 pt at rest, 0.25 s / 2 viewports ahead) left the full-screen list's leading
    // edge undrawn when its first tick landed (iOS 26.2: empty bands of up to 333 pt on fast flings from rest).
    expect(
      uncovered(874, {
        restViewports: 0.3,
        restMinPoints: 360,
        leadSeconds: 0.25,
        maxAheadViewports: 2,
      }),
    ).toBeGreaterThan(300);
  });

  it('screen reader running: never less than the rest distance on either side, whatever the velocity (the lead still grows ahead)', () => {
    expect(screenReaderDistance(drawDistance(500, 2400), 500)).toEqual({
      before: 900,
      after: 900,
    });
    expect(screenReaderDistance(drawDistance(500, -7000), 500)).toEqual({
      before: 1000,
      after: 900,
    });
    expect(
      screenReaderDistance(
        drawDistance(914, 3000, {
          restMinPoints: 1200,
          leadSeconds: 0.35,
          maxAheadViewports: 3,
        }),
        914,
        {restMinPoints: 1200, leadSeconds: 0.35, maxAheadViewports: 3},
      ),
    ).toEqual({before: 1200, after: 1200});
    expect(screenReaderDistance(drawDistance(500, 0), 500)).toEqual(
      drawDistance(500, 0),
    );
    expect(
      screenReaderDistance(drawDistance(500, 9000, {fixedViewports: 1}), 500, {
        fixedViewports: 1,
      }),
    ).toEqual({before: 500, after: 500});
  });

  it('rows already drawn stay drawn behind a moving scroll for 0.1 s of travel, at most the lead (none is added; at rest none)', () => {
    const offsets = prefixOffsets(1000, () => 50);
    expect(keepDistance({before: 75, after: 1000}, 7000)).toBeCloseTo(700);
    expect(keepDistance({before: 180, after: 600}, 2400)).toBeCloseTo(240);
    expect(keepDistance({before: 75, after: 500}, 8000)).toBe(500);
    expect(keepDistance({before: 150, after: 150}, 0)).toBe(0);
    // Scrolling down at y 8000: the window leans ahead (rows 158–190); rows 140–157 were drawn and stay (within 1000 pt).
    expect(
      keepDrawn(
        offsets,
        8000,
        500,
        {first: 158, last: 190},
        {first: 140, last: 185},
        1000,
      ),
    ).toEqual({first: 140, last: 190});
    // Only within the keep distance (rows from y 7000 = row 140; row 120 drawn earlier is let go).
    expect(
      keepDrawn(
        offsets,
        8000,
        500,
        {first: 158, last: 190},
        {first: 120, last: 185},
        1000,
      ),
    ).toEqual({first: 140, last: 190});
    // Rows not drawn are never added, and a window that jumped away keeps nothing.
    expect(
      keepDrawn(
        offsets,
        8000,
        500,
        {first: 158, last: 190},
        {first: 155, last: 185},
        1000,
      ),
    ).toEqual({first: 155, last: 190});
    expect(
      keepDrawn(
        offsets,
        8000,
        500,
        {first: 158, last: 190},
        {first: 10, last: 30},
        1000,
      ),
    ).toEqual({first: 158, last: 190});
    expect(
      keepDrawn(
        offsets,
        8000,
        500,
        {first: 158, last: 190},
        {first: 140, last: 185},
        0,
      ),
    ).toEqual({first: 158, last: 190});
  });

  it('sticky rows: the owner of the top edge and its pin range (pushed out by the next sticky row)', () => {
    const offsets = prefixOffsets(10, () => 50);
    expect(stickyAt([0, 4, 8], offsets, 0)).toBe(0);
    expect(stickyAt([0, 4, 8], offsets, 230)).toBe(4);
    expect(stickyAt([2], offsets, 10)).toBe(-1);
    expect(stickyRange([0, 4, 8], offsets, 0)).toEqual({from: 0, to: 150});
    expect(stickyRange([0, 4, 8], offsets, 8).from).toBe(400);
  });
});

describe('slot pool', () => {
  it('a live row keeps its slot; entering rows take slots their type left; parked slots are capped per type', () => {
    const pool = new SlotPool();
    const rows = (from: number, to: number, type = 'a') =>
      Array.from({length: to - from + 1}, (_, k) => ({
        index: from + k,
        key: `k${from + k}`,
        type,
      }));
    const first = pool.assign(rows(0, 9), 2);
    expect(first.created).toBe(10);
    const idOf = new Map(first.live.map(slot => [slot.key, slot.id]));
    const second = pool.assign(rows(3, 12), 2);
    // Rows 3–9 kept their slots; rows 10–12 took the slots rows 0–2 left.
    expect(second.created).toBe(0);
    expect(second.recycled).toBe(3);
    expect(
      second.live
        .filter(slot => slot.index <= 9)
        .every(slot => idOf.get(slot.key) === slot.id),
    ).toBe(true);
    expect(second.live.map(slot => slot.index)).toEqual(
      Array.from({length: 10}, (_, k) => k + 3),
    );
    // A smaller window parks two slots and drops the rest.
    const third = pool.assign(rows(3, 6), 2);
    expect(third.parked.length).toBe(2);
    expect(pool.size).toBe(6);
    // Another type never takes them.
    const fourth = pool.assign(
      [...rows(3, 6), {index: 7, key: 'h7', type: 'header'}],
      2,
    );
    expect(fourth.created).toBe(1);
  });

  it("a data change with keyed content (recycle off): an inserted row mounts a new slot, a removed row's slot unmounts, nothing moves", () => {
    const pool = new SlotPool();
    const keyed = (keys: string[]) =>
      keys.map((key, index) => ({index, key, type: 'a'}));
    const first = pool.assign(keyed(['a', 'b', 'c', 'd']), 2);
    const idOf = new Map(first.live.map(slot => [slot.key, slot.id]));
    // Insert 'n' on top: 'd' leaves the window; recycling would hand 'd''s slot (at the bottom) to 'n' (at the top).
    const inserted = pool.assign(keyed(['n', 'a', 'b', 'c']), 2, false);
    expect(inserted.created).toBe(1);
    expect(inserted.recycled).toBe(0);
    expect(
      inserted.live
        .filter(slot => slot.key !== 'n')
        .every(slot => idOf.get(slot.key) === slot.id),
    ).toBe(true);
    expect(inserted.parked).toEqual([]);
    expect(pool.size).toBe(4);
    // Already parked slots stay parked for scrolling; a scroll render recycles.
    pool.assign(keyed(['n', 'a']), 2);
    const removed = pool.assign(keyed(['n']), 2, false);
    expect(removed.parked.length).toBe(2);
    expect(pool.assign(keyed(['n', 'x']), 2).recycled).toBe(1);
  });
});

/**
 * Row mounts and unmounts (cumulative) after each step of the parking case, as the recycler before parked slots turned
 * inert gives them: at rest, parked, back, after the fling.
 */
const MAIN_COUNTS: Array<[number, number]> = [
  [114, 45],
  [114, 53],
  [122, 53],
  [667, 597],
];

describe('Recycler', () => {
  it('mounts the visible rows plus a viewport (at least 900 pt) each way at rest', () => {
    const tree = mount({
      data: items(100),
      itemHeight: 36,
      keyOf: item => item.id,
      renderItem: item => <Text>{item.title}</Text>,
    });
    layout(tree, 720);
    // 720 pt: 20 visible rows + 900 pt below (25 rows).
    expect(rowNumbers(tree)).toEqual(Array.from({length: 45}, (_, k) => k));
  });

  it('a one-row data change draws one row', () => {
    const drawn: string[] = [];
    const renderItem = (item: Item) => {
      drawn.push(item.id);
      return <Text>{`${item.done ? '✓' : '○'} ${item.title}`}</Text>;
    };
    let data = items(100);
    const tree = mount({
      data,
      itemHeight: 36,
      keyOf: item => item.id,
      renderItem,
    });
    layout(tree, 720);
    drawn.length = 0;
    data = data.map(item => (item.id === 'r3' ? {...item, done: true} : item));
    act(() =>
      tree.update(
        <Recycler
          data={data}
          itemHeight={36}
          keyOf={item => item.id}
          renderItem={renderItem}
        />,
      ),
    );
    expect(drawn).toEqual(['r3']);
  });

  it('a data change draws the visible rows and the reveal margin in its frame, the farther live rows one frame later', () => {
    const drawn: string[] = [];
    const renderItem = (item: Item) => {
      drawn.push(item.id);
      return <Text>{`${item.done ? '✓' : '○'} ${item.title}`}</Text>;
    };
    let data = items(100);
    const keyOf = (item: Item) => item.id;
    const tree = mount({data, itemHeight: 36, keyOf, renderItem});
    layout(tree, 720);
    drawn.length = 0;
    data = data.map(item => ({...item, done: true}));
    act(() =>
      tree.update(
        <Recycler
          data={data}
          itemHeight={36}
          keyOf={keyOf}
          renderItem={renderItem}
        />,
      ),
    );
    // 720 pt viewport: 20 visible rows + the 72 pt reveal margin (rows 20–21) now; rows 22–44 wait.
    expect(drawn.length).toBe(22);
    act(() => jest.runOnlyPendingTimers());
    expect(drawn.length).toBe(45);
    expect(texts(tree).every(text => text.startsWith('✓'))).toBe(true);
    // Off: every live row in the input frame.
    drawn.length = 0;
    data = data.map(item => ({...item, done: false}));
    act(() =>
      tree.update(
        <Recycler
          data={data}
          itemHeight={36}
          keyOf={keyOf}
          renderItem={renderItem}
          deferOffscreenUpdates={false}
        />,
      ),
    );
    expect(drawn.length).toBe(45);
  });

  it('a row waiting off screen is never seen stale: none wait while scrolling, none within the reveal margin, and a scroll that reaches one refreshes it at once', () => {
    let data = items(100);
    const keyOf = (item: Item) => item.id;
    const drawn: string[] = [];
    const renderItem = (item: Item) => {
      drawn.push(item.id);
      return <Text>{`${item.done ? '✓' : '○'} ${item.title}`}</Text>;
    };
    const tree = mount({data, itemHeight: 36, keyOf, renderItem});
    layout(tree, 720);
    // While scrolling (no rest yet), a data change draws every live row in its frame.
    scrollTo(tree, 36);
    drawn.length = 0;
    data = data.map(item => ({...item, done: true}));
    act(() =>
      tree.update(
        <Recycler
          data={data}
          itemHeight={36}
          keyOf={keyOf}
          renderItem={renderItem}
        />,
      ),
    );
    expect(texts(tree).every(text => text.startsWith('✓'))).toBe(true);
    // At rest: rows past the margin wait; a scroll that brings one into view renders it fresh in that render.
    act(() => jest.advanceTimersByTime(200));
    data = data.map(item => ({...item, done: false}));
    act(() =>
      tree.update(
        <Recycler
          data={data}
          itemHeight={36}
          keyOf={keyOf}
          renderItem={renderItem}
        />,
      ),
    );
    const visibleNow = () => texts(tree).filter((_, at) => at < 21);
    expect(visibleNow().every(text => text.startsWith('○'))).toBe(true);
    scrollTo(tree, 36 + 120);
    // Every row inside the new viewport (rows 4–24) shows the new state.
    const shown = tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.children === 'string' &&
          /^(✓|○) Row (\d+)$/.test(node.props.children),
      )
      .map(node => String(node.props.children));
    const inView = shown.filter(text => {
      const n = Number(text.replace(/^\D+/, ''));
      return n >= 4 && n <= 24;
    });
    expect(inView.length).toBeGreaterThan(0);
    expect(inView.every(text => text.startsWith('○'))).toBe(true);
  });

  it('screen reader on: every live row is drawn fresh in its frame, and a jump moves focus to the row it lands on', () => {
    const focus = jest.fn();
    const drawn: string[] = [];
    const renderItem = (item: Item) => {
      drawn.push(item.id);
      return <Text>{`${item.done ? '✓' : '○'} ${item.title}`}</Text>;
    };
    let data = items(100);
    const keyOf = (item: Item) => item.id;
    const ref = React.createRef<RecyclerHandle>();
    // Host views need instances here (the slot's host is what receives focus).
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(
        <Recycler
          ref={ref}
          data={data}
          itemHeight={36}
          keyOf={keyOf}
          renderItem={renderItem}
          screenReader
          focusHost={focus}
        />,
        {createNodeMock: () => ({host: true})},
      );
    });
    layout(tree, 720);
    drawn.length = 0;
    data = data.map(item => ({...item, done: true}));
    act(() =>
      tree.update(
        <Recycler
          ref={ref}
          data={data}
          itemHeight={36}
          keyOf={keyOf}
          renderItem={renderItem}
          screenReader
          focusHost={focus}
        />,
      ),
    );
    expect(drawn.length).toBe(45);
    (scroller(tree).instance as {scrollTo?: unknown}).scrollTo = jest.fn();
    act(() => ref.current!.scrollToIndex({index: 60}));
    expect(focus).toHaveBeenCalledTimes(1);
    // The slot view that now draws row 60 (placed at 60 × 36). The test renderer's View mock hands out its component
    // instance, so compare its props only (never the instance itself: it links the whole fiber tree).
    const focused = focus.mock.calls[0]![0] as {props?: {style?: unknown}};
    const top = (
      [focused.props?.style].flat(3) as Array<{top?: number} | null | undefined>
    ).reduce<number | undefined>(
      (found, part) => part?.top ?? found,
      undefined,
    );
    expect(top).toBe(60 * 36);
    expect(rowNumbers(tree)).toContain(60);
    // Without a screen reader nothing moves focus.
    const quiet = jest.fn();
    const plain = mount(
      {data, itemHeight: 36, keyOf, renderItem, focusHost: quiet},
      ref,
    );
    layout(plain, 720);
    (scroller(plain).instance as {scrollTo?: unknown}).scrollTo = jest.fn();
    act(() => ref.current!.scrollToIndex({index: 60}));
    expect(quiet).not.toHaveBeenCalled();
  });

  it('focused-slot pinning: with a screen reader, the row it focused keeps its slot through a page scroll (TalkBack auto-scroll)', () => {
    // A screen reader focuses rows on screen and scrolls a page (at most a viewport) at the edge. Rest 1 viewport (floor
    // 0) and a page scroll moving at ~2,000 pt/s: half the rest distance behind would recycle the row at the viewport's
    // top; with a screen reader a viewport stays drawn behind, so that row is never handed to another row.
    const now = jest.spyOn(Date, 'now');
    let t = 1000;
    now.mockImplementation(() => t);
    const run = (screenReader: boolean) => {
      const drawn: number[] = [];
      const renderItem = (item: Item, index: number) => {
        drawn.push(index);
        return <Text>{item.title}</Text>;
      };
      const tree = mount({
        data: items(200),
        itemHeight: 44,
        keyOf: (item: Item) => item.id,
        draw: {restMinPoints: 0},
        slotOrder: 'stable',
        screenReader,
        renderItem,
      });
      layout(tree, 500);
      expect(rowNumbers(tree)).toContain(1);
      drawn.length = 0;
      // 500 pt in 16 frames (a page scroll's smooth scroll).
      for (let frame = 1; frame <= 16; frame += 1) {
        t += 16;
        scrollTo(tree, (500 * frame) / 16);
      }
      return {
        live: rowNumbers(tree).includes(1),
        redrawnRow1: drawn.includes(1),
      };
    };
    // Row 1 (44–88 pt, focused at the top of the viewport) stays live in its slot and is never drawn again.
    expect(run(true)).toEqual({live: true, redrawnRow1: false});
    // Without a screen reader the window leans ahead and recycles it (the default behaviour stays).
    expect(run(false).live).toBe(false);
    now.mockRestore();
  });

  it("a screen reader's page scroll clears the content padding: a non-touch scroll of exactly one viewport is backed off by the padding it ran under", () => {
    const now = jest.spyOn(Date, 'now');
    let t = 1000;
    now.mockImplementation(() => t);
    const run = (
      props: Partial<RecyclerProps<Item>>,
      from: number,
      to: number,
      touch = false,
    ) => {
      const tree = mount<Item>({
        data: items(400),
        itemHeight: 44,
        keyOf: item => item.id,
        renderItem: item => <Text>{item.title}</Text>,
        scrollProps: {
          contentContainerStyle: {paddingTop: 100, paddingBottom: 50},
        },
        ...props,
      });
      layout(tree, 500);
      const scrollToMock = jest.fn();
      (scroller(tree).instance as {scrollTo?: unknown}).scrollTo = scrollToMock;
      if (from > 0) {
        t += 16;
        scrollTo(tree, from);
      }
      // A pause: the next scroll is a run of its own.
      t += 500;
      if (touch) {
        act(() =>
          scroller(tree).props.onScrollBeginDrag({
            nativeEvent: {contentOffset: {x: 0, y: from}},
          }),
        );
      }
      // A smooth scroll over 15 frames (TalkBack's ACTION_SCROLL_FORWARD / BACKWARD).
      for (let frame = 1; frame <= 15; frame += 1) {
        t += 16;
        scrollTo(tree, from + ((to - from) * frame) / 15);
      }
      return scrollToMock.mock.calls.map(call => call[0]);
    };
    try {
      // Forward one viewport: backed off by the top padding (the next row rests below the drawn top chrome).
      expect(
        run({screenReader: true, pagesClearPadding: true}, 0, 500),
      ).toEqual([{y: 400, animated: false}]);
      // Backward one viewport: moved on by the bottom padding.
      expect(
        run({screenReader: true, pagesClearPadding: true}, 1500, 1000),
      ).toEqual([{y: 1050, animated: false}]);
      // A touch's scroll, a scroll that is not a whole viewport, no screen reader, or the option off: nothing.
      expect(
        run({screenReader: true, pagesClearPadding: true}, 0, 500, true),
      ).toEqual([]);
      expect(
        run({screenReader: true, pagesClearPadding: true}, 0, 300),
      ).toEqual([]);
      expect(run({pagesClearPadding: true}, 0, 500)).toEqual([]);
      expect(run({screenReader: true}, 0, 500)).toEqual([]);
    } finally {
      now.mockRestore();
    }
  });

  it('stable slot order: a forward recycle (rows leaving the top, entering the bottom) moves no staying slot; row order moves every one', () => {
    // React Native's differ removes and re-inserts each child that changes place, and Android clears accessibility focus
    // from a removed view (ViewGroup.removeViewInternal): in row order a forward recycle puts the staying slots ahead of the
    // recycled ones, so every staying view (the focused row's among them) was removed and re-inserted.
    const slotRows = (tree: ReactTestRenderer) =>
      tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.children === 'string' &&
            /^Row \d+$/.test(node.props.children),
        )
        .map(node => String(node.props.children));
    const placesKept = (slotOrder: 'stable' | 'row') => {
      const tree = mount({
        data: items(400),
        itemHeight: 44,
        keyOf: (item: Item) => item.id,
        slotOrder,
        renderItem: item => <Text>{item.title}</Text>,
      });
      layout(tree, 500);
      const before = slotRows(tree);
      scrollTo(tree, 1500);
      const after = slotRows(tree);
      const stayed = before.filter(row => after.includes(row));
      expect(stayed.length).toBeGreaterThan(10);
      return stayed.every(row => before.indexOf(row) === after.indexOf(row));
    };
    expect(placesKept('stable')).toBe(true);
    expect(placesKept('row')).toBe(false);
  });

  it('no motion in JS: scroll events inside the live window render nothing; the window moves only when rows are needed', () => {
    const windows: number[] = [];
    const tree = mount({
      data: items(1000),
      itemHeight: 44,
      renderItem: item => <Text>{item.title}</Text>,
      onWindow: info => windows.push(info.first),
    });
    layout(tree, 500);
    const before = windows.length;
    scrollTo(tree, 4);
    scrollTo(tree, 8);
    expect(windows.length).toBe(before);
    scrollTo(tree, 2000);
    expect(windows.length).toBe(before + 1);
    expect(rowNumbers(tree)).toContain(45);
  });

  it('back-to-back scroll events do not read as a fling: velocity is measured over at least a frame and clamped', () => {
    const windows: Array<{live: number; created: number}> = [];
    const now = jest.spyOn(Date, 'now');
    let t = 1000;
    now.mockImplementation(() => t);
    const tree = mount({
      data: items(1000),
      itemHeight: 44,
      reuseRows: true,
      renderItem: item => <Text>{item.title}</Text>,
      onWindow: info => windows.push(info),
    });
    layout(tree, 500);
    // 2,400 pt/s for 30 frames, every third event arriving 1 ms after the previous one (queued behind a render).
    let y = 0;
    for (let frame = 0; frame < 30; frame += 1) {
      t += frame % 3 === 2 ? 1 : 16;
      y += 40;
      scrollTo(tree, y);
    }
    const widest = Math.max(...windows.slice(2).map(info => info.live));
    // 500 pt viewport: visible 12 rows + the 900 pt rest distance ahead (0.25 s of travel is 600 pt; 21 rows) + half of
    // it behind (450 pt, 11 rows); read as a fling it would draw the 2-viewport maximum ahead plus 0.1 s of travel kept
    // behind (50 rows or more).
    expect(widest).toBeLessThan(50);
    now.mockRestore();
  });

  it('stable slot order: a recycled slot keeps its child place (no native view moves); batched updates render less often', () => {
    const tree = mount({
      data: items(1000),
      itemHeight: 44,
      reuseRows: true,
      slotOrder: 'stable',
      renderItem: item => <Text>{item.title}</Text>,
    });
    layout(tree, 500);
    const firstChildBefore = texts(tree)[0];
    // Past row 0's rest distance (900 pt above the viewport), so its slot is recycled.
    scrollTo(tree, 2000);
    // Row 0's slot now draws a row below the viewport but stays the first child.
    expect(firstChildBefore).toBe('Row 0');
    expect(texts(tree)[0]).not.toBe('Row 0');
    const renders: number[] = [];
    const batched = mount({
      data: items(1000),
      itemHeight: 44,
      reuseRows: true,
      batchScrollUpdates: true,
      renderItem: item => <Text>{item.title}</Text>,
      onWindow: info => renders.push(info.first),
    });
    layout(batched, 500);
    const unbatched: number[] = [];
    const plain = mount({
      data: items(1000),
      itemHeight: 44,
      reuseRows: true,
      renderItem: item => <Text>{item.title}</Text>,
      onWindow: info => unbatched.push(info.first),
    });
    layout(plain, 500);
    const r0 = renders.length;
    const u0 = unbatched.length;
    for (let y = 0; y <= 4400; y += 40) {
      scrollTo(batched, y);
      scrollTo(plain, y);
    }
    expect(renders.length - r0).toBeLessThan(unbatched.length - u0);
    expect(rowNumbers(batched)).toContain(Math.floor(4400 / 44) + 5);
  });

  it('scrolling recycles slots: with row reuse a long scroll mounts only the pool', () => {
    let mounts = 0;
    function Row({title}: {title: string}): React.JSX.Element {
      React.useEffect(() => {
        mounts += 1;
      }, []);
      return <Text>{title}</Text>;
    }
    const tree = mount({
      data: items(1000),
      itemHeight: 44,
      reuseRows: true,
      renderItem: item => <Row title={item.title} />,
    });
    layout(tree, 500);
    // Before the first layout the window height is the guess; count from the measured viewport.
    mounts = 0;
    for (let y = 0; y <= 44000; y += 88) {
      scrollTo(tree, y);
    }
    // Only the growth from the rest window (500 + 2 × 900 pt) to the moving one (500 pt + up to 2 viewports ahead + the
    // rows kept behind): about 20 rows, however long the scroll.
    expect(mounts).toBeLessThan(30);
    expect(rowNumbers(tree)).toContain(999);
  });

  it('assistive technology: live slots are drawn in row order; parked slots are off screen and hidden', () => {
    const tree = mount({
      data: items(200),
      itemHeight: 44,
      renderItem: item => <Text>{item.title}</Text>,
      keepParked: 4,
      slotOrder: 'row',
    });
    layout(tree, 1000);
    scrollTo(tree, 3000);
    // A smaller viewport needs fewer rows: the slots it frees are parked.
    layout(tree, 500);
    const order = rowNumbers(tree);
    expect(order).toEqual([...order].sort((x, y) => x - y));
    const parked = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityElementsHidden === true,
    );
    expect(parked.length).toBeGreaterThan(0);
    expect(
      parked.every(
        node => node.props.importantForAccessibility === 'no-hide-descendants',
      ),
    ).toBe(true);
  });

  it('parking adds no remount: a viewport that parks slots and brings them back, then a fling, mount and unmount the rows the earlier recycler does', () => {
    let mounts = 0;
    let unmounts = 0;
    function Counted({title}: {title: string}): React.JSX.Element {
      React.useEffect(() => {
        mounts += 1;
        return () => {
          unmounts += 1;
        };
      }, []);
      return (
        <Pressable accessibilityRole="button" onPress={() => undefined}>
          <Text>{title}</Text>
        </Pressable>
      );
    }
    const tree = mount({
      data: items(400),
      itemHeight: 44,
      renderItem: item => <Counted title={item.title} />,
      keepParked: 8,
      slotOrder: 'row',
    });
    layout(tree, 1000);
    scrollTo(tree, 3000);
    const counts: Array<[number, number]> = [[mounts, unmounts]];
    // A smaller viewport parks slots; the larger one brings slots back.
    layout(tree, 500);
    counts.push([mounts, unmounts]);
    layout(tree, 1000);
    counts.push([mounts, unmounts]);
    // A fling down and back.
    for (let step = 1; step <= 20; step += 1) {
      scrollTo(tree, 3000 + step * 600);
    }
    for (let step = 19; step >= 0; step -= 1) {
      scrollTo(tree, 3000 + step * 600);
    }
    counts.push([mounts, unmounts]);
    expect(counts).toEqual(MAIN_COUNTS);
  });

  it('keyboard focus: a parked slot is inert (on Android its rows’ controls leave the focus search); a live one is not', () => {
    const tree = mount({
      data: items(200),
      itemHeight: 44,
      renderItem: item => (
        <Pressable accessibilityRole="button" onPress={() => undefined}>
          <Text>{item.title}</Text>
        </Pressable>
      ),
      keepParked: 4,
      slotOrder: 'row',
    });
    layout(tree, 1000);
    scrollTo(tree, 3000);
    layout(tree, 500);
    const slots = tree.root.findAll(
      node => node.type === InertView && node.props.inert !== undefined,
    );
    const parked = slots.filter(node => node.props.inert === true);
    const live = slots.filter(node => node.props.inert === false);
    expect(parked.length).toBeGreaterThan(0);
    expect(live.length).toBeGreaterThan(0);
    // A parked slot's host: off screen, no touch, hidden from assistive technology.
    for (const slot of parked) {
      const host = slot.children[0] as ReactTestInstance;
      expect(host.props.pointerEvents).toBe('none');
      expect(host.props.importantForAccessibility).toBe('no-hide-descendants');
    }
    // Live rows are what the rows show; each live row's button is reachable.
    for (const slot of live) {
      expect((slot.children[0] as ReactTestInstance).props.pointerEvents).toBe(
        'auto',
      );
    }
  });

  it('scrollToIndex makes the target rows live in the render that issues the native scroll', () => {
    const ref = React.createRef<RecyclerHandle>();
    const tree = mount(
      {
        data: items(1000),
        itemHeight: 44,
        renderItem: item => <Text>{item.title}</Text>,
      },
      ref,
    );
    layout(tree, 500);
    const scrollToSpy = jest.fn();
    // The test renderer has no native scroll view: give the ref one scrollTo.
    (scroller(tree).instance as {scrollTo?: unknown}).scrollTo = scrollToSpy;
    act(() => ref.current!.scrollToIndex({index: 500}));
    expect(rowNumbers(tree)).toContain(500);
    expect(rowNumbers(tree)).toContain(510);
  });

  describe('fast reversing flings (iOS blank rows)', () => {
    let now = 0;
    let clock: jest.SpyInstance<number, []>;
    beforeEach(() => {
      now = 1000;
      clock = jest.spyOn(Date, 'now').mockImplementation(() => now);
    });
    afterEach(() => clock.mockRestore());
    /** Scroll events every 16 ms from `from` by `step` points (7,000 pt/s ≈ 112 pt per event). */
    const fling = (
      tree: ReactTestRenderer,
      from: number,
      step: number,
      events: number,
    ) => {
      let y = from;
      for (let k = 0; k < events; k += 1) {
        now += 16;
        y += step;
        scrollTo(tree, y);
      }
      return y;
    };
    const drawn = (tree: ReactTestRenderer) => new Set(rowNumbers(tree));
    const rowsOf = (top: number, bottom: number) =>
      Array.from(
        {length: Math.floor(bottom / 50) - Math.floor(top / 50) + 1},
        (_, k) => Math.floor(top / 50) + k,
      );

    it('at 7,000 pt/s down, the rows a reversal comes back to over 6 frames are still drawn before any new render', () => {
      const tree = mount({
        data: items(1200),
        itemHeight: 50,
        renderItem: item => <Text>{item.title}</Text>,
      });
      layout(tree, 500);
      const y = fling(tree, 0, 112, 72); // to row ~161
      const live = drawn(tree);
      // Six frames of travel back (672 pt above the viewport) plus the viewport: all drawn (not 75 pt behind: 1–2 rows).
      expect(rowsOf(y - 672, y + 500).filter(row => !live.has(row))).toEqual(
        [],
      );
    });

    it('a reversal restarts the velocity: the first event back draws ahead in the new direction at once', () => {
      const tree = mount({
        data: items(1200),
        itemHeight: 50,
        renderItem: item => <Text>{item.title}</Text>,
      });
      layout(tree, 500);
      const y = fling(tree, 0, 112, 72);
      const back = fling(tree, y, -112, 1);
      const live = drawn(tree);
      // 900 pt ahead of the viewport in the new direction (averaging read this event as rest: 150 pt).
      expect(
        rowsOf(back - 900, back + 500).filter(row => !live.has(row)),
      ).toEqual([]);
      // Back at rest the window shrinks to the rest distance again (900 pt each way here).
      act(() => jest.runOnlyPendingTimers());
      expect(Math.min(...rowNumbers(tree))).toBeGreaterThanOrEqual(
        Math.floor((back - 900) / 50),
      );
    });

    it('flings from rest, to the end and back at 7,000 pt/s: the rows on screen were drawn three frames earlier', () => {
      // A window tick lands on screen a few frames after the scroll event that asked for it (event delivery, render,
      // commit, mount): what the native scroll shows now must already be in the window drawn three events ago.
      const tree = mount({
        data: items(1200),
        itemHeight: 50,
        renderItem: item => <Text>{item.title}</Text>,
      });
      layout(tree, 500);
      const end = 1200 * 50 - 500;
      let y = 0;
      const history: Array<Set<number>> = [
        drawn(tree),
        drawn(tree),
        drawn(tree),
      ];
      const missing: string[] = [];
      for (const [step, events] of [
        [112, 600],
        [-112, 300],
        [112, 100],
        [-112, 700],
      ] as const) {
        for (let k = 0; k < events; k += 1) {
          now += 16;
          y = Math.max(0, Math.min(end, y + step));
          const old = history[history.length - 3]!;
          for (const row of rowsOf(y, y + 499)) {
            if (!old.has(row)) {
              missing.push(`y ${y} row ${row}`);
            }
          }
          scrollTo(tree, y);
          history.push(drawn(tree));
        }
        // A pause between swipes: the scroll comes to rest and the window settles.
        now += 400;
        act(() => jest.runOnlyPendingTimers());
        history.push(drawn(tree), drawn(tree), drawn(tree));
      }
      expect(missing.slice(0, 5)).toEqual([]);
    });

    it('stable slot order with measured rows: the visible-position anchor never moves when slots recycle', () => {
      const header = <Text>Header</Text>;
      const tree = mount({
        data: items(1200),
        estimatedItemHeight: 50,
        slotOrder: 'stable',
        header,
        renderItem: item => <Text>{item.title}</Text>,
      });
      layout(tree, 500);
      const anchorOf = () =>
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.collapsable === false &&
            node.props.pointerEvents === 'none',
        );
      expect(anchorOf().length).toBe(1);
      // The native search starts at the anchor (the first child), never at a slot.
      expect(scroller(tree).props.maintainVisibleContentPosition).toEqual({
        minIndexForVisible: 0,
      });
      const topOf = () =>
        StyleSheetFlatten(anchorOf()[0]!.props.style).top as number;
      const start = topOf();
      expect(start).toBeGreaterThanOrEqual(2 ** 21);
      const y = fling(tree, 0, 112, 72);
      fling(tree, y, -112, 30);
      act(() => jest.runOnlyPendingTimers());
      // Hundreds of slots recycled both ways: the anchor stays put (rather than moving the content by thousands of points).
      expect(topOf()).toBe(start);
      // A header that grows 40 pt moves the rows by 40: the anchor moves with them, so the native side keeps them in view.
      const headerView = tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function' &&
            node.findAll(child => child.props.children === 'Header').length > 0,
        )
        .pop()!;
      act(() =>
        headerView.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 40}},
        }),
      );
      expect(topOf()).toBe(start + 40);
    });

    it('row slot order with measured rows (Android): the same anchor view, which never moves when slots recycle', () => {
      // Android's position hold remembers the row view under the top edge; a recycle moved that view to a row ahead and
      // the native side scrolled by the whole move (a fling from row 126 landed on row 1193).
      const header = <Text>Header</Text>;
      const tree = mount({
        data: items(1200),
        estimatedItemHeight: 50,
        slotOrder: 'row',
        header,
        renderItem: item => <Text>{item.title}</Text>,
      });
      layout(tree, 500);
      const anchorOf = () =>
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.collapsable === false &&
            node.props.pointerEvents === 'none',
        );
      expect(anchorOf().length).toBe(1);
      expect(scroller(tree).props.maintainVisibleContentPosition).toEqual({
        minIndexForVisible: 0,
      });
      const topOf = () =>
        StyleSheetFlatten(anchorOf()[0]!.props.style).top as number;
      const start = topOf();
      expect(start).toBeGreaterThanOrEqual(2 ** 21);
      const y = fling(tree, 0, 112, 72);
      fling(tree, y, -112, 30);
      act(() => jest.runOnlyPendingTimers());
      expect(topOf()).toBe(start);
    });

    it('Android, a list that holds its rows and has a scroll handle: jumps that add up start a fresh anchor view at the base once the list is still', () => {
      // A long list scrolled far down, then jumped to the top, again and again: each jump moves the anchor view by its
      // distance (the native side scrolls by it in the mount that draws the target rows). Without a re-base the shifts
      // add up until the anchor sits above the content's start; the native side would then hold a row view instead.
      const android = jest.replaceProperty(
        Platform,
        'OS',
        'android' as typeof Platform.OS,
      );
      try {
        const ref = React.createRef<RecyclerHandle>();
        const tree = mount(
          {
            data: items(50000),
            itemHeight: 50,
            anchor: 'end',
            renderItem: item => <Text>{item.title}</Text>,
          },
          ref,
        );
        layout(tree, 500);
        act(() => scroller(tree).props.onContentSizeChange(390, 2500000));
        const anchorOf = () =>
          tree.root.findAll(
            node =>
              typeof node.type === 'string' &&
              node.props.collapsable === false &&
              node.props.pointerEvents === 'none',
          );
        const topOf = () =>
          StyleSheetFlatten(anchorOf()[0]!.props.style).top as number;
        expect(anchorOf().length).toBe(1);
        const base = topOf();
        for (let round = 0; round < 3; round += 1) {
          scrollTo(tree, 1600000);
          act(() => ref.current!.scrollToOffset({offset: 0}));
          // The jump goes through the anchor view: 1,600,000 up from where the scroller was.
          expect(topOf()).toBe(base - 1600000);
          // The jump lands (the event at its target), then the next render with no jump and nothing to hold (the reader
          // scrolls on): a fresh anchor view at the base.
          scrollTo(tree, 0);
          scrollTo(tree, 20000);
          expect(anchorOf().length).toBe(1);
          expect(topOf()).toBe(base);
        }
      } finally {
        android.restore();
      }
    });

    it('fixed rows hold no position (no anchor view)', () => {
      const tree = mount({
        data: items(100),
        itemHeight: 50,
        slotOrder: 'row',
        renderItem: item => <Text>{item.title}</Text>,
      });
      expect(
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.collapsable === false &&
            node.props.pointerEvents === 'none',
        ).length,
      ).toBe(0);
      expect(
        scroller(tree).props.maintainVisibleContentPosition,
      ).toBeUndefined();
    });

    it('estimateFromMeasured: rows not measured yet sit at the mean measured height (no overlap at the estimate pitch)', () => {
      const tree = mount({
        data: items(1200),
        estimatedItemHeight: 48,
        estimateFromMeasured: true,
        slotOrder: 'row',
        renderItem: item => <Text>{item.title}</Text>,
      });
      layout(tree, 500);
      const slots = () =>
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function' &&
            node.props.style !== undefined &&
            (
              StyleSheet.flatten(node.props.style as never) as {
                position?: string;
              }
            ).position === 'absolute',
        );
      for (const slot of slots()) {
        act(() =>
          slot.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 61}},
          }),
        );
      }
      act(() => jest.runOnlyPendingTimers());
      fling(tree, 0, 112, 40);
      act(() => jest.runOnlyPendingTimers());
      const tops = slots()
        .map(slot => StyleSheetFlatten(slot.props.style).top as number)
        .filter(top => top > 0)
        .sort((x, y) => x - y);
      const pitches = tops.slice(1).map((top, at) => top - tops[at]!);
      expect(pitches.length).toBeGreaterThan(5);
      for (const pitch of pitches) {
        expect(Math.abs(pitch - 61)).toBeLessThan(0.5);
      }
    });
  });

  it('anchored to the end: opens at the last row', () => {
    const tree = mount({
      data: items(300),
      itemHeight: 44,
      anchor: 'end',
      renderItem: item => <Text>{item.title}</Text>,
    });
    expect(scroller(tree).props.contentOffset.y).toBeGreaterThan(
      300 * 44 - 2000,
    );
    expect(rowNumbers(tree)).toContain(299);
    expect(scroller(tree).props.maintainVisibleContentPosition).toEqual({
      minIndexForVisible: 0,
    });
  });

  it('sticky rows: the owner of the top stays mounted past its window and pins through the native scroll value', () => {
    const tree = mount({
      data: items(300),
      itemHeight: 44,
      stickyIndices: [0, 100, 200],
      renderItem: item => <Text>{item.title}</Text>,
    });
    layout(tree, 500);
    scrollTo(tree, 120 * 44);
    expect(rowNumbers(tree)).toContain(100);
    const pinned = tree.root.findAll(node => node.type === Animated.View);
    expect(pinned.length).toBe(1);
    // A jump to another section: the owner's slot (often a reused header slot) gets a fresh pinned view for its range.
    const before = pinned[0]!;
    scrollTo(tree, 220 * 44);
    expect(rowNumbers(tree)).toContain(200);
    const after = tree.root.findAll(node => node.type === Animated.View);
    expect(after.length).toBe(1);
    expect(after[0]).not.toBe(before);
  });

  it('sticky rows after a jump: scrollToIndex moves the native-driven scroll value to the new offset (no scroll event comes)', () => {
    const ref = React.createRef<RecyclerHandle>();
    const setValue = jest.spyOn(Animated.Value.prototype, 'setValue');
    const tree = mount(
      {
        data: items(300),
        itemHeight: 44,
        stickyIndices: [0, 100, 200],
        renderItem: item => <Text>{item.title}</Text>,
      },
      ref,
    );
    layout(tree, 500);
    act(() => ref.current!.scrollToIndex({index: 150}));
    // Row 150 lands just below its pinned section row (100), not under it.
    expect(setValue).toHaveBeenCalledWith(149 * 44);
    expect(rowNumbers(tree)).toContain(100);
    setValue.mockRestore();
  });
  describe("scroll props (a screen's, through List.scrollProps)", () => {
    /** The absolutely placed view that holds `text` (its slot or the footer). */
    const placedOf = (tree: ReactTestRenderer, text: string) => {
      let at: ReactTestInstance | null = tree.root.find(
        node => typeof node.type === 'string' && node.props.children === text,
      );
      while (
        at !== null &&
        !(
          typeof at.type === 'string' &&
          (
            StyleSheet.flatten(at.props.style) as
              {position?: string} | undefined
          )?.position === 'absolute'
        )
      ) {
        at = at.parent;
      }
      return StyleSheet.flatten(at!.props.style) as {
        top?: number;
        start?: number;
        end?: number;
        left?: number;
        right?: number;
      };
    };
    const headerOf = (tree: ReactTestRenderer) =>
      tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function' &&
            node.findAll(child => child.props.children === 'Header').length > 0,
        )
        .pop()!;

    it('content padding: the top before the header and the rows, the bottom in the content height, the sides on every slot, the header and the footer; other content keys stay', () => {
      const tree = mount({
        data: items(100),
        itemHeight: 50,
        header: <Text>Header</Text>,
        footer: <Text>Footer</Text>,
        renderItem: item => <Text>{item.title}</Text>,
        scrollProps: {
          contentContainerStyle: [
            {
              padding: 4,
              paddingTop: 100,
              paddingBottom: 80,
              paddingHorizontal: 16,
            },
            {backgroundColor: 'red'},
          ],
        },
      });
      layout(tree, 500);
      act(() =>
        headerOf(tree).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 358, height: 40}},
        }),
      );
      const content = StyleSheet.flatten(
        scroller(tree).props.contentContainerStyle,
      ) as Record<string, unknown>;
      // 100 top + 40 header + 100 rows of 50 + 80 bottom (the footer is not laid out in the test renderer: 0).
      expect(content.height).toBe(100 + 40 + 5000 + 80);
      expect(content.backgroundColor).toBe('red');
      expect(
        Object.keys(content).filter(key => key.startsWith('padding')),
      ).toEqual([]);
      // The first row starts below the top padding and the header; every row at its offset after them.
      expect(placedOf(tree, 'Row 0')).toMatchObject({
        top: 140,
        start: 16,
        end: 16,
      });
      expect(placedOf(tree, 'Row 3')).toMatchObject({
        top: 140 + 150,
        start: 16,
        end: 16,
      });
      expect(placedOf(tree, 'Footer')).toMatchObject({
        top: 140 + 5000,
        start: 16,
        end: 16,
      });
      // The header sits in a wrapper that carries the top and the sides; it is measured alone (40, not 140).
      let outer: ReactTestInstance | null = headerOf(tree).parent;
      while (outer !== null && typeof outer.type !== 'string') {
        outer = outer.parent;
      }
      const wrapper = StyleSheet.flatten(outer!.props.style) as Record<
        string,
        unknown
      >;
      expect(wrapper).toMatchObject({
        paddingTop: 100,
        paddingStart: 16,
        paddingEnd: 16,
      });
      // The last row ends above the bottom padding: a scroll to the end reaches it with the padding below it.
      scrollTo(tree, 100 + 40 + 5000 + 80 - 500);
      expect(rowNumbers(tree)).toContain(99);
    });

    it('content padding with no header: the rows start at the top padding; physical sides stay physical; percentages are dropped', () => {
      const tree = mount({
        data: items(20),
        itemHeight: 50,
        renderItem: item => <Text>{item.title}</Text>,
        scrollProps: {
          contentContainerStyle: {
            paddingTop: 30,
            paddingLeft: 8,
            paddingRight: '10%',
          },
        },
      });
      layout(tree, 500);
      expect(placedOf(tree, 'Row 0')).toMatchObject({top: 30, left: 8});
      expect(placedOf(tree, 'Row 0').right).toBe(0);
      expect(
        (
          StyleSheet.flatten(scroller(tree).props.contentContainerStyle) as {
            height: number;
          }
        ).height,
      ).toBe(30 + 1000);
      expect(
        splitContentPadding({
          paddingVertical: 10,
          paddingBlockEnd: 3,
          paddingInline: 5,
          paddingInlineEnd: 7,
        }),
      ).toEqual({top: 10, bottom: 3, side: {start: 5, end: 7}, rest: {}});
      expect(splitContentPadding(undefined)).toEqual({
        top: 0,
        bottom: 0,
        side: {},
        rest: undefined,
      });
    });

    it('a padding change keeps the header mounted and re-measures it; a header that grows moves the rows by its growth', () => {
      const tree = mount({
        data: items(50),
        itemHeight: 50,
        header: <Text>Header</Text>,
        renderItem: item => <Text>{item.title}</Text>,
      });
      layout(tree, 500);
      const header = headerOf(tree);
      act(() =>
        header.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 40}},
        }),
      );
      expect(placedOf(tree, 'Row 0').top).toBe(40);
      act(() =>
        tree.update(
          <Recycler
            data={items(50)}
            itemHeight={50}
            header={<Text>Header</Text>}
            renderItem={(item: Item) => <Text>{item.title}</Text>}
            scrollProps={{contentContainerStyle: {paddingTop: 90}}}
          />,
        ),
      );
      expect(headerOf(tree)).toBe(header);
      expect(placedOf(tree, 'Row 0').top).toBe(130);
      act(() =>
        headerOf(tree).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 64}},
        }),
      );
      expect(placedOf(tree, 'Row 0').top).toBe(154);
    });

    it('scrollToIndex lands a row below the top padding and the header', () => {
      const ref = React.createRef<RecyclerHandle>();
      const tree = mount(
        {
          data: items(1000),
          itemHeight: 44,
          header: <Text>Header</Text>,
          renderItem: item => <Text>{item.title}</Text>,
          scrollProps: {contentContainerStyle: {paddingTop: 100}},
        },
        ref,
      );
      layout(tree, 500);
      act(() =>
        headerOf(tree).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 20}},
        }),
      );
      const scrollToSpy = jest.fn();
      (scroller(tree).instance as {scrollTo?: unknown}).scrollTo = scrollToSpy;
      act(() => ref.current!.scrollToIndex({index: 500}));
      expect(scrollToSpy).toHaveBeenCalledWith({
        y: 120 + 500 * 44,
        animated: false,
      });
    });

    it("the caller's ref gets the scroll view beside the engine's own; its scroll, layout and drag-end handlers run beside the engine's; onContentSizeChange runs beside the engine's", () => {
      const callbackRef = jest.fn();
      const objectRef =
        React.createRef<React.ComponentRef<typeof ScrollView>>();
      const onScroll = jest.fn();
      const onLayout = jest.fn();
      const onScrollEndDrag = jest.fn();
      const onMomentumScrollEnd = jest.fn();
      const onContentSizeChange = jest.fn();
      const handle = React.createRef<RecyclerHandle>();
      const tree = mount(
        {
          data: items(1000),
          itemHeight: 50,
          renderItem: item => <Text>{item.title}</Text>,
          scrollProps: {
            ref: callbackRef,
            onScroll,
            onLayout,
            onScrollEndDrag,
            onMomentumScrollEnd,
            onContentSizeChange,
          },
        },
        handle,
      );
      expect(callbackRef).toHaveBeenCalledWith(scroller(tree).instance);
      act(() =>
        tree.update(
          <Recycler
            ref={handle}
            data={items(1000)}
            itemHeight={50}
            renderItem={(item: Item) => <Text>{item.title}</Text>}
            scrollProps={{
              ref: objectRef,
              onScroll,
              onLayout,
              onScrollEndDrag,
              onMomentumScrollEnd,
              onContentSizeChange,
            }}
          />,
        ),
      );
      expect(objectRef.current).toBe(scroller(tree).instance);
      layout(tree, 500);
      expect(onLayout).toHaveBeenCalledTimes(1);
      // The engine still windows on its own scroll (the viewport came from the composed onLayout).
      scrollTo(tree, 20000);
      expect(onScroll).toHaveBeenCalledTimes(1);
      expect(rowNumbers(tree)).toContain(400);
      const end = {
        nativeEvent: {
          contentOffset: {x: 0, y: 20000},
          contentSize: {width: 390, height: 50000},
          layoutMeasurement: {width: 390, height: 500},
        },
      };
      act(() => scroller(tree).props.onScrollEndDrag(end));
      act(() => scroller(tree).props.onMomentumScrollEnd(end));
      expect(onScrollEndDrag).toHaveBeenCalledWith(end);
      expect(onMomentumScrollEnd).toHaveBeenCalledWith(end);
      // The engine reads the native content height (a jump past it is sent again on Android) and passes it on.
      act(() => scroller(tree).props.onContentSizeChange(390, 50000));
      expect(onContentSizeChange).toHaveBeenCalledWith(390, 50000);
      // The engine's own ref still drives its imperative scrolling.
      const scrollToSpy = jest.fn();
      (scroller(tree).instance as {scrollTo?: unknown}).scrollTo = scrollToSpy;
      act(() => handle.current!.scrollToIndex({index: 10}));
      expect(scrollToSpy).toHaveBeenCalledWith({y: 500, animated: false});
    });

    it('stable slot order with content padding: the anchor stays first and still moves only by what moves the rows (padding included)', () => {
      const tree = mount({
        data: items(1200),
        estimatedItemHeight: 50,
        slotOrder: 'stable',
        header: <Text>Header</Text>,
        renderItem: item => <Text>{item.title}</Text>,
        scrollProps: {contentContainerStyle: {paddingTop: 100}},
      });
      layout(tree, 500);
      const anchors = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.collapsable === false &&
          node.props.pointerEvents === 'none',
      );
      expect(anchors.length).toBe(1);
      const content = scroller(tree).findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.collapsable === false &&
          node.props.pointerEvents === 'none',
      )[0]!;
      expect(content.parent!.children[0]).toBe(content);
      expect(scroller(tree).props.maintainVisibleContentPosition).toEqual({
        minIndexForVisible: 0,
      });
      const topOf = () =>
        StyleSheetFlatten(
          tree.root.findAll(
            node =>
              typeof node.type === 'string' &&
              node.props.collapsable === false &&
              node.props.pointerEvents === 'none',
          )[0]!.props.style,
        ).top as number;
      const start = topOf();
      act(() =>
        headerOf(tree).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 40}},
        }),
      );
      expect(topOf()).toBe(start + 40);
    });
  });
});
