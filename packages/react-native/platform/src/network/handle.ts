// Copyright (c) Meta Platforms, Inc. and affiliates.

// The network TurboModule as the wrappers read it (`AstryxNetwork`, `AstryxCookies`): the platform's handle
// (module.ts) unless a test replaced it through `/testing`. One place, so both objects see the same module.
import type {Spec} from '../specs/NativeAstryxNetwork';
import {networkModule} from './module';

let override: Spec | null | undefined;

/** The network module (null where it is not linked). */
export const network = (): Spec | null =>
  override !== undefined ? override : networkModule;

/** @internal Test seam (`/testing`): replace the network module (`undefined` restores it, `null` simulates its absence). */
export function setNetworkModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
}
