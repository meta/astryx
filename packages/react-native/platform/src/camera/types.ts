// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The camera's types (the view itself is `@astryxdesign/react-native/camera`'s `CameraView`): core holds
 * every capability's types, so the library and apps type their camera code without installing the camera package.
 */
import type React from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import type {AstryxFailure, AstryxResult} from '../result';
import type {AstryxCapability} from '../capability';
import type {CodeType, ScannedCode, ScanRegion, SimulatedCode} from './codes';
import type {SimulatedScene} from './SimulatedViewfinder';

export type CameraFacing = 'back' | 'front';
export type CameraFlash = 'auto' | 'on' | 'off';
/**
 * `simulated`: no camera here, the simulated viewfinder runs. `permission-required`: never asked (the app asks);
 * `denied`: refused (denied or blocked).
 */
export type CameraStatus =
  | 'starting'
  | 'ready'
  | 'simulated'
  | 'permission-required'
  | 'denied'
  | 'error';
/** The reasons `onError` reports besides the common ones (src/result.ts): the permission is refused, or not asked yet. */
export type CameraReason = 'denied' | 'permission-required';
/** Why `takePhoto()` did not take one. */
export type CameraCaptureReason =
  'not-ready' | 'timeout' | 'unmounted' | 'capture-failed';
export type TakePhotoResult = AstryxResult<
  {photo: CameraPhoto},
  CameraCaptureReason
>;
/** What the camera readies: photos, or video recording (the movie output, and the microphone unless muted). */
export type CameraMode = 'photo' | 'video';
/**
 * Why `recordVideo()` recorded nothing: `not-ready`, `not-video-mode` (`mode` is not `video`), `already-recording`,
 * `microphone-required` (sound wanted, but the microphone permission is not granted or the app does not declare it:
 * pass `isMuted` or ask with `useMicrophonePermission()`), `record-failed`, `unmounted`; the common `unsupported` on a
 * binary without video.
 */
export type CameraRecordReason =
  | 'not-ready'
  | 'not-video-mode'
  | 'already-recording'
  | 'microphone-required'
  | 'record-failed'
  | 'unmounted';
/** What ended a recording: `stopRecording()` (or the view going away mid-recording on iOS), or a limit. */
export type CameraRecordingStop = 'stop' | 'max-duration' | 'max-file-size';
export type RecordVideoResult = AstryxResult<
  {video: CameraVideo},
  CameraRecordReason
>;
/** @deprecated Use `CameraReason`. Removed in 0.2.0. */
export type CameraErrorCode = CameraReason | 'error';

export interface CameraCapabilities {
  /** The display zoom range: 1 is the main wide lens; below 1 an ultra-wide. */
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly hasFlash: boolean;
  readonly hasTorch: boolean;
  readonly hasUltraWide: boolean;
  /** The simulated camera (no hardware). */
  readonly isSimulated: boolean;
}

/** @deprecated `onError` receives an `AstryxFailure<CameraReason>` (`reason`, `message?`). Removed in 0.2.0. */
export type CameraError = AstryxFailure<CameraReason>;

/**
 * A photo `takePhoto()` took: a native one (`isSimulated: false`, a `file://` URL to a temporary JPEG) or a simulated one
 * (`isSimulated: true`, no file; `simulated.seed` is the scenery the viewfinder showed, which draws the placeholder).
 */
export type CameraPhoto = {
  /** Pixels as displayed (orientation applied). */
  readonly width: number;
  readonly height: number;
  readonly facing: CameraFacing;
  /** `Date.now()` when the photo was taken. */
  readonly takenAt: number;
  /**
   * @deprecated A simulated photo's seed is `simulated.seed`; a native photo has none (this field carried its URI).
   * Removed in 0.2.0.
   */
  readonly seed: string;
} & (
  | {
      readonly isSimulated: false;
      /** A `file://` URL to a temporary JPEG. */
      readonly uri: string;
    }
  | {
      readonly isSimulated: true;
      /** A simulated photo has no file. */
      readonly uri: null;
      /** The scenery shown when it was taken: the seed that draws the placeholder. */
      readonly simulated: {readonly seed: string};
    }
);

