// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the image code decoder TurboModule: machine-readable codes found in a still image the app already
 * has (a photo the person picked, a file). iOS: Vision's `VNDetectBarcodesRequest` (ios/camera/AstryxBarcode.mm);
 * Android: ZXing (com.google.zxing:core, the camera view's decoder; android/…/camera/AstryxBarcodeModule.kt). The
 * JavaScript API is `AstryxBarcode.decodeImage()` in src/camera/decodeImage.ts. Generic: it knows nothing of what a code means.
 *
 * `decodeImage({uri, types})` reads the image at `uri` (iOS `file://`; Android `file://` or a `content://` grant, such as
 * the photo picker's) and resolves `{status: 'found', codes}` (every code of the requested types, in reading order
 * where the platform gives one), `{status: 'none'}`, or `{status: 'unavailable' | 'failed', reason, message}`. Reasons:
 * `unreadable` (the file is missing or not an image), `no-types` (none of `types` is supported here), `not-allowed` (a
 * Preview project's path outside its own files, version 2; or a Preview project whose camera capability the host
 * blocked or whose consent was declined — the decoder is camera-class in the Preview policy), `error`. Each
 * code: its type (CodeType names), its text, and its box in the image's own pixels, upright (EXIF orientation applied),
 * with the image's width and height. Never rejects.
 *
 * Version history: 1 — initial.
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type DecodeImageRequest = {
  uri: string;
  /** CodeType names (`qr`, `ean13`, …); unknown names are ignored. */
  types: ReadonlyArray<string>;
};

export type DecodedImageCode = {
  type: string;
  value: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DecodeImageResult = {
  /** `found`, `none`, `unavailable` or `failed`. */
  status: string;
  codes: ReadonlyArray<DecodedImageCode>;
  /** The image's upright size in pixels (0 when it could not be read). */
  imageWidth: number;
  imageHeight: number;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  getConstants(): {version: number};
  isSupported?(): boolean;
  decodeImage?(request: DecodeImageRequest): Promise<DecodeImageResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxBarcode');
