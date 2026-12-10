// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions (rn-library.md section 4; round-3 review P1-4 / P20 §5.3 item 3): every name the library's
// public entries share with the platform layer is the platform's own declaration — one declaration per name inside
// the package, re-exported and never re-shaped. `Same<A, B>` is true only for identical types (both directions, and
// `any` on neither side). No runtime.
import type * as Root from '../index';
import type * as Platform from '../../platform/src/index';
import type * as Seam from './seam';

type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

// The controls' shared vocabulary (the review's three names), from the library root.
export type _NativeColorScheme = Assert<
  Same<Root.NativeColorScheme, Platform.NativeColorScheme>
>;
export type _NativeKeyboardType = Assert<
  Same<Root.NativeKeyboardType, Platform.NativeKeyboardType>
>;
export type _NativeButtonProps = Assert<
  Same<Root.NativeButtonProps, Platform.NativeButtonProps>
>;
export type _NativeTextFieldProps = Assert<
  Same<Root.NativeTextFieldProps, Platform.NativeTextFieldProps>
>;
// The library's host props carry their own names (what a component hands the platform's control), never the platform's.
export type _HostPropsAreDistinct = Assert<
  Same<Seam.NativeButtonHostProps, Platform.NativeButtonProps> extends true
    ? false
    : true
>;

// The web view's events and types (WebView/WebContent take them as they are).
export type _NativeWebViewProps = Assert<
  Same<Root.NativeWebViewProps, Platform.NativeWebViewProps>
>;
export type _NativeWebViewFailure = Assert<
  Same<Root.NativeWebViewFailure, Platform.NativeWebViewFailure>
>;
export type _NativeWebViewSource = Assert<
  Same<Root.NativeWebViewSource, Platform.NativeWebViewSource>
>;
export type _WebLoadStartEvent = Assert<
  Same<Root.WebLoadStartEvent, Platform.WebLoadStartEvent>
>;
export type _WebLoadEvent = Assert<
  Same<Root.WebLoadEvent, Platform.WebLoadEvent>
>;
export type _WebProgressEvent = Assert<
  Same<Root.WebProgressEvent, Platform.WebProgressEvent>
>;
export type _WebContentHeightEvent = Assert<
  Same<Root.WebContentHeightEvent, Platform.WebContentHeightEvent>
>;
export type _WebMessageEvent = Assert<
  Same<Root.WebMessageEvent, Platform.WebMessageEvent>
>;
export type _WebOpenExternalEvent = Assert<
  Same<Root.WebOpenExternalEvent, Platform.WebOpenExternalEvent>
>;
export type _WebNavigationBlockedEvent = Assert<
  Same<Root.WebNavigationBlockedEvent, Platform.WebNavigationBlockedEvent>
>;
export type _WebNavigationBlockedReason = Assert<
  Same<Root.WebNavigationBlockedReason, Platform.WebNavigationBlockedReason>
>;
export type _WebContentErrorReason = Assert<
  Same<Root.WebContentErrorReason, Platform.WebContentErrorReason>
>;
export type _WebSessionProp = Assert<
  Same<Root.WebSessionProp, Platform.WebSessionProp>
>;
export type _WebSessionOptions = Assert<
  Same<Root.WebSessionOptions, Platform.WebSessionOptions>
>;
export type _WebViewFeature = Assert<
  Same<Root.WebViewFeature, Platform.WebViewFeature>
>;

// Results and the objects' vocabularies.
export type _AstryxResult = Assert<
  Same<
    Root.AstryxResult<{readonly value: string}, 'x'>,
    Platform.AstryxResult<{readonly value: string}, 'x'>
  >
>;
export type _AstryxFailure = Assert<
  Same<Root.AstryxFailure<'x'>, Platform.AstryxFailure<'x'>>
>;
export type _AstryxCommonReason = Assert<
  Same<Root.AstryxCommonReason, Platform.AstryxCommonReason>
>;
export type _GetStringResult = Assert<
  Same<Root.GetStringResult, Platform.GetStringResult>