/**
 * A video `recordVideo()` recorded: a native one (`isSimulated: false`, a `file://` URL to a temporary movie: iOS .mov,
 * Android .mp4) or a simulated one (`isSimulated: true`, no file).
 */
export type CameraVideo = {
  /** Pixels as displayed (rotation applied). */
  readonly width: number;
  readonly height: number;
  readonly durationMs: number;
  /** Whether it has a sound track. */
  readonly hasAudio: boolean;
  readonly facing: CameraFacing;
  readonly stoppedBy: CameraRecordingStop;
  /** `Date.now()` when the recording ended. */
  readonly recordedAt: number;
} & (
  | {readonly isSimulated: false; readonly uri: string}
  | {readonly isSimulated: true; readonly uri: null}
);

export interface RecordVideoOptions {
  /** Ends the recording after this long (`stoppedBy: 'max-duration'`). Default: no limit. */
  readonly maxDurationMs?: number;
  /** Ends the recording at about this file size (`stoppedBy: 'max-file-size'`). Default: no limit. */
  readonly maxFileSizeBytes?: number;
  /**
   * This recording's mute choice, over the `isMuted` prop: `false` records sound (with the microphone permission, else
   * `microphone-required`), `true` none. It travels with the record command, so it holds even when `recordVideo()` runs
   * in the same commit as a prop change (asking for the microphone right before the first take). Absent: the prop.
   * A binary without it (contract feature `record-options`) reads the prop.
   */
  readonly isMuted?: boolean;
}

export interface CameraViewHandle {
  /** Takes a photo; resolves `{ok: true, photo}` or `{ok: false, reason}` (never rejects). */
  takePhoto(options?: TakePhotoOptions): Promise<TakePhotoResult>;
  /** Focus and expose at a point in the view's own coordinates. No-op on the simulated camera. */
  focus(point: {readonly x: number; readonly y: number}): void;
  /** @deprecated Pass one point object: `focus({x, y})`. Removed in 0.2.0. */
  focus(x: number, y: number): void;
  /**
   * Records a video (`mode="video"`); resolves when it ends — `stopRecording()` or a limit — with `{ok: true, video}`,
   * or `{ok: false, reason}` (never rejects). Sound is recorded unless `isMuted`, and only with the microphone permission.
   */
  recordVideo(options?: RecordVideoOptions): Promise<RecordVideoResult>;
  /** Ends the running recording (its `recordVideo()` then resolves). Nothing while none runs. */
  stopRecording(): void;
}

export interface TakePhotoOptions {
  /** How long a native capture may take before it fails with `timeout`; default 15 000 ms. */
  readonly timeoutMs?: number;
}

/** The simulated camera (no hardware): drawn scenery, placeholder photos and codes found after a moment. */
export interface CameraSimulationOptions {
  /** Draw the simulated camera even where a real one exists. */
  readonly isEnabled?: boolean;
  /** Seeds the simulated scenery; it moves on to the next scene after each simulated photo. Default `camera`. */
  readonly seed?: string;
  /** The codes the simulated camera finds: after a moment, centred in the scan region. */
  readonly codes?: readonly SimulatedCode[];
  /** Custom scenery for the simulated viewfinder (default: the platform's procedural bands). */
  readonly render?: (scene: SimulatedScene) => React.ReactNode;
}

/** `onCodesScanned`'s event: the codes in view (an empty list when they leave). */
export interface CameraCodesScannedEvent {
  readonly codes: ScannedCode[];
}

/** `onZoomChange`'s event: the display zoom a pinch settled on. */
export interface CameraZoomChangeEvent {
  readonly zoom: number;
}

/** `onTapToFocus`'s event: the tapped point, in the view's own coordinates. */
export interface CameraTapToFocusEvent {
  readonly x: number;
  readonly y: number;
}

/** `onStatusChange`'s event. */
export interface CameraStatusChangeEvent {
  readonly status: CameraStatus;
}

