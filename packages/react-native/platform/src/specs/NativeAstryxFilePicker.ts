// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the file picker TurboModule (ios/filePicker/AstryxFilePicker.mm with the Swift presenter
 * AstryxFilePickerPresenter.swift: PHPickerViewController, UIImagePickerController (camera) and
 * UIDocumentPickerViewController; android/…/AstryxFilePickerModule.kt: the Photo Picker and ACTION_OPEN_DOCUMENT
 * through the activity's result registry). The JavaScript API is `pickFiles()` in src/filePicker/filePicker.ts and the
 * library's `filePicker` capability engine in src/capabilities.tsx.
 *
 * Version history: 1 — initial. Named features since (platform/contracts/features.json): `media-details` — a photo or
 * video from `photos` (and a camera photo) carries its pixel `width` and `height` as written, `duration` in seconds (0
 * for an image) and `creationDate` (milliseconds since 1970) when known; on iOS a photo is written as an upright JPEG
 * with no location or other camera metadata and a video is rewritten without location metadata (no re-encode), items
 * in the order the person picked them (iOS 15+). Android returns the Photo Picker's grants as they are and reads the
 * details from them.
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-06. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type PickOptions = {
  /** `photos`, `camera` or `files`. */
  source: string;
  multiple: boolean;
  /** Most items the photo picker may return; 0 is the platform's own limit. */
  limit: number;
  /** `photos` / `camera`: `images`, `videos` or `all`. */
  media: string;
  /** `files`: media types and wildcards (`image/*`, `application/pdf`); empty offers any file. */
  mimeTypes: ReadonlyArray<string>;
  /** `files`: extensions without the dot, lower case. */
  extensions: ReadonlyArray<string>;
  /**
   * The calling surface's root tag (React Native's RootTagContext; version 2): the picker presents from that surface's
   * view controller or activity instead of the top-most one. Absent or unknown: the top-most, as in version 1.
   */
  rootTag?: number;
};

export type NativePickedFile = {
  /** iOS: a `file://` URL in the app's temporary directory; Android: the `content://` URI the picker granted. */
  uri: string;
  name: string;
  /** Bytes; -1 when the provider does not say. */
  size: number;
  /** The media type, or '' when unknown. */
  type: string;
  /** Feature `media-details`, photos and videos: pixel width as written (absent when unknown). */
  width?: number;
  /** Feature `media-details`: pixel height as written. */
  height?: number;
  /** Feature `media-details`: seconds; 0 for an image. */
  duration?: number;
  /** Feature `media-details`: when it was taken, milliseconds since 1970 (absent when unknown). */
  creationDate?: number;
};

export type PickResult = {
  /** `picked`, `cancelled` or `unavailable`. */
  status: string;
  files: ReadonlyArray<NativePickedFile>;
  /** For `unavailable`: a machine reason (see `FilePickerUnavailableReason`). */
  reason: string;
  /** For `unavailable`: the platform's own message, when it gave one. */
  message: string;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): `version` is this module's behaviour revision (see the history above). JavaScript
   * reads it through moduleVersion() (src/modules.ts), which answers null for a binary built before it existed.
   */
  getConstants(): {version: number};
  /** The sources this device offers now, in menu order: `photos`, `camera` (iOS with a camera and `NSCameraUsageDescription` declared), `files`. */
  getSources(): ReadonlyArray<string>;
  /**
   * Presents one picker. `onLoading` is called at most once, when the picker has closed and the chosen items are
   * still being loaded and copied (iOS photo library); the promise settles after that.
   */
  pick(options: PickOptions, onLoading: () => void): Promise<PickResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxFilePicker');
