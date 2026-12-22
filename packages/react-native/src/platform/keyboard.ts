// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The software keyboard's frame, shared: one subscription to React Native's `Keyboard` events for the whole app, read
 * by the layer (popover bounds), scroll owners (revealing a field) and fields (scrolling themselves into view).
 *
 * - `top` is the keyboard's top edge in window coordinates (`endCoordinates.screenY`), or null while no docked keyboard
 *   covers the window: hidden, a hardware keyboard (iOS reports only the shortcut bar, which still counts: it covers the
 *   bottom), or an iPad floating or split keyboard (its frame ends above the window's bottom edge, so it covers no
 *   fixed band; placement ignores it).
 * - Android reports only a docked keyboard: React Native sends the IME inset less the navigation bar
 *   (`ime.bottom - systemBars.bottom`) with `screenY` at its top, so its frame ends a navigation bar above the screen's
 *   bottom, and under edge-to-edge (React Native 0.88's default) `Dimensions.get('window')` is the whole screen. The
 *   iOS end-of-window test would call every Android keyboard floating; there any positive height is docked (a floating
 *   IME has no bottom inset, so its height is not positive). The frame's height is what it covers of the window
 *   (`window - screenY`, at least React Native's height), so under edge-to-edge it includes the navigation bar the
 *   keyboard sits over, as iOS's includes the home indicator; consumers never add the bottom inset to it.
 * - Both will- and did- events are read (iOS sends both; Android only did-), and `keyboardWillChangeFrame` /
 *   `keyboardDidChangeFrame` follow rotation, the predictive bar and the iPad keyboard undocking.
 * - Android with a keyboard dock mounted (KeyboardAccessoryView, a drawn sheet's lift or footer, CommandPalette): the
 *   hide lands at the IME animation's start, from the dock's start report (`onDockReport`), not at React Native's
 *   did-hide, which comes well after the IME has gone; a show keeps React Native's event (it already leads the IME).
 *   Without a dock the frame is React Native's events alone.
 * - Android with `windowSoftInputMode="adjustResize"` (the doc site): the window ends above the keyboard, so a view's
 *   window frame never reaches `top` and no overlap is computed twice; with `adjustPan` the system pans the focused field
 *   into view and the same arithmetic still holds.
 * - `useKeyboardInset()` is the one number most surfaces want — the docked keyboard's height, 0 while none covers the
 *   window — and the one implementation behind Layout, AppShell, CommandPalette, InlineSheet and BottomSheet (each had
 *   its own `Keyboard` subscription before; an iPad floating keyboard, which they counted, is 0 here as it covers no
 *   fixed band). `useKeyboardCurve()` makes the layout change a frame change causes ride the keyboard's own duration and
 *   curve on iOS (React Native KeyboardAvoidingView's recipe), for the surfaces whose padding derives from the frame
 *   (KeyboardAccessoryView, a lifted BottomSheet).
 * Render-model facts only; what a device's keyboard reports is the platform's.
 */
import React from 'react';
import {
  Dimensions,
  Keyboard,
  LayoutAnimation,
  Platform,
  type HostInstance,
  type KeyboardEvent,
  type LayoutAnimationType,
} from 'react-native';
import {
  isKeyboardDockAvailable,
  subscribeKeyboardDockReports,
  type KeyboardDockChange,
} from '../../platform/src/keyboard/KeyboardDockView';

export interface KeyboardFrame {
  /** The docked keyboard's top in window coordinates, or null when none covers the window. */
  readonly top: number | null;
  /** Its height in dp (0 when `top` is null). */
  readonly height: number;
  /** The platform's animation duration for this change in ms (0 when unknown). */
  readonly duration: number;
}

export const NO_KEYBOARD: KeyboardFrame = Object.freeze({
  top: null,
  height: 0,
  duration: 0,
});

/**
 * The docked keyboard a Keyboard event describes. iOS: a frame that ends above the window's bottom edge (an iPad floating
 * or split keyboard) covers no fixed band. Android: any positive height is docked (see the file comment).
 */
export function dockedFrame(
  event: Pick<KeyboardEvent, 'endCoordinates' | 'duration'>,
  windowHeight: number,
  os: string = Platform.OS,
): KeyboardFrame {
  const {screenY, height} = event.endCoordinates;
  const duration = event.duration ?? 0;
  // Android: what the keyboard covers of the window is everything below its top. Under edge-to-edge the window is the
  // whole screen while React Native's height leaves out the navigation bar under the IME, so a surface anchored at the
  // window's bottom would stop a bar short; without edge-to-edge the window ends at the keyboard's bottom and this is
  // React Native's height unchanged.
  if (os === 'android') {
    return height > 0
      ? {
          top: screenY,
          height: Math.min(
            windowHeight,
            Math.max(height, windowHeight - screenY),
          ),
          duration,
        }
      : {top: null, height: 0, duration};
  }
  if (height <= 0 || screenY >= windowHeight) {
    return {top: null, height: 0, duration};
  }
  const bottom = screenY + height;
  if (bottom < windowHeight - 1) {
    return {top: null, height: 0, duration};
  }
  return {top: screenY, height: windowHeight - screenY, duration};
}

let current: KeyboardFrame = NO_KEYBOARD;
const listeners = new Set<() => void>();
/** When the docked keyboard last went down (`Date.now()`), for {@link keyboardOwnsBack}. */
let hiddenAt = Number.NEGATIVE_INFINITY;

/**
 * Android: a back press within this long after the keyboard went down is still the keyboard's. One press can reach
 * JavaScript after the keyboard took it: React Native's Modal (a dialog) answers the key's release with onRequestClose
 * while the IME hid itself on the press, and the did-hide event can arrive before or after that close request.
 */
export const KEYBOARD_BACK_WINDOW_MS = 400;
let unsubscribe: (() => void) | null = null;

/** How many mounted surfaces asked (`useKeyboardCurve`) for the frame's commits to ride the keyboard's curve. */
let curveFollowers = 0;

function publish(
  next: KeyboardFrame,
  event?: Pick<KeyboardEvent, 'duration' | 'easing'>,
): void {
  if (next.top === current.top && next.height === current.height) {
    return;
  }
  // The commit this change causes (every surface deriving its layout from the frame: a window-anchored accessory, a
  // lifted sheet) rides the keyboard's own curve when a surface asked for it — configured HERE, right before the
  // change, whichever notification carried it first (iOS posts will-change-frame and will-show as separate events, in
  // an order that differs between versions; a listener on will-show alone configured too late when the frame change
  // came with will-change-frame, and the commit had no curve). Never armed without a change: an armed animation whose
  // commit changes no layout would take the next unrelated one.
  if (curveFollowers > 0 && event && Platform.OS === 'ios') {
    const config = keyboardLayoutAnimation(event);
    if (config) {
      LayoutAnimation.configureNext(config);
    }
  }
  if (current.height > 0 && next.height === 0) {
    hiddenAt = Date.now();
  }
  current = next;
  listeners.forEach(listener => listener());
}

/**
 * Android: the frame a keyboard dock's start report hid (see `onDockReport`), while that hide's IME animation runs. A
 * React Native show event carrying exactly this frame in that time is the stale one from before the hide, not a new show.
 */
let dockHidFrom: KeyboardFrame | null = null;

/**
 * Android: a keyboard dock's report (platform KeyboardDockView, any mounted dock that follows the keyboard). React
 * Native's did-hide reaches JavaScript well after the IME has left (12–19 frames on the emulator, n=5 per navigation),
 * so content laid out from the frame (a gap or toolbar that differs keyboard-up vs down) lagged every hide. The dock
 * knows the IME's hide animation as it STARTS (WindowInsetsAnimationCompat onStart, its end state: no IME), so the hide
 * lands there; the late did-hide then changes nothing. Only that start report counts: a show keeps React Native's event,
 * which already arrives before the IME moves, and a settled report never publishes (a dock in a window the IME's inset
 * does not reach would report 0 with the keyboard up; an animation's start comes only where the inset animates).
 * Without a dock mounted nothing changes: the frame is React Native's events alone.
 */
function onDockReport(change: KeyboardDockChange): void {
  if (Platform.OS !== 'android') {
    return;
  }
  if (change.settled || change.height > 0) {
    dockHidFrom = null;
    return;
  }
  if (current.height <= 0) {
    return;
  }
  dockHidFrom = current;
  publish({top: null, height: 0, duration: 0});
}

function start(): void {
  const show = (event: KeyboardEvent) => {
    const next = dockedFrame(event, Dimensions.get('window').height);
    // A dock's start report already hid this frame; React Native's show for it is from before the hide.
    if (
      dockHidFrom !== null &&
      next.top === dockHidFrom.top &&
      next.height === dockHidFrom.height
    ) {
      return;
    }
    publish(next, event);
  };
  const hide = (event?: KeyboardEvent) => {
    dockHidFrom = null;
    publish({top: null, height: 0, duration: event?.duration ?? 0}, event);
  };
  const subscriptions = [
    Keyboard.addListener('keyboardWillShow', show),
    Keyboard.addListener('keyboardDidShow', show),
    Keyboard.addListener('keyboardWillChangeFrame', show),
    Keyboard.addListener('keyboardDidChangeFrame', show),
    Keyboard.addListener('keyboardWillHide', hide),
    Keyboard.addListener('keyboardDidHide', hide),
  ];
  const removeDockReports = subscribeKeyboardDockReports(onDockReport);
  unsubscribe = () => {
    subscriptions.forEach(subscription => subscription.remove());
    removeDockReports();
    dockHidFrom = null;
  };
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    start();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      unsubscribe?.();
      unsubscribe = null;
      current = NO_KEYBOARD;
    }
  };
}

/**
 * Keeps the shared frame subscribed (outside React: the back registry, while it listens for back); returns the release.
 */
export function retainKeyboardFrame(): () => void {
  return subscribe(() => undefined);
}

/**
 * Whether an Android back press now belongs to the software keyboard: one is up, or went down within
 * {@link KEYBOARD_BACK_WINDOW_MS}. Such a press only hides the keyboard (the back registry and BottomSheet's own window
 * pass it to nothing else), as a native field's first back does. Reads the shared frame, so it holds only while
 * something keeps the frame subscribed.
 */
export function keyboardOwnsBack(now: number = Date.now()): boolean {
  return current.height > 0 || now - hiddenAt < KEYBOARD_BACK_WINDOW_MS;
}

/** The keyboard frame now (outside React: a field deciding whether to scroll). */
export function keyboardFrame(): KeyboardFrame {
  return current;
}

/** The keyboard frame, re-rendering when it changes. */
export function useKeyboardFrame(): KeyboardFrame {
  return React.useSyncExternalStore(subscribe, keyboardFrame, keyboardFrame);
}

/**
 * The docked keyboard's inset: its height in dp while one covers the window's bottom, else 0 (hidden, a hardware
 * keyboard's bar aside, or an iPad floating or split keyboard). The shared frame's number, re-rendering when it changes;
 * `isEnabled` false answers 0 without subscribing (a closed palette, a frame that does not own the insets).
 */
export function useKeyboardInset(isEnabled: boolean = true): number {
  const frame = React.useSyncExternalStore(
    isEnabled ? subscribe : subscribeNothing,
    isEnabled ? keyboardFrame : noKeyboard,
    noKeyboard,
  );
  return isEnabled ? frame.height : 0;
}

function subscribeNothing(): () => void {
  return () => undefined;
}

function noKeyboard(): KeyboardFrame {
  return NO_KEYBOARD;
}

/** LayoutAnimation's floor for a duration (as KeyboardAvoidingView). */
const MIN_CURVE_DURATION_MS = 10;

/** The LayoutAnimation config that matches a keyboard event's duration and easing, or `null` when it carries none. */
export function keyboardLayoutAnimation(
  event: Pick<KeyboardEvent, 'duration' | 'easing'>,
): Parameters<typeof LayoutAnimation.configureNext>[0] | null {
  const {duration, easing} = event;
  if (!duration) {
    return null;
  }
  const ms = Math.max(MIN_CURVE_DURATION_MS, duration);
  const types = LayoutAnimation.Types as Record<
    string,
    LayoutAnimationType | undefined
  >;
  const type =
    (easing ? types[easing] : undefined) ?? LayoutAnimation.Types.keyboard;
  return {duration: ms, update: {duration: ms, type}};
}

/**
 * On iOS, while enabled (default true), the layout change the shared keyboard frame's next change causes runs as a
 * `LayoutAnimation` with the keyboard event's own duration and easing (UIKit's keyboard curve), so a surface whose
 * padding derives from the frame — a docked composer, a lifted sheet — rides the keyboard instead of jumping. The frame
 * store configures it right before publishing a change, whichever notification carried it (will-change-frame or
 * will-show, in an order that differs between iOS versions), and only when the frame changed. Android sends only the
 * did-events, without a duration, and its window resizes for the keyboard: nothing is configured there (the hook is
 * inert off iOS). One configuration per change however many surfaces call it (LayoutAnimation holds one next configuration).
 */
export function useKeyboardCurve(isEnabled: boolean = true): void {
  const isOn = isEnabled && Platform.OS === 'ios';
  React.useEffect(() => {
    if (!isOn) {
      return undefined;
    }
    // A registration only: the shared frame's publish arms the curve right before the commit a frame change causes
    // (above), whichever notification carries the change. Every surface that follows the curve derives its layout from
    // that frame (`useKeyboardInset`, a window-anchored overlap), so a listener of this hook's own on the show/hide
    // events would only arm a second time — and, when the frame changed on an earlier notification, arm with no commit
    // of its own, which the next unrelated commit would take.
    curveFollowers += 1;
    return () => {
      curveFollowers -= 1;
    };
  }, [isOn]);
}

/** Test seam: publish a frame as the Keyboard events would. */
export function setKeyboardFrameForTesting(frame: KeyboardFrame): void {
  // As the platform's event would: a change with a duration carries the keyboard curve for its commit.
  publish(
    frame,
    frame.duration > 0
      ? {duration: frame.duration, easing: 'keyboard'}
      : undefined,
  );
}

/**
 * Test seam: forget every subscriber and the frame, and drop the Keyboard subscription, so the next subscriber starts
 * the store afresh — through a `Keyboard.addListener` spy a test installs after trees from earlier tests stayed mounted.
 */
export function resetKeyboardFrameForTesting(): void {
  listeners.clear();
  unsubscribe?.();
  unsubscribe = null;
  current = NO_KEYBOARD;
  hiddenAt = Number.NEGATIVE_INFINITY;
  dockHidFrom = null;
}

/**
 * Whether a caller's `isBottomAnchored` holds on this device: an iPhone (iOS, not iPad), where form sheets are pinned to
 * the window's bottom. Exported for tests.
 */
export function anchorsToBottom(
  os: string = Platform.OS,
  isPad: boolean = Platform.OS === 'ios' && Platform.isPad === true,
): boolean {
  return os === 'ios' && !isPad;
}

type Measurable = {
  measureInWindow?: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
};

/**
 * How a dock inside a surface measures the keyboard's overlap: `measure` (its own window frame against the keyboard's
 * top; the default), `window-bottom` (the surface's bottom is the window's — an iPhone sheet UIKit does not lift — so
 * the overlap is the keyboard's height: React Native's window measurement inside a UIKit sheet is sheet-relative and
 * would come out short), `none` (UIKit moves the surface clear of the keyboard — a lifted hug sheet, an iPad card — so
 * nothing is added), or `{overlap}` (the surface computes the overlap itself and hands it down: a drawn sheet whose panel
 * moves by native-driven transforms, so a measurement taken while it moves, or before it re-renders, would be stale; the
 * value applies only while a docked keyboard is shown). A surface provides it (`KeyboardOverlapModeProvider`); a dock
 * reads it (`useKeyboardOverlapMode`).
 */
export type KeyboardOverlapMode =
  'measure' | 'window-bottom' | 'none' | {readonly overlap: number};

const KeyboardOverlapModeContext =
  React.createContext<KeyboardOverlapMode>('measure');
KeyboardOverlapModeContext.displayName = 'AstryxKeyboardOverlapModeContext';

export interface KeyboardOverlapModeProviderProps {
  readonly mode: KeyboardOverlapMode;
  readonly children: React.ReactNode;
}

/** A surface tells the docks inside it how to measure the keyboard's overlap (a native sheet's content). */
export function KeyboardOverlapModeProvider({
  mode,
  children,
}: KeyboardOverlapModeProviderProps): React.JSX.Element {
  return React.createElement(
    KeyboardOverlapModeContext.Provider,
    {value: mode},
    children,
  );
}

/** The enclosing surface's overlap mode (`measure` outside any). */
export function useKeyboardOverlapMode(): KeyboardOverlapMode {
  return React.useContext(KeyboardOverlapModeContext);
}

/**
 * The mode for a native (UIKit) sheet's content: `none` when UIKit lifts the sheet clear of the keyboard — a hug sheet
 * (`isLifted`), which has the room to move up on iPhone and iPad alike; `window-bottom` for a tall or grown iPhone
 * sheet (its bottom stays the window's bottom, so the keyboard covers it by its full height); `measure` for a tall or
 * grown iPad sheet — a centred card UIKit moves up only as far as the room above it allows, so the keyboard may still
 * cover part of it (measured on an iPad Pro 13-inch simulator: a tall sheet's footer stayed behind the keyboard),
 * and the overlap is whatever is left: the native dock reports it from its own window geometry (KeyboardAccessoryView),
 * and the settled report corrects the start-of-change value where UIKit moved the sheet meanwhile. Without the dock (an
 * app binary without the platform's keyboard dock) a measurement would be the sheet-relative one React Native gives
 * inside an iOS sheet, so the iPad card keeps `none` then.
 */
export function nativeSheetKeyboardOverlapMode(
  isLifted: boolean,
  os: string = Platform.OS,
  isPad: boolean = Platform.OS === 'ios' && Platform.isPad === true,
  hasNativeDock: boolean = isKeyboardDockAvailable(),
): KeyboardOverlapMode {
  if (isLifted || os !== 'ios') {
    return 'none';
  }
  if (isPad) {
    return hasNativeDock ? 'measure' : 'none';
  }
  return 'window-bottom';
}

/** After a keyboard change, measure again once the platform's animation (and a sheet that moves with it) has ended. */
const SETTLE_MARGIN_MS = 50;

/**
 * A measured overlap lands after the keyboard frame's commit, in a commit of its own: that commit rides the keyboard's
 * curve only if the curve is configured right before it (a listener's configuration on the keyboard event is consumed by
 * the frame's own commit, which changed no layout). iOS only: LayoutAnimation is configured on iOS.
 */
function configureMeasuredCurve(): void {
  if (Platform.OS !== 'ios') {
    return;
  }
  const config = keyboardLayoutAnimation({
    duration: keyboardFrame().duration,
    easing: 'keyboard',
  });
  if (config) {
    LayoutAnimation.configureNext(config);
  }
}

/**
 * How many dp of a view the docked software keyboard covers (0 when none): the view's bottom in window coordinates
 * (`measureInWindow`) minus the keyboard's top. Measure a view whose bottom stays put (the screen's or sheet's root);
 * a dock inside it (a composer, a footer) adds the overlap as bottom padding to ride the keyboard.
 *
 * Measured when the keyboard frame changes and again once the change has animated (the frame's duration plus a
 * margin), because a UIKit form sheet grows to its largest detent while the keyboard rises, moving the view. Where the
 * window already resizes for the keyboard (Android adjustResize) the view ends above it and the overlap is 0, so
 * nothing is added twice. Call `onLayout` from the measured view's `onLayout` so a layout change measures again.
 *
 * `animate` (default true): a measured change arms the keyboard curve for the commit it causes (iOS); pass false where the
 * caller's layout does not follow the overlap (a covered screen's accessory), or the armed animation takes the next
 * unrelated commit.
 * `mode` (`KeyboardOverlapMode`, default `measure`): `window-bottom` is `isBottomAnchored` by another name (a surface
 * provides it to the docks inside it); `none` answers 0 whatever the keyboard does (UIKit moved the surface clear).
 *
 * `isBottomAnchored`: the view's bottom is the window's bottom edge — a form sheet's root on iPhone (pinned to the
 * bottom of the window) or a full-height screen. Then the overlap is the keyboard's height, with no measurement. Use it
 * inside a native sheet: there React Native measures "window" coordinates from the sheet's own origin (measured on
 * iOS 27, React Native 0.88: a form sheet's root reported y 0 while its top sat 62 dp down), so the measured overlap
 * comes out short by the sheet's top offset and the dock stays under the keyboard (as `KeyboardAvoidingView` did).
 * It holds only where sheets are pinned to the bottom (`anchorsToBottom`): on iPad a form sheet is a centred card that
 * UIKit lifts clear of the keyboard, and on Android the window resizes for the keyboard (adjustResize), so there the
 * hook measures instead (a card or a resized window ends above the keyboard: overlap 0) rather than pad by the full
 * keyboard height.
 */
export function useKeyboardOverlap(
  ref: React.RefObject<HostInstance | null>,
  options: {
    isBottomAnchored?: boolean;
    mode?: KeyboardOverlapMode;
    animate?: boolean;
  } = {},
): {overlap: number; onLayout: () => void} {
  const mode = options.mode ?? 'measure';
  // Whether a measured change may arm the keyboard curve for its commit: only where the caller's layout follows the
  // overlap (a focused accessory). An armed animation whose commit changes no layout takes the next unrelated commit —
  // iOS keeps covered screens mounted, so a covered accessory passes false.
  const animate = options.animate ?? true;
  const animateRef = React.useRef(animate);
  animateRef.current = animate;
  // A computed overlap (the surface's own): no measurement; a primitive key keeps the callbacks stable across renders.
  const computed = typeof mode === 'object' ? mode.overlap : null;
  const modeKey =
    computed !== null
      ? `overlap:${Math.round(computed)}`
      : (mode as 'measure' | 'window-bottom' | 'none');
  const isBottomAnchored =
    (options.isBottomAnchored === true || modeKey === 'window-bottom') &&
    anchorsToBottom();
  const frame = useKeyboardFrame();
  const [measuredOverlap, setMeasuredOverlap] = React.useState(0);
  const measuredRef = React.useRef(0);
  const active = React.useRef(true);
  const measure = React.useCallback(() => {
    const {top} = keyboardFrame();
    if (
      top === null ||
      modeKey === 'none' ||
      modeKey.startsWith('overlap:') ||
      isBottomAnchored
    ) {
      // Nothing to measure (the anchored and computed overlaps are functions of the frame, below). A measured overlap
      // going back to 0 (the keyboard hiding) rides the hide's curve the same way as its rise (below).
      if (measuredRef.current !== 0) {
        measuredRef.current = 0;
        if (animateRef.current) {
          configureMeasuredCurve();
        }
        setMeasuredOverlap(0);
      }
      return;
    }
    const node = ref.current as unknown as Measurable | null;
    if (typeof node?.measureInWindow !== 'function') {
      return;
    }
    node.measureInWindow((_x, y, _width, viewHeight) => {
      if (!active.current) {
        return;
      }
      const next = Math.max(0, Math.round(y + viewHeight - top));
      if (next === measuredRef.current) {
        return;
      }
      measuredRef.current = next;
      if (animateRef.current) {
        configureMeasuredCurve();
      }
      setMeasuredOverlap(next);
    });
  }, [isBottomAnchored, modeKey, ref]);
  React.useEffect(() => {
    active.current = true;
    measure();
    const settle = setTimeout(measure, frame.duration + SETTLE_MARGIN_MS);
    return () => {
      active.current = false;
      clearTimeout(settle);
    };
  }, [frame.top, frame.height, frame.duration, measure]);
  if (computed !== null) {
    return {
      overlap: frame.top === null ? 0 : Math.max(0, Math.round(computed)),
      onLayout: measure,
    };
  }
  // A surface anchored to the window's bottom (an iPhone sheet UIKit does not lift): the overlap is the keyboard's height,
  // derived in the frame's own render — so the padding changes in the same commit the keyboard event caused, the one
  // `useKeyboardCurve` configured the keyboard's curve for. Set in an effect afterwards it would reach a later commit, which
  // has no curve: the composer would stay under the rising keyboard and jump to its place at the end.
  if (isBottomAnchored) {
    return {
      overlap: frame.top === null ? 0 : Math.round(frame.height),
      onLayout: measure,
    };
  }
  return {overlap: measuredOverlap, onLayout: measure};
}
