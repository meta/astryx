// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * No drawn layer above a native bar: a focused screen reports its bars to the nearest LayerProvider
 * (platform/barsRegistry), so the root overlay host's in-page layers — toasts, popovers, anchored menus, a no-scrim
 * drawn sheet — place inside the bars even though the provider sits above the navigator. iOS only; Android keeps
 * InsetsProvider `chrome` alone. Render-model facts (positions the views set), not what a device draws.
 */
import React from 'react';
import {Dimensions, Platform, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {flattenedStyle, themedElement} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {
  LayerContext,
  nativeBarBands,
  useLayerChrome,
  overlapsNativeBar,
  resetNativeBarWarnings,
  useLayerFrame,
  useNativeBarWarning,
  type LayerContextValue,
  type LayerFrame,
} from '../Layer/internal/context';
import {LayerProvider, useLayer} from '../Layer/LayerProvider';
import {InsetsProvider} from '../platform/insets';
import {NO_KEYBOARD, setKeyboardFrameForTesting} from '../platform/keyboard';
import type {Insets4} from '../platform/insets';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Toast} from '../Toast/Toast';
import {
  ScreenInsetsProvider,
  useReportChromeInset,
  useScreenInsets,
} from './core/insets';
import {NavigationRoot, createNavigationRef, createTabs} from './index';
import {createStack} from './stack/createStack';

const WINDOW: Insets4 = {top: 47, right: 0, bottom: 34, left: 0};
const GUTTER = neutralTheme.light.space.s4;

const mounted: ReactTestRenderer[] = [];
function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  mounted.push(tree!);
  return tree!;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

