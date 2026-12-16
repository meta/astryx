// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `optionalCapability(name)`: a capability a component uses when the app links it and does without when it does not
 * (FileInput's photo grid over `photos`; without it the photo source is the system photo picker, which needs no
 * permission). It answers what `AstryxPlatform.capability(name)` answers; the component → capability map
 * (scripts/generate-component-capabilities.mjs) records the name under `enhancedBy` instead of `capabilities`, so the
 * doctor never asks an app to link it for that component.
 */
import {AstryxPlatform} from '../../../platform/src/platform';
import type {
  AstryxCapabilityModules,
  AstryxCapabilityName,
} from '../../../platform/src/index';

export function optionalCapability<N extends AstryxCapabilityName>(
  name: N,
): AstryxCapabilityModules[N] | null {
  return AstryxPlatform.capability(name);
}
