// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The presentation host's JS side: NativePresentationHost maps the library's PresentationHostProps onto the native
 * AstryxPresentationHost props and events; `supports` is true only for the built kind (sheet) where the component is
 * registered; the provider hands the library this host, and a library BottomSheet inside it presents through it. Render-model facts with a mocked native registry; the
 * native behaviour is simulator evidence in the README.
 */
import React from 'react';
import {Modal, Platform, Text, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  isPresentationHostAvailable,
  nativePresentationHost,
} from '../../../platform/src/index';
import type {PresentationHostProps} from '../../../platform/src/index';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {AstryxProvider} from '../../theme/AstryxProvider';
import {y2kTheme} from '../../theme/generated/y2kTheme';
import {usePresentationHost} from '../presentationHost';
import {AstryxNativeProvider} from './NativeHostsProvider';
import {
  NATIVE_PRESENTATION_COMPONENT_NAME,
  NativePresentationHost,
  resetPlatformRegistryForTesting,
} from '../../../platform/src/testing/index';
import {NativePresentationProvider} from './NativePresentationProvider';

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}
const manager = UIManager as {hasViewManagerConfig: (name: string) => boolean};
const originalHasViewManagerConfig = manager.hasViewManagerConfig;
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  manager.hasViewManagerConfig = originalHasViewManagerConfig;
  jest.restoreAllMocks();
  resetPlatformRegistryForTesting();
});

const hosts = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(
    node => String(node.type) === NATIVE_PRESENTATION_COMPONENT_NAME,
  );
function registerNative() {
  // Assigned and restored by hand: the preset's hasViewManagerConfig may already be a mock, whose implementation a
  // spy would change for the rest of the file.
  manager.hasViewManagerConfig = (name: string) =>
    name === NATIVE_PRESENTATION_COMPONENT_NAME;
  resetPlatformRegistryForTesting();
}

const props = (
  overrides: Partial<PresentationHostProps> = {},
): PresentationHostProps => ({
  kind: 'sheet',
  isPresented: true,
  isModal: true,
  canDismiss: true,
  sheet: {
    tallest: 'large',
    heights: [700, 400, 120],
    fitHeight: 0,
    selectedIndex: 0,
  },
  colorScheme: 'light',
  estimatedSize: {width: 390, height: 700},
  onUserDismiss: jest.fn(),
  onDismissed: jest.fn(),
  children: <Text>Body</Text>,
  ...overrides,
});

describe('availability and kinds', () => {
  it('is false in Jest (no native component) and on Android even when something answers for the name', () => {
    expect(isPresentationHostAvailable()).toBe(false);
    expect(nativePresentationHost.supports('sheet')).toBe(false);
    jest.replaceProperty(Platform, 'OS', 'android');
    registerNative();
    expect(isPresentationHostAvailable()).toBe(false);
  });
  it('on iOS with the component registered it supports the sheet kind only (the others are reserved)', () => {
    registerNative();
    expect(isPresentationHostAvailable()).toBe(true);
    expect(nativePresentationHost.supports('sheet')).toBe(true);
    for (const kind of ['popover', 'dialog', 'alert', 'overlay'] as const)
      expect(nativePresentationHost.supports(kind)).toBe(false);
  });
});

