// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS and Android: the network state TurboModule (ios/network; android/…/network), or null where the native side is not
// linked. The one place its handle is read (spec rule R6).
import network from '../specs/NativeAstryxNetwork';
import type {Spec} from '../specs/NativeAstryxNetwork';

export const networkModule: Spec | null = network ?? null;
