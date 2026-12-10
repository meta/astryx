// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS gesture-owner view (ios/AstryxGestureOwnerView.mm). A View with a pan recognizer that only
 * blocks: `owns*` are the physical directions a drag starting on it is its own; the enclosing navigation
 * controller's back-swipe recognizers wait for that recognizer to fail. `releasesScroll`: the view wraps a horizontal
 * scroller; a horizontal drag in a direction it does not own makes the scroller's pan fail (so a back swipe can take
 * a drag at the scroller's leading edge). `ownsEdge`: the screen-edge back swipe yields to the view too (otherwise only
 * the content-wide back swipe does; Android: the view's bounds are excluded from the system back gesture). `backGesture`:
 * when the back gesture may begin on a drag that starts in the view (`always`, `atLeadingEdge`, `never`; `auto` = not
 * declared) — the iOS stack's per-screen back-swipe gate reads the nearest declaring frame for a horizontal scroll view
 * under the touch (default `atLeadingEdge`); Android ignores it for now. `strategy` is a retired probe switch: every
 * binary makes the pop recognizers wait through the delegate, whatever it says.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-05. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  ownsLeft?: CodegenTypes.WithDefault<boolean, false>;
  ownsRight?: CodegenTypes.WithDefault<boolean, false>;
  ownsUp?: CodegenTypes.WithDefault<boolean, false>;
  ownsDown?: CodegenTypes.WithDefault<boolean, false>;
  releasesScroll?: CodegenTypes.WithDefault<boolean, false>;
  ownsEdge?: CodegenTypes.WithDefault<boolean, false>;
  backGesture?: CodegenTypes.WithDefault<
    'auto' | 'always' | 'atLeadingEdge' | 'never',
    'auto'
  >;
  strategy?: CodegenTypes.WithDefault<'delegate' | 'requireToFail', 'delegate'>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxGestureOwnerView',
) as HostComponent<NativeProps>;
