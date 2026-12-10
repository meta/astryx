// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPdfModule over a mocked TurboModule (null: absent; {getConstants} alone: a binary before the module's first
// version) and over the `/testing` fake. What a page looks like on a device is simulator and emulator evidence (the
// XCTest AstryxPdfModuleTests and the JVM PdfPageJobsTest cover the native halves).
import {AstryxPdfModule, setPdfModuleForTesting} from './pdfModule';
import type {Spec} from '../specs/pdf/NativeAstryxPdfModule';

afterEach(() => {
  setPdfModuleForTesting(undefined);
  const {resetPlatformForTesting} =
    require('../testing/index') as typeof import('../testing/index');
  resetPlatformForTesting();
});

const OK = {
  status: 'ok',
  reason: '',
  message: '',
  uri: 'file:///c/AstryxFiles/app/pdf-page-ab.png',
  name: 'pdf-page-ab.png',
  width: 495,
  height: 640,
  pageCount: 3,
};

/** A minimal AbortController stand-in (the signal shape renderPage reads). */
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

test('renderPage sends one request object and reads the picture; {uri} and the bare string are the same source', async () => {
  const renderPage = jest.fn(async () => OK);
  setPdfModuleForTesting({
    getConstants: () => ({version: 1}),
    renderPage,
    cancel: jest.fn(),
  } as unknown as Spec);
  expect(AstryxPdfModule.isAvailable()).toBe(true);
  expect(AstryxPdfModule.version()).toBe(1);
  expect(AstryxPdfModule.canRenderPage()).toBe(true);
  await expect(
    AstryxPdfModule.renderPage({uri: 'file:///d/a.pdf'}, {maxPixels: 640}),
  ).resolves.toEqual({
    ok: true,
    file: OK.uri,
    name: OK.name,
    width: 495,
    height: 640,
    pageCount: 3,
  });
  expect(renderPage).toHaveBeenLastCalledWith({
    requestId: expect.stringMatching(/^pdf-/),
    uri: 'file:///d/a.pdf',
    pageIndex: 0,
    maxPixels: 640,
  });
  await AstryxPdfModule.renderPage('content://docs/7', {
    pageIndex: 2,
    maxPixels: 640.9,
  });
  // maxPixels is floored (a pixel count); every render has its own id.
  expect(renderPage).toHaveBeenLastCalledWith({
    requestId: expect.stringMatching(/^pdf-/),
    uri: 'content://docs/7',
    pageIndex: 2,
    maxPixels: 640,
  });
  const ids = (
    renderPage.mock.calls as unknown as Array<[{requestId: string}]>
  ).map(([request]) => request.requestId);
  expect(new Set(ids).size).toBe(2);
});

test('bad options are invalid-option before anything crosses', async () => {
  const renderPage = jest.fn(async () => OK);
  setPdfModuleForTesting({
    getConstants: () => ({version: 1}),
    renderPage,
  } as unknown as Spec);
  for (const [source, options] of [
    ['file:///d/a.pdf', {maxPixels: 0}],
    ['file:///d/a.pdf', {maxPixels: -5}],
    ['file:///d/a.pdf', {maxPixels: Number.POSITIVE_INFINITY}],
    ['file:///d/a.pdf', {maxPixels: '640'}],
    ['file:///d/a.pdf', {maxPixels: 640, pageIndex: -1}],
    ['file:///d/a.pdf', {maxPixels: 640, pageIndex: 1.5}],
    ['', {maxPixels: 640}],
    [{uri: ''}, {maxPixels: 640}],
    [{uri: 7}, {maxPixels: 640}],
    [null, {maxPixels: 640}],
  ] as const) {
    await expect(
      AstryxPdfModule.renderPage(source as never, options as never),
    ).resolves.toMatchObject({ok: false, reason: 'invalid-option'});
  }
  expect(renderPage).not.toHaveBeenCalled();
});

test('the reasons: known ones pass through, page-out-of-range carries the page count, an unknown one is error; nothing rejects', async () => {
  const renderPage = jest.fn(async () => OK);
  setPdfModuleForTesting({
    getConstants: () => ({version: 1}),
    renderPage,
  } as unknown as Spec);
  const fail = (reason: string, extra: object = {}) =>
    renderPage.mockResolvedValueOnce({
      ...OK,
      status: 'error',
      reason,
      message: `m ${reason}`,
      uri: '',
      name: '',
      width: 0,
      height: 0,
      pageCount: 0,
      ...extra,
    });
  for (const reason of [
    'not-a-pdf',
    'locked',
    'missing-file',
    'invalid-option',
    'no-space',
    'io',
    'unavailable',
    'not-allowed',
  ]) {
    fail(reason);
    await expect(
      AstryxPdfModule.renderPage('file:///d/a.pdf', {maxPixels: 64}),
    ).resolves.toEqual({ok: false, reason, message: `m ${reason}`});
  }
  fail('page-out-of-range', {pageCount: 2});
  await expect(
    AstryxPdfModule.renderPage('file:///d/a.pdf', {
      maxPixels: 64,
      pageIndex: 5,
    }),
  ).resolves.toEqual({
    ok: false,
    reason: 'page-out-of-range',
    message: 'm page-out-of-range',
    pageCount: 2,
  });
  fail('something-new');
  await expect(
    AstryxPdfModule.renderPage('file:///d/a.pdf', {maxPixels: 64}),
  ).resolves.toEqual({ok: false, reason: 'error', message: 'm something-new'});
  renderPage.mockResolvedValueOnce({
    ...OK,
    status: 'cancelled',
    reason: 'cancelled',
    message: 'Cancelled',
  });
  await expect(
    AstryxPdfModule.renderPage('file:///d/a.pdf', {maxPixels: 64}),
  ).resolves.toEqual({ok: false, reason: 'cancelled'});
  renderPage.mockRejectedValueOnce(new Error('boom'));
  await expect(
    AstryxPdfModule.renderPage('file:///d/a.pdf', {maxPixels: 64}),
  ).resolves.toMatchObject({ok: false, reason: 'error', message: 'boom'});
});