describe('NativePresentationHost', () => {
  it('maps PresentationHostProps onto the native props', () => {
    const tree = mount(
      <NativePresentationHost
        {...props({
          testID: 'h',
          sheet: {
            tallest: 'fit',
            heights: [700, 400, 120],
            fitHeight: 320,
            selectedIndex: 1,
          },
          isModal: false,
          canDismiss: false,
          colorScheme: 'dark',
        })}
      />,
    );
    const [native] = hosts(tree);
    expect(native?.props).toMatchObject({
      testID: 'h',
      kind: 'sheet',
      isPresented: true,
      sheetTallest: 'fit',
      sheetHeights: [700, 400, 120],
      sheetFitHeight: 320,
      sheetSelectedIndex: 1,
      sheetGrabber: true,
      sheetScrollExpands: true,
      sheetCornerRadius: -1,
      isModal: false,
      canDismiss: false,
      colorScheme: 'dark',
      estimatedWidth: 390,
      estimatedHeight: 700,
      style: {position: 'absolute'},
    });
    expect(
      native?.findAll(node => node.props.children === 'Body').length,
    ).toBeGreaterThan(0);
  });

  it('sends the appearance as names and a mode (theme name, element radius, accent), never the theme’s other colours', () => {
    const tree = mount(
      <AstryxProvider theme={y2kTheme} mode="dark">
        <NativePresentationHost {...props({colorScheme: 'dark'})} />
        <NativePresentationHost {...props({colorScheme: 'light'})} />
      </AstryxProvider>,
    );
    const [dark, light] = hosts(tree);
    expect(dark!.props.appearance).toEqual({
      colorScheme: 'dark',
      themeName: y2kTheme.name,
      radius: expect.any(Number),
      accent: expect.any(Number),
    });
    expect(light!.props.appearance.colorScheme).toBe('light');
    expect(Object.keys(dark!.props.appearance).sort()).toEqual([
      'accent',
      'colorScheme',
      'radius',
      'themeName',
    ]);
  });

  it('maps the native events onto the callbacks', () => {
    const onPresented = jest.fn();
    const onStopChange = jest.fn();
    const onDismissAttempt = jest.fn();
    const p = props({onPresented, onStopChange, onDismissAttempt});
    const [native] = hosts(mount(<NativePresentationHost {...p} />));
    act(() => native!.props.onPresent({nativeEvent: {}}));
    act(() => native!.props.onDismissAttempt({nativeEvent: {}}));
    act(() => native!.props.onUserDismiss({nativeEvent: {reason: 'swipe'}}));
    act(() => native!.props.onUserDismiss({nativeEvent: {reason: 'unknown'}}));
    act(() => native!.props.onDismissed({nativeEvent: {}}));
    act(() => native!.props.onDetentChange({nativeEvent: {index: 2}}));
    expect(onPresented).toHaveBeenCalledTimes(1);
    expect(onDismissAttempt).toHaveBeenCalledTimes(1);
    expect(p.onUserDismiss).toHaveBeenNthCalledWith(1, {reason: 'swipe'});
    expect(p.onUserDismiss).toHaveBeenNthCalledWith(2, {reason: 'system'});
    expect(p.onDismissed).toHaveBeenCalledTimes(1);
    expect(onStopChange).toHaveBeenCalledWith({index: 2});
  });

  it('a covered sheet (another sheet stacked over it) tells the native view; uncovered by default', () => {
    const [plain] = hosts(
      mount(
        <NativePresentationHost
          {...props({
            sheet: {
              tallest: 'height',
              heights: [500],
              fitHeight: 0,
              selectedIndex: 0,
            },
          })}
        />,
      ),
    );
    expect(plain?.props.sheetCovered).toBe(false);
    const [covered] = hosts(
      mount(
        <NativePresentationHost
          {...props({
            sheet: {
              tallest: 'height',
              heights: [500],
              fitHeight: 0,
              selectedIndex: 0,
              covered: true,
            },
          })}
        />,
      ),
    );
    expect(covered?.props.sheetCovered).toBe(true);
  });

  it('a modal, dismissible sheet keeps the dimming and the swipe', () => {
    const [native] = hosts(mount(<NativePresentationHost {...props()} />));
    expect(native?.props).toMatchObject({
      isModal: true,
      canDismiss: true,
      colorScheme: 'light',
    });
  });
});

describe('NativePresentationProvider', () => {
  it('AstryxNativeProvider hands the library both the presentation host and the gesture-owner frame', () => {
    let seen: unknown = null;
    function Probe() {
      seen = usePresentationHost();
      return null;
    }
    mount(
      <AstryxNativeProvider>
        <Probe />
      </AstryxNativeProvider>,
    );
    expect(seen).toBe(nativePresentationHost);
  });

  it('hands the library this host', () => {
    let seen: unknown = null;
    function Probe() {
      seen = usePresentationHost();
      return null;
    }
    mount(
      <NativePresentationProvider>
        <Probe />
      </NativePresentationProvider>,
    );
    expect(seen).toBe(nativePresentationHost);
  });

  it('a library BottomSheet inside it presents through the native host on iOS (registered), with no drawn Modal', () => {
    registerNative();
    const tree = mount(
      <NativePresentationProvider>
        <BottomSheet
          id="s"
          label="Filters"
          isOpen
          onOpenChange={() => undefined}
          height="tall"
          snapPoints={[0.5]}>
          <Text>Body</Text>
        </BottomSheet>
      </NativePresentationProvider>,
    );
    const [native] = hosts(tree);
    expect(native?.props).toMatchObject({
      kind: 'sheet',
      isPresented: true,
      sheetTallest: 'large',
      isModal: true,
      canDismiss: true,
      testID: 's-host',
    });
    expect((native?.props.sheetHeights as number[]).length).toBe(2);
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
  });

  it('without the native component the same BottomSheet is drawn (a Modal), and no native host renders', () => {
    const tree = mount(
      <NativePresentationProvider>
        <BottomSheet
          id="s"
          label="Filters"
          isOpen
          onOpenChange={() => undefined}>
          <Text>Body</Text>
        </BottomSheet>
      </NativePresentationProvider>,
    );
    expect(hosts(tree)).toHaveLength(0);
    expect(tree.root.findAllByType(Modal).length).toBeGreaterThan(0);
  });
});
