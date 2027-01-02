// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * DateInput's bottom sheet never covers its field: when the sheet opens and reports its top, the page scrolls the field
 * a margin above it, by the shortfall only, and scrolls back when the sheet closes. A field the sheet leaves clear does
 * not move the page. It works through a ScreenScroll reveal provider and through the screen's chrome scroll source, and
 * jumps under Reduce Motion. Render-model facts (layout events and measures are driven by hand).
 */
import React from 'react';
import {Dimensions, Platform, ScrollView, StyleSheet, View} from 'react-native';
import {ListGroupedPage} from '../List/groupedListMetrics';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {useScreenScrollProps} from '../navigation/chrome/screen';
import {InsetsProvider} from '../platform/insets';
import {ScreenInsetsProvider} from '../navigation/core/insets';
import {RouteContext} from '../navigation/core/contexts';
import {TopChromeAwayContext} from '../internal/headerCollapse';
import {useProvidedChromeScroll} from '../platform/chromeScroll';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {themedElement} from '../../test/render';
import {press} from '../../test/tree';
import {REVEAL_MARGIN} from '../platform/keyboardReveal';
import {
  ChromeScrollProvider,
  createChromeScroll,
} from '../platform/chromeScroll';
import {
  RevealScrollerProvider,
  useRevealScroller,
  type RevealScroller,
} from '../platform/keyboardReveal';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {
  PresentationHostProvider,
  type PresentationHost,
  type PresentationHostProps,
} from '../platform/presentationHost';
import {
  cancelRevealSettle,
  notifyRevealTopMoved,
  revealTopListenerCount,
  setRevealTop,
  revealScrollEnded,
  revealAboveOf,
  revealRoomOf,
  useRevealRoom,
} from '../internal/revealAbove';
import {useSheetFieldReveal} from '../internal/sheetReveal';
import type {SheetFieldReveal} from '../internal/sheetReveal';
import {DateInput} from './DateInput';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

const {height: H, width: W} = Dimensions.get('window');
const FIELD = {x: 16, width: 320, height: 40};
const SHEET = 420;

const trees: ReactTestRenderer[] = [];
/**
 * The page's scroll offset as its content view shows it (the content container sits at window y `−offset`): a test
 * sets where the page is without a scroll event; a scroll moves it, unless `read` models the platform.
 */
const page: {
  offset: number;
  read: (() => number) | null;
  top: number;
  line: number;
} = {
  offset: 0,
  read: null,
  // The scroll view's top in the window (Android lays it out below a drawn header).
  top: 0,
  // The top chrome's line the Screen's reveal keeps clear (a large title collapsing moves it, iOS).
  line: 0,
};
const lineListeners = new Set<() => void>();
/** The top chrome's line moves (iOS: a large title collapses or expands): the Screen re-renders with it. */
function moveLine(by: number) {
  page.line += by;
  act(() => lineListeners.forEach(listener => listener()));
}
const pageOffset = () => (page.read ? page.read() : page.offset);
/** A page scroll view at the window's top: its frame, its content view, and scrolls that move the page. */
function pageScrollView(scrollTo: jest.Mock) {
  return {
    measureInWindow: ((callback: Parameters<Measure>[0]) =>
      callback(0, page.top, W, H - page.top)) as Measure,
    scrollTo: (options: {y: number; animated?: boolean}) => {
      page.offset = options.y;
      scrollTo(options);
    },
    getInnerViewRef: () => ({
      measureInWindow: ((callback: Parameters<Measure>[0]) =>
        callback(0, page.top - pageOffset(), W, H)) as Measure,
    }),
  };
}
afterEach(() => {
  cancelRevealSettle();
  page.offset = 0;
  page.read = null;
  page.top = 0;
  page.line = 0;
  act(() => {
    for (const tree of trees.splice(0)) {
      tree.unmount();
    }
  });
  jest.useRealTimers();
});

/**
 * Host measures: the field's press target at `fieldTop` (inside the page's scroll view), the stand-in scroll view as
 * the whole window, everything else empty.
 */
/** The field's control box (a Pressable that is not an element itself): the reveal keeps the whole box in view. */
function isBoxElement(props: Record<string, unknown>): boolean {
  return props.accessible === false && props.focusable === false;
}

/** The field's press target and its control box: where a test puts the field, both measure. */
function isFieldHost(node: ReactTestInstance): boolean {
  if (node.instance == null) {
    return false;
  }
  if (
    node.props.accessibilityLabel === 'Due' &&
    node.props.accessibilityRole === 'button'
  ) {
    return true;
  }
  return (
    isBoxElement(node.props) &&
    node.findAll(
      child =>
        child.props.accessibilityLabel === 'Due' &&
        child.props.accessibilityRole === 'button',
    ).length > 0
  );
}

function nodeMock(fieldTop: number, scrollTo: jest.Mock) {
  return (element: {type: unknown; props: Record<string, unknown>}) => {
    if (element.type === 'RCTFakeScrollView') {
      return pageScrollView(scrollTo);
    }
    const isField =
      (element.props.accessibilityRole === 'button' &&
        element.props.accessibilityLabel === 'Due') ||
      isBoxElement(element.props);
    const frame: [number, number, number, number] = isField
      ? [FIELD.x, fieldTop, FIELD.width, FIELD.height]
      : [0, 0, 0, 0];
    return {
      measureInWindow: ((callback: Parameters<Measure>[0]) =>
        callback(...frame)) as Measure,
      measureLayout: (_relative: unknown, success: Parameters<Measure>[0]) =>
        success(...frame),
    };
  };
}

/** ScreenScroll's provider: useRevealScroller on the page's scroll view, provided around its content. */
/** The last Screen's scroller: a test reveals with it as a keyboard does. */
const screenScroller: {current: RevealScroller | null} = {current: null};
function Screen({children}: {children: React.ReactNode}) {
  const [, rerender] = React.useReducer((count: number) => count + 1, 0);
  React.useEffect(() => {
    lineListeners.add(rerender);
    return () => {
      lineListeners.delete(rerender);
    };
  }, []);
  const reveal = useRevealScroller({topInset: page.line});
  screenScroller.current = reveal.scroller;
  return (
    <RevealScrollerProvider value={reveal.scroller}>
      {React.createElement('RCTFakeScrollView', reveal.scrollProps)}
      {children}
    </RevealScrollerProvider>
  );
}

function mount(
  node: React.ReactElement,
  fieldTop: number,
  scrollTo: jest.Mock,
) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(themedElement(node), {
      createNodeMock: nodeMock(fieldTop, scrollTo) as never,
    });
  });
  trees.push(tree);
  return tree;
}

const field = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'button' &&
      node.props.accessibilityLabel === 'Due',
  )[0]!;

/** The drawn sheet's panel (role dialog): its layout gives the hug sheet its height. */
const panel = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.role === 'dialog' &&
      typeof node.props.onLayout === 'function',
  )[0];

/** The press target's views (View instances): measured where the test puts the field, inside the page's scroll view. */
function placeField(tree: ReactTestRenderer, fieldTop: number) {
  const views = tree.root.findAll(isFieldHost);
  for (const node of views) {
    const view = node.instance as {
      measureInWindow: Measure;
      measureLayout: (
        relative: unknown,
        success: Parameters<Measure>[0],
      ) => void;
    };
    view.measureInWindow = callback =>
      callback(FIELD.x, fieldTop, FIELD.width, FIELD.height);
    view.measureLayout = (_relative, success) =>
      success(FIELD.x, fieldTop, FIELD.width, FIELD.height);
  }
}

function openSheet(tree: ReactTestRenderer, fieldTop: number) {
  placeField(tree, fieldTop);
  press(field(tree.root));
  const sheet = panel(tree.root);
  expect(sheet).toBeDefined();
  act(() =>
    sheet!.props.onLayout({
      nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
    }),
  );
}

/**
 * Places the field where a page scrolled to `offset` shows it: window y `contentY − offset` (the scroll view's top is the
 * window's top), content y `contentY`. No scroll event reports the offset (a fresh screen, or a scroll the page did not see).
 */
function placeAtOffset(
  tree: ReactTestRenderer,
  contentY: number,
  offset: number,
) {
  for (const node of tree.root.findAll(isFieldHost)) {
    const view = node.instance as {
      measureInWindow: Measure;
      measureLayout: (
        relative: unknown,
        success: Parameters<Measure>[0],
      ) => void;
    };
    view.measureInWindow = callback =>
      callback(FIELD.x, contentY - offset, FIELD.width, FIELD.height);
    view.measureLayout = (_relative, success) =>
      success(FIELD.x, contentY, FIELD.width, FIELD.height);
  }
}

/** Opens the sheet over a page at `offset` and closes it; returns the scrolls it made. */
async function cycleAtOffset(
  tree: ReactTestRenderer,
  scrollTo: jest.Mock,
  contentY: number,
  offset: number,
) {
  const from = scrollTo.mock.calls.length;
  page.offset = offset;
  placeAtOffset(tree, contentY, offset);
  press(field(tree.root));
  act(() =>
    panel(tree.root)!.props.onLayout({
      nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
    }),
  );
  await act(async () => {});
  const sheet = tree.root.findAll(
    node => (node.type as unknown) === 'Modal',
  )[0]!;
  act(() => sheet.props.onRequestClose());
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
  return scrollTo.mock.calls.slice(from).map(call => call[0] as {y: number});
}

function closeSheetOf(tree: ReactTestRenderer) {
  const sheet = tree.root.findAll(
    node => (node.type as unknown) === 'Modal',
  )[0]!;
  act(() => sheet.props.onRequestClose());
}

const dateInput = (
  <DateInput label="Due" value="2026-03-21" onChange={() => undefined} />
);

