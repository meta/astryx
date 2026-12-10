// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: core's TurboModules (android/…/AstryxHapticsModule.kt, AstryxClipboardModule.kt, AstryxFilePickerModule.kt, icons/AstryxIconsModule.kt), the icon view (icons/AstryxIconView.kt) and the vector view (vector/AstryxVectorView.kt). No symbol or material view: Android keeps the theme's masks and the translucent token
// fill (README). The capabilities register their own handles. See native.ts.
import clipboard from './specs/NativeAstryxClipboard';
import filePicker from './specs/NativeAstryxFilePicker';
import haptics from './specs/NativeAstryxHaptics';
// The glass view is registered on Android too: a plain view around its children (android/…/material/AstryxGlassView.kt).
import GlassView from './specs/AstryxGlassViewNativeComponent';
import IconView from './specs/AstryxIconViewNativeComponent';
import ImageView from './specs/AstryxImageViewNativeComponent';
import icons from './specs/NativeAstryxIcons';
import images from './specs/NativeAstryxImages';
import VectorView from './specs/AstryxVectorViewNativeComponent';
import type {PlatformNative} from './nativeTypes';

export type {PlatformNative} from './nativeTypes';
export const native: PlatformNative = {
  haptics: haptics ?? null,
  clipboard: clipboard ?? null,
  filePicker: filePicker ?? null,
  SymbolView: null,
  MaterialView: null,
  GlassContainer: null,
  IconView,
  ImageView,
  icons: icons ?? null,
  images: images ?? null,
  VectorView,
  ScrollEdge: null,
  GlassView,
};
