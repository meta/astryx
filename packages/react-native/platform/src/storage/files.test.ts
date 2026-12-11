// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFiles over a mocked TurboModule. The document picker, the share sheet, the create-document picker and the
// FileProvider are simulator and emulator evidence, not Jest facts.
import {AstryxFiles, setFilesModuleForTesting} from './files';
import type {Spec} from '../specs/NativeAstryxFiles';

afterEach(() => setFilesModuleForTesting(undefined));

function fake(overrides: Partial<Record<keyof Spec, unknown>>) {
  const module = {getConstants: () => ({version: 1}), ...overrides};
  setFilesModuleForTesting(module as unknown as Spec);
  return module;
}

test('without the module: no-module; an older binary: unsupported and not available (every method runs only from Files 2)', async () => {
  setFilesModuleForTesting(null);
  expect(AstryxFiles.isAvailable()).toBe(false);
  expect(AstryxFiles.version()).toBeNull();
  await expect(AstryxFiles.write('a.txt', 'x')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  setFilesModuleForTesting({} as unknown as Spec);
  await expect(AstryxFiles.saveAs('file:///a')).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
  // A Files 1 binary has no cache-directory methods: `isAvailable()` is false there, `version()` says why.
  setFilesModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(AstryxFiles.isAvailable()).toBe(false);
  expect(AstryxFiles.version()).toBe(1);
  await expect(AstryxFiles.list()).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
  setFilesModuleForTesting({
    getConstants: () => ({version: 2}),
  } as unknown as Spec);
  expect(AstryxFiles.isAvailable()).toBe(true);
});

test('cache writes and reads cross as one request object, encoding only when given', async () => {
  const writeCache = jest.fn(async () => ({
    status: 'ok',
    uri: 'file:///caches/AstryxFiles/app/a.pdf',
    size: 3,
    reason: '',
    message: '',
  }));
  const readCache = jest.fn(async () => ({
    status: 'found',
    data: 'AQID',
    uri: 'file:///caches/AstryxFiles/app/a.pdf',
    reason: '',
    message: '',
  }));
  const removeCache = jest.fn(async () => ({
    status: 'ok',
    uri: '',
    size: 0,
    reason: '',
    message: '',
  }));
  fake({writeCache, readCache, removeCache});
  await expect(
    AstryxFiles.write('a.pdf', 'AQID', {encoding: 'base64'}),
  ).resolves.toEqual({
    ok: true,
    uri: 'file:///caches/AstryxFiles/app/a.pdf',
    size: 3,
  });
  expect(writeCache).toHaveBeenCalledWith({
    name: 'a.pdf',
    data: 'AQID',
    encoding: 'base64',
  });
  await expect(
    AstryxFiles.read('a.pdf', {encoding: 'base64'}),
  ).resolves.toEqual({
    ok: true,
    data: 'AQID',
    uri: 'file:///caches/AstryxFiles/app/a.pdf',
  });
  await expect(AstryxFiles.remove('a.pdf')).resolves.toEqual({ok: true});
  expect(removeCache).toHaveBeenCalledWith({name: 'a.pdf'});
  // The first release's names stay until 0.8.0 and reach the same calls.
  await expect(
    AstryxFiles.writeCache('a.pdf', 'AQID', {encoding: 'base64'}),
  ).resolves.toMatchObject({ok: true, size: 3});
  await expect(AstryxFiles.readCache('a.pdf')).resolves.toMatchObject({
    ok: true,
    data: 'AQID',
  });
  await expect(AstryxFiles.removeCache('a.pdf')).resolves.toEqual({ok: true});
});

test('a missing cache file is a null read; an invalid name is data, not a throw', async () => {
  fake({
    readCache: jest.fn(async () => ({
      status: 'missing',
      data: '',
      uri: '',
      reason: '',
      message: '',
    })),
    writeCache: jest.fn(async () => ({
      status: 'error',
      uri: '',
      size: 0,
      reason: 'invalid-name',
      message: 'A file name, without a path',
    })),
  });
  await expect(AstryxFiles.read('nope')).resolves.toEqual({
    ok: true,
    data: null,
    uri: null,
  });
  await expect(AstryxFiles.write('../x', 'y')).resolves.toEqual({
    ok: false,
    reason: 'invalid-name',
    message: 'A file name, without a path',
  });
});

test("saveAs resolves the copy's URI and share resolves ok once the sheet opened; cancelled is the one non-error failure; unavailable carries its reason; rootTag crosses when given", async () => {
  const exportFile = jest
    .fn()
    .mockResolvedValueOnce({
      status: 'saved',
      uri: 'file:///private/var/Documents/report.pdf',
      reason: '',
      message: '',
    })
    .mockResolvedValueOnce({
      status: 'cancelled',
      uri: '',
      reason: '',
      message: '',
    })
    .mockResolvedValueOnce({
      status: 'unavailable',
      uri: '',
      reason: 'busy',
      message: 'Another export is open',
    })
    .mockResolvedValueOnce({status: 'shared', uri: '', reason: '', message: ''})
    .mockResolvedValueOnce({status: 'saved', uri: '', reason: '', message: ''})
    .mockResolvedValueOnce({
      status: 'shared',
      uri: '',
      isCompleted: true,
      reason: '',
      message: '',
    })
    .mockResolvedValueOnce({
      status: 'shared',
      uri: '',
      isCompleted: 'yes',
      reason: '',
      message: '',
    });
  fake({exportFile});
  await expect(
    AstryxFiles.saveAs('file:///tmp/r.pdf', {name: 'report.pdf', rootTag: 11}),
  ).resolves.toEqual({
    ok: true,
    uri: 'file:///private/var/Documents/report.pdf',
  });
  expect(exportFile).toHaveBeenLastCalledWith({
    uri: 'file:///tmp/r.pdf',
    mode: 'save',
    name: 'report.pdf',
    rootTag: 11,
  });
  await expect(AstryxFiles.saveAs('file:///tmp/r.pdf')).resolves.toEqual({
    ok: false,
    reason: 'cancelled',
  });
  expect(exportFile).toHaveBeenLastCalledWith({
    uri: 'file:///tmp/r.pdf',
    mode: 'save',
  });
  await expect(AstryxFiles.share('file:///tmp/r.pdf')).resolves.toEqual({
    ok: false,
    reason: 'busy',
    message: 'Another export is open',
  });
  // Android, and a binary before the field: the sheet opened, completion unknown — never a "Shared" confirmation.
  await expect(
    AstryxFiles.share('file:///tmp/r.pdf', {mimeType: 'application/pdf'}),
  ).resolves.toEqual({ok: true, isCompleted: null});
  expect(exportFile).toHaveBeenLastCalledWith({
    uri: 'file:///tmp/r.pdf',
    mode: 'share',
    mimeType: 'application/pdf',
  });
  // A save that names no location is an error, never a success without its URI.
  await expect(AstryxFiles.saveAs('file:///tmp/r.pdf')).resolves.toMatchObject({
    ok: false,
    reason: 'error',
  });
  // iOS: an activity completed. A non-boolean key reads as unknown.
  await expect(AstryxFiles.share('file:///tmp/r.pdf')).resolves.toEqual({
    ok: true,
    isCompleted: true,
  });
  await expect(AstryxFiles.share('file:///tmp/r.pdf')).resolves.toEqual({
    ok: true,
    isCompleted: null,
  });
});

test('exportFile (deprecated until 0.8.0) keeps its outcome shape over the same native call', async () => {
  const exportFile = jest
    .fn()
    .mockResolvedValueOnce({
      status: 'saved',
      uri: 'file:///private/var/Documents/report.pdf',
      reason: '',
      message: '',
    })
    .mockResolvedValueOnce({
      status: 'shared',
      uri: '',
      isCompleted: true,
      reason: '',
      message: '',
    });
  fake({exportFile});
  await expect(
    AstryxFiles.exportFile('file:///tmp/r.pdf', {
      mode: 'save',
      name: 'report.pdf',
    }),
  ).resolves.toEqual({
    ok: true,
    outcome: 'saved',
    uri: 'file:///private/var/Documents/report.pdf',
  });
  expect(exportFile).toHaveBeenLastCalledWith({
    uri: 'file:///tmp/r.pdf',
    mode: 'save',
    name: 'report.pdf',
  });
  await expect(
    AstryxFiles.exportFile('file:///tmp/r.pdf', {mode: 'share'}),
  ).resolves.toEqual({ok: true, outcome: 'shared', uri: null});
});

test('download: a hand-set Origin never crosses (any case)', async () => {
  const downloadToCache = jest.fn(async () => ({
    status: 'ok',
    uri: 'file:///caches/AstryxFiles/app/abc.pdf',
    name: 'abc.pdf',
    size: 1,
    mimeType: 'application/pdf',
    httpStatus: 200,
  }));
  setFilesModuleForTesting({
    getConstants: () => ({version: 3}),
    downloadToCache,
  } as unknown as Spec);
  await AstryxFiles.download('https://example.com/a.pdf', {
    headers: {
      Origin: 'https://evil.example',
      ' origin ': 'x',
      ORIGIN: 'y',
      'X-Astryx-Origin': 'project',
      Accept: 'application/pdf',
    },
  });
  expect(downloadToCache).toHaveBeenCalledWith(
    expect.objectContaining({
      headers: [{name: 'Accept', value: 'application/pdf'}],
    }),
  );
});

test('download: the request crosses with headers as name/value pairs; the deprecated trimTo trims after', async () => {
  const downloadToCache = jest.fn(async () => ({
    status: 'ok',
    uri: 'file:///caches/AstryxFiles/app/abc.pdf',
    name: 'abc.pdf',
    size: 2048,
    mimeType: 'application/pdf',
    httpStatus: 200,
    reason: '',
    message: '',
  }));
  const trimCache = jest.fn(async () => ({
    status: 'ok',
    removedCount: 1,
    removedBytes: 10,
    remainingBytes: 2048,
    reason: '',
    message: '',
  }));
  fake({downloadToCache, trimCache});
  await expect(
    AstryxFiles.download('https://example.com/a.pdf', {
      headers: {Authorization: 'Bearer t'},
      trimTo: 4096,
    }),
  ).resolves.toEqual({
    ok: true,
    uri: 'file:///caches/AstryxFiles/app/abc.pdf',
    name: 'abc.pdf',
    size: 2048,
    mimeType: 'application/pdf',
    httpStatus: 200,
  });
  expect(downloadToCache).toHaveBeenCalledWith({
    url: 'https://example.com/a.pdf',
    headers: [{name: 'Authorization', value: 'Bearer t'}],
  });
  expect(trimCache).toHaveBeenCalledWith({maxBytes: 4096});
});

test('download failures carry the reason and the HTTP status', async () => {
  fake({
    downloadToCache: jest.fn(async () => ({
      status: 'error',
      uri: '',
      name: '',
      size: 0,
      mimeType: '',
      httpStatus: 404,
      reason: 'http',
      message: 'HTTP 404',
    })),
  });
  await expect(
    AstryxFiles.download('https://example.com/missing'),
  ).resolves.toEqual({
    ok: false,
    reason: 'http',
    message: 'HTTP 404',
    httpStatus: 404,
  });
});

test('list, trim and clear read their results defensively; the *Cache names and the bare prefix string stay until 0.8.0', async () => {
  const listCache = jest.fn(async () => ({
    status: 'ok',
    directory: 'file:///caches/AstryxFiles/app/',
    entries: [
      {
        name: 'b.jpg',
        uri: 'file:///caches/AstryxFiles/app/b.jpg',
        size: 30,
        usedAt: 2000,
      },
      {
        name: 'a.pdf',
        uri: 'file:///caches/AstryxFiles/app/a.pdf',
        size: 10,
        usedAt: 1000,
      },
    ],
    totalBytes: 40,
    reason: '',
    message: '',
  }));
  const trimCache = jest.fn(async () => ({
    status: 'ok',
    removedCount: 1,
    removedBytes: 10,
    remainingBytes: 30,
    reason: '',
    message: '',
  }));
  const clearCache = jest.fn(async () => ({
    status: 'ok',
    removedCount: 2,
    removedBytes: 40,
    remainingBytes: 0,
    reason: '',
    message: '',
  }));
  fake({listCache, trimCache, clearCache});
  await expect(AstryxFiles.list()).resolves.toEqual({
    ok: true,
    directory: 'file:///caches/AstryxFiles/app/',
    entries: [
      {
        name: 'b.jpg',
        uri: 'file:///caches/AstryxFiles/app/b.jpg',
        size: 30,
        usedAt: 2000,
      },
      {
        name: 'a.pdf',
        uri: 'file:///caches/AstryxFiles/app/a.pdf',
        size: 10,
        usedAt: 1000,
      },
    ],
    totalBytes: 40,
  });
  await expect(
    AstryxFiles.trim({maxBytes: 32, maxAgeMs: 86_400_000}),
  ).resolves.toEqual({
    ok: true,
    removedCount: 1,
    removedBytes: 10,
    remainingBytes: 30,
  });
  expect(trimCache).toHaveBeenCalledWith({maxBytes: 32, maxAgeMs: 86_400_000});
  await expect(AstryxFiles.clear({prefix: 'a'})).resolves.toEqual({
    ok: true,
    removedCount: 2,
    removedBytes: 40,
    remainingBytes: 0,
  });
  expect(clearCache).toHaveBeenCalledWith({prefix: 'a'});
  // The *Cache names and the bare prefix string are the deprecated forms (until 0.8.0); they reach the same calls.
  await AstryxFiles.clearCache('b');
  expect(clearCache).toHaveBeenLastCalledWith({prefix: 'b'});
  await AstryxFiles.listCache({prefix: 'c'});
  expect(listCache).toHaveBeenLastCalledWith({prefix: 'c'});
  await AstryxFiles.trimCache({maxBytes: 1});
  expect(trimCache).toHaveBeenLastCalledWith({maxBytes: 1});
  await AstryxFiles.listCache({prefix: 'a'});
  expect(listCache).toHaveBeenLastCalledWith({prefix: 'a'});
});

function fakeV3(overrides: Partial<Record<keyof Spec, unknown>>) {
  const listeners: Array<(event: unknown) => void> = [];
  const module = {
    getConstants: () => ({version: 3}),
    onDownloadProgress: jest.fn((listener: (event: unknown) => void) => {
      listeners.push(listener);
      return {remove: () => listeners.splice(listeners.indexOf(listener), 1)};
    }),
    ...overrides,
  };
  setFilesModuleForTesting(module as unknown as Spec);
  return {
    module,
    emit: (event: unknown) =>
      listeners.slice().forEach(listener => listener(event)),
    listeners,
  };
}

const OK = {
  status: 'ok',
  uri: 'file:///c/a.pdf',
  name: 'a.pdf',
  size: 3,
  mimeType: '',
  httpStatus: 200,
  reason: '',
  message: '',
};

class TestSignal {
  aborted = false;
  private listeners: Array<() => void> = [];
  addEventListener(_type: 'abort', listener: () => void) {
    this.listeners.push(listener);
  }
  removeEventListener(_type: 'abort', listener: () => void) {
    this.listeners = this.listeners.filter(entry => entry !== listener);
  }
  abort() {
    this.aborted = true;
    this.listeners.forEach(listener => listener());
  }
  get listenerCount() {
    return this.listeners.length;
  }
}

test('download version 3: redirect, credentials and timeout cross with a download id; progress for this id only; the listener goes after', async () => {
  let resolveDownload: (value: unknown) => void = () => undefined;
  const downloadToCache = jest.fn(
    () => new Promise(resolve => (resolveDownload = resolve)),
  );
  const {emit, listeners} = fakeV3({downloadToCache});
  const onProgress = jest.fn();
  const pending = AstryxFiles.download('https://example.com/a.pdf', {
    redirect: 'same-origin',
    credentials: 'include',
    timeoutMs: 5000,
    onProgress,
  });
  const request = (downloadToCache.mock.calls[0] as unknown[])[0] as Record<
    string,
    unknown
  >;
  expect(request).toMatchObject({
    url: 'https://example.com/a.pdf',
    redirect: 'same-origin',
    credentials: 'include',
    timeoutMs: 5000,
    reportsProgress: true,
  });
  expect(typeof request.downloadId).toBe('string');
  emit({downloadId: request.downloadId, receivedBytes: 10, totalBytes: 100});
  emit({downloadId: 'someone-else', receivedBytes: 99, totalBytes: 100});
  emit({downloadId: request.downloadId, receivedBytes: 20, totalBytes: -1});
  expect(onProgress.mock.calls).toEqual([
    [{receivedBytes: 10, totalBytes: 100}],
    [{receivedBytes: 20, totalBytes: null}],
  ]);
  resolveDownload(OK);
  await expect(pending).resolves.toMatchObject({
    ok: true,
    uri: 'file:///c/a.pdf',
  });
  expect(listeners).toHaveLength(0);
});

test('download version 3: aborting the signal cancels natively and resolves cancelled; an aborted signal never starts', async () => {
  let resolveDownload: (value: unknown) => void = () => undefined;
  const downloadToCache = jest.fn(
    () => new Promise(resolve => (resolveDownload = resolve)),
  );
  const cancelDownload = jest.fn(async () => {
    resolveDownload({
      status: 'error',
      uri: '',
      name: '',
      size: 0,
      mimeType: '',
      httpStatus: 0,
      reason: 'cancelled',
      message: '',
    });
    return {status: 'ok', reason: '', message: ''};
  });
  fakeV3({downloadToCache, cancelDownload});
  const signal = new TestSignal();
  const pending = AstryxFiles.download('https://example.com/big.zip', {signal});
  const id = (
    (downloadToCache.mock.calls[0] as unknown[])[0] as {downloadId: string}
  ).downloadId;
  signal.abort();
  await expect(pending).resolves.toEqual({ok: false, reason: 'cancelled'});
  expect(cancelDownload).toHaveBeenCalledWith({downloadId: id});
  expect(signal.listenerCount).toBe(0);
  const aborted = new TestSignal();
  aborted.abort();
  await expect(
    AstryxFiles.download('https://example.com/x', {signal: aborted}),
  ).resolves.toEqual({ok: false, reason: 'cancelled'});
  expect(downloadToCache).toHaveBeenCalledTimes(1);
});

test('download version 3: the new reasons pass through with the HTTP status', async () => {
  const downloadToCache = jest.fn(async () => ({
    status: 'error',
    uri: '',
    name: '',
    size: 0,
    mimeType: '',
    httpStatus: 302,
    reason: 'redirect',
    message: 'A redirect from https to http is refused',
  }));
  fakeV3({downloadToCache});
  await expect(AstryxFiles.download('https://example.com/a')).resolves.toEqual({
    ok: false,
    reason: 'redirect',
    message: 'A redirect from https to http is refused',
    httpStatus: 302,
  });
  downloadToCache.mockResolvedValueOnce({
    status: 'error',
    uri: '',
    name: '',
    size: 0,
    mimeType: '',
    httpStatus: 0,
    reason: 'timeout',
    message: 'No data for 60 s',
  });
  await expect(
    AstryxFiles.download('https://example.com/a'),
  ).resolves.toMatchObject({ok: false, reason: 'timeout'});
});

test('download on an older binary: signal, progress, timeout, credentials or a non-default redirect is unsupported (the binary predates the option: the common reason, never a quietly weaker download); plain options still work', async () => {
  const downloadToCache = jest.fn(async () => OK);
  fake({downloadToCache});
  await expect(
    AstryxFiles.download('https://example.com/a', {timeoutMs: 1000}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(
    AstryxFiles.download('https://example.com/a', {redirect: 'error'}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(
    AstryxFiles.download('https://example.com/a', {
      onProgress: () => undefined,
    }),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(
    AstryxFiles.download('https://example.com/a', {credentials: 'omit'}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(
    AstryxFiles.download('https://example.com/a', {credentials: 'include'}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  expect(downloadToCache).not.toHaveBeenCalled();
  await expect(
    AstryxFiles.download('https://example.com/a', {redirect: 'follow'}),
  ).resolves.toMatchObject({ok: true});
  expect(downloadToCache).toHaveBeenLastCalledWith({
    url: 'https://example.com/a',
  });
});
