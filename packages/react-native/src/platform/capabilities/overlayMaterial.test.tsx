// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The overlay surfaces' material (useOverlayMaterial, MaterialSurface.tsx): on iOS 26+ with the platform on and its
 * MaterialView linked, the drawn menus, Popover, BottomSheet (below its tallest stop, or hugging), Dialog
 * and AlertDialog put the platform's glass behind their content and drop their opaque fill; everywhere else they paint
 * their opaque fill. Tooltip is deliberately excluded. Render-model checks: what the device draws is the cloud-Mac
 * capture's job.
 */
import React from 'react';
import {Platform, StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingPlatform,
  RECORDED_MATERIAL,
  type RecordingPlatform,
} from '../../../test/capabilities';
import {fakeAccessibilityInfo} from '../../../test/fakeAccessibilityInfo';
import {themedElement} from '../../../test/render';
import {neutralTheme} from '../../theme/generated/neutralTheme';
import {findByTestID, press, queryByTestID} from '../../../test/tree';
import {AlertDialog} from '../../AlertDialog/AlertDialog';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {Dialog} from '../../Dialog/Dialog';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import {Popover} from '../../Popover/Popover';
import {Tooltip} from '../../Tooltip/Tooltip';
import {Button} from '../../Button/Button';
import {AstryxCapabilitiesProvider} from './context';
import {InsetsProvider} from '../insets';
import {LayerChromeContext} from '../../Layer/internal/context';
import {LayerProvider} from '../../Layer/LayerProvider';
import {OVERLAY_GLASS_MIN_IOS} from './MaterialSurface';
import {STACK_AT_TEXT_SCALE} from '../useSystemSettings';
import {Selector} from '../../Selector/Selector';
import {FloatingSurface} from '../../Popover/internal/anchored';

jest.mock('../../internal/nativeDriver', () => ({
  ...jest.requireActual('../../internal/nativeDriver'),
  USE_NATIVE_DRIVER: false,
}));

const mounted: ReactTestRenderer[] = [];
let recording: RecordingPlatform;
let restoreVersion: (() => void) | undefined;
function onIOS(version: string): void {
  restoreVersion?.();
  const os = jest.replaceProperty(Platform, 'OS', 'ios');
  const original = Object.getOwnPropertyDescriptor(Platform, 'Version');
  Object.defineProperty(Platform, 'Version', {
    configurable: true,
    get: () => version,
  });
  restoreVersion = () => {
    os.restore();
    if (original) {
      Object.defineProperty(Platform, 'Version', original);
    }
  };
}
function mount(
  node: React.ReactElement,
  provider?: React.ComponentType<{children: React.ReactNode}>,
): ReactTestRenderer {
  const Wrap =
    provider ??
    (recording.Provider as React.ComponentType<{children: React.ReactNode}>);
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(themedElement(<Wrap>{node}</Wrap>));
  });
  mounted.push(tree);
  return tree;
}
beforeEach(() => {
  recording = createRecordingPlatform();
  onIOS('26.2');
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  recording.restore();
  restoreVersion?.();
  restoreVersion = undefined;
  jest.restoreAllMocks();
});
const noop = () => undefined;

/**
 * The overlay backdrops' platform material views in a tree (`<surface>-material`; other glass in a surface, such as the
 * sheet's glass close button, is not the surface's fill).
 */
const glass = (
  tree: ReactTestRenderer,
  backdrop?: string,
): ReactTestInstance[] =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_MATERIAL &&
      (backdrop === undefined
        ? /-material$/.test(String(node.props.testID ?? ''))
        : node.props.testID === backdrop),
  );
/** Lets the provider's asynchronous system-setting reads land (Reduce Transparency, Increase Contrast). */
const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i++) {
      await Promise.resolve();
    }
  });
const fillOf = (node: ReactTestInstance) =>
  StyleSheet.flatten(node.props.style)?.backgroundColor;

