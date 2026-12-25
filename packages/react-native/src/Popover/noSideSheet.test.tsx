// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A drawn Popover whose content fits neither side of its trigger: on a compact window it opens as the bottom sheet, so
 * the trigger stays in view; content that fits a side stays a popover there; on a wide window it slides over the
 * trigger, whole. Decided as it opens: a popover already on screen whose room shrinks stays a popover, unless its owner
 * keeps its content's state (a date field), which switches to the sheet. The page
 * scrolls only for a trigger inside its scroll view. Render-model facts (layout events are driven by hand).
 */
import React from 'react';
import {Dimensions, StyleSheet, Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Dialog} from '../Dialog/Dialog';
import * as a11y from '../internal/a11y';
import {renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {LayerProvider} from '../Layer/LayerProvider';
import {
  ChromeScrollProvider,
  createChromeScroll,
} from '../platform/chromeScroll';
import type {ChromeScroll} from '../platform/chromeScroll';
import {
  RevealScrollerProvider,
  useRevealScroller,
} from '../platform/keyboardReveal';
import type {RevealScroller} from '../platform/keyboardReveal';
import {SwitchesWhileOpenContext} from '../internal/floatingReserve';
import {Popover} from './Popover';

const FIELD = {x: 16, height: 40, width: 200};

const trees: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => {
    for (const tree of trees.splice(0)) {
      tree.unmount();
    }
  });
  jest.restoreAllMocks();
});

/** A wide window (a tablet): above the 768 dp compact width. */
function wideWindow() {
  const get = Dimensions.get.bind(Dimensions);
  jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(dim =>
      dim === 'window' ? {...get('window'), width: 1024} : get(dim),
    );
}

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

/** Mounts a Popover in a layer, its trigger measured in the window with its top at `fieldTop`, and opens it by a tap. */
function mount(
  fieldTop: number,
  scroller: RevealScroller | null = null,
  source: ChromeScroll | null = null,
  switchesWhileOpen = false,
) {
  const popover = (
    <RevealScrollerProvider value={scroller}>
      <LayerProvider id="layers">
        <SwitchesWhileOpenContext.Provider value={switchesWhileOpen}>
          <Popover id="p" label="Calendar" content={<Text>Month</Text>}>
            <Button label="Due date" variant="secondary" />
          </Popover>
        </SwitchesWhileOpenContext.Provider>
      </LayerProvider>
    </RevealScrollerProvider>
  );
  const tree = renderWithTheme(
    source ? (
      <ChromeScrollProvider source={source}>{popover}</ChromeScrollProvider>
    ) : (
      popover
    ),
  );
  trees.push(tree);
  const wrapper = findByTestID(tree.root, 'p');
  const owner = wrapper.instance ? wrapper : wrapper.parent!;
  const host = owner.instance as {
    measureInWindow: Measure;
    measureLayout: (relative: unknown, success: Parameters<Measure>[0]) => void;
  };
  host.measureInWindow = callback =>
    callback(FIELD.x, fieldTop, FIELD.width, FIELD.height);
  // Inside the screen's scroll view: the trigger measures against it.
  host.measureLayout = (_relative, success) =>
    success(FIELD.x, fieldTop, FIELD.width, FIELD.height);
  const tap = () => {
    act(() =>
      wrapper.props.onTouchStart({
        nativeEvent: {pageX: 20, pageY: fieldTop + 10, touches: [{}]},
      }),
    );
    act(() => wrapper.props.onTouchEnd({nativeEvent: {}}));
  };
  tap();
  // Android back on the sheet's window: the sheet asks to close.
  const closeSheet = () =>
    act(() => sheets(tree.root)[0]!.props.onRequestClose());
  return {tree, tap, closeSheet};
}

/** The anchored surface in the layer (absolutely positioned, measuring itself), or undefined. */
function anchored(root: ReactTestInstance): ReactTestInstance | undefined {
  return root.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onLayout === 'function' &&
      typeof node.props.onTouchStart === 'function' &&
      StyleSheet.flatten(node.props.style)?.position === 'absolute',
  )[0];
}

const sheets = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'Modal');

function layOut(root: ReactTestInstance, height: number) {
  const box = anchored(root)!;
  act(() =>
    box.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 240, height}},
    }),
  );
}

