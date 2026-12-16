// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `NativeIconView`: one tinted image mask (a theme icon's PNG) drawn by the platform's icon view (iOS
 * ios/icons/AstryxIconView.mm; Android android/…/icons/AstryxIconView.kt; spec
 * src/specs/AstryxIconViewNativeComponent.ts). A mask already in the process-wide cache, in the app bundle, on disk or
 * in a `data:` URI is set while the view mounts, so the icon is in its first frame; an http(s) mask (Metro) is fetched
 * once and kept. `AstryxIcons.prefetch` (icons.ts) warms the cache with a whole set.
 *
 * - `uri` and `scale`: the resolved asset (`Image.resolveAssetSource(source)`: its `uri` and pixel `scale`).
 * - `tint`: the mask's colour (the PNG's alpha is the shape). `mirrored`: a horizontal flip for right-to-left icons.
 * - The view's frame is the icon's box; the mask fills it with aspect fit. It takes the ViewProps accessibility props;
 *   the ref is the rendered view's (the native view, or the fallback image).
 *
 * Without the native view (the web, Jest, a binary from before it) it renders a plain React Native `Image` of the same
 * mask (aspect fit, tinted, mirrored, no fade-in), so the icon still draws — asynchronously, as Image loads.
 * `isNativeIconViewAvailable()` is the probe.
 *
 * Preview boundary: in a Preview project's runtime the native view draws no remote http(s) mask and only files the
 * project may read (README § Preview boundary). A project's own masks are remote (its bundled images come from its own
 * server), so a remote mask takes the native view only where the runtime is known to be the app's
 * (`AstryxPlatformInfo.get()`'s namespace, asked once): anywhere else it renders React Native's `Image`, whose loads go
 * through the project's own image loader and its `network` gate — the icon still draws, under the project's rules.
 */
import React from 'react';
import {Image, Platform} from 'react-native';
import type {
  ColorValue,
  HostInstance,
  ImageStyle,
  StyleProp,
  ViewProps,
  ViewStyle,
} from 'react-native';
import {AstryxPlatform} from '../platform';
import {AstryxPlatformInfo} from '../platformInfo/platformInfo';
import {handles} from '../nativeHandles';

export const ICON_VIEW_NAME = 'AstryxIconView';

export interface NativeIconViewProps extends Omit<
  ViewProps,
  'children' | 'style'
> {
  /** The resolved asset URI (`file://…`, a bundle path, `data:`, or Metro's `http://<host>/assets/…`). */
  readonly uri: string;
  /** The asset's pixel scale (`resolveAssetSource(source).scale`). Default 1. */
  readonly scale?: number;
  /** The mask's colour. Default: the mask's own pixels. */
  readonly tint?: ColorValue;
  /** Flips the mask horizontally (a right-to-left icon). Default false. */
  readonly mirrored?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}

const MIRRORED: ImageStyle = {transform: [{scaleX: -1}]};

const isRemote = (uri: string): boolean => /^https?:\/\//i.test(uri);

/** The runtime's namespace once known (`app`, a project's, '' unbound); asked once, the first time a remote mask renders. */
let runtimeNamespace: string | null = null;
let askedNamespace = false;
function isKnownAppRuntime(): boolean {
  if (!askedNamespace) {
    askedNamespace = true;
    AstryxPlatformInfo.get().then(
      result => {
        runtimeNamespace = result.ok ? result.info.namespace : '';
      },
      () => {
        runtimeNamespace = '';
      },
    );
  }
  return runtimeNamespace === 'app';
}

/** @internal Test seam (/testing): forget the runtime's namespace. */
export function resetIconViewRuntimeForTesting(): void {
  runtimeNamespace = null;
  askedNamespace = false;
}

/** Whether this binary registers the icon view (iOS and Android with the platform's core). */
export function isNativeIconViewAvailable(): boolean {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return false;
  }
  return (
    handles().IconView !== null && AstryxPlatform.isRegistered(ICON_VIEW_NAME)
  );
}

export const NativeIconView = React.forwardRef<
  HostInstance,
  NativeIconViewProps
>(function AstryxIconMask(
  {uri, scale = 1, tint, mirrored = false, style, ...rest},
  ref,
) {
  const Host = handles().IconView;
  if (
    Host !== null &&
    isNativeIconViewAvailable() &&
    (!isRemote(uri) || isKnownAppRuntime())
  ) {
    return (
      <Host
        {...rest}
        ref={ref as React.Ref<never>}
        style={style}
        uri={uri}
        scale={scale}
        {...(tint !== undefined ? {tintColor: tint} : null)}
        mirrored={mirrored}
      />
    );
  }
  return (
    <Image
      {...rest}
      ref={ref as React.Ref<never>}
      source={{uri, scale}}
      resizeMode="contain"
      fadeDuration={0}
      style={[
        style as StyleProp<ImageStyle>,
        tint !== undefined ? {tintColor: tint} : null,
        mirrored ? MIRRORED : null,
      ]}
    />
  );
});
