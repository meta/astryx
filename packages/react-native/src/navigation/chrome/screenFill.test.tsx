// Copyright (c) Meta Platforms, Inc. and affiliates.
// `fill: 'visible'` (ScreenScroll, useScreenScrollProps, useScreenContentStyle): on iOS the content container is at
// least the visible height — the frame less what UIKit's automatic adjustment and the drawn bottom inset cover — and no
// taller when the content is shorter; drawn top chrome is padding inside it; in-flow chrome below the scroll view and the
// keyboard never count; Android is unchanged. (Outside a stack screen every scroll view shares the default scroll target,
// so each case reports its own frame before it reads.)
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import type {ViewStyle} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../../test/render';
import {InsetsProvider, useReportChromeInset} from '../../platform/insets';
import {ScreenInsetsProvider} from '../core/insets';
import {RouteContext} from '../core/contexts';
import {
  hasRouteFrameForTesting,
  ScreenScroll,
  useScreenContentStyle,
  useScreenScrollProps,
  visibleFillHeight,
  iosDrawnBottomInset,
} from './screen';
import type {ScreenScrollFill} from './screen';

const WINDOW = {top: 59, right: 0, bottom: 34, left: 0};
// A system render screen under a native bar: the host's base is the status bar plus the 57 pt bar.
const BASE = {top: 116, right: 0, bottom: 34, left: 0};
const FRAME = 708;

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  return tree!;
}

function onOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function layout(tree: ReactTestRenderer, testID: string, height = FRAME): void {
  // The scroll view itself (it carries the screen's nativeID), not the ScreenScroll element holding a caller's onLayout.
  const node = tree.root.findAll(
    n =>
      n.props.testID === testID &&
      typeof n.props.nativeID === 'string' &&
      typeof n.props.onLayout === 'function',
  )[0]!;
  act(() =>
    node.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 393, height}},
    }),
  );
}

function containerOf(tree: ReactTestRenderer, testID: string) {
  const node = tree.root.findAll(
    n => n.props.testID === testID && typeof n.props.nativeID === 'string',
  )[0]!;
  return (StyleSheet.flatten(node.props.contentContainerStyle) ?? {}) as {
    flexGrow?: number;
    minHeight?: number;
    paddingTop?: number;
  };
}

function DrawnTopBand() {
  useReportChromeInset('top', 44);
  return null;
}
function DrawnTabBar() {
  useReportChromeInset('bottom', 60);
  return null;
}
function Dock() {
  useReportChromeInset('bottom', 56, {ridesKeyboard: true});
  return null;
}

describe('iosDrawnBottomInset (pure)', () => {
  // iPhone 17 Pro, iOS 26.2: home indicator 34, native tab bar 49 above it (83 from the frame's bottom edge).
  it('native tab bar: UIKit clears it, so nothing is added (expanded and minimized)', () => {
    expect(
      iosDrawnBottomInset({
        screenBottom: 83,
        windowBottom: 34,
        nativeBottom: 49,
        inFlowBottom: 0,
        drawnUncovered: 0,
      }),
    ).toBe(0);
    // The iOS 26 bar minimizes on scroll: whatever the host then reports, the native part is UIKit's.
    expect(
      iosDrawnBottomInset({
        screenBottom: 34 + 30,
        windowBottom: 34,
        nativeBottom: 30,
        inFlowBottom: 0,
        drawnUncovered: 0,
      }),
    ).toBe(0);
    // A docked band (60) reported over a native tab bar: only the band.
    expect(
      iosDrawnBottomInset({
        screenBottom: 83 + 60,
        windowBottom: 34,
        nativeBottom: 49,
        inFlowBottom: 0,
        drawnUncovered: 0,
      }),
    ).toBe(60);
  });
  it('drawn tab bar: the part beyond the safe area, or the whole bar over a frame that ends above the home indicator', () => {
    expect(
      iosDrawnBottomInset({
        screenBottom: 109,
        windowBottom: 24,
        nativeBottom: 0,
        inFlowBottom: 0,
        drawnUncovered: 85,
      }),
    ).toBe(85);
    expect(
      iosDrawnBottomInset({
        screenBottom: 109,
        windowBottom: 24,
        nativeBottom: 0,
        inFlowBottom: 0,
        drawnUncovered: 109,
      }),
    ).toBe(109);
  });
  it('no bar: nothing; in-flow chrome below the scroll view is never added', () => {
    expect(
      iosDrawnBottomInset({
        screenBottom: 34,
        windowBottom: 34,
        nativeBottom: 0,
        inFlowBottom: 0,
        drawnUncovered: 0,
      }),
    ).toBe(0);
    expect(
      iosDrawnBottomInset({
        screenBottom: 34 + 56,
        windowBottom: 34,
        nativeBottom: 0,
        inFlowBottom: 56,
        drawnUncovered: 0,
      }),
    ).toBe(0);
    expect(
      iosDrawnBottomInset({
        screenBottom: 83 + 56,
        windowBottom: 34,
        nativeBottom: 49,
        inFlowBottom: 56,
        drawnUncovered: 0,
      }),
    ).toBe(0);
  });
});

