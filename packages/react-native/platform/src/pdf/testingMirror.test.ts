// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core's `/testing` mirrors this package's PDF module spec by hand (core cannot import a capability package); both ways
 * here, so the mirror cannot drift from `specs/pdf/NativeAstryxPdfModule.ts`.
 */
import type {PdfModuleSpec} from '../testing/index';
import type {Spec} from '../specs/pdf/NativeAstryxPdfModule';

const specAsMirror: PdfModuleSpec = {} as Spec;
const mirrorAsSpec: Spec = {} as PdfModuleSpec;

test("core's PdfModuleSpec is this package's spec, both ways (a type-level check)", () => {
  expect([specAsMirror, mirrorAsSpec]).toHaveLength(2);
});
