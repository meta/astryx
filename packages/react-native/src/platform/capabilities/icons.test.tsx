// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme icon masks in their first frame (capabilities/icons.tsx): Icon draws a theme mask through the platform's
 * `NativeIconView` when the platform is on and the view is in this binary — a view that sets a cached mask while it
 * mounts, so a menu's icons are all in its first frame — else `<Image fadeDuration={0}>`; AstryxProvider prefetches the
 * theme's whole set into `AstryxIcons` once per set. The platform is scripted through `/testing`; render-model facts
 * only, the first-frame behaviour itself is the platform's and the simulator's.
 */
import React from 'react';
import {Image} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  ICON_VIEW_NAME,
  mockPlatform,
  resetPlatformForTesting,
  setIconsModuleForTesting,
} from '../../../platform/src/testing/index';
import type {
  PrefetchRequest,
  PrefetchResult,
} from '../../../platform/src/specs/NativeAstryxIcons';
import {ASTRYX_THEMES} from '../../theme/generated/themes';
import {Icon} from '../../Icon/Icon';
import {createIconResolver} from '../../icons/resolver';
import {AstryxProvider} from '../../theme/AstryxProvider';
import {AstryxCapabilitiesProvider} from './context';
import {
  iconSetScale,
  iconSetUris,
  IconSetPrefetch,
  prefetchIconSet,
  useNativeIconView,
} from './icons';

const mounted: ReactTestRenderer[] = [];
function mount(node: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  resetPlatformForTesting();
  jest.restoreAllMocks();
});

/** The platform's icon view registered and its cache module recording each prefetch (what the binary would receive). */
function linkIcons(): {prefetched: PrefetchRequest[]} {
  const prefetched: PrefetchRequest[] = [];
  mockPlatform({views: {NativeIconView: true}});
  setIconsModuleForTesting({
    getConstants: () => ({version: 1}),
    isSupported: () => true,
    prefetch: (request: PrefetchRequest): Promise<PrefetchResult> => {
      prefetched.push(request);
      return Promise.resolve({
        status: 'ok',
        loaded: request.uris.length,
        failed: 0,
        reason: '',
        message: '',
      });
    },
  });
  return {prefetched};
}
const iconViews = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === ICON_VIEW_NAME);
const images = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === 'Image');
const theme = (name: 'neutral' | 'stone') =>
  ASTRYX_THEMES.find(entry => entry.name === name)!.theme;

describe('the resolver lists its images', () => {
  it('sources(): the registered assets only (the built-in glyphs are vectors, nothing to prefetch), one stable list per resolver', () => {
    const registered = {custom: 7 as unknown as number};
    const resolver = createIconResolver({
      themeName: 'neutral',
      icons: registered,
    });
    const sources = resolver.sources();
    expect(sources).toBe(resolver.sources());
    expect(sources).toEqual([7]);
    expect(createIconResolver({themeName: 'neutral'}).sources()).toEqual([]);
    expect(createIconResolver({themeName: 'nowhere'}).sources()).toEqual([]);
  });
});

describe('useNativeIconView and the set helpers', () => {
  it('answers the view only when the platform is on and the view is registered', () => {
    let seen: unknown;
    function Probe(): null {
      seen = useNativeIconView();
      return null;
    }
    mount(<Probe />);
    expect(seen).toBeNull();
    linkIcons();
    mount(<Probe />);
    expect(seen).not.toBeNull();
    mount(
      <AstryxCapabilitiesProvider isPlatformEnabled={false}>
        <Probe />
      </AstryxCapabilitiesProvider>,
    );
    expect(seen).toBeNull();
  });

  it('resolves each mask to its asset URI at the asset scale; unresolvable sources are skipped; the module gets one call', async () => {
    jest.spyOn(Image, 'resolveAssetSource').mockImplementation(source =>
      source === 3
        ? (null as never)
        : {
            uri: `file:///app/assets/${String(source)}@2x.png`,
            scale: 2,
            width: 24,
            height: 24,
          },
    );
    expect(iconSetUris([1, 2, 3])).toEqual([
      'file:///app/assets/1@2x.png',
      'file:///app/assets/2@2x.png',
    ]);
    expect(iconSetScale([1, 2])).toBe(2);
    const {prefetched} = linkIcons();
    await expect(prefetchIconSet([1, 2, 3])).resolves.toEqual({
      ok: true,
      loaded: 2,
      failed: 0,
    });
    expect(prefetched).toEqual([
      {
        uris: ['file:///app/assets/1@2x.png', 'file:///app/assets/2@2x.png'],
        scale: 2,
      },
    ]);
    await expect(prefetchIconSet([3])).resolves.toEqual({
      ok: true,
      loaded: 0,
      failed: 0,
    });
    expect(prefetched).toHaveLength(1);
  });

  it('without the module the set prefetch answers no-module and never throws', async () => {
    jest.spyOn(Image, 'resolveAssetSource').mockReturnValue({
      uri: 'http://h/a.png',
      scale: 2,
      width: 24,
      height: 24,
    });
    await expect(prefetchIconSet([1])).resolves.toEqual({
      ok: false,
      reason: 'no-module',
    });
  });
});

