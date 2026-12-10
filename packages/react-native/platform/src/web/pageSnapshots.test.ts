// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPageSnapshots over a mocked TurboModule (null: absent; no `isSupported`: the device cannot keep the contract).
// What the native side draws, loads and keeps is simulator and emulator evidence (docs/architecture/inert-page-snapshot.md:
// the zero-network, no-JavaScript and nothing-persisted proofs).
import {
  AstryxPageSnapshots,
  PAGE_SNAPSHOT_DEFAULT_BACKGROUND,
  PAGE_SNAPSHOT_DEFAULT_TIMEOUT_MS,
  setPageSnapshotsModuleForTesting,
} from './pageSnapshots';
import type {Spec} from '../specs/web/NativeAstryxPageSnapshots';

afterEach(() => setPageSnapshotsModuleForTesting(undefined));

const OK = {
  status: 'ok',
  file: 'file:///caches/AstryxFiles/app/page-snapshot-ab.png',
  name: 'page-snapshot-ab.png',
  width: 640,
  height: 479,
  isBlank: false,
  reason: '',
  message: '',
};

/** A controllable signal (the DOM's AbortSignal shape). */
function signal() {
  const listeners = new Set<() => void>();
  const value = {
    aborted: false,
    addEventListener: jest.fn((_type: 'abort', listener: () => void) =>
      listeners.add(listener),
    ),
    removeEventListener: jest.fn((_type: 'abort', listener: () => void) =>
      listeners.delete(listener),
    ),
    abort() {
      value.aborted = true;
      listeners.forEach(listener => listener());
    },
    get listenerCount() {
      return listeners.size;
    },
  };
  return value;
}

test('isAvailable is the native word (isSupported === true), never JavaScript’s: absent, false, missing or throwing constants are false', () => {
  setPageSnapshotsModuleForTesting(null);
  expect(AstryxPageSnapshots.isAvailable()).toBe(false);
  expect(AstryxPageSnapshots.version()).toBeNull();
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(AstryxPageSnapshots.isAvailable()).toBe(false);
  expect(AstryxPageSnapshots.version()).toBe(1);
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1, isSupported: false}),
  } as unknown as Spec);
  expect(AstryxPageSnapshots.isAvailable()).toBe(false);
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1, isSupported: 'yes'}),
  } as unknown as Spec);
  expect(AstryxPageSnapshots.isAvailable()).toBe(false);
  setPageSnapshotsModuleForTesting({
    getConstants: () => {
      throw new Error('torn down');
    },
  } as unknown as Spec);
  expect(AstryxPageSnapshots.isAvailable()).toBe(false);
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1, isSupported: true}),
  } as unknown as Spec);
  expect(AstryxPageSnapshots.isAvailable()).toBe(true);
});

test('capture sends one request object with the defaults filled in and reads the picture', async () => {
  const capture = jest.fn(async () => OK);
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1, isSupported: true}),
    capture,
  } as unknown as Spec);
  await expect(
    AstryxPageSnapshots.capture(
      {html: '<h1>Hi</h1>'},
      {width: 390, height: 292},
    ),
  ).resolves.toEqual({
    ok: true,
    file: OK.file,
    name: OK.name,
    width: 640,
    height: 479,
    isBlank: false,
  });
  expect(capture).toHaveBeenCalledTimes(1);
  const request = (capture.mock.calls[0] as unknown[])[0] as Record<
    string,
    unknown
  >;
  expect(request).toEqual({
    requestId: expect.stringMatching(/^snap-/),
    html: '<h1>Hi</h1>',
    width: 390,
    height: 292,
    timeoutMs: PAGE_SNAPSHOT_DEFAULT_TIMEOUT_MS,
    background: PAGE_SNAPSHOT_DEFAULT_BACKGROUND,
    maxPixels: 0,
  });
  await AstryxPageSnapshots.capture(
    {html: ''},
    {
      width: 100.5,
      height: 50,
      timeoutMs: 15000,
      background: '#1A2B3C',
      maxPixels: 640,
    },
  );
  const second = (capture.mock.calls[1] as unknown[])[0] as Record<
    string,
    unknown
  >;
  expect(second).toMatchObject({
    html: '',
    width: 100.5,
    height: 50,
    timeoutMs: 15000,
    background: '#1a2b3c',
    maxPixels: 640,
  });
  expect(second.requestId).not.toBe(request.requestId);
  capture.mockResolvedValueOnce({...OK, isBlank: true});
  await expect(
    AstryxPageSnapshots.capture(
      {html: '<body></body>'},
      {width: 10, height: 10},
    ),
  ).resolves.toMatchObject({ok: true, isBlank: true});
});

test('only {html} is a source, and every option is checked before anything crosses (invalid-option), with no upper limit of our own', async () => {
  const capture = jest.fn(async () => OK);
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1, isSupported: true}),
    capture,
  } as unknown as Spec);
  const refused = [
    [{svg: '<svg/>'}, {width: 1, height: 1}],
    [
      {html: '<p/>', baseUrl: 'https://example.com'},
      {width: 1, height: 1},
    ],
    [{uri: 'https://example.com'}, {width: 1, height: 1}],
    [{html: 42}, {width: 1, height: 1}],
    [null, {width: 1, height: 1}],
    [{html: ''}, {width: 0, height: 1}],
    [{html: ''}, {width: 1, height: -1}],
    [{html: ''}, {width: Infinity, height: 1}],
    [{html: ''}, {width: Number.NaN, height: 1}],
    [{html: ''}, {width: 1, height: 1, timeoutMs: 0}],
    [{html: ''}, {width: 1, height: 1, timeoutMs: Infinity}],
    [{html: ''}, {width: 1, height: 1, background: 'white'}],
    [{html: ''}, {width: 1, height: 1, background: '#fff'}],
    [{html: ''}, {width: 1, height: 1, background: '#ffffff80'}],
    [{html: ''}, {width: 1, height: 1, maxPixels: 0}],
    [{html: ''}, {width: 1, height: 1, maxPixels: 10.5}],
    [{html: ''}, null],
  ] as const;
  for (const [source, options] of refused) {
    await expect(
      AstryxPageSnapshots.capture(source as never, options as never),
    ).resolves.toMatchObject({ok: false, reason: 'invalid-option'});
  }
  expect(capture).not.toHaveBeenCalled();
  // Large sizes, long windows and long documents cross: the native side refuses only above the platform's own bitmap limit.
  await AstryxPageSnapshots.capture(
    {html: 'x'.repeat(2_000_000)},
    {width: 20_000, height: 20_000, timeoutMs: 600_000, maxPixels: 50_000},
  );
  expect(capture).toHaveBeenCalledTimes(1);
});

