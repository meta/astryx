// Copyright (c) Meta Platforms, Inc. and affiliates.

// The vector report TurboModule handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` /
// `.android.ts`, as native.ts explains). Everywhere else (web, Jest) there is none.
import type {Spec as VectorInfoSpec} from '../specs/NativeAstryxVectorInfo';

export const vectorInfoModule: VectorInfoSpec | null = null;