/** The six surfaces, each mounted open with its surface's testID. */
const SURFACES: ReadonlyArray<{
  name: string;
  mount: () => ReactTestRenderer;
  surface: string;
  backdrop: string;
}> = [
  {
    name: 'BottomSheet (default capped height: a medium detent)',
    mount: () =>
      mount(
        <BottomSheet id="s" label="Filters" isOpen onOpenChange={noop}>
          <Text>Body</Text>
        </BottomSheet>,
      ),
    surface: 's',
    backdrop: 's-material',
  },
  {
    name: 'Dialog',
    mount: () =>
      mount(
        <Dialog id="d" isOpen onOpenChange={noop}>
          <Text>Body</Text>
        </Dialog>,
      ),
    surface: 'd',
    backdrop: 'd-material',
  },
  {
    name: 'AlertDialog',
    mount: () =>
      mount(
        <AlertDialog
          id="a"
          isOpen
          onOpenChange={noop}
          onAction={noop}
          title="Delete item?"
          description="Gone for good."
          actionLabel="Delete"
        />,
      ),
    surface: 'a',
    backdrop: 'a-material',
  },
];

describe('iOS 26+, platform on: the platform glass behind each overlay surface', () => {
  it.each(SURFACES.map(s => [s.name, s] as const))(
    '%s: one glass view (regular glass, the page mode), the surface fill transparent',
    (_name, s) => {
      const tree = s.mount();
      const views = glass(tree, s.backdrop);
      expect(views).toHaveLength(1);
      expect(views[0]!.props).toMatchObject({
        variant: 'glass',
        intensity: 'regular',
        colorScheme: 'light',
        pointerEvents: 'none',
      });
      const surface =
        tree.root.findAll(
          node =>
            typeof node.type === 'string' && node.props.testID === s.surface,
        )[0] ?? findByTestID(tree.root, s.surface);
      expect(fillOf(surface)).toBe('transparent');
    },
  );

  it('the glass is a leaf MaterialView, never inside a glass container (no blend or seam with another glass surface)', () => {
    for (const s of SURFACES) {
      const tree = s.mount();
      for (
        let node: ReactTestInstance | null = glass(tree, s.backdrop)[0]!;
        node;
        node = node.parent
      ) {
        expect(
          (node.type as {displayName?: string}).displayName ?? '',
        ).not.toMatch(/GlassContainer/);
      }
      act(() => tree.unmount());
    }
  });

  it('Increase Contrast keeps a hairline edge on the glass surface', async () => {
    fakeAccessibilityInfo.set('increaseContrast', true);
    const tree = SURFACES[0]!.mount();
    await settle();
    const surface = findByTestID(tree.root, SURFACES[0]!.surface);
    expect(StyleSheet.flatten(surface.props.style)).toMatchObject({
      backgroundColor: 'transparent',
      borderWidth: StyleSheet.hairlineWidth,
    });
  });
});

