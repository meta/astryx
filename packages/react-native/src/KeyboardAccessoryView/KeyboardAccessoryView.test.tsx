// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * KeyboardAccessoryView: what the view tree sets — the frame's bottom padding (the keyboard's overlap while a docked
 * keyboard shows, else the bottom inset, never their sum), the focus gate, the content height reported as bottom chrome
 * and its composition with a screen's insets. What the native dock does during an interactive drag is simulator
 * evidence (the platform README's keyboard dock section), not asserted here.
 */
import React from 'react';
import {LayoutAnimation, Platform, Text, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  KEYBOARD_DOCK_NAME,
  mockNavigationHosts,
  resetPlatformRegistryForTesting,
  setViewRegisteredForTesting,
} from '../../platform/src/testing';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID} from '../../test/tree';
import {NavigationRoot, useScreenInsets} from '../navigation';
import {createStack} from '../navigation/stack/createStack';
import {ChromeInsetReportProvider, InsetsProvider} from '../platform/insets';
import {
  KeyboardOverlapModeProvider,
  NO_KEYBOARD,
  dockedFrame,
  setKeyboardFrameForTesting,
} from '../platform/keyboard';
import {ScreenFocusProvider} from '../platform/screenFocus';
import {
  KeyboardAccessoryView,
  keyboardAccessoryBottom,
  keyboardAccessoryRest,
} from './KeyboardAccessoryView';
import {KEYBOARD_ACCESSORY_VIEW_CONTRACT} from './KeyboardAccessoryView.contract';
import {examples} from './KeyboardAccessoryView.examples';
import {OverMaterialContext} from '../internal/overMaterial';
import {HIDE_SETTLE_MS} from './internal/chrome';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {useAstryx, type Astryx} from '../theme/useAstryx';

function ThemeProbe({onValue}: {onValue: (a: Astryx) => void}): null {
  onValue(useAstryx());
  return null;
}

afterEach(() => {
  act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
  jest.restoreAllMocks();
  resetPlatformRegistryForTesting();
});

function mount(node: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  return tree;
}

/** The `n`th host ancestor of `node` (composite wrappers skipped). */
function hostAncestor(
  node: renderer.ReactTestInstance,
  n: number,
): renderer.ReactTestInstance {
  let current: renderer.ReactTestInstance | null = node;
  let left = n;
  while (current && left > 0) {
    current = current.parent;
    if (current && typeof current.type === 'string') {
      left -= 1;
    }
  }
  if (!current) {
    throw new Error(`no host ancestor ${n} levels up`);
  }
  return current;
}

/** The accessory's content view (the one measured for the chrome report): the composer's first host ancestor. */
const contentOf = (root: renderer.ReactTestInstance) =>
  hostAncestor(findByTestID(root, 'composer'), 1);

/** The accessory's frame (the host view carrying the padding), by its id. */
function frameOf(
  root: renderer.ReactTestInstance,
  id: string,
): renderer.ReactTestInstance {
  return root.findAll(
    node =>
      node.props.testID === id &&
      node.instance != null &&
      typeof (node.instance as {measureInWindow?: unknown}).measureInWindow ===
        'function',
  )[0]!;
}

/** The frame's window position: `height` dp tall, ending at `bottom` (Jest's mocked View instance does not lay out). */
function placeFrame(
  frame: renderer.ReactTestInstance,
  bottom: number,
  height = 90,
): void {
  jest
    .spyOn(
      frame.instance as {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      },
      'measureInWindow',
    )
    .mockImplementation(cb => cb(0, bottom - height, 390, height));
}

const insets = {top: 59, right: 0, bottom: 34, left: 0};

/**
 * Android's native dock translation (platform/android …/keyboard/KeyboardDockMath.kt `desiredInset` + `translation`,
 * JVM-tested there), mirrored so a test can check the props JavaScript gives the dock put the children where the padding
 * says once the IME has settled (positive moves down; 0 = on the laid-out padding).
 */
function dockTranslation({
  laidOut,
  rest,
  overlapNow,
  overlapFull,
}: {
  laidOut: number;
  rest: number;
  overlapNow: number;
  overlapFull: number;
}): number {
  const safeRest = Math.max(0, rest);
  const now = Math.max(0, overlapNow);
  let desired: number;
  if (overlapFull <= 0) {
    desired = Math.max(safeRest, now);
  } else {
    const floor = Math.min(safeRest, overlapFull);
    const progress = Math.min(1, Math.max(0, now / overlapFull));
    desired = Math.max(floor + (safeRest - floor) * (1 - progress), now);
  }
  const t = laidOut - desired;
  return Math.abs(t) <= 1.5 ? 0 : t;
}

