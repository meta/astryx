// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's media objects the library's players use: `AstryxAudio` and `VideoView` from the media capability
 * (`@astryxdesign/react-native/media`), reached with `AstryxPlatform.capability('media')`; without its
 * native code (`not-linked`, or no platform native code) the hooks report `status: 'unavailable'` and VideoView
 * draws the poster alone. Availability is the platform's answer (`AstryxAudio.isAvailable()`, `isNativeVideoViewAvailable()`),
 * read at call time so a test can script it.
 */
import type React from 'react';
import {AstryxPlatform} from '../../../platform/src/platform';
import type {
  AstryxAudioApi,
  MediaCapabilityModule,
  NativeVideoViewProps,
} from '../../../platform/src/index';

/** The media capability's exports, or null. */
export function mediaPackage(): MediaCapabilityModule | null {
  return AstryxPlatform.capability('media');
}

function safe(isAvailable: () => boolean): boolean {
  try {
    return isAvailable();
  } catch {
    return false;
  }
}

/** The platform's audio object when its module is linked here, else null. */
export function nativeAudio(): AstryxAudioApi | null {
  const audio = mediaPackage()?.AstryxAudio;
  return audio !== undefined && safe(() => audio.isAvailable()) ? audio : null;
}

/**
 * Whether the media capability's video view is registered in this binary — the loader's null-safe form of the platform's
 * own `isNativeVideoViewAvailable()` (`./media`), which keeps that name.
 */
export function videoViewAvailable(): boolean {
  const media = mediaPackage();
  return media !== null && safe(() => media.isNativeVideoViewAvailable());
}

/** The platform's video view when it is registered here, else null. */
export function nativeVideoView(): React.ComponentType<NativeVideoViewProps> | null {
  return videoViewAvailable()
    ? ((mediaPackage()?.NativeVideoView as
        React.ComponentType<NativeVideoViewProps> | undefined) ?? null)
    : null;
}
