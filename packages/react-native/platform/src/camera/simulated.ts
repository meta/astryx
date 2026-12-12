// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The simulated camera's constants (on `/simulation` as `CameraSimulation`, and on `./internal` for the camera package):
 * the lenses, the photo size, the capture timeout default, the scene naming and the camera view's registered name.
 */
import type {CameraCapabilities, CameraFacing} from './types';

/** The camera view's registered native name (the camera package's Fabric component). */
export const CAMERA_VIEW_COMPONENT_NAME = 'AstryxCameraView';

/** The simulated camera's lenses: a three-lens phone (0.5×, 1×, 2×) zooming digitally to 10×. Exported by `/simulation`. */
export const SIMULATED_CAPABILITIES: CameraCapabilities = {
  minZoom: 0.5,
  maxZoom: 10,
  hasFlash: true,
  hasTorch: true,
  hasUltraWide: true,
  isSimulated: true,
};
/** A simulated photo's size: a 12 MP 3:4 portrait frame, as phone main cameras take. Exported by `/simulation`. */
export const SIMULATED_PHOTO_SIZE = {width: 3024, height: 4032} as const;
/** How long a native capture may take before `takePhoto()` fails with `timeout` (the `timeoutMs` option's default). */
export const DEFAULT_PHOTO_TIMEOUT_MS = 15000;

/** The simulated scene for a seed and capture count (exported for tests and apps that preview the next scene). */
export function simulatedScene(
  seed: string,
  facing: CameraFacing,
  index: number,
): string {
  return `${seed}-${facing}-${index}`;
}

/** `checking`: reading the permission; `waiting`: not granted (the app asks); then `native` or `simulated`. */
