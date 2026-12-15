// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Known gap 40.8: inside a form-sheet modal route with its own native stack (an opaque bar) and its own
 * LayerProvider (a presented sheet covers the root's), the sheet's toasts and popovers stay below the SHEET's bar.
 * The sheet's screens report their bars to the sheet's LayerProvider (the nearest one inside the modal), never to the
 * root's under the sheet, and the bar's window band is clipped against where the sheet's layer host sits in the window.
 * A natively presented modal route hosts its own layers (popovers, menus, toasts raised inside it draw above it), and
 * while a modal route or a modal sheet is up, a toast raised on the covered page shows in the topmost layer (announced,
 * never taking VoiceOver focus); it goes back to the page's layer when the surface closes.
 * Render-model facts (positions the views set), not what a device draws; the cloud probe is `nat-open-sheet`.
 * Layer hosts in the probe tree: the root's, the native modal route's own and the app's inside the sheet (without
 * NativePresentationProvider the route falls back to the drawn BottomSheet, whose window hosts its own instead).
 */
import React from 'react';
import {Dimensions, Platform, StyleSheet, Text} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  mockNavigationHosts,
  mockPresentationHost,
} from '../../platform/src/testing';
import type {
  NavigationHostsMock,
  PresentationHostMock,
} from '../../platform/src/testing';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, themedElement} from '../../test/render';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Button} from '../Button/Button';
import {
  overlapsNativeBar,
  useLayerFrame,
  type LayerFrame,
} from '../Layer/internal/context';
import {LayerProvider, useLayer} from '../Layer/LayerProvider';
import {SafeAreaInsetsContext} from '../../platform/src/safeArea/index';
import {NativePresentationProvider} from '../platform/hosts/NativePresentationProvider';
import {InsetsProvider} from '../platform/insets';
import type {Insets4} from '../platform/insets';
import {Popover} from '../Popover/Popover';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Toast} from '../Toast/Toast';
import {useScreenInsets} from './core/insets';
import {CENTRED_SHEET, presentedInsets} from './stack/modals';
import {NavigationRoot, createNavigationRef, createTabs} from './index';
import {createStack} from './stack/createStack';
import type {NavigatorState} from './router/types';

const WINDOW: Insets4 = {top: 47, right: 0, bottom: 34, left: 0};
const GUTTER = neutralTheme.light.space.s4;
/** The sheet's layer host in the window (the cloud capture's sheet), and its bar's bottom edge (window y). */
const SHEET_TOP = 366;
const SHEET_HEIGHT = 844 - SHEET_TOP;
const SHEET_BAR_BOTTOM = 420;

type Root = {Home: undefined; Sheet: undefined};
type SheetPages = {SheetHome: undefined};
const RootStack = createStack<Root>();
const SheetStack = createStack<SheetPages>();

/** The frame of the layer each probe is presented in, by name. */
const frames = new Map<string, LayerFrame | null>();
function FrameProbe({name}: {name: string}) {
  frames.set(name, useLayerFrame());
  return null;
}
function PresentProbe({name}: {name: string}) {
  const layer = useLayer();
  React.useEffect(() => {
    layer.present(`probe:${name}`, () => <FrameProbe name={name} />);
  });
  return null;
}

function Home() {
  return (
    <>
      <PresentProbe name="root" />
      <Text>Home</Text>
    </>
  );
}
function SheetHome() {
  return (
    <>
      <PresentProbe name="sheet" />
      <Toast
        id="sheet-toast"
        body="Saved"
        onDismiss={() => undefined}
        isAutoHide={false}
      />
    </>
  );
}
/** The probe's sheet (NatStackDevApp SheetRoute): its own LayerProvider over its own stack with an opaque bar. */
function SheetRoute() {
  return (
    <LayerProvider toast={{position: 'topEnd'}}>
      <SheetStack.Navigator render="system">
        <SheetStack.Screen
          name="SheetHome"
          component={SheetHome}
          options={{
            title: 'Sheet',
            headerStyle: {backgroundColor: '#ffd60a'},
          }}
        />
      </SheetStack.Navigator>
    </LayerProvider>
  );
}

const original = Platform.OS;
const setOS = (os: string) =>
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});

