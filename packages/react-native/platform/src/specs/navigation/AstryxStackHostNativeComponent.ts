// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS stack host (ios/navigation/AstryxStackHostView.mm), the navigation design §3.2 and the host
 * contract §3.6. The host owns a UINavigationController, a child view controller of the nearest view controller above
 * it (the walk stops at a Preview boundary); each `AstryxStackScreen` child is one controller in its stack. The router
 * owns the screen list: after every mount transaction the host diffs its active screens against the navigation
 * controller's actual stack and applies it (push, pop to a prefix, otherwise one setViewControllers); while a transition
 * runs it waits, then re-diffs against the actual stack.
 * - `navigatorKey`: the router's navigator key, carried by every event.
 * - `canPop`: no active `usePreventRemove`. The back button and the VoiceOver escape show iff depth > 1; they pop iff
 *   `canPop`, otherwise they emit `onBackPrevented`.
 * - `swipeEnabled`: `canPop` and the top screen's `gestureEnabled`. The edge and content pop recognizers are enabled iff
 *   depth > 1 and `swipeEnabled`; the long-press back menu follows `canPop`.
 * - `backEnabled`: `canPop` and no JavaScript back consumer (Android system back; carried on iOS for one contract).
 * - `popToRootEnabled`: no route above the root guards its removal. A system tab re-select (the tabs host) pops
 *   the stack to its root natively only then; otherwise the host emits `onBackPrevented` with `source: 'reselect'`.
 * - `estimatedWidth`/`estimatedHeight`: a new screen's first layout size, until its controller reports its view's.
 * - `colorScheme` sets the navigation controller's interface style (`unspecified` follows the system): its bars' system
 *   material and controls follow it. The router sets it from the theme (dark when the page fill is dark).
 * An adapter router must publish `canPop`, `swipeEnabled` and `backEnabled` (all default false: nothing pops natively
 * until the router says it may).
 *
 * Events: `onWillShow`/`onDidShow` at the start/end of a transition (`animated`); `onGestureCancel` for a cancelled
 * interactive pop (no pop is reported); `onNativePop` once per settled transition with every route UIKit removed (back
 * button, its menu, edge or content swipe), which the router removes in one action; `onScreenDismissed` once when an
 * `active: false` screen is out of the stack (also one pushed and removed within one transition); `onBackPrevented`
 * when the back button or the VoiceOver escape is used while `canPop` is false, or (`reselect`) when the tab holding the
 * stack is re-selected while `popToRootEnabled` is false. `onPopStart` on the LEAVING top screen when a
 * native pop starts, before its transition begins (Android: before the FragmentManager's pop transaction; iOS: in the
 * navigation controller's willShow of the pop, before `onWillShow`), with its `source`: `gesture` (the predictive back
 * gesture's start; the iOS edge, content or full-width swipe's began state), `key` (Android system back without a
 * gesture: three-button navigation, a hardware key, TalkBack; iOS: the VoiceOver escape) or `button` (the header's back
 * button, its long-press menu on iOS). Each is followed by the pop or, for a gesture, by `onGestureCancel`. Never for a
 * pop the router asked for (JavaScript already knows), a prevented back (`onBackPrevented`) or a tab re-select.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type StackShowEvent = Readonly<{
  navigatorKey: string;
  routeKey: string;
  animated: boolean;
}>;
export type StackRouteEvent = Readonly<{
  navigatorKey: string;
  routeKey: string;
}>;
// `string[]`, not `ReadonlyArray`: codegen reads only the array syntax in event payloads.
export type StackNativePopEvent = Readonly<{
  navigatorKey: string;
  keys: string[];
}>;
export type StackPopStartEvent = Readonly<{
  navigatorKey: string;
  routeKey: string;
  source: 'gesture' | 'key' | 'button';
}>;
export type StackBackPreventedEvent = Readonly<{
  navigatorKey: string;
  routeKey: string;
  source: 'button' | 'escape' | 'reselect';
}>;

export interface NativeProps extends ViewProps {
  navigatorKey?: string;
  canPop?: CodegenTypes.WithDefault<boolean, false>;
  swipeEnabled?: CodegenTypes.WithDefault<boolean, false>;
  backEnabled?: CodegenTypes.WithDefault<boolean, false>;
  popToRootEnabled?: CodegenTypes.WithDefault<boolean, false>;
  colorScheme?: CodegenTypes.WithDefault<
    'unspecified' | 'light' | 'dark',
    'unspecified'
  >;
  estimatedWidth?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  estimatedHeight?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  onWillShow?: CodegenTypes.DirectEventHandler<StackShowEvent>;
  onDidShow?: CodegenTypes.DirectEventHandler<StackShowEvent>;
  onGestureCancel?: CodegenTypes.DirectEventHandler<StackRouteEvent>;
  /** `source`: `gesture`, `key` or `button`; on the leaving top screen, before the pop's transition begins. */
  onPopStart?: CodegenTypes.DirectEventHandler<StackPopStartEvent>;
  onNativePop?: CodegenTypes.DirectEventHandler<StackNativePopEvent>;
  onScreenDismissed?: CodegenTypes.DirectEventHandler<StackRouteEvent>;
  /** `source`: `button`, `escape`, or `reselect` (a system tab re-select while `popToRootEnabled` is false). */
  onBackPrevented?: CodegenTypes.DirectEventHandler<StackBackPreventedEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxStackHost',
) as HostComponent<NativeProps>;