describe('visibleFillHeight (pure)', () => {
  it('subtracts the covered top (not drawn chrome) and the covered bottom (nothing above in-flow chrome)', () => {
    expect(
      visibleFillHeight({
        frame: 708,
        screenTop: 116,
        baseTop: 116,
        searchRow: 0,
        screenBottom: 34,
        inFlowBottom: 0,
      }),
    ).toBe(558);
    // A drawn search row of 52 beyond the base: padding inside the container, so it doesn't shorten it.
    expect(
      visibleFillHeight({
        frame: 708,
        screenTop: 168,
        baseTop: 116,
        searchRow: 52,
        screenBottom: 34,
        inFlowBottom: 0,
      }),
    ).toBe(558);
    // A drawn tab bar (60) adds to the bottom: a content inset outside the container.
    expect(
      visibleFillHeight({
        frame: 708,
        screenTop: 116,
        baseTop: 116,
        searchRow: 0,
        screenBottom: 94,
        inFlowBottom: 0,
      }),
    ).toBe(498);
    // In-flow chrome (a dock below the scroll view): the frame ends above the window's bottom, so UIKit adds no bottom
    // safe area and nothing at the bottom is covered.
    expect(
      visibleFillHeight({
        frame: 708,
        screenTop: 116,
        baseTop: 116,
        searchRow: 0,
        screenBottom: 90,
        inFlowBottom: 56,
      }),
    ).toBe(592);
    // Never negative.
    expect(
      visibleFillHeight({
        frame: 100,
        screenTop: 116,
        baseTop: 116,
        searchRow: 0,
        screenBottom: 34,
        inFlowBottom: 0,
      }),
    ).toBe(0);
  });
});

