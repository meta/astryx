// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: the root back gate's TurboModule (android/…/AstryxBackModule.kt), or null where it is not linked (or in a
// Preview project's runtime, which is never served it). The one place its handle is read (spec rule R6).
import back from '../specs/NativeAstryxBack';
import type {Spec as BackSpec} from '../specs/NativeAstryxBack';

export const backModule: BackSpec | null = back ?? null;