>;
export type _SetStringResult = Assert<
  Same<Root.SetStringResult, Platform.SetStringResult>
>;
export type _PickFilesResult = Assert<
  Same<Root.PickFilesResult, Platform.PickFilesResult>
>;
export type _FilePickerRequest = Assert<
  Same<Root.FilePickerRequest, Platform.FilePickerRequest>
>;
export type _SignInResult = Assert<
  Same<Root.SignInResult, Platform.SignInResult>
>;
export type _AuthSessionRequest = Assert<
  Same<Root.AuthSessionRequest, Platform.AuthSessionRequest>
>;
export type _AuthSessionReason = Assert<
  Same<Root.AuthSessionReason, Platform.AuthSessionReason>
>;
export type _RedirectUriOptions = Assert<
  Same<Root.RedirectUriOptions, Platform.RedirectUriOptions>
>;
export type _HapticKind = Assert<Same<Root.HapticKind, Platform.HapticKind>>;
export type _MediaSource = Assert<Same<Root.MediaSource, Platform.MediaSource>>;
export type _MediaPlayerOptions = Assert<
  Same<Root.MediaPlayerOptions, Platform.MediaPlayerOptions>
>;
export type _MediaState = Assert<Same<Root.MediaState, Platform.MediaState>>;
export type _MediaPlayer = Assert<Same<Root.MediaPlayer, Platform.MediaPlayer>>;
export type _PictureInPictureState = Assert<
  Same<Root.PictureInPictureState, Platform.PictureInPictureState>
>;
export type _NativeVideoViewProps = Assert<
  Same<Root.NativeVideoViewProps, Platform.NativeVideoViewProps>
>;
export type _GlassContainerViewProps = Assert<
  Same<Root.GlassContainerViewProps, Platform.GlassContainerViewProps>
>;
export type _MaterialViewProps = Assert<
  Same<Root.MaterialViewProps, Platform.MaterialViewProps>
>;
export type _SymbolViewProps = Assert<
  Same<Root.SymbolViewProps, Platform.SymbolViewProps>
>;
export type _GestureOwnerViewProps = Assert<
  Same<Root.GestureOwnerViewProps, Platform.GestureOwnerViewProps>
>;
export type _PlatformInfo = Assert<
  Same<Root.PlatformInfo, Platform.PlatformInfo>
>;
export type _PlatformFeatureName = Assert<
  Same<Root.PlatformFeatureName, Platform.PlatformFeatureName>
>;
export type _CapabilityLinkState = Assert<
  Same<Root.CapabilityLinkState, Platform.CapabilityLinkState>
>;

// The `/platform` entry's gesture and control types.
export type _NativeSwipeRowProps = Assert<
  Same<Seam.NativeSwipeRowProps, Platform.NativeSwipeRowProps>
>;
export type _NativeDragSnapProps = Assert<
  Same<Seam.NativeDragSnapProps, Platform.NativeDragSnapProps>
>;
export type _NativeZoomPagerProps = Assert<
  Same<Seam.NativeZoomPagerProps, Platform.NativeZoomPagerProps>
>;
export type _NativeSwipeRowHandle = Assert<
  Same<Seam.NativeSwipeRowHandle, Platform.NativeSwipeRowHandle>
>;
export type _NativeDragSnapHandle = Assert<
  Same<Seam.NativeDragSnapHandle, Platform.NativeDragSnapHandle>
>;
export type _NativeZoomPagerHandle = Assert<
  Same<Seam.NativeZoomPagerHandle, Platform.NativeZoomPagerHandle>
>;
export type _SeamNativeColorScheme = Assert<
  Same<Seam.NativeColorScheme, Platform.NativeColorScheme>
>;
export type _SeamNativeKeyboardType = Assert<
  Same<Seam.NativeKeyboardType, Platform.NativeKeyboardType>
>;
export type _SeamNativeWebViewProps = Assert<
  Same<Seam.NativeWebViewProps, Platform.NativeWebViewProps>
>;
export type _SeamNativeWebViewHandle = Assert<
  Same<Seam.NativeWebViewHandle, Platform.NativeWebViewHandle>
>;
