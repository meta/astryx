// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageList. These tests check what the view tree sets (a plain FlatList in document order, keys, contexts, layout
 * reports, loading) and what the list asks its scroll view to do (scrollToEnd on mount, append, stream and frame changes;
 * the hidden tail-first frame; the at-latest tracker on user scrolls only), not what VoiceOver or TalkBack read or what a
 * device draws or scrolls.
 */
import React from 'react';
import {
  Animated,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  type NativeScrollEvent,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {selectingPlatform} from '../../test/platform';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findByTestID,
  findByText,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {Markdown} from '../Markdown/Markdown';
import {Spinner} from '../Spinner/Spinner';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ChatMessage} from './ChatMessage';
import {ChatMessageBubble} from './ChatMessageBubble';
import {ChatMessageList} from './ChatMessageList';
import {MeasuredCell} from './internal/rowMetrics';
import {classifyRows, isAtEnd} from './internal/listRules';
import {CHAT_MESSAGE_LIST_CONTRACT} from './ChatMessageList.contract';
import {examples} from './ChatMessageList.examples';
import {
  ChatLayoutContext,
  useChatList,
  useChatRow,
  type ChatLayoutValue,
  type ChatListHandle,
} from './internal/context';
import {RowGap} from './internal/rowGap';
import {
  AnchorSettleContext,
  useAnchorSettle,
  useAnchorSettleSource,
} from '../internal/anchorSettle';
import {
  CHAT_LIST_FITS_REVEAL_CAP_MS,
  CHAT_LIST_FRAME_SETTLE_MS,
  CHAT_LIST_INITIAL_TAIL,
  CHAT_LIST_REST_QUIET_MS,
  CHAT_LIST_LATEST_THRESHOLD,
  CHAT_LIST_OPEN_WINDOW,
  CHAT_LIST_REVEAL_CAP_MS,
  CHAT_LIST_ROW_ESTIMATE,
  CHAT_LIST_START_REACHED_THRESHOLD,
} from './ChatMessageList.styles';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

const mounts: string[] = [];
function Row({id, text}: {id: string; text: string}) {
  React.useEffect(() => {
    mounts.push(id);
  }, [id]);
  const row = useChatRow();
  const list = useChatList();
  return (
    <Text
      testID={`row-${id}`}
      accessibilityHint={`${row?.isLatest === true ? 'latest' : 'earlier'}:${list?.density}`}>
      {text}
    </Text>
  );
}

/** An assistant (or user) message whose bubble holds Markdown, as a streamed reply does. */
function reply(
  words: string,
  sender: 'assistant' | 'user' = 'assistant',
  key = 'r',
) {
  return (
    <ChatMessage key={key} sender={sender}>
      <ChatMessageBubble>
        <Markdown>{words}</Markdown>
      </ChatMessageBubble>
    </ChatMessage>
  );
}

/** A scroll event at `y` of a 1,000 pt content in a 500 pt frame: the end is y = 500 (the fields the list reads; typed as the full event for isAtEnd). */
const event = (y: number, contentHeight = 1000, frameHeight = 500) => ({
  nativeEvent: {
    contentOffset: {x: 0, y},
    contentSize: {width: 300, height: contentHeight},
    layoutMeasurement: {width: 300, height: frameHeight},
  } as unknown as NativeScrollEvent,
});
/** The reader drags to `y` and lets go without momentum. */
const drag = (list: renderer.ReactTestInstance, y: number) => {
  act(() => list.props.onScrollBeginDrag(event(y)));
  act(() => list.props.onScroll(event(y)));
  act(() => list.props.onScrollEndDrag(event(y)));
  act(() => jest.runOnlyPendingTimers());
};
/** The list's own scroll (an append, a stream step): a scroll event with no drag around it. */
const ownScroll = (
  list: renderer.ReactTestInstance,
  y: number,
  contentHeight?: number,
) => act(() => list.props.onScroll(event(y, contentHeight)));
/** The scroll view reports its content laid out (what triggers the list's follow). */
const contentSized = (list: renderer.ReactTestInstance, height = 1000) =>
  act(() => list.props.onContentSizeChange(300, height));
const framed = (list: renderer.ReactTestInstance, height: number) =>
  act(() =>
    list.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 300, height}},
    }),
  );
/** The hidden first frame: the tail laid out and scrolled to its end, then the full rows laid out (the list is live). */
const reveal = (list: () => renderer.ReactTestInstance) => {
  contentSized(list());
  contentSized(list());
  act(() => jest.runOnlyPendingTimers());
};
/**
 * Mounts with the FlatList's scrolls recorded: `scrollToEnd` (before the first layout report, and the layout's button) as
 * `{animated}`, `scrollToOffset` (the end pinned from the reported sizes) as `{animated, offset}`.
 */
function mountList(element: React.ReactElement) {
  const tree = renderWithTheme(element);
  const list = () => tree.root.findByType(FlatList);
  const calls: Array<{animated?: boolean; offset?: number}> = [];
  const instance = list().instance as unknown as {
    scrollToEnd: (options?: {animated?: boolean}) => void;
    scrollToOffset: (options: {offset: number; animated?: boolean}) => void;
  };
  instance.scrollToEnd = jest.fn((options?: {animated?: boolean}) =>
    calls.push(options ?? {}),
  );
  instance.scrollToOffset = jest.fn(
    (options: {offset: number; animated?: boolean}) =>
      calls.push({
        offset: options.offset,
        ...(options.animated === undefined
          ? null
          : {animated: options.animated}),
      }),
  );
  // Under an overlaid dock the list asks the scroll view itself (`getScrollResponder().scrollToEnd`): recorded the same way.
  (
    instance as unknown as {getScrollResponder: () => unknown}
  ).getScrollResponder = () => ({
    scrollToEnd: (options?: {animated?: boolean}) => calls.push(options ?? {}),
  });
  // The frame's first layout report (a 500 pt frame): with it every pin is an exact offset (content − frame).
  act(() =>
    list().props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 500}},
    }),
  );
  return {tree, list, calls};
}
/** The list's opacity: the Animated value in its style (0 until the mount's scroll landed, then driven to 1 natively). */
const opacityOf = (list: renderer.ReactTestInstance): number => {
  const style = flattenedStyle(list) as {
    opacity?: number | {__getValue?: () => number};
  };
  const value = style.opacity;
  return typeof value === 'number' ? value : (value?.__getValue?.() ?? 1);
};

/** Keyboard focus moves into a row's cell (the focus event a view inside it bubbles), by the cell's position. */
const focusCell = (tree: renderer.ReactTestRenderer, at: 'newest' | number) => {
  const cells = tree.root.findAll(node => node.type === MeasuredCell);
  const cell = at === 'newest' ? cells[cells.length - 1]! : cells[at]!;
  const host = cell.find(
    node =>
      typeof node.type === 'string' && typeof node.props.onFocus === 'function',
  );
  act(() => host.props.onFocus({nativeEvent: {}}));
};

/** Each cell reports its laid-out height (the row metrics' offsets come from these). */
const sizeCells = (tree: renderer.ReactTestRenderer, heights: number[]) => {
  const cells = tree.root.findAll(node => node.type === MeasuredCell);
  cells.forEach((cell, i) => {
    const host = cell.find(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function',
    );
    act(() =>
      host.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: heights[i]}},
      }),
    );
  });
};

