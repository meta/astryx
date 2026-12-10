// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NativeHostsProvider (and its W0 name AstryxNativeProvider): one root provider supplies every seam the platform package
 * fills — the gesture owner frame, the platform preferences, the presentation host and the system menu host — with
 * per-seam overrides (`null` empties a host, `isPlatformEnabled={false}` sends every component to its JavaScript
 * fallback; the deprecated `capabilities={null}` means the same). Under Jest no native piece is registered, so the
 * hosts report unavailable and the library would draw; these tests check what reaches the library's contexts.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {UIManager} from 'react-native';
import {
  nativeActionSheet,
  nativePresentationHost,
} from '../../../platform/src/index';
import {useActionSheetHost} from '../actionSheet';
import {AstryxAppRoot} from '../AppRoot';
import {
  resetCapabilitiesWarning,
  useCapabilities,
} from '../capabilities/context';
import {useOwnerViewComponent} from '../gestureOwnerView';
import {usePresentationHost} from '../presentationHost';
import {useSystemMenuHost} from '../systemMenu';
import {
  AstryxNativeProvider,
  AstryxNativeRoot,
  createAstryxNativeRoot,
  NativeHostsProvider,
} from './NativeHostsProvider';
import {astryxSystemMenuHost} from './systemMenuHost';
import {
  GestureOwnerView,
  resetPlatformRegistryForTesting,
  SYSTEM_MENU_COMPONENT_NAME,
} from '../../../platform/src/testing/index';

afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformRegistryForTesting();
  resetCapabilitiesWarning();
});

interface Seen {
  owner: unknown;
  isPlatformEnabled: boolean;
  isHapticsEnabled: boolean;
  haptics: boolean;
  onHaptic: unknown;
  iconSource: unknown;
  surfaceMaterial: unknown;
  presentation: unknown;
  menu: unknown;
  actionSheet: unknown;
}

function Probe({onSeen}: {onSeen: (seen: Seen) => void}): null {
  const state = useCapabilities();
  onSeen({
    owner: useOwnerViewComponent(),
    isPlatformEnabled: state.isPlatformEnabled,
    isHapticsEnabled: state.isHapticsEnabled,
    haptics: state.haptics,
    onHaptic: state.onHaptic,
    iconSource: state.iconSource,
    surfaceMaterial: state.surfaceMaterial,
    presentation: usePresentationHost(),
    menu: useSystemMenuHost(),
    actionSheet: useActionSheetHost(),
  });
  return null;
}

function render(
  element: (probe: React.ReactElement) => React.ReactElement,
): Seen {
  let seen: Seen | undefined;
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element(<Probe onSeen={next => (seen = next)} />));
  });
  act(() => tree!.unmount());
  return seen!;
}

describe('NativeHostsProvider', () => {
  it('supplies the gesture owner, the platform on, the presentation host and the system menu host by default', () => {
    const seen = render(probe => (
      <NativeHostsProvider>{probe}</NativeHostsProvider>
    ));
    expect(seen.owner).toBe(GestureOwnerView);
    expect(seen).toMatchObject({
      isPlatformEnabled: true,
      isHapticsEnabled: true,
      onHaptic: undefined,
      iconSource: 'theme',
      surfaceMaterial: 'opaque',
    });
    expect(seen.presentation).toBe(nativePresentationHost);
    // The menu seam hands out the host's component only while it can present: not under Jest without the view.
    expect(seen.menu).toBeNull();
    // The action sheet seam hands out its host only where it is available: not in Jest without the TurboModule.
    expect(seen.actionSheet).toBeNull();
    jest.spyOn(nativeActionSheet, 'isAvailable').mockReturnValue(true);
    expect(
      render(probe => <AstryxNativeProvider>{probe}</AstryxNativeProvider>)
        .actionSheet,
    ).toBe(nativeActionSheet);
  });

  it('hands the library the native system menu once the iOS view is registered', () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === SYSTEM_MENU_COMPONENT_NAME);
    resetPlatformRegistryForTesting();
    // The default host is the platform's view with the Astryx icon table laid over it (a wrapper component).
    expect(
      render(probe => <AstryxNativeProvider>{probe}</AstryxNativeProvider>)
        .menu,
    ).toBe(astryxSystemMenuHost.component);
  });

  it('passes the preferences through and lets each seam be overridden or emptied', () => {
    const onHaptic = jest.fn();
    const seen = render(probe => (
      <NativeHostsProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}
        onHaptic={onHaptic}
        iconSource="platform"
        surfaceMaterial="material"
        presentationHost={null}
        systemMenuHost={null}
        actionSheetHost={null}>
        {probe}
      </NativeHostsProvider>
    ));
    expect(seen).toMatchObject({
      isPlatformEnabled: false,
      isHapticsEnabled: false,
      haptics: false,
      onHaptic,
      iconSource: 'platform',
      surfaceMaterial: 'material',
      presentation: null,
      menu: null,
      actionSheet: null,
    });
  });

  it('the round-1 names still work for one build: haptics, systemMenu, actionSheet (the new name wins when both are given)', () => {
    const aliased = render(probe => (
      <NativeHostsProvider haptics={false} systemMenu={null} actionSheet={null}>
        {probe}
      </NativeHostsProvider>
    ));
    expect(aliased).toMatchObject({
      isHapticsEnabled: false,
      haptics: false,
      menu: null,
      actionSheet: null,
    });
    jest.spyOn(nativeActionSheet, 'isAvailable').mockReturnValue(true);
    const both = render(probe => (
      <NativeHostsProvider
        isHapticsEnabled
        haptics={false}
        actionSheetHost={nativeActionSheet}
        actionSheet={null}>
        {probe}
      </NativeHostsProvider>
    ));
    expect(both).toMatchObject({
      isHapticsEnabled: true,
      actionSheet: nativeActionSheet,
    });
  });

  it('the deprecated capabilities prop: null turns the platform off, an object is ignored with one development warning (the W0 name still renders)', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(
      render(probe => (
        <AstryxNativeProvider capabilities={null}>{probe}</AstryxNativeProvider>
      )).isPlatformEnabled,
    ).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    expect(
      render(probe => (
        <AstryxNativeProvider capabilities={{name: 'Test engines'}}>
          {probe}
        </AstryxNativeProvider>
      )).isPlatformEnabled,
    ).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('AstryxNativeRoot (the library AstryxAppRoot native slot)', () => {
  it('supplies the native seams through AstryxAppRoot, with defaults or fixed options', () => {
    const seen: Seen[] = [];
    const Material = createAstryxNativeRoot({
      capabilities: null,
      surfaceMaterial: 'material',
    });
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <>
          <AstryxAppRoot native={AstryxNativeRoot}>
            <Probe onSeen={s => seen.push(s)} />
          </AstryxAppRoot>
          <AstryxAppRoot native={Material}>
            <Probe onSeen={s => seen.push(s)} />
          </AstryxAppRoot>
        </>,
      );
    });
    expect(seen[0]!.owner).toBe(GestureOwnerView);
    expect(seen[0]!.isPlatformEnabled).toBe(true);
    expect(seen[1]!.isPlatformEnabled).toBe(false);
    expect(seen[1]!.surfaceMaterial).toBe('material');
    act(() => tree.unmount());
  });
});
