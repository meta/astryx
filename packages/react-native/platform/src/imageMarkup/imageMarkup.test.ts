// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxImageMarkup: the presented flow over the iOS module (one call, one settled result), the result mapping, the
// unsupported paths (Android, no module, a module without `markup`, `isSupported` false) and the testing fake.
import {Platform} from 'react-native';
import type {
  ImageMarkupNativeResult,
  ImageMarkupRequest as NativeRequest,
  Spec,
} from '../specs/NativeAstryxImageMarkup';
import {
  imageMarkupRequests,
  mockImageMarkup,
  mockPlatform,
  resetPlatformForTesting,
  scriptImageMarkup,
} from '../testing';
import {
  AstryxImageMarkup,
  markupImage,
  setImageMarkupModuleForTesting,
} from './imageMarkup';

const EMPTY: ImageMarkupNativeResult = {
  status: 'ok',
  reason: '',
  message: '',
  uri: '',
  width: 0,
  height: 0,
  contentType: '',
};

function fakeModule(
  answer: Partial<ImageMarkupNativeResult>,
  constants: {isSupported?: boolean} = {},
): {spec: Spec; asked: NativeRequest[]} {
  const asked: NativeRequest[] = [];
  const spec: Spec = {
    getConstants: () => ({version: 1, ...constants}),
    markup: async request => {
      asked.push(request);
      return {...EMPTY, ...answer};
    },
  };
  return {spec, asked};
}

const os = Platform.OS;
function on(platform: 'ios' | 'android') {
  Object.defineProperty(Platform, 'OS', {value: platform, configurable: true});
}

afterEach(() => {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  setImageMarkupModuleForTesting(undefined);
  resetPlatformForTesting();
});

test('a saved flow resolves the new file, its pixel size and the source format', async () => {
  on('ios');
  const fake = fakeModule({
    uri: 'file:///cache/markup-1.jpg',
    width: 4032,
    height: 3024,
    contentType: 'image/jpeg',
  });
  setImageMarkupModuleForTesting(fake.spec);
  expect(AstryxImageMarkup.isAvailable()).toBe(true);
  expect(AstryxImageMarkup.version()).toBe(1);
  expect(AstryxImageMarkup.supports('markup')).toBe(true);
  const result = await AstryxImageMarkup.markupImage({
    uri: 'file:///photos/a.jpg',
    rootTag: 11,
  });
  expect(result).toEqual({
    ok: true,
    uri: 'file:///cache/markup-1.jpg',
    width: 4032,
    height: 3024,
    contentType: 'image/jpeg',
  });
  expect(fake.asked).toEqual([{uri: 'file:///photos/a.jpg', rootTag: 11}]);
});

test('the request carries no rootTag key when the caller gives none', async () => {
  on('ios');
  const fake = fakeModule({
    uri: 'file:///cache/markup-1.png',
    width: 1,
    height: 1,
    contentType: 'image/png',
  });
  setImageMarkupModuleForTesting(fake.spec);
  await markupImage({uri: 'file:///a.png'});
  expect(fake.asked).toEqual([{uri: 'file:///a.png'}]);
});

test('closing without saving is `cancelled`, not an error', async () => {
  on('ios');
  setImageMarkupModuleForTesting(
    fakeModule({status: 'cancelled', reason: 'cancelled'}).spec,
  );
  expect(await markupImage({uri: 'file:///a.png'})).toEqual({
    ok: false,
    reason: 'cancelled',
  });
});

test.each([
  ['invalid-option', 'A file:// URL'],
  ['unreadable', 'No image could be read there'],
  ['unsupported-format', 'Only PNG and JPEG images can be marked up'],
  ['no-window', 'No surface to present over'],
  ['busy', 'A markup flow is already open'],
  ['not-allowed', 'This project may not read that file'],
])(
  'the platform reason %s comes through with its message',
  async (reason, message) => {
    on('ios');
    setImageMarkupModuleForTesting(
      fakeModule({status: 'error', reason, message}).spec,
    );
    expect(await markupImage({uri: 'file:///a.png'})).toEqual({
      ok: false,
      reason,
      message,
    });
  },
);

test('an unknown reason maps to `error`; an `ok` without a picture is an error, never a success', async () => {
  on('ios');
  setImageMarkupModuleForTesting(
    fakeModule({status: 'error', reason: 'disk-on-fire', message: 'x'}).spec,
  );
  expect(await markupImage({uri: 'file:///a.png'})).toEqual({
    ok: false,
    reason: 'error',
    message: 'x',
  });
  setImageMarkupModuleForTesting(
    fakeModule({status: 'ok', uri: 'file:///x.gif', contentType: 'image/gif'})
      .spec,
  );
  const odd = await markupImage({uri: 'file:///a.png'});
  expect(odd.ok).toBe(false);
  if (!odd.ok) expect(odd.reason).toBe('error');
});

test('a URL that is not a file, or a bad rootTag, is refused in JavaScript before the platform is asked', async () => {
  on('ios');
  const fake = fakeModule({
    uri: 'file:///x.png',
    width: 1,
    height: 1,
    contentType: 'image/png',
  });
  setImageMarkupModuleForTesting(fake.spec);
  expect(await markupImage({uri: 'https://example.invalid/a.png'})).toEqual({
    ok: false,
    reason: 'invalid-option',
    message: 'A file:// URL',
  });
  expect(await markupImage({uri: 'file:///a.png', rootTag: -1})).toEqual({
    ok: false,
    reason: 'invalid-option',
    message: 'rootTag: a root tag',
  });
  expect(await markupImage({uri: 'file:///a.png', rootTag: 1.5})).toMatchObject(
    {ok: false, reason: 'invalid-option'},
  );
  expect(fake.asked).toEqual([]);
});