describe("DateInput's bottom sheet keeps its field in view", () => {
  it('a field the sheet would cover: the page scrolls it above the sheet by the shortfall, and back on close', async () => {
    const scrollTo = jest.fn();
    const fieldTop = H - 120;
    const tree = mount(<Screen>{dateInput}</Screen>, fieldTop, scrollTo);
    openSheet(tree, fieldTop);
    await act(async () => {});
    const shortfall = fieldTop + FIELD.height + REVEAL_MARGIN - (H - SHEET);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith({y: shortfall, animated: true});
    // Close: the page scrolls back.
    const sheet = tree.root.findAll(
      node => (node.type as unknown) === 'Modal',
    )[0]!;
    act(() => sheet.props.onRequestClose());
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(scrollTo).toHaveBeenLastCalledWith({y: 0, animated: true});
  });

  it('a field above the sheet: nothing scrolls, open or closed', async () => {
    const scrollTo = jest.fn();
    const tree = mount(<Screen>{dateInput}</Screen>, 120, scrollTo);
    openSheet(tree, 120);
    await act(async () => {});
    expect(scrollTo).not.toHaveBeenCalled();
    const sheet = tree.root.findAll(
      node => (node.type as unknown) === 'Modal',
    )[0]!;
    act(() => sheet.props.onRequestClose());
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("a field in a modal sheet over the page: the page's scroll view does not move", async () => {
    const scrollTo = jest.fn();
    const fieldTop = H - 120;
    const tree = mount(
      <Screen>
        <BottomSheet isOpen onOpenChange={() => undefined} label="Form">
          {dateInput}
        </BottomSheet>
      </Screen>,
      fieldTop,
      scrollTo,
    );
    placeField(tree, fieldTop);
    press(field(tree.root));
    const sheets = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.role === 'dialog' &&
        typeof node.props.onLayout === 'function',
    );
    for (const sheet of sheets) {
      act(() =>
        sheet.props.onLayout({
          nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
        }),
      );
    }
    await act(async () => {});
    expect(sheets.length).toBe(2);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("the platform's native sheet (iOS): once UIKit has presented it, the page scrolls the field above the sheet's top (from its stop's height), and back on close", async () => {
    const seen: PresentationHostProps[] = [];
    function MockHost(props: PresentationHostProps): React.JSX.Element {
      seen.push(props);
      return <View testID="sheet-host">{props.children}</View>;
    }
    const host: PresentationHost = {
      isAvailable: () => true,
      supports: kind => kind === 'sheet',
      component: MockHost,
    };
    const scrollTo = jest.fn();
    const fieldTop = H - 120;
    const tree = mount(
      <PresentationHostProvider host={host}>
        <Screen>{dateInput}</Screen>
      </PresentationHostProvider>,
      fieldTop,
      scrollTo,
    );
    placeField(tree, fieldTop);
    press(field(tree.root));
    expect(scrollTo).not.toHaveBeenCalled();
    act(() => seen[seen.length - 1]!.onPresented?.({}));
    await act(async () => {});
    // The sheet's top from its stop: the detent height above UIKit's floating gap (8 pt), never a measure inside the
    // presented view (that reads the view's own frame).
    const sheet = seen[seen.length - 1]!.sheet!;
    const top = H - sheet.heights![sheet.selectedIndex ?? 0]! - 8;
    const shortfall = fieldTop + FIELD.height + REVEAL_MARGIN - top;
    expect(shortfall).toBeGreaterThan(0);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith({y: shortfall, animated: true});
    act(() => seen[seen.length - 1]!.onUserDismiss({reason: 'swipe'}));
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(scrollTo).toHaveBeenLastCalledWith({y: 0, animated: true});
  });

  it("the native sheet's content measures in its presented view (iOS: y 0 at the panel's top): a field above the sheet does not move", async () => {
    const seen: PresentationHostProps[] = [];
    function MockHost(props: PresentationHostProps): React.JSX.Element {
      seen.push(props);
      return <View testID="sheet-host">{props.children}</View>;
    }
    const host: PresentationHost = {
      isAvailable: () => true,
      supports: kind => kind === 'sheet',
      component: MockHost,
    };
    const scrollTo = jest.fn();
    const tree = mount(
      <PresentationHostProvider host={host}>
        <Screen>{dateInput}</Screen>
      </PresentationHostProvider>,
      0,
      scrollTo,
    );
    press(field(tree.root));
    // A field 40 dp above the sheet's top (the stop's height above UIKit's 8 pt floating gap).
    const sheet = seen[seen.length - 1]!.sheet!;
    const top = H - sheet.heights![sheet.selectedIndex ?? 0]! - 8;
    placeField(tree, top - FIELD.height - 40);
    // What a measure inside the presented sheet reads on iOS: the presented view's own frame, from y 0.
    for (const node of tree.root.findAll(
      each => each.props.role === 'dialog' && each.instance != null,
    )) {
      (node.instance as {measureInWindow: Measure}).measureInWindow =
        callback => callback(0, 0, W - 16, SHEET);
    }
    act(() => seen[seen.length - 1]!.onPresented?.({}));
    await act(async () => {});
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('a report that needs no scroll (the sheet before its final height) leaves the next report free: one scroll per opening, again after a close', async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const fieldTop = H - 120;
      let reveal!: SheetFieldReveal;
      let fieldView: {measureInWindow: Measure} | null = null;
      function Opener() {
        reveal = useSheetFieldReveal(() => fieldView as never);
        return null;
      }
      mount(
        <Screen>
          <Opener />
        </Screen>,
        fieldTop,
        scrollTo,
      );
      fieldView = {
        measureInWindow: (callback: Parameters<Measure>[0]) =>
          callback(FIELD.x, fieldTop, FIELD.width, FIELD.height),
        measureLayout: (_relative: unknown, success: Parameters<Measure>[0]) =>
          success(FIELD.x, fieldTop, FIELD.width, FIELD.height),
      } as never;
      const shortfall = fieldTop + FIELD.height + REVEAL_MARGIN - (H - SHEET);
      for (let round = 0; round < 2; round += 1) {
        // First the stale top (near the window's bottom: nothing to do), then the real one, then the real one again.
        await act(async () => reveal.onSheetTop(H - 10));
        expect(scrollTo).toHaveBeenCalledTimes(round * 2);
        await act(async () => reveal.onSheetTop(H - SHEET));
        await act(async () => reveal.onSheetTop(H - SHEET));
        expect(scrollTo).toHaveBeenCalledTimes(round * 2 + 1);
        expect(scrollTo).toHaveBeenLastCalledWith({
          y: shortfall,
          animated: false,
        });
        act(() => reveal.onSheetClose());
        expect(scrollTo).toHaveBeenCalledTimes(round * 2 + 2);
        expect(scrollTo).toHaveBeenLastCalledWith({y: 0, animated: false});
      }
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it('Android, the last field of a short page: the screen adds room under its content, then the page scrolls the field above the sheet; on close it scrolls back and the room goes', async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const os = Platform.OS;
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      act(() => source.scrollViewRef(pageScrollView(scrollTo)));
      // A short page: its content is exactly the viewport, so the scroll view cannot move at all.
      act(() => {
        source.boundsProps.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: W, height: H}},
        } as never);
        source.boundsProps.onContentSizeChange(W, H);
      });
      const rooms: number[] = [];
      // The screen's content padding: it draws the room, and the content grows by it.
      function Content() {
        const room = useRevealRoom(source);
        rooms.push(room);
        React.useEffect(() => {
          source.boundsProps.onContentSizeChange(W, H + room);
        }, [room]);
        return null;
      }
      const fieldTop = H - 60;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          <Content />
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      await act(async () => {});
      // The field moves with the page's scroll (the reveal checks where it ended).
      scrollTo.mockImplementation(({y}: {y: number}) =>
        placeAtOffset(tree, fieldTop, y),
      );
      Object.defineProperty(Platform, 'OS', {
        value: 'android',
        configurable: true,
      });
      openSheet(tree, fieldTop);
      // The content grows, then the reveal waits two frames for the native view to take the new size.
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
      });
      const shortfall = fieldTop + FIELD.height + REVEAL_MARGIN - (H - SHEET);
      expect(rooms[rooms.length - 1]).toBe(Math.ceil(shortfall));
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo.mock.calls[0]![0]).toMatchObject({
        y: shortfall,
        animated: false,
      });
      const sheet = tree.root.findAll(
        node => (node.type as unknown) === 'Modal',
      )[0]!;
      act(() => sheet.props.onRequestClose());
      // The room goes once the page is back: after the scroll back and its check.
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      expect(scrollTo).toHaveBeenCalledTimes(2);
      expect(scrollTo.mock.calls[1]![0]).toMatchObject({y: 0});
      expect(rooms[rooms.length - 1]).toBe(0);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  // The room is never compared away and never counted twice: the page computes its own bottom by its rule, then adds
  // the room (internal/revealAbove). Each path: a 100 dp room on a short page, the field the page's last row.
  for (const [label, bars, how] of [
    ["a caller that copies the screen's content style", 48, 'flattened'],
    ['a screen with no bottom bars', 0, 'spread'],
    ['contentInsetAdjustmentBehavior="never"', 48, 'never'],
  ] as const) {
    it(`Android ListGroupedPage, ${label}: a 100 dp room adds 100 dp to the page's own bottom, the page scrolls by the full shortfall, and the bottom is back after close`, async () => {
      const os = Platform.OS;
      jest.useFakeTimers();
      Object.defineProperty(Platform, 'OS', {
        value: 'android',
        configurable: true,
      });
      try {
        const scrollTo = jest.fn();
        const source = createChromeScroll();
        // A short page: its content is exactly the viewport, so all of the move needs room.
        act(() => {
          source.boundsProps.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: W, height: H}},
          } as never);
          source.boundsProps.onContentSizeChange(W, H);
        });
        function Page() {
          const screen = useScreenScrollProps();
          return (
            <ListGroupedPage
              {...screen}
              {...(how === 'flattened'
                ? {
                    // A copy of the screen's style, as a caller that adds its own keys makes.
                    contentContainerStyle: {
                      ...StyleSheet.flatten(screen.contentContainerStyle),
                    },
                  }
                : null)}
              {...(how === 'never'
                ? {contentInsetAdjustmentBehavior: 'never' as const}
                : null)}>
              <List variant="insetGrouped" header="Trip">
                <ListItem label="Hotel" />
              </List>
              {/* The page's last row. Jest's ScrollView stand-in gives a List no scroller context, so a List draws a
                  scroll view of its own there; in an app it renders in flow inside the page. */}
              {dateInput}
            </ListGroupedPage>
          );
        }
        const ROOM = 100;
        const fieldTop = H - SHEET + ROOM - FIELD.height - REVEAL_MARGIN;
        const tree = mount(
          <InsetsProvider insets={{top: 24, right: 0, bottom: bars, left: 0}}>
            <ChromeScrollProvider source={source}>
              <Page />
            </ChromeScrollProvider>
          </InsetsProvider>,
          fieldTop,
          scrollTo,
        );
        // The page's ScrollView feeds the provided source through the screen props' ref; Jest's stand-in instance
        // gets the page's frame and the scroll mock.
        const host = tree.root.findAllByType(ScrollView)[0]!.instance as {
          measureInWindow: Measure;
          scrollTo: jest.Mock;
        };
        Object.assign(host, pageScrollView(scrollTo));
        const pageBottom = () =>
          Number(
            (
              StyleSheet.flatten(
                tree.root.findAllByType(ScrollView)[0]!.props
                  .contentContainerStyle,
              ) as {paddingBottom?: number; paddingVertical?: number}
            ).paddingBottom ??
              (
                StyleSheet.flatten(
                  tree.root.findAllByType(ScrollView)[0]!.props
                    .contentContainerStyle,
                ) as {paddingVertical?: number}
              ).paddingVertical ??
              0,
          );
        const gap = Number(
          (
            StyleSheet.flatten(
              tree.root.findAllByType(ScrollView)[0]!.props
                .contentContainerStyle,
            ) as {paddingVertical?: number}
          ).paddingVertical ?? 0,
        );
        // The page's own bottom, by its rule: its section gap plus the bars, or (never) the screen's padding alone.
        const own = how === 'never' ? bars : gap + bars;
        expect(pageBottom()).toBe(own);
        openSheet(tree, fieldTop);
        // No content-size report in Jest: the reveal scrolls after its short wait.
        for (let step = 0; step < 4; step += 1) {
          await act(async () => {});
          act(() => jest.advanceTimersByTime(100));
        }
        await act(async () => {});
        expect(pageBottom()).toBe(own + ROOM);
        expect(scrollTo).toHaveBeenCalledTimes(1);
        expect(scrollTo.mock.calls[0]![0]).toMatchObject({y: ROOM});
        const sheet = tree.root.findAll(
          node => (node.type as unknown) === 'Modal',
        )[0]!;
        act(() => sheet.props.onRequestClose());
        await act(async () => {});
        // The room goes once the page is back: after the scroll back and its check.
        for (let step = 0; step < 10; step += 1) {
          act(() => jest.advanceTimersByTime(100));
          await act(async () => {});
        }
        expect(scrollTo).toHaveBeenCalledTimes(2);
        expect(scrollTo.mock.calls[1]![0]).toMatchObject({y: 0});
        expect(pageBottom()).toBe(own);
      } finally {
        jest.useRealTimers();
        Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      }
    });
  }

  // iOS rests a screen's scroll view at its negative inset offset (the bars and a large title above the content), and
  // no scroll event reports it until the page scrolls. A short page: the field sits low, the reveal scrolls past the end.
  const INSET_OFFSET = -116;
  const CONTENT_Y = H - 200;
  const shortfallAt = (offset: number) =>
    CONTENT_Y - offset + FIELD.height + REVEAL_MARGIN - (H - SHEET);

  it('a short page on a fresh screen (iOS rests at its inset offset, no scroll event yet): the page scrolls by the exact shortfall from where it is, and close restores that exact offset', async () => {
    const scrollTo = jest.fn();
    const tree = mount(<Screen>{dateInput}</Screen>, 0, scrollTo);
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrolls = await cycleAtOffset(
        tree,
        scrollTo,
        CONTENT_Y,
        INSET_OFFSET,
      );
      expect(scrolls).toEqual([
        {y: INSET_OFFSET + shortfallAt(INSET_OFFSET), animated: false},
        {y: INSET_OFFSET, animated: false},
      ]);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it('a reopen from an offset the page did not report (a scroll it did not see): the reveal starts from where the page is, and close goes back there', async () => {
    const scrollTo = jest.fn();
    const tree = mount(<Screen>{dateInput}</Screen>, 0, scrollTo);
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      await cycleAtOffset(tree, scrollTo, CONTENT_Y, INSET_OFFSET);
      const moved = 30;
      const scrolls = await cycleAtOffset(tree, scrollTo, CONTENT_Y, moved);
      expect(scrolls).toEqual([
        {y: moved + shortfallAt(moved), animated: false},
        {y: moved, animated: false},
      ]);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it("a short page on a fresh screen through the screen's chrome scroll source: the exact shortfall from the measured offset, and the exact restore", async () => {
    const scrollTo = jest.fn();
    const source = createChromeScroll();
    act(() => source.scrollViewRef(pageScrollView(scrollTo)));
    const tree = mount(
      <ChromeScrollProvider source={source}>{dateInput}</ChromeScrollProvider>,
      0,
      scrollTo,
    );
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      await act(async () => {});
      const scrolls = await cycleAtOffset(
        tree,
        scrollTo,
        CONTENT_Y,
        INSET_OFFSET,
      );
      expect(scrolls.map(scroll => scroll.y)).toEqual([
        INSET_OFFSET + shortfallAt(INSET_OFFSET),
        INSET_OFFSET,
      ]);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  /**
   * A page as iOS scrolls it under a large title, at rest at `rest`. A programmatic scroll back that expands the title
   * again leaves the offset one title height past the top (the device rows: +44 per close, cleared by a touch); a jump that
   * collapses it (`onCollapse`, Reduce Motion on the device) moves it by the title's height too.
   */
  function largeTitlePage(rest: number, title: number, onCollapse: boolean) {
    let offset = rest;
    let collapsed = false;
    const scrollTo = jest.fn(({y}: {y: number; animated?: boolean}) => {
      let next = y;
      const collapses = next > rest + title;
      // iOS moves the offset by the title's height as it collapses or expands, and the bar's line with it.
      // (The bar's report of its new line comes a frame later.)
      if (collapses && !collapsed && onCollapse) {
        next += title;
        setTimeout(() => moveLine(-title), 16);
      } else if (!collapses && collapsed) {
        next -= title;
        setTimeout(() => moveLine(title), 16);
      }
      collapsed = collapses;
      offset = next;
    });
    return {
      scrollTo,
      offset: () => offset,
      /** A person moves the page (no programmatic scroll). */
      drag: (to: number) => {
        offset = to;
      },
    };
  }

  function followPage(
    tree: ReactTestRenderer,
    contentY: number,
    page: {offset: () => number},
  ) {
    for (const node of tree.root.findAll(isFieldHost)) {
      const view = node.instance as {
        measureInWindow: Measure;
        measureLayout: (
          relative: unknown,
          success: Parameters<Measure>[0],
        ) => void;
      };
      view.measureInWindow = callback =>
        callback(FIELD.x, contentY - page.offset(), FIELD.width, FIELD.height);
      view.measureLayout = (_relative, success) =>
        success(FIELD.x, contentY, FIELD.width, FIELD.height);
    }
  }

  for (const reduced of [false, true]) {
    it(`iOS, a short page under a large title${reduced ? ', Reduce Motion' : ''}: three open/close cycles; every open puts the field just above the sheet and every close returns the page to its starting offset (within 0.5 pt), though iOS moves the offset by the title's height on its own`, async () => {
      const TITLE = 44;
      const model = largeTitlePage(INSET_OFFSET, TITLE, reduced);
      page.read = model.offset;
      const tree = mount(<Screen>{dateInput}</Screen>, 0, model.scrollTo);
      fakeAccessibilityInfo.set('reduceMotion', reduced);
      // The scroll settles, then the reveal checks where the field ended (two frames later).
      const wait = async () => {
        for (let step = 0; step < 6; step += 1) {
          await act(async () => {});
          act(() => jest.advanceTimersByTime(100));
        }
        await act(async () => {});
      };
      jest.useFakeTimers();
      try {
        await act(async () => {});
        followPage(tree, CONTENT_Y, model);
        const start = CONTENT_Y - model.offset();
        for (let cycle = 0; cycle < 3; cycle += 1) {
          press(field(tree.root));
          act(() =>
            panel(tree.root)!.props.onLayout({
              nativeEvent: {
                layout: {x: 0, y: H - SHEET, width: W, height: SHEET},
              },
            }),
          );
          await wait();
          const open = CONTENT_Y - model.offset();
          expect(open + FIELD.height + REVEAL_MARGIN).toBeCloseTo(H - SHEET, 0);
          const sheet = tree.root.findAll(
            node => (node.type as unknown) === 'Modal',
          )[0]!;
          act(() => sheet.props.onRequestClose());
          await wait();
          expect(Math.abs(CONTENT_Y - model.offset() - start)).toBeLessThan(
            0.5,
          );
        }
      } finally {
        jest.useRealTimers();
        fakeAccessibilityInfo.set('reduceMotion', false);
      }
    });
  }

  it('a field inside a scrolled inner area: the page scrolls by the page shortfall only, from its own offset, and close restores that offset exactly', async () => {
    const scrollTo = jest.fn();
    const tree = mount(<Screen>{dateInput}</Screen>, 0, scrollTo);
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const pageAt = 20;
      const inner = 100;
      page.offset = pageAt;
      // The inner area is scrolled by `inner`: the field shows that much higher than its layout position says.
      const windowY = CONTENT_Y - pageAt - inner;
      for (const node of tree.root.findAll(isFieldHost)) {
        const view = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        view.measureInWindow = callback =>
          callback(FIELD.x, windowY, FIELD.width, FIELD.height);
        view.measureLayout = (_relative, success) =>
          success(FIELD.x, CONTENT_Y, FIELD.width, FIELD.height);
      }
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
        }),
      );
      await act(async () => {});
      const shortfall = windowY + FIELD.height + REVEAL_MARGIN - (H - SHEET);
      expect(shortfall).toBeGreaterThan(0);
      const sheet = tree.root.findAll(
        node => (node.type as unknown) === 'Modal',
      )[0]!;
      act(() => sheet.props.onRequestClose());
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });
      expect(scrollTo.mock.calls.map(call => call[0].y)).toEqual([
        pageAt + shortfall,
        pageAt,
      ]);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  // The check after a close never fights a person or another owner.
  async function flush(ms: number) {
    for (let at = 0; at < ms; at += 50) {
      await act(async () => {});
      act(() => jest.advanceTimersByTime(50));
    }
    await act(async () => {});
  }
  function openAndClose(tree: ReactTestRenderer) {
    press(field(tree.root));
    act(() =>
      panel(tree.root)!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
      }),
    );
  }
  function closeSheet(tree: ReactTestRenderer) {
    const sheet = tree.root.findAll(
      node => (node.type as unknown) === 'Modal',
    )[0]!;
    act(() => sheet.props.onRequestClose());
  }

  it('a drag right after a close cancels the check: the page stays where the finger put it', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const model = largeTitlePage(INSET_OFFSET, 44, false);
      const source = createChromeScroll();
      act(() =>
        source.scrollViewRef({
          measureInWindow: ((callback: Parameters<Measure>[0]) =>
            callback(0, 0, W, H)) as Measure,
          scrollTo: model.scrollTo,
          getInnerViewRef: () => ({
            measureInWindow: ((callback: Parameters<Measure>[0]) =>
              callback(0, -model.offset(), W, H)) as Measure,
          }),
        }),
      );
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        0,
        model.scrollTo,
      );
      await flush(50);
      followPage(tree, CONTENT_Y, model);
      openAndClose(tree);
      await flush(600);
      closeSheet(tree);
      const afterClose = model.scrollTo.mock.calls.length;
      // iOS left the page one title height past its top; the person drags at once.
      source.boundsProps.onScrollBeginDrag?.({} as never);
      model.drag(-300);
      await flush(1000);
      expect(model.scrollTo.mock.calls.length).toBe(afterClose);
      expect(model.offset()).toBe(-300);
    } finally {
      jest.useRealTimers();
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it('a keyboard reveal right after a close is not undone', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const tree = mount(<Screen>{dateInput}</Screen>, 0, scrollTo);
      await flush(50);
      page.offset = 0;
      placeAtOffset(tree, CONTENT_Y, 0);
      openAndClose(tree);
      await flush(600);
      closeSheet(tree);
      await act(async () => {});
      const keyboard = screenScroller.current!.reveal(
        {x: 0, y: H - 30, width: W, height: 30},
        0,
      );
      await flush(1000);
      await act(async () => {
        await keyboard;
      });
      const last = scrollTo.mock.calls[scrollTo.mock.calls.length - 1]![0];
      expect(last.y).toBeGreaterThan(0);
      expect(page.offset).toBe(last.y);
    } finally {
      jest.useRealTimers();
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it("another sheet's reveal right after a close (a Popover's no-side sheet) is not undone", async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      act(() => source.scrollViewRef(pageScrollView(scrollTo)));
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        0,
        scrollTo,
      );
      await flush(50);
      placeAtOffset(tree, CONTENT_Y, 0);
      openAndClose(tree);
      await flush(600);
      closeSheet(tree);
      await act(async () => {});
      const popover = revealAboveOf(source)!(
        {x: 0, y: H - 30, width: W, height: 30},
        H - 200,
        false,
      );
      await flush(1000);
      await act(async () => {
        await popover;
      });
      const last = scrollTo.mock.calls[scrollTo.mock.calls.length - 1]![0];
      expect(last.y).toBeGreaterThan(0);
      expect(page.offset).toBe(last.y);
    } finally {
      jest.useRealTimers();
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  for (const [where, scrollTop] of [
    ['a scroll view under the bars (iOS)', 0],
    ['a scroll view laid out below the header (Android)', 176],
  ] as const) {
    it(`a header 176 px tall (a large font size), ${where}: the whole field stays below the header; when the band to the sheet is too small, the field's top sits just under it`, async () => {
      fakeAccessibilityInfo.set('reduceMotion', true);
      try {
        const scrollTo = jest.fn();
        const HEADER = 176;
        const SHEET_TOP = 300;
        const TALL = 140;
        let source: ReturnType<typeof createChromeScroll> | null = null;
        function Probe() {
          // The screen's scroll props register where its top chrome ends.
          useScreenScrollProps();
          source = useProvidedChromeScroll() as typeof source;
          return null;
        }
        const tree = mount(
          <RouteContext.Provider
            value={{key: 'header-route', name: 'Docs'} as never}>
            <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
              <ScreenInsetsProvider
                base={{top: HEADER, right: 0, bottom: 0, left: 0}}>
                <ChromeScrollProvider scrollKey="header-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </ScreenInsetsProvider>
            </InsetsProvider>
          </RouteContext.Provider>,
          0,
          scrollTo,
        );
        const view = pageScrollView(scrollTo);
        // The scroll view's frame starts at `scrollTop` in the window; its content view moves with the page.
        view.measureInWindow = ((callback: Parameters<Measure>[0]) =>
          callback(0, scrollTop, W, H - scrollTop)) as Measure;
        view.getInnerViewRef = () => ({
          measureInWindow: ((callback: Parameters<Measure>[0]) =>
            callback(0, scrollTop - pageOffset(), W, H)) as Measure,
        });
        act(() => source!.scrollViewRef(view));
        const fieldY = 300;
        for (const node of tree.root.findAll(isFieldHost)) {
          const view = node.instance as {
            measureInWindow: Measure;
            measureLayout: (
              relative: unknown,
              success: Parameters<Measure>[0],
            ) => void;
          };
          view.measureInWindow = callback =>
            callback(FIELD.x, fieldY, FIELD.width, TALL);
          view.measureLayout = (_relative, success) =>
            success(FIELD.x, fieldY, FIELD.width, TALL);
        }
        press(field(tree.root));
        act(() =>
          panel(tree.root)!.props.onLayout({
            nativeEvent: {
              layout: {x: 0, y: SHEET_TOP, width: W, height: H - SHEET_TOP},
            },
          }),
        );
        await act(async () => {});
        // The field (140 tall) needs 148 to clear the sheet, but only 116 keeps its top under the header.
        expect(scrollTo.mock.calls[0]![0].y).toBe(
          fieldY - (HEADER + REVEAL_MARGIN),
        );
      } finally {
        fakeAccessibilityInfo.set('reduceMotion', false);
      }
    });
  }

  // A device at font scale 2.0 (in px there, the same here in dp): the scroll view starts below a header
  // that ends at 176, the sheet's top is at 352, and the field is 140 tall.
  for (const fieldTop of [500, 352]) {
    it(`Android at a large font: a 140-tall field at ${fieldTop} under a sheet at 352, below a header ending at 176 (the scroll view starts there): the field ends whole between the two (top 204)`, async () => {
      fakeAccessibilityInfo.set('reduceMotion', true);
      try {
        const scrollTo = jest.fn();
        let source: ReturnType<typeof createChromeScroll> | null = null;
        function Probe() {
          useScreenScrollProps();
          source = useProvidedChromeScroll() as typeof source;
          return null;
        }
        const tree = mount(
          <RouteContext.Provider
            value={{key: 'font-route', name: 'Docs'} as never}>
            <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
              <ScreenInsetsProvider
                base={{top: 176, right: 0, bottom: 0, left: 0}}>
                <ChromeScrollProvider scrollKey="font-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </ScreenInsetsProvider>
            </InsetsProvider>
          </RouteContext.Provider>,
          0,
          scrollTo,
        );
        const view = pageScrollView(scrollTo);
        view.measureInWindow = ((callback: Parameters<Measure>[0]) =>
          callback(0, 176, W, H - 176)) as Measure;
        view.getInnerViewRef = () => ({
          measureInWindow: ((callback: Parameters<Measure>[0]) =>
            callback(0, 176 - pageOffset(), W, H)) as Measure,
        });
        act(() => source!.scrollViewRef(view));
        for (const node of tree.root.findAll(isFieldHost)) {
          const instance = node.instance as {
            measureInWindow: Measure;
            measureLayout: (
              relative: unknown,
              success: Parameters<Measure>[0],
            ) => void;
          };
          instance.measureInWindow = callback =>
            callback(FIELD.x, fieldTop, FIELD.width, 140);
          instance.measureLayout = (_relative, success) =>
            success(FIELD.x, fieldTop - 176, FIELD.width, 140);
        }
        press(field(tree.root));
        act(() =>
          panel(tree.root)!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 352, width: W, height: H - 352}},
          }),
        );
        await act(async () => {});
        expect(scrollTo).toHaveBeenCalledTimes(1);
        expect(fieldTop - scrollTo.mock.calls[0]![0].y).toBe(204);
      } finally {
        fakeAccessibilityInfo.set('reduceMotion', false);
      }
    });
  }

  it('Android, the room under a short page goes only once the page is back: a slow scroll back is not cut short', async () => {
    jest.useFakeTimers();
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const calls: {y: number; room: number}[] = [];
      const source = createChromeScroll();
      // A scroll that takes 600 ms to land (a slow animated scroll back): the offset moves a little every frame.
      const view = pageScrollView(jest.fn());
      const roomNow = () => revealRoomOf(source)!.get();
      let glide: {from: number; to: number; at: number} | null = null;
      page.read = () => {
        if (glide !== null) {
          const done = Math.min(1, (Date.now() - glide.at) / 600);
          page.offset = glide.from + (glide.to - glide.from) * done;
          if (done >= 1) {
            glide = null;
          }
        }
        return page.offset;
      };
      view.scrollTo = (options: {y: number; animated?: boolean}) => {
        calls.push({y: options.y, room: roomNow()});
        if (options.animated === false) {
          glide = null;
          page.offset = options.y;
          return;
        }
        glide = {from: page.offset, to: options.y, at: Date.now()};
      };
      act(() => source.scrollViewRef(view));
      act(() => {
        source.boundsProps.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: W, height: H}},
        } as never);
        source.boundsProps.onContentSizeChange(W, H);
      });
      function Content() {
        const room = useRevealRoom(source);
        React.useEffect(() => {
          source.boundsProps.onContentSizeChange(W, H + room);
        }, [room]);
        return null;
      }
      const fieldTop = H - 60;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          <Content />
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        jest.fn(),
      );
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 50) {
          act(() => jest.advanceTimersByTime(50));
          await act(async () => {});
        }
      };
      openSheet(tree, fieldTop);
      await advance(1500);
      expect(calls[0]!.y).toBeGreaterThan(0);
      expect(roomNow()).toBeGreaterThan(0);
      closeSheetOf(tree);
      // The old rule cleared the room at the settle time (320 ms), while the page was still on its way back.
      await advance(400);
      expect(roomNow()).toBeGreaterThan(0);
      await advance(1500);
      expect(page.offset).toBe(0);
      expect(roomNow()).toBe(0);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      jest.useRealTimers();
    }
  });

  for (const fieldTop of [500, 352]) {
    it(`Android, a ScreenScroll page at a large font: a 140-tall field at ${fieldTop} under a sheet at 352, the scroll view starting below a header ending at 176: the field ends whole between the two (top 204)`, async () => {
      fakeAccessibilityInfo.set('reduceMotion', true);
      try {
        const scrollTo = jest.fn();
        // ScreenScroll's provider with the screen's top inset (176: the header's bottom, a window line).
        function AndroidScreen({children}: {children: React.ReactNode}) {
          const reveal = useRevealScroller({topInset: 176});
          return (
            <RevealScrollerProvider value={reveal.scroller}>
              {React.createElement('RCTFakeScrollView', reveal.scrollProps)}
              {children}
            </RevealScrollerProvider>
          );
        }
        page.top = 176;
        const tree = mount(
          <AndroidScreen>{dateInput}</AndroidScreen>,
          0,
          scrollTo,
        );
        for (const node of tree.root.findAll(isFieldHost)) {
          const instance = node.instance as {
            measureInWindow: Measure;
            measureLayout: (
              relative: unknown,
              success: Parameters<Measure>[0],
            ) => void;
          };
          instance.measureInWindow = callback =>
            callback(FIELD.x, fieldTop, FIELD.width, 140);
          instance.measureLayout = (_relative, success) =>
            success(FIELD.x, fieldTop - 176, FIELD.width, 140);
        }
        press(field(tree.root));
        act(() =>
          panel(tree.root)!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 352, width: W, height: H - 352}},
          }),
        );
        await act(async () => {});
        expect(scrollTo).toHaveBeenCalledTimes(1);
        expect(fieldTop - scrollTo.mock.calls[0]![0].y).toBe(204);
      } finally {
        fakeAccessibilityInfo.set('reduceMotion', false);
      }
    });
  }

  it('Android: a touch during the scroll back does not drop the room while the page still needs it; the room goes once the page rests back inside its content', async () => {
    jest.useFakeTimers();
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const source = createChromeScroll();
      const view = pageScrollView(jest.fn());
      const roomNow = () => revealRoomOf(source)!.get();
      // A scroll that takes 600 ms to land (a slow animated scroll back).
      view.scrollTo = (options: {y: number; animated?: boolean}) => {
        setTimeout(
          () => {
            page.offset = options.y;
          },
          options.animated === false ? 0 : 600,
        );
      };
      act(() => source.scrollViewRef(view));
      act(() => {
        source.boundsProps.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: W, height: H}},
        } as never);
        source.boundsProps.onContentSizeChange(W, H);
      });
      function Content() {
        const room = useRevealRoom(source);
        React.useEffect(() => {
          source.boundsProps.onContentSizeChange(W, H + room);
        }, [room]);
        return null;
      }
      const fieldTop = H - 60;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          <Content />
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        jest.fn(),
      );
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 50) {
          act(() => jest.advanceTimersByTime(50));
          await act(async () => {});
        }
      };
      openSheet(tree, fieldTop);
      await advance(1500);
      expect(roomNow()).toBeGreaterThan(0);
      closeSheetOf(tree);
      await advance(100);
      // A finger lands while the page is still on its way back: the check stands down, the room stays.
      act(() => source.boundsProps.onTouchStart?.({} as never));
      await advance(200);
      expect(roomNow()).toBeGreaterThan(0);
      // The page lands back at 0 and comes to rest: the room goes.
      await advance(600);
      act(() =>
        source.boundsProps.onTouchEnd?.({nativeEvent: {touches: []}} as never),
      );
      await advance(1500);
      expect(page.offset).toBe(0);
      expect(roomNow()).toBe(0);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      jest.useRealTimers();
    }
  });

  it("the page's scroll view goes away right after a close: the pending check stands down, with no warning and no scroll of the gone view", async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const model = largeTitlePage(INSET_OFFSET, 44, false);
      const source = createChromeScroll();
      act(() =>
        source.scrollViewRef({
          measureInWindow: ((callback: Parameters<Measure>[0]) =>
            callback(0, 0, W, H)) as Measure,
          scrollTo: model.scrollTo,
          getInnerViewRef: () => ({
            measureInWindow: ((callback: Parameters<Measure>[0]) =>
              callback(0, -model.offset(), W, H)) as Measure,
          }),
        }),
      );
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        0,
        model.scrollTo,
      );
      await flush(50);
      followPage(tree, CONTENT_Y, model);
      openAndClose(tree);
      await flush(600);
      closeSheet(tree);
      const afterClose = model.scrollTo.mock.calls.length;
      // The screen unmounts (its scroll view detaches) inside the check's window.
      act(() => source.scrollViewRef(null));
      await flush(1000);
      expect(model.scrollTo.mock.calls.length).toBe(afterClose);
    } finally {
      jest.useRealTimers();
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it('a ScreenScroll page whose bottom bar slides away: the scroll back stops at the short end, the bar comes back, and exactly one correction lands at the saved offset', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const END = 1000;
      const source = createChromeScroll();
      const report = (end: number) =>
        act(() => source.boundsProps.onContentSizeChange(W, end + H));
      let end = END;
      const scrolls: number[] = [];
      let fakeView: ReactTestInstance | null = null;
      // The ScreenScroll's own scroll event (offset, content and layout), as the platform sends it after a scroll.
      const scrolled = () =>
        act(() =>
          fakeView!.props.onScroll({
            nativeEvent: {
              contentOffset: {x: 0, y: page.offset},
              contentSize: {width: W, height: end + H},
              layoutMeasurement: {width: W, height: H},
            },
          }),
        );
      const scrollTo = jest.fn((options: {y: number; animated?: boolean}) => {
        scrolls.push(options.y);
        if (options.y > END) {
          // The reveal's scroll past the end lands; the bar slides away.
          page.offset = options.y;
          end = END - 260;
          report(end);
          scrolled();
          return;
        }
        const from = scrolls.length > 1 ? scrolls[scrolls.length - 2]! : 0;
        page.offset = Math.max(0, Math.min(options.y, end));
        scrolled();
        if (options.y < from) {
          setTimeout(() => {
            end = END;
            report(end);
          }, 700);
        }
      });
      act(() =>
        source.boundsProps.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: W, height: H}},
        } as never),
      );
      report(END);
      page.offset = END;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          <Screen>{dateInput}</Screen>
        </ChromeScrollProvider>,
        0,
        scrollTo,
      );
      fakeView = tree.root.findAll(
        node => (node.type as unknown) === 'RCTFakeScrollView',
      )[0]!;
      scrolled();
      const fieldTop = H - 60;
      placeAtOffset(tree, END + fieldTop, END);
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 50) {
          act(() => jest.advanceTimersByTime(50));
          await act(async () => {});
        }
      };
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
        }),
      );
      await advance(1000);
      const opened = scrolls.length;
      closeSheetOf(tree);
      await advance(3000);
      // The scroll back (stopped at the short end), then one correction once the bar is back.
      expect(scrolls.slice(opened)).toEqual([END, END]);
      expect(page.offset).toBe(END);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it('a field at the end of a page whose bottom bar slides away as it scrolls: the scroll back stops at the short end, the bar comes back, and exactly one correction lands at the saved offset', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      // The page's longest offset follows its content: 260 shorter while the bottom bar is away (it slides away as the
      // page scrolls past its end, and comes back, with its room under the content, 700 ms after the page scrolls up).
      const END = 1000;
      const source = createChromeScroll();
      const view = pageScrollView(jest.fn());
      const report = (end: number) =>
        act(() => source.boundsProps.onContentSizeChange(W, end + H));
      let end = END;
      const scrolls: number[] = [];
      view.scrollTo = (options: {y: number; animated?: boolean}) => {
        scrolls.push(options.y);
        if (options.y > END) {
          // The reveal's scroll past the end lands; the bar slides away.
          page.offset = options.y;
          end = END - 260;
          report(end);
          return;
        }
        const from = page.offset;
        page.offset = Math.max(0, Math.min(options.y, end));
        if (options.y < from) {
          setTimeout(() => {
            end = END;
            report(end);
          }, 700);
        }
      };
      act(() => source.scrollViewRef(view));
      act(() =>
        source.boundsProps.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: W, height: H}},
        } as never),
      );
      report(END);
      page.offset = END;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        0,
        jest.fn(),
      );
      const fieldTop = H - 60;
      placeAtOffset(tree, END + fieldTop, END);
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 50) {
          act(() => jest.advanceTimersByTime(50));
          await act(async () => {});
        }
      };
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
        }),
      );
      await advance(1000);
      const opened = scrolls.length;
      closeSheetOf(tree);
      await advance(3000);
      // The scroll back (stopped at the short end), then one correction once the bar is back.
      expect(scrolls.slice(opened)).toEqual([END, END]);
      expect(page.offset).toBe(END);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it("a large font size: the field's control box (border, padding) is taller than its press target, and the whole box ends above the sheet", async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const tree = mount(<Screen>{dateInput}</Screen>, 0, scrollTo);
      // At font scale 2.0: the box is 140 tall, its bottom 100 under the sheet's top; the press target inside it is 60
      // tall, 40 under the box's top.
      const BOX = {y: H - SHEET - 40, height: 140};
      const PRESS = {y: BOX.y + 40, height: 60};
      for (const node of tree.root.findAll(isFieldHost)) {
        const box = isBoxElement(node.props);
        const at = box ? BOX : PRESS;
        const view = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        view.measureInWindow = callback =>
          callback(FIELD.x, at.y, FIELD.width, at.height);
        view.measureLayout = (_relative, success) =>
          success(FIELD.x, at.y, FIELD.width, at.height);
      }
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
        }),
      );
      await act(async () => {});
      const shift = scrollTo.mock.calls[0]![0].y;
      expect(BOX.y + BOX.height - shift + REVEAL_MARGIN).toBe(H - SHEET);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it("a drawn header collapsed by the scroll (its inset keeps the expanded height): the field ends between the header's real bottom and the sheet, not below the expanded line", async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      let source: ReturnType<typeof createChromeScroll> | null = null;
      function Probe() {
        useScreenScrollProps();
        source = useProvidedChromeScroll() as typeof source;
        return null;
      }
      // A device's numbers: the screen's top inset is 176 (status bar 24 + the drawn header's expanded 152), and 88 of
      // the header is collapsed away, so the header ends at 88. The sheet's top is at 176; the field is 70 tall.
      const tree = mount(
        <RouteContext.Provider
          value={{key: 'collapsed-route', name: 'Docs'} as never}>
          <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
            <ScreenInsetsProvider
              base={{top: 176, right: 0, bottom: 0, left: 0}}>
              <TopChromeAwayContext.Provider value={88}>
                <ChromeScrollProvider scrollKey="collapsed-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </TopChromeAwayContext.Provider>
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
        0,
        scrollTo,
      );
      act(() => source!.scrollViewRef(pageScrollView(scrollTo)));
      for (const node of tree.root.findAll(isFieldHost)) {
        const view = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        view.measureInWindow = callback =>
          callback(FIELD.x, 504, FIELD.width, 70);
        view.measureLayout = (_relative, success) =>
          success(FIELD.x, 504, FIELD.width, 70);
      }
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 176, width: W, height: H - 176}},
        }),
      );
      await act(async () => {});
      const top = 504 - scrollTo.mock.calls[0]![0].y;
      // The whole field between the header's bottom (88) and the sheet (176), 8 above the sheet.
      expect(top).toBe(176 - 8 - 70);
      expect(top).toBeGreaterThanOrEqual(88);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it('a sheet that reports its top as it rises (its first report still low): each higher report scrolls by what is still missing, and close goes back to where the page was before the first', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      // The next report waits for the scroll before it to come to rest.
      const rest = async () => {
        for (let at = 0; at < 600; at += 20) {
          act(() => jest.advanceTimersByTime(20));
          await act(async () => {});
        }
      };
      const scrollTo = jest.fn();
      const tree = mount(<Screen>{dateInput}</Screen>, 0, scrollTo);
      const fieldTop = H - 60;
      // The field moves with the page.
      followPage(tree, fieldTop, {offset: () => page.offset});
      press(field(tree.root));
      const rise = (height: number) =>
        act(() =>
          panel(tree.root)!.props.onLayout({
            nativeEvent: {
              layout: {x: 0, y: H - height, width: W, height},
            },
          }),
        );
      rise(100);
      await act(async () => {});
      rise(SHEET);
      await rest();
      rise(SHEET);
      await rest();
      const missing = (top: number) =>
        fieldTop + FIELD.height + REVEAL_MARGIN - top;
      expect(scrollTo.mock.calls.map(call => call[0].y)).toEqual([
        missing(H - 100),
        missing(H - SHEET),
      ]);
      closeSheetOf(tree);
      await rest();
      expect(scrollTo.mock.calls[scrollTo.mock.calls.length - 1]![0].y).toBe(0);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  /** A close during one kind of scroll's wait: what scrolled from the close on, where the page started and ended. */
  type CloseRun = {after: number[]; start: number; final: number};

  /** The sheet's hook on a ScreenScroll page; the field at `fieldTop` in the content moves with the page. */
  function hookOnScreen(fieldTop: number) {
    const scrollTo = jest.fn();
    let reveal!: SheetFieldReveal;
    const view = {
      measureInWindow: (callback: Parameters<Measure>[0]) =>
        callback(FIELD.x, fieldTop - page.offset, FIELD.width, FIELD.height),
      measureLayout: (_relative: unknown, success: Parameters<Measure>[0]) =>
        success(FIELD.x, fieldTop, FIELD.width, FIELD.height),
    };
    function Opener() {
      reveal = useSheetFieldReveal(() => view as never);
      return null;
    }
    mount(
      <Screen>
        <Opener />
      </Screen>,
      fieldTop,
      scrollTo,
    );
    const ys = () => scrollTo.mock.calls.map(call => call[0].y as number);
    return {reveal: () => reveal, ys};
  }

  const flushAll = async () => {
    for (let step = 0; step < 10; step += 1) {
      await act(async () => {});
    }
  };

  const closeRuns: Array<[string, () => Promise<CloseRun>]> = [
    [
      'the first scroll (the close lands in the same task as the first report)',
      async () => {
        const run = hookOnScreen(H - 60);
        await act(async () => {
          run.reveal().onSheetTop(H - SHEET);
          run.reveal().onSheetClose();
        });
        await flushAll();
        return {after: run.ys(), start: 0, final: page.offset};
      },
    ],
    [
      "the rising sheet's catch-up (top H−100, then top H−420 and the close in one task)",
      async () => {
        const run = hookOnScreen(H - 60);
        await act(async () => run.reveal().onSheetTop(H - 100));
        const closedAt = run.ys().length;
        await act(async () => {
          run.reveal().onSheetTop(H - SHEET);
          run.reveal().onSheetClose();
        });
        await flushAll();
        return {
          after: run.ys().slice(closedAt),
          start: 0,
          final: page.offset,
        };
      },
    ],
    [
      "the collapsed header's follow-up (the close lands while it waits for room, Android)",
      async () => {
        const os = Platform.OS;
        Object.defineProperty(Platform, 'OS', {
          value: 'android',
          configurable: true,
        });
        jest.useFakeTimers();
        try {
          const scrollTo = jest.fn();
          let source: ReturnType<typeof createChromeScroll> | null = null;
          let collapse!: (away: number) => void;
          function Probe() {
            useScreenScrollProps();
            source = useProvidedChromeScroll() as typeof source;
            return null;
          }
          function Header({children}: {children: React.ReactNode}) {
            const [away, setAway] = React.useState(0);
            collapse = setAway;
            return (
              <TopChromeAwayContext.Provider value={away}>
                {children}
              </TopChromeAwayContext.Provider>
            );
          }
          const tree = mount(
            <RouteContext.Provider
              value={{key: 'follow-up-route', name: 'Docs'} as never}>
              <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
                <ScreenInsetsProvider
                  base={{top: 176, right: 0, bottom: 0, left: 0}}>
                  <Header>
                    <ChromeScrollProvider scrollKey="follow-up-route">
                      <Probe />
                      {dateInput}
                    </ChromeScrollProvider>
                  </Header>
                </ScreenInsetsProvider>
              </InsetsProvider>
            </RouteContext.Provider>,
            0,
            scrollTo,
          );
          const view = pageScrollView(scrollTo);
          const scrollView = view.scrollTo;
          view.scrollTo = options => {
            scrollView(options);
            act(() => collapse(options.y >= 88 ? 88 : 0));
          };
          act(() => source!.scrollViewRef(view));
          // The content ends 300 below the viewport: both scrolls need room under it, and each waits for it.
          act(() => {
            source!.boundsProps.onLayout({
              nativeEvent: {layout: {x: 0, y: 0, width: W, height: H}},
            } as never);
            source!.boundsProps.onContentSizeChange(W, H + 300);
          });
          for (const node of tree.root.findAll(isFieldHost)) {
            const host = node.instance as {
              measureInWindow: Measure;
              measureLayout: (
                relative: unknown,
                success: Parameters<Measure>[0],
              ) => void;
            };
            host.measureInWindow = callback =>
              callback(FIELD.x, 504 - page.offset, FIELD.width, 70);
            host.measureLayout = (_relative, success) =>
              success(FIELD.x, 504, FIELD.width, 70);
          }
          // The room's second ask is the follow-up's: the close lands while it waits.
          const room = revealRoomOf(source!)!;
          const ensure = room.ensure.bind(room);
          let asks = 0;
          (room as {ensure: typeof room.ensure}).ensure = (shift, from) => {
            asks += 1;
            return ensure(shift, from);
          };
          press(field(tree.root));
          act(() =>
            panel(tree.root)!.props.onLayout({
              nativeEvent: {layout: {x: 0, y: 176, width: W, height: H - 176}},
            }),
          );
          for (let at = 0; at < 3000 && asks < 2; at += 10) {
            act(() => jest.advanceTimersByTime(10));
            await act(async () => {});
          }
          expect(asks).toBe(2);
          const closedAt = scrollTo.mock.calls.length;
          closeSheetOf(tree);
          for (let at = 0; at < 3000; at += 50) {
            act(() => jest.advanceTimersByTime(50));
            await act(async () => {});
          }
          return {
            after: scrollTo.mock.calls
              .slice(closedAt)
              .map(call => call[0].y as number),
            start: 0,
            final: page.offset,
          };
        } finally {
          Object.defineProperty(Platform, 'OS', {
            value: os,
            configurable: true,
          });
          jest.useRealTimers();
        }
      },
    ],
    [
      'the check after the open (iOS moved the offset; the close lands before the check runs)',
      async () => {
        jest.useFakeTimers();
        try {
          const TITLE = 44;
          const model = largeTitlePage(INSET_OFFSET, TITLE, true);
          page.read = model.offset;
          const tree = mount(<Screen>{dateInput}</Screen>, 0, model.scrollTo);
          await act(async () => {});
          followPage(tree, CONTENT_Y, model);
          const start = model.offset();
          press(field(tree.root));
          act(() =>
            panel(tree.root)!.props.onLayout({
              nativeEvent: {
                layout: {x: 0, y: H - SHEET, width: W, height: SHEET},
              },
            }),
          );
          await act(async () => {});
          // The bar reports its collapsed line (a frame later), and the close lands before the open's check runs.
          act(() => jest.advanceTimersByTime(50));
          await act(async () => {});
          const closedAt = model.scrollTo.mock.calls.length;
          const sheet = tree.root.findAll(
            node => (node.type as unknown) === 'Modal',
          )[0]!;
          act(() => sheet.props.onRequestClose());
          for (let at = 0; at < 2000; at += 50) {
            act(() => jest.advanceTimersByTime(50));
            await act(async () => {});
          }
          return {
            after: model.scrollTo.mock.calls
              .slice(closedAt)
              .map(call => call[0].y as number),
            start,
            final: model.offset(),
          };
        } finally {
          jest.useRealTimers();
        }
      },
    ],
  ];

  it.each(closeRuns)(
    'a close during the wait of %s: no scroll lands after the close except the way back, and the page ends where it started',
    async (_kind, run) => {
      fakeAccessibilityInfo.set('reduceMotion', true);
      try {
        const {after, start, final} = await run();
        for (const y of after) {
          expect(Math.abs(y - start)).toBeLessThan(0.5);
        }
        expect(Math.abs(final - start)).toBeLessThan(0.5);
      } finally {
        fakeAccessibilityInfo.set('reduceMotion', false);
      }
    },
  );

  it('iOS, a close mid-reveal: an earlier scroll end report starts the check while the page still moves (the large title expanding moves the offset by its height); the check looks again and puts the page back at its start', async () => {
    jest.useFakeTimers();
    try {
      const TITLE = 52;
      const START = 400;
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      const view = pageScrollView(scrollTo);
      // After the scroll back, iOS moves the offset by the title's height on its own, over a few frames.
      let moving: number[] = [];
      const scrollView = view.scrollTo;
      view.scrollTo = options => {
        scrollView(options);
        if (options.y === START && options.animated === true) {
          moving = [START - 10, START - 25, START - 40, START - TITLE];
        }
      };
      // The bar's line moves down by the title's height as the title expands (the offset's drift).
      let line = 100;
      setRevealTop(source, () => line);
      page.read = () => {
        if (moving.length > 0) {
          page.offset = moving.shift()!;
          if (moving.length === 0) {
            line += TITLE;
          }
        }
        return page.offset;
      };
      act(() => source.scrollViewRef(view));
      page.offset = START;
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 10) {
          act(() => jest.advanceTimersByTime(10));
          await act(async () => {});
        }
      };
      openSheet(tree, fieldTop);
      await advance(100);
      closeSheetOf(tree);
      // The open scroll's end report arrives late, as the scroll back starts.
      act(() => revealScrollEnded());
      await advance(2000);
      expect(page.offset).toBe(START);
    } finally {
      page.read = null;
      jest.useRealTimers();
    }
  });

  it("a late top report of a sheet that has closed (before the field's next open) starts no reveal; the next open reveals again", async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const fieldTop = H - 60;
      let reveal!: SheetFieldReveal;
      const view = {
        measureInWindow: (callback: Parameters<Measure>[0]) =>
          callback(FIELD.x, fieldTop - page.offset, FIELD.width, FIELD.height),
        measureLayout: (_relative: unknown, success: Parameters<Measure>[0]) =>
          success(FIELD.x, fieldTop, FIELD.width, FIELD.height),
      };
      function Opener({open}: {open: boolean}) {
        reveal = useSheetFieldReveal(() => view as never, open);
        return null;
      }
      const tree = mount(
        <Screen>
          <Opener open />
        </Screen>,
        fieldTop,
        scrollTo,
      );
      const missing = (top: number) =>
        fieldTop + FIELD.height + REVEAL_MARGIN - top;
      await act(async () => reveal.onSheetTop(H - 100));
      expect(page.offset).toBe(missing(H - 100));
      // The close, then a late report of the closing sheet, before its owner re-renders closed.
      await act(async () => {
        reveal.onSheetClose();
        reveal.onSheetTop(H - SHEET);
      });
      await flushAll();
      expect(scrollTo.mock.calls.map(call => call[0].y)).toEqual([
        missing(H - 100),
        0,
      ]);
      act(() =>
        tree.update(
          themedElement(
            <Screen>
              <Opener open={false} />
            </Screen>,
          ),
        ),
      );
      await act(async () => reveal.onSheetTop(H - SHEET));
      expect(page.offset).toBe(0);
      act(() =>
        tree.update(
          themedElement(
            <Screen>
              <Opener open />
            </Screen>,
          ),
        ),
      );
      await act(async () => reveal.onSheetTop(H - SHEET));
      expect(page.offset).toBe(missing(H - SHEET));
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it("a header that collapses with an ANIMATED scroll (Reduce Motion off; Android's own momentum events for the reveal's scroll): the follow-up still moves the field into the freed room", async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', false);
    try {
      const scrollTo = jest.fn();
      let source: ReturnType<typeof createChromeScroll> | null = null;
      let collapse!: (away: number) => void;
      function Probe() {
        useScreenScrollProps();
        source = useProvidedChromeScroll() as typeof source;
        return null;
      }
      function Header({children}: {children: React.ReactNode}) {
        const [away, setAway] = React.useState(0);
        collapse = setAway;
        return (
          <TopChromeAwayContext.Provider value={away}>
            {children}
          </TopChromeAwayContext.Provider>
        );
      }
      const tree = mount(
        <RouteContext.Provider
          value={{key: 'animated-route', name: 'Docs'} as never}>
          <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
            <ScreenInsetsProvider
              base={{top: 176, right: 0, bottom: 0, left: 0}}>
              <Header>
                <ChromeScrollProvider scrollKey="animated-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </Header>
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
        0,
        scrollTo,
      );
      const view = pageScrollView(scrollTo);
      const scrollView = view.scrollTo;
      // An animated scroll: momentum starts a frame later (Android reports it for a smooth scroll), the offset and the
      // header's collapse land, and momentum ends 300 ms later.
      view.scrollTo = options => {
        scrollView(options);
        if (options.animated === true) {
          setTimeout(() => {
            act(() => source!.boundsProps.onMomentumScrollBegin?.({} as never));
          }, 16);
          setTimeout(() => {
            act(() => source!.boundsProps.onMomentumScrollEnd?.({} as never));
          }, 300);
        }
        act(() => collapse(options.y >= 88 ? 88 : 0));
      };
      act(() => source!.scrollViewRef(view));
      for (const node of tree.root.findAll(isFieldHost)) {
        const host = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        host.measureInWindow = callback =>
          callback(FIELD.x, 504 - page.offset, FIELD.width, 70);
        host.measureLayout = (_relative, success) =>
          success(FIELD.x, 504, FIELD.width, 70);
      }
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 176, width: W, height: H - 176}},
        }),
      );
      for (let at = 0; at < 2000; at += 20) {
        act(() => jest.advanceTimersByTime(20));
        await act(async () => {});
      }
      // The field ends 8 above the sheet (176), below the collapsed header (88).
      expect(504 - page.offset).toBe(176 - 8 - 70);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it('a sheet whose first report is HIGHER than its final top (it settles lower): the field first held under the header moves into the room the final top leaves, and the whole box clears the sheet', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      // The next report waits for the scroll before it to come to rest.
      const rest = async () => {
        for (let at = 0; at < 600; at += 20) {
          act(() => jest.advanceTimersByTime(20));
          await act(async () => {});
        }
      };
      const scrollTo = jest.fn();
      let source: ReturnType<typeof createChromeScroll> | null = null;
      function Probe() {
        useScreenScrollProps();
        source = useProvidedChromeScroll() as typeof source;
        return null;
      }
      // A device's numbers (font 2.0, the page's end field): the header ends at 88; the sheet first reports its top at
      // 128, then settles at 176; the field's box is 88 tall at 515.
      const tree = mount(
        <RouteContext.Provider
          value={{key: 'settle-route', name: 'Docs'} as never}>
          <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
            <ScreenInsetsProvider
              base={{top: 176, right: 0, bottom: 0, left: 0}}>
              <TopChromeAwayContext.Provider value={88}>
                <ChromeScrollProvider scrollKey="settle-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </TopChromeAwayContext.Provider>
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
        0,
        scrollTo,
      );
      act(() => source!.scrollViewRef(pageScrollView(scrollTo)));
      for (const node of tree.root.findAll(isFieldHost)) {
        const host = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        host.measureInWindow = callback =>
          callback(FIELD.x, 515 - page.offset, FIELD.width, 88);
        host.measureLayout = (_relative, success) =>
          success(FIELD.x, 515, FIELD.width, 88);
      }
      press(field(tree.root));
      const report = (top: number) =>
        act(() =>
          panel(tree.root)!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: top, width: W, height: H - top}},
          }),
        );
      report(128);
      await act(async () => {});
      report(176);
      await rest();
      const top = 515 - page.offset;
      expect(top).toBeGreaterThanOrEqual(88);
      expect(top + 88).toBeLessThanOrEqual(176);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it("a field that fits the band between the header and the sheet only without both margins (font 2.0, an 86-tall box in an 88 band): the whole box takes the band's middle and clears the sheet", async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      let source: ReturnType<typeof createChromeScroll> | null = null;
      function Probe() {
        useScreenScrollProps();
        source = useProvidedChromeScroll() as typeof source;
        return null;
      }
      // The header is collapsed (it ends at 88); the sheet's top is at 176; the field's box is 86 tall at 504.
      const tree = mount(
        <RouteContext.Provider
          value={{key: 'band-route', name: 'Docs'} as never}>
          <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
            <ScreenInsetsProvider
              base={{top: 176, right: 0, bottom: 0, left: 0}}>
              <TopChromeAwayContext.Provider value={88}>
                <ChromeScrollProvider scrollKey="band-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </TopChromeAwayContext.Provider>
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
        0,
        scrollTo,
      );
      act(() => source!.scrollViewRef(pageScrollView(scrollTo)));
      for (const node of tree.root.findAll(isFieldHost)) {
        const host = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        host.measureInWindow = callback =>
          callback(FIELD.x, 504 - page.offset, FIELD.width, 86);
        host.measureLayout = (_relative, success) =>
          success(FIELD.x, 504, FIELD.width, 86);
      }
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 176, width: W, height: H - 176}},
        }),
      );
      await act(async () => {});
      const top = 504 - page.offset;
      expect(top).toBe(89);
      expect(top + 86).toBeLessThanOrEqual(176);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  it('iOS, a short page under a large title: the offset moves by about the title height after the scroll back while the bar keeps its line; the check still puts the page back at its start, every cycle', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      const view = pageScrollView(scrollTo);
      setRevealTop(source, () => 168);
      const START = -116;
      const scrollView = view.scrollTo;
      // After every scroll back to the start, iOS moves the offset by 48 more (the bar's line stays at 168).
      view.scrollTo = options => {
        scrollView(options);
        if (options.y === START && options.animated !== false) {
          page.offset = START - 48;
        }
      };
      act(() => source.scrollViewRef(view));
      page.offset = START;
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 10) {
          act(() => jest.advanceTimersByTime(10));
          await act(async () => {});
        }
      };
      for (let cycle = 0; cycle < 3; cycle += 1) {
        openSheet(tree, fieldTop);
        await advance(500);
        closeSheetOf(tree);
        await advance(1000);
        expect(page.offset).toBe(START);
      }
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it('iOS: an app scroll of 40 the other way (the field moves up) right after a close is not the large title; the check stands down', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      const view = pageScrollView(scrollTo);
      setRevealTop(source, () => 168);
      act(() => source.scrollViewRef(view));
      const START = 400;
      page.offset = START;
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 10) {
          act(() => jest.advanceTimersByTime(10));
          await act(async () => {});
        }
      };
      openSheet(tree, fieldTop);
      await advance(500);
      closeSheetOf(tree);
      await act(async () => {});
      view.scrollTo({y: START + 40, animated: false});
      await advance(2000);
      expect(page.offset).toBe(START + 40);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it('a ScreenScroll page: the app scrolls the page itself right after a close; the check stands down and leaves the page where the app put it', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const START = 400;
      page.offset = START;
      const fieldTop = H - 120;
      const tree = mount(<Screen>{dateInput}</Screen>, fieldTop, scrollTo);
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 10) {
          act(() => jest.advanceTimersByTime(10));
          await act(async () => {});
        }
      };
      openSheet(tree, fieldTop);
      await advance(500);
      closeSheetOf(tree);
      await act(async () => {});
      expect(page.offset).toBe(START);
      const view = tree.root.findAll(
        node => (node.type as unknown) === 'RCTFakeScrollView',
      )[0]!.instance as {scrollTo: (options: {y: number}) => void};
      view.scrollTo({y: 250});
      await advance(2000);
      expect(page.offset).toBe(250);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  for (const drift of [0, 52]) {
    it(`the app scrolls the page itself right after a close${drift > 0 ? ', while the large title also moves the bar' : ''}: the check stands down and leaves the page where the app put it`, async () => {
      jest.useFakeTimers();
      fakeAccessibilityInfo.set('reduceMotion', true);
      try {
        const scrollTo = jest.fn();
        const source = createChromeScroll();
        const view = pageScrollView(scrollTo);
        let line = 100;
        setRevealTop(source, () => line);
        act(() => source.scrollViewRef(view));
        const START = 400;
        page.offset = START;
        const fieldTop = H - 120;
        const tree = mount(
          <ChromeScrollProvider source={source}>
            {dateInput}
          </ChromeScrollProvider>,
          fieldTop,
          scrollTo,
        );
        const advance = async (ms: number) => {
          for (let at = 0; at < ms; at += 10) {
            act(() => jest.advanceTimersByTime(10));
            await act(async () => {});
          }
        };
        openSheet(tree, fieldTop);
        await advance(500);
        closeSheetOf(tree);
        await act(async () => {});
        expect(page.offset).toBe(START);
        // The app's own scroll (not a library path), and maybe the bar's line moving at the same time.
        view.scrollTo({y: 250, animated: false});
        line += drift;
        await advance(2000);
        expect(page.offset).toBe(250);
      } finally {
        fakeAccessibilityInfo.set('reduceMotion', false);
        jest.useRealTimers();
      }
    });
  }

  it('a header whose collapse is reported AFTER the scroll ended and its check ran (animations on, the report lags a few renders): the field still moves into the freed room when the report lands', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      let source: ReturnType<typeof createChromeScroll> | null = null;
      let collapse!: (away: number) => void;
      function Probe() {
        useScreenScrollProps();
        source = useProvidedChromeScroll() as typeof source;
        return null;
      }
      function Header({children}: {children: React.ReactNode}) {
        const [away, setAway] = React.useState(0);
        // As the screen's insets report it (navigation/core/insets): the line moves, and pending reveals hear of it.
        collapse = next => {
          setAway(next);
          notifyRevealTopMoved();
        };
        return (
          <TopChromeAwayContext.Provider value={away}>
            {children}
          </TopChromeAwayContext.Provider>
        );
      }
      const tree = mount(
        <RouteContext.Provider
          value={{key: 'late-route', name: 'Docs'} as never}>
          <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
            <ScreenInsetsProvider
              base={{top: 176, right: 0, bottom: 0, left: 0}}>
              <Header>
                <ChromeScrollProvider scrollKey="late-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </Header>
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
        0,
        scrollTo,
      );
      act(() => source!.scrollViewRef(pageScrollView(scrollTo)));
      for (const node of tree.root.findAll(isFieldHost)) {
        const host = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        host.measureInWindow = callback =>
          callback(FIELD.x, 504 - page.offset, FIELD.width, 70);
        host.measureLayout = (_relative, success) =>
          success(FIELD.x, 504, FIELD.width, 70);
      }
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 20) {
          act(() => jest.advanceTimersByTime(20));
          await act(async () => {});
        }
      };
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 176, width: W, height: H - 176}},
        }),
      );
      // The scroll and its check are done; the header has not reported its collapse yet.
      await advance(1000);
      expect(504 - page.offset).toBe(184);
      act(() => collapse(88));
      await advance(200);
      expect(504 - page.offset).toBe(176 - 8 - 70);
      closeSheetOf(tree);
      await advance(1000);
      expect(page.offset).toBe(0);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it("a second top report while the first reveal's animated scroll still runs waits for it to come to rest: no scroll interrupts it", async () => {
    jest.useFakeTimers();
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      const view = pageScrollView(scrollTo);
      const scrollView = view.scrollTo;
      // An animated scroll lands 300 ms after it starts; a scroll asked for meanwhile would stop it.
      let landing: ReturnType<typeof setTimeout> | null = null;
      let interrupted = false;
      view.scrollTo = options => {
        if (landing !== null) {
          interrupted = true;
        }
        if (options.animated === true) {
          scrollTo(options);
          landing = setTimeout(() => {
            landing = null;
            scrollView({...options, animated: false});
            act(() => source.boundsProps.onMomentumScrollEnd?.({} as never));
          }, 300);
          return;
        }
        scrollView(options);
      };
      act(() => source.scrollViewRef(view));
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      followPage(tree, fieldTop, {offset: () => page.offset});
      press(field(tree.root));
      const report = (top: number) =>
        act(() =>
          panel(tree.root)!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: top, width: W, height: H - top}},
          }),
        );
      report(H - SHEET - 40);
      await act(async () => {});
      // The second report, 170 ms later (the first open after a launch).
      for (let at = 0; at < 170; at += 10) {
        act(() => jest.advanceTimersByTime(10));
        await act(async () => {});
      }
      report(H - SHEET);
      for (let at = 0; at < 2000; at += 20) {
        act(() => jest.advanceTimersByTime(20));
        await act(async () => {});
      }
      expect(interrupted).toBe(false);
      expect(
        fieldTop - page.offset + FIELD.height + REVEAL_MARGIN,
      ).toBeLessThanOrEqual(H - SHEET);
    } finally {
      jest.useRealTimers();
    }
  });

  it("Android, the first open after a launch: the sheet's second top report stops the first animated scroll a few points in and the new scroll to the same place is dropped; the check finds the page still near its start and makes the scroll again", async () => {
    jest.useFakeTimers();
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      const view = pageScrollView(scrollTo);
      const scrollView = view.scrollTo;
      let calls = 0;
      view.scrollTo = options => {
        calls += 1;
        if (calls === 1) {
          // The first animated scroll starts, and is stopped 3 points in.
          scrollView({...options, y: 3});
          return;
        }
        if (calls === 2) {
          // The new animated scroll to the same place is dropped.
          scrollTo(options);
          return;
        }
        scrollView(options);
      };
      act(() => source.scrollViewRef(view));
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      followPage(tree, fieldTop, {offset: () => page.offset});
      press(field(tree.root));
      const report = (top: number) =>
        act(() =>
          panel(tree.root)!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: top, width: W, height: H - top}},
          }),
        );
      report(H - SHEET - 40);
      await act(async () => {});
      report(H - SHEET);
      for (let at = 0; at < 2000; at += 20) {
        act(() => jest.advanceTimersByTime(20));
        await act(async () => {});
      }
      expect(page.offset).toBe(
        fieldTop + FIELD.height + REVEAL_MARGIN - (H - SHEET),
      );
    } finally {
      jest.useRealTimers();
    }
  });

  /** A sheet's top reports, the field's box height and how the page scrolls, against a header that collapses late. */
  type LateCase = {
    reports: number[];
    box: number;
    animated: boolean;
    /** Advance this long between reports (ms). */
    gap: number;
    /** How long after the page passes 88 the header reports its collapse (ms). */
    collapseAfter: number;
  };
  const lateCases: Array<[string, LateCase]> = [
    [
      'one report at 176 (Reduce Motion)',
      {reports: [176], box: 70, animated: false, gap: 0, collapseAfter: 200},
    ],
    [
      '128 then 176 before the first check (Reduce Motion)',
      {
        reports: [128, 176],
        box: 70,
        animated: false,
        gap: 50,
        collapseAfter: 200,
      },
    ],
    [
      '128 then 176 after the animated scroll landed, before its check (350 ms)',
      {
        reports: [128, 176],
        box: 70,
        animated: true,
        gap: 360,
        collapseAfter: 200,
      },
    ],
    [
      '128, its check, then 176, then the collapse (an 88-tall box)',
      {
        reports: [128, 176],
        box: 88,
        animated: false,
        gap: 1000,
        collapseAfter: 1500,
      },
    ],
  ];

  it.each(lateCases)(
    'a header that collapses after the scroll, sheet reports %s: the whole box ends between the collapsed header (88) and the final sheet top (176); close returns to the start and leaves no listener',
    async (_name, {reports, box, animated, gap, collapseAfter}) => {
      jest.useFakeTimers();
      fakeAccessibilityInfo.set('reduceMotion', !animated);
      try {
        const scrollTo = jest.fn();
        let source: ReturnType<typeof createChromeScroll> | null = null;
        let setAway!: (away: number) => void;
        function Probe() {
          useScreenScrollProps();
          source = useProvidedChromeScroll() as typeof source;
          return null;
        }
        function Header({children}: {children: React.ReactNode}) {
          const [away, set] = React.useState(0);
          setAway = set;
          return (
            <TopChromeAwayContext.Provider value={away}>
              {children}
            </TopChromeAwayContext.Provider>
          );
        }
        // As the screen's insets report it: the header's collapsed part, and pending reveals hear of it.
        const reportAway = (away: number) =>
          act(() => {
            setAway(away);
            notifyRevealTopMoved();
          });
        const tree = mount(
          <RouteContext.Provider
            value={{key: 'late-case-route', name: 'Docs'} as never}>
            <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
              <ScreenInsetsProvider
                base={{top: 176, right: 0, bottom: 0, left: 0}}>
                <Header>
                  <ChromeScrollProvider scrollKey="late-case-route">
                    <Probe />
                    {dateInput}
                  </ChromeScrollProvider>
                </Header>
              </ScreenInsetsProvider>
            </InsetsProvider>
          </RouteContext.Provider>,
          0,
          scrollTo,
        );
        const view = pageScrollView(scrollTo);
        const land = view.scrollTo;
        let collapsed = false;
        // The page lands (at once, or 350 ms later for an animated scroll); the header reports its collapse 200 ms
        // after the page passes 88, and its return at once.
        view.scrollTo = options => {
          const settle = () => {
            land({...options, animated: false});
            if (options.y >= 88 && !collapsed) {
              collapsed = true;
              setTimeout(() => reportAway(88), collapseAfter);
            } else if (options.y < 88 && collapsed) {
              collapsed = false;
              reportAway(0);
            }
          };
          if (options.animated === true) {
            scrollTo(options);
            setTimeout(() => {
              settle();
              act(() => source!.boundsProps.onMomentumScrollEnd?.({} as never));
            }, 350);
            return;
          }
          settle();
        };
        act(() => source!.scrollViewRef(view));
        for (const node of tree.root.findAll(isFieldHost)) {
          const host = node.instance as {
            measureInWindow: Measure;
            measureLayout: (
              relative: unknown,
              success: Parameters<Measure>[0],
            ) => void;
          };
          host.measureInWindow = callback =>
            callback(FIELD.x, 504 - page.offset, FIELD.width, box);
          host.measureLayout = (_relative, success) =>
            success(FIELD.x, 504, FIELD.width, box);
        }
        const advance = async (ms: number) => {
          for (let at = 0; at < ms; at += 10) {
            act(() => jest.advanceTimersByTime(10));
            await act(async () => {});
          }
        };
        // Openings of earlier screens that went away drop their subscriptions at the next report.
        act(() => notifyRevealTopMoved());
        await advance(50);
        const listenersBefore = revealTopListenerCount();
        press(field(tree.root));
        for (const [index, top] of reports.entries()) {
          if (index > 0) {
            await advance(gap);
          }
          act(() =>
            panel(tree.root)!.props.onLayout({
              nativeEvent: {layout: {x: 0, y: top, width: W, height: H - top}},
            }),
          );
        }
        await advance(3000);
        const boxTop = 504 - page.offset;
        expect(boxTop).toBeGreaterThanOrEqual(88);
        expect(boxTop + box).toBeLessThanOrEqual(176);
        closeSheetOf(tree);
        await advance(2000);
        expect(page.offset).toBe(0);
        // The opening's subscription went with its close.
        expect(revealTopListenerCount()).toBe(listenersBefore);
      } finally {
        fakeAccessibilityInfo.set('reduceMotion', false);
        jest.useRealTimers();
      }
    },
  );

  it('a target the page cannot reach (the page stops at 100, the field needs 348): the reveal scrolls at most twice in 10 s, and the field ends as high as the page allows', async () => {
    jest.useFakeTimers();
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      const view = pageScrollView(scrollTo);
      const scrollView = view.scrollTo;
      // The page cannot scroll past 100 (its content ends there).
      view.scrollTo = options => {
        scrollView({...options, y: Math.min(options.y, 100)});
        if (options.animated === true) {
          setTimeout(() => {
            act(() => source.boundsProps.onMomentumScrollEnd?.({} as never));
          }, 300);
        }
      };
      act(() => source.scrollViewRef(view));
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      followPage(tree, fieldTop, {offset: () => page.offset});
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: H - SHEET, width: W, height: SHEET}},
        }),
      );
      for (let at = 0; at < 10000; at += 50) {
        act(() => jest.advanceTimersByTime(50));
        await act(async () => {});
      }
      expect(scrollTo.mock.calls.length).toBeLessThanOrEqual(2);
      expect(page.offset).toBe(100);
    } finally {
      jest.useRealTimers();
    }
  });

  it('a sheet that rises in 6 steps (each top report higher, each after the scroll before it came to rest): every catch-up lands, and the whole box ends above the final top', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      act(() => source.scrollViewRef(pageScrollView(scrollTo)));
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      followPage(tree, fieldTop, {offset: () => page.offset});
      press(field(tree.root));
      const tops = [60, 120, 180, 240, 300, SHEET].map(rise => H - rise);
      for (const top of tops) {
        act(() =>
          panel(tree.root)!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: top, width: W, height: H - top}},
          }),
        );
        for (let at = 0; at < 600; at += 20) {
          act(() => jest.advanceTimersByTime(20));
          await act(async () => {});
        }
      }
      expect(scrollTo.mock.calls.length).toBeGreaterThan(4);
      expect(
        fieldTop - page.offset + FIELD.height + REVEAL_MARGIN,
      ).toBeLessThanOrEqual(H - SHEET);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it('a header that collapses late gets exactly one follow-up scroll, and nothing after it', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      let source: ReturnType<typeof createChromeScroll> | null = null;
      let setAway!: (away: number) => void;
      function Probe() {
        useScreenScrollProps();
        source = useProvidedChromeScroll() as typeof source;
        return null;
      }
      function Header({children}: {children: React.ReactNode}) {
        const [away, set] = React.useState(0);
        setAway = set;
        return (
          <TopChromeAwayContext.Provider value={away}>
            {children}
          </TopChromeAwayContext.Provider>
        );
      }
      const tree = mount(
        <RouteContext.Provider
          value={{key: 'one-follow-route', name: 'Docs'} as never}>
          <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
            <ScreenInsetsProvider
              base={{top: 176, right: 0, bottom: 0, left: 0}}>
              <Header>
                <ChromeScrollProvider scrollKey="one-follow-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </Header>
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
        0,
        scrollTo,
      );
      act(() => source!.scrollViewRef(pageScrollView(scrollTo)));
      for (const node of tree.root.findAll(isFieldHost)) {
        const host = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        host.measureInWindow = callback =>
          callback(FIELD.x, 504 - page.offset, FIELD.width, 70);
        host.measureLayout = (_relative, success) =>
          success(FIELD.x, 504, FIELD.width, 70);
      }
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 20) {
          act(() => jest.advanceTimersByTime(20));
          await act(async () => {});
        }
      };
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 176, width: W, height: H - 176}},
        }),
      );
      await advance(1000);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      act(() => {
        setAway(88);
        notifyRevealTopMoved();
      });
      await advance(5000);
      expect(scrollTo.mock.calls.map(call => call[0].y)).toEqual([320, 406]);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it("a ScreenScroll page has two owners for one scroll view (its RevealScroller and the route's chrome scroll source): the chrome source's scroll to top right after a close stands the RevealScroller's check down", async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const START = 300;
      page.offset = START;
      const source = createChromeScroll();
      const fieldTop = H - 120;
      // Both owners record the one scroll view.
      function TwoOwners({children}: {children: React.ReactNode}) {
        const reveal = useRevealScroller();
        const own = reveal.scrollProps.ref as (node: unknown) => void;
        const both = React.useCallback(
          (node: unknown) => {
            own(node);
            source.scrollViewRef(node);
          },
          [own],
        );
        return (
          <RevealScrollerProvider value={reveal.scroller}>
            {React.createElement('RCTFakeScrollView', {
              ...reveal.scrollProps,
              ref: both,
            })}
            {children}
          </RevealScrollerProvider>
        );
      }
      const tree = mount(
        <ChromeScrollProvider source={source}>
          <TwoOwners>{dateInput}</TwoOwners>
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 50) {
          act(() => jest.advanceTimersByTime(50));
          await act(async () => {});
        }
      };
      openSheet(tree, fieldTop);
      await advance(500);
      expect(scrollTo).toHaveBeenCalled();
      closeSheetOf(tree);
      await act(async () => {});
      expect(page.offset).toBe(START);
      act(() => {
        source.scrollToTop(false);
      });
      await advance(2000);
      expect(page.offset).toBe(0);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it('a drawn header that collapses as the page scrolls (the band between the expanded header and the sheet is empty at the start): once the scroll is at rest, the field moves up into the freed room by what is still missing, and close goes back to the start', async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      let source: ReturnType<typeof createChromeScroll> | null = null;
      let collapse!: (away: number) => void;
      function Probe() {
        useScreenScrollProps();
        source = useProvidedChromeScroll() as typeof source;
        return null;
      }
      function Header({children}: {children: React.ReactNode}) {
        const [away, setAway] = React.useState(0);
        collapse = setAway;
        return (
          <TopChromeAwayContext.Provider value={away}>
            {children}
          </TopChromeAwayContext.Provider>
        );
      }
      // A device's numbers: the screen's top inset is 176 (status bar 24 + the drawn header's expanded 152); at the
      // page's top the header is expanded, and it collapses by 88 once the page has scrolled. The sheet's top is at 176
      // and the field is 70 tall at 504.
      const tree = mount(
        <RouteContext.Provider
          value={{key: 'collapsing-route', name: 'Docs'} as never}>
          <InsetsProvider insets={{top: 24, right: 0, bottom: 0, left: 0}}>
            <ScreenInsetsProvider
              base={{top: 176, right: 0, bottom: 0, left: 0}}>
              <Header>
                <ChromeScrollProvider scrollKey="collapsing-route">
                  <Probe />
                  {dateInput}
                </ChromeScrollProvider>
              </Header>
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
        0,
        scrollTo,
      );
      const view = pageScrollView(scrollTo);
      const scrollView = view.scrollTo;
      view.scrollTo = options => {
        scrollView(options);
        // The header's collapse follows the scroll.
        act(() => collapse(options.y >= 88 ? 88 : 0));
      };
      act(() => source!.scrollViewRef(view));
      followPage(tree, 504, {offset: () => page.offset});
      for (const node of tree.root.findAll(isFieldHost)) {
        const field = node.instance as {
          measureInWindow: Measure;
          measureLayout: (
            relative: unknown,
            success: Parameters<Measure>[0],
          ) => void;
        };
        field.measureInWindow = callback =>
          callback(FIELD.x, 504 - page.offset, FIELD.width, 70);
        field.measureLayout = (_relative, success) =>
          success(FIELD.x, 504, FIELD.width, 70);
      }
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 50) {
          act(() => jest.advanceTimersByTime(50));
          await act(async () => {});
        }
      };
      press(field(tree.root));
      act(() =>
        panel(tree.root)!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 176, width: W, height: H - 176}},
        }),
      );
      await advance(1000);
      const ys = scrollTo.mock.calls.map(call => call[0].y);
      // First as far as the expanded header allows (the field's top just under it, at 184), then up into the room the
      // collapsed header freed: the field ends 8 above the sheet, below the collapsed header (88).
      expect(ys).toEqual([504 - 184, 504 - (176 - 8 - 70)]);
      expect(504 - page.offset).toBeGreaterThanOrEqual(88);
      closeSheetOf(tree);
      await advance(1000);
      expect(page.offset).toBe(0);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it("the page's own scroll to top (the header's tap, a tab re-press) right after a close: the pending check stands down and does not pull the page back", async () => {
    jest.useFakeTimers();
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      act(() => source.scrollViewRef(pageScrollView(scrollTo)));
      const START = 300;
      page.offset = START;
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      const advance = async (ms: number) => {
        for (let at = 0; at < ms; at += 50) {
          act(() => jest.advanceTimersByTime(50));
          await act(async () => {});
        }
      };
      openSheet(tree, fieldTop);
      await advance(500);
      closeSheetOf(tree);
      await act(async () => {});
      expect(page.offset).toBe(START);
      // The header's tap scrolls the page to its top before the close's check runs.
      act(() => {
        source.scrollToTop(false);
      });
      await advance(2000);
      expect(page.offset).toBe(0);
      expect(scrollTo.mock.calls[scrollTo.mock.calls.length - 1]![0].y).toBe(0);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
      jest.useRealTimers();
    }
  });

  it("a screen with no reveal provider: the screen's chrome scroll source scrolls; Reduce Motion jumps", async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const scrollTo = jest.fn();
      const source = createChromeScroll();
      act(() => source.scrollViewRef(pageScrollView(scrollTo)));
      const fieldTop = H - 120;
      const tree = mount(
        <ChromeScrollProvider source={source}>
          {dateInput}
        </ChromeScrollProvider>,
        fieldTop,
        scrollTo,
      );
      await act(async () => {});
      openSheet(tree, fieldTop);
      await act(async () => {});
      const shortfall = fieldTop + FIELD.height + REVEAL_MARGIN - (H - SHEET);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo.mock.calls[0]![0]).toMatchObject({
        y: shortfall,
        animated: false,
      });
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });
});
