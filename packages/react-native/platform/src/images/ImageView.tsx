// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `NativeImageView`: one picture drawn by the platform's image view (iOS ios/images/AstryxImageView.mm over its own
 * pipeline; Android android/…/images/AstryxImageView.kt over the app's Fresco pipeline; spec
 * src/specs/AstryxImageViewNativeComponent.ts): memory and disk caches, a decode at the view's pixel size, CSS
 * object-fit / object-position, a cross-fade, request priority, the cache policy and animated pictures. The library's
 * `Image` renders it; `isNativeImageViewAvailable()` and `nativeImageViewLoads(uri)` say when it can.
 *
 * Where it cannot (the web, Jest, a binary from before the view, a source scheme the view does not load, a Preview
 * project's runtime), the caller renders React Native's `Image`. A Preview project's runtime is known once the view
 * reports `not-allowed` (or the platform info names a project namespace): every later `nativeImageViewLoads` answers
 * false in that runtime, so a project's pictures go through its own image loader and network rules.
 */
import React from 'react';
import {Platform} from 'react-native';
import type {
  HostInstance,
  NativeSyntheticEvent,
  StyleProp,
  ViewProps,
  ViewStyle,
} from 'react-native';
import {AstryxPlatform} from '../platform';
import {AstryxPlatformInfo} from '../platformInfo/platformInfo';
import {handles} from '../nativeHandles';
import {hasContractFeature} from '../revisionEpoch';
import type {
  ImageViewErrorEvent,
  ImageViewLoadEvent,
} from '../specs/AstryxImageViewNativeComponent';

export const IMAGE_VIEW_NAME = 'AstryxImageView';

export type NativeImageFit =
  'cover' | 'contain' | 'fill' | 'none' | 'scaleDown';

/** What the view reports once a picture shows: its own pixels, whether it is animated, and which cache answered. */
export interface NativeImageLoad {
  readonly width: number;
  readonly height: number;
  readonly isAnimated: boolean;
  readonly cacheType: 'memory' | 'disk' | 'network';
}

/** Why a picture did not show: `network`, `unreadable`, `unsupported-source` or `not-allowed`. */
export interface NativeImageError {
  readonly reason:
    'network' | 'unreadable' | 'unsupported-source' | 'not-allowed';
  readonly message: string;
}

export interface NativeImageViewProps extends Omit<
  ViewProps,
  'children' | 'style'
> {
  readonly uri: string;
  readonly fit?: NativeImageFit;
  /** 0 (leading / top) to 1 (trailing / bottom) per axis; 0.5 centres. */
  readonly positionX?: number;
  readonly positionY?: number;
  /** Cross-fade in ms when a picture arrives from anywhere but the memory cache. Default 0. */
  readonly transitionDuration?: number;
  readonly priority?: 'low' | 'normal' | 'high';
  readonly cachePolicy?: 'memoryDisk' | 'memory' | 'disk' | 'none';
  readonly autoplay?: boolean;
  /** A placeholder drawn natively until the picture arrives (feature `hash-placeholder`: `nativeImageViewHashPlaceholders()`). */
  readonly blurhash?: string;
  /** A thumbhash's bytes in base64 (the same feature). */
  readonly thumbhash?: string;
  readonly onLoad?: (load: NativeImageLoad) => void;
  readonly onError?: (error: NativeImageError) => void;
  readonly style?: StyleProp<ViewStyle>;
}

/** The runtime is a Preview project's: learned from the view's `not-allowed`, or from the platform info's namespace. */
let projectRuntime = false;
let askedNamespace = false;

function learnRuntime(): void {
  if (askedNamespace) {
    return;
  }
  askedNamespace = true;
  AstryxPlatformInfo.get().then(
    result => {
      if (
        result.ok &&
        result.info.namespace !== '' &&
        result.info.namespace !== 'app'
      ) {
        projectRuntime = true;
      }
    },
    () => undefined,
  );
}

/** @internal Test seam (/testing): forget what was learned about the runtime. */
export function resetImageViewRuntimeForTesting(): void {
  projectRuntime = false;
  askedNamespace = false;
}

/** Whether this binary registers the image view (iOS and Android with the platform's core). */
export function isNativeImageViewAvailable(): boolean {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return false;
  }
  return (
    handles().ImageView !== null && AstryxPlatform.isRegistered(IMAGE_VIEW_NAME)
  );
}

/** Whether this binary's image view draws blurhash / thumbhash placeholders. */
export function nativeImageViewHashPlaceholders(): boolean {
  return (
    isNativeImageViewAvailable() &&
    hasContractFeature('AstryxImageView', 'hash-placeholder')
  );
}

const IOS_SOURCE = /^(https?:|file:|data:|\/)/i;
const ANDROID_SOURCE =
  /^(https?:|file:|data:|content:|asset:|res:|\/|[a-z0-9_]+$)/i;

/** Whether the native view loads `uri` in this runtime (else the caller renders React Native's Image). */
export function nativeImageViewLoads(uri: string): boolean {
  if (!isNativeImageViewAvailable()) {
    return false;
  }
  learnRuntime();
  if (projectRuntime) {
    return false;
  }
  return (Platform.OS === 'android' ? ANDROID_SOURCE : IOS_SOURCE).test(
    uri.trim(),
  );
}

const CACHE_TYPES = new Set(['memory', 'disk', 'network']);
const REASONS = new Set([
  'network',
  'unreadable',
  'unsupported-source',
  'not-allowed',
]);

export const NativeImageView = React.forwardRef<
  HostInstance,
  NativeImageViewProps
>(function AstryxImage(
  {
    uri,
    fit,
    positionX,
    positionY,
    transitionDuration,
    priority,
    cachePolicy,
    autoplay,
    blurhash,
    thumbhash,
    onLoad,
    onError,
    ...rest
  },
  ref,
) {
  const Host = handles().ImageView;
  if (Host === null) {
    return null;
  }
  const handleLoad = (event: NativeSyntheticEvent<ImageViewLoadEvent>) => {
    const {width, height, isAnimated, cacheType} = event.nativeEvent;
    onLoad?.({
      width,
      height,
      isAnimated,
      cacheType: (CACHE_TYPES.has(cacheType)
        ? cacheType
        : 'network') as NativeImageLoad['cacheType'],
    });
  };
  const handleError = (event: NativeSyntheticEvent<ImageViewErrorEvent>) => {
    const reason = (
      REASONS.has(event.nativeEvent.reason)
        ? event.nativeEvent.reason
        : 'unreadable'
    ) as NativeImageError['reason'];
    if (reason === 'not-allowed') {
      projectRuntime = true;
    }
    onError?.({reason, message: event.nativeEvent.message});
  };
  return (
    <Host
      {...rest}
      ref={ref as React.Ref<never>}
      uri={uri}
      fit={fit}
      positionX={positionX}
      positionY={positionY}
      transitionDuration={
        transitionDuration === undefined
          ? undefined
          : Math.max(0, Math.round(transitionDuration))
      }
      priority={priority}
      cachePolicy={cachePolicy}
      autoplay={autoplay}
      {...(blurhash !== undefined ? {blurhash} : null)}
      {...(thumbhash !== undefined ? {thumbhash} : null)}
      onImageLoad={handleLoad}
      onImageError={handleError}
    />
  );
});