let hosts: NavigationHostsMock;
let presentation: PresentationHostMock;
const mounted: ReactTestRenderer[] = [];
beforeEach(() => {
  setOS('ios');
  frames.clear();
  hosts = mockNavigationHosts();
  presentation = mockPresentationHost();
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  presentation.restore();
  hosts.restore();
  setOS(original);
});

function mountApp() {
  const ref = createNavigationRef<Root>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NativePresentationProvider>
          <InsetsProvider insets={WINDOW}>
            <LayerProvider>
              <NavigationRoot ref={ref}>
                <RootStack.Navigator render="system">
                  <RootStack.Screen name="Home" component={Home} />
                  <RootStack.Screen
                    name="Sheet"
                    component={SheetRoute}
                    options={{presentation: 'formSheet', headerShown: false}}
                  />
                </RootStack.Navigator>
              </NavigationRoot>
            </LayerProvider>
          </InsetsProvider>
        </NativePresentationProvider>,
      ),
    );
  });
  mounted.push(tree!);
  return {tree: tree!, ref};
}

/** The layer hosts (host components with an onLayout), outermost first. */
function layerHosts(tree: ReactTestRenderer): ReactTestInstance[] {
  return tree.root.findAll(
    node =>
      node.props.testID === 'astryx-layer-host' &&
      typeof node.props.onLayout === 'function' &&
      typeof node.type === 'string',
  );
}

/** The layer host the sheet's toast region renders in (the app's LayerProvider inside the sheet). */
function sheetLayerHost(tree: ReactTestRenderer): ReactTestInstance {
  const region = tree.root.findAll(
    node =>
      node.props.testID === 'astryx-toast-region' &&
      typeof node.type === 'string',
  )[0]!;
  let at: ReactTestInstance | null = region.parent;
  while (
    at &&
    !(at.props.testID === 'astryx-layer-host' && typeof at.type === 'string')
  ) {
    at = at.parent;
  }
  return at!;
}

/** Lays the sheet's layer host out where the sheet sits in the window (RN's Jest mocks never call measureInWindow back). */
function placeSheetHost(tree: ReactTestRenderer): void {
  const host = sheetLayerHost(tree);
  const owner = (host.instance ? host : host.parent) as ReactTestInstance;
  (
    owner.instance as {
      measureInWindow: (
        callback: (x: number, y: number, width: number, height: number) => void,
      ) => void;
    }
  ).measureInWindow = callback => callback(0, SHEET_TOP, 390, SHEET_HEIGHT);
  act(() =>
    (host.props as {onLayout: (event: unknown) => void}).onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: SHEET_HEIGHT}},
    }),
  );
}

function sheetScreenKey(
  ref: ReturnType<typeof createNavigationRef<Root>>,
): string {
  const sheet = ref
    .getRootState()!
    .routes.find(route => route.name === 'Sheet')!;
  return (sheet.state as NavigatorState).routes[0]!.key;
}

describe('a form sheet with its own bar and LayerProvider (iOS)', () => {
  it("the sheet's layers clear the sheet's bar once its host reports the bar's bottom; the toast and the clear area agree", () => {
    const {tree, ref} = mountApp();
    act(() => ref.navigate('Sheet'));
    // The sheet's layers render inside the presented sheet (the presentation host's content).
    expect(insidePresentation(sheetLayerHost(tree))).toBe(true);
    placeSheetHost(tree);
    // The sheet's stack host reports the screen below its opaque bar (content top 0) and the bar's window bottom.
    act(() =>
      hosts.screenInsets(
        sheetScreenKey(ref),
        {top: 0, right: 0, bottom: 0, left: 0},
        {width: 390, height: SHEET_HEIGHT - 54},
        {topBarBottom: SHEET_BAR_BOTTOM},
      ),
    );
    const frame = frames.get('sheet')!;
    expect(frame.window).toMatchObject({y: SHEET_TOP});
    // In the sheet's host coordinates the bar is 0–54: popovers and menus place inside `clear`, from 54 down.
    expect(frame.clear?.y).toBe(SHEET_BAR_BOTTOM - SHEET_TOP);
    // The top toast sits right below the bar (a gutter under it), not under it and not a window band further down.
    const toastRegion = tree.root.findAll(
      node =>
        node.props.testID === 'astryx-toast-region' &&
        typeof node.type === 'string',
    );
    expect(toastRegion).toHaveLength(1);
    expect(flattenedStyle(toastRegion[0]!)).toMatchObject({
      top: SHEET_BAR_BOTTOM - SHEET_TOP + GUTTER,
    });
    // The native bar's band, as the frame reports it, is the sheet's bar: a surface right below it is clear of it.
    expect(
      overlapsNativeBar(
        {
          x: 0,
          y: SHEET_BAR_BOTTOM - SHEET_TOP + GUTTER,
          width: 200,
          height: 40,
        },
        frame,
      ),
    ).toBe(false);
    expect(
      overlapsNativeBar({x: 0, y: 10, width: 200, height: 40}, frame),
    ).toBe(true);
  });

  it("the sheet's screens never report into the root's LayerProvider under the sheet", () => {
    const {tree, ref} = mountApp();
    act(() => ref.navigate('Sheet'));
    placeSheetHost(tree);
    act(() =>
      hosts.screenInsets(
        sheetScreenKey(ref),
        {top: 0, right: 0, bottom: 0, left: 0},
        {width: 390, height: SHEET_HEIGHT - 54},
        {topBarBottom: SHEET_BAR_BOTTOM},
      ),
    );
    const root = frames.get('root')!;
    // The root's frame keeps at most what the root page reports (its own bar), never the sheet's bar band (to 420).
    expect(root.clear?.y ?? root.safe.y).toBeLessThan(SHEET_BAR_BOTTOM - 100);
    expect(root.chrome?.top ?? 0).toBeLessThan(SHEET_BAR_BOTTOM - 100);
  });
});

