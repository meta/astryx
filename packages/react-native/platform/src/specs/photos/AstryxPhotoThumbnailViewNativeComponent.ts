// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the photo thumbnail view (ios/photos/AstryxPhotoThumbnailView.mm: PhotoKit's caching image manager;
 * android/…/photos/AstryxPhotoThumbnailView.kt: ContentResolver thumbnails). The JavaScript component is
 * `PhotoThumbnail` in src/photos/PhotoThumbnail.tsx.
 *
 * `assetId` names an asset `AstryxPhotoLibrary.listAssets` answered; the view decodes that asset's picture at its own
 * laid-out size × the screen scale, off the main thread, through one process-wide memory cache keyed by asset and size
 * (and, on iOS, PhotoKit's caching image manager), so a grid scrolled back and forth decodes each cell once and no
 * picture crosses JavaScript. A cell that leaves the screen or gets another `assetId` cancels its request. `contentMode`
 * `cover` (default) fills the view and crops; `contain` fits the whole picture. iOS asks for network access, so an
 * iCloud-only photo shows once its thumbnail arrives. Events: `onThumbnailLoad {width, height}` (the decoded picture's
 * pixels), `onThumbnailError {reason, message}`: `missing` (no such asset, or not visible to this app), `denied` (no
 * photo access), `unreadable`, `not-allowed` (a Preview project).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-13.
 * Stability: exploration.
 *
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type PhotoThumbnailLoadEvent = Readonly<{
  width: CodegenTypes.Int32;
  height: CodegenTypes.Int32;
}>;
export type PhotoThumbnailErrorEvent = Readonly<{
  reason: string;
  message: string;
}>;

export interface NativeProps extends ViewProps {
  /** An asset id `AstryxPhotoLibrary.listAssets` answered; '' shows nothing. */
  assetId?: string;
  /** `cover`: fill the view, cropping; `contain`: fit the whole picture. */
  contentMode?: CodegenTypes.WithDefault<'cover' | 'contain', 'cover'>;
  onThumbnailLoad?: CodegenTypes.DirectEventHandler<PhotoThumbnailLoadEvent>;
  onThumbnailError?: CodegenTypes.DirectEventHandler<PhotoThumbnailErrorEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxPhotoThumbnailView',
) as HostComponent<NativeProps>;
