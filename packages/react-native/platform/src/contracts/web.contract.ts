// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./web` contract: `AstryxAuthSession`, `AstryxWebViewInfo`, `AstryxWebSessions`, `AstryxWebData`, `AstryxWebBundles`,
 * `AstryxPageSnapshots` and the web view's probe. PKCE values have the RFC 7636 shape; the redirect URI is the runtime's own or `scheme-not-registered`; every
 * feature probe is a boolean; a session is created with a non-empty id and removed; the shared web data clears and
 * takes a policy, each `ok` or a documented failure, never a rejection; a bundle registers under its origin and is
 * removed, a bad name is `invalid-config` before anything crosses, an answer to no request is `no-request`, and `prewarm` answers a release function; a page
 * snapshot refuses any source but `{html}` as `invalid-option` before anything crosses, an aborted signal is `cancelled`,
 * a page is pictured into the AstryxFiles cache under a deterministic `page-snapshot-` name, and an empty page is blank.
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
  'clientIdentity',
  'appIdentity',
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
    AstryxAuthSession,
    AstryxWebViewInfo,
    AstryxWebSessions,
    AstryxWebData,
    AstryxWebBundles,
    AstryxPageSnapshots,
    isNativeWebViewAvailable,
    NativeWebView,
  } = api;

  test('sign-in: the capability shape', () =>
    expectCapabilityShape(harness, AstryxAuthSession));
  test('web view info: the capability shape', () =>
    expectCapabilityShape(harness, AstryxWebViewInfo));
  test('web sessions: the capability shape', () =>
    expectCapabilityShape(harness, AstryxWebSessions));
  test('web data: the capability shape', () =>
    expectCapabilityShape(harness, AstryxWebData));
  test('web bundles: the capability shape', () =>
    expectCapabilityShape(harness, AstryxWebBundles));
  test('page snapshots: the capability shape', () =>
    expectCapabilityShape(harness, AstryxPageSnapshots));

  test('web view: the probe is a boolean and the view is a component', () => {
    expect(typeof isNativeWebViewAvailable()).toBe('boolean');
    expectComponent(harness, NativeWebView);
  });

  test('sign-in: createPkce answers an S256 verifier and challenge with a state', async () => {
    const pkce = await AstryxAuthSession.createPkce();
    if (!AstryxAuthSession.isAvailable())
      return expectCommonFailure(harness, pkce);
    expect(pkce.ok).toBe(true);
    if (!pkce.ok) return;
    expect(pkce.pkce.method).toBe('S256');
    expect(pkce.pkce.verifier.length).toBeGreaterThanOrEqual(43);
    expect(pkce.pkce.challenge.length).toBeGreaterThanOrEqual(1);
    expect(pkce.pkce.state.length).toBeGreaterThanOrEqual(1);
  });

  test("sign-in: getRedirectUri answers the runtime's URI under oauth/, or scheme-not-registered", async () => {
    const uri = await AstryxAuthSession.getRedirectUri({
      callbackScheme: 'astryx-contract',
    });
    if (!AstryxAuthSession.isAvailable())
      return expectCommonFailure(harness, uri);
    if (!uri.ok) return expect(uri.reason).toBe('scheme-not-registered');
    expect(uri.uri.startsWith('astryx-contract://oauth/')).toBe(true);
  });

  test('web view info: every feature probe is a boolean, false where the module is absent', () => {
    for (const feature of FEATURES) {
      const supported = AstryxWebViewInfo.supports(feature);
      expect(typeof supported).toBe('boolean');
      if (!AstryxWebViewInfo.isAvailable()) expect(supported).toBe(false);
    }
  });

  test('web data: the policy is taken and the store clears, each ok or a documented failure (unavailable), never a rejection', async () => {
    const policy = await AstryxWebData.setPolicy({
      clearsWhenLastViewCloses: false,
    });
    if (!AstryxWebData.isAvailable())
      return expectCommonFailure(harness, policy);
    if (!policy.ok) expect(policy.reason).toBe('unavailable');
    const cleared = await AstryxWebData.clear();
    if (!cleared.ok) expect(cleared.reason).toBe('unavailable');
    expect(typeof cleared.ok).toBe('boolean');
    // Version 3: what of the network caches was emptied, a boolean, or null where the clear does not cover them.
    if (cleared.ok)
      for (const value of [
        cleared.isHttpCacheCleared,
        cleared.isImageCacheCleared,
      ])
        expect(value === null || typeof value === 'boolean').toBe(true);
  });

  test('web bundles: a bad name is invalid-config before anything crosses; a folder registers under its origin and is removed, or answers not-found', async () => {
    const bad = await AstryxWebBundles.register({
      name: 'Not A Label',
      folder: {resource: 'ViewerHost'},
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe('invalid-config');
    const registered = await AstryxWebBundles.register({
      name: 'contract-bundle',
      folder: {resource: 'AstryxContractBundle'},
    });
    if (!AstryxWebBundles.isAvailable())
      return expectCommonFailure(harness, registered);
    if (!registered.ok) return expect(registered.reason).toBe('not-found');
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
    if (!AstryxWebBundles.isAvailable()) expectCommonFailure(harness, answered);
    else if (!answered.ok) expect(answered.reason).toBe('no-request');
    const unsubscribe = AstryxWebBundles.subscribe(() => undefined);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
  });

  test('web bundles: prewarm answers a release function, whatever the binary (no warm pages: nothing is kept), and releasing twice is harmless', async () => {
    const registered = await AstryxWebBundles.register({
      name: 'contract-warm',
      folder: {resource: 'AstryxContractBundle'},
    });
    if (!registered.ok) return;
    const release = AstryxWebBundles.prewarm({name: 'contract-warm', count: 1});
    expect(typeof release).toBe('function');
    release();
    release();
    await AstryxWebBundles.remove('contract-warm');
  });

  /** A snapshot where the module is absent or this device cannot keep the contract: a common failure, or `unavailable`. */
  const expectSnapshotRefused = (result: {
    readonly ok: boolean;
    readonly reason?: string;
  }) => {
    expect(result.ok).toBe(false);
    if (result.reason !== 'unavailable') expectCommonFailure(harness, result);
  };

  test('page snapshots: a source other than {html} and an out-of-range option are invalid-option before anything crosses; an aborted signal is cancelled', async () => {
    const svg = await AstryxPageSnapshots.capture(
      {svg: '<svg/>'} as unknown as {html: string},
      {width: 390, height: 292},
    );
    expect(svg).toMatchObject({ok: false, reason: 'invalid-option'});
    const zero = await AstryxPageSnapshots.capture(
      {html: '<p>x</p>'},
      {width: 0, height: 292},
    );
    expect(zero).toMatchObject({ok: false, reason: 'invalid-option'});
    const colour = await AstryxPageSnapshots.capture(
      {html: '<p>x</p>'},
      {width: 390, height: 292, background: 'white'},
    );
    expect(colour).toMatchObject({ok: false, reason: 'invalid-option'});
    const aborted = await AstryxPageSnapshots.capture(
      {html: '<p>x</p>'},
      {
        width: 390,
        height: 292,
        signal: {
          aborted: true,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        },
      },
    );
    expect(aborted).toEqual({ok: false, reason: 'cancelled'});
  });

  test('page snapshots: a page is pictured into the AstryxFiles cache under a deterministic page-snapshot- name, or refused where the contract cannot be kept', async () => {
    const page = {
      html: '<!doctype html><html><body style="margin:0;background:#202020"><h1 style="color:#ff0">Contract</h1></body></html>',
    };
    const options = {width: 390, height: 292, timeoutMs: 2000, maxPixels: 640};
    const first = await AstryxPageSnapshots.capture(page, options);
    if (!AstryxPageSnapshots.isAvailable()) return expectSnapshotRefused(first);
    if (!first.ok)
      return expect(['timeout', 'unavailable']).toContain(first.reason);
    expect(first.file.startsWith('file://')).toBe(true);
    expect(first.file.endsWith(`/${first.name}`)).toBe(true);
    expect(
      first.name.startsWith('page-snapshot-') && first.name.endsWith('.png'),
    ).toBe(true);
    expect(
      Number.isInteger(first.width) && Number.isInteger(first.height),
    ).toBe(true);
    expect(Math.max(first.width, first.height) <= 640).toBe(true);
    expect(first.width > first.height).toBe(true);
    expect(first.isBlank).toBe(false);
    const again = await AstryxPageSnapshots.capture(page, options);
    if (again.ok) expect(again.name).toBe(first.name);
  });

  test('page snapshots: a page with nothing to draw is pictured blank', async () => {
    const blank = await AstryxPageSnapshots.capture(
      {html: '<!doctype html><html><body></body></html>'},
      {width: 120, height: 90, background: '#ffffff'},
    );
    if (!AstryxPageSnapshots.isAvailable()) return expectSnapshotRefused(blank);
    if (!blank.ok)
      return expect(['timeout', 'unavailable']).toContain(blank.reason);
    expect(blank.isBlank).toBe(true);
  });

  test('web sessions: a session is created with an id and removed; remove is idempotent', async () => {
    const created = await AstryxWebSessions.create({
      pin: {origin: 'https://docs.example.com'},
    });
    if (!AstryxWebSessions.isAvailable())
      return expectCommonFailure(harness, created);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.sessionId.length).toBeGreaterThanOrEqual(1);
    expect(await AstryxWebSessions.remove(created.sessionId)).toEqual({
      ok: true,
    });
    expect((await AstryxWebSessions.remove(created.sessionId)).ok).toBe(true);
  });
}
