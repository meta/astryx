// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPhotoLibrary over a mocked TurboModule (null: absent; {getConstants} alone: a binary without the methods) and
// over the `/testing` fake (scripted assets, access states, paging, export, cancel, change events). What PhotoKit and
// MediaStore answer on a device is simulator and emulator evidence (XCTest AstryxPhotoLibraryTests; the Android JVM
// suite PhotoPagesTest).
import {Platform} from 'react-native';
import {AstryxPhotoLibrary, accessResult, assetFrom} from './photoLibrary';
import type {Spec} from '../specs/photos/NativeAstryxPhotoLibrary';
import {
  emitPhotoLibraryChange,
  mockPhotoLibrary,
  mockPlatform,
  photoExports,
  photoSaves,
  resetPlatformForTesting,
  scriptPhotoLibrary,
  setPhotoLibraryModuleForTesting,
} from '../testing/index';

afterEach(() => resetPlatformForTesting());

/** A minimal AbortController stand-in (the signal shape exportAssets reads). */
function controller() {
  const listeners = new Set<() => void>();
  const signal = {
    aborted: false,
    addEventListener: (_: 'abort', listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: 'abort', listener: () => void) =>
      listeners.delete(listener),
  };
  return {
    signal,
    abort: () => {
      signal.aborted = true;
      listeners.forEach(listener => listener());
    },
    listeners,
  };
}

const ASSETS = [
  {id: 'a', creationDate: 3_000},
  {
    id: 'b',
    creationDate: 5_000,
    mediaType: 'video' as const,
    duration: 12.5,
    width: 1920,
    height: 1080,
  },
  {id: 'c', creationDate: 4_000},
  {id: 'd', creationDate: 1_000, exportReason: 'download-failed' as const},
  {id: 'e', creationDate: 2_000},
];

test('the module not linked: not-linked', async () => {
  mockPlatform({
    platformInfo: 'current',
    linked: ['media'],
    photoLibrary: 'absent',
  });
  await expect(AstryxPhotoLibrary.getAccess()).resolves.toMatchObject({
    ok: false,
    reason: 'not-linked',
  });
});

