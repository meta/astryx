// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Icon masks, the platform's JavaScript side (src/icons): `NativeIconView` over the AstryxIconView host (its props,
 * accessibility and ref) and its plain-Image fallback, the `isNativeIconViewAvailable` probe, and `AstryxIcons.prefetch`'s
 * result mapping (never a rejection). The native cache is not run here.
 */
import React from 'react';
import {Image, Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {AstryxIcons, isNativeIconViewAvailable, NativeIconView} from '../index';
import {
  ICON_VIEW_NAME,
  mockPlatform,
  resetPlatformForTesting,
  setIconsModuleForTesting,
} from '../testing/index';
import {setNativeHandleForTesting} from '../nativeHandles';
import type {PrefetchRequest, PrefetchResult} from '../specs/NativeAstryxIcons';

const mounted: ReactTestRenderer[] = [];
function mount(node: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {
      createNodeMock: () => ({measure: () => undefined}),
    });
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  resetPlatformForTesting();
  jest.restoreAllMocks();
});

/** The host component as Jest sees a codegen view: a host element named after the native view. */
const registerIconView = (namespace = 'app') => {
  setNativeHandleForTesting('IconView', ICON_VIEW_NAME);
  mockPlatform({
    views: {NativeIconView: true},
    platformInfo: {
      getInfo: async () => ({
        status: 'ok',
        platform: 'ios',
        namespace,
        components: [],
        features: [],
        compat: [],
        reason: '',
        message: '',
      }),
    },
  });
};
/** The first remote mask asks the runtime's namespace once; let that answer land. */
const learnRuntime = async () => {
  mount(<NativeIconView uri={URI} />);
  await act(async () => {});
};
const hostViews = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === ICON_VIEW_NAME);
const images = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => node.type === Image);

const URI = 'http://10.0.0.5:8081/assets/icons/close.png?platform=ios&hash=abc';

function prefetchModule(
  result: PrefetchResult | Error = {
    status: 'ok',
    loaded: 2,
    failed: 0,
    reason: '',
    message: '',
  },
) {
  return {
    getConstants: jest.fn(() => ({version: 1})),
    isSupported: jest.fn(() => true),
    prefetch: jest.fn((_request: PrefetchRequest): Promise<PrefetchResult> =>
      result instanceof Error
        ? Promise.reject(result)
        : Promise.resolve(result),
    ),
    cacheInfo: jest.fn(() => ({count: 0})),
  };
}

describe('NativeIconView', () => {
  it('is unavailable without the registered view (Jest, the web): a plain Image with no fade, the accessibility and the ref', () => {
    expect(isNativeIconViewAvailable()).toBe(false);
    const ref = React.createRef<unknown>();
    const tree = mount(
      <NativeIconView
        ref={ref as never}
        uri={URI}
        scale={3}
        tint="red"
        mirrored
        accessible
        accessibilityRole="image"
        accessibilityLabel="Close"
        style={{width: 16, height: 16}}
      />,
    );
    expect(hostViews(tree)).toHaveLength(0);
    const [image] = images(tree);
    expect(image?.props).toMatchObject({
      source: {uri: URI, scale: 3},
      resizeMode: 'contain',
      fadeDuration: 0,
      accessible: true,
      accessibilityRole: 'image',
      accessibilityLabel: 'Close',
    });
    expect(image?.props.style).toEqual(
      expect.arrayContaining([
        {width: 16, height: 16},
        {tintColor: 'red'},
        {transform: [{scaleX: -1}]},
      ]),
    );
    expect(ref.current).not.toBeNull();
  });

  it('with the view registered, renders AstryxIconView with the mask URI, scale, tint, mirroring, accessibility and ref, on iOS and Android', async () => {
    registerIconView();
    await learnRuntime();
    for (const os of ['ios', 'android'] as const) {
      jest.replaceProperty(Platform, 'OS', os);
      expect(isNativeIconViewAvailable()).toBe(true);
      const ref = React.createRef<unknown>();
      const tree = mount(
        <NativeIconView
          ref={ref as never}
          uri={URI}
          scale={3}
          tint="#123456"
          accessible
          accessibilityLabel="More"
          testID="icon"
          style={{width: 16, height: 16}}
        />,
      );
      const [view] = hostViews(tree);
      expect(view?.props).toMatchObject({
        uri: URI,
        scale: 3,
        tintColor: '#123456',
        mirrored: false,
        accessible: true,
        accessibilityLabel: 'More',
        testID: 'icon',
        style: {width: 16, height: 16},
      });
      expect(images(tree)).toHaveLength(0);
      expect(ref.current).not.toBeNull();
    }
  });

  it('a remote mask takes the view only in the app runtime: in a project (or before the runtime is known) it is an Image, through the project image loader', async () => {
    registerIconView('preview-0123456789abcdef');
    const before = mount(<NativeIconView uri={URI} />);
    expect(hostViews(before)).toHaveLength(0);
    expect(images(before)[0]?.props.source).toEqual({uri: URI, scale: 1});
    await act(async () => {});
    const project = mount(<NativeIconView uri={URI} />);
    expect(hostViews(project)).toHaveLength(0);
    expect(images(project)).toHaveLength(1);
    // A local mask still takes the view in a project (the native rule decides which files it may draw).
    expect(
      hostViews(mount(<NativeIconView uri="file:///a.png" />)),
    ).toHaveLength(1);
  });

  it('defaults: scale 1, no tint, not mirrored', () => {
    registerIconView();
    const tree = mount(<NativeIconView uri="file:///a.png" />);
    expect(hostViews(tree)[0]?.props).toMatchObject({
      uri: 'file:///a.png',
      scale: 1,
      mirrored: false,
    });
    expect(hostViews(tree)[0]?.props.tintColor).toBeUndefined();
  });

  it('is unavailable on the web even where the view would be registered', () => {
    registerIconView();
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(isNativeIconViewAvailable()).toBe(false);
  });
});

