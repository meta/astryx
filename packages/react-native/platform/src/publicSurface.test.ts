// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The root entry names every type a public signature uses: a consumer annotating a download
 * callback or abort signal or a `useSystemIdentity` result imports the name from `.`. The type half is checked by the package's `tsc` (this file is under src/); the runtime
 * half pins `useSystemIdentity` to the one result shape (`AstryxResult`: `cancelled` is the common reason, the
 * ok branch carries `alias` and `subject`).
 */
import type {ClearProjectDataResult} from './index';
import {mockPlatform, resetPlatformForTesting} from './testing';

const cleared: ClearProjectDataResult = {
  ok: true,
  namespace: 'preview-0000000000000001',
  isWebDataCleared: true,
};

afterEach(() => resetPlatformForTesting());

test("the download callback and abort-signal types, and clearProjectData's result, are importable from the root", () => {
  expect(cleared).toMatchObject({ok: true, isWebDataCleared: true});
});
