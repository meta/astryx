// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageList's render window against real row heights. React Native's own VirtualizedList runs here (not a mock):
 * a small layout simulator plays the native side — it lays the content out from what the list rendered (its spacer
 * views and its cells, each row its real height), reports every cell's frame through the cell's own layout callback
 * (when the list asked for one), reports the content size, keeps the first visible row in place the way the scroll
 * view's maintainVisibleContentPosition does, and sends the scroll events a drag sends. It checks which rows the list
 * keeps mounted for the viewport, not what a device draws.
 */
import React from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  VirtualizedList,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {ChatMessageList} from './ChatMessageList';
import {CHAT_LIST_INITIAL_TAIL} from './ChatMessageList.styles';
import {RowMetrics} from './internal/rowMetrics';

const FRAME = 600;
/** Real row heights, taller than any constant guess and varied (70–150 pt, mean 110): what a transcript of bubbles is. */
const rowHeight = (index: number) => 70 + (index % 5) * 20;

function Row({id}: {id: number}) {
  return <Text testID={`row-${id}`}>{`message ${id}`}</Text>;
}

type Cell = {index: number; top: number; length: number};
type Child = {key: string; top: number; length: number};

/** A cell's outermost native view (what the native side lays out and sends the cell's layout event from). */
function hostOf(
  node: renderer.ReactTestInstance,
): renderer.ReactTestInstance | null {
  if (typeof node.type === 'string') {
    return node;
  }
  for (const child of node.children) {
    if (typeof child === 'string') {
      continue;
    }
    const host = hostOf(child);
    if (host) {
      return host;
    }
  }
  return null;
}

/** The native side of one list: layout, content size, maintainVisibleContentPosition, scroll events. */
type SimulateOptions = {
  /** Row heights (default the 70–150 pt rows above). */
  height?: (index: number) => number;
  /**
   * maintainVisibleContentPosition as the native scroll views do it (UIKit's RCTScrollViewComponentView, Android's
   * MaintainVisibleScrollPositionHelper): the anchor is the first CONTENT CHILD from minIndexForVisible whose bottom is
   * past the offset — VirtualizedList's leading spacer included — and the offset moves by that child's move. The default
   * anchors on the first visible row.
   */
  nativeAnchor?: boolean;
};

