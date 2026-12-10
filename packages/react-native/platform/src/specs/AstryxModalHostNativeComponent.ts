// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the modal host (ios/modal/AstryxModalHostView.mm): React Native's Modal host under another name, which
 * presents from the TOP of the presentation stack that starts at its page's view controller, so two of its windows can be
 * siblings (React Native's own presents from the page, which UIKit refuses while the page already presents one). The
 * drawn sheet uses it to give each sheet its own window at its own place in the tree.
 * The shadow node is hand-written (so `interfaceOnly`): it reuses React Native's own C++ props, event emitter and state
 * types for its Modal host, and the props and events below are exactly React Native's Modal host's (its JavaScript view
 * config only). Presentation styles, orientations, swipe dismissal, onShow/onDismiss/onRequestClose and VoiceOver focus
 * behave as React Native's Modal. When a window closes under others of this kind, those are dismissed with it and
 * presented again from the new top, without animation.
 * Not served to Preview projects until listed there; Android does not register it (its Dialogs already stack): the
 * JavaScript face falls back to React Native's Modal there and on a binary without it.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-10.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

type OrientationChangeEvent = Readonly<{orientation: 'portrait' | 'landscape'}>;

export interface NativeProps extends ViewProps {
  animationType?: CodegenTypes.WithDefault<'none' | 'slide' | 'fade', 'none'>;
  presentationStyle?: CodegenTypes.WithDefault<
    'fullScreen' | 'pageSheet' | 'formSheet' | 'overFullScreen',
    'fullScreen'
  >;
  transparent?: CodegenTypes.WithDefault<boolean, false>;
  statusBarTranslucent?: CodegenTypes.WithDefault<boolean, false>;
  navigationBarTranslucent?: CodegenTypes.WithDefault<boolean, false>;
  hardwareAccelerated?: CodegenTypes.WithDefault<boolean, false>;
  onRequestClose?: CodegenTypes.DirectEventHandler<null>;
  onShow?: CodegenTypes.DirectEventHandler<null>;
  onDismiss?: CodegenTypes.DirectEventHandler<null>;
  visible?: CodegenTypes.WithDefault<boolean, false>;
  allowSwipeDismissal?: CodegenTypes.WithDefault<boolean, false>;
  supportedOrientations?: CodegenTypes.WithDefault<
    ReadonlyArray<
      | 'portrait'
      | 'portrait-upside-down'
      | 'landscape'
      | 'landscape-left'
      | 'landscape-right'
    >,
    'portrait'
  >;
  onOrientationChange?: CodegenTypes.DirectEventHandler<OrientationChangeEvent>;
  identifier?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>('AstryxModalHost', {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
