// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core's `/testing` mirrors this package's photo library spec by hand (core cannot import a capability package); both
 * ways here, so the mirror cannot drift from `specs/photos/NativeAstryxPhotoLibrary.ts`.
 */
import type {PhotoLibrarySpec} from '../testing/index';
import type {Spec} from '../specs/photos/NativeAstryxPhotoLibrary';

const specAsMirror: PhotoLibrarySpec = {} as Spec;
const mirrorAsSpec: Spec = {} as PhotoLibrarySpec;

test("core's PhotoLibrarySpec is this package's spec, both ways (a type-level check)", () => {
  expect([specAsMirror, mirrorAsSpec]).toHaveLength(2);
});
