// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the platform package's image view (iOS: ios/images/AstryxImageView.mm over AstryxImagePipeline.mm;
 * Android: android/…/images/AstryxImageView.kt over the app's Fresco pipeline). The JavaScript component is the
 * library's `Image` (src/Image/Image.tsx), which renders this view in the app's runtime.
 *
 * The view loads one picture, decodes it off the main thread at its own laid-out pixel size (EXIF orientation
 * applied) and draws it with `fit` and `position`. Pictures go through two caches: a memory cache of decoded pictures
 * (bounded by bytes, emptied under memory pressure) and a disk cache of the downloaded bytes (bounded, least recently
 * used first out; nothing is written to disk when the app's HTTP cache policy is memory-only, and the app's cache clear
 * empties it). iOS: the platform's own pipeline (NSCache, a disk store under Caches, a session over the app's cookie
 * jar that presents the app runtime's client identities, ImageIO). Android: the app's Fresco pipeline (its bitmap and
 * encoded memory caches and its disk caches; core's AstryxImagePipeline set it up), with platform decoders for
 * animated pictures.
 *
 * - `uri`: `https:`/`http:`, `file:` (or a bare path; Android: a bundled drawable name, `asset:`, `res:`, `content:`)
 *   and `data:`. '' shows nothing. Any other scheme fails at once with `unsupported-source`.
 * - `fit`: `cover` (fill, crop), `contain` (fit inside), `fill` (stretch), `none` (natural size), `scaleDown` (`none`,
 *   or `contain` when larger than the view) — CSS object-fit.
 * - `positionX`, `positionY`: where the picture sits in the view when it does not fill it on that axis, 0 (leading /
 *   top) to 1 (trailing / bottom); 0.5 centres — CSS object-position. X follows the layout direction.
 * - `transitionDuration`: a cross-fade in ms from what the view shows (nothing, or the previous picture) to the new
 *   picture. A picture from the memory cache shows in the same frame with no fade. 0: no fade.
 * - `priority`: load order among pictures in flight (`low`, `normal`, `high`).
 * - `cachePolicy`: `memoryDisk`, `memory` (never on disk), `disk` (not kept decoded in memory), `none`.
 * - `autoplay`: an animated picture (GIF, APNG, animated WebP where the platform decodes it: iOS ImageIO, Android 9+
 *   ImageDecoder) plays, looping as the file says; false, or Android before 9, shows its first frame.
 * - `blurhash`, `thumbhash` (named feature `hash-placeholder`): a placeholder decoded natively (a blurhash string; a
 *   thumbhash's bytes in base64) and shown, scaled smoothly, until the picture arrives, which then cross-fades over it.
 *   A blurhash fills the view; a thumbhash keeps its own aspect ratio under `fit` and `position`. '' (or malformed): none.
 * Events: `onImageLoad {width, height, isAnimated, cacheType}` (the picture's own pixels; `memory`, `disk` or
 * `network`), once per picture; `onImageError {reason, message}`: `network` (the request failed or answered an HTTP
 * error), `unreadable` (not a picture the platform decodes), `unsupported-source`, `not-allowed` (a Preview project's
 * runtime: the view loads nothing there; the library's Image uses React Native's Image, under the project's own image
 * loader, instead).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-18.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type ImageViewLoadEvent = Readonly<{
  width: CodegenTypes.Int32;
  height: CodegenTypes.Int32;
  isAnimated: boolean;
  cacheType: string;
}>;
export type ImageViewErrorEvent = Readonly<{reason: string; message: string}>;

export interface NativeProps extends ViewProps {
  uri?: string;
  fit?: CodegenTypes.WithDefault<
    'cover' | 'contain' | 'fill' | 'none' | 'scaleDown',
    'cover'
  >;
  positionX?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.5>;
  positionY?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.5>;
  transitionDuration?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  priority?: CodegenTypes.WithDefault<'low' | 'normal' | 'high', 'normal'>;
  cachePolicy?: CodegenTypes.WithDefault<
    'memoryDisk' | 'memory' | 'disk' | 'none',
    'memoryDisk'
  >;
  autoplay?: CodegenTypes.WithDefault<boolean, true>;
  blurhash?: string;
  thumbhash?: string;
  onImageLoad?: CodegenTypes.DirectEventHandler<ImageViewLoadEvent>;
  onImageError?: CodegenTypes.DirectEventHandler<ImageViewErrorEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxImageView',
) as HostComponent<NativeProps>;