test('cancellation: an aborted signal never crosses; aborting in flight sends cancel with the render id and stops listening after', async () => {
  let finish: (value: typeof OK) => void = () => undefined;
  const renderPage = jest.fn(
    () => new Promise<typeof OK>(resolve => (finish = resolve)),
  );
  const cancel = jest.fn(async () => ({status: 'ok', reason: '', message: ''}));
  setPdfModuleForTesting({
    getConstants: () => ({version: 1}),
    renderPage,
    cancel,
  } as unknown as Spec);
  const before = controller();
  before.abort();
  await expect(
    AstryxPdfModule.renderPage('file:///d/a.pdf', {
      maxPixels: 64,
      signal: before.signal,
    }),
  ).resolves.toEqual({ok: false, reason: 'cancelled'});
  expect(renderPage).not.toHaveBeenCalled();

  const during = controller();
  const rendering = AstryxPdfModule.renderPage('file:///d/a.pdf', {
    maxPixels: 64,
    signal: during.signal,
  });
  await Promise.resolve();
  const requestId = (
    renderPage.mock.calls as unknown as Array<[{requestId: string}]>
  )[0]?.[0].requestId;
  expect(requestId).toMatch(/^pdf-/);
  during.abort();
  expect(cancel).toHaveBeenCalledWith({requestId});
  finish({
    ...OK,
    status: 'cancelled',
    reason: 'cancelled',
    message: 'Cancelled',
  });
  await expect(rendering).resolves.toEqual({ok: false, reason: 'cancelled'});
  expect(during.listeners.size).toBe(0);
});

test('without the module no-module; a binary before version 1 cannot render (unsupported); canRenderPage says so', async () => {
  setPdfModuleForTesting(null);
  expect(AstryxPdfModule.isAvailable()).toBe(false);
  expect(AstryxPdfModule.version()).toBeNull();
  expect(AstryxPdfModule.canRenderPage()).toBe(false);
  await expect(
    AstryxPdfModule.renderPage('file:///d/a.pdf', {maxPixels: 64}),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
  setPdfModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(AstryxPdfModule.canRenderPage()).toBe(false);
  await expect(
    AstryxPdfModule.renderPage('file:///d/a.pdf', {maxPixels: 64}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  setPdfModuleForTesting({
    getConstants: () => ({}),
    renderPage: jest.fn(),
  } as unknown as Spec);
  expect(AstryxPdfModule.canRenderPage()).toBe(false);
});

test('a core-only binary (pdf not opted in) answers not-linked', async () => {
  const {mockPlatform} =
    require('../testing/index') as typeof import('../testing/index');
  mockPlatform({linked: [], pdfModule: 'absent'});
  await expect(
    AstryxPdfModule.renderPage('file:///d/a.pdf', {maxPixels: 64}),
  ).resolves.toMatchObject({ok: false, reason: 'not-linked'});
});

test('the object is a member of the pdf capability module, and the testing double renders scripted documents and records them', async () => {
  const {AstryxPlatform} = require('../index') as typeof import('../index');
  expect(AstryxPlatform.capability('pdf')?.AstryxPdfModule).toBe(
    AstryxPdfModule,
  );
  const {mockPdfModule, pdfRenders, scriptPdfDocument} =
    require('../testing/index') as typeof import('../testing/index');
  const double = mockPdfModule();
  expect(double).toBe(AstryxPdfModule);
  expect(double.canRenderPage()).toBe(true);
  await expect(
    double.renderPage('file:///d/none.pdf', {maxPixels: 64}),
  ).resolves.toMatchObject({ok: false, reason: 'missing-file'});
  scriptPdfDocument('file:///d/a.pdf', {pageCount: 2});
  scriptPdfDocument('file:///d/locked.pdf', {reason: 'locked'});
  const page = await double.renderPage('file:///d/a.pdf', {
    maxPixels: 792,
    pageIndex: 1,
  });
  expect(page).toMatchObject({
    ok: true,
    width: 612,
    height: 792,
    pageCount: 2,
    name: expect.stringMatching(/^pdf-page-[0-9a-f]+\.png$/),
  });
  // The same request lands on the same file.
  await expect(
    double.renderPage({uri: 'file:///d/a.pdf'}, {maxPixels: 792, pageIndex: 1}),
  ).resolves.toEqual(page);
  await expect(
    double.renderPage('file:///d/a.pdf', {maxPixels: 792, pageIndex: 2}),
  ).resolves.toMatchObject({
    ok: false,
    reason: 'page-out-of-range',
    pageCount: 2,
  });
  await expect(
    double.renderPage('file:///d/locked.pdf', {maxPixels: 64}),
  ).resolves.toMatchObject({ok: false, reason: 'locked'});
  const aborting = controller();
  const cancelled = double.renderPage('file:///d/a.pdf', {
    maxPixels: 64,
    signal: aborting.signal,
  });
  await Promise.resolve();
  aborting.abort();
  await expect(cancelled).resolves.toEqual({ok: false, reason: 'cancelled'});
  expect(pdfRenders().map(render => [render.uri, render.status])).toEqual([
    ['file:///d/none.pdf', 'error'],
    ['file:///d/a.pdf', 'ok'],
    ['file:///d/a.pdf', 'ok'],
    ['file:///d/a.pdf', 'error'],
    ['file:///d/locked.pdf', 'error'],
    ['file:///d/a.pdf', 'cancelled'],
  ]);
});
