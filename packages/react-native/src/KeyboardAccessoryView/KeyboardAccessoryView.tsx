// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * KeyboardAccessoryView — the container of a composer docked at a screen's bottom, riding the software keyboard. Not React Native's
 * deprecated `InputAccessoryView`: the content stays in the app's view hierarchy and window.
 * @input children (the composer), chrome ('glass' | 'solid' | 'none', default 'none': a bar behind the composer
 *   filling the frame, internal/chrome.tsx; solid while the keyboard is up or inside a sheet; it stops at a floating bar's
 *   edge), restsAboveSafeArea (default true: with the keyboard hidden the content rests above the window's bottom inset — the
 *   home indicator, the app-fed bottom inset — and the chrome floating over it, a tab bar; false: flush with the bottom),
 *   keyboardGap (default 0: pt kept between the content and the keyboard's top while it covers the frame, in the padding;
 *   the rest unchanged; not applied with Android's native dock yet); id/isHidden; library-internal side padding from the
 *   enclosing layout (AccessorySideInsetContext: one value at rest, one under the keyboard, ChatLayout's restingDockInset)
 * @output the children at the top of a frame whose bottom padding is the keyboard's overlap with it (plus keyboardGap)
 *   while a docked keyboard is shown, else the bottom inset (or 0): never their sum, as the keyboard covers the
 *   bottom band. On iOS with the native dock the padding lands in one un-animated commit while the dock rides the
 *   children on the keyboard's own duration and curve on the render server (without it, the padding change rides the
 *   keyboard's duration as a layout animation, `useKeyboardCurve`). The
 *   children's height is reported to the enclosing screen's insets as bottom chrome (`useReportChromeInset`), as a
 *   drawn header reports its top, so surfaces that clear the screen's chrome (toasts, floating controls) clear it.
 * @position the bottom of a screen (ChatLayout's dock), or a sheet's footer. On a tabbed screen with a drawn TabBar
 *   floating over the content, the app places the accessory above the bar: a wrapper View with a bottom margin of the
 *   bar's height (TabBar's `onHeightChange`), so the dock, and its chrome, which fills only the accessory's own frame,
 *   never meets the tab bar's glass.
 * RN/system control: where the platform's `AstryxKeyboardDock` is registered (iOS; Android revision 3) the frame is that
 *   native view. Android: the dock follows the IME's animated inset (WindowInsetsAnimationCompat) on the UI thread on
 *   every frame of a show and a hide — a translation against the padding laid out here (`bottomInset`, `restingInset`),
 *   0 once the IME has settled and the padding matches — and its start/end reports set the padding with no layout
 *   animation (on the measured path; a drawn sheet's computed footer overlap is scheduled by the sheet from the same
 *   reports, AccessorySurfaceDockContext; a natively lifted drawn sheet's body provides a computed overlap of 0, so the
 *   dock there is parked and the panel's own lift dock carries it — a drag of the panel as the IME settles cannot
 *   land in its padding; a covered screen leaves it parked). iOS: a show, hide or height change rides on the render
 *   server — the dock animates its children to the keyboard's place with the keyboard's own duration and curve, in the
 *   keyboard's own transaction, as UIKit's input accessory view does, and the padding lands in one un-animated commit
 *   that the dock compensates in the same transaction; during
 *   an interactive dismissal (`keyboardDismissMode="interactive"` on the list above) the children follow the keyboard's
 *   top frame by frame natively, with no JavaScript per frame; a change's start and end still come through React
 *   Native's `Keyboard` events (the shared frame), and the padding comes from the overlap the dock
 *   reports (`onKeyboardDockChange`, its own window geometry against the keyboard's end frame), so nothing is measured
 *   in JavaScript. Without it (web, Jest, an older binary) the frame is a `View`, the overlap is measured
 *   (`useKeyboardOverlap`) and the children move at the start and end of a keyboard change, as every library surface does.
 *   Focus-gated: a covered stack screen stays rendered, so only the focused screen's accessory pads and follows
 *   (provided by the router; focused outside a navigator). Inside a native sheet the sheet
 *   provides the overlap mode (`KeyboardOverlapModeProvider`): an iPhone sheet UIKit does not lift
 *   counts the keyboard's full height (`window-bottom`) and a lifted one (a hug sheet, an iPad card) adds nothing
 *   (`none`) — neither measures; the native dock still follows an interactive dismissal from its own keyboard layout
 *   guide, which resolves in the sheet's view.
 * Accessibility: no element of its own; the children keep theirs (the chrome is decorative, hidden from both readers).
 */
import React from 'react';
import {
  LayoutAnimation,
  View,
  type HostInstance,
  type LayoutChangeEvent,
} from 'react-native';
import {
  InternalKeyboardDockView,
  isKeyboardDockFollowingAvailable,
} from '../../platform/src/keyboard/KeyboardDockView';
import type {KeyboardDockChange} from '../../platform/src/index';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  useChromeInsets,
  useInsets,
  useReportChromeInset,
} from '../platform/insets';
import {
  useKeyboardCurve,
  useKeyboardFrame,
  useKeyboardOverlap,
  useKeyboardOverlapMode,
} from '../platform/keyboard';
import {isAndroid, isIOS} from '../platform/constants';
import {useIsScreenFocused} from '../platform/screenFocus';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';
import type {KeyboardAccessoryViewCoreProps} from './KeyboardAccessoryView.contract';
import {useKeyboardAccessoryViewStyles} from './KeyboardAccessoryView.styles';
import {DockChrome, useKeyboardCoverLatch} from './internal/chrome';
import {
  AccessorySideInsetContext,
  keyboardAccessoryCovers,
  keyboardAccessorySide,
} from './internal/sideInsets';

export type KeyboardAccessoryViewProps = KeyboardAccessoryViewCoreProps &
  RNBaseProps;

/** The ease of a settled report's correction (the dock moved with a sheet during the keyboard's change). */
const SETTLED_CORRECTION = {
  duration: 180,
  update: {duration: 180, type: LayoutAnimation.Types.easeInEaseOut},
};

/**
 * The frame's bottom padding: the keyboard's overlap while a docked keyboard covers the frame, else the resting inset;
 * never both (the keyboard covers the bottom band). A covered screen's accessory keeps the resting inset whatever the
 * keyboard does.
 *
 * `isKeyboardDocked` (Android): a docked keyboard is up. Then the overlap is the padding even when it is 0: the keyboard
 * covers the window's bottom band (the navigation bar under the IME, the bottom inset), so a frame the keyboard does not
 * overlap — one inside a surface already lifted to the IME's top, the drawn sheet, whose lift is the whole covered height
 * since the shared frame counts the navigation bar (platform/keyboard `dockedFrame`) — has no inset below it to rest
 * above. Without it (iOS, where UIKit places its sheets) a frame the keyboard misses keeps the resting inset.
 *
 * `gap` (`keyboardGap`, default 0) is added above the keyboard while it covers the frame — part of the same padding, so
 * it lands in the keyboard change's one padding commit (which the native dock compensates) and the content never
 * changes size for it; the rest is unchanged.
 */
export function keyboardAccessoryBottom({
  keyboard,
  rest,
  isFocused,
  isKeyboardDocked = false,
  gap = 0,
}: {
  keyboard: number;
  rest: number;
  isFocused: boolean;
  isKeyboardDocked?: boolean;
  gap?: number;
}): number {
  if (!keyboardAccessoryCovers({keyboard, isFocused, isKeyboardDocked})) {
    return rest;
  }
  const extra = Number.isFinite(gap) ? Math.max(0, gap) : 0;
  return Math.max(0, keyboard) + extra;
}

/**
 * Where the content rests with the keyboard hidden: above the window's bottom inset (the home indicator, the app-fed
 * inset) AND the chrome floating over that edge beyond it (a navigator's tab bar the content runs under,
 * `useChromeInsets().bottom`) — a composer docked in a tab sits above the bar, never behind it — or flush with the
 * bottom (`restsAboveSafeArea` false: a sheet's footer that pads itself). The screen's chrome inset counts this
 * accessory's own report (its content height, reported as bottom chrome for the overlay root), which is no bar to rest
 * above: it is taken back out (`ownChrome`). The keyboard, when it shows, covers all of it, so the overlap replaces the
 * sum (keyboardAccessoryBottom).
 */
export function keyboardAccessoryRest({
  restsAboveSafeArea,
  windowBottom,
  chromeBottom,
  ownChrome,
}: {
  restsAboveSafeArea: boolean;
  windowBottom: number;
  chromeBottom: number;
  ownChrome: number;
}): number {
  return restsAboveSafeArea
    ? Math.max(0, windowBottom) +
        Math.max(0, chromeBottom - Math.max(0, ownChrome))
    : 0;
}

/**
 * Library-internal (no public export): the enclosing surface pads the window's bottom inset below its content itself —
 * the drawn BottomSheet's body where its keyboard lift is native (Android) — so an accessory inside rests on that
 * padding (as `restsAboveSafeArea` false), never a second inset above it.
 */
export const AccessoryRestsOnSurfaceContext = React.createContext(false);
AccessoryRestsOnSurfaceContext.displayName =
  'AstryxAccessoryRestsOnSurfaceContext';

/**
 * Library-internal (no public export): a surface that computes the accessory's overlap itself (`{overlap}` mode) and,
 * on Android with the platform's keyboard dock, schedules it from the dock's own reports — the drawn BottomSheet's
 * footer. The dock then follows the IME's animated inset on the UI thread (a translation against the computed padding),
 * its reports go to the surface (`onDockChange`), and the surface hands back whether a docked IME is up as laid out
 * (`isDocked`, from those reports, never from React Native's keyboard event, which carries the end inset ahead of the
 * IME's motion).
 */
/**
 * Library-internal (no public export): a body fill the enclosing layout asks the accessory to paint behind its content,
 * from the content's top down to the frame's bottom edge (through the keyboard or inset padding) — ChatLayout's dock over
 * its transcript with the platform's native dock (iOS). Painted inside the content wrapper, it is part of what the native
 * dock moves: during an interactive dismissal the fill follows the composer frame by frame in the dock's own layout pass,
 * where a fill on a parent view stayed at the keyboard-up place and covered the transcript between it and the composer
 * (up to ~110 pt). It is drawn as a child of the content wrapper, never as a direct child of the dock: the
 * dock measures its direct children's edges as the composer's (the ride's target, the transcript inset).
 */
export const AccessoryFillContext = React.createContext<string | null>(null);
AccessoryFillContext.displayName = 'AstryxAccessoryFillContext';

const FILL_HIDDEN = {
  'aria-hidden': true,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

type AccessorySurfaceDock = {
  readonly isDocked: boolean;
  readonly onDockChange: (change: KeyboardDockChange) => void;
};
export const AccessorySurfaceDockContext =
  React.createContext<AccessorySurfaceDock | null>(null);
AccessorySurfaceDockContext.displayName = 'AstryxAccessorySurfaceDockContext';

export function KeyboardAccessoryView({
  children,
  chrome = 'none',
  restsAboveSafeArea = true,
  transcriptId,
  keyboardGap = 0,
  ...base
}: KeyboardAccessoryViewProps): React.JSX.Element {
  useInspectable('KeyboardAccessoryView', base);
  const s = useKeyboardAccessoryViewStyles();
  const insets = useInsets();
  const chromeInsets = useChromeInsets();
  const isFocused = useIsScreenFocused();
  const rootRef = React.useRef<HostInstance>(null);
  // How the overlap is known: the enclosing surface's mode (a native sheet's content says so; measured by default). With
  // the native dock (iOS) the measured mode takes the overlap the dock reports from its own window geometry at each
  // keyboard change — nothing is measured in JavaScript, whose window measurement can be sheet- or screen-relative — and
  // the measurement runs only where there is no dock (web, Jest, an older binary; Android revision 3 reports too).
  const mode = useKeyboardOverlapMode();
  const nativeOverlap =
    mode === 'measure' && isKeyboardDockFollowingAvailable();
  // Android: a surface that computes the overlap and schedules it from the dock's reports (AccessorySurfaceDockContext:
  // the drawn sheet's footer) — the dock follows the IME natively against that computed padding.
  const surfaceDock = React.useContext(AccessorySurfaceDockContext);
  const surfaceFollows =
    surfaceDock !== null &&
    typeof mode === 'object' &&
    isAndroid() &&
    isKeyboardDockFollowingAvailable();
  // iOS with the native dock: the dock rides every keyboard show and hide on the render server with the keyboard's own
  // duration and curve, and keeps the children's drawn place through any layout pass meanwhile — so the padding lands in
  // ONE un-animated commit, on every path (the dock's report, the window-anchored and computed overlaps), and nothing
  // re-lays the dock out per frame under that animation (a Fabric layout animation is linear and steps the main thread
  // every frame: the composer it carried fell behind the keyboard in a form sheet).
  const ridesNatively = isIOS() && isKeyboardDockFollowingAvailable();
  // A covered screen's accessory keeps its resting padding whatever the keyboard does (keyboardAccessoryBottom): its
  // measured changes must arm no animation, or the armed one would take the next unrelated commit.
  const measured = useKeyboardOverlap(rootRef, {
    mode: nativeOverlap || surfaceFollows ? 'none' : mode,
    animate: isFocused,
  });
  const [reportedOverlap, setReportedOverlap] = React.useState(0);
  const reportedRef = React.useRef(0);
  // Android's dock reports whether a docked IME is up (its height), the state the padding follows there; and a show whose
  // padding is deferred to its settled report (below) keeps the chrome solid meanwhile.
  const [dockReportsDocked, setDockReportsDocked] = React.useState(false);
  const dockedRef = React.useRef(false);
  const [isShowPending, setShowPending] = React.useState(false);
  // The shared keyboard frame (Android's docked state without the dock's reports, below); the subscription also keeps
  // the store listening to the `Keyboard` events.
  const frame = useKeyboardFrame();
  // Android: while a docked keyboard is up it covers the window's bottom band, so the rest is never added under it
  // (keyboardAccessoryBottom); iOS keeps its rules (UIKit places its sheets; the native dock reports the overlap).
  // With Android's native dock the docked state is the dock's own report (the padding moves on the dock's schedule, below).
  const isKeyboardDocked =
    isAndroid() &&
    (surfaceFollows
      ? surfaceDock?.isDocked === true
      : nativeOverlap
        ? dockReportsDocked
        : frame.top !== null && frame.height > 0);
  const fill = React.useContext(AccessoryFillContext);
  const isFocusedRef = React.useRef(isFocused);
  isFocusedRef.current = isFocused;
  const onKeyboardDockChange = React.useCallback(
    (change: KeyboardDockChange) => {
      const next = Math.round(change.overlap);
      if (isAndroid()) {
        // Android: the native dock follows the IME's animated inset itself, on the UI thread (a translation against the
        // padding laid out, `bottomInset`), so the padding lands with no layout animation, on this schedule: a RISING
        // overlap (a show) at its settled report — until then the composer rides up over the content above it, which keeps
        // its frame, instead of the content shrinking at once and leaving an empty band above the still-low composer (the
        // emulator capture saw 2–6 frames of it per show) — and a falling one (a hide) at its start, so the content grows
        // behind the composer as it rides down. The docked state comes with it.
        const docked = change.height > 0;
        if (!change.settled && next > reportedRef.current) {
          setShowPending(true);
          return;
        }
        setShowPending(false);
        if (reportedRef.current === next && dockedRef.current === docked) {
          return;
        }
        reportedRef.current = next;
        dockedRef.current = docked;
        setReportedOverlap(next);
        setDockReportsDocked(docked);
        return;
      }
      if (reportedRef.current === next) {
        return;
      }
      reportedRef.current = next;
      // iOS: the start-of-change report's padding lands in one un-animated commit. The native dock already rides the
      // children to the keyboard's place on the render server (the keyboard's own duration and curve, in its own
      // transaction) and, in the transaction this commit mounts in, moves its carrier by the opposite of the padding's
      // change, so the commit moves nothing on screen whenever it arrives. A settled report that differs from the
      // start-of-change one means the dock moved during the change (UIKit lifted a sheet part of the way): that small
      // correction, after the keyboard has arrived, gets a short ease. On the focused screen only: a covered stack screen
      // stays mounted and its dock may still report; its padding rests, and an armed animation whose commit changes no
      // layout would take the next unrelated commit. The value is kept for when the screen is focused again.
      if (isFocusedRef.current && change.settled) {
        LayoutAnimation.configureNext(SETTLED_CORRECTION);
      }
      setReportedOverlap(next);
    },
    [],
  );
  // The surface's computed overlap is its own schedule (from the dock's reports): taken as given, never gated on the
  // shared keyboard frame, which changes at React Native's keyboard event, ahead of the IME.
  const overlap = nativeOverlap
    ? reportedOverlap
    : surfaceFollows && typeof mode === 'object'
      ? mode.overlap
      : measured.overlap;
  const measureKeyboard = measured.onLayout;
  // The paths whose padding derives from the shared frame — window-anchored (an iPhone sheet UIKit does not lift) and
  // computed (`{overlap}`: the drawn sheet's footer, from its settled stop and the frame) — change in the frame's own
  // commit. Without the native dock (an older binary) that commit is asked to ride the keyboard's curve (a layout
  // animation over the keyboard's duration: linear on Fabric, the best a layout can do; inert off iOS), only where this
  // accessory's padding follows the keyboard: never on a covered screen, inside a surface UIKit lifts clear (`mode`
  // none) or on the measured path. With the native dock on iOS it lands un-animated (`ridesNatively`): the dock rides the
  // keyboard on the render server and compensates the commit in its own transaction (KeyboardDockView).
  useKeyboardCurve(
    isFocused &&
      !ridesNatively &&
      (mode === 'window-bottom' || typeof mode === 'object'),
  );
  const [contentHeight, setContentHeight] = React.useState(0);
  const barBelow = Math.max(0, chromeInsets.bottom - contentHeight);
  const restsOnSurface = React.useContext(AccessoryRestsOnSurfaceContext);
  const rest = keyboardAccessoryRest({
    restsAboveSafeArea: restsAboveSafeArea && !restsOnSurface,
    windowBottom: insets.bottom,
    chromeBottom: chromeInsets.bottom,
    ownChrome: contentHeight,
  });
  // The space kept between the content and the keyboard's top while it covers the frame (`keyboardGap`): part of the
  // padding, never of the content (a content padding toggled on the keyboard's events re-laid the composer, the
  // transcript and the list's frame from JavaScript after the native dock had landed them: a blank band over the
  // transcript for 2-16 frames after an interactive dismissal). Android's native dock follows the IME's animated
  // top on the UI thread against the padding laid out here and would cancel it there: not applied with it.
  const gap =
    isAndroid() && (nativeOverlap || surfaceFollows) ? 0 : keyboardGap;
  const bottom = keyboardAccessoryBottom({
    keyboard: overlap,
    rest,
    isFocused,
    isKeyboardDocked,
    gap,
  });
  // The side padding an enclosing layout asks for (AccessorySideInsetContext: ChatLayout's resting vs keyboard side
  // inset), by the same branch as the bottom padding: it changes in the same commit (no state of its own, no keyboard
  // event of its own); the content's width changes, its height and the dock's place do not. Android's native dock keeps
  // the keyboard value (its padding lands after the IME has moved, so a switch there would jump after the composer).
  const sides = React.useContext(AccessorySideInsetContext);
  const side = keyboardAccessorySide({
    sides,
    covers: keyboardAccessoryCovers({
      keyboard: overlap,
      isFocused,
      isKeyboardDocked,
    }),
    ignoresResting: isAndroid() && (nativeOverlap || surfaceFollows),
  });
  // iOS with the native dock: that one commit's width change is animated natively by the dock (its revision 4,
  // `animatesSideInsets`: the children's new frames on the render server, on the keyboard's own curve during a show or
  // hide, Messages' touch-up spring after an interactive dismissal), never in JavaScript and never per frame; only when
  // the resting and keyboard sides differ, so a layout without restingDockInset passes nothing new.
  const animatesSideInsets =
    ridesNatively && sides !== null && sides.resting !== sides.keyboard;
  // The rest the native dock floors the children at (Android's KeyboardDockMath.desiredInset): the same rule as the
  // padding — while a docked keyboard is up nothing rests under it, so 0. Passing the window's rest there instead put a
  // composer the IME does not overlap (a drawn sheet's body, lifted to the IME's top) a navigation bar above the IME:
  // the dock's full-IME overlap is 0, so it floored at the rest and translated the children up by it over the 0 padding.
  // A drawn sheet's footer (`surfaceFollows`) keeps the rest as its floor throughout: it sits at the panel's bottom, so the
  // full IME always covers more than the rest there and the floor never lifts it over a raised padding; and on a hide the
  // floor is what holds the footer at its rest once the IME has dropped below it. With 0 while docked, the frames between
  // the hide's start report and the commit of the padding it schedules (a busy JS thread lands it after the IME has gone)
  // had no floor: the footer followed the IME below its rest (32–58 px for one frame, 3-button navigation).
  const dockRest = isFocused && isKeyboardDocked && !surfaceFollows ? 0 : rest;
  // The region of a floating bar the content rests above: the chrome layer stops there (the bar draws its own) while the
  // keyboard is hidden; with the keyboard covering the bar the layer fills down to the keyboard.
  const chromeClear =
    restsAboveSafeArea &&
    !restsOnSurface &&
    bottom === rest &&
    !(isFocused && isKeyboardDocked)
      ? barBelow
      : 0;
  const onContentLayout = React.useCallback((event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height);
    setContentHeight(current => (current === height ? current : height));
  }, []);
  useReportChromeInset('bottom', contentHeight, {ridesKeyboard: true});
  // The chrome stays solid while the keyboard is under it, through a hide's animation too (internal/chrome.tsx).
  const isOverKeyboard = useKeyboardCoverLatch(
    isFocused && (overlap > 0 || isShowPending),
    isFocused,
  );
  const baseProps = baseTargetProps(base);
  return (
    <InternalKeyboardDockView
      {...baseProps}
      ref={withInspectRef(baseProps, rootRef)}
      followsKeyboard={
        isFocused && (!isAndroid() || nativeOverlap || surfaceFollows)
      }
      bottomInset={bottom}
      restingInset={dockRest}
      onLayout={measureKeyboard}
      {...(nativeOverlap
        ? {onKeyboardDockChange}
        : surfaceFollows && surfaceDock !== null
          ? {onKeyboardDockChange: surfaceDock.onDockChange}
          : null)}
      {...(transcriptId !== undefined
        ? {transcriptNativeID: transcriptId}
        : null)}
      {...(animatesSideInsets ? {animatesSideInsets} : null)}
      style={[
        s.frame,
        {paddingBottom: bottom},
        sides !== null && {paddingHorizontal: side},
        baseProps.style,
      ]}>
      <DockChrome
        chrome={chrome}
        isOverKeyboard={isOverKeyboard}
        clearBottom={chromeClear}
        {...(base.id !== undefined ? {testID: `${base.id}-chrome`} : null)}
      />
      {/* With a fill the wrapper is kept a real view (collapsable false): Fabric would flatten it and make the fill a direct child of the native dock, which reads its direct children's edges as the composer's. */}
      <View
        onLayout={onContentLayout}
        {...(fill !== null ? {collapsable: false} : null)}>
        {fill !== null ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              start: 0 - side,
              end: 0 - side,
              bottom: -bottom,
              backgroundColor: fill,
            }}
            {...FILL_HIDDEN}
          />
        ) : null}
        {fill !== null || sides !== null ? (
          <AccessoryFillContext.Provider value={null}>
            <AccessorySideInsetContext.Provider value={null}>
              {children}
            </AccessorySideInsetContext.Provider>
          </AccessoryFillContext.Provider>
        ) : (
          children
        )}
      </View>
    </InternalKeyboardDockView>
  );
}

KeyboardAccessoryView.astryxPart = 'KeyboardAccessoryView';
