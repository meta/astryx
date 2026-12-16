// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme icon masks in their first frame: which view draws a mask, and the prefetch of a theme's whole set so every mask
 * is in the platform's cache before a menu opens. The platform's `NativeIconView` sets a cached, bundled or on-disk mask
 * while it mounts (React Native's Image loads each source asynchronously, so a menu's icons would land one by one);
 * `AstryxIcons.prefetch` warms its cache with the remote (Metro) masks.
 *
 * - `useNativeIconView()`: the platform's icon view when the platform is on in this subtree and the view is in this
 *   binary, else null — Icon then draws `<Image fadeDuration={0}>` (web, Jest, a binary without the view).
 * - `prefetchIconSet(sources)`: resolves each mask's asset (`Image.resolveAssetSource`) and hands the URIs to
 *   `AstryxIcons.prefetch` once per set; the cache loads only what it lacks. Resolves with the platform's result.
 * - `IconSetPrefetch`: rendered by AstryxProvider: prefetches the resolver's set when the theme (its icon set) changes.
 *   Nothing without the view or the module (Image's own caches are keyed by size and do not survive Metro), or with the
 *   platform off; a Preview project's runtime answers `not-allowed` and is ignored.
 */
import React from 'react';
import {Image, PixelRatio} from 'react-native';
import type {ImageSourcePropType} from 'react-native';
import {AstryxIcons} from '../../../platform/src/icons/icons';
import {
  isNativeIconViewAvailable,
  NativeIconView,
} from '../../../platform/src/icons/IconView';
import {ok} from '../../../platform/src/result';
import type {PrefetchIconsResult} from '../../../platform/src/index';
import {probe, usePlatformEnabled} from './context';

/** The platform's icon view for this subtree, or null (the platform off, or the view not in this binary). */
export function useNativeIconView(): typeof NativeIconView | null {
  const isPlatformEnabled = usePlatformEnabled();
  // The probe is a cached registry lookup, so asking per Icon costs one property read.
  return isPlatformEnabled && probe(isNativeIconViewAvailable)
    ? NativeIconView
    : null;
}

/** The asset URIs of a set of mask sources at this device's scale (sources that resolve to nothing are skipped). */
export function iconSetUris(sources: Iterable<ImageSourcePropType>): string[] {
  const uris: string[] = [];
  for (const source of sources) {
    const resolved = Image.resolveAssetSource(source);
    if (resolved?.uri) {
      uris.push(resolved.uri);
    }
  }
  return uris;
}

/** The pixel scale of the set's assets as React Native picked them (the device's scale, rounded as assets are). */
export function iconSetScale(sources: Iterable<ImageSourcePropType>): number {
  for (const source of sources) {
    const resolved = Image.resolveAssetSource(source);
    if (resolved?.scale) {
      return resolved.scale;
    }
  }
  return PixelRatio.get();
}

/** Prefetches a set of mask sources into the platform's icon cache (one call; an empty set calls nothing). */
export function prefetchIconSet(
  sources: Iterable<ImageSourcePropType>,
): Promise<PrefetchIconsResult> {
  const list = Array.from(sources);
  const uris = iconSetUris(list);
  if (uris.length === 0) {
    return Promise.resolve(ok({loaded: 0, failed: 0}));
  }
  return AstryxIcons.prefetch({uris, scale: iconSetScale(list)});
}

/**
 * Prefetches `sources` (a theme's icon set) whenever the set changes, where the platform draws icons. Nested providers
 * (a Theme inside the app, the doc site's example stages) each ask for their own set; the native cache loads misses
 * only and shares in-flight fetches, so a repeated set costs one list walk and nothing on the network.
 */
export function IconSetPrefetch({
  sources,
}: {
  sources: Iterable<ImageSourcePropType> | null;
}): null {
  const isPlatformEnabled = usePlatformEnabled();
  const isAvailable =
    isPlatformEnabled &&
    probe(isNativeIconViewAvailable) &&
    probe(AstryxIcons.isAvailable);
  React.useEffect(() => {
    if (!isAvailable || sources === null) {
      return;
    }
    // Nothing registered (the built-in glyphs are vectors): no call.
    if (
      Array.isArray(sources) ? sources.length === 0 : [...sources].length === 0
    ) {
      return;
    }
    prefetchIconSet(sources).catch(() => undefined);
  }, [isAvailable, sources]);
  return null;
}