function simulate(
  count: number,
  {height = rowHeight, nativeAnchor = false}: SimulateOptions = {},
) {
  const rows = Array.from({length: count}, (_, i) => <Row key={i} id={i} />);
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderWithTheme(<ChatMessageList>{rows}</ChatMessageList>);
  });
  const scroller = () => tree.root.findAllByType(ScrollView)[0]!;
  const flat = () => tree.root.findByType(FlatList);
  const virtualized = () =>
    tree.root.findByType(VirtualizedList).instance as unknown as {
      _scrollRef: unknown;
    };
  let offset = 0;
  let content = 0;
  let time = 0;
  let cells: Cell[] = [];
  /** The content container's children as laid out last (spacers and cells, by React key). */
  let children0: Child[] = [];
  /** Scroll commands the list (or FlatList for it) gave, with whether the reader's finger was down at the time. */
  const commands: Array<{y: number; fingerDown: boolean}> = [];
  let fingerDown = false;
  /** Called after every layout pass (every frame the scroll view would draw). */
  let onFrame: (() => void) | null = null;
  const maxOffset = () => Math.max(0, content - FRAME);
  const clamp = (y: number) => Math.min(Math.max(0, y), maxOffset());
  // Every scroll command the list (or FlatList's own initial-index scroll) gives lands on the simulated scroll view.
  const install = () => {
    const ref = virtualized()._scrollRef as Record<string, unknown> | null;
    if (!ref || (ref as {__simulated?: boolean}).__simulated) {
      return;
    }
    Object.assign(ref, {
      __simulated: true,
      scrollTo: (options: {y?: number}) => {
        offset = clamp(options.y ?? 0);
        commands.push({y: offset, fingerDown});
      },
      scrollToEnd: () => {
        offset = maxOffset();
        commands.push({y: offset, fingerDown});
      },
    });
  };
  const scrollEvent = () => {
    time += 16;
    act(() =>
      scroller().props.onScroll({
        timeStamp: time,
        nativeEvent: {
          contentOffset: {x: 0, y: offset},
          contentSize: {width: 320, height: content},
          layoutMeasurement: {width: 320, height: FRAME},
          contentInset: {top: 0, left: 0, bottom: 0, right: 0},
          zoomScale: 1,
        },
      }),
    );
  };
  /** One native layout pass over what is rendered now; the first visible row keeps its place (maintainVisibleContentPosition). */
  const layout = () => {
    install();
    const anchor = cells.find(cell => cell.top + cell.length > offset);
    // From minIndexForVisible (a child index natively; these lists show no header), the leading spacer counting as a child.
    const mvcp = flat().props.maintainVisibleContentPosition as
      {minIndexForVisible?: number} | undefined;
    const fromChild = children0.slice(mvcp?.minIndexForVisible ?? 0);
    const nativeAnchorChild =
      fromChild.find(child => child.top + child.length > offset) ??
      fromChild[fromChild.length - 1];
    const children = React.Children.toArray(
      scroller().props.children,
    ) as React.ReactElement<Record<string, unknown>>[];
    const pad = StyleSheet.flatten(flat().props.contentContainerStyle) as {
      paddingTop?: number;
      paddingVertical?: number;
    };
    let y = pad.paddingTop ?? pad.paddingVertical ?? 0;
    const next: Cell[] = [];
    const nextChildren: Child[] = [];
    const reports: Array<() => void> = [];
    // The rendered cells by key: each one's native view gets its layout event, as on a device.
    const hosts = new Map<string, renderer.ReactTestInstance | null>();
    for (const cell of tree.root.findAll(
      node =>
        typeof node.type !== 'string' &&
        typeof node.props.cellKey === 'string' &&
        node.props.renderItem !== undefined,
    )) {
      hosts.set(cell.props.cellKey as string, hostOf(cell));
    }
    for (const child of children) {
      const props = child.props;
      if (
        typeof props.cellKey === 'string' &&
        typeof props.index === 'number'
      ) {
        const index = props.index;
        const length = height(index);
        const top = y;
        next.push({index, top, length});
        nextChildren.push({key: String(child.key), top, length});
        const onLayout = hosts.get(props.cellKey as string)?.props.onLayout as
          undefined | ((e: unknown) => void);
        if (onLayout) {
          reports.push(() =>
            onLayout({
              nativeEvent: {layout: {x: 0, y: top, width: 320, height: length}},
            }),
          );
        }
        y += length;
      } else if (String(child.key ?? '').includes('$spacer')) {
        const length = Number((props.style as {height?: number}).height ?? 0);
        nextChildren.push({key: String(child.key), top: y, length});
        y += length;
      }
    }
    const grew = y !== content;
    content = y;
    cells = next;
    if (nativeAnchor) {
      if (nativeAnchorChild && flat().props.maintainVisibleContentPosition) {
        const moved = nextChildren.find(
          child => child.key === nativeAnchorChild.key,
        );
        if (moved) {
          offset += moved.top - nativeAnchorChild.top;
        }
      }
    } else if (anchor && flat().props.maintainVisibleContentPosition) {
      const moved = next.find(cell => cell.index === anchor.index);
      if (moved) {
        offset += moved.top - anchor.top;
      }
    }
    children0 = nextChildren;
    offset = clamp(offset);
    act(() => reports.forEach(report => report()));
    if (grew) {
      act(() => scroller().props.onContentSizeChange(320, content));
    }
    install();
    onFrame?.();
  };
  /** Layout passes and the scroll events they cause until the list stops changing what it renders. */
  const settle = () => {
    for (let pass = 0; pass < 12; pass += 1) {
      const before = cells.map(cell => cell.index).join(',');
      layout();
      scrollEvent();
      act(() => jest.runOnlyPendingTimers());
      layout();
      if (cells.map(cell => cell.index).join(',') === before) {
        return;
      }
    }
  };
  /** The rendered rows cover the viewport: every point of [offset, offset + FRAME) is inside a mounted row. */
  const covered = () => {
    let y = offset;
    for (const cell of cells) {
      if (cell.top <= y && cell.top + cell.length > y) {
        y = cell.top + cell.length;
      }
      if (y >= offset + FRAME) {
        return true;
      }
    }
    return y >= Math.min(offset + FRAME, content);
  };
  // The frame, then the first layout of the tail.
  act(() =>
    scroller().props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 320, height: FRAME}},
    }),
  );
  install();
  settle();
  return {
    get offset() {
      return offset;
    },
    get content() {
      return content;
    },
    get cells() {
      return cells;
    },
    covered,
    /**
     * The reader's finger: a drag toward older messages by `dy` per frame, the list rendering and the scroll view
     * compensating between frames; `check` runs after every layout pass (each frame drawn, batches included).
     */
    get commands() {
      return commands;
    },
    drag(
      frames: number,
      dy: number,
      check: (step: number) => void,
      firstDy: number = dy,
    ) {
      let current = 0;
      onFrame = () => check(current);
      fingerDown = true;
      act(() =>
        scroller().props.onScrollBeginDrag?.({
          nativeEvent: {contentOffset: {x: 0, y: offset}},
        }),
      );
      act(() =>
        flat().props.onScrollBeginDrag?.({
          nativeEvent: {contentOffset: {x: 0, y: offset}},
        }),
      );
      for (let step = 0; step < frames; step += 1) {
        current = step;
        // The scroll view moves by the finger's move since the last frame, from wherever it is now (Android's and
        // UIKit's drag: relative), so a scroll command in between is not undone by the next move.
        offset = clamp(offset - (step === 0 ? firstDy : dy));
        scrollEvent();
        settle();
      }
      fingerDown = false;
      onFrame = null;
    },
    tree,
  };
}

