// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the Astryx camera view (ios/camera/AstryxCameraView.mm: AVFoundation; android/…/camera/: CameraX).
 * Lab code: not a support claim. The view shows a live camera preview, takes photos and records videos to temporary
 * files and detects QR codes and barcodes (the one camera layer every Astryx camera feature uses, the QR scanner
 * included). The JS face is src/camera/CameraView.tsx, which draws a simulated viewfinder wherever this view is absent
 * or reports no camera.
 *
 * Props:
 * - `facing`: `back` | `front` (default `back`). A change switches the input device.
 * - `zoom`: the display zoom (1 = the main wide lens; 0.5 = the ultra-wide where the device has one). Clamped to the
 *   device's range, which `onCameraState` `ready` reports.
 * - `flash`: `auto` | `on` | `off`: the flash for the next photo.
 * - `torch`: the torch (continuous light), where the device has one.
 * - `isActive`: runs the capture session; false stops it (the preview freezes on its last frame or goes black).
 * - `codeTypes`: the machine-readable codes to detect (`qr`, `ean13`, `ean8`, `upce`, `code128`, `code39`, `code93`,
 *   `itf14`, `codabar`, `pdf417`, `aztec`, `datamatrix`); empty (the default) turns detection off. iOS: an
 *   AVCaptureMetadataOutput on the same session; Android: a CameraX ImageAnalysis use case decoded with ZXing.
 * - `scanRegion`: where to look, in the view's own coordinates (dp/pt); a zero width or height is the whole view.
 * - `isPinchToZoomEnabled` (feature `gestures`): a two-finger pinch on the preview changes the display zoom natively, on
 *   the UI thread, from the zoom it starts at, clamped to the `ready` range; `onZoomChange` reports the settled zoom once
 *   the pinch ends. The `zoom` prop is applied only when it changes, so a re-render never undoes a pinch.
 * - `isTapToFocusEnabled` (feature `gestures`): a tap on the preview itself (not on React content drawn above it)
 *   focuses and exposes there, as the `focus` command does, and `onTapToFocus` reports the point.
 * - `mode` (feature `video`): `photo` | `video` (default `photo`). `video` readies the movie output on the same session
 *   (iOS AVCaptureMovieFileOutput, Android CameraX VideoCapture), with the microphone input unless `isMuted`.
 * - `isMuted` (feature `video`): records no audio. Audio is recorded only when the app opts video's sound in (Info.plist
 *   `AstryxCameraVideoAudio`, the `<application>` meta-data `org.astryx.platform.camera.videoAudio`: the config plugin
 *   writes them with the microphone's declarations for the camera capability's `camera.videoAudio`); without the opt-in
 *   every take is silent and never fails. With it, a take that wants sound without the microphone permission fails
 *   with `microphone-required` (never a silent video then, never a prompt from the view).
 *
 * Events:
 * - `onCameraState`: `state` is `starting`, `ready` (the preview runs; `minZoom`, `maxZoom`, `hasFlash`, `hasTorch`,
 *   `hasUltraWide`), `denied` (no camera permission: iOS asks once, Android needs the app to ask first),
 *   `unavailable` (no camera on this device: the iOS Simulator, an emulator without one) or `error` (`message`).
 * - `onCodesScanned`: the codes in view, at most every `CODE_SCAN_INTERVAL_MS` (native, 100 ms) and once with an empty
 *   list when the last code leaves. Each code: `value` (its text), `type` (one of `codeTypes`) and `corners` in the
 *   view's own coordinates (four for a 2D code; a 1D barcode's two end points are widened to its box).
 * - `onPhoto`: the result of `takePhoto(requestId)`: `uri` (a `file://` URL in the app's temporary or cache folder),
 *   `width` and `height` in pixels as displayed (orientation applied), or `error`.
 *
 * - `onZoomChange` (feature `gestures`): `zoom`, the display zoom a pinch settled on.
 * - `onTapToFocus` (feature `gestures`): `x`, `y`, the tapped point in the view's own coordinates (dp/pt).
 * - `onRecording` (feature `video`): one recording's progress for `startRecording(requestId, …)`: `state` `started`,
 *   then `finished` (`uri`: a `file://` URL to a temporary movie in the app's temporary or cache folder; `durationMs`;
 *   `width` and `height` in pixels as displayed; `hasAudio`; `stoppedBy` `stop`, `max-duration` or `max-file-size`) or
 *   `failed` (`reason` `not-ready`, `not-video-mode`, `already-recording`, `microphone-required` or `record-failed`;
 *   `error`, a message). A finished recording may follow a failure only for its own `requestId`.
 *
 * Commands: `takePhoto(requestId)`; `focus(x, y)`: focus and expose at a point in the view's own coordinates (dp/pt);
 * `startRecording(requestId, maxDurationMs, maxFileSizeBytes)` (feature `video`; 0 = no limit) and `stopRecording()`;
 * `startRecordingWithOptions(requestId, maxDurationMs, maxFileSizeBytes, isMuted)` (feature `record-options`) records
 * with the mute choice given here instead of the `isMuted` prop (a command can run before its commit's prop mount).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-06. Stability:
 * lab.
 * Version history: 1 — initial. Named features since (platform/contracts/features.json): `gestures` (pinch to zoom,
 * tap to focus), `video` (video mode and recording).
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type CameraStateEvent = Readonly<{
  state: string;
  message: string;
  minZoom: CodegenTypes.Double;
  maxZoom: CodegenTypes.Double;
  hasFlash: boolean;
  hasTorch: boolean;
  hasUltraWide: boolean;
}>;

export type CameraPhotoEvent = Readonly<{
  requestId: CodegenTypes.Int32;
  uri: string;
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
  error: string;
}>;

// Codegen reads event arrays only as `T[]` with the element written inline.
export type CameraCodesEvent = Readonly<{
  codes: {
    value: string;
    type: string;
    corners: {x: CodegenTypes.Double; y: CodegenTypes.Double}[];
  }[];
}>;

export type CameraZoomEvent = Readonly<{
  zoom: CodegenTypes.Double;
}>;

export type CameraTapEvent = Readonly<{
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
}>;

export type CameraRecordingEvent = Readonly<{
  requestId: CodegenTypes.Int32;
  state: string;
  uri: string;
  durationMs: CodegenTypes.Double;
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
  hasAudio: boolean;
  stoppedBy: string;
  reason: string;
  error: string;
}>;

export type CameraScanRegion = Readonly<{
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
}>;

export interface NativeProps extends ViewProps {
  facing?: CodegenTypes.WithDefault<'back' | 'front', 'back'>;
  zoom?: CodegenTypes.WithDefault<CodegenTypes.Double, 1>;
  flash?: CodegenTypes.WithDefault<'auto' | 'on' | 'off', 'auto'>;
  torch?: CodegenTypes.WithDefault<boolean, false>;
  isActive?: CodegenTypes.WithDefault<boolean, true>;
  codeTypes?: ReadonlyArray<string>;
  scanRegion?: CameraScanRegion;
  isPinchToZoomEnabled?: CodegenTypes.WithDefault<boolean, false>;
  isTapToFocusEnabled?: CodegenTypes.WithDefault<boolean, false>;
  mode?: CodegenTypes.WithDefault<'photo' | 'video', 'photo'>;
  isMuted?: CodegenTypes.WithDefault<boolean, false>;
  onCameraState?: CodegenTypes.DirectEventHandler<CameraStateEvent>;
  onPhoto?: CodegenTypes.DirectEventHandler<CameraPhotoEvent>;
  onCodesScanned?: CodegenTypes.DirectEventHandler<CameraCodesEvent>;
  onZoomChange?: CodegenTypes.DirectEventHandler<CameraZoomEvent>;
  onTapToFocus?: CodegenTypes.DirectEventHandler<CameraTapEvent>;
  onRecording?: CodegenTypes.DirectEventHandler<CameraRecordingEvent>;
}

type ComponentType = HostComponent<NativeProps>;

interface NativeCommands {
  takePhoto: (
    viewRef: React.ElementRef<ComponentType>,
    requestId: CodegenTypes.Int32,
  ) => void;
  focus: (
    viewRef: React.ElementRef<ComponentType>,
    x: CodegenTypes.Float,
    y: CodegenTypes.Float,
  ) => void;
  startRecording: (
    viewRef: React.ElementRef<ComponentType>,
    requestId: CodegenTypes.Int32,
    maxDurationMs: CodegenTypes.Double,
    maxFileSizeBytes: CodegenTypes.Double,
  ) => void;
  stopRecording: (viewRef: React.ElementRef<ComponentType>) => void;
  startRecordingWithOptions: (
    viewRef: React.ElementRef<ComponentType>,
    requestId: CodegenTypes.Int32,
    maxDurationMs: CodegenTypes.Double,
    maxFileSizeBytes: CodegenTypes.Double,
    isMuted: boolean,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: [
    'takePhoto',
    'focus',
    'startRecording',
    'stopRecording',
    'startRecordingWithOptions',
  ],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxCameraView',
) as HostComponent<NativeProps>;
