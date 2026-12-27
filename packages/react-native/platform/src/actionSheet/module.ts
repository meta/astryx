// Copyright (c) Meta Platforms, Inc. and affiliates.

// The action sheet TurboModule handle, resolved per platform by file suffix (spec imports live only in `.ios.ts`, as
// native.ts explains). Everywhere but iOS there is none: the library draws Material's dialog or sheet.
import type {Spec} from '../specs/NativeAstryxActionSheet';

export const actionSheetModule: Spec | null = null;
