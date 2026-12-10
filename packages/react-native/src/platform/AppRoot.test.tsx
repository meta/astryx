// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxAppRoot (platform/AppRoot): the provider order as one contract. With no props every seam reads its default;
 * with props each reaches its provider; the native and navigation slots wrap in their documented places (native
 * outermost, navigation inside the layer host). Render-model facts.
 */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {useLayer} from '../Layer/LayerProvider';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {y2kTheme} from '../theme/generated/y2kTheme';
import {useAstryx} from '../theme/useAstryx';
import {useCapabilities} from './capabilities/context';
import {AstryxCapabilitiesProvider} from './capabilities/context';
import {AstryxAppRoot} from './AppRoot';
import {DEFAULT_HOST_SERVICES, useHostServices} from './hostServices';
import {useChromeInsets, useInsets} from './insets';
import {usePresentationHost} from './presentationHost';

interface Seen {
  themeName: string;
  mode: string;
  insets: object;
  chrome: object;
  services: unknown;
  layer: boolean;
  /** The provider's platform switch (`isPlatformEnabled`), and whether a presentation host is wired. */
  platform: {isPlatformEnabled: boolean; haptics: boolean; hosted: boolean};
  order: string[];
}

const order: string[] = [];
function Probe({seen}: {seen: Partial<Seen>}) {
  const a = useAstryx();
  seen.themeName = a.themeName;
  seen.mode = a.mode;
  seen.insets = useInsets();
  seen.chrome = useChromeInsets();
  seen.services = useHostServices();
  seen.layer = typeof useLayer().present === 'function';
  const capabilities = useCapabilities();
  seen.platform = {
    isPlatformEnabled: capabilities.isPlatformEnabled,
    haptics: capabilities.isHapticsEnabled,
    hosted: usePresentationHost() !== null,
  };
  return <View />;
}

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  return tree;
}

describe('AstryxAppRoot', () => {
  it('gives every seam its default with no props: the platform hosts are on (W1), nativeHosts null leaves the JS defaults', () => {
    const seen: Partial<Seen> = {};
    const tree = mount(
      <AstryxAppRoot>
        <Probe seen={seen} />
      </AstryxAppRoot>,
    );
    expect(seen.insets).toEqual({top: 0, right: 0, bottom: 0, left: 0});
    expect(seen.services).toBe(DEFAULT_HOST_SERVICES);
    expect(seen.layer).toBe(true);
    // The platform hosts are wired by default (the components call the platform's objects themselves; in Jest every
    // probe answers unavailable, so they draw); `nativeHosts: null` leaves the hosts out, the platform still on.
    expect(seen.platform).toEqual({
      isPlatformEnabled: true,
      haptics: true,
      hosted: true,
    });
    act(() => tree.unmount());
    const bare: Partial<Seen> = {};
    const bareTree = mount(
      <AstryxAppRoot nativeHosts={null}>
        <Probe seen={bare} />
      </AstryxAppRoot>,
    );
    expect(bare.platform).toEqual({
      isPlatformEnabled: true,
      haptics: true,
      hosted: false,
    });
    act(() => bareTree.unmount());
    const off: Partial<Seen> = {};
    const offTree = mount(
      <AstryxAppRoot
        nativeHosts={{isPlatformEnabled: false, isHapticsEnabled: false}}>
        <Probe seen={off} />
      </AstryxAppRoot>,
    );
    expect(off.platform).toEqual({
      isPlatformEnabled: false,
      haptics: false,
      hosted: true,
    });
    act(() => offTree.unmount());
  });

  it('hands each prop to its provider, and wraps the native slot outermost and the navigation slot innermost', () => {
    order.length = 0;
    const seen: Partial<Seen> = {};
    const analytics = {event: jest.fn()};
    function Native({children}: {children?: React.ReactNode}) {
      // The native root sees no theme yet (it is outside AstryxProvider): it supplies preferences and hosts, not visuals.
      order.push('native');
      return (
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          {children}
        </AstryxCapabilitiesProvider>
      );
    }
    function Navigation({children}: {children?: React.ReactNode}) {
      order.push(
        `navigation:layer=${typeof useLayer().present === 'function'}:theme=${useAstryx().themeName}`,
      );
      return <>{children}</>;
    }
    const tree = mount(
      <AstryxAppRoot
        theme={y2kTheme}
        mode="dark"
        insets={{top: 47, right: 0, bottom: 34, left: 0}}
        chrome={{bottom: 49}}
        hostServices={{analytics}}
        native={Native}
        navigation={Navigation}>
        <Probe seen={seen} />
      </AstryxAppRoot>,
    );
    expect(seen.themeName).toBe(y2kTheme.name);
    expect(seen.mode).toBe('dark');
    expect(seen.insets).toEqual({top: 47, right: 0, bottom: 34, left: 0});
    expect(seen.chrome).toMatchObject({bottom: 49});
    expect((seen.services as typeof DEFAULT_HOST_SERVICES).analytics).toBe(
      analytics,
    );
    expect((seen.services as typeof DEFAULT_HOST_SERVICES).links).toBe(
      DEFAULT_HOST_SERVICES.links,
    );
    expect(seen.platform).toEqual({
      isPlatformEnabled: true,
      haptics: false,
      hosted: false,
    });
    expect(order).toEqual([
      'native',
      `navigation:layer=true:theme=${y2kTheme.name}`,
    ]);
    expect(neutralTheme.name).not.toBe(y2kTheme.name);
    act(() => tree.unmount());
  });
});