/** Whether `node` sits inside the natively presented modal's content (the presentation host's view). */
function insidePresentation(node: ReactTestInstance): boolean {
  for (let at: ReactTestInstance | null = node; at; at = at.parent) {
    if (
      typeof at.props.testID === 'string' &&
      at.props.testID.startsWith('astryx-presentation-host:')
    ) {
      return true;
    }
  }
  return false;
}
function hostNode(
  tree: ReactTestRenderer,
  id: string,
): ReactTestInstance | undefined {
  return tree.root.findAll(
    node => node.props.testID === id && typeof node.type === 'string',
  )[0];
}

type Plain = {Page: undefined; Modal: undefined};
function ModalPlaceholder() {
  return <Text>Modal</Text>;
}
const PlainStack = createStack<Plain>();
function mountPlain(page: React.ComponentType, modal: React.ComponentType) {
  const ref = createNavigationRef<Plain>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NativePresentationProvider>
          <InsetsProvider insets={WINDOW}>
            <LayerProvider>
              <NavigationRoot ref={ref}>
                <PlainStack.Navigator render="system">
                  <PlainStack.Screen name="Page" component={page} />
                  <PlainStack.Screen
                    name="Modal"
                    component={modal}
                    options={{presentation: 'modal'}}
                  />
                </PlainStack.Navigator>
              </NavigationRoot>
            </LayerProvider>
          </InsetsProvider>
        </NativePresentationProvider>,
      ),
    );
  });
  mounted.push(tree!);
  return {tree: tree!, ref};
}