/** An app-registered image icon (the built-in names are vector glyphs now; the icon view draws registered images). */
const registered = {uri: 'app-mark.png'};
const appElement = (icon: React.ReactElement) => (
  <AstryxProvider
    theme={theme('neutral')}
    textScaleOverride={1}
    icons={{'app:mark': registered, 'app:arrow': registered}}>
    {icon}
  </AstryxProvider>
);

describe('an app-registered image icon through the platform icon view', () => {
  it('renders AstryxIconView with the image URI, scale, tint colour, mirroring and the accessibility of the icon; no Image', () => {
    // A release build's bundled image (a local file): it takes the view in every runtime (a remote one only in the app's, once known).
    jest.spyOn(Image, 'resolveAssetSource').mockReturnValue({
      uri: 'file:///app/assets/mark.png',
      scale: 3,
      width: 24,
      height: 24,
    });
    linkIcons();
    const tree = mount(
      appElement(
        <Icon icon="app:mark" size="sm" label="More" color="secondary" />,
      ),
    );
    const [view] = iconViews(tree);
    expect(view?.props).toMatchObject({
      uri: 'file:///app/assets/mark.png',
      scale: 3,
      mirrored: false,
      accessibilityLabel: 'More',
      accessibilityRole: 'image',
    });
    expect(typeof view?.props.tintColor).toBe('string');
    expect(view?.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({width: 16, height: 16}),
      ]),
    );
    expect(images(tree)).toHaveLength(0);
  });

  it('without the view, with the platform off, or with a source that resolves to nothing, draws Image with no fade', () => {
    const tree = mount(appElement(<Icon icon="app:mark" />));
    expect(iconViews(tree)).toHaveLength(0);
    expect(images(tree)[0]?.props.fadeDuration).toBe(0);
    linkIcons();
    const off = mount(
      appElement(
        <AstryxCapabilitiesProvider isPlatformEnabled={false}>
          <Icon icon="app:mark" />
        </AstryxCapabilitiesProvider>,
      ),
    );
    expect(iconViews(off)).toHaveLength(0);
    expect(images(off)).toHaveLength(1);
    jest.spyOn(Image, 'resolveAssetSource').mockReturnValue(null as never);
    const fallback = mount(appElement(<Icon icon="app:mark" />));
    expect(iconViews(fallback)).toHaveLength(0);
    expect(images(fallback)).toHaveLength(1);
  });
});

describe('the provider prefetches the registered images', () => {
  it('once per registry; nothing without the view, with the platform off, or with no registered image; a registry change prefetches the new set', async () => {
    jest.spyOn(Image, 'resolveAssetSource').mockImplementation(source => ({
      uri: `asset:${String(source)}`,
      scale: 2,
      width: 24,
      height: 24,
    }));
    const {prefetched} = linkIcons();
    let tree!: ReactTestRenderer;
    const one = {uri: 'one.png'};
    const two = {uri: 'two.png'};
    const app = (icons: Record<string, {uri: string}>) => (
      <AstryxProvider
        theme={theme('neutral')}
        textScaleOverride={1}
        icons={icons}>
        <Icon icon="close" />
      </AstryxProvider>
    );
    const first = {'app:one': one};
    await act(async () => {
      tree = renderer.create(app(first));
    });
    mounted.push(tree);
    expect(prefetched).toHaveLength(1);
    expect(prefetched[0]!.uris).toEqual([`asset:${String(one)}`]);
    expect(prefetched[0]!.scale).toBe(2);
    // A re-render with the same registry: the set's identity holds, nothing new.
    await act(async () => {
      tree.update(app(first));
    });
    expect(prefetched).toHaveLength(1);
    await act(async () => {
      tree.update(app({'app:one': one, 'app:two': two}));
    });
    expect(prefetched).toHaveLength(2);
    // No registered image (the built-in glyphs are vectors): nothing to prefetch.
    await act(async () => {
      mounted.push(renderer.create(app({})));
    });
    expect(prefetched).toHaveLength(2);
    // The platform off in the subtree: nothing.
    await act(async () => {
      mounted.push(
        renderer.create(
          <AstryxCapabilitiesProvider isPlatformEnabled={false}>
            <IconSetPrefetch sources={[1, 2]} />
          </AstryxCapabilitiesProvider>,
        ),
      );
    });
    expect(prefetched).toHaveLength(2);
    // The module linked but the view not registered: nothing (no view would read the cache).
    mockPlatform({views: {NativeIconView: false}});
    await act(async () => {
      mounted.push(renderer.create(<IconSetPrefetch sources={[3, 4]} />));
    });
    expect(prefetched).toHaveLength(2);
  });
});
