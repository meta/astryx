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