describe('a natively presented modal route hosts its own layers', () => {
  it("a popover and a toast raised inside the route render in the route's layer, above the modal (reachable by VoiceOver there)", () => {
    function ModalContent() {
      return (
        <>
          <Popover id="p" label="Details" isOpen content={<Text>Inside</Text>}>
            <Button label="More" variant="secondary" />
          </Popover>
          <Toast
            id="modal-toast"
            body="Copied"
            onDismiss={() => undefined}
            isAutoHide={false}
          />
        </>
      );
    }
    const {tree, ref} = mountPlain(() => <Text>Page</Text>, ModalContent);
    act(() => ref.navigate('Modal'));
    // The popover measures its trigger in the window, then its surface lays out (RN's Jest mocks never call back).
    const wrapper = hostNode(tree, 'p')!;
    const owner = (
      wrapper.instance ? wrapper : wrapper.parent
    ) as ReactTestInstance;
    (
      owner.instance as {
        measureInWindow: (
          callback: (
            x: number,
            y: number,
            width: number,
            height: number,
          ) => void,
        ) => void;
      }
    ).measureInWindow = callback => callback(40, 200, 80, 44);
    act(() =>
      (wrapper.props as {onLayout: (event: unknown) => void}).onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 80, height: 44}},
      }),
    );
    const surface = hostNode(tree, 'p-surface');
    expect(surface).toBeDefined();
    expect(insidePresentation(surface!)).toBe(true);
    const region = hostNode(tree, 'astryx-toast-region');
    expect(region).toBeDefined();
    expect(insidePresentation(region!)).toBe(true);
    // The layer host the two sit in is the route's own, inside the modal's content.
    const layerHost = layerHosts(tree).find(host => insidePresentation(host));
    expect(layerHost).toBeDefined();
  });

  it("the route's layers do not inherit the covered page's bars (no phantom page bar over a modal without its own)", () => {
    function Page() {
      return (
        <>
          <PresentProbe name="page" />
          <Text>Page</Text>
        </>
      );
    }
    function ModalContent() {
      return <PresentProbe name="modal" />;
    }
    const {ref} = mountPlain(Page, ModalContent);
    // The page reports its system navigation bar to the root's layers.
    expect(frames.get('page')?.chrome?.top ?? 0).toBeGreaterThan(0);
    act(() => ref.navigate('Modal'));
    // Nothing in the modal reports a bar: its layers clear the window's safe area alone.
    const modal = frames.get('modal')!;
    expect(modal.chrome).toBeUndefined();
    expect(modal.clear).toBeUndefined();
  });

  it("a toast raised on the page while the route is up shows in the route's layer, then back on the page; it never takes focus", () => {
    function Page() {
      return (
        <Toast
          id="page-toast"
          body="Saved"
          onDismiss={() => undefined}
          isAutoHide={false}
        />
      );
    }
    const {tree, ref} = mountPlain(Page, () => <Text>Modal</Text>);
    const region = () => hostNode(tree, 'astryx-toast-region');
    expect(region()).toBeDefined();
    expect(insidePresentation(region()!)).toBe(false);
    const focusedBefore = fakeAccessibilityInfo.focused.length;
    act(() => ref.navigate('Modal'));
    expect(
      tree.root.findAll(
        node =>
          node.props.testID === 'astryx-toast-region' &&
          typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    expect(insidePresentation(region()!)).toBe(true);
    act(() => ref.goBack());
    expect(region()).toBeDefined();
    expect(insidePresentation(region()!)).toBe(false);
    expect(fakeAccessibilityInfo.focused.length).toBe(focusedBefore);
  });

  it("a toast raised on the page while a modal BottomSheet is open shows in the sheet's own layer", () => {
    function Page() {
      return (
        <>
          <Toast
            id="page-toast"
            body="Saved"
            onDismiss={() => undefined}
            isAutoHide={false}
          />
          <BottomSheet
            id="bs"
            isOpen
            label="Filters"
            onOpenChange={() => undefined}>
            <Text>Filters</Text>
          </BottomSheet>
        </>
      );
    }
    // The native sheet (the presentation host, as in an app): it hosts its own LayerProvider inside the sheet (bs-host).
    const {tree} = mountPlain(Page, ModalPlaceholder);
    const regions = tree.root.findAll(
      node =>
        node.props.testID === 'astryx-toast-region' &&
        typeof node.type === 'string',
    );
    expect(regions).toHaveLength(1);
    let inSheet = false;
    for (let at: ReactTestInstance | null = regions[0]!; at; at = at.parent) {
      if (at.props.testID === 'bs-host') {
        inSheet = true;
      }
    }
    expect(inSheet).toBe(true);
  });
});

