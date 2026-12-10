// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS and Android: the client identity TurboModule (ios/identity; android/…/identity), or null where the native side is
// not linked. The one place its handle is read (spec rule R6).
import identity from '../specs/NativeAstryxClientIdentity';
import type {Spec} from '../specs/NativeAstryxClientIdentity';

export const identityModule: Spec | null = identity ?? null;
