// Copyright (c) Meta Platforms, Inc. and affiliates.

// pickFiles(), filePickerSources() and the library's filePicker engine over a mocked TurboModule. The system pickers
// themselves (PHPicker, the camera, the document picker; Android's Photo Picker and OpenDocument) are simulator and
// device evidence, not Jest facts.
import type {PickResult, Spec} from '../specs/NativeAstryxFilePicker';
import {parseAccept} from './accept';
import {
  AstryxFilePicker,
  filePickerSources,
  pickFiles,
  setFilePickerModuleForTesting,
  toPickOptions,
} from './filePicker';
import {mockPlatform} from '../testing';

afterEach(() => setFilePickerModuleForTesting(undefined));

const REQUEST = {
  source: 'photos',
  isMultiple: true,
  limit: 3,
  media: 'images',
  mimeTypes: ['image/*'],
  extensions: ['heic'],
} as const;

function fake(
  result: Partial<PickResult>,
  sources: string[] = ['photos', 'camera', 'files'],
) {
  const pick = jest.fn(async () => ({
    status: '',
    files: [],
    reason: '',
    message: '',
    ...result,
  }));
  const module = {getSources: jest.fn(() => sources), pick} as unknown as Spec;
  setFilePickerModuleForTesting(module);
  return {module, pick};
}