describe('AstryxIcons', () => {
  it('without the module: no-module, not available, no version', async () => {
    expect(AstryxIcons.isAvailable()).toBe(false);
    expect(AstryxIcons.version()).toBeNull();
    await expect(
      AstryxIcons.prefetch({uris: ['a'], scale: 2}),
    ).resolves.toEqual({ok: false, reason: 'no-module'});
  });

  it('hands the URIs and scale to the module once and answers its counts; an empty set costs nothing', async () => {
    const module = prefetchModule();
    setIconsModuleForTesting(module);
    expect(AstryxIcons.isAvailable()).toBe(true);
    expect(AstryxIcons.version()).toBe(1);
    await expect(
      AstryxIcons.prefetch({uris: [URI, 'http://h/b.png'], scale: 3}),
    ).resolves.toEqual({ok: true, loaded: 2, failed: 0});
    expect(module.prefetch).toHaveBeenCalledTimes(1);
    expect(module.prefetch.mock.calls[0]![0]).toEqual({
      uris: [URI, 'http://h/b.png'],
      scale: 3,
    });
    await expect(AstryxIcons.prefetch({uris: [], scale: 3})).resolves.toEqual({
      ok: true,
      loaded: 0,
      failed: 0,
    });
    expect(module.prefetch).toHaveBeenCalledTimes(1);
  });

  it('maps the native answers: partial is ok with failures; unavailable is fetch-failed; not-allowed passes through; never rejects', async () => {
    setIconsModuleForTesting(
      prefetchModule({
        status: 'partial',
        loaded: 1,
        failed: 2,
        reason: 'fetch-failed',
        message: '2 icon masks did not load',
      }),
    );
    await expect(
      AstryxIcons.prefetch({uris: ['a', 'b', 'c'], scale: 2}),
    ).resolves.toEqual({ok: true, loaded: 1, failed: 2});
    setIconsModuleForTesting(
      prefetchModule({
        status: 'unavailable',
        loaded: 0,
        failed: 3,
        reason: 'fetch-failed',
        message: '3 icon masks did not load',
      }),
    );
    await expect(
      AstryxIcons.prefetch({uris: ['a'], scale: 2}),
    ).resolves.toEqual({
      ok: false,
      reason: 'fetch-failed',
      message: '3 icon masks did not load',
    });
    setIconsModuleForTesting(
      prefetchModule({
        status: 'not-allowed',
        loaded: 0,
        failed: 0,
        reason: 'not-allowed',
        message: "Icon prefetch runs in the app's runtime only.",
      }),
    );
    await expect(
      AstryxIcons.prefetch({uris: ['a'], scale: 2}),
    ).resolves.toMatchObject({ok: false, reason: 'not-allowed'});
    setIconsModuleForTesting(prefetchModule(new Error('boom')));
    await expect(
      AstryxIcons.prefetch({uris: ['a'], scale: 2}),
    ).resolves.toEqual({ok: false, reason: 'error', message: 'boom'});
    setIconsModuleForTesting(
      prefetchModule({
        status: 'later-token',
        loaded: 0,
        failed: 0,
        reason: 'x',
        message: '',
      }),
    );
    await expect(
      AstryxIcons.prefetch({uris: ['a'], scale: 2}),
    ).resolves.toEqual({ok: false, reason: 'error'});
  });

  it('a binary without prefetch answers unsupported; isSupported false answers unavailable', async () => {
    const old: Partial<ReturnType<typeof prefetchModule>> = prefetchModule();
    delete old.prefetch;
    setIconsModuleForTesting(old);
    expect(AstryxIcons.isAvailable()).toBe(false);
    await expect(
      AstryxIcons.prefetch({uris: ['a'], scale: 2}),
    ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
    setIconsModuleForTesting({...prefetchModule(), isSupported: () => false});
    expect(AstryxIcons.isAvailable()).toBe(false);
    await expect(
      AstryxIcons.prefetch({uris: ['a'], scale: 2}),
    ).resolves.toMatchObject({ok: false, reason: 'unavailable'});
  });
});

describe('Preview boundary (source check)', () => {
  const fs = jest.requireActual<typeof import('fs')>('fs');
  const path = jest.requireActual<typeof import('path')>('path');
  const read = (relative: string) =>
    fs.readFileSync(path.join(__dirname, '../..', relative), 'utf8');
  const ANDROID = 'android/src/main/java/org/astryx/platform/icons';

  it('a project runtime draws no remote mask and only files it may read: iOS asks before the cache, with the view namespace from the registry', () => {
    const view = read('ios/icons/AstryxIconSurfaceView.mm');
    const cache = read('ios/icons/AstryxIconCache.mm');
    expect(view).toContain(
      'AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;',
    );
    // The namespace is asked of the engine's view around the surface (React Native's component view, which the Preview
    // resolver knows), else the surface itself.
    expect(view).toContain('UIView *owner = _ownerView ?: self;');
    expect(read('ios/icons/AstryxIconView.mm')).toContain(
      '_surface.ownerView = self;',
    );
    // The check comes before the cache is asked (no fetch, no cached hit for a project).
    expect(view).toMatch(
      /if \(!\[AstryxIconCache mayLoadURI:uri inNamespace:AstryxProjectNamespaceOfView\(owner\)\]\) \{\s*_imageView\.image = nil;\s*AstryxLogRemoteMaskRefused\(uri\);\s*return;\s*\}[\s\S]*\[\[AstryxIconCache shared\] loadURI:uri/,
    );
    expect(view).toMatch(
      /static BOOL logged = NO;\s*if \(logged\) return;\s*logged = YES;/,
    );
    // The rule: the app (nil or `app`) any mask; a project no http(s) in any letter case, and a file only by the project file rule.
    expect(cache).toContain(
      'if (ns == nil || [ns isEqualToString:@"app"]) return YES;',
    );
    expect(cache).toContain(
      'const NSStringCompareOptions prefix = NSAnchoredSearch | NSCaseInsensitiveSearch;',
    );
    expect(cache).toContain(
      'if ([uri rangeOfString:@"http://" options:prefix].location != NSNotFound || [uri rangeOfString:@"https://" options:prefix].location != NSNotFound) return NO;',
    );
    expect(cache).toContain(
      'if ([uri rangeOfString:@"file:" options:prefix].location != NSNotFound) return AstryxNamespaceMayReadFile(ns, [NSURL URLWithString:uri]);',
    );
    expect(cache).toContain(
      'if ([uri hasPrefix:@"/"]) return AstryxNamespaceMayReadFile(ns, [NSURL fileURLWithPath:uri]);',
    );
  });

  it('a project runtime draws no remote mask and only files it may read: Android asks before the cache, with the namespace of the view runtime', () => {
    // The view is React-free (engine-neutral.txt): the creating engine decides remote and file masks; React Native's
    // manager asks the view's runtime, a view nobody gave a rule draws bundled and data: masks only.
    const view = read(`${ANDROID}/AstryxIconView.kt`);
    const manager = read(`${ANDROID}/AstryxIconViewManager.kt`);
    const rule = read(`${ANDROID}/AstryxIconSource.kt`);
    expect(view).toContain(
      'if (!AstryxIconSource.isRemote(uri) && !AstryxIconSource.isFile(uri)) return true',
    );
    expect(view).toContain('return mayLoadSource?.invoke(uri) ?: false');
    expect(view).not.toMatch(/com\.facebook\.react|ReactContext/);
    expect(manager).toContain(
      'view.mayLoadSource = { uri -> ReactIconSources.mayLoad(reactContext, uri) }',
    );
    expect(manager).toContain(
      'return AstryxIconSource.mayLoad(uri, namespace == StorageNamespace.APP) { AstryxProjectNetworking.isAllowedLocalUri(runtime, namespace, it) }',
    );
    expect(view).toMatch(
      /if \(!mayLoad\(next\)\) \{\s*setImageDrawable\(null\)\s*if \(remoteRefusalLogged\.compareAndSet\(false, true\)\)[\s\S]*?return\s*\}[\s\S]*AstryxIconCache\.load\(context, next, assetScale\)/,
    );
    expect(rule).toContain(
      'fun isRemote(uri: String): Boolean = uri.startsWith("http://", ignoreCase = true) || uri.startsWith("https://", ignoreCase = true)',
    );
    expect(rule).toContain(
      'isFile(uri) -> mayReadFile(if (uri.startsWith("/")) "file://$uri" else uri)',
    );
  });

  it('prefetch is app-only on both platforms', () => {
    expect(read('ios/icons/AstryxIcons.mm')).toMatch(
      /if \(!\[AstryxStorageNamespaceForModule\(self\) isEqualToString:@"app"\]\) \{\s*resolve\(@\{@"status" : @"not-allowed"/,
    );
    // Android: the module's work (behind its native seam) answers before any fetch, for every engine that calls it.
    expect(read(`${ANDROID}/AstryxIconsWork.kt`)).toMatch(
      /if \(!host\.isApp\) \{\s*promise\.resolve\(AstryxIconsSeamPrefetchResult\("not-allowed"/,
    );
  });
});
