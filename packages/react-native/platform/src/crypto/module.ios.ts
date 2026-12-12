// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS and Android: the secure random TurboModule (ios/crypto; android/…/crypto), or null where the native side is not
// linked. The one place its handle is read (spec rule R6).
import nativeCrypto from '../specs/NativeAstryxCrypto';
import type {Spec} from '../specs/NativeAstryxCrypto';

export const cryptoModule: Spec | null = nativeCrypto ?? null;