test('an aborted signal is cancelled before anything crosses; aborting while it runs sends cancel with the same id; the listener goes after', async () => {
  let finish: (
    value: typeof OK | {status: string; reason: string; message: string},
  ) => void = () => undefined;
  const capture = jest.fn(() => new Promise(resolve => (finish = resolve)));
  const cancel = jest.fn(async () => {
    finish({status: 'cancelled', reason: '', message: ''});
    return {status: 'ok', reason: '', message: ''};
  });
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1, isSupported: true}),
    capture,
    cancel,
  } as unknown as Spec);
  const early = signal();
  early.abort();
  await expect(
    AstryxPageSnapshots.capture(
      {html: ''},
      {width: 1, height: 1, signal: early},
    ),
  ).resolves.toEqual({ok: false, reason: 'cancelled'});
  expect(capture).not.toHaveBeenCalled();
  const live = signal();
  const pending = AstryxPageSnapshots.capture(
    {html: '<p>slow</p>'},
    {width: 1, height: 1, signal: live},
  );
  await Promise.resolve();
  expect(live.listenerCount).toBe(1);
  live.abort();
  await expect(pending).resolves.toEqual({ok: false, reason: 'cancelled'});
  const sent = ((capture.mock.calls[0] as unknown[])[0] as {requestId: string})
    .requestId;
  expect(cancel).toHaveBeenCalledWith({requestId: sent});
  expect(live.listenerCount).toBe(0);
  expect(live.removeEventListener).toHaveBeenCalledTimes(1);
});

test('the reasons pass through, an unknown one is error; a common one stays; a throw resolves error; absent is no-module, an older binary unsupported', async () => {
  const capture = jest.fn(async () => OK as Record<string, unknown>);
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1, isSupported: true}),
    capture,
  } as unknown as Spec);
  for (const reason of [
    'timeout',
    'unsupported-content',
    'unavailable',
    'invalid-option',
    'not-allowed',
  ]) {
    capture.mockResolvedValueOnce({status: 'error', reason, message: 'm'});
    await expect(
      AstryxPageSnapshots.capture({html: ''}, {width: 1, height: 1}),
    ).resolves.toEqual({ok: false, reason, message: 'm'});
  }
  capture.mockResolvedValueOnce({
    status: 'error',
    reason: 'something-new',
    message: 'later',
  });
  await expect(
    AstryxPageSnapshots.capture({html: ''}, {width: 1, height: 1}),
  ).resolves.toEqual({ok: false, reason: 'error', message: 'later'});
  capture.mockRejectedValueOnce(new Error('boom'));
  await expect(
    AstryxPageSnapshots.capture({html: ''}, {width: 1, height: 1}),
  ).resolves.toMatchObject({ok: false, reason: 'error', message: 'boom'});
  setPageSnapshotsModuleForTesting(null);
  await expect(
    AstryxPageSnapshots.capture({html: ''}, {width: 1, height: 1}),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
  setPageSnapshotsModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  await expect(
    AstryxPageSnapshots.capture({html: ''}, {width: 1, height: 1}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
});

test('the object is a member of the web capability module and the testing double records what it saw', async () => {
  const {AstryxPlatform} = require('../index') as typeof import('../index');
  expect(AstryxPlatform.capability('web')?.AstryxPageSnapshots).toBe(
    AstryxPageSnapshots,
  );
  const {mockPageSnapshots, pageSnapshotsState, mockPlatform} =
    require('../testing/index') as typeof import('../testing/index');
  const double = mockPageSnapshots();
  expect(double.isAvailable()).toBe(true);
  const page = await double.capture(
    {html: '<h1>Hi</h1>'},
    {width: 390, height: 292, maxPixels: 640},
  );
  expect(page).toMatchObject({ok: true, isBlank: false, width: 640});
  const again = await double.capture(
    {html: '<h1>Hi</h1>'},
    {width: 390, height: 292, maxPixels: 640},
  );
  if (page.ok && again.ok) expect(again.name).toBe(page.name);
  await expect(
    double.capture(
      {html: '<!doctype html><body><!-- none --></body>'},
      {width: 10, height: 10},
    ),
  ).resolves.toMatchObject({ok: true, isBlank: true});
  expect(pageSnapshotsState().captures.map(capture => capture.html)).toEqual([
    '<h1>Hi</h1>',
    '<h1>Hi</h1>',
    '<!doctype html><body><!-- none --></body>',
  ]);
  mockPlatform({pageSnapshots: 'absent'});
  expect(AstryxPageSnapshots.isAvailable()).toBe(false);
  await expect(
    AstryxPageSnapshots.capture({html: ''}, {width: 1, height: 1}),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
});
