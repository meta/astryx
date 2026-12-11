// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core's native handle types (src/native.ts holds the values per platform). Only core's own modules and views are
 * typed here, every key required-nullable (each platform file fills every one; `null` is the absent case, never a
 * missing key); each capability registers its handles under its name (src/nativeHandles.ts), and the index
 * signature lets a test lay any capability's handle over them by key. Internal: tests script modules and views through
 * `/testing`'s `mockPlatform` keys; the `setNativeForTesting({…})` form of this record is deprecated there (removed in
 * 0.8.0).
 */
import type {HostComponent} from 'react-native';
import type {NativeProps as MaterialNativeProps} from './specs/AstryxMaterialViewNativeComponent';
import type {NativeProps as GlassContainerNativeProps} from './specs/AstryxGlassContainerViewNativeComponent';
import type {NativeProps as ScrollEdgeNativeProps} from './specs/AstryxScrollEdgeViewNativeComponent';
import type {NativeProps as GlassNativeProps} from './specs/AstryxGlassViewNativeComponent';
import type {Spec as ClipboardSpec} from './specs/NativeAstryxClipboard';
import type {Spec as FilePickerSpec} from './specs/NativeAstryxFilePicker';
import type {Spec as HapticsSpec} from './specs/NativeAstryxHaptics';
import type {NativeProps as IconViewNativeProps} from './specs/AstryxIconViewNativeComponent';
import type {NativeProps as ImageViewNativeProps} from './specs/AstryxImageViewNativeComponent';
import type {Spec as IconsSpec} from './specs/NativeAstryxIcons';
import type {Spec as ImagesSpec} from './specs/NativeAstryxImages';
import type {NativeProps as SymbolNativeProps} from './specs/AstryxSymbolViewNativeComponent';
import type {NativeProps as VectorNativeProps} from './specs/AstryxVectorViewNativeComponent';

export interface PlatformNative {
  readonly haptics: HapticsSpec | null;
  readonly clipboard: ClipboardSpec | null;
  /** The file picker TurboModule (iOS: PHPicker, the camera, the document picker; Android: Photo Picker, OpenDocument). */
  readonly filePicker: FilePickerSpec | null;
  /** The symbol view, when its pod is linked (probe with `AstryxPlatform.isRegistered`). @platform ios */
  readonly SymbolView: HostComponent<SymbolNativeProps> | null;
  readonly MaterialView: HostComponent<MaterialNativeProps> | null;
  /** The iOS glass container (UIGlassContainerEffect, iOS 26+): glass inside it blends as one group. */
  readonly GlassContainer: HostComponent<GlassContainerNativeProps> | null;
  /** The icon mask view (iOS and Android): a cached or local mask set while it mounts. */
  readonly IconView: HostComponent<IconViewNativeProps> | null;
  /** The image view (iOS and Android): the library's Image draws through it (images/ImageView.tsx). */
  readonly ImageView: HostComponent<ImageViewNativeProps> | null;
  /** The icon view's mask cache TurboModule (`prefetch`). */
  readonly icons: IconsSpec | null;
  /** The image view's cache TurboModule (`prefetch`, `clearCache`; images/images.ts). */
  readonly images: ImagesSpec | null;
  /** The vector view (iOS CoreGraphics, Android Canvas): `NativeVectorView` draws a `VectorScene` through it. */
  readonly VectorView: HostComponent<VectorNativeProps> | null;
  /** The iOS scroll-edge view (iOS 26+ edge effect and element container for an app-drawn bar). @platform ios */
  readonly ScrollEdge: HostComponent<ScrollEdgeNativeProps> | null;
  /** The glass view: its children inside the glass (iOS 26+ UIGlassEffect; a plain view on Android). */
  readonly GlassView: HostComponent<GlassNativeProps> | null;
  /** A capability's handle, by the key it registered (`audio`, `WebView`, `NativeButton`, …). */
  readonly [handle: string]: unknown;
}