describe('KeyboardAccessoryView', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children required, restsAboveSafeArea default true; a library addition', () => {
    expect(KEYBOARD_ACCESSORY_VIEW_CONTRACT.core).toMatchObject({
      children: {required: true},
      restsAboveSafeArea: {default: true},
    });
    expect(examples.catalog).toBe('library-addition');
  });

  it('chrome: none draws nothing; glass is the chrome glass filling the frame (padding included), hidden from both readers; solid and the system settings paint solid with the reference edge; inside a sheet glass paints solid', async () => {
    // Under the neutral theme the colour assertions name (a bare renderer would use the default theme's tokens).
    const at = (node: React.ReactElement) =>
      renderWithTheme(<InsetsProvider insets={insets}>{node}</InsetsProvider>);
    const dock = (props: {chrome?: 'glass' | 'solid' | 'none'}) => (
      <KeyboardAccessoryView id="dock" {...props}>
        <Text testID="composer">c</Text>
      </KeyboardAccessoryView>
    );
    const none = at(dock({}));
    expect(
      none.root.findAll(
        node =>
          node.props.testID === 'dock-chrome' && typeof node.type === 'string',
      ),
    ).toHaveLength(0);
    act(() => none.unmount());

    const glass = at(dock({chrome: 'glass'}));
    const layer = glass.root.findAll(
      node =>
        node.props.testID === 'dock-chrome' && typeof node.type === 'string',
    )[0]!;
    // Fills the frame (absolute, all edges): the bar reaches the keyboard's top or the screen's bottom, under the padding too.
    expect(flattenedStyle(layer)).toMatchObject({
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(layer.props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
      'aria-hidden': true,
      pointerEvents: 'none',
    });
    // Behind the composer: in the frame's host views in document order (findAll is depth-first, parents before
    // children, earlier siblings first), the chrome layer comes before the composer, so it is drawn beneath it.
    const frame = frameOf(glass.root, 'dock');
    const hosts = frame.findAll(node => typeof node.type === 'string');
    const layerAt = hosts.indexOf(layer);
    const composerAt = hosts.findIndex(
      node => node.props.testID === 'composer',
    );
    expect(layerAt).toBeGreaterThanOrEqual(0);
    expect(composerAt).toBeGreaterThan(layerAt);
    // And the composer is not inside the chrome layer.
    expect(
      layer.findAll(node => node.props.testID === 'composer'),
    ).toHaveLength(0);
    // The top edge: a hairline in GlassSurface's own edge colour (`a.border()` of the theme in use; Jest has no
    // platform glass, so the drawn translucent paint, which draws the edge).
    let theme: Astryx | undefined;
    const probe = renderWithTheme(
      <ThemeProbe onValue={value => (theme = value)} />,
    );
    act(() => probe.unmount());
    const edge = glass.root.findAll(
      node =>
        node.props.testID === 'dock-chrome-edge' &&
        typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(edge)).toMatchObject({
      position: 'absolute',
      top: 0,
      backgroundColor: theme!.border(),
    });
    act(() => glass.unmount());

    const solid = at(dock({chrome: 'solid'}));
    const surface = solid.root.findAll(
      node =>
        node.props.testID === 'dock-chrome-surface' &&
        typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(surface)).toMatchObject({
      backgroundColor: neutralTheme.light.color.backgroundSurface,
      borderWidth: 0,
    });
    act(() => solid.unmount());

    // Inside a sheet (another material): glass paints solid.
    const inSheet = at(
      <OverMaterialContext.Provider value>
        {dock({chrome: 'glass'})}
      </OverMaterialContext.Provider>,
    );
    const sheetSurface = inSheet.root.findAll(
      node =>
        node.props.testID === 'dock-chrome-surface' &&
        typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(sheetSurface).backgroundColor).toBe(
      neutralTheme.light.color.backgroundSurface,
    );
    act(() => inSheet.unmount());

    // Reduce Transparency: solid with the reference edge (borderEmphasized, 1 pt) on top.
    act(() => fakeAccessibilityInfo.set('reduceTransparency', true));
    const reduced = renderWithTheme(
      <InsetsProvider insets={insets}>
        {dock({chrome: 'glass'})}
      </InsetsProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    const reducedEdge = reduced.root.findAll(
      node =>
        node.props.testID === 'dock-chrome-edge' &&
        typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(reducedEdge)).toMatchObject({
      backgroundColor: neutralTheme.light.color.borderEmphasized,
      height: neutralTheme.light.size.borderWidth,
    });
    const reducedSurface = reduced.root.findAll(
      node =>
        node.props.testID === 'dock-chrome-surface' &&
        typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(reducedSurface)).toMatchObject({
      backgroundColor: neutralTheme.light.color.backgroundSurface,
      borderWidth: 0,
    });
    act(() => reduced.unmount());
    act(() => fakeAccessibilityInfo.reset());
  });

  it("chrome while the keyboard is up: solid (no glass on the keyboard's own material); glass again at rest", () => {
    const tree = mount(
      <InsetsProvider insets={insets}>
        <KeyboardAccessoryView id="dock" chrome="glass">
          <Text>c</Text>
        </KeyboardAccessoryView>
      </InsetsProvider>,
    );
    placeFrame(frameOf(tree.root, 'dock'), 800);
    const surface = () =>
      tree.root.findAll(
        node =>
          node.props.testID === 'dock-chrome-surface' &&
          typeof node.type === 'string',
      )[0]!;
    // At rest (Jest has no platform glass: the translucent paint, no solid fill).
    expect(flattenedStyle(surface()).backgroundColor).toBeUndefined();
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    expect(flattenedStyle(surface()).backgroundColor).toBe(
      neutralTheme.light.color.backgroundSurface,
    );
    // A hide (keyboardWillHide publishes the hidden frame at its start, with its duration): the bar stays solid while the
    // keyboard slides down under it, and turns back to glass once the hide's animation is over.
    jest.useFakeTimers();
    act(() =>
      setKeyboardFrameForTesting({top: null, height: 0, duration: 250}),
    );
    expect(flattenedStyle(surface()).backgroundColor).toBe(
      neutralTheme.light.color.backgroundSurface,
    );
    act(() => jest.advanceTimersByTime(200));
    expect(flattenedStyle(surface()).backgroundColor).toBe(
      neutralTheme.light.color.backgroundSurface,
    );
    act(() => jest.advanceTimersByTime(250 + HIDE_SETTLE_MS));
    expect(flattenedStyle(surface()).backgroundColor).toBeUndefined();
    // A frame with no duration (an instant change): glass at once.
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(flattenedStyle(surface()).backgroundColor).toBeUndefined();
    act(() => tree.unmount());
  });

  it("on a tabbed screen the accessory rests above the floating bar (the chrome inset beyond the window's, minus its own report): its glass stops at the bar's edge, and with the keyboard up it sits on the keyboard", () => {
    // The screen's chrome inset: the tab bar (83) plus this accessory's own reported content height (its children, 40).
    const tree = mount(
      <InsetsProvider
        insets={insets}
        chrome={{top: 0, right: 0, bottom: 83 + 40, left: 0}}>
        <KeyboardAccessoryView id="dock" chrome="glass">
          <Text>c</Text>
        </KeyboardAccessoryView>
      </InsetsProvider>,
    );
    const frame = () => frameOf(tree.root, 'dock');
    // The content wrapper (the view with the onLayout inside the frame) measures 40 high.
    const contentOf = () =>
      frame().findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function' &&
          node.props.testID === undefined,
      )[0]!;
    act(() =>
      contentOf().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 40}},
      }),
    );
    // At rest: the window inset (34) plus the bar (83); never the accessory's own report.
    expect(flattenedStyle(frame()).paddingBottom).toBe(34 + 83);
    const layer = tree.root.findAll(
      node =>
        node.props.testID === 'dock-chrome' && typeof node.type === 'string',
    )[0]!;
    // The chrome layer fills the frame down to the bar's edge (the bar draws its own glass), never the bar's region.
    expect(frame().findAll(node => node === layer)).toHaveLength(1);
    expect(flattenedStyle(layer)).toMatchObject({
      position: 'absolute',
      bottom: 83,
    });
    // The keyboard covers the bar: the overlap alone, and the glass fills down to the keyboard.
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    expect(flattenedStyle(frame()).paddingBottom).toBe(300);
    const layerUp = tree.root.findAll(
      node =>
        node.props.testID === 'dock-chrome' && typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(layerUp).bottom).toBe(0);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(flattenedStyle(frame()).paddingBottom).toBe(34 + 83);
    act(() => tree.unmount());
  });

  it("resting rule: the window inset plus the chrome beyond it minus the accessory's own report; 0 flush", () => {
    expect(
      keyboardAccessoryRest({
        restsAboveSafeArea: true,
        windowBottom: 34,
        chromeBottom: 0,
        ownChrome: 0,
      }),
    ).toBe(34);
    expect(
      keyboardAccessoryRest({
        restsAboveSafeArea: true,
        windowBottom: 34,
        chromeBottom: 83 + 56,
        ownChrome: 56,
      }),
    ).toBe(117);
    // A report larger than the chrome (the accessory alone reported): no bar to rest above.
    expect(
      keyboardAccessoryRest({
        restsAboveSafeArea: true,
        windowBottom: 34,
        chromeBottom: 56,
        ownChrome: 56,
      }),
    ).toBe(34);
    expect(
      keyboardAccessoryRest({
        restsAboveSafeArea: true,
        windowBottom: 34,
        chromeBottom: 40,
        ownChrome: 56,
      }),
    ).toBe(34);
    expect(
      keyboardAccessoryRest({
        restsAboveSafeArea: false,
        windowBottom: 34,
        chromeBottom: 83,
        ownChrome: 0,
      }),
    ).toBe(0);
  });

  it('bottom padding rule: the keyboard overlap while it shows, else the resting inset, never both; the rest while covered', () => {
    expect(
      keyboardAccessoryBottom({keyboard: 0, rest: 34, isFocused: true}),
    ).toBe(34);
    expect(
      keyboardAccessoryBottom({keyboard: 300, rest: 34, isFocused: true}),
    ).toBe(300);
    expect(
      keyboardAccessoryBottom({keyboard: 300, rest: 83, isFocused: true}),
    ).toBe(300);
    expect(
      keyboardAccessoryBottom({keyboard: 0, rest: 0, isFocused: true}),
    ).toBe(0);
    expect(
      keyboardAccessoryBottom({keyboard: 300, rest: 34, isFocused: false}),
    ).toBe(34);
    // Android, a docked keyboard up: the overlap even when it is 0 (the keyboard covers the bottom band); covered keeps the rest.
    expect(
      keyboardAccessoryBottom({
        keyboard: 0,
        rest: 24,
        isFocused: true,
        isKeyboardDocked: true,
      }),
    ).toBe(0);
    expect(
      keyboardAccessoryBottom({
        keyboard: 300,
        rest: 24,
        isFocused: true,
        isKeyboardDocked: true,
      }),
    ).toBe(300);
    expect(
      keyboardAccessoryBottom({
        keyboard: 0,
        rest: 24,
        isFocused: false,
        isKeyboardDocked: true,
      }),
    ).toBe(24);
    // keyboardGap: added above the keyboard while it covers the frame, never to the rest; a covered screen keeps the rest.
    expect(
      keyboardAccessoryBottom({
        keyboard: 300,
        rest: 34,
        isFocused: true,
        gap: 8,
      }),
    ).toBe(308);
    expect(
      keyboardAccessoryBottom({keyboard: 0, rest: 34, isFocused: true, gap: 8}),
    ).toBe(34);
    expect(
      keyboardAccessoryBottom({
        keyboard: 300,
        rest: 34,
        isFocused: false,
        gap: 8,
      }),
    ).toBe(34);
    expect(
      keyboardAccessoryBottom({
        keyboard: 300,
        rest: 34,
        isFocused: true,
        gap: -4,
      }),
    ).toBe(300);
    expect(
      keyboardAccessoryBottom({
        keyboard: 300,
        rest: 24,
        isFocused: true,
        isKeyboardDocked: true,
        gap: 8,
      }),
    ).toBe(308);
  });

  it("keyboardGap (iOS, native dock): the gap rides in the keyboard padding — one un-animated commit at the change's start, the content never resized, the rest unchanged", () => {
    // The registry's override seam (cleared after each test), never a hasViewManagerConfig spy: its implementation
    // outlives the test and the later plain-View tests would get the dock.
    setViewRegisteredForTesting(KEYBOARD_DOCK_NAME, true);
    const configure = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    const tree = mount(
      <InsetsProvider insets={insets}>
        <KeyboardAccessoryView id="dock" keyboardGap={8}>
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </InsetsProvider>,
    );
    try {
      const native = () =>
        tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
      const padding = () => flattenedStyle(native()).paddingBottom;
      const content = () =>
        tree.root.findAll(
          node =>
            node.type === View && typeof node.props.onLayout === 'function',
        )[0]!;
      const contentStyle = flattenedStyle(content());
      expect(padding()).toBe(34);
      act(() =>
        setKeyboardFrameForTesting({top: 538, height: 336, duration: 383}),
      );
      configure.mockClear();
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 336, overlap: 302, settled: false},
        }),
      );
      expect(padding()).toBe(310);
      expect(configure).not.toHaveBeenCalled();
      // The content wrapper (what the dock moves and measures) carries no keyboard-dependent padding.
      expect(flattenedStyle(content())).toEqual(contentStyle);
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 0, overlap: 0, settled: false},
        }),
      );
      expect(padding()).toBe(34);
      expect(configure).not.toHaveBeenCalled();
    } finally {
      act(() => tree.unmount());
      configure.mockRestore();
    }
  });

  it("keyboardGap is not applied with Android's native dock (its UI-thread follow places the content on the IME's top against the padding)", () => {
    // The registry's override seam (cleared after each test), never a hasViewManagerConfig spy: its implementation
    // outlives the test and the later plain-View tests would get the dock.
    setViewRegisteredForTesting(KEYBOARD_DOCK_NAME, true);
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const tree = mount(
      <InsetsProvider insets={{top: 24, right: 0, bottom: 48, left: 0}}>
        <KeyboardAccessoryView id="dock" keyboardGap={8}>
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </InsetsProvider>,
    );
    try {
      const native = () =>
        tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
      act(() =>
        setKeyboardFrameForTesting({top: 600, height: 314, duration: 0}),
      );
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 314, overlap: 314, settled: true},
        }),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(314);
      expect(native().props).toMatchObject({bottomInset: 314, restingInset: 0});
    } finally {
      act(() => tree.unmount());
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      os.restore();
    }
  });

  it.each([
    ['gesture navigation', 24],
    ['3-button navigation', 48],
  ])(
    'Android edge-to-edge (%s): an accessory in a drawn sheet lifted to the IME top sits at the IME top, not a navigation bar above it',
    (_name, bar) => {
      // Pixel 7, API 36: the window is the whole screen (914.286 dp); React Native reports the IME inset less the
      // navigation bar with screenY at the IME's top, and the shared frame covers the window below that top
      // (dockedFrame), so the drawn sheet lifted by it ends exactly at the IME's top.
      const os = jest.replaceProperty(Platform, 'OS', 'android');
      const H = 914.286;
      const imeTop = 601.905;
      const tree = mount(
        <InsetsProvider insets={{top: 24, right: 0, bottom: bar, left: 0}}>
          <KeyboardAccessoryView id="dock">
            <Text testID="composer">c</Text>
          </KeyboardAccessoryView>
        </InsetsProvider>,
      );
      const frame = frameOf(tree.root, 'dock');
      // At rest (sheet at the window's bottom) the composer rests above the navigation bar.
      placeFrame(frame, H);
      expect(flattenedStyle(frame).paddingBottom).toBe(bar);
      // Keyboard up: the sheet (and the accessory's frame with it) now ends at the IME's top.
      placeFrame(frame, imeTop);
      act(() =>
        setKeyboardFrameForTesting(
          dockedFrame(
            {
              endCoordinates: {
                screenX: 0,
                screenY: imeTop,
                width: 411.43,
                height: H - imeTop - bar,
              },
              duration: 0,
            },
            H,
            'android',
          ),
        ),
      );
      // No bottom inset under it: the keyboard covers the navigation bar (not `bar`, which would sit the composer a bar above the IME).
      expect(flattenedStyle(frame).paddingBottom).toBe(0);
      // A frame the keyboard does overlap (a screen's composer at the window's bottom) still pads by the overlap alone.
      placeFrame(frame, H);
      act(() =>
        setKeyboardFrameForTesting(
          dockedFrame(
            {
              endCoordinates: {
                screenX: 0,
                screenY: imeTop + 1,
                width: 411.43,
                height: H - imeTop - 1 - bar,
              },
              duration: 0,
            },
            H,
            'android',
          ),
        ),
      );
      expect(flattenedStyle(frame).paddingBottom).toBe(
        Math.round(H - imeTop - 1),
      );
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      expect(flattenedStyle(frame).paddingBottom).toBe(bar);
      act(() => tree.unmount());
      // The dock era (AstryxKeyboardDock r3 registered): the sheet's body is on the measured path, so the dock follows the
      // IME and reports. Lifted to the IME's top, the dock's overlap with the shown IME is 0 (height H - imeTop); its
      // children must stand on the padding laid out (0), so the floor it is given must not be the navigation bar: the
      // native translation (KeyboardDockMath, mirrored by dockTranslation) would be -bar — the composer a bar above the IME
      // (card bottom 1496 px vs IME top 1580 px, a 63 px band, gesture navigation).
      // Registered through the registry's override seam (cleared by resetPlatformRegistryForTesting), not a
      // hasViewManagerConfig spy, whose implementation outlives this test (the later plain-View tests would get the dock).
      setViewRegisteredForTesting(KEYBOARD_DOCK_NAME, true);
      const docked = mount(
        <InsetsProvider insets={{top: 24, right: 0, bottom: bar, left: 0}}>
          <KeyboardAccessoryView id="dock">
            <Text testID="composer">c</Text>
          </KeyboardAccessoryView>
        </InsetsProvider>,
      );
      try {
        const native = () =>
          docked.root.findAll(
            node => String(node.type) === KEYBOARD_DOCK_NAME,
          )[0]!;
        expect(native().props).toMatchObject({
          followsKeyboard: true,
          bottomInset: bar,
          restingInset: bar,
        });
        const ime = Math.round(H - imeTop);
        act(() =>
          setKeyboardFrameForTesting(
            dockedFrame(
              {
                endCoordinates: {
                  screenX: 0,
                  screenY: imeTop,
                  width: 411.43,
                  height: H - imeTop - bar,
                },
                duration: 0,
              },
              H,
              'android',
            ),
          ),
        );
        act(() =>
          native().props.onKeyboardDockChange({
            nativeEvent: {height: ime, overlap: 0, settled: false},
          }),
        );
        act(() =>
          native().props.onKeyboardDockChange({
            nativeEvent: {height: ime, overlap: 0, settled: true},
          }),
        );
        expect(flattenedStyle(native()).paddingBottom).toBe(0);
        const {bottomInset, restingInset} = native().props as {
          bottomInset: number;
          restingInset: number;
        };
        expect(restingInset).toBe(0);
        // Settled, with the IME's overlap now and full both 0: the children stand where they are laid out.
        expect(
          dockTranslation({
            laidOut: bottomInset,
            rest: restingInset,
            overlapNow: 0,
            overlapFull: 0,
          }),
        ).toBe(0);
        // Hide: the rest comes back at the hide's start.
        act(() =>
          native().props.onKeyboardDockChange({
            nativeEvent: {height: 0, overlap: 0, settled: false},
          }),
        );
        expect(native().props).toMatchObject({
          bottomInset: bar,
          restingInset: bar,
        });
      } finally {
        act(() => docked.unmount());
        act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
        resetPlatformRegistryForTesting();
        os.restore();
      }
    },
  );

  it('iOS unchanged: a frame the docked keyboard misses keeps the resting inset', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'ios');
    const tree = mount(
      <InsetsProvider insets={insets}>
        <KeyboardAccessoryView id="dock">
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </InsetsProvider>,
    );
    const frame = frameOf(tree.root, 'dock');
    placeFrame(frame, 500);
    act(() => setKeyboardFrameForTesting({top: 508, height: 336, duration: 0}));
    expect(flattenedStyle(frame).paddingBottom).toBe(34);
    act(() => tree.unmount());
    os.restore();
  });

  it('pads by the app-fed bottom inset at rest and by the keyboard overlap while a docked keyboard covers it (a plain View without the native dock)', () => {
    const tree = mount(
      <InsetsProvider insets={insets}>
        <KeyboardAccessoryView id="dock">
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </InsetsProvider>,
    );
    const frame = frameOf(tree.root, 'dock');
    expect(frame.type).toBe(View);
    placeFrame(frame, 800);
    expect(flattenedStyle(frame).paddingBottom).toBe(34);
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    // The overlap, not the overlap plus the inset: the keyboard covers the bottom band.
    expect(flattenedStyle(frame).paddingBottom).toBe(300);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(flattenedStyle(frame).paddingBottom).toBe(34);
    // A window that already resized (the frame ends above the keyboard) adds nothing.
    act(() => setKeyboardFrameForTesting({top: 900, height: 300, duration: 0}));
    expect(flattenedStyle(frame).paddingBottom).toBe(34);
    expect(findByTestID(tree.root, 'composer')).toBeTruthy();
    act(() => tree.unmount());
  });

  it('restsAboveSafeArea false: flush with the bottom at rest, still lifted by the keyboard', () => {
    const tree = mount(
      <InsetsProvider insets={insets}>
        <KeyboardAccessoryView id="dock" restsAboveSafeArea={false}>
          <Text>c</Text>
        </KeyboardAccessoryView>
      </InsetsProvider>,
    );
    const frame = frameOf(tree.root, 'dock');
    placeFrame(frame, 800);
    expect(flattenedStyle(frame).paddingBottom).toBe(0);
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    expect(flattenedStyle(frame).paddingBottom).toBe(300);
    act(() => tree.unmount());
  });

  it("a covered screen's accessory does not pin: it keeps the resting inset while the keyboard is up", () => {
    const view = (isFocused: boolean) => (
      <InsetsProvider insets={insets}>
        <ScreenFocusProvider isFocused={isFocused}>
          <KeyboardAccessoryView id="dock">
            <Text>c</Text>
          </KeyboardAccessoryView>
        </ScreenFocusProvider>
      </InsetsProvider>
    );
    const tree = mount(view(true));
    const frame = () => frameOf(tree.root, 'dock');
    placeFrame(frame(), 800);
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    expect(flattenedStyle(frame()).paddingBottom).toBe(300);
    act(() => tree.update(view(false)));
    expect(flattenedStyle(frame()).paddingBottom).toBe(34);
    act(() => tree.update(view(true)));
    expect(flattenedStyle(frame()).paddingBottom).toBe(300);
    act(() => tree.unmount());
  });

  it('renders the native dock where it is registered, told to follow only while the screen is focused', () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
    resetPlatformRegistryForTesting();
    const view = (isFocused: boolean) => (
      <ScreenFocusProvider isFocused={isFocused}>
        <KeyboardAccessoryView id="dock">
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </ScreenFocusProvider>
    );
    const tree = mount(view(true));
    const native = () =>
      tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
    expect(native().props).toMatchObject({
      followsKeyboard: true,
      collapsable: false,
      testID: 'dock',
      nativeID: 'dock',
    });
    expect(typeof native().props.onLayout).toBe('function');
    // With the dock, the padding is the overlap the dock reports from its own window geometry: nothing is measured in
    // JavaScript (the dock's onLayout measures nothing), so sheet- or screen-relative window readings cannot skew it.
    expect(typeof native().props.onKeyboardDockChange).toBe('function');
    const padding = () => flattenedStyle(native()).paddingBottom;
    expect(padding()).toBe(0);
    // The start-of-change report's padding lands in ONE un-animated commit (the native dock rides the children to the
    // keyboard's place on the render server and compensates the commit in its own transaction): no layout animation,
    // whatever duration the shared frame carries.
    const configure = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    act(() =>
      setKeyboardFrameForTesting({top: 538, height: 336, duration: 383}),
    );
    configure.mockClear();
    act(() =>
      native().props.onKeyboardDockChange({
        nativeEvent: {height: 336, overlap: 302, settled: false},
      }),
    );
    expect(padding()).toBe(302);
    expect(configure).not.toHaveBeenCalled();
    // The same value settled: no change, no configuration.
    act(() =>
      native().props.onKeyboardDockChange({
        nativeEvent: {height: 336, overlap: 302, settled: true},
      }),
    );
    expect(padding()).toBe(302);
    expect(configure).not.toHaveBeenCalled();
    // A settled report that differs (the dock moved with a lifted sheet, after the keyboard arrived): the short correction ease.
    act(() =>
      native().props.onKeyboardDockChange({
        nativeEvent: {height: 336, overlap: 120, settled: true},
      }),
    );
    expect(padding()).toBe(120);
    expect(configure).toHaveBeenCalledTimes(1);
    expect(configure.mock.calls[0]?.[0]).toMatchObject({
      duration: 180,
      update: {type: 'easeInEaseOut'},
    });
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    configure.mockClear();
    // The hide's start: un-animated too.
    act(() =>
      native().props.onKeyboardDockChange({
        nativeEvent: {height: 0, overlap: 0, settled: false},
      }),
    );
    expect(padding()).toBe(0);
    expect(configure).not.toHaveBeenCalled();
    // A covered screen's dock may still report (the screen stays mounted): its padding rests, so no animation is armed.
    act(() => tree.update(view(false)));
    configure.mockClear();
    act(() =>
      native().props.onKeyboardDockChange({
        nativeEvent: {height: 336, overlap: 302, settled: false},
      }),
    );
    expect(padding()).toBe(0);
    expect(configure).not.toHaveBeenCalled();
    // Focused again: the kept value pads at once (the keyboard never moved), no curve needed.
    act(() => tree.update(view(true)));
    expect(padding()).toBe(302);
    act(() =>
      native().props.onKeyboardDockChange({
        nativeEvent: {height: 0, overlap: 0, settled: false},
      }),
    );
    configure.mockRestore();
    const composer = findByTestID(tree.root, 'composer').instance;
    act(() => tree.update(view(false)));
    expect(native().props.followsKeyboard).toBe(false);
    // The focus change re-renders the dock's props, not its children.
    expect(findByTestID(tree.root, 'composer').instance).toBe(composer);
    act(() => tree.unmount());
  });

  it('reports its content height as bottom chrome to the enclosing screen (the keyboard padding is not chrome)', () => {
    const report = jest.fn(() => jest.fn());
    const tree = mount(
      <InsetsProvider insets={insets}>
        <ChromeInsetReportProvider report={report}>
          <KeyboardAccessoryView id="dock">
            <Text testID="composer">c</Text>
          </KeyboardAccessoryView>
        </ChromeInsetReportProvider>
      </InsetsProvider>,
    );
    const content = contentOf(tree.root);
    act(() =>
      content.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 56}},
      }),
    );
    // The report says the chrome rides the keyboard, so a host composing keyboard geometry keeps it apart from a tab bar.
    expect(report).toHaveBeenLastCalledWith('bottom', expect.any(Object), 56, {
      ridesKeyboard: true,
    });
    const frame = frameOf(tree.root, 'dock');
    placeFrame(frame, 800);
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    // The padding grew by the keyboard; the chrome report is still the content's height.
    expect(report).toHaveBeenLastCalledWith('bottom', expect.any(Object), 56, {
      ridesKeyboard: true,
    });
    act(() => tree.unmount());
  });

  it("Android with the native dock (revision 3): the dock's reports set the padding with no layout animation, and the dock gets the laid-out and resting insets it follows the IME from", () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
    resetPlatformRegistryForTesting();
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const configure = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    const tree = mount(
      <InsetsProvider insets={{top: 24, right: 0, bottom: 48, left: 0}}>
        <KeyboardAccessoryView id="dock">
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </InsetsProvider>,
    );
    try {
      const native = () =>
        tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
      // At rest: the padding is the resting inset (the navigation bar), and the dock is told both.
      expect(native().props).toMatchObject({
        followsKeyboard: true,
        bottomInset: 48,
        restingInset: 48,
      });
      expect(native().props.transcriptNativeID).toBeUndefined();
      // Show: the padding waits for the settled report (the dock carries the composer up over the content meanwhile, on the
      // UI thread, against this laid-out padding), whatever React Native's keyboard event says; no JavaScript curve.
      act(() =>
        setKeyboardFrameForTesting({top: 600, height: 314, duration: 0}),
      );
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 314, overlap: 314, settled: false},
        }),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(48);
      expect(native().props).toMatchObject({bottomInset: 48, restingInset: 48});
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 314, overlap: 314, settled: true},
        }),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(314);
      // While the docked IME is up nothing rests under it: the dock's floor is 0, as the padding's rule.
      expect(native().props).toMatchObject({bottomInset: 314, restingInset: 0});
      // Hide: the rest at the hide's START (the content grows behind the composer as the dock carries it down), before
      // React Native's hide event; main's raised and rest positions, unchanged.
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 0, overlap: 0, settled: false},
        }),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(48);
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 0, overlap: 0, settled: true},
        }),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(48);
      expect(native().props).toMatchObject({bottomInset: 48, restingInset: 48});
      expect(configure).not.toHaveBeenCalled();
    } finally {
      act(() => tree.unmount());
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      configure.mockRestore();
      os.restore();
    }
  });

  it("Android with the native dock: a drawn sheet's computed overlap and a covered screen park the dock (it follows only on the measured path of the focused screen)", () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
    resetPlatformRegistryForTesting();
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const sheet = mount(
      <KeyboardOverlapModeProvider mode={{overlap: 40}}>
        <KeyboardAccessoryView id="dock">
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </KeyboardOverlapModeProvider>,
    );
    const covered = mount(
      <ScreenFocusProvider isFocused={false}>
        <KeyboardAccessoryView id="dock">
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </ScreenFocusProvider>,
    );
    try {
      const nativeOf = (tree: renderer.ReactTestRenderer) =>
        tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
      expect(nativeOf(sheet).props.followsKeyboard).toBe(false);
      expect(nativeOf(sheet).props.onKeyboardDockChange).toBeUndefined();
      expect(nativeOf(covered).props.followsKeyboard).toBe(false);
    } finally {
      act(() => sheet.unmount());
      act(() => covered.unmount());
      os.restore();
    }
  });

  it("without the native dock (an older iOS binary), a computed overlap ({overlap}: the drawn sheet's footer) pads in the keyboard frame's own commit, which rides the keyboard's curve (one configuration per frame change)", () => {
    // A binary without the dock, whatever an earlier test's probe double left behind.
    setViewRegisteredForTesting(KEYBOARD_DOCK_NAME, false);
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    const configure = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    const view = (overlap: number) => (
      <KeyboardOverlapModeProvider mode={{overlap}}>
        <KeyboardAccessoryView id="dock">
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </KeyboardOverlapModeProvider>
    );
    const tree = mount(view(40));
    try {
      const frame = () => frameOf(tree.root, 'dock');
      expect(flattenedStyle(frame()).paddingBottom).toBe(0);
      configure.mockClear();
      act(() =>
        setKeyboardFrameForTesting({top: 500, height: 300, duration: 250}),
      );
      expect(flattenedStyle(frame()).paddingBottom).toBe(40);
      expect(configure).toHaveBeenCalledTimes(1);
      expect(configure.mock.calls[0]?.[0]).toMatchObject({
        duration: 250,
        update: {type: 'keyboard'},
      });
      act(() =>
        setKeyboardFrameForTesting({top: null, height: 0, duration: 250}),
      );
      expect(flattenedStyle(frame()).paddingBottom).toBe(0);
      expect(configure).toHaveBeenCalledTimes(2);
    } finally {
      act(() => tree.unmount());
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      configure.mockRestore();
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it("iOS form sheet with the native dock: a window-anchored footer pads on the keyboard frame's own commit in ONE un-animated commit (the dock rides the keyboard on the render server and compensates the commit)", () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
    resetPlatformRegistryForTesting();
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    const configure = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    const tree = mount(
      <KeyboardOverlapModeProvider mode="window-bottom">
        <KeyboardAccessoryView id="dock">
          <Text testID="composer">c</Text>
        </KeyboardAccessoryView>
      </KeyboardOverlapModeProvider>,
    );
    try {
      const native = () =>
        tree.root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
      expect(native().props.followsKeyboard).toBe(true);
      configure.mockClear();
      // The show: the keyboard's full height in one commit, with no layout animation armed for it (the frame store arms
      // one only for a surface that asked for the keyboard's curve; this accessory does not, with the dock).
      act(() =>
        setKeyboardFrameForTesting({top: 500, height: 300, duration: 250}),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(300);
      expect(configure).not.toHaveBeenCalled();
      // The hide: the rest in one commit, un-animated.
      act(() =>
        setKeyboardFrameForTesting({top: null, height: 0, duration: 250}),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(0);
      expect(configure).not.toHaveBeenCalled();
    } finally {
      act(() => tree.unmount());
      configure.mockRestore();
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it("inside a stack screen: the screen's bottom inset is the host's base plus the accessory's content, and the accessory's own padding is the keyboard overlap alone", () => {
    // The stack needs the platform's native stack host (stand-ins here); the screen's insets start from the window's.
    const hosts = mockNavigationHosts();
    let screenBottom = 0;
    function Probe() {
      screenBottom = useScreenInsets().bottom;
      return null;
    }
    function Chat() {
      return (
        <View>
          <Probe />
          <KeyboardAccessoryView id="dock">
            <Text testID="composer">c</Text>
          </KeyboardAccessoryView>
        </View>
      );
    }
    const Stack = createStack<{Chat: undefined}>();
    const tree = renderWithTheme(
      // A tab bar and the home indicator: the screen's base bottom inset is 83.
      <InsetsProvider insets={{top: 59, right: 0, bottom: 83, left: 0}}>
        <NavigationRoot>
          <Stack.Navigator>
            <Stack.Screen name="Chat" component={Chat} />
          </Stack.Navigator>
        </NavigationRoot>
      </InsetsProvider>,
    );
    expect(screenBottom).toBe(83);
    const content = contentOf(tree.root);
    act(() =>
      content.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 56}},
      }),
    );
    expect(screenBottom).toBe(83 + 56);
    const frame = frameOf(tree.root, 'dock');
    expect(flattenedStyle(frame).paddingBottom).toBe(83);
    // The navigation hosts mock registers the native dock too: the overlap is what the dock reports (its own window
    // geometry), not a JavaScript measurement.
    act(() =>
      frame.props.onKeyboardDockChange({
        nativeEvent: {height: 300, overlap: 300, settled: false},
      }),
    );
    // Keyboard + dock replaces tab bar + home indicator: 300, never 300 + 83.
    expect(flattenedStyle(frame).paddingBottom).toBe(300);
    expect(screenBottom).toBe(83 + 56);
    act(() =>
      frame.props.onKeyboardDockChange({
        nativeEvent: {height: 0, overlap: 0, settled: false},
      }),
    );
    expect(flattenedStyle(frame).paddingBottom).toBe(83);
    act(() => tree.unmount());
    hosts.restore();
  });
});
