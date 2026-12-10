// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxClipboard's results: a read answers the text (`null` for empty); a Preview project's refused read (the native
 * module rejects with code `not-allowed`, W2b) answers `{ok: false, reason: 'not-allowed'}`, any other rejection `error`;
 * nothing rejects through the wrapper.
 */
import {AstryxClipboard} from '../index';
import type {Spec as ClipboardSpec} from '../specs/NativeAstryxClipboard';
import {mockPlatform, resetClipboardForTesting} from '../testing';

function withClipboard(getString: () => Promise<string>) {
  resetClipboardForTesting();
  return mockPlatform({
    native: {
      clipboard: {
        getConstants: () => ({version: 1}),
        isSupported: () => true,
        setString: () => undefined,
        getString,
      },
    } as never,
  });
}

test('a read answers the text, and null for an empty pasteboard', async () => {
  const mock = withClipboard(async () => 'copied');
  expect(await AstryxClipboard.getString()).toEqual({
    ok: true,
    value: 'copied',
  });
  mock.restore();
  const empty = withClipboard(async () => '');
  expect(await AstryxClipboard.getString()).toEqual({ok: true, value: null});
  empty.restore();
});

test('a refused read (code not-allowed) is not-allowed; another rejection is error', async () => {
  const refused = withClipboard(() =>
    Promise.reject(
      Object.assign(new Error('Reading the clipboard was not allowed.'), {
        code: 'not-allowed',
      }),
    ),
  );
  expect(await AstryxClipboard.getString()).toEqual({
    ok: false,
    reason: 'not-allowed',
    message: 'Reading the clipboard was not allowed.',
  });
  refused.restore();
  const broken = withClipboard(() => Promise.reject(new Error('boom')));
  expect(await AstryxClipboard.getString()).toEqual({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
  broken.restore();
});

describe('write (Clipboard 2): a dropped write is not-allowed, never a silent ok', () => {
  afterEach(() => resetClipboardForTesting());

  test('a Clipboard 2 binary: write lands in the pasteboard (the current fake), and the deprecated setString goes the same way', async () => {
    const mock = mockPlatform({clipboard: 'current'});
    expect(AstryxClipboard.version()).toBe(1);
    expect(await AstryxClipboard.write({text: 'copied'})).toEqual({ok: true});
    expect(await AstryxClipboard.getString()).toEqual({
      ok: true,
      value: 'copied',
    });
    expect(await AstryxClipboard.setString('again')).toEqual({ok: true});
    expect(await AstryxClipboard.getString()).toEqual({
      ok: true,
      value: 'again',
    });
    mock.restore();
  });

  test('the app blocked clipboard-write for this Preview project: not-allowed with the native message; another native error is error', async () => {
    const blocked = mockPlatform({
      clipboard: {
        write: async () => ({
          status: 'error',
          reason: 'not-allowed',
          message: 'The app blocks clipboard-write for this project.',
        }),
      },
    });
    expect(await AstryxClipboard.write({text: 'secret'})).toEqual({
      ok: false,
      reason: 'not-allowed',
      message: 'The app blocks clipboard-write for this project.',
    });
    blocked.restore();
    resetClipboardForTesting();
    const broken = mockPlatform({
      clipboard: {
        write: async () => ({
          status: 'error',
          reason: 'pasteboard-exploded',
          message: 'boom',
        }),
      },
    });
    expect(await AstryxClipboard.write({text: 'x'})).toEqual({
      ok: false,
      reason: 'error',
      message: 'boom',
    });
    broken.restore();
    resetClipboardForTesting();
    const rejecting = mockPlatform({
      clipboard: {write: () => Promise.reject(new Error('bridge'))},
    });
    expect(await AstryxClipboard.write({text: 'x'})).toEqual({
      ok: false,
      reason: 'error',
      message: 'bridge',
    });
    rejecting.restore();
  });

  test('a Clipboard 1 binary (no write): the void setString is used and the write reads ok — the one case that cannot say', async () => {
    const written: string[] = [];
    // A partial shape lays over the current fake, so `write` is unset explicitly to model the first release.
    const legacy = {
      getConstants: () => ({version: 1}),
      isSupported: () => true,
      setString: (text: string) => {
        written.push(text);
      },
      getString: async () => written.at(-1) ?? '',
      write: undefined,
    } as unknown as Partial<ClipboardSpec>;
    const mock = mockPlatform({clipboard: legacy});
    expect(AstryxClipboard.version()).toBe(1);
    expect(await AstryxClipboard.write({text: 'legacy'})).toEqual({ok: true});
    expect(written).toEqual(['legacy']);
    mock.restore();
    resetClipboardForTesting();
    const old = mockPlatform({clipboard: 'old'});
    expect(await AstryxClipboard.write({text: 'first release'})).toEqual({
      ok: true,
    });
    expect(await AstryxClipboard.getString()).toEqual({
      ok: true,
      value: 'first release',
    });
    old.restore();
  });

  test('no module, an unsupported pasteboard, and a non-string text', async () => {
    const absent = mockPlatform({clipboard: 'absent'});
    expect(await AstryxClipboard.write({text: 'x'})).toEqual({
      ok: false,
      reason: 'no-module',
    });
    absent.restore();
    resetClipboardForTesting();
    const unsupported = mockPlatform({clipboard: {isSupported: () => false}});
    expect(AstryxClipboard.isAvailable()).toBe(false);
    expect(await AstryxClipboard.write({text: 'x'})).toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
    unsupported.restore();
    resetClipboardForTesting();
    const current = mockPlatform({clipboard: 'current'});
    expect(
      await AstryxClipboard.write({text: 42 as unknown as string}),
    ).toMatchObject({ok: false, reason: 'error'});
    current.restore();
  });
});

describe('detectPatterns (Clipboard 3): pattern presence without reading the pasteboard', () => {
  afterEach(() => resetClipboardForTesting());

  test('the current fake: only requested keys answer, as the pasteboard holds a URL, a search or a number', async () => {
    const mock = mockPlatform({clipboard: 'current'});
    await AstryxClipboard.write({text: 'https://example.com/a?b=1'});
    expect(
      await AstryxClipboard.detectPatterns(['webURL', 'webSearch', 'number']),
    ).toEqual({ok: true, webURL: true, webSearch: false, number: false});
    await AstryxClipboard.write({text: 'astryx native slider'});
    expect(await AstryxClipboard.detectPatterns(['webSearch'])).toEqual({
      ok: true,
      webSearch: true,
    });
    await AstryxClipboard.write({text: '42.5'});
    expect(await AstryxClipboard.detectPatterns(['number', 'number'])).toEqual({
      ok: true,
      number: true,
    });
    expect(await AstryxClipboard.detectPatterns([])).toEqual({ok: true});
    mock.restore();
  });

  test('the request carries booleans; a key the native side left out (cannot tell) stays out; a non-boolean value is dropped', async () => {
    const requests: unknown[] = [];
    const mock = mockPlatform({
      clipboard: {
        detectPatterns: async (request: object) => {
          requests.push(request);
          return {
            status: 'ok',
            reason: '',
            message: '',
            webURL: true,
            number: 'yes',
          };
        },
      } as never,
    });
    expect(
      await AstryxClipboard.detectPatterns(['webURL', 'webSearch', 'number']),
    ).toEqual({ok: true, webURL: true});
    expect(requests).toEqual([{webURL: true, webSearch: true, number: true}]);
    mock.restore();
  });

  test('a refused clipboard-read is not-allowed; an unknown native reason is error; a rejection is error', async () => {
    const refused = mockPlatform({
      clipboard: {
        detectPatterns: async () => ({
          status: 'error',
          reason: 'not-allowed',
          message:
            'Reading the clipboard was not allowed for this Preview project.',
        }),
      } as never,
    });
    expect(await AstryxClipboard.detectPatterns(['webURL'])).toEqual({
      ok: false,
      reason: 'not-allowed',
      message:
        'Reading the clipboard was not allowed for this Preview project.',
    });
    refused.restore();
    resetClipboardForTesting();
    const odd = mockPlatform({
      clipboard: {
        detectPatterns: async () => ({
          status: 'error',
          reason: 'mystery',
          message: 'boom',
        }),
      } as never,
    });
    expect(await AstryxClipboard.detectPatterns(['webURL'])).toEqual({
      ok: false,
      reason: 'error',
      message: 'boom',
    });
    odd.restore();
    resetClipboardForTesting();
    const rejecting = mockPlatform({
      clipboard: {
        detectPatterns: () => Promise.reject(new Error('bridge')),
      } as never,
    });
    expect(await AstryxClipboard.detectPatterns(['webURL'])).toEqual({
      ok: false,
      reason: 'error',
      message: 'bridge',
    });
    rejecting.restore();
  });

  test('a Clipboard 2 binary is unsupported; no module, an unsupported pasteboard, an unknown pattern and a non-array', async () => {
    const v2 = mockPlatform({
      clipboard: {
        getConstants: () => ({version: 2}),
        detectPatterns: undefined,
      } as never,
    });
    expect(await AstryxClipboard.detectPatterns(['webURL'])).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    v2.restore();
    resetClipboardForTesting();
    const absent = mockPlatform({clipboard: 'absent'});
    expect(await AstryxClipboard.detectPatterns(['webURL'])).toEqual({
      ok: false,
      reason: 'no-module',
    });
    absent.restore();
    resetClipboardForTesting();
    const unsupported = mockPlatform({clipboard: {isSupported: () => false}});
    expect(await AstryxClipboard.detectPatterns(['webURL'])).toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
    unsupported.restore();
    resetClipboardForTesting();
    const current = mockPlatform({clipboard: 'current'});
    expect(
      await AstryxClipboard.detectPatterns(['phone' as never]),
    ).toMatchObject({ok: false, reason: 'error'});
    expect(
      await AstryxClipboard.detectPatterns('webURL' as never),
    ).toMatchObject({ok: false, reason: 'error'});
    current.restore();
  });
});