test('without the native module (Jest, web, a host app without the native code): no sources, unavailable, never a rejection', async () => {
  setFilePickerModuleForTesting(null);
  expect(filePickerSources()).toEqual([]);
  await expect(pickFiles(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  expect(AstryxFilePicker.isAvailable()).toBe(false);
  expect(AstryxFilePicker.sources()).toEqual([]);
});

test('the request crosses as the spec options; picked records map to PickedFile in an ok result', async () => {
  const {pick} = fake({
    status: 'picked',
    files: [
      {
        uri: 'file:///tmp/AstryxFilePicker/1/IMG_0001.jpeg',
        name: 'IMG_0001.jpeg',
        size: 2_400_000,
        type: 'image/jpeg',
      },
      {
        uri: 'file:///tmp/AstryxFilePicker/2/notes',
        name: 'notes',
        size: -1,
        type: '',
      },
    ],
  });
  await expect(pickFiles({...REQUEST, limit: 2.7})).resolves.toEqual({
    ok: true,
    files: [
      {
        uri: 'file:///tmp/AstryxFilePicker/1/IMG_0001.jpeg',
        name: 'IMG_0001.jpeg',
        size: 2_400_000,
        type: 'image/jpeg',
      },
      {uri: 'file:///tmp/AstryxFilePicker/2/notes', name: 'notes', size: 0},
    ],
  });
  expect(pick).toHaveBeenCalledWith(
    {
      source: 'photos',
      multiple: true,
      limit: 2,
      media: 'images',
      mimeTypes: ['image/*'],
      extensions: ['heic'],
    },
    expect.any(Function),
  );
});

test('cancel, an empty pick, the native reasons, an unknown reason and a thrown error', async () => {
  fake({status: 'cancelled'});
  await expect(pickFiles(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'cancelled',
  });
  fake({status: 'picked', files: []});
  await expect(pickFiles(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'cancelled',
  });
  fake({status: 'unavailable', reason: 'permission-denied'});
  await expect(pickFiles({...REQUEST, source: 'camera'})).resolves.toEqual({
    ok: false,
    reason: 'permission-denied',
  });
  fake({status: 'unavailable', reason: 'busy'});
  await expect(pickFiles(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'busy',
  });
  fake({status: 'unavailable', reason: 'something-new', message: 'detail'});
  await expect(pickFiles(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'detail',
  });
  setFilePickerModuleForTesting({
    getSources: () => ['photos'],
    pick: async () => Promise.reject(new Error('boom')),
  } as unknown as Spec);
  await expect(pickFiles(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
});

test('a source the device does not offer is refused by the platform with its message (the camera without NSCameraUsageDescription, on a simulator, on Android)', async () => {
  const {pick} = fake(
    {
      status: 'unavailable',
      reason: 'unsupported-source',
      message: 'NSCameraUsageDescription is not declared',
    },
    ['photos', 'files'],
  );
  await expect(pickFiles({...REQUEST, source: 'camera'})).resolves.toEqual({
    ok: false,
    reason: 'unsupported-source',
    message: 'NSCameraUsageDescription is not declared',
  });
  expect(pick).toHaveBeenCalledTimes(1);
  expect(AstryxFilePicker.sources()).toEqual(['photos', 'files']);
});

test('the request has defaults (one file, the platform limit, any media and file): pick({source}) is the hello world', async () => {
  const {pick} = fake({status: 'cancelled'});
  await pickFiles({source: 'photos'});
  expect(pick).toHaveBeenCalledWith(
    {
      source: 'photos',
      multiple: false,
      limit: 0,
      media: 'all',
      mimeTypes: [],
      extensions: [],
    },
    expect.any(Function),
  );
});

test('accept is parsed once into the document picker filters and the media the photo picker offers; the deprecated lists still cross', () => {
  expect(parseAccept(undefined)).toEqual({
    media: 'all',
    mimeTypes: [],
    extensions: [],
  });
  expect(parseAccept('.PDF, application/pdf')).toEqual({
    media: null,
    mimeTypes: ['application/pdf'],
    extensions: ['pdf'],
  });
  expect(parseAccept(['image/*', '.mov'])).toEqual({
    media: 'all',
    mimeTypes: ['image/*'],
    extensions: ['mov'],
  });
  expect(parseAccept('.jpg,.heic')).toEqual({
    media: 'images',
    mimeTypes: [],
    extensions: ['jpg', 'heic'],
  });
  expect(parseAccept('*/*,.pdf')).toEqual({
    media: 'all',
    mimeTypes: [],
    extensions: [],
  });
  expect(toPickOptions({source: 'files', accept: 'image/*,.pdf'})).toEqual({
    source: 'files',
    multiple: false,
    limit: 0,
    media: 'images',
    mimeTypes: ['image/*'],
    extensions: ['pdf'],
  });
  // An explicit `media` wins over what `accept` implies; a PDF-only accept offers `all` media when the caller still asks for photos.
  expect(
    toPickOptions({source: 'photos', accept: '.pdf', media: 'videos'}),
  ).toMatchObject({media: 'videos'});
  expect(toPickOptions({source: 'photos', accept: '.pdf'})).toMatchObject({
    media: 'all',
  });
  // Until 0.2.0 the parsed lists may be given directly; with `accept` beside them, `accept` wins (the new name does).
  expect(
    toPickOptions({
      source: 'files',
      mimeTypes: ['text/plain'],
      extensions: ['md'],
    }),
  ).toMatchObject({mimeTypes: ['text/plain'], extensions: ['md']});
  expect(
    toPickOptions({
      source: 'files',
      accept: '.pdf',
      mimeTypes: ['text/plain'],
      extensions: ['md'],
    }),
  ).toMatchObject({mimeTypes: [], extensions: ['pdf']});
});

test('sources keep the native order, drop unknown names, and a throwing probe offers none', () => {
  fake({}, ['photos', 'scanner', 'files']);
  expect(filePickerSources()).toEqual(['photos', 'files']);
  setFilePickerModuleForTesting({
    getSources: () => {
      throw new Error('no');
    },
    pick: jest.fn(),
  } as unknown as Spec);
  expect(filePickerSources()).toEqual([]);
  expect(AstryxFilePicker.isAvailable()).toBe(false);
});

test('AstryxFilePicker reads the module at each call: the test seam applies', async () => {
  fake({status: 'cancelled'}, ['photos', 'files']);
  expect(AstryxFilePicker.isAvailable()).toBe(true);
  expect(AstryxFilePicker.version()).toBeNull(); // the fake has no getConstants (a first-release binary)
  expect(AstryxFilePicker.sources()).toEqual(['photos', 'files']);
  await expect(AstryxFilePicker.pick(REQUEST)).resolves.toEqual({
    ok: false,
    reason: 'cancelled',
  });
});

test('onLoading from the native side reaches the caller once (the iOS photo picker closed before its items load)', async () => {
  const pick = jest.fn(async (_options: unknown, onLoading: () => void) => {
    onLoading();
    onLoading();
    return {
      status: 'picked',
      files: [
        {uri: 'file:///v.mov', name: 'v.mov', size: 9, type: 'video/quicktime'},
      ],
      reason: '',
      message: '',
    };
  });
  setFilePickerModuleForTesting({
    getSources: () => ['photos'],
    pick,
  } as unknown as Spec);
  const onLoading = jest.fn();
  await expect(
    AstryxFilePicker.pick(REQUEST, {onLoading}),
  ).resolves.toMatchObject({files: [{name: 'v.mov'}]});
  expect(onLoading).toHaveBeenCalledTimes(1);
  // Without events the callback is a no-op.
  await expect(pickFiles(REQUEST)).resolves.toMatchObject({
    files: [{name: 'v.mov'}],
  });
});

test('version 2: the calling surface crosses as the optional rootTag request key (absent when there is none)', async () => {
  const {pick} = fake({status: 'cancelled'});
  await pickFiles({...REQUEST, rootTag: 11});
  expect(pick.mock.calls[0]).toEqual([
    expect.objectContaining({source: 'photos', rootTag: 11}),
    expect.any(Function),
  ]);
  await pickFiles(REQUEST);
  expect((pick.mock.calls[1] as unknown[])[0]).not.toHaveProperty('rootTag');
});

test('isAvailable crosses the bridge once per module instance (cached), and probes again when the module changes', () => {
  const getSources = jest.fn(() => ['photos', 'files']);
  const mock = mockPlatform({filePicker: {getSources}});
  expect(AstryxFilePicker.isAvailable()).toBe(true);
  expect(AstryxFilePicker.isAvailable()).toBe(true);
  expect(AstryxFilePicker.isAvailable()).toBe(true);
  expect(getSources).toHaveBeenCalledTimes(1);
  // `sources()` still reads live (the menu's order and set are the device's now).
  expect(AstryxFilePicker.sources()).toEqual(['photos', 'files']);
  expect(getSources).toHaveBeenCalledTimes(2);
  mock.restore();
  const none = jest.fn(() => []);
  const empty = mockPlatform({filePicker: {getSources: none}});
  expect(AstryxFilePicker.isAvailable()).toBe(false);
  expect(AstryxFilePicker.isAvailable()).toBe(false);
  expect(none).toHaveBeenCalledTimes(1);
  empty.restore();
  expect(AstryxFilePicker.isAvailable()).toBe(false);
});

test('media-details: a photo or video carries its size, length and date when the binary sends them; bad values are dropped', async () => {
  fake({
    status: 'picked',
    files: [
      {
        uri: 'file:///v.mov',
        name: 'v.mov',
        size: 9,
        type: 'video/quicktime',
        width: 1080,
        height: 1920,
        duration: 7.5,
        creationDate: 1_793_714_709_000,
      },
      {
        uri: 'file:///p.jpg',
        name: 'p.jpg',
        size: 9,
        type: 'image/jpeg',
        width: 300,
        height: 200,
        duration: 0,
      },
      {
        uri: 'file:///x.jpg',
        name: 'x.jpg',
        size: 9,
        type: 'image/jpeg',
        width: Number.NaN,
        height: -1,
        duration: Number.POSITIVE_INFINITY,
      },
    ],
  });
  await expect(pickFiles(REQUEST)).resolves.toEqual({
    ok: true,
    files: [
      {
        uri: 'file:///v.mov',
        name: 'v.mov',
        size: 9,
        type: 'video/quicktime',
        width: 1080,
        height: 1920,
        duration: 7.5,
        creationDate: 1_793_714_709_000,
      },
      {
        uri: 'file:///p.jpg',
        name: 'p.jpg',
        size: 9,
        type: 'image/jpeg',
        width: 300,
        height: 200,
        duration: 0,
      },
      {uri: 'file:///x.jpg', name: 'x.jpg', size: 9, type: 'image/jpeg'},
    ],
  });
});