describe('opaque, exactly the token fill', () => {
  /** Each surface's fill with glass off (the baseline every case below must match). */
  async function opaqueFills(): Promise<Record<string, unknown>> {
    const fills: Record<string, unknown> = {};
    for (const s of SURFACES) {
      const tree = s.mount();
      await settle();
      expect(glass(tree, s.backdrop)).toHaveLength(0);
      const surface =
        tree.root.findAll(
          node =>
            typeof node.type === 'string' && node.props.testID === s.surface,
        )[0] ?? findByTestID(tree.root, s.surface);
      fills[s.name] = fillOf(surface);
      expect(fills[s.name]).not.toBe('transparent');
      act(() => tree.unmount());
    }
    return fills;
  }

  it(`below iOS ${OVERLAY_GLASS_MIN_IOS}`, async () => {
    onIOS('18.6');
    await opaqueFills();
  });

  it('on Android', async () => {
    restoreVersion?.();
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    restoreVersion = () => os.restore();
    await opaqueFills();
  });

  it('under Reduce Transparency', async () => {
    fakeAccessibilityInfo.set('reduceTransparency', true);
    await opaqueFills();
  });

  it('without the MaterialView in the binary', async () => {
    recording.available.material = false;
    await opaqueFills();
  });

  it('with the platform off, and with an explicit surfaceMaterial="opaque" (the app opt-out)', () => {
    for (const props of [
      {isPlatformEnabled: false},
      {surfaceMaterial: 'opaque' as const},
    ]) {
      const Provider = ({children}: {children: React.ReactNode}) => (
        <recording.Provider>
          <AstryxCapabilitiesProvider {...props}>
            {children}
          </AstryxCapabilitiesProvider>
        </recording.Provider>
      );
      const tree = mount(
        <Dialog id="d" isOpen onOpenChange={noop}>
          <Text>Body</Text>
        </Dialog>,
        Provider,
      );
      expect(glass(tree, 'd-material')).toHaveLength(0);
      expect(fillOf(findByTestID(tree.root, 'd'))).not.toBe('transparent');
    }
  });

  it('BottomSheet only at the large detent (a tall sheet at its top stop: UIKit large detent), Dialog fullscreen, inline previews', () => {
    const sheet = mount(
      <BottomSheet
        id="t"
        label="Filters"
        isOpen
        onOpenChange={noop}
        height="tall"
        snapPoints={[0.4]}
        detentIndex={0}>
        <Text>Body</Text>
      </BottomSheet>,
    );
    expect(glass(sheet, 't-material')).toHaveLength(0);
    expect(queryByTestID(sheet.root, 't-skirt')).not.toBeNull();
    // A tall sheet below its top stop, and the default (capped, one stop: a medium detent), are glass.
    expect(
      glass(
        mount(
          <BottomSheet
            id="tb"
            label="Filters"
            isOpen
            onOpenChange={noop}
            height="tall"
            snapPoints={[0.4]}
            detentIndex={1}>
            <Text>Body</Text>
          </BottomSheet>,
        ),
        'tb-material',
      ),
    ).toHaveLength(1);
    expect(
      glass(
        mount(
          <BottomSheet id="cd" label="Filters" isOpen onOpenChange={noop}>
            <Text>Body</Text>
          </BottomSheet>,
        ),
        'cd-material',
      ),
    ).toHaveLength(1);
    const hug = mount(
      <BottomSheet
        id="h"
        label="Filters"
        isOpen
        onOpenChange={noop}
        height="hug">
        <Text>Body</Text>
      </BottomSheet>,
    );
    expect(glass(hug, 'h-material')).toHaveLength(1);
    expect(queryByTestID(hug.root, 'h-skirt')).toBeNull();
    // A hug sheet measured at the large detent's height (its content fills the screen) is opaque; a short one stays glass.
    const panel = (tree: ReactTestRenderer, id: string) =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.testID === id &&
          typeof node.props.onLayout === 'function',
      )[0]!;
    act(() =>
      panel(hug, 'h').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 200}},
      }),
    );
    expect(glass(hug, 'h-material')).toHaveLength(1);
    act(() =>
      panel(hug, 'h').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 5000}},
      }),
    );
    // The opaque surface fades in over the glass; once it has, the glass goes.
    act(() => jest.runAllTimers());
    expect(glass(hug, 'h-material')).toHaveLength(0);
    // Opaque again, so the skirt is back (it is off only on glass).
    expect(queryByTestID(hug.root, 'h-skirt')).not.toBeNull();
    expect(
      glass(
        mount(
          <Dialog id="f" isOpen onOpenChange={noop} variant="fullscreen">
            <Text>Body</Text>
          </Dialog>,
        ),
        'f-material',
      ),
    ).toHaveLength(0);
    expect(
      glass(
        mount(
          <Dialog id="n" isOpen onOpenChange={noop} isInline>
            <Text>Body</Text>
          </Dialog>,
        ),
        'n-material',
      ),
    ).toHaveLength(0);
    expect(
      glass(
        mount(
          <AlertDialog
            id="l"
            isOpen
            isInline
            onOpenChange={noop}
            onAction={noop}
            title="Delete item?"
            description="Gone for good."
            actionLabel="Delete"
          />,
        ),
        'l-material',
      ),
    ).toHaveLength(0);
  });

  it('Tooltip is deliberately excluded (iPhone UIKit has no tooltip; glass would change its inverse colours)', () => {
    const tree = mount(
      <Tooltip content="Saved" isOpen>
        <Button label="Save" />
      </Tooltip>,
    );
    expect(glass(tree)).toHaveLength(0);
  });
});