describe('a popover whose content fits neither side', () => {
  const {height: H} = Dimensions.get('window');
  // Mid-window: about (H - 40) / 2 of room on each side; 70 % of the window fits neither side but fits the window.
  const midTop = Math.round(H / 2) - 20;
  const tall = Math.round(H * 0.7);

  it('compact window: opens as the bottom sheet (no surface over the trigger)', () => {
    const {tree} = mount(midTop);
    expect(sheets(tree.root)).toHaveLength(0);
    layOut(tree.root, tall);
    expect(sheets(tree.root)).toHaveLength(1);
    expect(anchored(tree.root)).toBeUndefined();
  });

  it('compact window: content that fits a side stays a popover there', () => {
    const {tree} = mount(midTop);
    layOut(tree.root, 200);
    expect(sheets(tree.root)).toHaveLength(0);
    const placed = StyleSheet.flatten(anchored(tree.root)!.props.style);
    expect(placed.top).toBe(midTop + FIELD.height + 4);
    expect(placed.maxHeight).toBeUndefined();
  });

  it('compact window: a popover already on screen whose content grows past both sides stays a popover (slides over the trigger)', () => {
    const {tree} = mount(midTop);
    layOut(tree.root, 200);
    layOut(tree.root, tall);
    expect(sheets(tree.root)).toHaveLength(0);
    const placed = StyleSheet.flatten(anchored(tree.root)!.props.style);
    expect(placed.maxHeight).toBeUndefined();
    expect(Number(placed.top)).toBeLessThan(midTop + FIELD.height);
  });

  it('compact window, an owner that keeps its content state (a date field): a popover on screen whose content grows past both sides switches to the bottom sheet', () => {
    const {tree} = mount(midTop, null, null, true);
    layOut(tree.root, 200);
    expect(sheets(tree.root)).toHaveLength(0);
    layOut(tree.root, tall);
    expect(sheets(tree.root)).toHaveLength(1);
    expect(anchored(tree.root)).toBeUndefined();
  });

  it('a reopened popover decides again: a sheet once, then a popover where it fits', () => {
    const {tree, tap, closeSheet} = mount(midTop);
    layOut(tree.root, tall);
    expect(sheets(tree.root)).toHaveLength(1);
    closeSheet();
    tap();
    expect(sheets(tree.root)).toHaveLength(0);
    layOut(tree.root, 200);
    expect(sheets(tree.root)).toHaveLength(0);
    expect(anchored(tree.root)).toBeDefined();
  });

  it('wide window: slides over the trigger, whole (no sheet)', () => {
    wideWindow();
    const {tree} = mount(midTop);
    layOut(tree.root, tall);
    expect(sheets(tree.root)).toHaveLength(0);
    const placed = StyleSheet.flatten(anchored(tree.root)!.props.style);
    expect(placed.maxHeight).toBeUndefined();
    expect(Number(placed.top)).toBeLessThan(midTop + FIELD.height);
  });

  it("the trigger is noted as the sheet's opener before it opens", () => {
    const noted = jest.spyOn(a11y, 'noteActivation');
    const {tree} = mount(midTop);
    expect(noted).not.toHaveBeenCalled();
    layOut(tree.root, tall);
    expect(sheets(tree.root)).toHaveLength(1);
    expect(noted).toHaveBeenCalledTimes(1);
  });

  it('the sheet scrolls the trigger up by what the sheet takes, so it stays in view above the sheet', () => {
    const reveal = jest.fn(() => Promise.resolve(false));
    const {tree} = mount(midTop, {reveal});
    layOut(tree.root, tall);
    expect(sheets(tree.root)).toHaveLength(1);
    expect(reveal).toHaveBeenCalledTimes(1);
    const [rect, below] = reveal.mock.calls[0] as unknown as [
      {y: number; height: number},
      number,
    ];
    expect(rect).toMatchObject({y: midTop, height: FIELD.height});
    expect(below).toBeGreaterThan(tall);
  });

  /** A chrome scroll source fed by a scroll view filling the window; `scrollTo` records its calls. */
  function fedSource() {
    const {height: H, width: W} = Dimensions.get('window');
    const source = createChromeScroll();
    const scrollTo = jest.fn();
    act(() =>
      source.scrollViewRef({
        measureInWindow: (callback: Parameters<Measure>[0]) =>
          callback(0, 0, W, H),
        scrollTo,
      }),
    );
    return {source, scrollTo};
  }

  it("a screen whose scroll view takes useScreenScrollProps (no reveal provider): the sheet scrolls it through the screen's chrome scroll source", () => {
    jest.useFakeTimers();
    try {
      const {height: H} = Dimensions.get('window');
      const {source, scrollTo} = fedSource();
      const {tree} = mount(midTop, null, source);
      layOut(tree.root, tall);
      expect(sheets(tree.root)).toHaveLength(1);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      const [{y, animated}] = scrollTo.mock.calls[0] as [
        {y: number; animated: boolean},
      ];
      expect(animated).toBe(true);
      // The field's bottom plus the sheet's room clears the scroll view's bottom (8 dp margin).
      expect(midTop + FIELD.height - y).toBeLessThanOrEqual(H - tall - 8);
    } finally {
      jest.useRealTimers();
    }
  });

  it('Reduce Motion: the chrome scroll source jumps (no animation, no settle wait)', async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    try {
      const {source, scrollTo} = fedSource();
      const {tree} = mount(midTop, null, source);
      await act(async () => {});
      layOut(tree.root, tall);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(
        (scrollTo.mock.calls[0] as [{animated: boolean}])[0].animated,
      ).toBe(false);
    } finally {
      fakeAccessibilityInfo.set('reduceMotion', false);
    }
  });

  /** A date field in an open modal BottomSheet over the screen. */
  const modalForm = (
    <LayerProvider id="layers">
      <BottomSheet isOpen onOpenChange={() => undefined} label="Form">
        <Popover id="p" label="Calendar" content={<Text>Month</Text>}>
          <Button label="Due date" variant="secondary" />
        </Popover>
      </BottomSheet>
    </LayerProvider>
  );

  /**
   * Opens the calendar mid-screen with content that fits neither side, and checks it opened as a sheet (in a modal: a
   * sheet of its own, stacked on the modal). The trigger measures against the page's scroll view, as React Native's
   * renderer reports for a modal rendered in the page's scroll content (its walk stops at the modal's root node), so
   * only the modal's cleared providers keep the page still.
   */
  function openModalCalendar(tree: ReactTestRenderer, modal = true) {
    const wrapper = findByTestID(tree.root, 'p');
    const owner = wrapper.instance ? wrapper : wrapper.parent!;
    const host = owner.instance as {
      measureInWindow: Measure;
      measureLayout: (
        relative: unknown,
        success: unknown,
        fail?: () => void,
      ) => void;
    };
    host.measureInWindow = callback =>
      callback(FIELD.x, midTop, FIELD.width, FIELD.height);
    host.measureLayout = (_relative, success) =>
      (success as Parameters<Measure>[0])(
        FIELD.x,
        midTop,
        FIELD.width,
        FIELD.height,
      );
    act(() =>
      wrapper.props.onTouchStart({
        nativeEvent: {pageX: 20, pageY: midTop + 10, touches: [{}]},
      }),
    );
    act(() => wrapper.props.onTouchEnd({nativeEvent: {}}));
    const surface = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        typeof node.props.onTouchStart === 'function' &&
        StyleSheet.flatten(node.props.style)?.position === 'absolute' &&
        node.findAll(
          child =>
            typeof child.type === 'string' &&
            child.props.testID === 'p-surface',
        ).length > 0,
    )[0]!;
    act(() =>
      surface.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 240, height: tall}},
      }),
    );
    if (modal) {
      expect(surface.parent).toBeNull();
    }
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.testID === 'p-surface',
      ).length,
    ).toBeGreaterThan(0);
    act(() => {
      jest.runAllTimers();
    });
  }

  it('a date field inside a modal BottomSheet on a useScreenScrollProps screen: its calendar sheet leaves the page behind the modal alone', () => {
    jest.useFakeTimers();
    try {
      const {source, scrollTo} = fedSource();
      const tree = renderWithTheme(
        <ChromeScrollProvider source={source}>
          {modalForm}
        </ChromeScrollProvider>,
      );
      trees.push(tree);
      openModalCalendar(tree);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  /** A ScreenScroll stand-in: useRevealScroller on a page scroll view filling the window, provided around its content. */
  function screenScroll() {
    const {height: H, width: W} = Dimensions.get('window');
    const scrollTo = jest.fn();
    const page = {
      measureInWindow: (callback: Parameters<Measure>[0]) =>
        callback(0, 0, W, H),
      scrollTo,
    };
    // ScreenScroll's provider: useRevealScroller on the page's scroll view, provided around all of its content.
    function Screen({children}: {children: React.ReactNode}) {
      const reveal = useRevealScroller();
      const {ref} = reveal.scrollProps;
      React.useLayoutEffect(() => {
        ref(page as never);
        return () => {
          ref(null);
        };
      }, [ref]);
      return (
        <RevealScrollerProvider value={reveal.scroller}>
          {children}
        </RevealScrollerProvider>
      );
    }
    return {Screen, scrollTo};
  }

  it("a ScreenScroll screen: the sheet scrolls a trigger inside the page's scroll view through its reveal provider", () => {
    jest.useFakeTimers();
    try {
      const {Screen, scrollTo} = screenScroll();
      const tree = renderWithTheme(
        <Screen>
          <LayerProvider id="layers">
            <Popover id="p" label="Calendar" content={<Text>Month</Text>}>
              <Button label="Due date" variant="secondary" />
            </Popover>
          </LayerProvider>
        </Screen>,
      );
      trees.push(tree);
      openModalCalendar(tree, false);
      expect(scrollTo).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it("a date field inside a modal BottomSheet on a ScreenScroll screen (its reveal provider): the page's scroll view does not move", () => {
    jest.useFakeTimers();
    try {
      const {Screen, scrollTo} = screenScroll();
      const tree = renderWithTheme(<Screen>{modalForm}</Screen>);
      trees.push(tree);
      openModalCalendar(tree);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("a date field inside a Dialog on a ScreenScroll screen (a ModalWindow surface): the page's scroll view does not move", () => {
    jest.useFakeTimers();
    try {
      const {Screen, scrollTo} = screenScroll();
      const tree = renderWithTheme(
        <Screen>
          <LayerProvider id="layers">
            <Dialog isOpen onOpenChange={() => undefined}>
              <Popover id="p" label="Calendar" content={<Text>Month</Text>}>
                <Button label="Due date" variant="secondary" />
              </Popover>
            </Dialog>
          </LayerProvider>
        </Screen>,
      );
      trees.push(tree);
      openModalCalendar(tree, false);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
