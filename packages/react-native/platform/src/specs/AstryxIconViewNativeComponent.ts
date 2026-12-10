// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the platform package's icon view (iOS: ios/icons/AstryxIconView.mm; Android:
 * android/…/icons/AstryxIconView.kt): one tinted image view for a theme icon mask (the library's PNG masks,
 * src/themes/<theme>/icons.ts), drawn **synchronously** when the mask is at hand.
 *
 * Why not React Native's Image: `<Image>` loads every source asynchronously (the Fabric ImageManager's background
 * queue, then the main queue), so a menu's rows mount empty and each icon lands when its own load completes — one by
 * one. A development bundle fetches each mask from Metro on every mount, as Metro serves
 * assets with no cache headers (metro/src/Server.js only sets Cache-Control when an env var equals boolean true). This
 * view keeps one process-wide decoded cache (`AstryxIconCache`, iOS; `AstryxIconCache.kt`, Android): a cached mask,
 * or a mask in the app bundle or on disk, is set in `updateProps`, before the first frame; an http(s) mask (the app's
 * runtime only) is fetched once, kept, and set when it arrives. `AstryxIcons.prefetch({uris, scale})` (src/icons/icons.ts) warms the cache with a theme's whole set.
 *
 * - `uri`: the resolved asset URI (Image.resolveAssetSource(require(…)).uri): `file://…`, a bundle path, `data:`,
 *   or Metro's `http://<host>/assets/…?platform=ios&hash=…`.
 * - `scale`: the asset's pixel scale (resolveAssetSource `scale`), so the bitmap is sized in points like Image's.
 * - `tintColor`: the mask's colour (template rendering: the PNG's alpha is the shape).
 * - `mirrored`: a horizontal flip for right-to-left icons (the library decides which mirror).
 * The view's frame is the icon's box; the mask fills it with aspect fit, as `<Image resizeMode="contain">` did.
 * Masks are cached per (URI, scale); a scale change with the same URI reloads.
 *
 * Preview boundary: a view a Preview project's runtime mounted draws a bundled name, Android `asset:/` and `data:`,
 * and a file path or `file:` only where the project may read that file (the rule every other local read takes: its own
 * cache, captures and picker results); a remote http(s) mask, or any other file, draws nothing and is logged once per
 * process. So no request leaves through an icon (a project under `network: block` included), the app's cached masks
 * are never served to a project, and a project cannot draw or probe an app file. The app's runtime keeps every source,
 * Metro's development assets included (README § Preview boundary).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export interface NativeProps extends ViewProps {
  uri?: string;
  scale?: CodegenTypes.WithDefault<CodegenTypes.Float, 1>;
  tintColor?: ColorValue;
  mirrored?: CodegenTypes.WithDefault<boolean, false>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxIconView',
) as HostComponent<NativeProps>;
