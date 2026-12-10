// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxBarcode over mocked modules: the absent module and an older binary (every method optional), the request passed
 * through, the result read defensively (unknown types and malformed codes dropped, closed reasons), and a module that
 * throws. The decoding itself is the native side's (Vision, ZXing): the simulator and emulator check.
 */
import {
  AstryxBarcode,
  decodeImageCodes,
  imageDecodeResult,
  isImageDecodingAvailable,
  setBarcodeModuleForTesting,
} from './decodeImage';
import type {Spec} from '../specs/camera/NativeAstryxBarcode';
import {CODE_TYPES} from '../index';

afterEach(() => setBarcodeModuleForTesting(undefined));

const code = (over: Record<string, unknown> = {}) => ({
  type: 'qr',
  value: 'hello',
  x: 1,
  y: 2,
  width: 30,
  height: 30,
  ...over,
});
const REQUEST = {uri: 'file:///a.png', types: ['qr'] as const};

it('absent (Jest, web) and older binaries: unavailable, and decoding resolves no-module', async () => {
  expect(AstryxBarcode.isAvailable()).toBe(false);
  expect(AstryxBarcode.version()).toBeNull();
  await expect(AstryxBarcode.decodeImage(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  setBarcodeModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(AstryxBarcode.isAvailable()).toBe(false);
  expect(AstryxBarcode.version()).toBe(1);
  await expect(AstryxBarcode.decodeImage(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  // The module is here but its decoder cannot run on this device: not available, and decoding says `unavailable`.
  const decodeImage = jest.fn();
  setBarcodeModuleForTesting({
    getConstants: () => ({version: 1}),
    isSupported: () => false,
    decodeImage,
  } as unknown as Spec);
  expect(AstryxBarcode.isAvailable()).toBe(false);
  await expect(AstryxBarcode.decodeImage(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'unavailable',
    message: expect.any(String),
  });
  expect(decodeImage).not.toHaveBeenCalled();
});

it('passes the request and maps the codes (boxes in the image’s pixels, with its size)', async () => {
  const decodeImage = jest.fn(() =>
    Promise.resolve({
      status: 'found',
      codes: [code(), code({type: 'ean13', value: '4006381333931'})],
      imageWidth: 800,
      imageHeight: 600,
      reason: '',
      message: '',
    }),
  );
  setBarcodeModuleForTesting({
    getConstants: () => ({version: 1}),
    isSupported: () => true,
    decodeImage,
  } as unknown as Spec);
  expect(AstryxBarcode.isAvailable()).toBe(true);
  await expect(
    AstryxBarcode.decodeImage({
      uri: 'content://media/1',
      types: ['qr', 'ean13'],
    }),
  ).resolves.toEqual({
    ok: true,
    codes: [
      {type: 'qr', value: 'hello', bounds: {x: 1, y: 2, width: 30, height: 30}},
      {
        type: 'ean13',
        value: '4006381333931',
        bounds: {x: 1, y: 2, width: 30, height: 30},
      },
    ],
    imageSize: {width: 800, height: 600},
  });
  expect(decodeImage).toHaveBeenCalledWith({
    uri: 'content://media/1',
    types: ['qr', 'ean13'],
  });
  // `types` omitted: every type.
  await AstryxBarcode.decodeImage({uri: 'content://media/2'});
  expect(decodeImage).toHaveBeenLastCalledWith({
    uri: 'content://media/2',
    types: [...CODE_TYPES],
  });
});

it('reads the result defensively: unknown types, empty values and broken boxes dropped; none is an empty list; reasons closed', () => {
  expect(
    imageDecodeResult({
      status: 'found',
      codes: [
        code({type: 'hologram'}),
        code({value: ''}),
        code({x: Number.NaN}),
        code(),
      ] as never,
      imageWidth: 10,
      imageHeight: 10,
    }),
  ).toEqual({
    ok: true,
    codes: [
      {type: 'qr', value: 'hello', bounds: {x: 1, y: 2, width: 30, height: 30}},
    ],
    imageSize: {width: 10, height: 10},
  });
  expect(
    imageDecodeResult({
      status: 'none',
      codes: [],
      imageWidth: 10,
      imageHeight: 10,
    }),
  ).toEqual({ok: true, codes: [], imageSize: {width: 10, height: 10}});
  expect(
    imageDecodeResult({
      status: 'failed',
      reason: 'unreadable',
      message: 'The image could not be read.',
    }),
  ).toEqual({
    ok: false,
    reason: 'unreadable',
    message: 'The image could not be read.',
  });
  expect(
    imageDecodeResult({
      status: 'unavailable',
      reason: 'a-new-reason',
      message: '',
    }),
  ).toEqual({ok: false, reason: 'error'});
  expect(imageDecodeResult(null)).toEqual({ok: false, reason: 'error'});
});

it('a module that throws resolves error (never rejects)', async () => {
  setBarcodeModuleForTesting({
    getConstants: () => ({version: 1}),
    decodeImage: () => Promise.reject(new Error('boom')),
  } as unknown as Spec);
  await expect(AstryxBarcode.decodeImage(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
});

it('the deprecated functions answer through the object (one build)', async () => {
  expect(isImageDecodingAvailable()).toBe(false);
  await expect(decodeImageCodes(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
});

test('version 2: not-allowed (a project path outside its own files) passes through', () => {
  expect(
    imageDecodeResult({
      status: 'failed',
      reason: 'not-allowed',
      message: 'A Preview project decodes only its own files',
    }),
  ).toEqual({
    ok: false,
    reason: 'not-allowed',
    message: 'A Preview project decodes only its own files',
  });
});