test('pixel sizes that are not finite whole numbers read 0', async () => {
  on('ios');
  setImageMarkupModuleForTesting(
    fakeModule({
      uri: 'file:///x.png',
      width: Number.NaN,
      height: 7.6,
      contentType: 'image/png',
    }).spec,
  );
  expect(await markupImage({uri: 'file:///a.png'})).toMatchObject({
    ok: true,
    width: 0,
    height: 8,
  });
});

test('a module that throws resolves `error` (nothing rejects)', async () => {
  on('ios');
  setImageMarkupModuleForTesting({
    getConstants: () => ({version: 1}),
    markup: async () => {
      throw new Error('boom');
    },
  });
  expect(await markupImage({uri: 'file:///a.png'})).toEqual({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
});

test('Android: not supported and `no-module` at once, even with a module handle present', async () => {
  on('android');
  const fake = fakeModule({uri: 'file:///x.png', contentType: 'image/png'});
  setImageMarkupModuleForTesting(fake.spec);
  expect(AstryxImageMarkup.isAvailable()).toBe(false);
  expect(AstryxImageMarkup.supports('markup')).toBe(false);
  expect(await markupImage({uri: 'file:///a.png'})).toEqual({
    ok: false,
    reason: 'no-module',
  });
  expect(fake.asked).toEqual([]);
});

test('an older binary without the module: not supported, version null, `no-module`', async () => {
  on('ios');
  setImageMarkupModuleForTesting(null);
  expect(AstryxImageMarkup.isAvailable()).toBe(false);
  expect(AstryxImageMarkup.version()).toBeNull();
  expect(AstryxImageMarkup.supports('markup')).toBe(false);
  expect(await markupImage({uri: 'file:///a.png'})).toEqual({
    ok: false,
    reason: 'no-module',
  });
});

test('a module without `markup`, or one that says it is not supported: `unsupported`, nothing presented', async () => {
  on('ios');
  setImageMarkupModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(AstryxImageMarkup.supports('markup')).toBe(false);
  const missing = await markupImage({uri: 'file:///a.png'});
  expect(missing.ok).toBe(false);
  if (!missing.ok) expect(missing.reason).toBe('unsupported');
  const fake = fakeModule({}, {isSupported: false});
  setImageMarkupModuleForTesting(fake.spec);
  expect(AstryxImageMarkup.supports('markup')).toBe(false);
  const refused = await markupImage({uri: 'file:///a.png'});
  expect(refused.ok).toBe(false);
  if (!refused.ok) expect(refused.reason).toBe('unsupported');
  expect(fake.asked).toEqual([]);
});

test('Jest without a mock: the module is absent', async () => {
  expect(AstryxImageMarkup.supports('markup')).toBe(false);
  expect(await markupImage({uri: 'file:///a.png'})).toEqual({
    ok: false,
    reason: 'no-module',
  });
});

test('the testing fake: saves at once in the source format, scripts the next answer, records the URLs asked', async () => {
  on('ios');
  const markup = mockImageMarkup();
  expect(markup.supports('markup')).toBe(true);
  expect(await markup.markupImage({uri: 'file:///a.JPG'})).toEqual({
    ok: true,
    uri: 'file:///astryx-files/app/markup-1.jpg',
    width: 1024,
    height: 768,
    contentType: 'image/jpeg',
  });
  expect(await markup.markupImage({uri: 'file:///b.png'})).toMatchObject({
    ok: true,
    contentType: 'image/png',
  });
  scriptImageMarkup({width: 10, height: 20});
  expect(await markup.markupImage({uri: 'file:///c.png'})).toMatchObject({
    ok: true,
    width: 10,
    height: 20,
  });
  scriptImageMarkup({status: 'cancelled', reason: 'cancelled'});
  expect(await markup.markupImage({uri: 'file:///d.png'})).toEqual({
    ok: false,
    reason: 'cancelled',
  });
  scriptImageMarkup({
    status: 'error',
    reason: 'unsupported-format',
    message: 'GIF',
  });
  expect(await markup.markupImage({uri: 'file:///e.gif'})).toEqual({
    ok: false,
    reason: 'unsupported-format',
    message: 'GIF',
  });
  expect(
    await markup.markupImage({uri: 'https://example.invalid/f.png'}),
  ).toEqual({ok: false, reason: 'invalid-option', message: 'A file:// URL'});
  expect(imageMarkupRequests()).toEqual([
    'file:///a.JPG',
    'file:///b.png',
    'file:///c.png',
    'file:///d.png',
    'file:///e.gif',
  ]);
});

test('mockPlatform without the key leaves the module absent; with it, the fake answers', async () => {
  on('ios');
  mockPlatform({});
  expect(AstryxImageMarkup.supports('markup')).toBe(false);
  mockPlatform({imageMarkup: 'current'});
  expect(AstryxImageMarkup.supports('markup')).toBe(true);
  expect((await markupImage({uri: 'file:///a.png'})).ok).toBe(true);
});