describe('a page toast under a DRAWN modal BottomSheet (no presentation host: Android, apps without the native host)', () => {
  it('the drawn sheet mounts its window (content and its own layer), and the page toast shows in that layer', () => {
    function Page() {
      return (
        <>
          <Toast
            id="page-toast"
            body="Saved"
            onDismiss={() => undefined}
            isAutoHide={false}
          />
          <BottomSheet
            id="bs"
            isOpen
            label="Filters"
            onOpenChange={() => undefined}>
            <Text>Filters</Text>
          </BottomSheet>
        </>
      );
    }
    // No NativePresentationProvider: the library's drawn sheet presents (its own Modal window hosting a LayerProvider).
    // (Under NativePresentationProvider with the stand-in host restored the sheet's content never mounts, so the toast
    // would have no sheet layer to go to; this checks the drawn window mounts first.)
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <InsetsProvider insets={WINDOW}>
            <LayerProvider>
              <Page />
            </LayerProvider>
          </InsetsProvider>,
        ),
      );
    });
    mounted.push(tree!);
    // The drawn window and its content are mounted.
    expect(
      tree!.root.findAll(
        node =>
          node.props.testID === 'bs-modal' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    const regions = tree!.root.findAll(
      node =>
        node.props.testID === 'astryx-toast-region' &&
        typeof node.type === 'string',
    );
    expect(regions).toHaveLength(1);
    // The region's layer host is the innermost provider's (the sheet window's), whose content is the sheet (bs-modal).
    let host: ReactTestInstance | null = regions[0]!.parent;
    while (
      host &&
      !(
        host.props.testID === 'astryx-layer-host' &&
        typeof host.type === 'string'
      )
    ) {
      host = host.parent;
    }
    // Up past the layer host's own element pair to the provider's root view (which holds the app content and the host).
    let hostTop: ReactTestInstance = host!;
    while (
      hostTop.parent &&
      hostTop.parent.props.testID === 'astryx-layer-host'
    ) {
      hostTop = hostTop.parent;
    }
    const providerRoot = hostTop.parent!;
    expect(
      providerRoot.findAll(
        node =>
          node.props.testID === 'astryx-layer-host' &&
          typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    expect(
      providerRoot.findAll(node => node.props.testID === 'bs-modal').length,
    ).toBeGreaterThan(0);
  });
});