export interface CameraViewProps {
  facing?: CameraFacing;
  /** Display zoom (1 = the main lens), clamped to the camera's range. */
  zoom?: number;
  flash?: CameraFlash;
  /** The torch (continuous light) is on. Default false. */
  isTorchOn?: boolean;
  /** @deprecated Use `isTorchOn`. Removed in 0.2.0. */
  torch?: boolean;
  /** Runs the camera; false pauses it (the screen is hidden or a modal covers it). Default true. */
  isActive?: boolean;
  /** The simulated camera's switch, scenery seed and codes (one object; see `CameraSimulationOptions`). */
  simulation?: CameraSimulationOptions;
  /** The codes to detect; empty or omitted turns detection off. */
  codeTypes?: readonly CodeType[];
  /** Where to look for codes, in the view's own coordinates (default: the whole view). */
  scanRegion?: ScanRegion;
  /** The codes in view (throttled), and an empty list when they leave: `{codes}`. */
  onCodesScanned?: (event: CameraCodesScannedEvent) => void;
  onReady?: (capabilities: CameraCapabilities) => void;
  /** A failure the camera reports (`permission-required`: not asked yet; `denied`: refused; `error`: the session failed). */
  onError?: (failure: AstryxFailure<CameraReason>) => void;
  /** The camera's status changed: `{status}`. */
  onStatusChange?: (event: CameraStatusChangeEvent) => void;
  /**
   * A two-finger pinch on the preview zooms it, natively and with no JavaScript per frame, within the camera's range.
   * Keep `zoom` in step with `onZoomChange`; a re-render with an unchanged `zoom` never undoes a pinch. Default false.
   */
  isPinchToZoomEnabled?: boolean;
  /** A tap on the preview (not on content drawn above it) focuses and exposes there, as `focus()` does. Default false. */
  isTapToFocusEnabled?: boolean;
  /** A pinch ended: the display zoom it settled on, `{zoom}`. */
  onZoomChange?: (event: CameraZoomChangeEvent) => void;
  /** A tap focused the camera: the point, `{x, y}` in the view's own coordinates (draw a focus indicator there). */
  onTapToFocus?: (event: CameraTapToFocusEvent) => void;
  /** `photo` (default) or `video`, which readies recording (`recordVideo()`); a change waits for a running recording. */
  mode?: CameraMode;
  /** Records video without sound (no microphone permission needed). Default false. */
  isMuted?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** Drawn above the preview (focus square, grids); laid out over the whole view. */
  children?: React.ReactNode;
}

// ---- Codes in a still image (`AstryxBarcode`, the camera package) ----------------------------------------------------

export interface DecodeImageRequest {
  /** The image: iOS a `file://` URL (the photo picker's copies are); Android `file://` or a `content://` grant. */
  readonly uri: string;
  /** The code types to look for; default every type (`CODE_TYPES`). An empty list answers `no-types`. */
  readonly types?: readonly CodeType[];
}

export interface ImageCode {
  readonly type: CodeType;
  readonly value: string;
  /** The code's box in the image's upright pixels. */
  readonly bounds: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
}

/**
 * The reasons `AstryxBarcode` answers besides the common ones (src/result.ts; `not-allowed` — a Preview project may not
 * read the file — is common): `no-types` (an empty `types` list), `unreadable` (the image could not be opened),
 * `unavailable` (the module is here but its decoder cannot run on this device; `isAvailable()` is false).
 */
export type BarcodeReason = 'no-types' | 'unreadable' | 'unavailable';

export type DecodeImageResult = AstryxResult<
  {
    readonly codes: readonly ImageCode[];
    readonly imageSize: {readonly width: number; readonly height: number};
  },
  BarcodeReason
>;

/** @deprecated Use `BarcodeReason`. Removed in 0.2.0. */
export type ImageDecodeUnavailableReason =
  BarcodeReason | 'no-module' | 'error';
/** @deprecated Use `DecodeImageResult`; the shape is now `AstryxResult`. Removed in 0.2.0. */
export type ImageDecodeResult = DecodeImageResult;

export interface AstryxBarcodeApi extends AstryxCapability {
  /** Every code of `types` in the image at `uri`: `{ok: true, codes, imageSize}` or a failure; never rejects. */
  decodeImage(request: DecodeImageRequest): Promise<DecodeImageResult>;
}
