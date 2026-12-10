// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS presentation host (ios/presentation/AstryxPresentationHostView.mm). The view presents its
 * React children in a view controller of its own; UIKit draws the container. Its shadow node (hand-written, so
 * `interfaceOnly`) takes the presented view's size as state, like React Native's Modal.
 * - `kind`: the container. Only `sheet` (UISheetPresentationController) is built; `popover`, `dialog`, `alert` and
 *   `overlay` are reserved and present nothing yet.
 * - `presentationStyle` (revision 2; with `kind` `sheet`): `sheet` is the detent sheet the `sheet*` props configure;
 *   `pageSheet` and `formSheet` are UIKit's page and form sheets as the system configures them (no detents, the swipe
 *   down dismisses; a form sheet is a page sheet on iPhone); `fullScreen` covers the screen with no dismissal gesture;
 *   `overFullScreen` covers it with the presenter still drawn behind the content. The `sheet*` props apply to `sheet`
 *   only, and so does `isModal` false (an undimmed sheet): the other styles always block what is behind. A revision-1
 *   binary ignores the prop and presents the detent sheet.
 * - `animation` (revision 2; the stack screen's prop of that name): how it comes and goes. `default` is UIKit's (the
 *   slide up); `fade` cross-dissolves; `none` presents and dismisses without animation (content that draws its own
 *   entrance). Read when the
 *   presentation starts; the dismissal mirrors it (a swipe stays interactive).
 * - `isPresented`: present or dismiss. Every host shares one presentation queue: a presentation waits for any other
 *   host's transition and is made from the topmost presented controller, so sibling and nested surfaces stack.
 * - `isModal`: dims and blocks what is behind (false: no dimming at any stop, the page stays interactive).
 * - `canDismiss`: the user may dismiss it with the system gesture; otherwise UIKit resists and onDismissAttempt fires.
 * - Sheet: `sheetTallest` is the system large detent, the content's measured `sheetFitHeight`, or `sheetHeights[0]`;
 *   the rest of `sheetHeights` (visible heights in points, tallest first) are custom detents; `sheetSelectedIndex` is
 *   the stop it opens at; `sheetCornerRadius` < 0 keeps the system radius; `sheetCovered`: another modal sheet is stacked
 *   over this one, so it rests at the large detent (UIKit shows a covered sheet behind the new one only from there);
 *   `sheetRetained`: another sheet replaced this one and is up, so it stays presented beneath it, faded out.
 * - `colorScheme` sets the presented controller's interface style (the system material follows it).
 * - `estimatedWidth`/`estimatedHeight`: the content's layout size until UIKit reports the presented view's.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-06. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type PresentationEvent = Readonly<{}>;
export type PresentationDismissEvent = Readonly<{reason: string}>;
export type PresentationDismissAttemptEvent = Readonly<{reason: string}>;
export type PresentationDetentEvent = Readonly<{index: CodegenTypes.Int32}>;

export interface NativeProps extends ViewProps {
  kind?: CodegenTypes.WithDefault<
    'sheet' | 'popover' | 'dialog' | 'alert' | 'overlay',
    'sheet'
  >;
  presentationStyle?: CodegenTypes.WithDefault<
    'sheet' | 'pageSheet' | 'formSheet' | 'fullScreen' | 'overFullScreen',
    'sheet'
  >;
  animation?: CodegenTypes.WithDefault<'default' | 'fade' | 'none', 'default'>;
  /** (iOS, revision 3) The presented route's status bar: hidden while presented (full screen, or over full screen); `false` = no
   * request (from revision 4 the content's navigation host may hide it). */
  statusBarHidden?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * (iOS, revision 3) The presented route's status bar style; `auto` = no request (from revision 4 the content's
   * navigation host answers, else UIKit's default — a route cannot force the default over a content host that sets one). Without it a navigation host
   * inside the content answers (its shown screen). `statusBarHidden` here wins over the content's; from revision 4 the
   * home indicator follows the content's navigation host.
   */
  statusBarStyle?: CodegenTypes.WithDefault<'auto' | 'light' | 'dark', 'auto'>;
  isPresented?: CodegenTypes.WithDefault<boolean, false>;
  isModal?: CodegenTypes.WithDefault<boolean, true>;
  canDismiss?: CodegenTypes.WithDefault<boolean, true>;
  /**
   * The Astryx appearance (README, "Appearance across the bridge"): the mode (`light`, `dark`; '' = not given), the
   * theme's name and the accent — the one token colour that crosses — plus the theme's element radius. Native resolves
   * its own chrome from them and prefers them, when `colorScheme` is set, over the legacy colour props, which stay
   * for an older JavaScript.
   */
  appearance?: Readonly<{
    colorScheme?: string;
    themeName?: string;
    accent?: ColorValue;
    radius?: CodegenTypes.Float;
  }>;
  colorScheme?: CodegenTypes.WithDefault<
    'unspecified' | 'light' | 'dark',
    'unspecified'
  >;
  estimatedWidth?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  estimatedHeight?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  sheetTallest?: CodegenTypes.WithDefault<'large' | 'fit' | 'height', 'large'>;
  sheetHeights?: ReadonlyArray<CodegenTypes.Float>;
  sheetFitHeight?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  sheetSelectedIndex?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  sheetGrabber?: CodegenTypes.WithDefault<boolean, true>;
  sheetScrollExpands?: CodegenTypes.WithDefault<boolean, true>;
  sheetCornerRadius?: CodegenTypes.WithDefault<CodegenTypes.Float, -1>;
  /** Another modal sheet is stacked over this one: it rests at the large detent until uncovered (see the view). */
  sheetCovered?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * The sheet was replaced (core's replace handoff) and its replacer is up: it stays presented beneath it, hidden (it
   * fades out) and never resized for the cover; false again brings it back (Back).
   */
  sheetRetained?: CodegenTypes.WithDefault<boolean, false>;
  /** The presentation finished. */
  onPresent?: CodegenTypes.DirectEventHandler<PresentationEvent>;
  /**
   * The user tried the system dismissal while `canDismiss` is false; UIKit resisted (a sheet rubber-banded), or the
   * VoiceOver escape was refused (revision 2). `reason` (revision 2): `swipe` or `escape`; absent from a revision-1
   * binary, which reports only the swipe.
   */
  onDismissAttempt?: CodegenTypes.DirectEventHandler<PresentationDismissAttemptEvent>;
  /** The user dismissed it (`reason`: `swipe`, or `escape`: the VoiceOver escape, revision 2); it is already gone. */
  onUserDismiss?: CodegenTypes.DirectEventHandler<PresentationDismissEvent>;
  /** It left the screen, by any route. */
  onDismissed?: CodegenTypes.DirectEventHandler<PresentationEvent>;
  /** The user moved a sheet to another stop (index into the stops, tallest first). */
  onDetentChange?: CodegenTypes.DirectEventHandler<PresentationDetentEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>('AstryxPresentationHost', {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
