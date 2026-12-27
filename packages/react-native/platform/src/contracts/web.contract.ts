// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./web` contract: `AstryxWebViewInfo`, `AstryxWebSessions`, `AstryxWebData`, `AstryxWebBundles`,
 * and the web view's probe. Every feature probe is a boolean; a session is created with a non-empty id and removed; the shared web data clears and
 * takes a policy, each `ok` or a documented failure, never a rejection; a bundle registers under its origin and is
 * removed, a bad name is `invalid-config` before anything crosses, an answer to no request is `no-request`, and `prewarm` answers a release function.
 */
import type {WebCapabilityModule} from '../capabilities';
import type {WebViewFeature} from '../web/types';
import {jestHarness} from './types';
import type {ContractHarness} from './types';
import {
  expectCapabilityShape,
  expectCommonFailure,
  expectComponent,
} from './shared';

const FEATURES: readonly WebViewFeature[] = [
  'session',
  'userAgent',
  'hardening',
  'externalNavigation',
  'sessionHandle',
  'externalSchemes',
  'grantsOrigin',
  'channelIsolation',
  'preventsCapture',
  'pageStorage',
  'bundledOrigin',
  'pageProfile',
  'linkMenu',
  'messageOrigin',
  'warmBundle',
  'contentProcessEnd',
];

export function describeContract(
  api: WebCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {
    AstryxWebViewInfo,
    AstryxWebSessions,
    AstryxWebData,
    AstryxWebBundles,
    isNativeWebViewAvailable,
    NativeWebView,
  } = api;

  test('web view info: the capability shape', () =>
    expectCapabilityShape(harness, AstryxWebViewInfo));
  test('web sessions: the capability shape', () =>
    expectCapabilityShape(harness, AstryxWebSessions));
  test('web data: the capability shape', () =>
    expectCapabilityShape(harness, AstryxWebData));
  test('web bundles: the capability shape', () =>
    expectCapabilityShape(harness, AstryxWebBundles));

  test('web view: the probe is a boolean and the view is a component', () => {
    expect(typeof isNativeWebViewAvailable()).toBe('boolean');
    expectComponent(harness, NativeWebView);
  });

  test('web view info: every feature probe is a boolean, false where the module is absent', () => {
    for (const feature of FEATURES) {
      const supported = AstryxWebViewInfo.supports(feature);
      expect(typeof supported).toBe('boolean');
      if (!AstryxWebViewInfo.isAvailable()) {
        expect(supported).toBe(false);
      }
    }
  });

  test('web data: the policy is taken and the store clears, each ok or a documented failure (unavailable), never a rejection', async () => {
    const policy = await AstryxWebData.setPolicy({
      clearsWhenLastViewCloses: false,
    });
    if (!AstryxWebData.isAvailable()) {
      return expectCommonFailure(harness, policy);
    }
    if (!policy.ok) {
      expect(policy.reason).toBe('unavailable');
    }
    const cleared = await AstryxWebData.clear();
    if (!cleared.ok) {
      expect(cleared.reason).toBe('unavailable');
    }
    expect(typeof cleared.ok).toBe('boolean');
    // Version 3: what of the network caches was emptied, a boolean, or null where the clear does not cover them.
    if (cleared.ok) {
      for (const value of [
        cleared.isHttpCacheCleared,
        cleared.isImageCacheCleared,
      ]) {
        expect(value === null || typeof value === 'boolean').toBe(true);
      }
    }
  });

  test('web bundles: a bad name is invalid-config before anything crosses; a folder registers under its origin and is removed, or answers not-found', async () => {
    const bad = await AstryxWebBundles.register({
      name: 'Not A Label',
      folder: {resource: 'ViewerHost'},
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.reason).toBe('invalid-config');
    }
    const registered = await AstryxWebBundles.register({
      name: 'contract-bundle',
      folder: {resource: 'AstryxContractBundle'},
    });
    if (!AstryxWebBundles.isAvailable()) {
      return expectCommonFailure(harness, registered);
    }
    if (!registered.ok) {
      return expect(registered.reason).toBe('not-found');
    }
    expect(registered.origin).toBe('astryx-bundle://contract-bundle');
    expect(typeof registered.isReplaced).toBe('boolean');
    expect(await AstryxWebBundles.remove('contract-bundle')).toEqual({
      ok: true,
    });
    expect((await AstryxWebBundles.remove('contract-bundle')).ok).toBe(true);
  });

  test('web bundles: an answer to no request is no-request (or a common failure), never a rejection; subscribe answers an unsubscribe function', async () => {
    const answered = await AstryxWebBundles.respond({
      requestId: 'contract-no-such-request',
      contentType: 'text/plain',
      body: {text: 'x'},
    });
    if (!AstryxWebBundles.isAvailable()) {
      expectCommonFailure(harness, answered);
    } else if (!answered.ok) {
      expect(answered.reason).toBe('no-request');
    }
    const unsubscribe = AstryxWebBundles.subscribe(() => undefined);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
  });

  test('web bundles: prewarm answers a release function, whatever the binary (no warm pages: nothing is kept), and releasing twice is harmless', async () => {
    const registered = await AstryxWebBundles.register({
      name: 'contract-warm',
      folder: {resource: 'AstryxContractBundle'},
    });
    if (!registered.ok) {
      return;
    }
    const release = AstryxWebBundles.prewarm({name: 'contract-warm', count: 1});
    expect(typeof release).toBe('function');
    release();
    release();
    await AstryxWebBundles.remove('contract-warm');
  });

  /** A snapshot where the module is absent or this device cannot keep the contract: a common failure, or `unavailable`. */

  test('web sessions: a session is created with an id and removed; remove is idempotent', async () => {
    const created = await AstryxWebSessions.create({
      pin: {origin: 'https://docs.example.com'},
    });
    if (!AstryxWebSessions.isAvailable()) {
      return expectCommonFailure(harness, created);
    }
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }
    expect(created.sessionId.length).toBeGreaterThanOrEqual(1);
    expect(await AstryxWebSessions.remove(created.sessionId)).toEqual({
      ok: true,
    });
    expect((await AstryxWebSessions.remove(created.sessionId)).ok).toBe(true);
  });
}
