// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxVectorInfo`: the vector view's report. `version()` is the highest `VectorScene` wire version this binary's
 * `NativeVectorView` reads, so a JavaScript bundle newer than its binary writes scenes the binary can draw; null without
 * the module (then the binary has no vector view). A binary of this package (revision epoch 1, revisionEpoch.ts)
 * reports its contract revision, 1, and reads every wire version this JavaScript writes, so the answer is
 * VECTOR_SCENE_VERSION; an earlier binary's `getConstants().version` is its highest wire version. Constant-only: no methods.
 *
 *   const version = AstryxVectorInfo.version();   // 2: groups (clip, mask, opacity, transform) are read
 */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {binaryRevisionEpoch, REVISION_EPOCH} from '../revisionEpoch';
import type {Spec as VectorInfoSpec} from '../specs/NativeAstryxVectorInfo';
import {vectorInfoModule} from './module';

let override: VectorInfoSpec | null | undefined;
const module = (): VectorInfoSpec | null =>
  override !== undefined ? override : vectorInfoModule;

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setVectorInfoModuleForTesting(
  next: VectorInfoSpec | null | undefined,
): void {
  override = next;
}

/** The shape of `AstryxVectorInfo` (a constants-only module; `/testing` ships `mockVectorInfo()` for it). */
export interface AstryxVectorInfoApi extends AstryxCapability {
  /** The highest `VectorScene` wire version this binary's `NativeVectorView` reads; null without the module. */
  version(): number | null;
}

/** The highest `VectorScene` wire version this JavaScript writes (src/Vector/internal/encode.ts). */
export const VECTOR_SCENE_VERSION = 2;

export const AstryxVectorInfo: AstryxVectorInfoApi = {
  isAvailable: () => module() !== null,
  version: () => {
    const reported = moduleVersion(module());
    return reported !== null && binaryRevisionEpoch() >= REVISION_EPOCH
      ? VECTOR_SCENE_VERSION
      : reported;
  },
};