describe("fill: 'visible'", () => {
  const cases: Array<{label: string; parts?: React.ReactNode; ios: number}> = [
    {label: 'native bar', ios: 558},
    {
      label: 'drawn top band (padding inside)',
      parts: <DrawnTopBand />,
      ios: 558,
    },
    {label: 'drawn tab bar', parts: <DrawnTabBar />, ios: 498},
    {label: 'in-flow dock', parts: <Dock />, ios: 592},
  ];

  it('ScreenScroll: iOS gets flexGrow 0 and minHeight = the visible height; Android is unchanged; none leaves it alone', () => {
    for (const os of ['ios', 'android'] as const) {
      onOS(os, () => {
        for (const {label, parts, ios} of cases) {
          for (const fill of [
            'visible',
            'none',
          ] as const satisfies readonly ScreenScrollFill[]) {
            const testID = `fill-${os}-${fill}-${label}`;
            const tree = mount(
              <InsetsProvider insets={WINDOW}>
                <ScreenInsetsProvider base={BASE}>
                  {parts}
                  <ScreenScroll
                    testID={testID}
                    fill={fill}
                    contentContainerStyle={{flexGrow: 1}}
                  />
                </ScreenInsetsProvider>
              </InsetsProvider>,
            );
            layout(tree, testID);
            const style = containerOf(tree, testID);
            if (os === 'ios' && fill === 'visible') {
              expect([label, style.flexGrow, style.minHeight]).toEqual([
                label,
                0,
                ios,
              ]);
            } else {
              expect([
                os,
                fill,
                label,
                style.flexGrow,
                style.minHeight,
              ]).toEqual([os, fill, label, 1, undefined]);
            }
            act(() => tree.unmount());
          }
        }
      });
    }
  });

  it("follows a new frame; a larger minHeight of the caller stays; other keys stay the caller's", () => {
    onOS('ios', () => {
      const tree = mount(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider base={BASE}>
            <ScreenScroll
              testID="fill-frame"
              fill="visible"
              contentContainerStyle={{flexGrow: 1, justifyContent: 'flex-end'}}
            />
            <ScreenScroll
              testID="fill-tall"
              fill="visible"
              contentContainerStyle={{minHeight: 900}}
            />
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      layout(tree, 'fill-frame');
      expect(containerOf(tree, 'fill-frame')).toMatchObject({
        flexGrow: 0,
        minHeight: 558,
        justifyContent: 'flex-end',
      });
      // The keyboard (or a rotation) shrinks the frame: the visible height follows.
      layout(tree, 'fill-frame', 400);
      expect(containerOf(tree, 'fill-frame').minHeight).toBe(250);
      layout(tree, 'fill-tall');
      expect(containerOf(tree, 'fill-tall').minHeight).toBe(900);
    });
  });

  it("ScreenScroll composes a caller's onLayout and onContentSizeChange with the screen's reports: both are called and the fill still applies", () => {
    onOS('ios', () => {
      const calls: number[] = [];
      const sizes: number[] = [];
      const tree = mount(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider base={BASE}>
            <ScreenScroll
              testID="fill-own-layout"
              fill="visible"
              onLayout={event => calls.push(event.nativeEvent.layout.height)}
              onContentSizeChange={(_w, h) => sizes.push(h)}
            />
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      layout(tree, 'fill-own-layout', 640);
      expect(calls).toEqual([640]);
      expect(containerOf(tree, 'fill-own-layout')).toMatchObject({
        flexGrow: 0,
        minHeight: 640 - 116 - 34,
      });
      // The content size report composes the same way: the caller's runs, and the screen's still does (no throw, the
      // chrome source keeps its bounds).
      const node = tree.root.findAll(
        n =>
          n.props.testID === 'fill-own-layout' &&
          typeof n.props.nativeID === 'string' &&
          typeof n.props.onContentSizeChange === 'function',
      )[0]!;
      act(() => node.props.onContentSizeChange(393, 1200));
      expect(sizes).toEqual([1200]);
    });
  });

  it('in a stack screen, useScreenScrollProps(refresh, {fill}) and useScreenContentStyle(yours, {fill}) read the same frame (a FlatList of your own); outside one useScreenContentStyle has none to read', () => {
    onOS('ios', () => {
      let style: ViewStyle | null | undefined;
      let ownStyle: ViewStyle | undefined;
      let onLayout: ((event: unknown) => void) | undefined;
      function Probe() {
        const scroll = useScreenScrollProps(undefined, {fill: 'visible'});
        onLayout = scroll.onLayout as (event: unknown) => void;
        style = StyleSheet.flatten(scroll.contentContainerStyle);
        ownStyle = useScreenContentStyle(
          {flexGrow: 1, paddingBottom: 8},
          {fill: 'visible'},
        );
        return null;
      }
      // Inside a stack screen (its route): the two hooks share the frame by route key.
      mount(
        <RouteContext.Provider
          value={{key: 'fill-route', name: 'Thread'} as never}>
          <InsetsProvider insets={WINDOW}>
            <ScreenInsetsProvider base={BASE}>
              <Probe />
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
      );
      act(() =>
        onLayout!({
          nativeEvent: {layout: {x: 0, y: 0, width: 393, height: FRAME}},
        }),
      );
      expect(style).toMatchObject({flexGrow: 0, minHeight: 558});
      expect(ownStyle).toMatchObject({
        flexGrow: 0,
        minHeight: 558,
        paddingBottom: 8,
      });
      // Outside a screen: no shared frame, the caller's style as given.
      let loose: ViewStyle | undefined;
      function Loose() {
        loose = useScreenContentStyle({flexGrow: 1}, {fill: 'visible'});
        return null;
      }
      mount(<Loose />);
      expect(loose).toEqual({flexGrow: 1});
    });
  });

  it("a route's frame entry goes when its screen unmounts (route keys are unique per push)", () => {
    onOS('ios', () => {
      const tree = mount(
        <RouteContext.Provider
          value={{key: 'fill-gone', name: 'Thread'} as never}>
          <InsetsProvider insets={WINDOW}>
            <ScreenInsetsProvider base={BASE}>
              <ScreenScroll testID="fill-gone" fill="visible" />
            </ScreenInsetsProvider>
          </InsetsProvider>
        </RouteContext.Provider>,
      );
      layout(tree, 'fill-gone');
      expect(hasRouteFrameForTesting('fill-gone')).toBe(true);
      act(() => tree.unmount());
      expect(hasRouteFrameForTesting('fill-gone')).toBe(false);
    });
  });
});