describe('ChatMessageList', () => {
  beforeEach(() => {
    mounts.length = 0;
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults (density balanced, align bottom, isStreaming false) and the imported action type', () => {
    expect(Object.keys(CHAT_MESSAGE_LIST_CONTRACT.core)).toEqual([
      'children',
      'emptyState',
      'scrollToTopAction',
      'density',
      'gap',
      'align',
      'isStreaming',
      'announceOnComplete',
      'renderScrollComponent',
      'keyboardDismissMode',
    ]);
    expect(CHAT_MESSAGE_LIST_CONTRACT.divergesFromUpstream).toEqual([
      'announceOnComplete',
      'renderScrollComponent',
      'keyboardDismissMode',
    ]);
    expect(CHAT_MESSAGE_LIST_CONTRACT.core.keyboardDismissMode).toMatchObject({
      kind: 'enum',
      values: ['none', 'on-drag', 'interactive'],
    });
    expect(CHAT_MESSAGE_LIST_CONTRACT.core.align?.default).toBe('bottom');
    expect(CHAT_MESSAGE_LIST_CONTRACT.core.isStreaming?.default).toBe(false);
    expect(CHAT_MESSAGE_LIST_CONTRACT.typeOverrides).toEqual([
      'scrollToTopAction',
    ]);
  });

  it('keyboardDismissMode: on-drag by default, passed through to the list', () => {
    const tree = renderWithTheme(
      <ChatMessageList>
        <Row key="a" id="a" text="first" />
      </ChatMessageList>,
    );
    expect(tree.root.findByType(FlatList).props.keyboardDismissMode).toBe(
      'on-drag',
    );
    const interactive = renderWithTheme(
      <ChatMessageList keyboardDismissMode="interactive">
        <Row key="a" id="a" text="first" />
      </ChatMessageList>,
    );
    expect(
      interactive.root.findByType(FlatList).props.keyboardDismissMode,
    ).toBe('interactive');
  });

  it('a plain FlatList in document order: oldest first, keyed by the caller keys; the newest (last) cell is marked latest', () => {
    const tree = renderWithTheme(
      <ChatMessageList density="compact">
        <Row key="a" id="a" text="first" />
        <Row key="b" id="b" text="second" />
      </ChatMessageList>,
    );
    const list = tree.root.findByType(FlatList);
    expect(list.props.inverted).toBeUndefined();
    expect(
      list.props.data.map((item: React.ReactElement) =>
        list.props.keyExtractor(item),
      ),
    ).toEqual(['.$a', '.$b']);
    expect(findByTestID(tree.root, 'row-b').props.accessibilityHint).toBe(
      'latest:compact',
    );
    expect(findByTestID(tree.root, 'row-a').props.accessibilityHint).toBe(
      'earlier:compact',
    );
    // Rows put above the first visible one (older messages, the mount's earlier rows) keep it in place; following the
    // end is the list's own logic, not an autoscroll threshold.
    expect(list.props.maintainVisibleContentPosition).toEqual({
      minIndexForVisible: 1,
    });
    expect(list.props.onStartReachedThreshold).toBe(
      CHAT_LIST_START_REACHED_THRESHOLD,
    );
    expect(list.props.onEndReached).toBeUndefined();
  });

  it('mounts at the end, tail-first in one commit: the whole thread as data, the first render region the tail (initialScrollIndex + initialNumToRender), transparent until a scroll event shows the end, pinned from the reported sizes', () => {
    const many = Array.from({length: CHAT_LIST_INITIAL_TAIL + 20}, (_, i) => (
      <Row key={i} id={String(i)} text="x" />
    ));
    const timing = jest.spyOn(Animated, 'timing');
    const {tree, list, calls} = mountList(
      <ChatMessageList>{many}</ChatMessageList>,
    );
    expect(list().props.data).toHaveLength(CHAT_LIST_INITIAL_TAIL + 20);
    expect(list().props.initialScrollIndex).toBe(20);
    expect(list().props.initialNumToRender).toBe(CHAT_LIST_INITIAL_TAIL);
    // Rows never laid out are assumed a constant height, so the region above the first one has its room from the start
    // (offsets from the content's top padding); every cell reports its own height (CellRendererComponent), so the list
    // keeps measuring with getItemLayout set (ChatMessageList.window.test.tsx plays the layout).
    const top =
      (
        StyleSheet.flatten(list().props.contentContainerStyle) as {
          paddingVertical?: number;
        }
      ).paddingVertical ?? 0;
    expect(list().props.getItemLayout(list().props.data, 7)).toEqual({
      length: CHAT_LIST_ROW_ESTIMATE,
      offset: top + 7 * CHAT_LIST_ROW_ESTIMATE,
      index: 7,
    });
    expect(list().props.CellRendererComponent).toBeDefined();
    expect(opacityOf(list())).toBe(0);
    // The newest row is the latest from the first frame.
    expect(
      findByTestID(tree.root, `row-${CHAT_LIST_INITIAL_TAIL + 19}`).props
        .accessibilityHint,
    ).toBe('latest:balanced');
    // The first size report pins the end from the two reported sizes (1,000 of content in the 500 frame).
    contentSized(list());
    expect(calls).toEqual([{offset: 500, animated: false}]);
    // Until the reader's first drag the window is the viewport only: nothing renders above it at rest.
    expect(list().props.windowSize).toBe(CHAT_LIST_OPEN_WINDOW);
    // Not shown yet: the end is not verified on screen. A scroll event short of it changes nothing; the one at the end
    // reveals — an opacity driven to 1 on the native driver, no React commit.
    expect(timing).not.toHaveBeenCalled();
    ownScroll(list(), 400);
    act(() => jest.advanceTimersByTime(1));
    expect(timing).not.toHaveBeenCalled();
    // … on the frame after it (the frame on screen at the event can still be the pre-pin one; the renderer's
    // requestAnimationFrame is a zero timer, so one tick — never the 300 ms cap).
    ownScroll(list(), 500);
    expect(timing).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({toValue: 1, useNativeDriver: true}),
    );
    ownScroll(list(), 500);
    expect(timing).toHaveBeenCalledTimes(1);
    // A later size report with the same rows (a row's image loaded, a row measured above) is followed on the next frame
    // — it may lie above the visible rows, where the scroll view's own compensation lands first — once for however
    // many reports, from the latest height, and only when the offset is not at the end already.
    const before = calls.length;
    contentSized(list(), 1200);
    contentSized(list(), 1250);
    expect(calls.slice(before)).toEqual([]);
    act(() => jest.advanceTimersByTime(1));
    expect(calls.slice(before)).toEqual([{offset: 750, animated: false}]);
    // Compensated by the scroll view (a scroll event already at the new end): no pin.
    ownScroll(list(), 800, 1300);
    contentSized(list(), 1300);
    act(() => jest.advanceTimersByTime(1));
    expect(calls.slice(before)).toEqual([{offset: 750, animated: false}]);
    // The initial index is read once: an appended row does not move it.
    act(() =>
      tree.update(
        themedElement(
          <ChatMessageList>
            {[...many, <Row key="new" id="new" text="x" />]}
          </ChatMessageList>,
        ),
      ),
    );
    expect(list().props.initialScrollIndex).toBe(20);
    // The list's own scroll to the index failing (no frame yet) pins the end too.
    calls.length = 0;
    act(() =>
      list().props.onScrollToIndexFailed({
        index: 20,
        highestMeasuredFrameIndex: 0,
        averageItemLength: 0,
      }),
    );
    expect(calls).toEqual([{offset: 800, animated: false}]);
    // The first drag hands the rows above to FlatList's default window (and, away from the end, stops the pins).
    drag(list(), 100);
    expect(list().props.windowSize).toBeUndefined();
    const afterDrag = calls.length;
    contentSized(list(), 1300);
    expect(calls.slice(afterDrag)).toEqual([]);
    timing.mockRestore();
  });

  it("sends one settle notice to anchored surfaces on its rows once a scroll comes to rest (a wheel scroll has no drag or momentum end), and passes an outer container's notices through", () => {
    const settled = jest.fn();
    function Anchored() {
      useAnchorSettle(true, settled);
      return null;
    }
    let outerNotify = () => {};
    function Outer({children}: {children: React.ReactNode}) {
      const settle = useAnchorSettleSource();
      outerNotify = settle.notify;
      return (
        <AnchorSettleContext.Provider value={settle.source}>
          {children}
        </AnchorSettleContext.Provider>
      );
    }
    const {list} = mountList(
      <Outer>
        <ChatMessageList>
          <Row key="a" id="a" text="x" />
          <Anchored key="b" />
        </ChatMessageList>
      </Outer>,
    );
    reveal(list);
    settled.mockClear();
    // Wheel steps a frame apart: no notice while they come.
    for (const y of [480, 440, 400, 360]) {
      ownScroll(list(), y);
      act(() => jest.advanceTimersByTime(16));
    }
    expect(settled).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(CHAT_LIST_REST_QUIET_MS + 1));
    expect(settled).toHaveBeenCalledTimes(1);
    act(() => outerNotify());
    expect(settled).toHaveBeenCalledTimes(2);
  });

  it("a short thread never scrolls and is shown once UIKit's rest is known (the adjustment's scroll event sizes the container to the visible height) or at the short cap; a thread whose end no scroll event confirms is shown at the cap", () => {
    jest.clearAllTimers();
    const timing = jest.spyOn(Animated, 'timing');
    const short = mountList(
      <ChatMessageList>
        <Row key="a" id="a" text="x" />
      </ChatMessageList>,
    );
    expect(short.list().props.initialScrollIndex).toBeUndefined();
    expect(opacityOf(short.list())).toBe(0);
    // Content that fits: no scroll at all (the scroll view's own adjustment holds the rest); no adjustment event comes
    // here, so it shows at the short cap.
    contentSized(short.list(), 300);
    expect(short.calls).toEqual([]);
    // Rows that fit have nothing above them: the first-visible-row compensation is off (it would shift the offset when
    // the bottom-anchored container's height changes) — except while a page of older messages loads, which may land above.
    expect(short.list().props.maintainVisibleContentPosition).toBeUndefined();
    act(() => jest.advanceTimersByTime(1));
    expect(timing).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(CHAT_LIST_FITS_REVEAL_CAP_MS));
    expect(timing).toHaveBeenCalledTimes(1);
    // Under a system bar UIKit rests the content at −adjustedTop and sends a scroll event: the container takes the
    // visible height (frame − that inset) as its minimum and the list shows on the frame after; its report of that
    // size is still fitting rows — no scroll, then or after a frame change's settle.
    const barred = mountList(
      <ChatMessageList>
        <Row key="a" id="a" text="x" />
      </ChatMessageList>,
    );
    contentSized(barred.list(), 500);
    expect(
      flattenedStyle({
        props: {style: barred.list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({flexGrow: 0, minHeight: 500});
    // UIKit sets the rest once (one event): taken after a quiet frame (a bounce back sends a new offset every frame).
    act(() =>
      barred.list().props.onScroll({
        nativeEvent: {
          contentOffset: {x: 0, y: -116},
          contentSize: {width: 300, height: 500},
          layoutMeasurement: {width: 300, height: 500},
        },
      }),
    );
    expect(
      flattenedStyle({
        props: {style: barred.list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({flexGrow: 0, minHeight: 500});
    act(() => jest.advanceTimersByTime(CHAT_LIST_REST_QUIET_MS + 1));
    expect(
      flattenedStyle({
        props: {style: barred.list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({flexGrow: 0, minHeight: 384});
    // A bounce back (−40, −20, −5 a frame apart) then the rest again: only the final rest counts, the inset stays 116.
    for (const y of [-40, -20, -5]) {
      act(() =>
        barred.list().props.onScroll({
          nativeEvent: {
            contentOffset: {x: 0, y},
            contentSize: {width: 300, height: 384},
            layoutMeasurement: {width: 300, height: 500},
          },
        }),
      );
      act(() => jest.advanceTimersByTime(16));
    }
    act(() =>
      barred.list().props.onScroll({
        nativeEvent: {
          contentOffset: {x: 0, y: -116},
          contentSize: {width: 300, height: 384},
          layoutMeasurement: {width: 300, height: 500},
        },
      }),
    );
    act(() => jest.advanceTimersByTime(CHAT_LIST_REST_QUIET_MS + 1));
    expect(
      flattenedStyle({
        props: {style: barred.list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({minHeight: 384});
    // Shown once (the rest event armed the reveal for the frame after it), whatever came later.
    expect(timing).toHaveBeenCalledTimes(2);
    contentSized(barred.list(), 384);
    framed(barred.list(), 300);
    act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
    expect(
      flattenedStyle({
        props: {style: barred.list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({minHeight: 184});
    expect(barred.calls).toEqual([]);
    // Taller than the frame, reports keep coming (a reply streaming in as the thread opens), no scroll event: the cap.
    const busy = mountList(
      <ChatMessageList isStreaming>
        {Array.from({length: 12}, (_, i) => (
          <Row key={i} id={String(i)} text="x" />
        ))}
      </ChatMessageList>,
    );
    for (let step = 0; step < 8; step += 1) {
      contentSized(busy.list(), 1300 + step);
      act(() => jest.advanceTimersByTime(10));
    }
    expect(timing).toHaveBeenCalledTimes(2);
    act(() => jest.advanceTimersByTime(CHAT_LIST_REVEAL_CAP_MS));
    expect(timing).toHaveBeenCalledTimes(3);
    ownScroll(busy.list(), 807, 1307);
    act(() => jest.advanceTimersByTime(1));
    expect(timing).toHaveBeenCalledTimes(3);
    timing.mockRestore();
  });

  it('follows an append while at the latest (animated, once per frame); a stream step without animation; nothing while the reader is scrolled up', () => {
    const view = (texts: string[], streaming = false) => (
      <ChatMessageList isStreaming={streaming}>
        {texts.map((text, i) => (
          <Row key={i} id={String(i)} text={text} />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b']));
    reveal(list);
    calls.length = 0;
    // Append at the latest: the new row's size report is followed with animation, in the same pass, to content − frame.
    act(() => tree.update(themedElement(view(['a', 'b', 'c']))));
    contentSized(list(), 1100);
    expect(calls).toEqual([{offset: 600, animated: true}]);
    // A streaming step (same rows, the last grows): followed without animation, one pin per size report.
    calls.length = 0;
    act(() => tree.update(themedElement(view(['a', 'b', 'c d'], true))));
    contentSized(list(), 1120);
    contentSized(list(), 1140);
    expect(calls).toEqual([
      {offset: 620, animated: false},
      {offset: 640, animated: false},
    ]);
    // The list's own scroll events never change the tracker; a drag away does, and then nothing follows.
    calls.length = 0;
    ownScroll(list(), 100);
    act(() => tree.update(themedElement(view(['a', 'b', 'c d e'], true))));
    contentSized(list(), 1160);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([{offset: 660, animated: false}]);
    calls.length = 0;
    drag(list(), 100);
    act(() =>
      tree.update(themedElement(view(['a', 'b', 'c d e', 'f'], false))),
    );
    contentSized(list(), 1300);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
    // Dragging back to the end re-arms following.
    drag(list(), 800);
    act(() => tree.update(themedElement(view(['a', 'b', 'c d e', 'f', 'g']))));
    contentSized(list(), 1400);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([{offset: 900, animated: true}]);
  });

  it('keyboard focus inside the list: a scroll it makes (a focused row scrolled into view) moves "at the latest" as a drag does; outside the list the list\'s own scrolls keep it', () => {
    const view = (texts: string[]) => (
      <ChatMessageList>
        {texts.map((text, i) => (
          <Row key={i} id={String(i)} text={text} />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b']));
    reveal(list);
    // The mount's pin lands at the end (its scroll event).
    ownScroll(list(), 500);
    calls.length = 0;
    // Focus walks up the thread: the scroll view scrolls the focused row into view (no drag). The rows rendering above
    // report sizes: nothing pins the end under the focused row, and an append lights the button instead of following.
    act(() => list().props.onFocus({nativeEvent: {}}));
    ownScroll(list(), 100);
    contentSized(list(), 1040);
    act(() => jest.runOnlyPendingTimers());
    act(() => tree.update(themedElement(view(['a', 'b', 'c']))));
    contentSized(list(), 1140);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
    // Focus moves to another row (blur, then focus) and back down to the newest row, at the end: following resumes.
    act(() => list().props.onBlur({nativeEvent: {}}));
    act(() => list().props.onFocus({nativeEvent: {}}));
    ownScroll(list(), 640, 1140);
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 1240);
    expect(calls).toEqual([{offset: 740, animated: true}]);
    // Focus leaves the list (the composer): the list's own scroll away from the end changes nothing, as before.
    calls.length = 0;
    act(() => list().props.onBlur({nativeEvent: {}}));
    ownScroll(list(), 100, 1240);
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd', 'e']))));
    contentSized(list(), 1340);
    expect(calls).toEqual([{offset: 840, animated: true}]);
  });

  it("keyboard focus on the newest row: the list's own animated follow to a new message keeps following, frame by frame, and a reply streaming in during it is followed too", () => {
    const view = (texts: string[], streaming = false) => (
      <ChatMessageList isStreaming={streaming}>
        {texts.map((text, i) => (
          <Row key={i} id={String(i)} text={text} />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b']));
    reveal(list);
    calls.length = 0;
    act(() => list().props.onFocus({nativeEvent: {}}));
    // A new message: the follow is animated; its first frames are short of the new end (600).
    act(() => tree.update(themedElement(view(['a', 'b', 'c']))));
    contentSized(list(), 1100);
    expect(calls).toEqual([{offset: 600, animated: true}]);
    ownScroll(list(), 520, 1100);
    // The reply streams in during the scroll: each size report is followed.
    act(() => tree.update(themedElement(view(['a', 'b', 'c d'], true))));
    contentSized(list(), 1140);
    contentSized(list(), 1180);
    expect(calls).toEqual([
      {offset: 600, animated: true},
      {offset: 640, animated: false},
      {offset: 680, animated: false},
    ]);
    // Landed at the end; a focus scroll after that, away from the end, is the reader's again.
    ownScroll(list(), 680, 1180);
    act(() => jest.advanceTimersByTime(1000));
    calls.length = 0;
    ownScroll(list(), 100, 1180);
    act(() => tree.update(themedElement(view(['a', 'b', 'c d', 'e']))));
    contentSized(list(), 1280);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
  });

  it("keyboard focus inside the list: a re-pin that does not move the list (a frame change's settle at the end) leaves the next focus scroll the reader's", () => {
    const view = (texts: string[]) => (
      <ChatMessageList>
        {texts.map((text, i) => (
          <Row key={i} id={String(i)} text={text} />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b']));
    reveal(list);
    ownScroll(list(), 500);
    // The frame shrinks (the keyboard): the pin moves the list to the new end, its scroll event lands there; the
    // settle's re-pin then finds the list at the end.
    framed(list(), 400);
    act(() => list().props.onScroll(event(600, 1000, 400)));
    act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
    // Within the 500 ms window of that re-pin, focus walks up: the reader's scroll, so nothing follows any more.
    calls.length = 0;
    act(() => list().props.onFocus({nativeEvent: {}}));
    act(() => list().props.onScroll(event(100, 1000, 400)));
    act(() => tree.update(themedElement(view(['a', 'b', 'c']))));
    contentSized(list(), 1100);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
  });

  it('keyboard focus walked up the thread and back down to the newest row follows again, though the focus scroll stops short of the end', () => {
    const view = (texts: string[]) => (
      <ChatMessageList>
        {texts.map((text, i) => (
          <Row key={i} id={String(i)} text={text} />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
    reveal(list);
    ownScroll(list(), 500);
    // Shift+Tab up the thread: the focus scrolls take the list away from the end; following stops.
    act(() => list().props.onFocus({nativeEvent: {}}));
    focusCell(tree, 0);
    ownScroll(list(), 100);
    // Tab back down: the scroll view scrolls the newest row into view first (400 px short of the end), then the row's
    // focus event comes.
    focusCell(tree, 1);
    ownScroll(list(), 100);
    focusCell(tree, 'newest');
    // Focus moves on to the composer (out of the list), then a message is sent: followed.
    act(() => list().props.onBlur({nativeEvent: {}}));
    calls.length = 0;
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 1100);
    expect(calls).toEqual([{offset: 600, animated: true}]);
  });

  it('keyboard focus entering an older row near the end, its focus scroll landing just before the focus event: following stops (the button shows), a re-measure does not pin that row back, and a walk back to the newest row follows again', () => {
    const scrolls: boolean[] = [];
    const layout: ChatLayoutValue = {
      density: 'balanced',
      registerList: () => undefined,
      reportScroll: atLatest => scrolls.push(atLatest),
      reportAdded: () => undefined,
    };
    const view = (texts: string[]) => (
      <ChatLayoutContext.Provider value={layout}>
        <ChatMessageList>
          {texts.map((text, i) => (
            <Row key={i} id={String(i)} text={text} />
          ))}
        </ChatMessageList>
      </ChatLayoutContext.Provider>
    );
    const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
    reveal(list);
    ownScroll(list(), 500);
    // Tab into the list onto an older row: the focus scroll (on Android, the focus reveal clearing the header) moves
    // the list 11 pt up, within the at-the-latest distance, before the focus event comes.
    ownScroll(list(), 489);
    focusCell(tree, 0);
    act(() => list().props.onFocus({nativeEvent: {}}));
    expect(scrolls[scrolls.length - 1]).toBe(false);
    // A row re-measures 76 pt taller: not followed, so the focused row stays where the focus scroll put it.
    calls.length = 0;
    contentSized(list(), 1076);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
    // Tab back down to the newest row (its focus scroll stops short of the end): following again.
    ownScroll(list(), 560, 1076);
    focusCell(tree, 'newest');
    expect(scrolls[scrolls.length - 1]).toBe(true);
  });

  it('keyboard focus entering an older row while a new message is being followed (before its first scroll event): following stays on and the follow finishes', () => {
    const scrolls: boolean[] = [];
    const layout: ChatLayoutValue = {
      density: 'balanced',
      registerList: () => undefined,
      reportScroll: atLatest => scrolls.push(atLatest),
      reportAdded: () => undefined,
    };
    const view = (texts: string[]) => (
      <ChatLayoutContext.Provider value={layout}>
        <ChatMessageList>
          {texts.map((text, i) => (
            <Row key={i} id={String(i)} text={text} />
          ))}
        </ChatMessageList>
      </ChatLayoutContext.Provider>
    );
    const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
    reveal(list);
    ownScroll(list(), 500);
    // A new message: the animated follow to 600 starts; keyboard focus lands on an older row before its first frame.
    calls.length = 0;
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 1100);
    expect(calls).toEqual([{offset: 600, animated: true}]);
    focusCell(tree, 0);
    act(() => list().props.onFocus({nativeEvent: {}}));
    // The follow's frames: short of the end, then at it.
    ownScroll(list(), 550, 1100);
    ownScroll(list(), 600, 1100);
    expect(scrolls).not.toContain(false);
  });

  it("a drag that stops a new message's follow short of the end, then keyboard focus on an older row: following stops and a re-measure does not move that row", () => {
    const scrolls: boolean[] = [];
    const layout: ChatLayoutValue = {
      density: 'balanced',
      registerList: () => undefined,
      reportScroll: atLatest => scrolls.push(atLatest),
      reportAdded: () => undefined,
    };
    const view = (texts: string[]) => (
      <ChatLayoutContext.Provider value={layout}>
        <ChatMessageList>
          {texts.map((text, i) => (
            <Row key={i} id={String(i)} text={text} />
          ))}
        </ChatMessageList>
      </ChatLayoutContext.Provider>
    );
    const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
    reveal(list);
    ownScroll(list(), 500);
    // A new message: the follow to 600 starts; one frame lands at 520.
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 1100);
    ownScroll(list(), 520, 1100);
    // The reader's finger takes the list and lets go at 590 (10 pt short of the end, within the at-the-latest
    // distance: still following).
    act(() => list().props.onScrollBeginDrag(event(560, 1100)));
    act(() => list().props.onScroll(event(590, 1100)));
    act(() => list().props.onScrollEndDrag(event(590, 1100)));
    act(() => jest.advanceTimersByTime(2000));
    // Tab onto an older row, with no scroll: judged on the last scroll, short of the very end.
    focusCell(tree, 0);
    act(() => list().props.onFocus({nativeEvent: {}}));
    expect(scrolls[scrolls.length - 1]).toBe(false);
    calls.length = 0;
    contentSized(list(), 1176);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
  });

  it('keyboard focus entering an older row during a fling that rests short of the end, or during a held drag released there: following stops and a re-measure does not move that row', () => {
    for (const withFling of [true, false]) {
      const scrolls: boolean[] = [];
      const layout: ChatLayoutValue = {
        density: 'balanced',
        registerList: () => undefined,
        reportScroll: atLatest => scrolls.push(atLatest),
        reportAdded: () => undefined,
      };
      const view = (texts: string[]) => (
        <ChatLayoutContext.Provider value={layout}>
          <ChatMessageList>
            {texts.map((text, i) => (
              <Row key={i} id={String(i)} text={text} />
            ))}
          </ChatMessageList>
        </ChatLayoutContext.Provider>
      );
      const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
      reveal(list);
      ownScroll(list(), 500);
      act(() => list().props.onScrollBeginDrag(event(500)));
      act(() => list().props.onScroll(event(470)));
      if (withFling) {
        act(() => list().props.onMomentumScrollBegin(event(470)));
        act(() => list().props.onScrollEndDrag(event(470)));
      }
      // Tab onto an older row while the reader's scroll still moves the list.
      focusCell(tree, 0);
      act(() => list().props.onFocus({nativeEvent: {}}));
      act(() => list().props.onScroll(event(490)));
      // The scroll rests 10 pt short of the end (within the drag's at-the-latest distance).
      if (withFling) {
        act(() => list().props.onMomentumScrollEnd(event(490)));
      } else {
        act(() => list().props.onScrollEndDrag(event(490)));
      }
      act(() => jest.runOnlyPendingTimers());
      expect(scrolls[scrolls.length - 1]).toBe(false);
      calls.length = 0;
      contentSized(list(), 1076);
      act(() => jest.runOnlyPendingTimers());
      expect(calls).toEqual([]);
      act(() => tree.unmount());
    }
  });

  it("the layout's scroll-to-latest button with keyboard focus on an older row: its own scroll reports nothing on the way", () => {
    const scrolls: boolean[] = [];
    let handle: ChatListHandle | null = null;
    const layout: ChatLayoutValue = {
      density: 'balanced',
      registerList: h => {
        handle = h;
      },
      reportScroll: atLatest => scrolls.push(atLatest),
      reportAdded: () => undefined,
    };
    const {tree, list} = mountList(
      <ChatLayoutContext.Provider value={layout}>
        <ChatMessageList>
          {['a', 'b', 'c'].map((text, i) => (
            <Row key={i} id={String(i)} text={text} />
          ))}
        </ChatMessageList>
      </ChatLayoutContext.Provider>,
    );
    reveal(list);
    ownScroll(list(), 500);
    drag(list(), 200);
    focusCell(tree, 0);
    act(() => list().props.onFocus({nativeEvent: {}}));
    scrolls.length = 0;
    act(() => handle!.scrollToLatest());
    ownScroll(list(), 350);
    ownScroll(list(), 500);
    expect(scrolls).toEqual([true]);
  });

  it('keyboard focus on an older row, a drag or fling back toward the end that rests short: the scroll-to-latest state does not change on the way (the button does not hide and show again)', () => {
    for (const withFling of [false, true]) {
      const scrolls: boolean[] = [];
      const layout: ChatLayoutValue = {
        density: 'balanced',
        registerList: () => undefined,
        reportScroll: atLatest => scrolls.push(atLatest),
        reportAdded: () => undefined,
      };
      const {tree, list} = mountList(
        <ChatLayoutContext.Provider value={layout}>
          <ChatMessageList>
            {['a', 'b', 'c'].map((text, i) => (
              <Row key={i} id={String(i)} text={text} />
            ))}
          </ChatMessageList>
        </ChatLayoutContext.Provider>,
      );
      reveal(list);
      ownScroll(list(), 500);
      focusCell(tree, 0);
      act(() => list().props.onFocus({nativeEvent: {}}));
      drag(list(), 300);
      expect(scrolls).toEqual([false]);
      // Back toward the end: frames 450, 490 (inside the 24 pt distance), resting at 490.
      act(() => list().props.onScrollBeginDrag(event(300)));
      act(() => list().props.onScroll(event(450)));
      act(() => list().props.onScroll(event(490)));
      if (withFling) {
        act(() => list().props.onMomentumScrollBegin(event(490)));
        act(() => list().props.onScrollEndDrag(event(490)));
        act(() => list().props.onScroll(event(492)));
        act(() => list().props.onMomentumScrollEnd(event(492)));
      } else {
        act(() => list().props.onScrollEndDrag(event(490)));
      }
      act(() => jest.runOnlyPendingTimers());
      expect(scrolls).toEqual([false]);
      act(() => tree.unmount());
    }
  });

  it('keyboard focus on an older row, a message arrives during a drag or fling away from the end: the scroll-to-latest button gets its New messages label when the scroll rests', () => {
    for (const withFling of [false, true]) {
      const scrolls: boolean[] = [];
      let added = 0;
      const layout: ChatLayoutValue = {
        density: 'balanced',
        registerList: () => undefined,
        reportScroll: atLatest => scrolls.push(atLatest),
        reportAdded: () => {
          added += 1;
        },
      };
      const view = (texts: string[]) => (
        <ChatLayoutContext.Provider value={layout}>
          <ChatMessageList>
            {texts.map((text, i) => (
              <Row key={i} id={String(i)} text={text} />
            ))}
          </ChatMessageList>
        </ChatLayoutContext.Provider>
      );
      const {tree, list} = mountList(view(['a', 'b', 'c']));
      reveal(list);
      ownScroll(list(), 500);
      focusCell(tree, 0);
      act(() => list().props.onFocus({nativeEvent: {}}));
      // Away from the end; a new message arrives while the reader's scroll moves.
      act(() => list().props.onScrollBeginDrag(event(500)));
      act(() => list().props.onScroll(event(400)));
      act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
      contentSized(list(), 1100);
      act(() => list().props.onScroll(event(300, 1100)));
      if (withFling) {
        act(() => list().props.onMomentumScrollBegin(event(300, 1100)));
        act(() => list().props.onScrollEndDrag(event(300, 1100)));
        act(() => list().props.onScroll(event(250, 1100)));
        act(() => list().props.onMomentumScrollEnd(event(250, 1100)));
      } else {
        act(() => list().props.onScrollEndDrag(event(300, 1100)));
      }
      act(() => jest.runOnlyPendingTimers());
      expect(scrolls).toEqual([false]);
      expect(added).toBe(1);
      act(() => tree.unmount());
    }
  });

  // The focus × scroll case table (the pull request's description lists the same cells): what starts the scroll, when
  // keyboard focus lands (before it starts, while it moves, after it rests), on the newest or an older row. Each cell
  // ends with a 76 pt re-measure: a pin means the list is still following.
  type FocusRow = 'newest' | 'older';
  const FOCUS_CELLS: ReadonlyArray<{
    scroll: string;
    when: string;
    following: Record<FocusRow, boolean>;
    play: (s: FocusMatrix, row: FocusRow) => void;
  }> = [
    {
      scroll: 'own follow (an append)',
      when: 'before',
      following: {newest: true, older: true},
      play: (s, row) => {
        s.focus(row);
        s.append();
        s.frame(550, 1100);
        s.frame(600, 1100);
      },
    },
    {
      scroll: 'own follow (an append)',
      when: 'during',
      following: {newest: true, older: true},
      play: (s, row) => {
        s.append();
        s.focus(row);
        s.frame(550, 1100);
        s.frame(600, 1100);
      },
    },
    {
      scroll: 'own follow (an append)',
      when: 'after',
      following: {newest: true, older: true},
      play: (s, row) => {
        s.append();
        s.frame(550, 1100);
        s.frame(600, 1100);
        s.focus(row);
      },
    },
    {
      scroll: 'reader drag',
      when: 'before',
      following: {newest: true, older: false},
      play: (s, row) => {
        s.focus(row);
        s.dragTo(490);
      },
    },
    {
      scroll: 'reader drag',
      when: 'during',
      following: {newest: true, older: false},
      play: (s, row) => {
        s.dragTo(490, () => s.focus(row));
      },
    },
    {
      scroll: 'reader drag',
      when: 'after',
      following: {newest: true, older: false},
      play: (s, row) => {
        s.dragTo(490);
        s.focus(row);
      },
    },
    {
      scroll: 'fling',
      when: 'before',
      following: {newest: true, older: false},
      play: (s, row) => {
        s.focus(row);
        s.flingTo(490);
      },
    },
    {
      scroll: 'fling',
      when: 'during',
      following: {newest: true, older: false},
      play: (s, row) => {
        s.flingTo(490, () => s.focus(row));
      },
    },
    {
      scroll: 'fling',
      when: 'after',
      following: {newest: true, older: false},
      play: (s, row) => {
        s.flingTo(490);
        s.focus(row);
      },
    },
    {
      scroll: "the layout's scroll-to-latest button",
      when: 'before',
      following: {newest: true, older: true},
      play: (s, row) => {
        s.dragTo(200);
        s.focus(row);
        s.button();
        s.frame(350);
        s.frame(500);
      },
    },
    {
      scroll: "the layout's scroll-to-latest button",
      when: 'during',
      following: {newest: true, older: true},
      play: (s, row) => {
        s.dragTo(200);
        s.button();
        s.frame(350);
        s.focus(row);
        s.frame(500);
      },
    },
    {
      scroll: "the layout's scroll-to-latest button",
      when: 'after',
      following: {newest: true, older: true},
      play: (s, row) => {
        s.dragTo(200);
        s.button();
        s.frame(350);
        s.frame(500);
        s.focus(row);
      },
    },
    {
      scroll: 'the focus scroll',
      when: 'after the focus event',
      following: {newest: true, older: false},
      play: (s, row) => {
        s.focus(row);
        s.frame(489);
      },
    },
    {
      scroll: 'the focus scroll',
      when: 'before the focus event',
      following: {newest: true, older: false},
      play: (s, row) => {
        s.frame(489);
        s.focus(row);
      },
    },
  ];
  type FocusMatrix = {
    focus: (row: FocusRow) => void;
    append: () => void;
    frame: (y: number, content?: number) => void;
    dragTo: (y: number, midway?: () => void) => void;
    flingTo: (y: number, midway?: () => void) => void;
    button: () => void;
  };
  for (const cell of FOCUS_CELLS) {
    for (const row of ['newest', 'older'] as const) {
      it(`focus × scroll: ${cell.scroll}, focus ${cell.when}, on the ${row} row: ${cell.following[row] ? 'keeps following' : 'stops following'}`, () => {
        let handle: ChatListHandle | null = null;
        const layout: ChatLayoutValue = {
          density: 'balanced',
          registerList: h => {
            handle = h;
          },
          reportScroll: () => undefined,
          reportAdded: () => undefined,
        };
        const view = (texts: string[]) => (
          <ChatLayoutContext.Provider value={layout}>
            <ChatMessageList>
              {texts.map((text, i) => (
                <Row key={i} id={String(i)} text={text} />
              ))}
            </ChatMessageList>
          </ChatLayoutContext.Provider>
        );
        const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
        reveal(list);
        ownScroll(list(), 500);
        let content = 1000;
        const s: FocusMatrix = {
          focus: r => {
            focusCell(tree, r === 'newest' ? 'newest' : 0);
            act(() => list().props.onFocus({nativeEvent: {}}));
          },
          append: () => {
            act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
            content = 1100;
            contentSized(list(), 1100);
          },
          frame: (y, c = content) => ownScroll(list(), y, c),
          dragTo: (y, midway) => {
            act(() => list().props.onScrollBeginDrag(event(500, content)));
            act(() => list().props.onScroll(event(470, content)));
            midway?.();
            act(() => list().props.onScroll(event(y, content)));
            act(() => list().props.onScrollEndDrag(event(y, content)));
            act(() => jest.runOnlyPendingTimers());
          },
          flingTo: (y, midway) => {
            act(() => list().props.onScrollBeginDrag(event(500, content)));
            act(() => list().props.onScroll(event(470, content)));
            act(() => list().props.onMomentumScrollBegin(event(470, content)));
            act(() => list().props.onScrollEndDrag(event(470, content)));
            midway?.();
            act(() => list().props.onScroll(event(y, content)));
            act(() => list().props.onMomentumScrollEnd(event(y, content)));
            act(() => jest.runOnlyPendingTimers());
          },
          button: () => act(() => handle!.scrollToLatest()),
        };
        cell.play(s, row);
        calls.length = 0;
        contentSized(list(), content + 76);
        act(() => jest.runOnlyPendingTimers());
        expect(calls.length > 0).toBe(cell.following[row]);
        act(() => tree.unmount());
      });
    }
  }

  it('keyboard focus resting on the newest row: a scroll up with no drag that takes the row off screen stops following', () => {
    const view = (texts: string[]) => (
      <ChatMessageList>
        {texts.map((text, i) => (
          <Row key={i} id={String(i)} text={text} />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
    reveal(list);
    // The rows fill the 1,000 pt content: the newest row's top is at 800.
    sizeCells(tree, [400, 400, 200]);
    ownScroll(list(), 500);
    act(() => list().props.onFocus({nativeEvent: {}}));
    focusCell(tree, 'newest');
    // Scrolled up by 400 with no drag: the newest row (its top at 800, below 100 + 500) is off screen.
    ownScroll(list(), 300);
    ownScroll(list(), 100);
    calls.length = 0;
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 1100);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
  });

  it('keyboard focus resting on a tall newest row: a scroll with no drag that leaves part of the row on screen (its top above the frame) keeps following', () => {
    const view = (texts: string[]) => (
      <ChatMessageList>
        {texts.map((text, i) => (
          <Row key={i} id={String(i)} text={text} />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
    reveal(list);
    // The newest row is 700 pt tall: its top at 300, taller than the 500 pt frame.
    sizeCells(tree, [200, 100, 700]);
    ownScroll(list(), 500);
    act(() => list().props.onFocus({nativeEvent: {}}));
    focusCell(tree, 'newest');
    // Up by 150 with no drag: the frame shows 350 to 850, the row's top is above it, the row is still on screen.
    ownScroll(list(), 350);
    calls.length = 0;
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 1100);
    expect(calls).toEqual([{offset: 600, animated: true}]);
  });

  it('keyboard focus on a row that is not the newest, after a walk up, keeps following off', () => {
    const view = (texts: string[]) => (
      <ChatMessageList>
        {texts.map((text, i) => (
          <Row key={i} id={String(i)} text={text} />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b', 'c']));
    reveal(list);
    ownScroll(list(), 500);
    act(() => list().props.onFocus({nativeEvent: {}}));
    focusCell(tree, 0);
    ownScroll(list(), 100);
    ownScroll(list(), 300);
    focusCell(tree, 1);
    act(() => list().props.onBlur({nativeEvent: {}}));
    calls.length = 0;
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 1100);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
  });

  it('a thread is settled at the reveal: its first append is followed and load-older is armed with no further size change; emptied, it mounts tail-first again', async () => {
    const action = jest.fn(() => Promise.resolve());
    const view = (ids: string[]) => (
      <ChatMessageList scrollToTopAction={action}>
        {ids.map(id => (
          <Row key={id} id={id} text="x" />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b', 'c', 'd', 'e']));
    // One size report: the whole thread was the tail and is shorter than the frame; no second report comes, and
    // nothing scrolls (the content fits) — the list is settled all the same.
    contentSized(list(), 300);
    expect(calls).toEqual([]);
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd', 'e', 'f']))));
    contentSized(list(), 360);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
    // Grown past the frame, the append is followed.
    act(() =>
      tree.update(themedElement(view(['a', 'b', 'c', 'd', 'e', 'f', 'g']))),
    );
    contentSized(list(), 560);
    expect(calls).toEqual([{offset: 60, animated: true}]);
    calls.length = 0;
    act(() => list().props.onStartReached({distanceFromStart: 0}));
    expect(action).toHaveBeenCalledTimes(1);
    await act(async () => undefined);
    // A status-bar tap (scroll to top) means the reader left the latest.
    act(() => list().props.onScrollToTop());
    calls.length = 0;
    act(() =>
      tree.update(
        themedElement(view(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])),
      ),
    );
    contentSized(list(), 620);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
    // Emptied (the list unmounts), then rows again: hidden tail-first mount once more.
    act(() => tree.update(themedElement(view([]))));
    expect(tree.root.findAllByType(FlatList)).toHaveLength(0);
    act(() =>
      tree.update(
        themedElement(
          view(
            Array.from({length: CHAT_LIST_INITIAL_TAIL + 3}, (_, i) => `n${i}`),
          ),
        ),
      ),
    );
    expect(opacityOf(list())).toBe(0);
    expect(list().props.initialScrollIndex).toBe(3);
  });

  it('a prepend (older rows above the first) keeps the place: no scroll to the end, no arrival reported; a replaced thread starts at the end again', () => {
    let added = 0;
    const layout: ChatLayoutValue = {
      density: 'balanced',
      registerList: () => undefined,
      reportScroll: () => undefined,
      reportAdded: () => (added += 1),
    };
    const view = (ids: string[]) => (
      <ChatLayoutContext.Provider value={layout}>
        <ChatMessageList>
          {ids.map(id => (
            <Row key={id} id={id} text="x" />
          ))}
        </ChatMessageList>
      </ChatLayoutContext.Provider>
    );
    const {tree, list, calls} = mountList(view(['c', 'd']));
    reveal(list);
    calls.length = 0;
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 1400);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
    expect(added).toBe(0);
    // Another thread: nothing until its first size report (a blind scroll would land a short one at 0), then its end.
    act(() => tree.update(themedElement(view(['x', 'y']))));
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
    contentSized(list(), 900);
    expect(calls).toEqual([{offset: 400, animated: false}]);
    // A short replacement scrolls nothing at all.
    calls.length = 0;
    act(() => tree.update(themedElement(view(['z']))));
    contentSized(list(), 100);
    act(() => jest.runOnlyPendingTimers());
    expect(calls).toEqual([]);
  });

  it('the frame under the list changing (composer, keyboard, drawer) pins the end from the reported sizes, without animation, only while at the latest', () => {
    const {list, calls} = mountList(
      <ChatMessageList>
        <Row key="a" id="a" text="x" />
        <Row key="b" id="b" text="y" />
      </ChatMessageList>,
    );
    reveal(list);
    calls.length = 0;
    // The content is 1,000 tall (the reveal's report) in a 500 frame: a frame change pins content − the new frame.
    framed(list(), 300);
    expect(calls).toEqual([{offset: 700, animated: false}]);
    framed(list(), 600);
    expect(calls).toEqual([
      {offset: 700, animated: false},
      {offset: 400, animated: false},
    ]);
    // A size report with the frame known pins from both numbers too (never from FlatList's lagging cell metrics), on the
    // next frame for a change of the same rows.
    contentSized(list(), 1300);
    expect(calls).toHaveLength(2);
    act(() => jest.advanceTimersByTime(1));
    expect(calls[2]).toEqual({offset: 700, animated: false});
    // The frame's native animation (the keyboard curve) ends after the report: the end is pinned again then.
    act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
    expect(calls[3]).toEqual({offset: 700, animated: false});
    expect(calls).toHaveLength(4);
    drag(list(), 100);
    framed(list(), 300);
    act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
    expect(calls).toHaveLength(4);
  });

  it('short-thread crossover: a bottom-anchored short thread that grows past one screen by appending follows to the end; grown by loading older it keeps its place and stays bottom-anchored', () => {
    const view = (ids: string[]) => (
      <ChatMessageList>
        {ids.map(id => (
          <Row key={id} id={id} text="x" />
        ))}
      </ChatMessageList>
    );
    const {tree, list, calls} = mountList(view(['a', 'b']));
    // Short: the content (200) is smaller than the frame (500); the mount's scroll to the end is harmless, the content is bottom-anchored.
    contentSized(list(), 200);
    contentSized(list(), 200);
    act(() => jest.runOnlyPendingTimers());
    // Bottom-anchored: the container's minimum is the visible height (the 500 frame, no bar), the rows at its end.
    expect(
      flattenedStyle({
        props: {style: list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({flexGrow: 0, minHeight: 500, justifyContent: 'flex-end'});
    calls.length = 0;
    // Appends take it past the frame: each is followed (the reader never dragged, so still at the latest).
    act(() => tree.update(themedElement(view(['a', 'b', 'c']))));
    contentSized(list(), 400);
    act(() => jest.runOnlyPendingTimers());
    act(() => tree.update(themedElement(view(['a', 'b', 'c', 'd']))));
    contentSized(list(), 700);
    act(() => jest.runOnlyPendingTimers());
    // The first append still fits (no scroll); the second takes the content past the frame and is followed.
    expect(calls).toEqual([{offset: 200, animated: true}]);
    expect(
      flattenedStyle({
        props: {style: list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({flexGrow: 0, minHeight: 500, justifyContent: 'flex-end'});
    // Loading older past the frame: a prepend keeps the place (maintainVisibleContentPosition), no scroll to the end.
    calls.length = 0;
    const older = mountList(view(['c', 'd']));
    contentSized(older.list(), 200);
    contentSized(older.list(), 200);
    act(() => jest.runOnlyPendingTimers());
    older.calls.length = 0;
    act(() =>
      older.tree.update(
        themedElement(view(['x', 'y', 'z', 'a', 'b', 'c', 'd'])),
      ),
    );
    contentSized(older.list(), 900);
    act(() => jest.runOnlyPendingTimers());
    expect(older.calls).toEqual([]);
    expect(older.list().props.maintainVisibleContentPosition).toEqual({
      minIndexForVisible: 1,
    });
  });

  it('the first render region is FlatList’s default batch (10 rows): the same first frame the inverted list had', () => {
    expect(CHAT_LIST_INITIAL_TAIL).toBe(10);
  });

  it('a short thread keeps its rows in view when the frame shrinks (the keyboard up) and when it grows back: the rows fit the container they were given, so nothing scrolls at any point — the container follows the frame and the scroll view keeps the rest', () => {
    const {list, calls} = mountList(
      <ChatMessageList>
        <Row key="a" id="a" text="x" />
        <Row key="b" id="b" text="y" />
      </ChatMessageList>,
    );
    // Two bubbles in a 500 frame: the container is given the visible height (500, no bar) as its minimum.
    contentSized(list(), 500);
    calls.length = 0;
    // The frame shrinks to 200 before the container has followed: the content (500) is the container at its minimum,
    // i.e. rows that fit — no pin (a pin in this transient left the rows below the shrunken frame on device, and no
    // later scroll could bring them back); the container's minimum follows the frame, its report is fitting rows too.
    framed(list(), 200);
    expect(
      flattenedStyle({
        props: {style: list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({minHeight: 200});
    act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
    expect(calls).toEqual([]);
    contentSized(list(), 200);
    act(() => jest.advanceTimersByTime(1));
    expect(calls).toEqual([]);
    // Grown back: the same.
    framed(list(), 600);
    act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
    contentSized(list(), 600);
    act(() => jest.advanceTimersByTime(1));
    expect(calls).toEqual([]);
    // A long thread in the same frame change pins to the new end.
    const long = mountList(
      <ChatMessageList>
        {Array.from({length: 30}, (_, i) => (
          <Row key={i} id={String(i)} text="x" />
        ))}
      </ChatMessageList>,
    );
    contentSized(long.list(), 1500);
    long.calls.length = 0;
    framed(long.list(), 200);
    expect(long.calls).toEqual([{offset: 1300, animated: false}]);
  });

  it('under an overlaid keyboard dock the visible height is the frame less the top and the dock (its height + the window bottom), a dock change follows like a frame change, and a thread that fits never scrolls', () => {
    const value = (dockHeight: number): ChatLayoutValue => ({
      density: 'balanced',
      overlay: {bottomPadding: 16, transcriptId: 't1', dockHeight},
      registerList: () => undefined,
      reportScroll: () => undefined,
      reportAdded: () => undefined,
    });
    const rows = (ids: string[]) =>
      ids.map(id => <Row key={id} id={id} text="x" />);
    // Short thread, the frame the screen to the safe bottom (874 here, window bottom 0), the dock 142 at rest: visible
    // = 874 − 142 before any scroll event (the dock's height above the safe bottom stands in for its inset).
    const {tree, list, calls} = mountList(
      <ChatLayoutContext.Provider value={value(142)}>
        <ChatMessageList>{rows(['a', 'b', 'c'])}</ChatMessageList>
      </ChatLayoutContext.Provider>,
    );
    framed(list(), 874);
    contentSized(list(), 732);
    expect(
      flattenedStyle({
        props: {style: list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({flexGrow: 0, minHeight: 732});
    // UIKit's rest under the bar (one event, then a quiet frame): the top counts too; the event's bottom inset is the
    // dock's native write (142 where the dock's layout said the same here).
    act(() =>
      list().props.onScroll({
        nativeEvent: {
          contentOffset: {x: 0, y: -116},
          contentSize: {width: 300, height: 732},
          layoutMeasurement: {width: 300, height: 874},
          contentInset: {top: 0, bottom: 142, left: 0, right: 0},
        },
      }),
    );
    act(() => jest.advanceTimersByTime(CHAT_LIST_REST_QUIET_MS + 1));
    expect(
      flattenedStyle({
        props: {style: list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({minHeight: 616});
    // The container took the new minimum: the scroll view reports the content at it (the rows fit, so the minimum keeps
    // following the visible height).
    contentSized(list(), 616);
    // The native inset the event carries wins over the dock's layout height when they differ (the dock's layout read
    // 82 for a 142 dock view on device).
    act(() =>
      list().props.onScroll({
        nativeEvent: {
          contentOffset: {x: 0, y: -116},
          contentSize: {width: 300, height: 616},
          layoutMeasurement: {width: 300, height: 874},
          contentInset: {top: 0, bottom: 202, left: 0, right: 0},
        },
      }),
    );
    expect(
      flattenedStyle({
        props: {style: list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({minHeight: 556});
    act(() =>
      list().props.onScroll({
        nativeEvent: {
          contentOffset: {x: 0, y: -116},
          contentSize: {width: 300, height: 556},
          layoutMeasurement: {width: 300, height: 874},
          contentInset: {top: 0, bottom: 142, left: 0, right: 0},
        },
      }),
    );
    expect(
      flattenedStyle({
        props: {style: list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({minHeight: 616});
    contentSized(list(), 616);
    // The keyboard: the dock grows to 436 — the visible height follows, the rows fit it, nothing scrolls.
    calls.length = 0;
    act(() =>
      tree.update(
        themedElement(
          <ChatLayoutContext.Provider value={value(436)}>
            <ChatMessageList>{rows(['a', 'b', 'c'])}</ChatMessageList>
          </ChatLayoutContext.Provider>,
        ),
      ),
    );
    expect(
      flattenedStyle({
        props: {style: list().props.contentContainerStyle},
      } as never),
    ).toMatchObject({minHeight: 322});
    act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
    expect(calls).toEqual([]);
    // A long thread under the dock: a dock change pins to the end through the scroll view's own scrollToEnd (the native
    // end counts the dock's inset), now and once the curve is done.
    const long = mountList(
      <ChatLayoutContext.Provider value={value(142)}>
        <ChatMessageList>
          {rows(Array.from({length: 40}, (_, i) => String(i)))}
        </ChatMessageList>
      </ChatLayoutContext.Provider>,
    );
    framed(long.list(), 874);
    contentSized(long.list(), 3000);
    long.calls.length = 0;
    act(() =>
      long.tree.update(
        themedElement(
          <ChatLayoutContext.Provider value={value(436)}>
            <ChatMessageList>
              {rows(Array.from({length: 40}, (_, i) => String(i)))}
            </ChatMessageList>
          </ChatLayoutContext.Provider>,
        ),
      ),
    );
    expect(long.calls).toEqual([{animated: false}]);
    act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
    expect(long.calls).toEqual([{animated: false}, {animated: false}]);
  });

  it('inside another vertical list it is its own scroller: no nested-list error, and its own scroll events drive the at-latest state', () => {
    const errors = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const scrolls: boolean[] = [];
    const layout: ChatLayoutValue = {
      density: 'balanced',
      registerList: () => undefined,
      reportScroll: atLatest => scrolls.push(atLatest),
      reportAdded: () => undefined,
    };
    const tree = renderWithTheme(
      <FlatList
        data={['section']}
        keyExtractor={item => item}
        renderItem={() => (
          <ChatLayoutContext.Provider value={layout}>
            <ChatMessageList>
              {Array.from({length: 20}, (_, i) => (
                <Row key={i} id={String(i)} text="x" />
              ))}
            </ChatMessageList>
          </ChatLayoutContext.Provider>
        )}
      />,
    );
    expect(
      errors.mock.calls.filter(([message]) =>
        String(message).includes('nested inside plain ScrollViews'),
      ),
    ).toEqual([]);
    const inner = tree.root
      .findAllByType(FlatList)
      .find(
        node =>
          Array.isArray(node.props.data) &&
          node.props.onStartReachedThreshold !== undefined,
      )!;
    expect(inner).toBeTruthy();
    act(() =>
      inner.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 500}},
      }),
    );
    contentSized(inner, 1000);
    // The inner list's own drag away from its end, with its own metrics: the layout hears it.
    act(() => inner.props.onScrollBeginDrag(event(100)));
    act(() => inner.props.onScroll(event(100)));
    act(() => inner.props.onScrollEndDrag(event(100)));
    act(() => jest.runOnlyPendingTimers());
    expect(scrolls).toEqual([false]);
    errors.mockRestore();
  });

  it('classifyRows and isAtEnd: the pure rules', () => {
    expect(classifyRows(['a', 'b'], ['a', 'b', 'c'])).toBe('append');
    expect(classifyRows(['b', 'c'], ['a', 'b', 'c'])).toBe('prepend');
    expect(classifyRows(['a', 'b'], ['a', 'b'])).toBe('same');
    expect(classifyRows(['a', 'b'], ['x', 'y'])).toBe('replaced');
    expect(classifyRows([], ['a'])).toBe('replaced');
    expect(classifyRows([], [])).toBe('same');
    expect(classifyRows(['a', 'b', 'c'], ['a', 'c'])).toBe('replaced');
    expect(classifyRows(['b'], ['a', 'b', 'c'])).toBe('replaced');
    expect(isAtEnd(event(500).nativeEvent)).toBe(true);
    expect(isAtEnd(event(500 - CHAT_LIST_LATEST_THRESHOLD).nativeEvent)).toBe(
      true,
    );
    expect(
      isAtEnd(event(500 - CHAT_LIST_LATEST_THRESHOLD - 1).nativeEvent),
    ).toBe(false);
    expect(isAtEnd(event(0, 400).nativeEvent)).toBe(true);
    // A bottom content inset (the native keyboard dock moving the content with the keyboard) puts the end that much
    // further down: 500 is no longer the end under a 294 inset; 794 is.
    const withInset = (y: number, bottom: number) =>
      ({
        ...event(y).nativeEvent,
        contentInset: {top: 0, left: 0, bottom, right: 0},
      }) as unknown as NativeScrollEvent;
    expect(isAtEnd(withInset(500, 294))).toBe(false);
    expect(isAtEnd(withInset(794, 294))).toBe(true);
  });

  it('renderScrollComponent (M4): the list renders its scroll view through the caller’s function; none by default', () => {
    const seen: object[] = [];
    const render = (props: object) => {
      seen.push(props);
      return <ScrollView {...props} testID="custom-scroll" />;
    };
    const tree = renderWithTheme(
      <ChatMessageList renderScrollComponent={render}>
        <Row key="a" id="a" text="first" />
      </ChatMessageList>,
    );
    expect(tree.root.findByType(FlatList).props.renderScrollComponent).toBe(
      render,
    );
    expect(seen.length).toBeGreaterThan(0);
    expect(findByTestID(tree.root, 'custom-scroll')).toBeTruthy();
    const plain = renderWithTheme(
      <ChatMessageList>
        <Row key="a" id="a" text="first" />
      </ChatMessageList>,
    );
    expect(
      plain.root.findByType(FlatList).props.renderScrollComponent,
    ).toBeUndefined();
  });

  it('streaming updates and new messages never re-mount earlier rows', () => {
    const view = (text: string, extra: boolean) => (
      <ChatMessageList isStreaming>
        <Row key="a" id="a" text="question" />
        <Row key="b" id="b" text={text} />
        {extra ? <Row key="c" id="c" text="next" /> : null}
      </ChatMessageList>
    );
    const tree = renderWithTheme(view('Par', false));
    expect([...mounts].sort()).toEqual(['a', 'b']);
    act(() => tree.update(themedElement(view('Partial rep', false))));
    act(() => tree.update(themedElement(view('Partial reply done', false))));
    expect([...mounts].sort()).toEqual(['a', 'b']);
    expect(findByText(tree.root, 'Partial reply done')).toBeTruthy();
    act(() => tree.update(themedElement(view('Partial reply done', true))));
    expect([...mounts].sort()).toEqual(['a', 'b', 'c']);
    expect(findByTestID(tree.root, 'row-b').props.accessibilityHint).toBe(
      'earlier:balanced',
    );
  });

  it('isStreaming: busy on the frame; the newest assistant bubble streams its Markdown', () => {
    const tree = renderWithTheme(
      <ChatMessageList id="l" isStreaming>
        <ChatMessage key="u" sender="user">
          <ChatMessageBubble>q</ChatMessageBubble>
        </ChatMessage>
        <ChatMessage key="a" sender="assistant">
          <ChatMessageBubble>partial</ChatMessageBubble>
        </ChatMessage>
      </ChatMessageList>,
    );
    expect(findByTestID(tree.root, 'l').props.accessibilityState).toEqual({
      busy: true,
    });
  });

  it('gap: the density step by default, `gap` overrides; align="bottom" (default) bottom-anchors a short list, "top" leaves it up', () => {
    let a: Astryx | undefined;
    const gapOf = (root: renderer.ReactTestInstance) =>
      flattenedStyle(root.findAllByType(RowGap)[0]!.findByType('View' as never))
        .height;
    const tree = renderWithTheme(
      <>
        <ChatMessageList density="spacious" align="top">
          <Row key="a" id="a" text="x" />
          <Row key="b" id="b" text="y" />
        </ChatMessageList>
        <Probe onValue={v => (a = v)} />
      </>,
    );
    expect(tree.root.findByType(FlatList).props.ItemSeparatorComponent).toBe(
      RowGap,
    );
    expect(gapOf(tree.root)).toBe(a!.tokens.space.s6);
    expect(
      flattenedStyle({
        props: {
          style: tree.root.findByType(FlatList).props.contentContainerStyle,
        },
      } as never),
    ).not.toMatchObject({flexGrow: 1, justifyContent: 'flex-end'});
    const bottom = renderWithTheme(
      <ChatMessageList>
        <Row key="a" id="a" text="x" />
      </ChatMessageList>,
    );
    expect(
      flattenedStyle({
        props: {
          style: bottom.root.findByType(FlatList).props.contentContainerStyle,
        },
      } as never),
    ).toMatchObject({flexGrow: 0, justifyContent: 'flex-end'});
    expect(
      flattenedStyle({
        props: {
          style: bottom.root.findByType(FlatList).props.contentContainerStyle,
        },
      } as never).minHeight,
    ).toBeUndefined();
    const custom = renderWithTheme(
      <ChatMessageList gap={1}>
        <Row key="a" id="a" text="x" />
        <Row key="b" id="b" text="y" />
      </ChatMessageList>,
    );
    expect(gapOf(custom.root)).toBe(a!.tokens.space.s1);
  });

  it('scrollToTopAction: reaching the top loads older messages, one load at a time with a named spinner above the rows; never before the mount settled', async () => {
    let resolve: () => void = () => undefined;
    const action = jest.fn(() => new Promise<void>(r => (resolve = r)));
    const {tree, list} = mountList(
      <ChatMessageList scrollToTopAction={action}>
        <Row key="a" id="a" text="x" />
      </ChatMessageList>,
    );
    // During the hidden mount-at-end frame the top is "reached" by construction: ignored. A one-row thread is settled at
    // its reveal, so the next call loads; a second call while loading does not.
    act(() => list().props.onStartReached({distanceFromStart: 0}));
    expect(action).not.toHaveBeenCalled();
    // One row that fits the frame (60 of 500): no compensation at rest …
    contentSized(list(), 60);
    expect(list().props.maintainVisibleContentPosition).toBeUndefined();
    act(() => list().props.onStartReached({distanceFromStart: 0}));
    act(() => list().props.onStartReached({distanceFromStart: 0}));
    expect(action).toHaveBeenCalledTimes(1);
    expect(tree.root.findByType(Spinner).props.label).toBe('loading');
    expect(list().props.ListHeaderComponent).toBeTruthy();
    expect(list().props.ListFooterComponent).toBeUndefined();
    // … but on while the page loads (it may land above that row): the first visible row keeps its place.
    expect(list().props.maintainVisibleContentPosition).toEqual({
      minIndexForVisible: 1,
    });
    await act(async () => {
      resolve();
    });
    expect(tree.root.findAllByType(Spinner)).toHaveLength(0);
    // Still on after the load resolved: the page lands in the app's commit (often the same one), and Fabric reads the
    // prop in effect when it mounts. The size report after the load (the page's) releases it.
    expect(list().props.maintainVisibleContentPosition).toEqual({
      minIndexForVisible: 1,
    });
    contentSized(list(), 400);
    expect(list().props.maintainVisibleContentPosition).toBeUndefined();
    act(() => list().props.onStartReached({distanceFromStart: 0}));
    expect(action).toHaveBeenCalledTimes(2);
    // Resolved with no page (nothing older): released a frame later.
    await act(async () => {
      resolve();
    });
    expect(list().props.maintainVisibleContentPosition).toEqual({
      minIndexForVisible: 1,
    });
    act(() => jest.advanceTimersByTime(1));
    expect(list().props.maintainVisibleContentPosition).toBeUndefined();
    // A thread longer than the tail is armed by its first size report as well (one commit; the mount's own scroll never counts).
    const long = mountList(
      <ChatMessageList scrollToTopAction={action}>
        {Array.from({length: CHAT_LIST_INITIAL_TAIL + 5}, (_, i) => (
          <Row key={i} id={String(i)} text="x" />
        ))}
      </ChatMessageList>,
    );
    act(() => long.list().props.onStartReached({distanceFromStart: 0}));
    expect(action).toHaveBeenCalledTimes(2);
    contentSized(long.list());
    act(() => long.list().props.onStartReached({distanceFromStart: 0}));
    expect(action).toHaveBeenCalledTimes(3);
  });

  it('reports to ChatLayout: registers a scroll-to-latest handle, scroll position changes and arrivals while away', () => {
    const scrolls: boolean[] = [];
    let added = 0;
    let handle: ChatListHandle | null = null;
    const layout: ChatLayoutValue = {
      density: 'balanced',
      registerList: h => (handle = h),
      reportScroll: v => scrolls.push(v),
      reportAdded: () => (added += 1),
    };
    const view = (n: number) => (
      <ChatLayoutContext.Provider value={layout}>
        <ChatMessageList>
          {Array.from({length: n}, (_, i) => (
            <Row key={i} id={String(i)} text="x" />
          ))}
        </ChatMessageList>
      </ChatLayoutContext.Provider>
    );
    const {tree, list, calls} = mountList(view(2));
    reveal(list);
    expect(handle).not.toBeNull();
    act(() => tree.update(themedElement(view(3))));
    expect(added).toBe(0);
    // The list's own scroll never reports; a drag away does, once.
    ownScroll(list(), 100);
    expect(scrolls).toEqual([]);
    drag(list(), 300);
    drag(list(), 200);
    expect(scrolls).toEqual([false]);
    act(() => tree.update(themedElement(view(4))));
    expect(added).toBe(1);
    // The layout's button: scroll to the end and count as at the latest again.
    calls.length = 0;
    act(() => handle!.scrollToLatest());
    expect(calls).toEqual([{animated: true}]);
    expect(scrolls).toEqual([false, true]);
    drag(list(), 300);
    drag(list(), 500);
    expect(scrolls).toEqual([false, true, false, true]);
    act(() => tree.unmount());
    expect(handle).toBeNull();
  });

  it('emptyState replaces the list when there are no rows', () => {
    const tree = renderWithTheme(
      <ChatMessageList emptyState={<Text testID="empty">Nothing yet</Text>}>
        {null}
      </ChatMessageList>,
    );
    expect(findByTestID(tree.root, 'empty')).toBeTruthy();
    expect(tree.root.findAllByType(FlatList)).toHaveLength(0);
    expect(
      queryByTestID(
        renderWithTheme(<ChatMessageList>{[]}</ChatMessageList>).root,
        'empty',
      ),
    ).toBeNull();
  });

  it('nothing announced at mount, while streaming, or when a finished chat mounts again', () => {
    renderWithTheme(
      <ChatMessageList>
        <Row key="a" id="a" text="x" />
      </ChatMessageList>,
    );
    const streaming = renderWithTheme(
      <ChatMessageList isStreaming>{reply('Partial words')}</ChatMessageList>,
    );
    act(() =>
      streaming.update(
        themedElement(
          <ChatMessageList isStreaming>
            {reply('Partial words and more')}
          </ChatMessageList>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  describe('announceOnComplete (library addition): the finished reply, once, when isStreaming ends', () => {
    const list = (
      isStreaming: boolean,
      words: string,
      announceOnComplete?: string | boolean,
    ) => (
      <ChatMessageList
        id="l"
        isStreaming={isStreaming}
        {...(announceOnComplete !== undefined ? {announceOnComplete} : null)}>
        {reply('Hello?', 'user', 'q')}
        {reply(words)}
      </ChatMessageList>
    );

    it('by default the newest message’s words, Markdown marks dropped; once, queued (polite) on iOS', () => {
      selectingPlatform('ios', () => {
        const tree = renderWithTheme(list(true, '## Tides'));
        act(() =>
          tree.update(
            themedElement(list(true, '## Tides\n\nThey follow the **Moon**.')),
          ),
        );
        act(() =>
          tree.update(
            themedElement(
              list(
                false,
                '## Tides\n\nThey follow the **Moon**. [More](https://example.com)',
              ),
            ),
          ),
        );
        act(() =>
          tree.update(
            themedElement(
              list(
                false,
                '## Tides\n\nThey follow the **Moon**. [More](https://example.com)',
              ),
            ),
          ),
        );
        expect(fakeAccessibilityInfo.announcements).toEqual([
          'Tides They follow the Moon. More',
        ]);
      });
    });

    it('a string is announced as given (a stopped reply too); false announces nothing; a wrapper row falls back to the catalog words', () => {
      selectingPlatform('ios', () => {
        const shaped = renderWithTheme(
          list(true, 'Half', 'Reply stopped. Half'),
        );
        act(() =>
          shaped.update(
            themedElement(list(false, 'Half', 'Reply stopped. Half')),
          ),
        );
        const off = renderWithTheme(list(true, 'x', false));
        act(() => off.update(themedElement(list(false, 'x', false))));
        const wrapped = (isStreaming: boolean) => (
          <ChatMessageList isStreaming={isStreaming}>
            <Row key="w" id="w" text="rendered inside" />
          </ChatMessageList>
        );
        const tree = renderWithTheme(wrapped(true));
        act(() => tree.update(themedElement(wrapped(false))));
        expect(fakeAccessibilityInfo.announcements).toEqual([
          'Reply stopped. Half',
          'Response complete',
        ]);
      });
    });

    it('a reply that arrives complete (a new newest assistant ChatMessage while not streaming) is announced; a user message or a remount is not', () => {
      selectingPlatform('ios', () => {
        const rowsOf = (keys: string[], announceOnComplete?: string) => (
          <ChatMessageList
            {...(announceOnComplete !== undefined
              ? {announceOnComplete}
              : null)}>
            {keys.map(key =>
              key.startsWith('u')
                ? reply(`You said ${key}`, 'user', key)
                : reply(`Answer ${key}`, 'assistant', key),
            )}
          </ChatMessageList>
        );
        const tree = renderWithTheme(rowsOf(['u1', 'a1']));
        act(() => tree.update(themedElement(rowsOf(['u1', 'a1', 'u2']))));
        act(() => tree.update(themedElement(rowsOf(['u1', 'a1', 'u2', 'a2']))));
        act(() => tree.update(themedElement(rowsOf(['u1', 'a1', 'u2', 'a2']))));
        act(() =>
          tree.update(
            themedElement(
              rowsOf(
                ['u1', 'a1', 'u2', 'a2', 'u3', 'a3'],
                'Reply finished. Answer a3',
              ),
            ),
          ),
        );
        expect(fakeAccessibilityInfo.announcements).toEqual([
          'Answer a2',
          'Reply finished. Answer a3',
        ]);
      });
    });

    it('Android: a visually hidden polite live region takes the words (announceForAccessibility is deprecated there)', () => {
      selectingPlatform('android', () => {
        const tree = renderWithTheme(list(true, 'Working'));
        const region = () => findByTestID(tree.root, 'l-live');
        expect(region().props.accessibilityLiveRegion).toBe('polite');
        expect(textContent(region())).toBe('');
        act(() => tree.update(themedElement(list(false, 'Done now'))));
        expect(textContent(region())).toBe('Done now');
        expect(fakeAccessibilityInfo.announcements).toEqual([]);
      });
    });
  });

  it('base props: id → testID + nativeID on the frame; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<ChatMessageList id="l">{null}</ChatMessageList>).root,
        'l',
      ).props.nativeID,
    ).toBe('l');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatMessageList id="l" isHidden>
          {null}
        </ChatMessageList>,
      ).root,
      'l',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatMessageList>
        <ChatMessage key="a" sender="assistant">
          <ChatMessageBubble id="b">words</ChatMessageBubble>
        </ChatMessage>
      </ChatMessageList>,
      root => [findByText(root, 'words')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatMessageList id="l">
          <Row key="a" id="a" text="x" />
        </ChatMessageList>,
      );
    });
    expect(findByTestID(tree!.root, 'l')).toBeTruthy();
  });

  describe('scrolling under the overlaid keyboard dock: no React commit per frame, no pin while the reader holds the scroll', () => {
    const dock = (dockHeight: number): ChatLayoutValue => ({
      density: 'balanced',
      overlay: {bottomPadding: 16, transcriptId: 't1', dockHeight},
      registerList: () => undefined,
      reportScroll: () => undefined,
      reportAdded: () => undefined,
    });
    const ids = Array.from({length: 40}, (_, i) => String(i));
    /** The transcript under the dock, wrapped in a Profiler that counts React commits of the list's subtree. */
    const view = (dockHeight: number, onCommit: () => void) => (
      <React.Profiler id="transcript" onRender={onCommit}>
        <ChatLayoutContext.Provider value={dock(dockHeight)}>
          <ChatMessageList keyboardDismissMode="interactive">
            {ids.map(id => (
              <Row key={id} id={id} text="x" />
            ))}
          </ChatMessageList>
        </ChatLayoutContext.Provider>
      </React.Profiler>
    );
    /**
     * A scroll event of the 3,000 pt transcript in its 874 pt frame, carrying the dock's native bottom inset: the end is at
     * 3,000 + inset − 874 (2,268 with the dock at rest, 2,562 with the keyboard up).
     */
    const at = (y: number, insetBottom: number) => ({
      nativeEvent: {
        contentOffset: {x: 0, y},
        contentSize: {width: 300, height: 3000},
        layoutMeasurement: {width: 300, height: 874},
        contentInset: {top: 0, bottom: insetBottom, left: 0, right: 0},
      } as unknown as NativeScrollEvent,
    });
    const endAt = (insetBottom: number) => 3000 + insetBottom - 874;
    const mountLong = (dockHeight: number, commits: {count: number}) => {
      const mounted = mountList(view(dockHeight, () => (commits.count += 1)));
      framed(mounted.list(), 874);
      contentSized(mounted.list(), 3000);
      act(() => jest.runOnlyPendingTimers());
      return mounted;
    };

    it("a long transcript commits nothing per frame while the dock's inset steps through a keyboard change or the reader scrolls, and a size report of the same fit sets no state", () => {
      const commits = {count: 0};
      const {list} = mountLong(142, commits);
      // The first drag widens the render window once (one commit); everything after it is per frame.
      act(() => list().props.onScrollBeginDrag(at(endAt(142), 142)));
      act(() => list().props.onScrollEndDrag(at(endAt(142), 142)));
      for (let i = 0; i < 4; i += 1) {
        act(() => jest.runOnlyPendingTimers());
      }
      commits.count = 0;
      // The keyboard rising and falling with no finger on the list: the dock writes the inset on every frame and every
      // frame's scroll event carries it (the native dock reports an inset change as a scroll).
      for (let inset = 142; inset <= 436; inset += 14) {
        act(() => list().props.onScroll(at(endAt(inset), inset)));
      }
      for (let inset = 436; inset >= 142; inset -= 14) {
        act(() => list().props.onScroll(at(endAt(inset), inset)));
      }
      // An interactive dismissal: the finger drags the list, the inset follows the keyboard down, the drag ends in a fling.
      act(() => list().props.onScrollBeginDrag(at(endAt(436), 436)));
      for (let step = 0; step < 20; step += 1) {
        act(() =>
          list().props.onScroll(at(endAt(436) - step * 10, 436 - step * 14)),
        );
      }
      act(() => list().props.onScrollEndDrag(at(2300, 156)));
      act(() => list().props.onMomentumScrollBegin(at(2300, 156)));
      for (let step = 0; step < 10; step += 1) {
        act(() => list().props.onScroll(at(2280 - step * 20, 142)));
      }
      act(() => list().props.onMomentumScrollEnd(at(2080, 142)));
      // Rows filling in above as the window moves: size reports that leave the long transcript long.
      contentSized(list(), 3020);
      contentSized(list(), 3040);
      act(() => jest.runOnlyPendingTimers());
      expect(commits.count).toBe(0);
    });

    it('a dock change while the reader flings (the keyboard leaving after an interactive dismissal) never pins: the fling keeps going; the end is followed once the scroll rests at the latest', () => {
      const commits = {count: 0};
      const {tree, list, calls} = mountLong(436, commits);
      calls.length = 0;
      // The dismissal: the drag ends with momentum near the end, and the dock's height change lands during the fling (the
      // padding commit ~60 ms after the release), then the settle pin after the curve.
      act(() => list().props.onScrollBeginDrag(at(endAt(436), 436)));
      act(() => list().props.onScroll(at(endAt(400) + 14, 400)));
      act(() => list().props.onScrollEndDrag(at(endAt(300) + 14, 300)));
      act(() => list().props.onMomentumScrollBegin(at(endAt(300) + 14, 300)));
      act(() =>
        tree.update(themedElement(view(142, () => (commits.count += 1)))),
      );
      act(() => list().props.onScroll(at(endAt(142) + 12, 142)));
      act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
      // A size report lands mid-fling too (a row measured, a reply growing): no pin either.
      contentSized(list(), 3060);
      act(() => jest.advanceTimersByTime(20));
      expect(calls).toEqual([]);
      // The fling rests at the end (still at the latest): the pins passed over are made once, on the next frame.
      act(() => list().props.onMomentumScrollEnd(at(endAt(142) + 32, 142)));
      act(() => jest.advanceTimersByTime(20));
      expect(calls).toEqual([{animated: false}]);
      // A fling that carries the reader away from the latest is left where it rests.
      calls.length = 0;
      act(() => list().props.onScrollBeginDrag(at(endAt(142), 142)));
      act(() => list().props.onScrollEndDrag(at(2100, 142)));
      act(() => list().props.onMomentumScrollBegin(at(2100, 142)));
      act(() =>
        tree.update(themedElement(view(436, () => (commits.count += 1)))),
      );
      act(() => list().props.onScroll(at(1200, 436)));
      act(() => list().props.onMomentumScrollEnd(at(900, 436)));
      act(() => jest.advanceTimersByTime(CHAT_LIST_FRAME_SETTLE_MS + 20));
      expect(calls).toEqual([]);
    });

    it('a fling a new drag catches (no momentum end) does not leave the list thinking the reader still holds the scroll', () => {
      const commits = {count: 0};
      const {tree, list, calls} = mountLong(142, commits);
      act(() => list().props.onScrollBeginDrag(at(endAt(142), 142)));
      act(() => list().props.onScrollEndDrag(at(endAt(142) - 6, 142)));
      act(() => list().props.onMomentumScrollBegin(at(endAt(142) - 6, 142)));
      // The finger catches the fling: UIKit sends no momentum end; a new drag begins and ends without momentum.
      act(() => list().props.onScrollBeginDrag(at(endAt(142) - 2, 142)));
      act(() => list().props.onScrollEndDrag(at(endAt(142), 142)));
      act(() => jest.advanceTimersByTime(20));
      calls.length = 0;
      // At rest at the latest: a dock change pins again.
      act(() =>
        tree.update(themedElement(view(436, () => (commits.count += 1)))),
      );
      expect(calls).toEqual([{animated: false}]);
    });
  });
});