let frame: LayerFrame | null = null;
function FrameProbe({
  warnAt,
}: {
  warnAt?: (frame: LayerFrame) => {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}) {
  frame = useLayerFrame();
  useNativeBarWarning('Probe', warnAt && frame ? warnAt(frame) : null, frame);
  return null;
}
/** Presents a probe layer that records the layer frame (and optionally places a rectangle for the warning). */
function PresentProbe({
  warnAt,
}: {
  warnAt?: (frame: LayerFrame) => {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}) {
  const layer = useLayer();
  React.useEffect(() => {
    layer.present('probe', () => (
      <FrameProbe {...(warnAt ? {warnAt} : null)} />
    ));
  });
  return null;
}
function DrawnBar({height}: {height: number}) {
  useReportChromeInset('bottom', height);
  return null;
}
/** A keyboard accessory's report: bottom chrome that rides the keyboard. */
function KeyboardRidingDock({height}: {height: number}) {
  useReportChromeInset('bottom', height, {ridesKeyboard: true});
  return null;
}

const original = Platform.OS;
const setOS = (os: string) =>
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
afterEach(() => setOS(original));

describe('bars reported to the overlay root (iOS)', () => {
  it('a focused screen with native bars: the frame clears them and marks them native', () => {
    setOS('ios');
    const tree = mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47 + 54, right: 0, bottom: 34 + 49, left: 0}}
            nativeBars>
            <PresentProbe />
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>,
    );
    expect(frame?.chrome).toEqual({top: 54, right: 0, bottom: 49, left: 0});
    expect(frame?.nativeBars).toEqual({top: 54, right: 0, bottom: 49, left: 0});
    expect(frame?.clear?.y).toBe(47 + 54);
    expect(
      frame!.window.height - (frame!.clear!.y + frame!.clear!.height),
    ).toBe(34 + 49);
    // Unfocused: it reports nothing; the frame is the safe area alone again.
    act(() =>
      tree.update(
        themedElement(
          <InsetsProvider insets={WINDOW}>
            <LayerProvider>
              <ScreenInsetsProvider
                base={{top: 47 + 54, right: 0, bottom: 34 + 49, left: 0}}
                nativeBars
                isFocused={false}>
                <PresentProbe />
              </ScreenInsetsProvider>
            </LayerProvider>
          </InsetsProvider>,
        ),
      ),
    );
    expect(frame?.clear).toBeUndefined();
    expect(frame?.nativeBars).toBeUndefined();
  });

  it('drawn chrome is cleared but is not a native bar; a screen inside a native one keeps the native part', () => {
    setOS('ios');
    mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47 + 54, right: 0, bottom: 34, left: 0}}
            nativeBars>
            <ScreenInsetsProvider>
              <DrawnBar height={62} />
              <PresentProbe />
            </ScreenInsetsProvider>
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>,
    );
    expect(frame?.chrome).toEqual({top: 54, right: 0, bottom: 62, left: 0});
    expect(frame?.nativeBars).toEqual({top: 54, right: 0, bottom: 0, left: 0});
  });

  it('chrome that rides the keyboard (a keyboard accessory): with the keyboard up the clear area ends above the keyboard and that chrome, not at the keyboard top under the composer', () => {
    setOS('ios');
    const height = Dimensions.get('window').height;
    mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47 + 54, right: 0, bottom: 34, left: 0}}
            nativeBars>
            <KeyboardRidingDock height={72} />
            <PresentProbe />
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>,
    );
    // Keyboard hidden: the composer is ordinary bottom chrome.
    expect(frame?.chrome).toEqual({top: 54, right: 0, bottom: 72, left: 0});
    const restClear = frame?.clear;
    expect(restClear).toBeDefined();
    expect(restClear!.y + restClear!.height).toBe(height - 34 - 72);
    // Keyboard up (its top 300 above the bottom): the clear area ends 72 above the keyboard's top, where the composer sits.
    act(() =>
      setKeyboardFrameForTesting({top: height - 300, height: 300, duration: 0}),
    );
    const keyboardClear = frame?.clear;
    expect(keyboardClear!.y + keyboardClear!.height).toBe(height - 300 - 72);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
  });

  it('a screen inside an unfocused screen reports nothing', () => {
    setOS('ios');
    mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47, right: 0, bottom: 34 + 49, left: 0}}
            nativeBars
            isFocused={false}>
            <ScreenInsetsProvider>
              <PresentProbe />
            </ScreenInsetsProvider>
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>,
    );
    expect(frame?.clear).toBeUndefined();
  });

  it('Android: nothing reports; InsetsProvider chrome alone', () => {
    setOS('android');
    mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47, right: 0, bottom: 34 + 80, left: 0}}
            nativeBars>
            <PresentProbe />
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>,
    );
    expect(frame?.clear).toBeUndefined();
    expect(frame?.nativeBars).toBeUndefined();
  });

  it("below an opaque bar: the content's top inset stays 0 while the root still clears the bar (estimate, then topBarBottom)", () => {
    setOS('ios');
    const content: number[] = [];
    function ContentProbe() {
      content.push(useScreenInsets().top);
      return null;
    }
    const element = (props: {base?: Insets4; topBarBottom?: number}) => (
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            {...(props.base ? {base: props.base} : {top: 0, extra: {top: 44}})}
            {...(props.topBarBottom !== undefined
              ? {topBarBottom: props.topBarBottom}
              : null)}
            nativeBars>
            <ContentProbe />
            <PresentProbe />
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>
    );
    const tree = mount(element({}));
    expect(content.at(-1)).toBe(0);
    expect(frame?.nativeBars?.top).toBe(44);
    expect(frame?.chrome?.top).toBe(44);
    // The host's report: content at 0, the bar's bottom at the status bar plus a 54 pt bar.
    act(() =>
      tree.update(
        themedElement(
          element({
            base: {top: 0, right: 0, bottom: 34, left: 0},
            topBarBottom: 47 + 54,
          }),
        ),
      ),
    );
    expect(content.at(-1)).toBe(0);
    expect(frame?.nativeBars?.top).toBe(54);
    expect(frame?.chrome?.top).toBe(54);
  });

  it("inside a root offset in the window (a namespaced runtime's surface): the frame clears the bar from its window bottom, once (no double offset)", () => {
    setOS('ios');
    const OFFSET = 120;
    const element = (
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          {/* Under a glass bar, content-relative: the surface's own 44 pt bar starts at the surface top. */}
          <ScreenInsetsProvider
            base={{top: 44, right: 0, bottom: 34, left: 0}}
            topBarBottom={OFFSET + 44}
            nativeBars>
            <PresentProbe />
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>
    );
    const tree = mount(element);
    // RN's Jest mocks never call measureInWindow back: stub the layer host's, then let it lay out (it measures itself then).
    const host = findByTestID(tree.root, 'astryx-layer-host');
    const owner = host.instance ? host : host.parent;
    (
      owner?.instance as {
        measureInWindow: (
          callback: (
            x: number,
            y: number,
            width: number,
            height: number,
          ) => void,
        ) => void;
      }
    ).measureInWindow = callback => callback(0, OFFSET, 390, 844 - OFFSET);
    act(() =>
      (host.props as {onLayout: (event: unknown) => void}).onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 844 - OFFSET}},
      }),
    );
    expect(frame?.window).toMatchObject({y: OFFSET});
    // The clear area starts right below the surface's bar: 44 pt into the host (window y OFFSET + 44).
    expect(frame?.clear?.y).toBe(44);
  });

  it("a stack screen with an opaque header: the root clears the bar from the seed and from the host's topBarBottom", () => {
    setOS('ios');
    let hosts: NavigationHostsMock | null = mockNavigationHosts();
    try {
      type Pages = {Thread: undefined};
      const S = createStack<Pages>();
      const ref = createNavigationRef<Pages>();
      const content: number[] = [];
      function Thread() {
        content.push(useScreenInsets().top);
        return <PresentProbe />;
      }
      mount(
        <InsetsProvider insets={WINDOW}>
          <LayerProvider>
            <NavigationRoot ref={ref}>
              <S.Navigator render="system">
                <S.Screen
                  name="Thread"
                  component={Thread}
                  options={{headerStyle: {backgroundColor: '#ffffff'}}}
                />
              </S.Navigator>
            </NavigationRoot>
          </LayerProvider>
        </InsetsProvider>,
      );
      expect(content.at(-1)).toBe(0);
      expect(frame?.nativeBars?.top).toBe(44);
      const key = ref.getRootState()!.routes[0]!.key;
      act(() =>
        hosts!.screenInsets(
          key,
          {top: 0, right: 0, bottom: 34, left: 0},
          undefined,
          {topBarBottom: 47 + 54},
        ),
      );
      expect(content.at(-1)).toBe(0);
      expect(frame?.nativeBars?.top).toBe(54);
      expect(frame?.chrome?.top).toBe(54);
    } finally {
      hosts.restore();
      hosts = null;
    }
  });

  it('a toast in a system tab screen sits above the native tab bar: the estimate, then the host-reported bar', () => {
    setOS('ios');
    let hosts: NavigationHostsMock | null = mockNavigationHosts();
    try {
      type Tabs = {Home: undefined; Other: undefined};
      const T = createTabs<Tabs>();
      const ref = createNavigationRef<Tabs>();
      function Home() {
        return (
          <Toast
            id="t"
            body="Saved"
            onDismiss={() => undefined}
            isAutoHide={false}
          />
        );
      }
      function Other() {
        return <Text>Other</Text>;
      }
      const tree = mount(
        <InsetsProvider insets={WINDOW}>
          <LayerProvider>
            <NavigationRoot ref={ref}>
              <T.Navigator render="system">
                <T.Screen name="Home" component={Home} />
                <T.Screen name="Other" component={Other} />
              </T.Navigator>
            </NavigationRoot>
          </LayerProvider>
        </InsetsProvider>,
      );
      const region = () =>
        flattenedStyle(findByTestID(tree.root, 'astryx-toast-region'));
      // The tab bar's estimate (49) before the host reports.
      expect(region()).toMatchObject({bottom: 34 + 49 + GUTTER});
      const homeKey = ref.getRootState()!.routes[0]!.key;
      act(() =>
        hosts!.tabScreenInsets(homeKey, {
          top: 47,
          right: 0,
          bottom: 34 + 62,
          left: 0,
        }),
      );
      expect(region()).toMatchObject({bottom: 34 + 62 + GUTTER});
    } finally {
      hosts.restore();
      hosts = null;
    }
  });

  it('a no-scrim drawn sheet rests on the bottom bar instead of covering it', () => {
    setOS('ios');
    const tree = mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47, right: 0, bottom: 34 + 49, left: 0}}
            nativeBars>
            <BottomSheet
              id="b"
              label="Route"
              isOpen
              hasScrim={false}
              onOpenChange={() => undefined}>
              <Text>B</Text>
            </BottomSheet>
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>,
    );
    const holders = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        flattenedStyle(node).bottom === 34 + 49,
    );
    expect(
      holders.some(
        node => node.findAll(child => child.props.testID === 'b').length > 0,
      ),
    ).toBe(true);
  });
});