describe('BottomSheet: a change of paint at settle cross-fades (the opaque surface over the glass; the glass never fades)', () => {
  const cover = (tree: ReactTestRenderer, id: string) =>
    queryByTestID(tree.root, `${id}-opaque-cover`);
  const coverOpacity = (tree: ReactTestRenderer, id: string) =>
    StyleSheet.flatten(cover(tree, id)!.props.style).opacity as number;
  const tallAt = (
    detentIndex: number,
    extra: Partial<React.ComponentProps<typeof BottomSheet>> = {},
  ) => (
    <BottomSheet
      id="x"
      label="Filters"
      isOpen
      onOpenChange={noop}
      height="tall"
      snapPoints={[0.4]}
      detentIndex={detentIndex}
      {...extra}>
      <Text>Body</Text>
    </BottomSheet>
  );

  it('iOS dark: the cover is the settled opaque panel’s own colour (the elevated surface), so the fade never shows a second colour', () => {
    const darkMount = (node: React.ReactElement) => {
      let tree!: ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          themedElement(<recording.Provider>{node}</recording.Provider>, {
            mode: 'dark',
          }),
        );
      });
      mounted.push(tree);
      act(() => jest.runAllTimers());
      return tree;
    };
    const panelColour = (tree: ReactTestRenderer) =>
      StyleSheet.flatten(
        tree.root.findAll(
          node => typeof node.type === 'string' && node.props.testID === 'x',
        )[0]!.props.style,
      ).backgroundColor;
    const settledOpaque = panelColour(darkMount(tallAt(0)));
    expect(settledOpaque).toBeDefined();
    // The elevated colour is in play (not the plain dark surface token), so the equality below is the one that matters.
    expect(settledOpaque).not.toBe(neutralTheme.dark.color.backgroundSurface);
    const lower = darkMount(tallAt(1));
    expect(
      StyleSheet.flatten(cover(lower, 'x')!.props.style).backgroundColor,
    ).toBe(settledOpaque);
  });

  it('settled at a stop the paint is the resting one: opaque at the large detent (no glass, no cover), glass below it (no cover over it)', () => {
    const top = mount(tallAt(0));
    act(() => jest.runAllTimers());
    expect(glass(top, 'x-material')).toHaveLength(0);
    expect(cover(top, 'x')).toBeNull();
    const lower = mount(tallAt(1));
    act(() => jest.runAllTimers());
    expect(glass(lower, 'x-material')).toHaveLength(1);
    expect(coverOpacity(lower, 'x')).toBe(0);
  });

  it('to the large detent: the glass stays while the opaque surface fades in over it, then goes; back below: the glass returns under a full cover that fades out', () => {
    const tree = mount(tallAt(1));
    act(() => jest.runAllTimers());
    act(() =>
      tree.update(
        themedElement(<recording.Provider>{tallAt(0)}</recording.Provider>),
      ),
    );
    // Mid-fade: the glass is still there at full opacity, under the cover.
    act(() => jest.advanceTimersByTime(16));
    expect(glass(tree, 'x-material')).toHaveLength(1);
    expect(glass(tree, 'x-material')[0]!.props.style?.opacity ?? 1).toBe(1);
    expect(coverOpacity(tree, 'x')).toBeGreaterThan(0);
    act(() => jest.runAllTimers());
    expect(glass(tree, 'x-material')).toHaveLength(0);
    expect(cover(tree, 'x')).toBeNull();
    act(() =>
      tree.update(
        themedElement(<recording.Provider>{tallAt(1)}</recording.Provider>),
      ),
    );
    expect(glass(tree, 'x-material')).toHaveLength(1);
    expect(coverOpacity(tree, 'x')).toBe(1);
    act(() => jest.runAllTimers());
    expect(coverOpacity(tree, 'x')).toBe(0);
  });

  it('Reduce Motion swaps at once (no fade)', () => {
    const tree = mount(tallAt(1));
    act(() => jest.runAllTimers());
    // The setting changes after mount, so the provider hears it (its initial read is an unresolved promise in a
    // synchronous test, which left Reduce Motion off and the fade running).
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    act(() =>
      tree.update(
        themedElement(<recording.Provider>{tallAt(0)}</recording.Provider>),
      ),
    );
    act(() => jest.advanceTimersByTime(1));
    expect(glass(tree, 'x-material')).toHaveLength(0);
    act(() => fakeAccessibilityInfo.reset());
  });

  it('without glass (Android) no cover is drawn: the sheet is opaque', () => {
    restoreVersion?.();
    restoreVersion = undefined;
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const tree = mount(tallAt(1));
    act(() => jest.runAllTimers());
    expect(glass(tree, 'x-material')).toHaveLength(0);
    expect(cover(tree, 'x')).toBeNull();
    os.restore();
  });
});

