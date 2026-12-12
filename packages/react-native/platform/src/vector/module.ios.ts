// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the vector report TurboModule (ios/vector/AstryxVectorInfo.mm), or null where the native side is not
// linked. The one place its handle is read (spec rule R6).
import vectorInfo from '../specs/NativeAstryxVectorInfo';
import type {Spec as VectorInfoSpec} from '../specs/NativeAstryxVectorInfo';

export const vectorInfoModule: VectorInfoSpec | null = vectorInfo ?? null;