test('paging: newest first, pageSize at a time, the cursor continues and ends null; mediaTypes filter', async () => {
  mockPhotoLibrary();
  scriptPhotoLibrary({assets: ASSETS});
  const first = await AstryxPhotoLibrary.listAssets({pageSize: 2});
  if (!first.ok) {
    throw new Error(first.reason);
  }
  expect(first.assets.map(asset => asset.id)).toEqual(['b', 'c']);
  expect(first.assets[0]).toEqual({
    id: 'b',
    mediaType: 'video',
    width: 1920,
    height: 1080,
    creationDate: 5_000,
    duration: 12.5,
  });
  const second = await AstryxPhotoLibrary.listAssets({
    pageSize: 2,
    cursor: first.nextCursor,
  });
  if (!second.ok) {
    throw new Error(second.reason);
  }
  expect(second.assets.map(asset => asset.id)).toEqual(['a', 'e']);
  const last = await AstryxPhotoLibrary.listAssets({
    pageSize: 2,
    cursor: second.nextCursor,
  });
  if (!last.ok) {
    throw new Error(last.reason);
  }
  expect(last.assets.map(asset => asset.id)).toEqual(['d']);
  expect(last.nextCursor).toBeNull();
  // A page larger than the library returns all of it: pageSize is a page, never a ceiling of ours.
  const all = await AstryxPhotoLibrary.listAssets({pageSize: 10_000});
  expect(all.ok && all.assets.length).toBe(5);
  const videos = await AstryxPhotoLibrary.listAssets({mediaTypes: ['video']});
  expect(videos.ok && videos.assets.map(asset => asset.id)).toEqual(['b']);
  await expect(
    AstryxPhotoLibrary.listAssets({cursor: 'bogus'}),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-option'});
});

test('a cursor from before a library change is stale-cursor (the fake pages by position, as iOS does)', async () => {
  mockPhotoLibrary();
  scriptPhotoLibrary({assets: ASSETS});
  const first = await AstryxPhotoLibrary.listAssets({pageSize: 2});
  if (!first.ok) {
    throw new Error(first.reason);
  }
  emitPhotoLibraryChange();
  await expect(
    AstryxPhotoLibrary.listAssets({pageSize: 2, cursor: first.nextCursor}),
  ).resolves.toMatchObject({ok: false, reason: 'stale-cursor'});
  const again = await AstryxPhotoLibrary.listAssets({pageSize: 2});
  expect(again.ok && again.assets.map(asset => asset.id)).toEqual(['b', 'c']);
});

test('bad options are invalid-option before anything crosses', async () => {
  const listAssets = jest.fn();
  const exportAssets = jest.fn();
  setPhotoLibraryModuleForTesting({
    getConstants: () => ({version: 1}),
    listAssets,
    exportAssets,
  } as unknown as Spec);
  for (const options of [
    {pageSize: 0},
    {pageSize: -1},
    {pageSize: 2.5},
    {pageSize: '60'},
    {mediaTypes: []},
    {mediaTypes: ['audio']},
    {cursor: 7},
  ]) {
    await expect(
      AstryxPhotoLibrary.listAssets(options as never),
    ).resolves.toMatchObject({ok: false, reason: 'invalid-option'});
  }
  for (const [ids, options] of [
    [[], {}],
    [[''], {}],
    [['a'], {format: 'png'}],
    [['a'], {maxPixels: 0}],
    [['a'], {maxPixels: 1.5}],
    [['a'], {quality: -0.1}],
    [['a'], {quality: 1.1}],
  ] as const) {
    await expect(
      AstryxPhotoLibrary.exportAssets(ids as never, options as never),
    ).resolves.toMatchObject({ok: false, reason: 'invalid-option'});
  }
  expect(listAssets).not.toHaveBeenCalled();
  expect(exportAssets).not.toHaveBeenCalled();
});

test('the wire: one request object each, defaults filled in', async () => {
  const listAssets = jest.fn(async () => ({
    status: 'ok',
    reason: '',
    message: '',
    assets: [
      {
        id: 'x',
        mediaType: 'image',
        width: 10,
        height: 20,
        creationDate: -1,
        duration: 0,
      },
      {id: '', mediaType: 'image'},
      {id: 'y', mediaType: 'audio'},
    ],
    nextCursor: '',
  }));
  const exportAssets = jest.fn(async () => ({
    status: 'ok',
    reason: '',
    message: '',
    files: [],
    failures: [],
  }));
  setPhotoLibraryModuleForTesting({
    getConstants: () => ({version: 1}),
    listAssets,
    exportAssets,
  } as unknown as Spec);
  const page = await AstryxPhotoLibrary.listAssets();
  expect(listAssets).toHaveBeenCalledWith({
    cursor: '',
    pageSize: 60,
    mediaTypes: ['image', 'video'],
  });
  // Records without an id or with an unknown media type are dropped; an unknown date is null.
  expect(page).toEqual({
    ok: true,
    assets: [
      {
        id: 'x',
        mediaType: 'image',
        width: 10,
        height: 20,
        creationDate: null,
        duration: 0,
      },
    ],
    nextCursor: null,
  });
  await AstryxPhotoLibrary.exportAssets(['x']);
  expect(exportAssets).toHaveBeenCalledWith({
    requestId: expect.stringMatching(/^photos-/),
    ids: ['x'],
    format: 'jpeg',
    maxPixels: 0,
    quality: 0.85,
    allowNetwork: true,
  });
  await AstryxPhotoLibrary.exportAssets(['x'], {
    format: 'original',
    maxPixels: 512,
    quality: 0.5,
    allowNetwork: false,
  });
  expect(exportAssets).toHaveBeenLastCalledWith({
    requestId: expect.stringMatching(/^photos-/),
    ids: ['x'],
    format: 'original',
    maxPixels: 512,
    quality: 0.5,
    allowNetwork: false,
  });
});

test('export: files in order, a per-asset failure never fails the rest, progress reported', async () => {
  mockPhotoLibrary();
  scriptPhotoLibrary({assets: ASSETS});
  const onProgress = jest.fn();
  const result = await AstryxPhotoLibrary.exportAssets(
    ['c', 'd', 'gone', 'b'],
    {maxPixels: 1008, onProgress},
  );
  if (!result.ok) {
    throw new Error(result.reason);
  }
  expect(
    result.files.map(file => [file.id, file.mimeType, file.width, file.height]),
  ).toEqual([
    ['c', 'image/jpeg', 1008, 756],
    ['b', 'video/mp4', 1920, 1080],
  ]);
  expect(result.files[0]!.file).toMatch(
    /^file:\/\/\/.*\/photo-[0-9a-f]+\.jpg$/,
  );
  expect(result.failures).toEqual([
    {id: 'd', reason: 'download-failed', message: expect.any(String)},
    {id: 'gone', reason: 'missing', message: expect.any(String)},
  ]);
  expect(
    onProgress.mock.calls.map(([event]) => [
      event.id,
      event.index,
      event.count,
      event.fraction,
    ]),
  ).toEqual([
    ['c', 0, 4, 1],
    ['b', 3, 4, 1],
  ]);
  const original = await AstryxPhotoLibrary.exportAssets(['a'], {
    format: 'original',
  });
  expect(original.ok && original.files[0]!.mimeType).toBe('image/heic');
});

test('export cancel: an aborted signal before is cancelled without crossing; an abort in flight cancels it', async () => {
  mockPhotoLibrary();
  scriptPhotoLibrary({assets: ASSETS});
  const before = controller();
  before.abort();
  await expect(
    AstryxPhotoLibrary.exportAssets(['a'], {signal: before.signal}),
  ).resolves.toEqual({ok: false, reason: 'cancelled', files: [], failures: []});
  expect(photoExports()).toHaveLength(0);
  const during = controller();
  const pending = AstryxPhotoLibrary.exportAssets(['a', 'c'], {
    signal: during.signal,
  });
  during.abort();
  const result = await pending;
  expect(result).toMatchObject({ok: false, reason: 'cancelled'});
  expect(photoExports().map(entry => entry.status)).toEqual(['cancelled']);
  expect(during.listeners.size).toBe(0);
});

test('change events reach listeners until removed', () => {
  mockPhotoLibrary();
  const listener = jest.fn();
  const subscription = AstryxPhotoLibrary.addChangeListener(listener);
  emitPhotoLibraryChange();
  emitPhotoLibraryChange('access');
  expect(listener.mock.calls).toEqual([
    [{reason: 'library'}],
    [{reason: 'access'}],
  ]);
  subscription.remove();
  emitPhotoLibraryChange();
  expect(listener).toHaveBeenCalledTimes(2);
});

test('native answers are read defensively', () => {
  expect(
    accessResult({
      status: 'ok',
      reason: '',
      message: '',
      access: 'sideways',
      canAsk: true,
    }),
  ).toMatchObject({ok: false, reason: 'error'});
  expect(
    accessResult({status: 'error', reason: 'not-allowed', message: 'Preview'}),
  ).toEqual({ok: false, reason: 'not-allowed', message: 'Preview'});
  expect(
    accessResult({status: 'error', reason: 'gremlins', message: ''}),
  ).toEqual({ok: false, reason: 'error'});
  expect(
    assetFrom({
      id: 'z',
      mediaType: 'video',
      width: -3,
      height: 'x',
      creationDate: 9,
      duration: -1,
    }),
  ).toEqual({
    id: 'z',
    mediaType: 'video',
    width: 0,
    height: 0,
    creationDate: 9,
    duration: 0,
  });
  expect(assetFrom(null)).toBeNull();
});

test('albums: the albums holding the asked media with their counts; listAssets({albumId}) pages one album; an unknown album is not-found', async () => {
  mockPhotoLibrary();
  scriptPhotoLibrary({
    assets: [
      {id: 'a', creationDate: 3_000, albums: ['trip']},
      {
        id: 'b',
        creationDate: 5_000,
        mediaType: 'video',
        duration: 4,
        albums: ['trip', 'clips'],
      },
      {id: 'c', creationDate: 4_000},
    ],
    albums: [
      {id: 'trip', title: 'Trip'},
      {id: 'clips', title: 'Videos', kind: 'smart'},
      {id: 'empty', title: 'Empty'},
    ],
  });
  expect(await AstryxPhotoLibrary.listAlbums()).toEqual({
    ok: true,
    albums: [
      {id: 'trip', title: 'Trip', kind: 'user', count: 2},
      {id: 'clips', title: 'Videos', kind: 'smart', count: 1},
    ],
  });
  expect(await AstryxPhotoLibrary.listAlbums({mediaTypes: ['image']})).toEqual({
    ok: true,
    albums: [{id: 'trip', title: 'Trip', kind: 'user', count: 1}],
  });
  const page = await AstryxPhotoLibrary.listAssets({albumId: 'trip'});
  expect(page.ok && page.assets.map(asset => asset.id)).toEqual(['b', 'a']);
  expect(await AstryxPhotoLibrary.listAssets({albumId: 'nope'})).toMatchObject({
    ok: false,
    reason: 'not-found',
  });
  expect(await AstryxPhotoLibrary.listAlbums({mediaTypes: []})).toMatchObject({
    ok: false,
    reason: 'invalid-option',
  });
});

test('asset info: the stored file name, type and size; an unknown id is not-found; a binary without it is unsupported', async () => {
  mockPhotoLibrary();
  scriptPhotoLibrary({
    assets: [
      {id: 'a', name: 'IMG_0042.HEIC'},
      {id: 'v', mediaType: 'video'},
    ],
  });
  expect(await AstryxPhotoLibrary.getAssetInfo('a')).toEqual({
    ok: true,
    id: 'a',
    name: 'IMG_0042.HEIC',
    mimeType: 'image/heic',
    size: 2048,
  });
  expect(await AstryxPhotoLibrary.getAssetInfo('v')).toMatchObject({
    ok: true,
    name: 'IMG_0002.MOV',
    mimeType: 'video/quicktime',
  });
  expect(await AstryxPhotoLibrary.getAssetInfo('zzz')).toMatchObject({
    ok: false,
    reason: 'not-found',
  });
  expect(await AstryxPhotoLibrary.getAssetInfo('')).toMatchObject({
    ok: false,
    reason: 'invalid-option',
  });
  setPhotoLibraryModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(await AstryxPhotoLibrary.getAssetInfo('a')).toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
  expect(await AstryxPhotoLibrary.listAlbums()).toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
});

test('albums and asset info read defensively: an unknown kind or a missing id is dropped; size -1 and an empty type read as null', async () => {
  setPhotoLibraryModuleForTesting({
    getConstants: () => ({version: 1}),
    listAlbums: async () => ({
      status: 'ok',
      reason: '',
      message: '',
      albums: [
        {id: 'x', title: 'X', kind: 'smart', count: 3},
        {id: '', title: 'no id', kind: 'user', count: 1},
        {id: 'y', title: 'Y', kind: 'folder', count: 1},
      ],
    }),
    getAssetInfo: async () => ({
      status: 'ok',
      reason: '',
      message: '',
      id: 'a',
      name: 'IMG.jpg',
      mimeType: '',
      size: -1,
    }),
  } as unknown as Spec);
  expect(await AstryxPhotoLibrary.listAlbums()).toEqual({
    ok: true,
    albums: [{id: 'x', title: 'X', kind: 'smart', count: 3}],
  });
  expect(await AstryxPhotoLibrary.getAssetInfo('a')).toEqual({
    ok: true,
    id: 'a',
    name: 'IMG.jpg',
    mimeType: null,
    size: null,
  });
});

test('save to library: an image or a video file added, its new id answered and listed; the media type from the file or the caller', async () => {
  mockPhotoLibrary();
  scriptPhotoLibrary({assets: [{id: 'a', creationDate: 1_000}]});
  expect(
    await AstryxPhotoLibrary.saveToLibrary('file:///tmp/camera/photo-1.jpg'),
  ).toEqual({ok: true, id: 'saved-1', mediaType: 'image'});
  expect(
    await AstryxPhotoLibrary.saveToLibrary('file:///tmp/camera/take.MOV'),
  ).toEqual({ok: true, id: 'saved-2', mediaType: 'video'});
  expect(
    await AstryxPhotoLibrary.saveToLibrary('file:///tmp/download', {
      mediaType: 'image',
    }),
  ).toEqual({ok: true, id: 'saved-3', mediaType: 'image'});
  expect(photoSaves().map(entry => [entry.mediaType, entry.status])).toEqual([
    ['', 'ok'],
    ['', 'ok'],
    ['image', 'ok'],
  ]);
  const page = await AstryxPhotoLibrary.listAssets();
  expect(page.ok && page.assets.map(asset => asset.id)).toEqual(
    expect.arrayContaining(['a', 'saved-1', 'saved-2', 'saved-3']),
  );
});

test('save to library: named failures, never a silent success', async () => {
  mockPhotoLibrary();
  scriptPhotoLibrary({missingFiles: ['file:///tmp/gone.jpg']});
  const reason = async (
    uri: string,
    options?: {mediaType?: 'image' | 'video'},
  ) => {
    const result = await AstryxPhotoLibrary.saveToLibrary(uri, options);
    return result.ok ? 'ok' : result.reason;
  };
  expect(await reason('file:///tmp/gone.jpg')).toBe('not-found');
  expect(await reason('file:///tmp/notes.pdf')).toBe('unsupported-type');
  expect(await reason('file:///tmp/notes.pdf', {mediaType: 'image'})).toBe(
    'ok',
  );
  scriptPhotoLibrary({addAccess: 'denied'});
  expect(await reason('file:///tmp/photo.jpg')).toBe('denied');
  // The add-only access is its own: no read access is needed or asked.
  scriptPhotoLibrary({access: 'undetermined'});
  expect(await reason('file:///tmp/photo.jpg')).toBe('ok');
  expect((await AstryxPhotoLibrary.getAccess()).ok && 'undetermined').toBe(
    'undetermined',
  );
  scriptPhotoLibrary({saveDeclared: false});
  expect(await reason('file:///tmp/photo.jpg')).toBe('not-declared');
});

test('save to library: bad requests are invalid-option before anything crosses; content:// is Android only', async () => {
  mockPhotoLibrary();
  const before = photoSaves().length;
  for (const uri of [
    '',
    '/tmp/photo.jpg',
    'https://example.com/a.jpg',
    'content://media/external/images/media/1',
  ]) {
    const result = await AstryxPhotoLibrary.saveToLibrary(uri);
    expect(result.ok ? '' : result.reason).toBe('invalid-option');
  }
  const typed = await AstryxPhotoLibrary.saveToLibrary('file:///tmp/a.jpg', {
    mediaType: 'audio' as never,
  });
  expect(typed.ok ? '' : typed.reason).toBe('invalid-option');
  expect(photoSaves().length).toBe(before);
  const os = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
  try {
    expect(
      await AstryxPhotoLibrary.saveToLibrary(
        'content://com.example.provider/shared/photo.png',
      ),
    ).toMatchObject({ok: true, mediaType: 'image'});
  } finally {
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  }
});

test('save to library: without the module no-module, a binary without it unsupported, native answers read defensively', async () => {
  setPhotoLibraryModuleForTesting(null);
  expect(
    await AstryxPhotoLibrary.saveToLibrary('file:///tmp/a.jpg'),
  ).toMatchObject({ok: false, reason: 'no-module'});
  setPhotoLibraryModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(
    await AstryxPhotoLibrary.saveToLibrary('file:///tmp/a.jpg'),
  ).toMatchObject({ok: false, reason: 'unsupported'});
  const requests: unknown[] = [];
  let answer: Record<string, unknown> = {};
  setPhotoLibraryModuleForTesting({
    getConstants: () => ({version: 1}),
    saveToLibrary: async (request: unknown) => {
      requests.push(request);
      return answer;
    },
  } as unknown as Spec);
  answer = {status: 'ok', reason: '', message: '', id: '', mediaType: 'video'};
  expect(await AstryxPhotoLibrary.saveToLibrary('file:///tmp/a.mp4')).toEqual({
    ok: true,
    id: null,
    mediaType: 'video',
  });
  expect(requests).toEqual([{uri: 'file:///tmp/a.mp4', mediaType: ''}]);
  answer = {status: 'ok', reason: '', message: '', id: 'x', mediaType: 'audio'};
  expect(
    await AstryxPhotoLibrary.saveToLibrary('file:///tmp/a.mp4'),
  ).toMatchObject({ok: false, reason: 'error'});
  answer = {status: 'error', reason: 'something-new', message: 'm'};
  expect(
    await AstryxPhotoLibrary.saveToLibrary('file:///tmp/a.mp4'),
  ).toMatchObject({ok: false, reason: 'error', message: 'm'});
  for (const known of [
    'not-declared',
    'denied',
    'unsupported-type',
    'not-found',
    'no-space',
    'io',
    'invalid-option',
    'not-allowed',
    'unavailable',
    'error',
  ]) {
    answer = {status: 'error', reason: known, message: ''};
    const result = await AstryxPhotoLibrary.saveToLibrary('file:///tmp/a.mp4');
    expect(result.ok ? '' : result.reason).toBe(known);
  }
  answer = {status: 'ok', reason: '', message: '', id: 'x', mediaType: 'image'};
  await AstryxPhotoLibrary.saveToLibrary('file:///tmp/a', {mediaType: 'image'});
  expect(requests[requests.length - 1]).toEqual({
    uri: 'file:///tmp/a',
    mediaType: 'image',
  });
});
