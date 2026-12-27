// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: core's TurboModules (haptics, clipboard, file picker, icons) and the symbol, material, icon and vector views
// (ios/Capabilities). The capabilities register their own handles. See native.ts.
import MaterialView from './specs/AstryxMaterialViewNativeComponent';
import GlassContainer from './specs/AstryxGlassContainerViewNativeComponent';
import ScrollEdge from './specs/AstryxScrollEdgeViewNativeComponent';
import GlassView from './specs/AstryxGlassViewNativeComponent';
import clipboard from './specs/NativeAstryxClipboard';
import filePicker from './specs/NativeAstryxFilePicker';
import haptics from './specs/NativeAstryxHaptics';
import IconView from './specs/AstryxIconViewNativeComponent';
import ImageView from './specs/AstryxImageViewNativeComponent';
import icons from './specs/NativeAstryxIcons';
import images from './specs/NativeAstryxImages';
import SymbolView from './specs/AstryxSymbolViewNativeComponent';
import VectorView from './specs/AstryxVectorViewNativeComponent';
import type {PlatformNative} from './nativeTypes';

export type {PlatformNative} from './nativeTypes';
export const native: PlatformNative = {
  haptics: haptics ?? null,
  clipboard: clipboard ?? null,
  filePicker: filePicker ?? null,
  SymbolView,
  MaterialView,
  GlassContainer,
  IconView,
  ImageView,
  icons: icons ?? null,
  images: images ?? null,
  VectorView,
  ScrollEdge,
  GlassView,
};
