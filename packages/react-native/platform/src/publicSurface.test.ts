// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The root entry names every type a public signature uses: a consumer annotating a download
 * callback or abort signal, a `useSystemIdentity` result or the deprecated `AstryxStorage.clearProjectData`'s result
 * imports the name from `.`. The type half is checked by the package's `tsc` (this file is under src/); the runtime
 * half pins `useSystemIdentity` to the one result shape (`AstryxResult`: `cancelled` is the common reason, the
 * ok branch carries `alias` and `subject`).
 */
import type {
  AstryxResult,
  ClearProjectDataResult,
  DownloadAbortSignal,
  DownloadOptions,
  DownloadProgress,
  IdentityReason,
  UseSystemIdentityResult,
} from './index';
import {AstryxClientIdentity, AstryxStorage} from './index';
import {mockPlatform, resetPlatformForTesting} from './testing';

/** True when two types are the same type (not merely mutually assignable). */
type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

const sameShape: Equals<
  UseSystemIdentityResult,
  AstryxResult<{alias: string; subject: string}, IdentityReason>
> = true;

const seen: DownloadProgress[] = [];
const signal: DownloadAbortSignal = {
  aborted: false,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
};
const options: DownloadOptions = {
  signal,
  onProgress: (progress: DownloadProgress) => {
    seen.push(progress);
  },
};
const cleared: ClearProjectDataResult = {
  ok: true,
  namespace: 'preview-0000000000000001',
  isWebDataCleared: true,
};

afterEach(() => resetPlatformForTesting());

test("the download callback and abort-signal types, and clearProjectData's result, are importable from the root", () => {
  expect(sameShape).toBe(true);
  options.onProgress?.({receivedBytes: 10, totalBytes: null});
  expect(seen).toEqual([{receivedBytes: 10, totalBytes: null}]);
  expect(options.signal?.aborted).toBe(false);
  expect(cleared).toMatchObject({ok: true, isWebDataCleared: true});
});

test('useSystemIdentity resolves UseSystemIdentityResult: ok with alias and subject, the common cancelled, a module reason', async () => {
  mockPlatform({
    clientIdentity: {
      useSystemIdentity: async ({label}) =>
        label === 'gone'
          ? {
              status: 'cancelled',
              label,
              alias: '',
              subject: '',
              reason: '',
              message: '',
            }
          : label === 'ios'
            ? {
                status: 'error',
                label,
                alias: '',
                subject: '',
                reason: 'no-system-identities',
                message: 'no store',
              }
            : {
                status: 'ok',
                label,
                alias: 'mdm',
                subject: 'CN=Ada',
                reason: '',
                message: '',
              },
    },
  });
  const chosen: UseSystemIdentityResult =
    await AstryxClientIdentity.useSystemIdentity('work', {
      hosts: ['api.example.com'],
    });
  expect(chosen).toEqual({ok: true, alias: 'mdm', subject: 'CN=Ada'});
  if (chosen.ok) expect(`${chosen.alias}/${chosen.subject}`).toBe('mdm/CN=Ada');
  const dismissed = await AstryxClientIdentity.useSystemIdentity('gone', {
    hosts: ['api.example.com'],
  });
  expect(dismissed).toEqual({ok: false, reason: 'cancelled'});
  const ios = await AstryxClientIdentity.useSystemIdentity('ios', {
    hosts: ['api.example.com'],
  });
  expect(ios).toEqual({
    ok: false,
    reason: 'no-system-identities',
    message: 'no store',
  });
});

test('the deprecated AstryxStorage.clearProjectData resolves ClearProjectDataResult (invalid-url for a non-URL)', async () => {
  mockPlatform({storage: 'current'});
  const result: ClearProjectDataResult =
    await AstryxStorage.clearProjectData('');
  expect(result).toMatchObject({ok: false, reason: 'invalid-url'});
});