describe("no glass edge to edge with the app's bottom chrome (a glass tab bar: UIKit draws a rim highlight along the seam)", () => {
  /** The app reports a tab bar of `bar` dp over the bottom edge (InsetsProvider `chrome.bottom`). */
  const withChrome = (bar: number) =>
    function Chrome({children}: {children: React.ReactNode}) {
      return (
        <recording.Provider>
          <InsetsProvider
            insets={{top: 0, right: 0, bottom: 34, left: 0}}
            chrome={{bottom: bar}}>
            <LayerProvider>{children}</LayerProvider>
          </InsetsProvider>
        </recording.Provider>
      );
    };

  it('a no-scrim BottomSheet over reported bottom chrome stays opaque; a modal (scrim) sheet over the same chrome is glass', () => {
    const noScrim = mount(
      <BottomSheet
        id="ns"
        label="Filters"
        isOpen
        hasScrim={false}
        onOpenChange={noop}
        height="hug">
        <Text>Body</Text>
      </BottomSheet>,
      withChrome(49),
    );
    expect(glass(noScrim, 'ns-material')).toHaveLength(0);
    const modal = mount(
      <BottomSheet
        id="ms"
        label="Filters"
        isOpen
        onOpenChange={noop}
        height="hug">
        <Text>Body</Text>
      </BottomSheet>,
      withChrome(49),
    );
    expect(glass(modal, 'ms-material')).toHaveLength(1);
  });

  it("a ROOT-level no-scrim BottomSheet (beside the navigator) reads its LayerProvider's merged chrome: a reported tab bar keeps it opaque", () => {
    const bars = {top: 0, right: 0, bottom: 49, left: 0};
    const Root = ({children}: {children: React.ReactNode}) => (
      <recording.Provider>
        <LayerChromeContext.Provider
          value={{
            chrome: bars,
            current: () => bars,
            watch: () => () => undefined,
          }}>
          {children}
        </LayerChromeContext.Provider>
      </recording.Provider>
    );
    const onBar = mount(
      <BottomSheet
        id="rs"
        label="Filters"
        isOpen
        hasScrim={false}
        onOpenChange={noop}
        height="hug">
        <Text>Body</Text>
      </BottomSheet>,
      Root,
    );
    expect(glass(onBar, 'rs-material')).toHaveLength(0);
    const none = {top: 0, right: 0, bottom: 0, left: 0};
    const Free = ({children}: {children: React.ReactNode}) => (
      <recording.Provider>
        <LayerChromeContext.Provider
          value={{
            chrome: none,
            current: () => none,
            watch: () => () => undefined,
          }}>
          {children}
        </LayerChromeContext.Provider>
      </recording.Provider>
    );
    expect(
      glass(
        mount(
          <BottomSheet
            id="rf"
            label="Filters"
            isOpen
            hasScrim={false}
            onOpenChange={noop}
            height="hug">
            <Text>Body</Text>
          </BottomSheet>,
          Free,
        ),
        'rf-material',
      ),
    ).toHaveLength(1);
  });
});

