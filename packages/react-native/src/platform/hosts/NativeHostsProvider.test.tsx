// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NativeHostsProvider: one root provider supplies every seam the platform package fills — the gesture owner frame, the
 * platform preferences, the presentation host and the system menu host — with per-seam overrides (`null` empties a
 * host, `isPlatformEnabled={false}` sends every component to its JavaScript fallback). Under Jest no native piece is
 * registered, so the hosts report unavailable and the library would draw; these tests check what reaches the library's
 * contexts.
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
import {NativeHostsProvider} from './NativeHostsProvider';
import {astryxSystemMenuHost} from './systemMenuHost';
import {
  resetPlatformRegistryForTesting,
  SYSTEM_MENU_COMPONENT_NAME,
} from '../../../platform/src/testing/index';
import {GestureOwnerView} from '../../../platform/src/GestureOwnerView';

afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformRegistryForTesting();
  resetCapabilitiesWarning();
});

interface Seen {
  owner: unknown;
  isPlatformEnabled: boolean;
  isHapticsEnabled: boolean;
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
      render(probe => <NativeHostsProvider>{probe}</NativeHostsProvider>)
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
      render(probe => <NativeHostsProvider>{probe}</NativeHostsProvider>).menu,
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
      onHaptic,
      iconSource: 'platform',
      surfaceMaterial: 'material',
      presentation: null,
      menu: null,
      actionSheet: null,
    });
  });
});

describe('AstryxNativeRoot (the library AstryxAppRoot native slot)', () => {});
