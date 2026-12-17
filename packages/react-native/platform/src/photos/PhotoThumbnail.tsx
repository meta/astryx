// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `PhotoThumbnail`: one photo library asset's picture, decoded natively at the view's own size (iOS PhotoKit's caching
 * image manager, ios/photos/AstryxPhotoThumbnailView.mm; Android ContentResolver thumbnails,
 * android/…/photos/AstryxPhotoThumbnailView.kt), through one process-wide memory cache keyed by asset and size: a
 * grid cell per asset, and no picture crosses JavaScript. Lab code: not a support claim.
 *
 * `assetId` is an id `AstryxPhotoLibrary.listAssets` answered. `contentMode` `cover` (default) fills and crops,
 * `contain` fits. `onLoad({width, height})` reports the decoded pixels; `onError(failure)` an `AstryxFailure` with
 * `missing`, `denied`, `unreadable`, a common reason as the native side reported it (`not-allowed` in a namespaced runtime),
 * or the absent view's `not-linked` (the app did not opt the photos capability in) / `no-native-view` (web, Jest) —
 * `fallback` is drawn (nothing by default) and the error reported once.
 */
import React from 'react';
import type {NativeSyntheticEvent} from 'react-native';
import {ASTRYX_COMMON_REASONS, AstryxPlatform, fail} from '../index';
import type {PhotoThumbnailProps, PhotoThumbnailReason} from '../index';
import {
  PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME,
  useReportNoNativeView,
} from '../host';
import NativePhotoThumbnailView from '../specs/photos/AstryxPhotoThumbnailViewNativeComponent';
import type {
  PhotoThumbnailErrorEvent,
  PhotoThumbnailLoadEvent,
} from '../specs/photos/AstryxPhotoThumbnailViewNativeComponent';

const REASONS: ReadonlySet<string> = new Set<PhotoThumbnailReason>([
  'missing',
  'denied',
  'unreadable',
]);

/** Whether the native thumbnail view is registered in this binary (read once; `/testing` scripts it). */
export function isPhotoThumbnailAvailable(): boolean {
  return AstryxPlatform.isRegistered(PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME);
}

export function PhotoThumbnail(
  props: PhotoThumbnailProps,
): React.ReactElement | null {
  const {
    assetId,
    contentMode = 'cover',
    onLoad,
    onError,
    fallback,
    style,
    testID,
    accessibilityLabel,
  } = props;
  const hasView = isPhotoThumbnailAvailable();
  // The absent-view contract's leaf half (core's absentView.ts): `no-native-view` once per mount, then the fallback.
  useReportNoNativeView(
    !hasView,
    onError,
    'photo thumbnail',
    undefined,
    'photos',
  );
  if (!hasView) {
    return fallback === undefined ? null : <>{fallback}</>;
  }
  return (
    <NativePhotoThumbnailView
      assetId={assetId}
      contentMode={contentMode}
      style={style}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onThumbnailLoad={(event: NativeSyntheticEvent<PhotoThumbnailLoadEvent>) =>
        onLoad?.({
          width: event.nativeEvent.width,
          height: event.nativeEvent.height,
        })
      }
      onThumbnailError={(
        event: NativeSyntheticEvent<PhotoThumbnailErrorEvent>,
      ) => {
        const raw = event.nativeEvent.reason;
        const reason =
          REASONS.has(raw) || ASTRYX_COMMON_REASONS.has(raw)
            ? (raw as PhotoThumbnailReason)
            : 'error';
        onError?.(
          fail<PhotoThumbnailReason>(reason, event.nativeEvent.message),
        );
      }}
    />
  );
}
