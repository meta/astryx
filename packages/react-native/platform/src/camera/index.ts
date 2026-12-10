// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/camera`: the camera view. Opting its native code in (the config plugin's `capabilities`, or the Podfile helper and the Gradle property) adds
 * the camera permission (Android CAMERA, CameraX) and AVFoundation capture (iOS), with `AstryxBarcode` (codes in a still
 * image: Vision, ZXing); its types and the simulated camera's parts live in core (`@astryxdesign/react-native`, `/simulation`), and the
 * library reaches this package through `AstryxPlatform.capability('camera')`.
 */
export {CameraView, isCameraViewAvailable} from './CameraView';
export {
  AstryxBarcode,
  decodeImageCodes,
  imageDecoderVersion,
  isImageDecodingAvailable,
} from './decodeImage';
export type {CameraCapabilityModule} from '../index';
export type {
  CameraCapabilities,
  CameraCodesScannedEvent,
  CameraStatusChangeEvent,
  CameraTapToFocusEvent,
  CameraZoomChangeEvent,
  CameraMode,
  CameraRecordReason,
  CameraRecordingStop,
  CameraVideo,
  RecordVideoOptions,
  RecordVideoResult,
  CameraFacing,
  CameraFlash,
  CameraPhoto,
  CameraReason,
  CameraSimulationOptions,
  CameraStatus,
  CameraViewHandle,
  CameraViewProps,
  TakePhotoOptions,
  TakePhotoResult,
  AstryxBarcodeApi,
  BarcodeReason,
  DecodeImageRequest,
  DecodeImageResult,
  ImageCode,
} from '../index';

// The whole entry, checked against core's `CameraCapabilityModule` (what `AstryxPlatform.capability('camera')` answers).
import {CameraView, isCameraViewAvailable} from './CameraView';
import {AstryxBarcode} from './decodeImage';
import type {CameraCapabilityModule} from '../index';

export default {
  CameraView,
  isCameraViewAvailable,
  AstryxBarcode,
} satisfies CameraCapabilityModule;
