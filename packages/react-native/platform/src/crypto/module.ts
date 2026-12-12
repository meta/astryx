// Copyright (c) Meta Platforms, Inc. and affiliates.

// The secure random TurboModule handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` /
// `.android.ts`, as native.ts explains). Everywhere else (web, Jest) there is none: AstryxCrypto.isAvailable() is false.
import type {Spec} from '../specs/NativeAstryxCrypto';

export const cryptoModule: Spec | null = null;
