// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * **Astryx-internal, no compatibility promise.** This entry serves Astryx's own demos, previews and tests; it is not part
 * of the platform's semver'd surface and may change or go in any release.
 *
 * `@astryxdesign/react-native/simulation`: the simulated camera's parts, for demos, previews and tests
 * that draw or script it. `CameraView` itself takes one `simulation` prop; this entry holds
 * what a caller may want beside it — the drawn viewfinder, the simulated lenses and photo size, the code timings and
 * the scene naming — out of the package's main surface.
 */
import {
  SIMULATED_CAPABILITIES,
  SIMULATED_PHOTO_SIZE,
  simulatedScene,
} from '../camera/simulated';
import {
  SIMULATED_CODE_DELAY_MS,
  SIMULATED_CODE_REPEAT_MS,
  simulatedCorners,
} from '../camera/codes';
import {
  SIMULATED_DRIFT_MS,
  simulatedScale,
  simulatedSceneFor,
} from '../camera/SimulatedViewfinder';

export {SimulatedViewfinder} from '../camera/SimulatedViewfinder';
export type {
  SimulatedScene,
  SimulatedViewfinderProps,
} from '../camera/SimulatedViewfinder';

/** The simulated camera's constants and helpers in one place. */
export const CameraSimulation = {
  /** The simulated lenses: a three-lens phone (0.5×, 1×, 2×) zooming digitally to 10×. */
  CAPABILITIES: SIMULATED_CAPABILITIES,
  /** A simulated photo's size: a 12 MP 3:4 portrait frame. */
  PHOTO_SIZE: SIMULATED_PHOTO_SIZE,
  /** How long the simulated camera takes to find a code (`SimulatedCode.afterMs` overrides it). */
  CODE_DELAY_MS: SIMULATED_CODE_DELAY_MS,
  /** How often it reports a code it keeps in view. */
  CODE_REPEAT_MS: SIMULATED_CODE_REPEAT_MS,
  /** One drift of the scenery across the viewfinder. */
  DRIFT_MS: SIMULATED_DRIFT_MS,
  /** The scene name for a seed, a facing and the capture count (what `CameraPhoto.seed` carries). */
  scene: simulatedScene,
  /** The corners a simulated code reports, centred in the scan region. */
  corners: simulatedCorners,
  /** The scenery's scale for a display zoom. */
  scale: simulatedScale,
  /** What a seed draws (hue, band colours, shapes), for a custom `simulation.render`. */
  sceneFor: simulatedSceneFor,
} as const;