describe('legibility (device capture): the popover, the drawn menus and the Selector picker stay opaque', () => {
  const openPopover = (options: {mode?: 'light' | 'dark'}) => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        themedElement(
          <recording.Provider>
            <Popover id="p" label="Files" isOpen content={<Text>Inside</Text>}>
              <Button label="Open" />
            </Popover>
          </recording.Provider>,
          options,
        ),
      );
    });
    mounted.push(tree);
    return tree;
  };
  it.each([['light'], ['dark']] as const)(
    'Popover on iOS 26+ (%s): no glass, its own opaque fill',
    mode => {
      const tree = openPopover({mode});
      expect(glass(tree, 'p-surface-material')).toHaveLength(0);
      const fill = fillOf(findByTestID(tree.root, 'p-surface'));
      expect(fill).not.toBe('transparent');
      expect(fill).toBeDefined();
    },
  );
  it('Popover under Increase Contrast: still opaque', async () => {
    fakeAccessibilityInfo.set('increaseContrast', true);
    const tree = openPopover({});
    await settle();
    expect(glass(tree, 'p-surface-material')).toHaveLength(0);
    expect(fillOf(findByTestID(tree.root, 'p-surface'))).not.toBe(
      'transparent',
    );
  });
  const openMenu = (textScale: number) => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        themedElement(
          <recording.Provider>
            <DropdownMenu
              id="m"
              button={{label: 'Actions'}}
              items={[{label: 'Edit'}, {label: 'Delete'}]}
            />
          </recording.Provider>,
          {textScale},
        ),
      );
    });
    mounted.push(tree);
    press(findByTestID(tree.root, 'm'));
    return tree;
  };
  it.each([[1], [STACK_AT_TEXT_SCALE]])(
    'drawn menu (and ContextMenu: the same MenuSurface) at %s× text: no glass, its own opaque fill',
    textScale => {
      const tree = openMenu(textScale);
      expect(glass(tree, 'm-menu-surface-material')).toHaveLength(0);
      expect(fillOf(findByTestID(tree.root, 'm-menu-surface'))).not.toBe(
        'transparent',
      );
    },
  );
  it("the Selector's picker (its anchored floating surface): no glass at the default or the accessibility text sizes", () => {
    // Opened as the Selector's own tests open it: the control box measured in the window (a 300 pt wide box), tapped,
    // then laid out, so the picker places its floating surface under the box.
    const openPicker = (textScale: number) => {
      let tree!: ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          themedElement(
            <recording.Provider>
              <LayerProvider>
                <Selector
                  id="sel"
                  label="Fruit"
                  options={[
                    {value: 'apple', label: 'Apple'},
                    {value: 'pear', label: 'Pear'},
                  ]}
                  onChange={noop}
                />
              </LayerProvider>
            </recording.Provider>,
            {textScale},
          ),
        );
      });
      mounted.push(tree);
      const trigger = findByTestID(tree.root, 'sel');
      let box: ReactTestInstance | null = null;
      for (let node = trigger.parent; node; node = node.parent) {
        if (
          typeof node.type !== 'string' &&
          'onLongPress' in node.props &&
          'hitSlop' in node.props
        ) {
          box = node;
          break;
        }
      }
      let painted: ReactTestInstance | null = null;
      for (let node = trigger.parent; node; node = node.parent) {
        if (
          typeof node.type === 'string' &&
          node.props.accessible === false &&
          node.props.focusable === false
        ) {
          painted = node;
          break;
        }
      }
      expect(box).not.toBeNull();
      expect(painted).not.toBeNull();
      (
        (painted!.parent as ReactTestInstance).instance as {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => void;
        }
      ).measureInWindow = cb => cb(16, 200, 300, 44);
      act(() => box!.props.onPress?.());
      act(() =>
        box!.props.onLayout?.({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        }),
      );
      return tree;
    };
    const surfaceOf = (tree: ReactTestRenderer) =>
      tree.root.findAll(
        node =>
          node.type === FloatingSurface && node.props.testID === 'sel-panel',
      )[0];
    for (const textScale of [1, STACK_AT_TEXT_SCALE]) {
      const tree = openPicker(textScale);
      const surface = surfaceOf(tree);
      expect(surface).toBeDefined();
      expect(surface!.props.material).not.toBe(true);
      expect(glass(tree, 'sel-panel-material')).toHaveLength(0);
    }
  });
  it('dialog, alert and sheet keep their glass (unchanged)', () => {
    expect(
      glass(
        mount(
          <Dialog id="dk" isOpen onOpenChange={noop}>
            <Text>Body</Text>
          </Dialog>,
        ),
        'dk-material',
      ),
    ).toHaveLength(1);
    expect(
      glass(
        mount(
          <AlertDialog
            id="ak"
            isOpen
            onOpenChange={noop}
            onAction={noop}
            title="Delete item?"
            description="Gone for good."
            actionLabel="Delete"
          />,
        ),
        'ak-material',
      ),
    ).toHaveLength(1);
    expect(
      glass(
        mount(
          <BottomSheet id="sk" label="Filters" isOpen onOpenChange={noop}>
            <Text>Body</Text>
          </BottomSheet>,
        ),
        'sk-material',
      ),
    ).toHaveLength(1);
  });
});