describe('ChatMessageList render window (VirtualizedList with real row heights)', () => {
  it('mounts at the end with the tail measured: the newest rows cover the viewport and no burst renders the thread', () => {
    const list = simulate(400);
    expect(list.offset).toBe(list.content - FRAME);
    expect(list.covered()).toBe(true);
    // The open renders the tail and what the viewport needs, never most of the thread at once (the build-56 stall).
    expect(list.cells.length).toBeLessThanOrEqual(CHAT_LIST_INITIAL_TAIL * 3);
    expect(list.cells[list.cells.length - 1]!.index).toBe(399);
  });

  it.each([100, 400, 2000])(
    'a long drag toward older messages through %i rows keeps the rows under the finger mounted: no window reset, the viewport never blank',
    rows => {
      const list = simulate(rows);
      const blank: number[] = [];
      const firstVisible: number[] = [];
      list.drag(60, 120, step => {
        if (!list.covered()) {
          blank.push(step);
        }
        const top = list.cells.find(
          cell => cell.top + cell.length > list.offset,
        );
        firstVisible.push(top?.index ?? -1);
      });
      expect(blank).toEqual([]);
      // The transcript moves with the finger: the first visible row only goes back in history, a few rows a frame at
      // most (120 pt at 70–150 pt rows), never a jump.
      expect(firstVisible.length).toBeGreaterThan(60);
      for (let i = 1; i < firstVisible.length; i += 1) {
        expect(firstVisible[i]!).toBeLessThanOrEqual(firstVisible[i - 1]!);
        expect(firstVisible[i - 1]! - firstVisible[i]!).toBeLessThanOrEqual(3);
      }
    },
  );

  it('the first drag after opening moves with the finger: the list gives no scroll command while the finger is down', () => {
    // Android: in a freshly opened thread the first drag toward older messages must move the list. The
    // first drag is the one that widens the render window (rows render above the viewport, the content grows above
    // it); its first scroll event is still within the "at the latest" threshold (the touch slop eats most of the first
    // move), so the size reports of the rows filling in above pinned the list back to its end under the finger.
    const list = simulate(400);
    const before = list.commands.length;
    // 400 pt in ten moves, the first one shortened by the touch slop (40 − 21).
    list.drag(10, 40, () => undefined, 19);
    expect(
      list.commands.slice(before).filter(command => command.fingerDown),
    ).toEqual([]);
    // Rows put above are compensated (maintainVisibleContentPosition), so the distance from the end is the finger's.
    expect(Math.round(list.content - FRAME - list.offset)).toBe(19 + 9 * 40);
  });

  it.each([
    ['tall rows', rowHeight],
    [
      'short rows (the tail shorter than the frame)',
      (index: number) => 36 + (index % 3) * 12,
    ],
  ])(
    'the first drag with the native scroll view anchoring (%s): the rows move with the finger, no jump, back at the end after dragging back',
    (_name, height) => {
      const list = simulate(400, {height, nativeAnchor: true});
      const fromEnd = () => Math.round(list.content - FRAME - list.offset);
      expect(fromEnd()).toBe(0);
      const firstVisible: Array<{index: number; top: number}> = [];
      list.drag(10, 30, () => {
        const top = list.cells.find(
          cell => cell.top + cell.length > list.offset,
        );
        if (top) {
          firstVisible.push({
            index: top.index,
            top: Math.round(top.top - list.offset),
          });
        }
      });
      expect(fromEnd()).toBe(300);
      list.drag(10, -30, () => undefined);
      expect(fromEnd()).toBe(0);
    },
  );

  it('RowMetrics: measured heights where known, the assumed height elsewhere, from the content top; order changes rebuild', () => {
    const metrics = new RowMetrics(60);
    metrics.setKeys(['a', 'b', 'c']);
    metrics.setBase(16);
    expect(metrics.layout(2)).toEqual({length: 60, offset: 136, index: 2});
    expect(metrics.record('a', 100)).toBe(true);
    expect(metrics.record('a', 100)).toBe(false);
    expect(metrics.isMeasured('a')).toBe(true);
    expect(metrics.layout(1)).toEqual({length: 60, offset: 116, index: 1});
    expect(metrics.layout(2)).toEqual({length: 60, offset: 176, index: 2});
    // An older row put above: the measured row keeps its height at its new index.
    metrics.setKeys(['z', 'a', 'b', 'c']);
    expect(metrics.layout(1)).toEqual({length: 100, offset: 76, index: 1});
    metrics.setBase(40);
    expect(metrics.layout(0)).toEqual({length: 60, offset: 40, index: 0});
    // A row that leaves the list drops its height: back in later, it is unmeasured.
    metrics.setKeys(['z', 'b', 'c']);
    expect(metrics.isMeasured('a')).toBe(false);
    metrics.setKeys(['a', 'b', 'c']);
    expect(metrics.layout(1)).toEqual({length: 60, offset: 100, index: 1});
  });
});