describe("a presented route's content starts from the presentation's insets, not the presenter's", () => {
  type Pages = {
    Page: undefined;
    PageSheet: undefined;
    FormSheet: undefined;
    FullScreen: undefined;
    OverFullScreen: undefined;
  };
  type TabPages = {Home: undefined; Other: undefined};
  const ModalStack = createStack<Pages>();
  const Tabs = createTabs<TabPages>();
  let read: {top: number; right: number; bottom: number; left: number} | null =
    null;
  function Content() {
    read = useScreenInsets();
    return <Text>content</Text>;
  }
  function PagePlaceholder() {
    return <Text>page</Text>;
  }
  function OtherPlaceholder() {
    return <Text>other</Text>;
  }
  function HomeStack() {
    return (
      <ModalStack.Navigator render="system">
        <ModalStack.Screen
          name="Page"
          component={PagePlaceholder}
          options={{title: 'Page'}}
        />
        <ModalStack.Screen
          name="PageSheet"
          component={Content}
          options={{presentation: 'modal'}}
        />
        <ModalStack.Screen
          name="FormSheet"
          component={Content}
          options={{presentation: 'formSheet'}}
        />
        <ModalStack.Screen
          name="FullScreen"
          component={Content}
          options={{presentation: 'fullScreenModal'}}
        />
        <ModalStack.Screen
          name="OverFullScreen"
          component={Content}
          options={{presentation: 'transparentModal'}}
        />
      </ModalStack.Navigator>
    );
  }
  /** A presenter under a navigation bar inside a system tab (status bar + bar on top, home indicator + tab bar below). */
  function mountTabs(native: boolean) {
    const ref = createNavigationRef<Pages>();
    const app = (
      <InsetsProvider insets={WINDOW}>
        <LayerProvider>
          <NavigationRoot ref={ref}>
            <Tabs.Navigator render="system">
              <Tabs.Screen name="Home" component={HomeStack} />
              <Tabs.Screen name="Other" component={OtherPlaceholder} />
            </Tabs.Navigator>
          </NavigationRoot>
        </LayerProvider>
      </InsetsProvider>
    );
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          native ? (
            <NativePresentationProvider>{app}</NativePresentationProvider>
          ) : (
            app
          ),
        ),
      );
    });
    mounted.push(tree!);
    return ref;
  }
  beforeEach(() => {
    read = null;
  });

  it.each([
    ['PageSheet', {top: 0, right: 0, bottom: WINDOW.bottom, left: 0}],
    ['FormSheet', {top: 0, right: 0, bottom: WINDOW.bottom, left: 0}],
    ['FullScreen', WINDOW],
    ['OverFullScreen', WINDOW],
  ] as const)('native %s: content insets %j', (name, expected) => {
    const ref = mountTabs(true);
    act(() =>
      (
        ref as unknown as {navigate: (screen: string, params?: object) => void}
      ).navigate('Home', {screen: name}),
    );
    expect(read).toEqual(expected);
  });

  it("a sheet takes the window's side and bottom insets only where it reaches (full width: sides and bottom; narrower — iPad centred or floating — none)", () => {
    expect(presentedInsets('formSheet', WINDOW, CENTRED_SHEET)).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(
      presentedInsets('pageSheet', {top: 24, right: 10, bottom: 20, left: 10}),
    ).toEqual({top: 0, right: 10, bottom: 20, left: 10});
    expect(
      presentedInsets(
        'sheet',
        {top: 24, right: 10, bottom: 20, left: 10},
        {left: true, right: true, bottom: false},
      ),
    ).toEqual({top: 0, right: 10, bottom: 0, left: 10});
    expect(presentedInsets('fullScreen', WINDOW, CENTRED_SHEET)).toEqual(
      WINDOW,
    );
    // Laid out narrower than the window (an iPad form sheet, a floating sheet): clear of every window edge.
    const screen = Dimensions.get('window');
    const ref = mountTabs(true);
    act(() =>
      (
        ref as unknown as {navigate: (screen: string, params?: object) => void}
      ).navigate('Home', {screen: 'FormSheet'}),
    );
    const content = mounted[mounted.length - 1]!.root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('astryx-modal-content:') &&
        typeof node.props.onLayout === 'function' &&
        typeof node.type === 'string',
    )[0]!;
    act(() =>
      content.props.onLayout({
        nativeEvent: {
          layout: {x: 0, y: 0, width: screen.width - 90, height: 500},
        },
      }),
    );
    expect(read).toEqual({top: 0, right: 0, bottom: 0, left: 0});
    // Full width again (an iPhone sheet at any detent that reaches the bottom: its height does not matter): the window's bottom.
    act(() =>
      content.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: screen.width, height: 437}},
      }),
    );
    expect(read).toEqual({top: 0, right: 0, bottom: WINDOW.bottom, left: 0});
  });

  it("an app that feeds no insets (only the platform's measured safe area, as AstryxAppRoot by default): the sheet still gets the window bottom", () => {
    const ref = createNavigationRef<Pages>();
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <NativePresentationProvider>
            <SafeAreaInsetsContext.Provider
              value={{top: 62, right: 0, bottom: 34, left: 0}}>
              <LayerProvider>
                <NavigationRoot ref={ref}>
                  <Tabs.Navigator render="system">
                    <Tabs.Screen name="Home" component={HomeStack} />
                    <Tabs.Screen name="Other" component={OtherPlaceholder} />
                  </Tabs.Navigator>
                </NavigationRoot>
              </LayerProvider>
            </SafeAreaInsetsContext.Provider>
          </NativePresentationProvider>,
        ),
      );
    });
    mounted.push(tree!);
    act(() =>
      (
        ref as unknown as {navigate: (screen: string, params?: object) => void}
      ).navigate('Home', {screen: 'PageSheet'}),
    );
    expect(read).toEqual({top: 0, right: 0, bottom: 34, left: 0});
  });

  it('the drawn sheet (no presentation host): content starts at top 0 with no bottom inset — the sheet pads the home indicator once, itself', () => {
    const ref = mountTabs(false);
    act(() =>
      (
        ref as unknown as {navigate: (screen: string, params?: object) => void}
      ).navigate('Home', {screen: 'PageSheet'}),
    );
    expect(read).toEqual({top: 0, right: 0, bottom: 0, left: 0});
    // The drawn sheet's body pads by the window's bottom inset (its padding 0 for a modal route): 1× the indicator. A
    // modal route takes the sheet's fixed body (no ScrollView of the sheet's around it; navigation/stack/modals).
    const tree = mounted[mounted.length - 1]!;
    const page = tree.root.find(
      node =>
        typeof node.type === 'string' &&
        String(node.props.testID ?? '').startsWith('astryx-modal-page:'),
    );
    const bodies: (ViewStyle | undefined)[] = [];
    for (let at = page.parent; at !== null; at = at.parent) {
      if (typeof at.type === 'string') {
        bodies.push(
          StyleSheet.flatten(at.props.style as StyleProp<ViewStyle>) ??
            undefined,
        );
      }
    }
    expect(bodies.some(style => style?.paddingBottom === WINDOW.bottom)).toBe(
      true,
    );
  });
});