describe('a tall no-scrim drawn sheet over a native tab bar (iOS)', () => {
  it('rests on the bar, keeps its top below the top bar, and drops the home-indicator padding', () => {
    setOS('ios');
    const tree = mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47 + 54, right: 0, bottom: 34 + 49, left: 0}}
            nativeBars>
            <BottomSheet
              id="t"
              label="Route"
              isOpen
              hasScrim={false}
              height="tall"
              onOpenChange={() => undefined}>
              <Text>T</Text>
            </BottomSheet>
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>,
    );
    const holder = findByTestID(tree.root, 'astryx-layer-sheet');
    expect(flattenedStyle(holder).bottom).toBe(34 + 49);
    const panel = findByTestID(tree.root, 't');
    const windowHeight = Dimensions.get('window').height;
    // The panel's top (window height − rest − panel height) stays at or below the top bar's bottom.
    expect(
      windowHeight - (34 + 49) - (flattenedStyle(panel).height as number),
    ).toBeGreaterThanOrEqual(47 + 54 - 0.5);
    // No safe-area band at the bottom of the body while it rests on the bar: the body pads by its own space only.
    const scroll = tree.root.findAll(
      node =>
        node.props.contentContainerStyle !== undefined &&
        typeof node.type !== 'string',
    )[0]!;
    const padding = Object.assign(
      {},
      ...[scroll.props.contentContainerStyle].flat(Infinity).filter(Boolean),
    ).paddingBottom;
    expect(padding).toBe(neutralTheme.light.space.s4);
  });

  it("a sheet mounted beside the navigator (app level, under the root LayerProvider) rests on the focused screen's tab bar", () => {
    setOS('ios');
    const tree = mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47, right: 0, bottom: 34 + 49, left: 0}}
            nativeBars>
            <Text>Screen</Text>
          </ScreenInsetsProvider>
          <BottomSheet
            id="g"
            label="Now playing"
            isOpen
            hasScrim={false}
            onOpenChange={() => undefined}>
            <Text>G</Text>
          </BottomSheet>
        </LayerProvider>
      </InsetsProvider>,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'astryx-layer-sheet')).bottom,
    ).toBe(34 + 49);
  });

  it.each(['tall', 'hug'] as const)(
    'a %s sheet in a stack screen that hosts a tab navigator: on the tab bar, its top below the navigation bar',
    height => {
      setOS('ios');
      const tree = mount(
        <InsetsProvider insets={WINDOW}>
          <LayerProvider>
            {/* The stack screen (its navigation bar), hosting the tabs; the focused tab screen reports the tab bar. */}
            <ScreenInsetsProvider
              base={{top: 47 + 54, right: 0, bottom: 34, left: 0}}
              nativeBars>
              <ScreenInsetsProvider
                base={{top: 47 + 54, right: 0, bottom: 34 + 49, left: 0}}
                nativeBars>
                <Text>Tab</Text>
              </ScreenInsetsProvider>
              <BottomSheet
                id="s"
                label="Route"
                isOpen
                hasScrim={false}
                height={height}
                onOpenChange={() => undefined}>
                <Text>S</Text>
              </BottomSheet>
            </ScreenInsetsProvider>
          </LayerProvider>
        </InsetsProvider>,
      );
      expect(
        flattenedStyle(findByTestID(tree.root, 'astryx-layer-sheet')).bottom,
      ).toBe(34 + 49);
      const panel = flattenedStyle(findByTestID(tree.root, 's'));
      const windowHeight = Dimensions.get('window').height;
      const panelHeight = (panel.height ?? panel.maxHeight) as number;
      expect(windowHeight - (34 + 49) - panelHeight).toBeGreaterThanOrEqual(
        47 + 54 - 0.5,
      );
    },
  );

  it.each([
    ['open on mount', true],
    ['opened later', false],
  ] as const)(
    'the first presented frame already rests on the bar (%s)',
    (_, openOnMount) => {
      setOS('ios');
      const bottoms: number[] = [];
      // Re-provides the real LayerProvider's context with a present() that records each no-scrim holder's bottom.
      function Recorder({children}: {children: React.ReactNode}) {
        const real = React.useContext(LayerContext)!;
        const bars = useLayerChrome();
        const value = React.useMemo<LayerContextValue>(
          () => ({
            ...real,
            present(key, render) {
              // The holder's bottom as it would render now: its placement rule applied to the bars as they stand.
              const element = render() as React.ReactElement<{
                placeFor?: (chrome: Insets4) => {bottom: number};
              }> | null;
              if (element && typeof element.props.placeFor === 'function') {
                bottoms.push(element.props.placeFor(bars.current()).bottom);
              }
              real.present(key, render);
            },
          }),
          [real, bars],
        );
        return (
          <LayerContext.Provider value={value}>
            {children}
          </LayerContext.Provider>
        );
      }
      const app = (isOpen: boolean) => (
        <InsetsProvider insets={WINDOW}>
          <LayerProvider>
            <Recorder>
              <ScreenInsetsProvider
                base={{top: 47, right: 0, bottom: 34 + 49, left: 0}}
                nativeBars>
                <Text>Screen</Text>
              </ScreenInsetsProvider>
              <BottomSheet
                id="g"
                label="Now playing"
                isOpen={isOpen}
                hasScrim={false}
                onOpenChange={() => undefined}>
                <Text>G</Text>
              </BottomSheet>
            </Recorder>
          </LayerProvider>
        </InsetsProvider>
      );
      const tree = mount(app(openOnMount));
      if (!openOnMount) {
        act(() => tree.update(themedElement(app(true))));
      }
      expect(bottoms[0]).toBe(34 + 49);
      expect(new Set(bottoms)).toEqual(new Set([34 + 49]));
    },
  );

  it('bars that change while the sheet is open move its holder in the same commit (no wait for the sheet to re-present)', () => {
    setOS('ios');
    // Keeps the first present() of each layer and ignores the later ones: the host can only follow the bars by itself.
    function FirstPresentOnly({children}: {children: React.ReactNode}) {
      const real = React.useContext(LayerContext)!;
      const value = React.useMemo<LayerContextValue>(() => {
        const presented = new Set<string>();
        return {
          ...real,
          present(key, render) {
            if (presented.has(key)) {
              return;
            }
            presented.add(key);
            real.present(key, render);
          },
        };
      }, [real]);
      return (
        <LayerContext.Provider value={value}>{children}</LayerContext.Provider>
      );
    }
    const app = (tabBar: boolean) => (
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <FirstPresentOnly>
            <ScreenInsetsProvider
              base={{top: 47, right: 0, bottom: tabBar ? 34 + 49 : 34, left: 0}}
              nativeBars>
              <Text>Screen</Text>
            </ScreenInsetsProvider>
            <BottomSheet
              id="g"
              label="Now playing"
              isOpen
              hasScrim={false}
              onOpenChange={() => undefined}>
              <Text>G</Text>
            </BottomSheet>
          </FirstPresentOnly>
        </LayerProvider>
      </InsetsProvider>
    );
    const tree = mount(app(true));
    const holderBottom = () =>
      flattenedStyle(findByTestID(tree.root, 'astryx-layer-sheet')).bottom;
    expect(holderBottom()).toBe(34 + 49);
    // A push hides the tab bar: the holder drops to the screen edge.
    act(() => tree.update(themedElement(app(false))));
    expect(holderBottom()).toBe(0);
    act(() => tree.update(themedElement(app(true))));
    expect(holderBottom()).toBe(34 + 49);
  });

  it('a tall sheet stays below the top bar on every commit while the tab bar hides and shows again', () => {
    setOS('ios');
    const windowHeight = Dimensions.get('window').height;
    const tops: number[] = [];
    let sample = () => {};
    // A layer presented after the sheet: its layout effect runs in every commit of the layer host and samples the
    // holder and the panel as committed (the top: window height − holder bottom − the panel's effective height).
    function Probe() {
      React.useLayoutEffect(() => sample());
      return null;
    }
    function PresentProbeAfter() {
      const layer = useLayer();
      React.useEffect(() => {
        layer.present('zz-probe', () => <Probe />);
      });
      return null;
    }
    const app = (tabBar: boolean) => (
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47 + 54, right: 0, bottom: 34, left: 0}}
            nativeBars>
            <ScreenInsetsProvider
              base={{
                top: 47 + 54,
                right: 0,
                bottom: tabBar ? 34 + 49 : 34,
                left: 0,
              }}
              nativeBars>
              <Text>Tab</Text>
            </ScreenInsetsProvider>
            <BottomSheet
              id="t"
              label="Route"
              isOpen
              hasScrim={false}
              height="tall"
              onOpenChange={() => undefined}>
              <Text>T</Text>
            </BottomSheet>
            <PresentProbeAfter />
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>
    );
    const tree = mount(app(true));
    sample = () => {
      const holder = tree.root.findAll(
        node =>
          node.props.testID === 'astryx-layer-sheet' &&
          typeof node.type === 'string',
      )[0];
      const panel = tree.root.findAll(
        node => node.props.testID === 't' && typeof node.type === 'string',
      )[0];
      if (!holder || !panel) {
        return;
      }
      const style = flattenedStyle(panel);
      const effective = Math.min(
        (style.height as number | undefined) ?? Infinity,
        (style.maxHeight as number | undefined) ?? Infinity,
      );
      tops.push(
        windowHeight -
          ((flattenedStyle(holder).bottom as number | undefined) ?? 0) -
          effective,
      );
    };
    act(() => tree.update(themedElement(app(false))));
    act(() => tree.update(themedElement(app(true))));
    act(() => tree.update(themedElement(app(false))));
    act(() => tree.update(themedElement(app(true))));
    expect(tops.length).toBeGreaterThan(4);
    for (const top of tops) {
      expect(top).toBeGreaterThanOrEqual(47 + 54 - 0.5);
    }
  });

  it('Android: the sheet keeps the screen edges (unchanged)', () => {
    setOS('android');
    const tree = mount(
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <ScreenInsetsProvider
            base={{top: 47 + 54, right: 0, bottom: 34 + 49, left: 0}}
            nativeBars>
            <BottomSheet
              id="t"
              label="Route"
              isOpen
              hasScrim={false}
              height="tall"
              onOpenChange={() => undefined}>
              <Text>T</Text>
            </BottomSheet>
          </ScreenInsetsProvider>
        </LayerProvider>
      </InsetsProvider>,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'astryx-layer-sheet')).bottom,
    ).toBe(0);
  });
});

describe('the native-bar development warning (iOS)', () => {
  beforeEach(() => resetNativeBarWarnings());

  it('bands: from the host top to the bottom of a top native bar, and from the top of a bottom native bar to the host bottom', () => {
    const f: LayerFrame = {
      window: {x: 0, y: 0, width: 390, height: 844},
      safe: {x: 0, y: 47, width: 390, height: 844 - 47 - 34},
      nativeBars: {top: 54, right: 0, bottom: 49, left: 0},
    };
    expect(nativeBarBands(f)).toEqual([
      {x: 0, y: 0, width: 390, height: 101},
      {x: 0, y: 844 - 34 - 49, width: 390, height: 34 + 49},
    ]);
    expect(overlapsNativeBar({x: 10, y: 120, width: 200, height: 300}, f)).toBe(
      false,
    );
    expect(overlapsNativeBar({x: 10, y: 700, width: 200, height: 100}, f)).toBe(
      true,
    );
    expect(overlapsNativeBar({x: 10, y: 90, width: 200, height: 100}, f)).toBe(
      true,
    );
    expect(
      overlapsNativeBar(
        {x: 10, y: 700, width: 200, height: 100},
        {window: f.window, safe: f.safe},
      ),
    ).toBe(false);
  });

  it('warns once when a layer surface reaches into a native bar; never inside the clear area, never without native bars', () => {
    setOS('ios');
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      const screen = (
        warnAt: (f: LayerFrame) => {
          x: number;
          y: number;
          width: number;
          height: number;
        },
        native = true,
      ) => (
        <InsetsProvider insets={WINDOW}>
          <LayerProvider>
            <ScreenInsetsProvider
              base={{top: 47, right: 0, bottom: 34 + 49, left: 0}}
              nativeBars={native}>
              <PresentProbe warnAt={warnAt} />
            </ScreenInsetsProvider>
          </LayerProvider>
        </InsetsProvider>
      );
      mount(screen(f => ({x: 0, y: f.clear!.y + 10, width: 100, height: 100})));
      expect(warn).not.toHaveBeenCalled();
      mount(
        screen(
          f => ({x: 0, y: f.window.height - 70, width: 100, height: 60}),
          false,
        ),
      );
      expect(warn).not.toHaveBeenCalled();
      mount(
        screen(f => ({x: 0, y: f.window.height - 70, width: 100, height: 60})),
      );
      mount(
        screen(f => ({x: 0, y: f.window.height - 70, width: 100, height: 60})),
      );
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]![0])).toContain(
        'Probe draws over a native bar',
      );
    } finally {
      warn.mockRestore();
    }
  });
});
