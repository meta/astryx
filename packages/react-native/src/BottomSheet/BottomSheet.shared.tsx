// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet — a touch sheet that rises from the bottom edge, with a grabber, swipe-to-dismiss and purpose-controlled
 * dismissal (core BottomSheet), shared body. Also the touch form Popover (`presentation`) and menus and pickers reuse.
 * @input isOpen, onOpenChange, purpose, label, children, padding, height (`hug`/`capped`/`tall`), snapPoints (viewport
 *   fractions), hasScrim; id/isHidden; iOS `presentation`;
 *   library additions (gap wave 2): header (pinned above the body), detentIndex + onDetentChange (the stop, tallest
 *   first), onDismissAttempt (a blocked dismissal of a form/required sheet: swipe past the line, scrim tap); footer
 *   (pinned below the body: core's Tokenizer and PowerSearch sheets keep their actions there)
 * @output Native (a PresentationHostProvider host supports `sheet` and `presentation` allows it — iOS, platform package):
 *   the content in the platform's own sheet (internal/NativeSheet). Drawn: with a scrim, an RN `Modal` holding the
 *   scrim and the panel (Android: one per sheet; iOS: one shared by every drawn sheet of the tree, internal/modalHost,
 *   since the iOS Modal refuses a sibling presentation); without, the panel in the nearest LayerProvider (the page
 *   stays interactive), or in place. A modal sheet's window (drawn and native) hosts its own LayerProvider, so a
 *   picker, menu or tooltip opened inside it (a Typeahead's results) floats over the sheet, not behind it
 * @position Anywhere; several open sheets stack (open order on top, one scrim, covered sheets recede and dim): a nested
 *   menu opens over its parent. A multi-step flow replaces one sheet with the next (internal/stack's replace handoff;
 *   no switcher: core deprecates it, and this library does not offer it); a sheet whose content switches
 *   in place animates its height (hug: the drawn panel slides
 *   from its old top edge to the new one on the settle spring, the native host animates its detent).
 * RN/system control: UIKit's UISheetPresentationController through the host (on iOS the
 *   container is the system's — material, radius, grabber, dimming, spring, card effect — and Astryx themes the
 *   content). RN `Modal` alone was considered and rejected: its pageSheet exposes no detents, and its presenter refuses a
 *   second sibling sheet. The drawn sheet (Android, Jest, no host, `drawn`): RN `Modal` for the modal sheet (a system
 *   window, Android back as onRequestClose), the panel, grabber and swipe drawn with `Animated` + responder handlers.
 * Drawn feel: imitates the iOS sheet on every platform: UIKit-style critically damped springs from
 *   the release velocity, the release projected with UIKit's deceleration to a stop, rubber-banding past the top
 *   stop (over a skirt) and below an undismissable sheet's lowest stop, the scrim tied to position, radius.page.
 * Drag (drawn): the handle takes the touch at its start; the panel claims a vertical body drag in the capture phase
 *   (and from its ScrollView's scroll event) whenever the sheet owns body drags — below the top stop, or at the top
 *   stop while the content is at its top — with the content's native scroll view off before the touch starts
 *   (`scrollEnabled`). Then down moves the sheet; up raises it to full and then scrolls the content (from JavaScript,
 *   `scrollTo`), a release coasting on by UIKit's deceleration projection; past what the content can scroll it
 *   rubber-bands. A gesture owner (platform/gestureOwner): vertical drags on the panel are the sheet's.
 * Dismissal by purpose: `info` — scrim tap, swipe down, Android back, VoiceOver escape; `form` — back/escape only,
 *   and with `onDismissAttempt` they are attempts too (the app's discard question runs; QA-A-3), like a swipe or scrim
 *   tap; `required` — none (`role="alertdialog"`; back/escape report `onDismissAttempt` when given). An `info` sheet has a Close button, drawn trailing in the grabber's
 *   strip when it has no `header` and `hasCloseButton` is not false (rules R19: a visible, non-gesture way out;
 *   internal/close), otherwise drawn only while a screen reader runs; a `form` sheet has one while a screen reader runs
 *   (its content carries Cancel); a `required` sheet has none. In a stack each
 *   of these reaches only the top sheet (its own window or panel), so the escape gesture pops one level.
 * Accessibility: the name (`label`) is a heading element laid over the grabber strip on iOS (drawn and native); on
 *   Android it is the panel's own label. Drawn: opening moves focus to the name (a stacked step announces its title),
 *   and focus returns to the library press control activated last before the sheet opened, once the sheet has left.
 *   Native: the platform moves focus in (the name strip is first) and back to the opener.
 * Motion: drawn sheets spring up (SHEET_MOTION) and a covered sheet recedes on the same spring; under Reduce Motion
 *   they fade, a settle jumps and a covered sheet only dims.
 * Composition: header (pinned) then children in SurfaceContent and a ScrollView that keeps taps on its controls while
 *   the keyboard is up (`keyboardShouldPersistTaps="handled"`, as Tokenizer and PowerSearch need), then footer (pinned;
 *   it takes the bottom safe-area inset the body takes without one).
 *   Library-internal `bodyLayout="fixed"` (a navigator's modal route in the drawn sheet, navigation/stack/modals): no
 *   ScrollView: the children fill a body bounded to the sheet's settled visible height (its bottom at the window's
 *   bottom, or the keyboard's top, at the current stop), so the content owns its scrolling as in a native sheet, and a
 *   focused field's scroll-into-view moves the content's own scroll view, never a pinned bar above it. The keyboard
 *   still lifts the panel.
 */
import React from 'react';
import {
  Animated,
  AppState,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  useAnimatedValue,
} from 'react-native';
import type {
  GestureResponderEvent,
  HostInstance,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
  StyleProp,
  ViewStyle,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {DIALOG_CONTAINER_INSET} from '../Dialog/Dialog.styles';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {SurfaceName} from '../Dialog/internal/SurfaceName';
import {useBackDismiss} from '../Dialog/internal/backDismiss';
import {usePresence} from '../Dialog/internal/presence';
import {
  AnchorSettleContext,
  useAnchorSettleSource,
} from '../internal/anchorSettle';
import {
  ASTRYX_PERFORMANCE_METRICS,
  beginMeasure,
  endMeasure,
} from '../platform/performance/marks';
import {
  KeyboardOverlapModeProvider,
  keyboardOwnsBack,
  useKeyboardCurve,
  useKeyboardInset,
  useKeyboardOverlapMode,
  type KeyboardOverlapMode,
} from '../platform/keyboard';
import {
  AccessoryRestsOnSurfaceContext,
  AccessorySurfaceDockContext,
  KeyboardAccessoryView,
} from '../KeyboardAccessoryView/KeyboardAccessoryView';
import {
  KeyboardDockView,
  isKeyboardDockFollowingAvailable,
} from '../../platform/src/keyboard/KeyboardDockView';
import type {KeyboardDockChange} from '../../platform/src/keyboard/KeyboardDockView';
import type {PendingMeasure} from '../platform/performance/marks';
import {useMotion} from '../platform/useMotion';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {
  lastActivation,
  useAccessibilityFocus,
  useAccessibilityFocusReturn,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {USE_NATIVE_DRIVER} from '../internal/nativeDriver';
import {createVelocityTracker} from '../internal/velocity';
import {
  PresentedLayerContext,
  useLayerChrome,
  useLayerContext,
  useLayerFrame,
  useLayerToastConfig,
  useNativeBarWarning,
} from '../Layer/internal/context';
import {LayerProvider} from '../Layer/LayerProvider';
import {
  DRAG_SNAP_FREE,
  DRAG_SNAP_UNBOUNDED,
  isDrawnDragAllowed,
  useDragSnapAccessibility,
  useNativeDragSnap,
  warnNoNativeDrag,
  type DragSnapMetrics,
  type NativeDragSnapHandle,
} from '../platform/gestures/dragSnap';
import {useDragOwner} from '../platform/dragOwner';
import {touchKey} from '../platform/gestureOwner';
import {useHaptics} from '../platform/haptics';
import {isAndroid, isIOS} from '../platform/constants';
import {
  ChromeInsetReportProvider,
  useChromeInsets,
  useWindowInsetsSnapshot,
  WindowInsetsRestore,
} from '../platform/insets';
import type {Insets4} from '../platform/insets';
import {
  selectPresentation,
  usePresentationHost,
} from '../platform/presentationHost';
import {useDismissalWindow} from './internal/dismissalWindow';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import {spaceValue} from '../Stack/Stack.styles';
import {AstryxContext} from '../theme/internal/state';
import {SPRING_REST_UNITLESS} from '../theme/springs';
import {useSpring} from '../theme/useSpring';
import {useAstryx} from '../theme/useAstryx';
import {
  OverlayBackdrop,
  useOverlayPaintStyle,
  useSheetOverlayMaterial,
} from '../platform/capabilities/MaterialSurface';
import type {
  BottomSheetCoreProps,
  BottomSheetIOSProps,
} from './BottomSheet.contract';
import {
  SHEET_DETENTS,
  SHEET_HEIGHT_FRACTION,
  SHEET_MOTION,
  SHEET_STACK,
  SHEET_SWIPE,
  sheetLiftLimit,
  useBottomSheetStyles,
} from './BottomSheet.styles';
import {
  detentOffsets,
  dismissOffset,
  firstSnapStop,
  isValidSnapPoint,
  rubberBand,
  scrimInterpolation,
  sheetRelease,
} from './internal/detents';
import {drawsCloseButton, escapeAction} from './internal/close';
import {concentricInset} from '../platform/floatingInsets';
import {
  closeClearance,
  SheetCloseButton,
  useSheetCloseSize,
} from './internal/closeButton';
import {SharedSheetModal} from './internal/modalHost';
import {modalWindowView} from '../../platform/src/host';
import {
  useDismissedReport,
  useDismissedTransitions,
} from '../internal/dismissedReport';
import {NativeBottomSheet} from './internal/NativeSheet';
import {
  useSheetKey,
  reportAligned,
  reportAligning,
  reportReplacerEntered,
  reportVisibleHeight,
  setSheetOpener,
  sheetOpener,
  useSheetReplace,
  useSheetStack,
} from './internal/stack';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect} from '../platform/inspect/registry';
import {
  SheetOwnTitleContext,
  SheetTitleReportContext,
} from '../internal/sheetTitle';
import {OverMaterialContext} from '../internal/overMaterial';
import {SheetTopReportContext} from '../internal/sheetTopReport';
import {PageScrollCleared} from '../internal/pageScrollCleared';
import {SheetFooterRow} from './internal/footerRow';
import {reportUnknownProps} from '../../platform/src/warnings';

/** The sheet's body drag directions. */
const SHEET_BODY_OWNS = Object.freeze({up: true, down: true});

/** The body behind every platform view: core props, base props and the iOS `presentation` (absent elsewhere). */
export type BottomSheetBodyProps = BottomSheetCoreProps &
  BottomSheetIOSProps &
  RNBaseProps;

/**
 * How the drawn sheet lays out its children (library-internal; on no public view): `scroll` (default) in the body's
 * ScrollView; `fixed` in a plain body bounded to the sheet's settled visible height, for content that scrolls itself (a
 * navigator's modal route: its pinned bar stays put while its own scroll view brings a focused field into view).
 */
export type SheetBodyLayout = 'scroll' | 'fixed';
/**
 * Library-internal props of the drawn sheet (on no public view): `bodyLayout` (above) and `isSwipeDismissible`, the
 * swipe's own say over dismissal for a sheet whose purpose keeps escape, back and the scrim tap as attempts — a
 * navigator's modal route, whose swipe follows its `gestureEnabled` and `usePreventRemove` as the native sheet's does.
 * Without it the swipe follows the purpose (`info` only).
 */
type DrawnSheetInternals = {
  bodyLayout?: SheetBodyLayout;
  isSwipeDismissible?: boolean;
};
type DrawnSheetProps = Omit<BottomSheetBodyProps, 'presentation'> &
  DrawnSheetInternals;

/** How long an Android modal sheet waits for its window's focus signal (AppState 'blur') before counting it focused. */
const WINDOW_FOCUS_FALLBACK_MS = 600;
/** After that signal, how long the new window's focus takes to settle before a keyboard request is honoured. */
const WINDOW_FOCUS_SETTLE_MS = 250;
const NOTHING = () => undefined;
/** The body's keyboard overlap mode under the native lift (Android): the panel rests on the IME, so 0. Identity-compared. */
const LIFTED_BODY_OVERLAP: KeyboardOverlapMode = Object.freeze({overlap: 0});
/** Within this of the content's top counts as at its top (sub-pixel scroll offsets). */
const EDGE = 0.5;
let warnedNoHost = false;

/**
 * Chooses the sheet: the platform's (a provided host, available here, `presentation` not `drawn`) or the drawn one.
 * A hidden sheet (`isHidden`) is always the drawn one: it stays mounted in place, with no window.
 */
export function BottomSheetBody({
  presentation = 'auto',
  bodyLayout,
  isSwipeDismissible,
  ...props
}: BottomSheetBodyProps & DrawnSheetInternals): React.JSX.Element | null {
  useInspectable('BottomSheet', props);
  if (__DEV__) {
    reportUnknownProps('BottomSheet', props);
  }
  const host = usePresentationHost();
  const chosen = selectPresentation(presentation, 'sheet', host);
  if (
    __DEV__ &&
    presentation === 'native' &&
    chosen === 'drawn' &&
    !warnedNoHost
  ) {
    warnedNoHost = true;
    console.warn(
      'BottomSheet: presentation="native" but no native presentation host supports sheets here (no PresentationHostProvider, or the platform package is not linked); drawing the sheet instead.',
    );
  }
  if (chosen === 'native' && host !== null && props.isHidden !== true) {
    return (
      <NativeBottomSheet
        {...props}
        host={host}
        {...(bodyLayout !== undefined ? {bodyLayout} : null)}
      />
    );
  }
  return (
    <DrawnBottomSheet
      {...props}
      {...(bodyLayout !== undefined ? {bodyLayout} : null)}
      {...(isSwipeDismissible !== undefined ? {isSwipeDismissible} : null)}
    />
  );
}

function DrawnBottomSheet({
  isOpen,
  onOpenChange,
  purpose = 'info',
  label,
  children,
  padding,
  height = 'capped',
  snapPoints,
  hasScrim = true,
  header,
  footer,
  detentIndex,
  onDetentChange,
  onDismissAttempt,
  onDismissed,
  closeButton,
  id,
  isHidden,
  bodyLayout = 'scroll',
  isSwipeDismissible,
  ...inspected
}: DrawnSheetProps): React.JSX.Element | null {
  const styles = useBottomSheetStyles();
  const a = useAstryx();
  const strings = useStrings();
  // The sheet's spring (theme/springs `smooth`, as the theme tunes it): a settle springs from the release speed; open and
  // close follow it as a timed curve (they start at rest). The open counts as entered when that motion ends (at rest),
  // so `astryx.sheet.open` keeps one meaning across builds.
  const sheetSpring = useSpring(SHEET_MOTION.spring);
  const springRef = React.useRef(sheetSpring);
  springRef.current = sheetSpring;
  const presentCurve = sheetSpring.curve;
  const window = useWindowDimensions();
  // The window's insets (a sheet spans the window even when opened inside a screen that pads its sides natively),
  // re-provided around the content below.
  const windowInsets = useWindowInsetsSnapshot();
  const insets = windowInsets.insets;
  // A no-scrim sheet is an in-page layer (item 4; iOS): it rests on the app's bottom bar and stays below
  // its top bar, never over them. The bars: per edge, the larger of the chrome at its place (its screen's native bars
  // and drawn chrome) and its LayerProvider's (the bars the focused screen reports, for a sheet mounted beside the
  // navigator or in a screen that hosts a tab navigator). Android keeps the screen's edges.
  const inPage = !hasScrim && isIOS();
  const localChrome = useChromeInsets();
  const layerChromeSource = useLayerChrome();
  // While open, the reports as they stand now (`current()`), so the sheet's first presented frame already rests on the
  // bar; `chrome` (the provider's last render) is the subscription that re-renders it when the bars change.
  const layerChrome =
    inPage && isOpen === true
      ? layerChromeSource.current()
      : layerChromeSource.chrome;
  const chrome = {
    top: Math.max(localChrome.top, layerChrome.top),
    right: Math.max(localChrome.right, layerChrome.right),
    bottom: Math.max(localChrome.bottom, layerChrome.bottom),
    left: Math.max(localChrome.left, layerChrome.left),
  };
  const restsOnChrome = inPage && chrome.bottom > 0;
  const chromeTop = inPage ? chrome.top : 0;
  // A sheet that opens in the same commit as the screen whose bars it rests on renders before that screen reports
  // (reports land in layout effects): the sheet checks again just before it presents, and renders once more instead of
  // presenting a frame sized for the wrong bars.
  const [, rerender] = React.useReducer((count: number) => count + 1, 0);
  const isStale = (): boolean => {
    if (!inPage || isOpen !== true) {
      return false;
    }
    const now = layerChromeSource.current();
    return (
      Math.max(localChrome.bottom, now.bottom) !== chrome.bottom ||
      Math.max(localChrome.top, now.top) !== chrome.top
    );
  };
  const isScreenReader = useScreenReaderEnabled();
  const layer = useLayerContext();
  // The sheet window's own layers place a toast raised inside it where the app's provider would (edge, how many).
  const appToast = useLayerToastConfig();
  const sheetToast = React.useMemo(
    () => ({position: appToast.position, maxVisible: appToast.maxVisible}),
    [appToast.position, appToast.maxVisible],
  );
  const open = isOpen === true;
  // Unique per instance (useId repeats across React roots, and the stack is shared by every root in the JS context).
  const key = useSheetKey('astryx-bottom-sheet');
  // iOS shared window (internal/modalHost): the sheet's theme context, carried with its content into the host's tree.
  const astryxContext = React.useContext(AstryxContext);

  const requestClose = React.useCallback(
    () => onOpenChange?.(false),
    [onOpenChange],
  );
  const motion = useMotion();
  // Focus return: the library press control activated last before the sheet opened (the app holds the sheet, not a ref
  // to its opener). A replacer inherits the opener of the sheet it replaced (internal/stack), so closing a flow returns
  // focus to what opened it; that is registered before the replace pairs (this layout effect runs first).
  const opener = React.useRef<ReturnType<typeof lastActivation>>(null);
  const wasOpen = React.useRef(false);
  // Performance marks (platform/performance): the open request, measured to `onEntered`.
  const opening = React.useRef<PendingMeasure | null>(null);
  if (open && !wasOpen.current) {
    opener.current = lastActivation();
    opening.current = beginMeasure(ASTRYX_PERFORMANCE_METRICS.sheetOpen, {
      component: 'BottomSheet',
      presentation: 'drawn',
    });
  }
  wasOpen.current = open;
  React.useLayoutEffect(() => {
    if (open) {
      setSheetOpener(key, opener.current);
    }
  }, [open, key]);
  // Replace handoff (internal/stack): a sheet another sheet replaced in the same update is retained — it stays in place
  // and inert beneath the replacer (keeping the scrim it paints), moves down to the replacer's top edge if it is taller,
  // then fades out. It stays mounted, faded, until the replacer closes (it then exits with it, so the scrim leaves on
  // the exit curve) or it opens again (Back: it fades back in as the replacer slides away). Holding it is what keeps
  // the replacer up on iOS, where a Modal presented over another is dismissed with the one beneath it.
  const {retained, replacerHeight} = useSheetReplace(
    key,
    open && isHidden !== true,
    hasScrim && isHidden !== true,
  );
  const isRetained = retained !== null;
  const wasReplaced = React.useRef(false);
  if (open) {
    wasReplaced.current = false;
  } else if (isRetained) {
    wasReplaced.current = true;
  }
  // The escape gesture and back do the same by purpose (internal/close); an attempt says which it was.
  const onEscape = isRetained
    ? undefined
    : escapeAction(purpose, requestClose, onDismissAttempt, 'escape');
  const onBack = isRetained
    ? undefined
    : escapeAction(purpose, requestClose, onDismissAttempt, 'back');
  // A scrim tap on a sheet its purpose keeps open is a dismiss attempt (UIKit reports a tap outside a modal-in-
  // presentation sheet the same way).
  const onScrim =
    purpose === 'info'
      ? requestClose
      : onDismissAttempt
        ? () => onDismissAttempt({reason: 'scrim'})
        : undefined;
  // A swipe past the line closes an `info` sheet; a sheet that says so itself (a modal route) follows its own say. A
  // swipe-dismissible sheet tracks the finger 1:1 below its lowest stop (Material's hideable sheet); one that is not
  // rubber-bands there and reports an attempt.
  const canSwipe = isSwipeDismissible ?? purpose === 'info';

  // Settle notices for anchored surfaces inside (internal/anchorSettle): the panel moves by transform (the entrance, a
  // spring to a stop, a native snap, the keyboard lift), which gives a trigger inside no layout event of its own.
  const anchorSettle = useAnchorSettleSource();
  const notifySettled = anchorSettle.notify;
  const setEntered = anchorSettle.setEntered;
  // Entered (for a field's deferred autoFocus) = the entrance motion has ended AND, for an Android modal sheet, its
  // dialog window has input focus: a keyboard asked for before that never comes up (under Reduce Motion the motion ends
  // within a frame, before the window is focused). The window's focus shows as the activity window losing it: React
  // Native's AppState 'blur' (Android). A sheet opened over another window that already took focus sees no blur: then
  // WINDOW_FOCUS_FALLBACK_MS after it is presented counts.
  const entranceDone = React.useRef(false);
  const windowFocused = React.useRef(false);
  const tryEnter = React.useCallback(() => {
    if (entranceDone.current && windowFocused.current) {
      setEntered(true);
    }
  }, [setEntered]);
  const onEntered = React.useCallback(() => {
    entranceDone.current = true;
    notifySettled();
    tryEnter();
    reportReplacerEntered(key);
    endMeasure(opening.current);
    opening.current = null;
  }, [key, notifySettled, tryEnter]);
  const {presented, progress, reduced} = usePresence(
    (open || isRetained) && isHidden !== true,
    {curve: presentCurve, onEntered},
  );
  const awaitsWindowFocus = isAndroid() && hasScrim && presented;
  React.useEffect(() => {
    if (!awaitsWindowFocus) {
      windowFocused.current = true;
      tryEnter();
      return undefined;
    }
    windowFocused.current = false;
    const focused = () => {
      windowFocused.current = true;
      tryEnter();
    };
    // A keyboard asked for in the same instant the window takes focus is aborted by the window manager (ImeTracker:
    // onFailed at PHASE_WM_ABORT_SHOW_IME_POST_LAYOUT, Reduce Motion row): the window's focus counts once it settled.
    let settle: ReturnType<typeof setTimeout> | null = null;
    const subscription = AppState.addEventListener('blur', () => {
      if (settle === null) {
        settle = setTimeout(focused, WINDOW_FOCUS_SETTLE_MS);
      }
    });
    const fallback = setTimeout(focused, WINDOW_FOCUS_FALLBACK_MS);
    return () => {
      subscription.remove();
      clearTimeout(fallback);
      if (settle !== null) {
        clearTimeout(settle);
      }
    };
  }, [awaitsWindowFocus, tryEnter]);
  // A closing sheet is no longer entered: a field mounted in it on the next open waits for that entrance (on commit).
  React.useEffect(() => {
    if (open) {
      return;
    }
    entranceDone.current = false;
    setEntered(false);
  }, [open, setEntered]);
  // onDismissed: once per presentation, after it is closed (not hidden, not retained) and has fully left the screen
  // (internal/dismissedReport). With sibling windows (iOS with the native modal host) its window reports it gone; elsewhere
  // (the shared window, Android's Modal, the in-page layer) it is gone as the exit ends.
  const windowReportsGone =
    Platform.select({ios: true, default: false}) === true &&
    hasScrim &&
    modalWindowView() !== null;
  const dismissedReport = useDismissedReport(onDismissed);
  useDismissedTransitions(
    dismissedReport,
    presented,
    !open && !isRetained,
    windowReportsGone,
  );
  const onWindowTakenAway = React.useCallback(() => {
    dismissedReport.takenAway();
    requestClose();
  }, [dismissedReport, requestClose]);
  // A system presentation asked for right after this sheet closes (a file picker from one of its rows) waits until the
  // sheet has left the screen and UIKit has finished dismissing it (platform/presentationSettle; gap
  // gap-art-sheet-then-picker): from the close until the sheet is no longer presented, plus the settle time.
  useDismissalWindow(open && isHidden !== true, presented);
  // Focus goes back once the sheet has left the screen (after its exit motion, so the event is not sent to a view still
  // covered by the sheet's window); a replaced sheet gives none back (its replacer took the opener).
  useAccessibilityFocusReturn(
    () =>
      wasReplaced.current
        ? null
        : ((sheetOpener(key) as ReturnType<typeof lastActivation>) ??
          opener.current),
    presented,
  );
  // Opening moves focus to the sheet's name (iOS) or its Close button, once per open: a step pushed onto a stack
  // announces its title (VoiceOver otherwise lands wherever the new window puts it), and a no-scrim sheet has no window
  // of its own to move focus at all. A sheet revealed by a pop does not take it: the popped sheet returns focus to the
  // control that opened it (core).
  const nameNode = React.useRef<HostInstance | null>(null);
  const closeNode = React.useRef<HostInstance | null>(null);
  const reportClose = React.useCallback((node: HostInstance | null) => {
    closeNode.current = node;
  }, []);
  const {depth, paintsScrim} = useSheetStack(
    key,
    hasScrim && (open || isRetained) && isHidden !== true,
  );
  const recede = useRecede(depth, reduced);
  // Content that draws its own title reports its heading here; it is the first focus when the sheet has no name node.
  const ownedTitle = React.useRef<HostInstance | null>(null);
  const reportTitle = React.useCallback((node: HostInstance | null) => {
    ownedTitle.current = node;
  }, []);
  const titleFocused = React.useRef(false);
  if (!open) {
    titleFocused.current = false;
  }
  useAccessibilityFocus(
    () => {
      titleFocused.current = true;
      return nameNode.current ?? ownedTitle.current ?? closeNode.current;
    },
    open &&
      isHidden !== true &&
      presented &&
      depth === 0 &&
      !titleFocused.current,
  );
  // A no-scrim sheet has no Modal, so Android back reaches it through BackHandler. A required sheet with no
  // onDismissAttempt still takes the press (a no-op, as its Modal's onRequestClose does): otherwise it fell through to
  // the navigator, which popped the page under a sheet the app had not released.
  useBackDismiss(!hasScrim && open && isHidden !== true, onBack ?? NOTHING);

  // Drag between stops (internal/detents). `offset` is the sheet's distance below fully open: the settled stop plus the
  // live drag. A dismissal leaves it where the finger let go and the exit slides on from there.
  const offset = useAnimatedValue(0);
  // Native drag (platform/gestures dragSnap): with the engine set's drag-and-snap view the drag, its
  // detents, rubber bands, scroll hand-off and dismissal run on the UI thread and drive `offset` through Animated's
  // native driver; JavaScript hears the stop, the drag state and the dismissal. Without it, the responder drag below runs
  // under Jest only (isDrawnDragAllowed); on a device the sheet then rests at its stop.
  const NativeDrag = useNativeDragSnap();
  const nativeDrag = React.useRef<NativeDragSnapHandle>(null);
  const isNativeDrag = NativeDrag !== null;
  // The responder drag runs under Jest only (motion never runs frame by frame in JavaScript); a device build without the
  // native view shows the sheet at its stop with no drag, and says so once per process in every build.
  const drawnDrag = !isNativeDrag && isDrawnDragAllowed();
  React.useEffect(() => {
    if (!isNativeDrag && !drawnDrag) {
      warnNoNativeDrag('BottomSheet');
    }
  }, [isNativeDrag, drawnDrag]);
  const [stop, setStop] = React.useState(0);
  const [isDragging, setDragging] = React.useState(false);
  const [measured, setMeasured] = React.useState(0);
  // The skirt shows only while the panel is lifted past its top stop (a rubber band, or a hug sheet that shrank and is
  // settling down), where it fills the gap below: its top follows the lifted panel's bottom edge, at least the lift
  // limit's height (set below, once the budget is known).
  const skirtOpacity = React.useMemo(
    () =>
      offset.interpolate({
        inputRange: [-1, 0],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
    [offset],
  );
  const scrollY = React.useRef(0);
  // Whether the content is at its top (the sheet then owns body drags at the top stop) and how far it can scroll.
  const [contentAtTop, setContentAtTop] = React.useState(true);
  const scrollExtent = React.useRef({viewport: 0, content: 0});
  const scrollRef = React.useRef<ScrollViewInstance>(null);

  // Keyboard: the panel rises by the part of the window the docked keyboard covers (the shared keyboard frame; none when
  // the window itself shrank), read while the sheet is open.
  const keyboardInset = useKeyboardInset(open);
  // Android: a back press while the keyboard is up only hides the keyboard. React Native's Modal also hands that key's
  // release to its key listener (onRequestClose), so one press hid the keyboard AND closed the sheet (emulator, API 36).
  // The press counts as the keyboard's while it is up or went down within KEYBOARD_BACK_WINDOW_MS (its did-hide event
  // can arrive before or after the close request): the shared rule `keyboardOwnsBack`, the back registry's too (the
  // frame stays subscribed while the sheet is open, through `useKeyboardInset(open)` above).
  // A tall sheet with a footer keeps its place (its top under the bars; its bottom at rest) and its footer rides
  // the keyboard instead (a KeyboardAccessoryView: the keyboard's own curve on iOS, and with the platform's keyboard dock
  // the footer follows an interactive dismissal natively); the body above it shrinks as the footer grows. Any other
  // sheet (hug, or no footer) rises as a whole by the keyboard, on the keyboard's curve (iOS).
  const footerRidesKeyboard =
    height !== 'hug' &&
    footer !== undefined &&
    footer !== null &&
    footer !== false;
  // Android with the platform's keyboard dock (AstryxKeyboardDock r3), a modal sheet whose footer rides the keyboard: the
  // footer's ride is the IME's own motion, on the UI thread. Its dock (the footer's KeyboardAccessoryView) follows the
  // IME's animated inset frame by frame against the padding laid out here, and that padding (the computed overlap,
  // `footerOverlap` below) is laid out only at the dock's reports, never from React Native's keyboard event, which
  // carries the END inset ~4 frames before the IME moves (the comments footer led a show by 5–6 frames and lagged a
  // hide by 9–10). The schedule is the accessory's own on Android: a show's padding at the dock's
  // settled report (until then the footer rides up over the body, which keeps its frame), a hide's at its start report
  // (the body grows behind the footer as it rides down) — no gap between them on any frame, no JavaScript per frame.
  // The raise to the top stop (below) starts at the dock's start report, as the IME starts to move. hug, no-scrim and
  // iOS sheets and a binary without the dock keep the keyboard frame.
  const footerFollowsNatively =
    isAndroid() &&
    hasScrim &&
    footerRidesKeyboard &&
    isKeyboardDockFollowingAvailable();
  const [footerIme, setFooterIme] = React.useState(0);
  const [isFooterImeUp, setFooterImeUp] = React.useState(false);
  const onFooterDockChange = React.useCallback((change: KeyboardDockChange) => {
    const next = change.height > 0 ? change.height : 0;
    setFooterImeUp(next > 0);
    setFooterIme(previous =>
      !change.settled && next > previous ? previous : next,
    );
  }, []);
  const footerSurfaceDock = React.useMemo(
    () => ({isDocked: footerIme > 0, onDockChange: onFooterDockChange}),
    [footerIme, onFooterDockChange],
  );
  // The keyboard the footer pads for: the dock's scheduled IME (natively followed), else the shared keyboard frame.
  const footerKeyboard = footerFollowsNatively ? footerIme : keyboardInset;
  // Android with the platform's keyboard dock (AstryxKeyboardDock r3), a modal sheet of a set height that rises as a
  // whole: the rise is the IME's own motion, on the UI thread. React Native's keyboard event carries the END inset and
  // arrives before the IME moves (the emulator capture saw it 4 frames ahead), so a lift laid out from it leapt
  // the panel a keyboard's height above the still-hidden IME (the dimmed page showing below it) and, on hide, held it up
  // until the IME had gone. Here the window's level sits in a keyboard dock that moves it by a translation following
  // the IME's animated inset frame by frame (WindowInsetsAnimationCompat); the lift is laid out only at the dock's
  // settled report (`dockedLift`), where the dock's translation is 0 again: no JavaScript per frame, no lift from the
  // keyboard event. The panel stays its height throughout (the lift never takes its top past the top limit: `room`), and
  // the part of it the IME covers is the body's own bottom inset (`liftUnder`), so the content's bottom meets the IME's
  // top on every frame and nothing re-lays out at the end. hug sheets (their height is their content's), no-scrim
  // sheets (no window of their own) and iOS keep the lift below.
  const liftsNatively =
    isAndroid() &&
    hasScrim &&
    height !== 'hug' &&
    !footerRidesKeyboard &&
    isKeyboardDockFollowingAvailable();
  // The keyboard overlap mode the sheet's own place sits in (read here, unconditionally; the body's mode below).
  const inheritedOverlapMode = useKeyboardOverlapMode();
  const [dockedLift, setDockedLift] = React.useState(0);
  const onLiftDockChange = React.useCallback((change: KeyboardDockChange) => {
    if (!change.settled) {
      return;
    }
    const next = change.height > 0 ? change.height : 0;
    setDockedLift(previous => (previous === next ? previous : next));
  }, []);
  // How far the panel may rise before its top reaches the top limit (the window's top inset): a set-height sheet's room.
  const liftRoom = Math.max(
    0,
    window.height -
      (insets.top + chromeTop) -
      window.height * SHEET_HEIGHT_FRACTION[height],
  );
  // The rise for a docked IME of height `ime` (dp, the window's bottom band it covers, navigation bar included): its
  // height less the body's bottom inset (the navigation bar it covers was already padded), within the room.
  const liftFor = (ime: number): number =>
    ime > 0 ? Math.max(0, Math.min(ime - insets.bottom, liftRoom)) : 0;
  // The IME the dock is following (the keyboard event's end height arrives first; the dock's last settled height holds
  // through a hide), and the part of the panel that stays under it once risen: the body pads exactly that.
  const liftIme = keyboardInset > 0 ? keyboardInset : dockedLift;
  const liftUnder = liftIme > 0 ? liftIme - liftFor(liftIme) : insets.bottom;
  const keyboardLift = footerRidesKeyboard
    ? 0
    : liftsNatively
      ? liftFor(dockedLift)
      : keyboardInset;
  // A closed sheet's dock is gone with its window: the next opening starts from no lift.
  React.useEffect(() => {
    if (open) {
      return;
    }
    setDockedLift(0);
    setFooterIme(0);
    setFooterImeUp(false);
  }, [open]);
  // The lift moves the panel by its window root's padding, not the trigger's own layout: anchored surfaces measure again.
  React.useEffect(() => {
    notifySettled();
  }, [keyboardLift, notifySettled]);
  useKeyboardCurve(open && !footerRidesKeyboard);

  // Where the sheet's bottom edge rests: on the keyboard while it is up (it covers the bar), else on the bottom chrome.
  const bottomRest =
    keyboardLift > 0
      ? keyboardLift
      : restsOnChrome
        ? insets.bottom + chrome.bottom
        : 0;
  // The same rule from a given LayerProvider chrome: the holder in the layer host applies it to the bars as they stand
  // when it renders (bars that change while the sheet is open — a push hiding the tab bar — move it in that commit).
  const restFor = (layerChromeNow: Insets4): number => {
    if (keyboardLift > 0) {
      return keyboardLift;
    }
    const bottomChrome = inPage
      ? Math.max(localChrome.bottom, layerChromeNow.bottom)
      : 0;
    return bottomChrome > 0 ? insets.bottom + bottomChrome : 0;
  };
  const available = window.height - (insets.top + chromeTop) - bottomRest;
  const budget = Math.min(
    available,
    window.height * SHEET_HEIGHT_FRACTION[height],
  );
  const sheetHeight = height === 'hug' ? measured || budget : budget;
  // Where the holder puts the panel for those bars: its bottom, and (iOS) the most the panel may be tall so its top
  // stays below the top bar — the holder caps the panel it was handed by this, so a bar that appears while the sheet is
  // open never pushes the panel's top over the top bar for the commit before the sheet re-sizes it.
  const placeFor = (
    layerChromeNow: Insets4,
  ): {bottom: number; maxHeight?: number} => {
    const bottom = restFor(layerChromeNow);
    if (!inPage) {
      return {bottom};
    }
    const topLimit = insets.top + Math.max(localChrome.top, layerChromeNow.top);
    return {
      bottom,
      maxHeight: Math.max(
        0,
        Math.min(budget, window.height - topLimit - bottom),
      ),
    };
  };
  const offsetsKey = `${sheetHeight}|${window.height}|${(snapPoints ?? []).join(',')}`;
  const offsets = React.useMemo(
    () => detentOffsets(sheetHeight, snapPoints, window.height), // eslint-disable-next-line react-hooks/exhaustive-deps -- offsetsKey stands for its inputs
    [offsetsKey],
  );
  const hasDetents = offsets.length > 1;
  const currentStop = Math.min(stop, offsets.length - 1);
  // A sheet with onDismissAttempt takes body drags too, so a swipe down can make the attempt (it rubber-bands back).
  const canDragBody = hasDetents || canSwipe || onDismissAttempt !== undefined;
  /** detentIndex clamped to the stops (they can merge or grow, e.g. once a hug sheet is measured). */
  // Without detentIndex the sheet opens at its first snap point (as the native sheet does), full height without any.
  const wantedStop =
    detentIndex === undefined || !Number.isFinite(detentIndex)
      ? firstSnapStop(
          offsets.map(value => sheetHeight - value),
          snapPoints,
          window.height,
        )
      : Math.min(Math.max(0, Math.round(detentIndex)), offsets.length - 1);
  // The sheet owns every vertical body drag below the top stop, and at the top stop while the content is at its top;
  // the content's own scroll view is off then, before any touch starts (see Drag in the file comment).
  const sheetOwnsBody = canDragBody && (currentStop > 0 || contentAtTop);
  // Glass on iOS 26+ (platform/capabilities useOverlayMaterial), as UISheetPresentationController: glass at a medium or
  // custom detent, opaque at the large (near full-height) detent. The settled sheet is opaque only when its visible
  // height reaches the large detent's (a `tall` sheet's budget, at most the room available): the default `capped` sheet
  // and any lower stop are glass. The paint follows the settled stop, not the drag. A no-scrim
  // sheet resting on the app's bottom chrome (`restsOnChrome`: its own and its LayerProvider's merged chrome) stays opaque
  // (no glass edge to edge with a glass bar).
  const overlay = useSheetOverlayMaterial(restsOnChrome);
  const settledHeight = sheetHeight - (offsets[currentStop] ?? 0);
  // A hug sheet counts only once measured (its unmeasured stand-in height is the budget, not what it shows).
  const isLargeDetent =
    (height !== 'hug' || measured > 0) &&
    settledHeight >=
      Math.min(available, window.height * SHEET_HEIGHT_FRACTION.tall) - 1;
  const sheetPaint = isLargeDetent ? 'opaque' : overlay;
  // A change of paint at settle cross-fades: the opaque surface fades in over the glass, or out to
  // show it, on the theme's medium duration; the glass itself never fades (a glass view at opacity 0 still samples).
  // The glass stays mounted only while it shows or the fade runs, so a settled opaque sheet draws no glass.
  // Reduce Motion swaps at once.
  const [glassMounted, setGlassMounted] = React.useState(
    sheetPaint !== 'opaque',
  );
  const opaqueCover = useAnimatedValue(sheetPaint === 'opaque' ? 1 : 0);
  const isGlass = sheetPaint !== 'opaque';
  React.useEffect(
    () => {
      if (overlay === 'opaque') {
        setGlassMounted(false);
        opaqueCover.setValue(1);
        return undefined;
      }
      if (reduced) {
        // Reduce Motion: the swap is immediate (no animation frame to wait for).
        opaqueCover.setValue(isGlass ? 0 : 1);
        setGlassMounted(isGlass);
        return undefined;
      }
      if (isGlass) {
        setGlassMounted(true);
      }
      const animation = Animated.timing(opaqueCover, {
        toValue: isGlass ? 0 : 1,
        duration: motion.duration,
        easing: motion.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
        isInteraction: false,
      });
      animation.start(({finished}) => {
        if (finished && !isGlass) {
          setGlassMounted(false);
        }
      });
      return () => animation.stop();
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- the paint and the platform's material decide; the animated value is stable
    [isGlass, overlay, reduced],
  );
  const showsGlass = overlay !== 'opaque' && (isGlass || glassMounted);
  // The surface's own style: transparent while glass shows or fades (the cover paints the opaque surface), with the
  // Increase Contrast hairline only on glass.
  const ownPaintStyle = useOverlayPaintStyle(sheetPaint);
  const sheetPaintStyle = showsGlass
    ? {...ownPaintStyle, backgroundColor: 'transparent'}
    : ownPaintStyle;
  const sheetCorners = {
    borderTopLeftRadius: a.tokens.radius.page,
    borderTopRightRadius: a.tokens.radius.page,
  };

  React.useEffect(
    () => {
      if (__DEV__ && snapPoints?.some(point => !isValidSnapPoint(point))) {
        console.warn(
          `BottomSheet: snapPoints holds values outside (0, 1] (${snapPoints.join(', ')}); they are ignored. A snap point here is a fraction of the window height.`,
        );
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- warn once per set of points
    [(snapPoints ?? []).join(',')],
  );

  // Replace motions: the retained sheet's move down (`align`, on the present spring's curve, so it lands with the
  // replacer) and its fade (`fade`, the theme's medium duration and standard easing; core's sheet transition). Under
  // Reduce Motion it does not move and the fade is immediate.
  const align = useAnimatedValue(0);
  const fade = useAnimatedValue(1);
  const visibleHeight = sheetHeight - (offsets[currentStop] ?? 0);
  // Open again (Back to a sheet still retained beneath its replacer): it moves back up and fades back in.
  React.useEffect(
    () => {
      if (!open) {
        return;
      }
      Animated.parallel([
        Animated.timing(align, {
          toValue: 0,
          duration: reduced ? 0 : presentCurve.duration,
          easing: presentCurve.easing,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
        }),
        Animated.timing(fade, {
          toValue: 1,
          duration: reduced ? 0 : motion.duration,
          easing: motion.easing,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
        }),
      ]).start();
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the sheet opens
    [open],
  );
  // The opener keeps its field above the sheet's top (internal/sheetReveal).
  const reportTop = React.useContext(SheetTopReportContext);
  React.useEffect(() => {
    if (open && isHidden !== true && (height !== 'hug' || measured > 0)) {
      reportVisibleHeight(key, visibleHeight);
      reportTop?.(window.height - bottomRest - visibleHeight);
    } else if (!open) {
      // Closed, by any route (a controlled isOpen included): the opener's page scrolls back.
      reportTop?.(null);
    }
  }, [
    open,
    isHidden,
    height,
    measured,
    key,
    visibleHeight,
    reportTop,
    window.height,
    bottomRest,
  ]);
  const retainedPhase = retained?.phase;
  const retainedAligned = retained?.isAligned === true;
  const replacerEntered = retained?.isEntered === true;
  React.useEffect(
    () => {
      // The replacer's height is known once it is laid out (a hug sheet measures first); one that has risen without a
      // known height (nothing laid out) asks for no alignment.
      if (
        retainedPhase === 'covered' &&
        !retainedAligned &&
        (replacerHeight !== undefined || replacerEntered)
      ) {
        const distance =
          reduced || replacerHeight === undefined
            ? 0
            : Math.max(0, visibleHeight - replacerHeight);
        if (distance <= 1) {
          reportAligned(key);
          return;
        }
        reportAligning(key, distance);
        Animated.timing(align, {
          toValue: distance,
          duration: presentCurve.duration,
          easing: presentCurve.easing,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
        }).start(({finished}) => {
          if (finished) {
            reportAligned(key);
          }
        });
      } else if (retainedPhase === 'fading') {
        Animated.timing(fade, {
          toValue: 0,
          duration: reduced ? 0 : motion.duration,
          easing: motion.easing,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
        }).start();
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- runs per replace phase; the heights are read when it starts
    [retainedPhase, retainedAligned, replacerHeight, replacerEntered],
  );

  const lift = sheetLiftLimit(a.tokens.space);
  const live = React.useRef({
    offsets,
    sheetHeight,
    canSwipe,
    canDragBody,
    requestClose,
    reduced: false,
    stop: currentStop,
    lift,
    onDetentChange,
    onDismissAttempt,
    isModal: hasScrim,
    windowHeight: window.height,
  });
  // `select` haptic (capabilities/hapticMap): a drag released onto a different stop plays it; settling back onto the
  // same stop, a dismissal and the screen reader's height steps play nothing.
  const haptics = useHaptics();
  const hapticsRef = React.useRef(haptics);
  hapticsRef.current = haptics;
  // A settle springs from the release velocity (dp/ms; Animated's spring takes units per second), as UIKit's does.
  // `chosen`: the person moved the sheet (a drag or a screen reader's adjust), so a new stop is reported
  // (onDetentChange); a stop detentIndex asked for is not reported back.
  // The stop a footer sheet was raised from while the keyboard is up (below); any move the person chooses forgets it.
  const raisedFrom = React.useRef<number | null>(null);
  const settleTo = React.useCallback(
    (index: number, velocity = 0, chosen = false) => {
      const target = live.current.offsets[index] ?? 0;
      if (chosen) {
        raisedFrom.current = null;
      }
      if (chosen && index !== live.current.stop) {
        live.current.onDetentChange?.(index);
      }
      live.current.stop = index;
      setStop(index);
      if (nativeDrag.current) {
        nativeDrag.current.snapTo({index, isAnimated: !live.current.reduced});
        return;
      }
      offset.stopAnimation();
      if (live.current.reduced) {
        offset.setValue(target);
        notifySettled();
      } else {
        Animated.spring(offset, {
          toValue: target,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
          ...springRef.current.config({velocity: velocity * 1000}),
        }).start(({finished}) => {
          if (finished) {
            notifySettled();
          }
        });
      }
    },
    [offset, notifySettled],
  );
  // A footer sheet with the keyboard up goes to its top stop, as UIKit moves a sheet with a focused field to its largest
  // detent: otherwise, at a low stop, the footer riding the keyboard would squeeze the body to nothing. The stop it came
  // from comes back when the keyboard hides, unless the person chose a stop meanwhile (a drag release, a native snap the
  // person made, a screen reader's adjust: `raisedFrom` is cleared). Only keyboard changes act, never the sheet under a
  // finger: during a drag (the drawn responder or the native drag view, both `isDragging`) a change waits for the
  // release, and one undone before it (shown and hidden again) is dropped.
  const isKeyboardUp = footerFollowsNatively
    ? isFooterImeUp
    : keyboardInset > 0;
  const appliedKeyboard = React.useRef(isKeyboardUp);
  // The native drag view's order (AstryxDragSnap, iOS and Android): 'dragging' → 'settling' (released, springing to the
  // person's stop) → 'idle' → onSnap({index, isChosen}). A keyboard change waits through all of it: until the snap that
  // ends the drag arrives (it clears `raisedFrom` when chosen) — `awaitingNativeSnap` — and while the view settles.
  // onSnap then nudges this effect (`nativeSnapTick`) to apply a change that waited. Not every pan ends in a snap (a
  // content scroll the view passes through, a dismiss release: 'idle' alone): 'idle' ends the wait on the next turn, after
  // any snap the same native turn queued ahead of it (so a chosen snap clears `raisedFrom` first).
  const awaitingNativeSnap = React.useRef(false);
  const idleTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(
    () => () => {
      if (idleTimer.current !== null) {
        clearTimeout(idleTimer.current);
      }
    },
    [],
  );
  const [nativeSettling, setNativeSettling] = React.useState(false);
  const [nativeSnapTick, setNativeSnapTick] = React.useState(0);
  React.useEffect(() => {
    if (!open || !footerRidesKeyboard) {
      appliedKeyboard.current = isKeyboardUp;
      raisedFrom.current = null;
      awaitingNativeSnap.current = false;
      setNativeSettling(false);
      return;
    }
    if (
      isDragging ||
      drag.current.active ||
      nativeSettling ||
      awaitingNativeSnap.current ||
      appliedKeyboard.current === isKeyboardUp
    ) {
      return;
    }
    appliedKeyboard.current = isKeyboardUp;
    if (isKeyboardUp) {
      if (live.current.stop !== 0) {
        raisedFrom.current = live.current.stop;
        settleTo(0);
      }
      return;
    }
    const back = raisedFrom.current;
    raisedFrom.current = null;
    if (back !== null) {
      settleTo(back);
    }
  }, [
    open,
    footerRidesKeyboard,
    isKeyboardUp,
    isDragging,
    nativeSettling,
    nativeSnapTick,
    settleTo,
  ]);
  // A sheet opens at detentIndex (default: its first snap point, else fully); a stop chosen before stays chosen through a resize or new snap points
  // (re-anchored, no motion).
  React.useEffect(
    () => {
      if (!open) {
        return;
      }
      setStop(wantedStop);
      live.current.stop = wantedStop;
      offset.setValue(live.current.offsets[wantedStop] ?? 0);
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- the stop at the moment it opens
    [open, offset],
  );
  // A new detentIndex while open moves the sheet there (a spring, no report); not during a drag.
  // On the native drag view, a detentIndex that arrives in the same commit as new stops (hug → tall with snapPoints, new
  // snapPoints) is carried by the view's `index` prop, not a snapTo command: Android can run the command before the
  // commit's props, against the old detents, where it clamps (and reports that clamped stop). The props anchor the
  // view on the new detents at the new index (no motion; the panel changes height in that commit anyway).
  // A resize alone (new stops, same request) keeps a stop the person chose.
  const lastRequest = React.useRef({offsetsKey, open, detentIndex, wantedStop});
  React.useEffect(() => {
    const previous = lastRequest.current;
    lastRequest.current = {offsetsKey, open, detentIndex, wantedStop};
    const stopsMoved = previous.offsetsKey !== offsetsKey;
    const requestMoved =
      previous.open !== open ||
      previous.detentIndex !== detentIndex ||
      previous.wantedStop !== wantedStop;
    if (!requestMoved) {
      return;
    }
    if (!open || detentIndex === undefined || drag.current.active) {
      return;
    }
    if (wantedStop === live.current.stop) {
      return;
    }
    if (stopsMoved && nativeDrag.current) {
      live.current.stop = wantedStop;
      setStop(wantedStop);
      return;
    }
    settleTo(wantedStop);
  }, [open, detentIndex, wantedStop, settleTo, offsetsKey]);
  // A hug sheet whose content changes height while it is open (a panel switched in place) moves from its old top edge
  // to the new one on the settle spring, as UIKit animates a detent change: the panel takes its new height at once and
  // starts displaced by the difference (pushed down when it grew, lifted over the skirt when it shrank). The first
  // measurement after opening is not a change; Reduce Motion jumps.
  const lastMeasured = React.useRef(0);
  React.useEffect(
    () => {
      const previous = lastMeasured.current;
      lastMeasured.current = height === 'hug' ? measured : 0;
      if (isDragging) {
        return;
      }
      // live.current.stop, not this render's stop: on mount the open effect above has just set it (detentIndex).
      const target = offsets[live.current.stop] ?? 0;
      const grown =
        height === 'hug' && open && previous > 0 && measured > 0
          ? measured - previous
          : 0;
      if (nativeDrag.current) {
        // The native view anchors on its new detents itself; a hug sheet that changed height starts displaced and springs.
        if (grown !== 0 && !live.current.reduced) {
          nativeDrag.current.placeAt({
            position: target + grown,
            index: live.current.stop,
          });
          nativeDrag.current.snapTo({
            index: live.current.stop,
            isAnimated: true,
          });
        }
        return;
      }
      offset.stopAnimation();
      if (grown === 0 || live.current.reduced) {
        offset.setValue(target);
        return;
      }
      offset.setValue(target + grown);
      Animated.spring(offset, {
        toValue: target,
        useNativeDriver: USE_NATIVE_DRIVER,
        isInteraction: false,
        ...springRef.current.config(),
      }).start();
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- re-anchor only when the stops move
    [offsetsKey],
  );

  // The drag (internal/detents for the release). Page coordinates from the touch start, the velocity of the last
  // 100 ms (internal/velocity); no PanResponder gesture state. The handle takes the touch at its start (nothing else on
  // the strip wants it), so a drag that starts on it needs no move claim. In the body:
  // - a touch a control claims on start (a button, a field) is the control's; the panel claims a vertical drag from it
  //   in the capture phase, before the content and its ScrollView, whenever the sheet should move (below the top stop,
  //   or pulling down while the content is at its top), and a scroll event from that ScrollView likewise;
  // - in a modal sheet, a touch nothing claims on start the panel claims itself, in the bubble phase (after its content
  //   had the chance).
  //   Otherwise React Native's Modal host takes it (its `onStartShouldSetResponder` is always true), and move
  //   negotiation then starts at that host, so the panel is never asked and a body drag does nothing. Holding such a
  //   touch, the panel decides on its own moves: it starts the drag when the sheet should move, and until then grants a
  //   termination request (another responder may take the touch); once dragging it holds it.
  // `raw`: the offset before any rubber band (where the finger would have taken an undismissable sheet).
  // `contentStart`: the content's scroll when the touch began.
  const drag = React.useRef({
    key: 0,
    x0: 0,
    y0: 0,
    dy: 0,
    axis: 'pending' as 'pending' | 'vertical' | 'other',
    active: false,
    base: 0,
    last: 0,
    raw: 0,
    contentBase: 0,
    content: 0,
    contentStart: 0,
  });
  const velocity = React.useRef(createVelocityTracker()).current;
  // One declaration (platform/dragOwner): the JS protocol's side only (the panel draws no native frame: UIKit's sheet
  // drag and the native drag-and-snap view arbitrate it on iOS).
  const gestureOwner = useDragOwner({
    owns: SHEET_BODY_OWNS,
    enabled: canDragBody,
  });
  const owner = React.useRef(gestureOwner);
  owner.current = gestureOwner;
  const sheetHandlers = React.useMemo(() => {
    const begin = (event: GestureResponderEvent) => {
      const {pageX, pageY, timestamp} = event.nativeEvent;
      drag.current = {
        key: touchKey(event),
        x0: pageX,
        y0: pageY,
        dy: 0,
        axis: 'pending',
        active: false,
        base: 0,
        last: 0,
        raw: 0,
        contentBase: 0,
        content: 0,
        contentStart: scrollY.current,
      };
      velocity.reset();
      velocity.add(pageX, pageY, timestamp);
    };
    /** Decides the axis once, past the claim distance; returns it. */
    const axisOf = (event: GestureResponderEvent) => {
      const state = drag.current;
      const dx = event.nativeEvent.pageX - state.x0;
      const dy = event.nativeEvent.pageY - state.y0;
      state.dy = dy;
      if (
        state.axis === 'pending' &&
        Math.max(Math.abs(dx), Math.abs(dy)) > SHEET_SWIPE.claim
      ) {
        state.axis = Math.abs(dy) > Math.abs(dx) ? 'vertical' : 'other';
      }
      return state.axis;
    };
    // A gesture owner in the content (a vertical Slider) that takes this drag keeps it (platform/gestureOwner).
    const contentOwns = (dy: number) =>
      owner.current.registry?.wants(
        drag.current.key,
        dy > 0 ? 'down' : 'up',
        owner.current.owner,
      ) === true;
    // The sheet owns body drags below the top stop and, at the top stop, while the content is at its top (either way:
    // up scrolls the content through the sheet).
    const bodyMoves = (dy: number, contentTop: number) =>
      live.current.canDragBody &&
      (live.current.stop > 0 || contentTop <= EDGE) &&
      !contentOwns(dy);
    const startDrag = () => {
      const state = drag.current;
      if (state.active) {
        return;
      }
      offset.stopAnimation();
      const base = live.current.offsets[live.current.stop] ?? 0;
      state.active = true;
      state.base = base;
      state.last = base;
      state.raw = base;
      state.contentBase = scrollY.current;
      state.content = scrollY.current;
      setDragging(true);
    };
    const maxScroll = () =>
      Math.max(0, scrollExtent.current.content - scrollExtent.current.viewport);
    const scrollContent = (y: number, animated: boolean) => {
      drag.current.content = y;
      scrollY.current = y;
      // The content's scroll view is off while the sheet scrolls it (sheetOwnsBody), and a scrollTo there sends no scroll
      // event, so `contentAtTop` is kept here: left at its old value, the scroll view stayed off once the sheet rested
      // fully open with the content scrolled, and the panel would not move (the content was not at its top) — the body
      // took no drag at all until the handle moved the sheet.
      const atTop = y <= EDGE;
      setContentAtTop(previous => (previous === atTop ? previous : atTop));
      scrollRef.current?.scrollTo({y, animated});
    };
    const move = (event: GestureResponderEvent) => {
      const {pageX, pageY, timestamp} = event.nativeEvent;
      velocity.add(pageX, pageY, timestamp);
      if (axisOf(event) !== 'vertical') {
        return;
      }
      startDrag();
      const {
        offsets: stops,
        canSwipe: dismissible,
        sheetHeight: full,
        lift: liftLimit,
      } = live.current;
      const lowest = stops[stops.length - 1] ?? 0;
      // The sheet's offset less the content's scroll: above zero the sheet is lowered and the content is at its top;
      // below zero the sheet is fully open and the rest scrolls the content (as far as it can scroll).
      const position =
        drag.current.base - drag.current.contentBase + drag.current.dy;
      const content = Math.min(Math.max(0, -position), maxScroll());
      if (content !== drag.current.content) {
        scrollContent(content, false);
      }
      // Past what the content can scroll the sheet rubber-bands above its top stop (at most the skirt's height); a
      // sheet that may not be dismissed rubber-bands below its lowest stop.
      const over = -position - content;
      const raw =
        position >= 0 ? position : -Math.min(liftLimit, rubberBand(over, full));
      const value =
        !dismissible && raw > lowest
          ? lowest + rubberBand(raw - lowest, full)
          : raw;
      drag.current.last = value;
      drag.current.raw = raw;
      offset.setValue(value);
    };
    const release = () => {
      const state = drag.current;
      if (!state.active) {
        return;
      }
      state.active = false;
      setDragging(false);
      const {
        offsets: stops,
        sheetHeight: full,
        canSwipe: dismissible,
        onDismissAttempt: attempt,
      } = live.current;
      if (state.last <= 0 && state.content > 0) {
        // Let go while scrolling the content: the sheet rests fully open and the content coasts on by UIKit's
        // deceleration projection (velocity × 499 ms), clamped to its end.
        const coast = Math.min(
          Math.max(
            0,
            state.content -
              velocity.velocity().vy * SHEET_DETENTS.projectionFactor,
          ),
          maxScroll(),
        );
        if (coast !== state.content) {
          scrollContent(coast, !live.current.reduced);
        }
        settleTo(0);
        return;
      }
      const vy = velocity.velocity().vy;
      const input = {
        offset: state.last,
        velocity: vy,
        travel: state.dy,
        base: state.base,
        offsets: stops,
        sheetHeight: full,
        fromBottom: live.current.windowHeight - state.y0,
      };
      const result = sheetRelease({...input, canDismiss: dismissible});
      if (result.kind === 'dismiss') {
        live.current.requestClose();
      } else {
        // A release that would have dismissed a sheet its purpose keeps open is a dismiss attempt; it rubber-bands back.
        if (
          !dismissible &&
          attempt &&
          sheetRelease({...input, offset: state.raw, canDismiss: true}).kind ===
            'dismiss'
        ) {
          attempt({reason: 'swipe'});
        }
        const index = Math.max(0, stops.indexOf(result.offset));
        if (index !== live.current.stop) {
          hapticsRef.current.select();
        }
        settleTo(index, vy, true);
      }
    };
    const terminate = () => {
      if (!drag.current.active) {
        return;
      }
      drag.current.active = false;
      setDragging(false);
      settleTo(live.current.stop);
    };
    const responding = {
      onResponderMove: move,
      onResponderRelease: release,
      onResponderTerminate: terminate,
      onResponderTerminationRequest: () => false,
    };
    /** The panel's own moves (a touch it claimed on start, or a drag it took over): the drag starts only when the sheet should move. */
    const panelMove = (event: GestureResponderEvent) => {
      const state = drag.current;
      if (!state.active) {
        if (
          axisOf(event) !== 'vertical' ||
          !bodyMoves(state.dy, scrollY.current)
        ) {
          return;
        }
        // The content scrolled natively first (it was away from its top) and reached it: the drag starts here, not
        // with the distance the finger has already travelled.
        if (state.contentStart > EDGE) {
          state.y0 = event.nativeEvent.pageY;
          state.dy = 0;
        }
      }
      move(event);
    };
    return {
      panel: {
        onStartShouldSetResponderCapture: (event: GestureResponderEvent) => {
          if ((event.nativeEvent.touches?.length ?? 1) <= 1) {
            begin(event);
          }
          return false;
        },
        onMoveShouldSetResponderCapture: (event: GestureResponderEvent) =>
          axisOf(event) === 'vertical' &&
          bodyMoves(drag.current.dy, scrollY.current),
        onScrollShouldSetResponderCapture: (event: GestureResponderEvent) => {
          // The content scrolling natively (it was away from its top) reaches its top while pulling down.
          const top =
            (event.nativeEvent as unknown as {contentOffset?: {y?: number}})
              .contentOffset?.y ?? scrollY.current;
          return (
            drag.current.axis === 'vertical' &&
            (live.current.stop > 0 || drag.current.dy > 0) &&
            bodyMoves(drag.current.dy, top)
          );
        },
        // Bubble phase: after every view inside had the chance to claim the touch on start. Modal sheets only: a no-scrim
        // sheet has no Modal host above it, so a drag a view inside claims on its first moves (a swipe row) stays theirs.
        // Not when the sheet rests fully open with its content scrolled: the touch cannot move the sheet, its content
        // scrolls natively, and on Android a JavaScript responder held from the start kept the native scroll view from
        // scrolling at all (the body was frozen until the handle moved the sheet).
        onStartShouldSetResponder: (event: GestureResponderEvent) =>
          live.current.isModal &&
          (event.nativeEvent.touches?.length ?? 1) <= 1 &&
          !(live.current.stop === 0 && scrollY.current > EDGE),
        onResponderGrant: () => {
          if (drag.current.axis === 'vertical') {
            startDrag();
          }
        },
        ...responding,
        onResponderMove: panelMove,
        onResponderTerminationRequest: () => !drag.current.active,
      },
      handle: {
        onStartShouldSetResponder: () => true,
        onResponderGrant: () => undefined,
        ...responding,
      },
    };
  }, [offset, settleTo, velocity]);
  // The drawn drag's content scroll (Jest only). With the native drag view the content has no scroll handler. Each
  // scroll event keeps the offset in a ref. The flag changes only when a scroll ends: it decides who owns the next touch.
  const onScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.current = event.nativeEvent.contentOffset.y;
    },
    [],
  );
  const onScrollSettled = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      scrollY.current = y;
      const atTop = y <= EDGE;
      setContentAtTop(previous => (previous === atTop ? previous : atTop));
    },
    [],
  );
  const drawnScroll = React.useMemo(
    () => ({
      onScroll,
      onScrollEndDrag: onScrollSettled,
      onMomentumScrollEnd: onScrollSettled,
      scrollEventThrottle: 16,
    }),
    [onScroll, onScrollSettled],
  );
  const onScrollLayout = React.useCallback((event: LayoutChangeEvent) => {
    scrollExtent.current.viewport = event.nativeEvent.layout.height;
  }, []);
  const onContentSizeChange = React.useCallback(
    (_width: number, contentHeight: number) => {
      scrollExtent.current.content = contentHeight;
    },
    [],
  );
  // The native drag's numbers: the drawn drag's own (SHEET_SWIPE, SHEET_DETENTS, SHEET_MOTION; platform/gestures
  // dragSnap holds its rules equal to internal/detents).
  const nativeMetrics = React.useMemo<DragSnapMetrics>(
    () => ({
      claim: SHEET_SWIPE.claim,
      verticalIntent: 1,
      projectionFactor: SHEET_DETENTS.projectionFactor,
      projectionMinTravel: SHEET_DETENTS.projectionMinTravel,
      stepPerFling: true,
      flickVelocity: 0,
      flickMinTravel: 0,
      rubberDimension: sheetHeight,
      rubberCoefficient: SHEET_MOTION.rubberBand,
      spring: sheetSpring.physics,
    }),
    [sheetHeight, sheetSpring.physics],
  );
  const nativeEdges = React.useMemo(
    () => ({
      before: lift,
      after: canSwipe ? DRAG_SNAP_FREE : DRAG_SNAP_UNBOUNDED,
      dismissBefore: Number.NaN,
      dismissAfter: dismissOffset(offsets, sheetHeight),
    }),
    [lift, canSwipe, offsets, sheetHeight],
  );
  // The platform's events come as one object each (principle 9: `onSnap({index, isChosen})`, `onDragStateChange({state})`).
  const onNativeSnap = React.useCallback(
    ({index, isChosen}: {index: number; isChosen: boolean}) => {
      // A drag that lands on another stop: the select haptic and onDetentChange, as the drawn release does.
      if (isChosen) {
        raisedFrom.current = null;
      }
      if (isChosen && index !== live.current.stop) {
        hapticsRef.current.select();
        live.current.onDetentChange?.(index);
      }
      // A snap the person did not choose ends a command this sheet sent, so the stop it asked for stands: a stale one
      // (a command clamped against detents the next props replace) never overrides a pending detentIndex.
      if (isChosen) {
        live.current.stop = index;
        setStop(index);
      }
      // The snap ends a drag (chosen) or a command's settle (not chosen): a keyboard change that waited applies now.
      awaitingNativeSnap.current = false;
      setNativeSnapTick(tick => tick + 1);
      notifySettled();
    },
    [notifySettled],
  );
  const onNativeDragState = React.useCallback(({state}: {state: string}) => {
    if (state === 'dragging') {
      awaitingNativeSnap.current = true;
    }
    if (state === 'idle') {
      // The end of a pan with no snap (content scroll, dismiss): end the wait once any queued snap has been handled.
      if (idleTimer.current !== null) {
        clearTimeout(idleTimer.current);
      }
      idleTimer.current = setTimeout(() => {
        idleTimer.current = null;
        if (!awaitingNativeSnap.current) {
          return;
        }
        awaitingNativeSnap.current = false;
        setNativeSnapTick(tick => tick + 1);
      }, 0);
    }
    setNativeSettling(state === 'settling');
    setDragging(state === 'dragging');
  }, []);
  const onNativeDismiss = React.useCallback(() => {
    awaitingNativeSnap.current = false;
    setNativeSettling(false);
    live.current.requestClose();
  }, []);
  const onNativeAttempt = React.useCallback(
    () => live.current.onDismissAttempt?.({reason: 'swipe'}),
    [],
  );
  // The grab bar's stops for screen readers (the shared drag-snap accessibility: adjustable, "<n> of <m>").
  const stopsAccessibility = useDragSnapAccessibility({
    count: offsets.length,
    index: currentStop,
    stopName: index =>
      formatMessage(strings.positionOf, {
        index: formatNumber(strings, offsets.length - index),
        count: formatNumber(strings, offsets.length),
      }),
    onMove: index => settleTo(index, 0, true),
  });

  const base = baseTargetProps(
    carryInspect(inspected, {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    }),
  );
  live.current = {
    offsets,
    sheetHeight,
    canSwipe,
    canDragBody,
    requestClose,
    reduced,
    stop: currentStop,
    lift,
    onDetentChange,
    onDismissAttempt,
    isModal: hasScrim,
    windowHeight: window.height,
  };
  const sizeStyle = height === 'hug' ? {maxHeight: budget} : {height: budget};
  const contentPadding =
    padding !== undefined
      ? {padding: spaceValue(a, padding)}
      : styles.body.padding;
  // Close: an `info` sheet always has one in the tree (the swipe and the scrim tap are gestures assistive technology
  // cannot aim); a `form` sheet (escape and back close it; its content has Cancel) while a screen reader runs; a
  // `required` sheet never. Drawn for touch per internal/close (a header-less info sheet unless hasCloseButton={false});
  // elsewhere a 1 × 1 clipped element drawn only while a screen reader runs.
  // `closeButton="own"`: the header or content has its own Close; a second one would be read twice (rules R19).
  let closeMode = closeButton;
  closeMode ??= 'auto';
  const hasClose =
    closeMode !== 'own' &&
    (purpose === 'info' || (purpose === 'form' && isScreenReader));
  let drawsOwnClose: boolean | undefined = closeMode !== 'hidden';
  const isCloseDrawn =
    isScreenReader || drawsCloseButton(purpose, header, drawsOwnClose);
  // Concentric with the panel's top corner (internal/closeButton), at least `space.s4` from its edges: iOS's measured
  // inset at the large detent, for a theme whose `radius.page` is smaller than UIKit's corner.
  const closeSize = useSheetCloseSize();
  const closeInset = concentricInset(
    a.tokens.radius.page,
    a.tokens.space.s4,
    closeSize,
  );
  const hasName = label !== undefined && label !== '';
  // iOS: the heading is an element over the handle strip (below); Android: the panel's label (SurfaceName container).
  // Not when the content draws its own visible title (a bottom-sheet DropdownMenu): one heading, not the same words twice.
  const ownsTitle = React.useContext(SheetOwnTitleContext);
  const isIOSHeading =
    hasName && !ownsTitle && Platform.select({ios: true, default: false});

  const hasFooter = footer !== undefined && footer !== null && footer !== false;
  // The keyboard's overlap with the panel's bottom at the sheet's settled place: the panel's bottom sits `bottomRest`
  // above the window's bottom (the bars it rests on; no keyboard lift for a footer sheet) and its current stop's offset
  // below that, so overlap = keyboard − (bottomRest − offset). From the stop being settled to (set at the release, before
  // the snap ends) and the keyboard (`footerKeyboard`: the dock's scheduled IME on Android with the dock, else the shared
  // frame), never from a measurement of a moving panel.
  const footerOverlap =
    footerKeyboard > 0
      ? Math.max(0, footerKeyboard - bottomRest + (offsets[currentStop] ?? 0))
      : 0;
  const footerOverlapMode = React.useMemo(
    () => ({overlap: footerOverlap}),
    [footerOverlap],
  );
  // The part of the panel below what shows at the SETTLED stop: a lower stop moves the whole panel (its full height laid
  // out) down by its offset, so the panel's last `stopInset` points sit below the window's bottom (or the bars it rests
  // on). The footer and the scroll body's end pad by it so they lay out in what shows, as the fixed body does. From the
  // settled stop only (one relayout per stop change, never per drag frame: the motion stays native). While a keyboard
  // overlap pads the footer, that overlap already counts the stop's offset (footerOverlap above), so it is not added.
  // A `hug` sheet pads only while its content fills the height budget (measured at the cap): below it, its height is its
  // content's, so a padding would grow the panel, the stop's offset with it, and the padding again, without end.
  const isHugBelowCap = height === 'hug' && measured < budget - 0.5;
  const stopInset = isHugBelowCap ? 0 : Math.max(0, offsets[currentStop] ?? 0);
  const footerStopInset = footerOverlap > 0 ? 0 : stopInset;
  // The body's bottom inset: the window's (the home indicator, the navigation bar) at rest; none while a lifted panel ends
  // on the keyboard; with the native lift (above) the part of the panel the settled IME covers (its height less the
  // lift laid out) — the window's inset again for a sheet with the room to rise by the whole IME, so nothing re-lays out.
  const bodyBottomInset = liftsNatively
    ? dockedLift > 0
      ? dockedLift - keyboardLift
      : insets.bottom
    : keyboardLift > 0 || hasFooter || restsOnChrome
      ? 0
      : insets.bottom;
  // With the native lift the body pads the window's bottom inset itself (bodyBottomInset), as the drawn sheet's route
  // content assumes (navigation's DRAWN_SHEET: never that inset twice): a KeyboardAccessoryView inside rests on that
  // padding, not a second navigation bar above it. (It did: the Chat New message composer rested 84 px above the
  // navigation bar, and kept that bar while the sheet rose, landing 63 px lower at the dock's settled report.)
  // Always provided, never inherited: React context crosses a nested sheet's window, so a sheet presented from inside
  // a natively lifted sheet's body (the Tokenizer's sheet in the Chat New message route) would otherwise take the outer
  // body's padding as its own and rest its accessories flush on the navigation bar.
  // With the native lift the body's keyboard overlap is known: 0. The panel rests on the IME (the lift dock holds its
  // bottom `liftUnder` below the IME's top on every frame, and the body pads exactly that), so an accessory in the body
  // takes no padding from its own dock's reports, which measure the dock's window place at the IME's end — with the
  // panel dragged down by a finger at that instant the overlap counted the drag, and the panel's spring back (a
  // translation, no layout) sent no new report, leaving the composer parked 60–118 px above the IME (Social
  // Comments). A body that does not lift natively never inherits that 0 from an enclosing lifted body across its own
  // window (a nested sheet): it measures, as outside any sheet.
  const bodyOverlapMode: KeyboardOverlapMode = liftsNatively
    ? LIFTED_BODY_OVERLAP
    : inheritedOverlapMode === LIFTED_BODY_OVERLAP
      ? 'measure'
      : inheritedOverlapMode;
  const bodyChildren = (
    <KeyboardOverlapModeProvider mode={bodyOverlapMode}>
      <AccessoryRestsOnSurfaceContext.Provider value={liftsNatively}>
        {children}
      </AccessoryRestsOnSurfaceContext.Provider>
    </KeyboardOverlapModeProvider>
  );
  const content = (
    <AnchorSettleContext.Provider value={anchorSettle.source}>
      <OverMaterialContext.Provider value>
        <SurfaceContent
          inset={padding ?? DIALOG_CONTAINER_INSET}
          surface={styles.panel.cover.backgroundColor}>
          {hasName && Platform.select({ios: false, default: true}) ? (
            <SurfaceName
              label={label}
              androidExposure="container"
              isHeading
              nameRef={nameNode}
              testID={id !== undefined ? `${id}-name` : undefined}
            />
          ) : null}
          {hasClose ? (
            <SheetCloseButton
              onPress={requestClose}
              inset={closeInset}
              isDrawn={isCloseDrawn}
              reportNode={reportClose}
              {...(id !== undefined ? {testID: `${id}-close`} : null)}
            />
          ) : null}
          {hasClose && isCloseDrawn ? (
            <View
              style={{
                height: closeClearance(
                  closeInset,
                  styles.handle.strip.height,
                  padding !== undefined
                    ? spaceValue(a, padding)
                    : a.tokens.space.s4,
                  closeSize,
                ),
              }}
            />
          ) : null}
          {header !== undefined && header !== null ? (
            <View
              style={
                padding !== undefined
                  ? {
                      paddingHorizontal: spaceValue(a, padding),
                      paddingTop: spaceValue(a, padding),
                    }
                  : styles.body.header
              }
              {...(id !== undefined ? {testID: `${id}-header`} : null)}>
              {header}
            </View>
          ) : null}
          {bodyLayout === 'fixed' ? (
            // A body that scrolls nothing itself: the content (a modal route) fills it and owns its scrolling. Its bottom
            // follows the settled stop (the panel's part below the window's bottom, or below the keyboard's top, at a lower
            // stop) so the content lays out in what shows, as in a native sheet at that detent. That padding follows the
            // SETTLED stop only (one relayout per stop change, never per drag frame). For `capped` and `tall` sheets only:
            // a `hug` sheet measures its content, which a fixed body filling the panel does not give (modal routes never hug).
            <View
              style={[
                styles.body.fill,
                contentPadding,
                {
                  paddingBottom:
                    (padding !== undefined
                      ? spaceValue(a, padding)
                      : a.tokens.space.s4) +
                    bodyBottomInset +
                    stopInset,
                },
              ]}
              collapsable={false}
              {...(id !== undefined ? {testID: `${id}-body`} : null)}>
              <SheetOwnTitleContext.Provider value={false}>
                <SheetTitleReportContext.Provider
                  value={ownsTitle ? reportTitle : null}>
                  {bodyChildren}
                </SheetTitleReportContext.Provider>
              </SheetOwnTitleContext.Provider>
            </View>
          ) : (
            <ScrollView
              ref={scrollRef}
              style={height === 'hug' ? styles.body.hug : styles.body.fill}
              // With the native drag the content scroll view stays on: the native view hands the drag to and from it.
              scrollEnabled={!drawnDrag || (!isDragging && !sheetOwnsBody)}
              nestedScrollEnabled={isNativeDrag}
              keyboardShouldPersistTaps="handled"
              bounces={!canDragBody}
              {...(drawnDrag ? drawnScroll : null)}
              onLayout={onScrollLayout}
              onContentSizeChange={onContentSizeChange}
              contentContainerStyle={[
                contentPadding,
                height !== 'hug' && styles.body.grow,
                {
                  paddingBottom:
                    (padding !== undefined
                      ? spaceValue(a, padding)
                      : a.tokens.space.s4) +
                    bodyBottomInset +
                    (hasFooter ? 0 : stopInset),
                },
              ]}>
              <SheetOwnTitleContext.Provider value={false}>
                <SheetTitleReportContext.Provider
                  value={ownsTitle ? reportTitle : null}>
                  {bodyChildren}
                </SheetTitleReportContext.Provider>
              </SheetOwnTitleContext.Provider>
            </ScrollView>
          )}
          {hasFooter && footerRidesKeyboard ? (
            // The footer is the sheet's own part, not screen chrome (no inset report). It rests above the home indicator
            // unless the sheet sits on the bottom bars, and pads by the keyboard's overlap with the panel's bottom while the
            // keyboard is up. The overlap is computed, not measured (footerOverlap below): the panel moves by native-driven
            // transforms, so a window measurement during the open slide or a detent snap would be stale.
            <ChromeInsetReportProvider report={null}>
              <KeyboardOverlapModeProvider mode={footerOverlapMode}>
                {/* The footer's dock rests above the window's bottom inset itself (nothing pads under it): an enclosing
                  lifted sheet's body (AccessoryRestsOnSurfaceContext, inherited through React context when this sheet
                  is presented from inside it) is not this footer's surface. It put the Tokenizer sheet's Clear all a
                  navigation bar too low at rest (under the 3-button bar). */}
                <AccessoryRestsOnSurfaceContext.Provider value={false}>
                  <AccessorySurfaceDockContext.Provider
                    value={footerFollowsNatively ? footerSurfaceDock : null}>
                    <KeyboardAccessoryView
                      restsAboveSafeArea={!restsOnChrome}
                      {...(id !== undefined
                        ? {id: `${id}-footer-dock`}
                        : null)}>
                      <View
                        style={[
                          styles.body.footer,
                          {paddingBottom: a.tokens.space.s3 + footerStopInset},
                        ]}
                        {...(id !== undefined
                          ? {testID: `${id}-footer`}
                          : null)}>
                        <SheetFooterRow>{footer}</SheetFooterRow>
                      </View>
                    </KeyboardAccessoryView>
                  </AccessorySurfaceDockContext.Provider>
                </AccessoryRestsOnSurfaceContext.Provider>
              </KeyboardOverlapModeProvider>
            </ChromeInsetReportProvider>
          ) : hasFooter ? (
            <View
              style={[
                styles.body.footer,
                {
                  paddingBottom:
                    a.tokens.space.s3 +
                    (keyboardLift > 0 || restsOnChrome ? 0 : insets.bottom) +
                    stopInset,
                },
              ]}
              {...(id !== undefined ? {testID: `${id}-footer`} : null)}>
              <SheetFooterRow>{footer}</SheetFooterRow>
            </View>
          ) : null}
        </SurfaceContent>
      </OverMaterialContext.Provider>
    </AnchorSettleContext.Provider>
  );

  if (isHidden === true) {
    return open ? (
      <View {...base} style={[styles.panel.box, base.style]}>
        {content}
      </View>
    ) : null;
  }

  const enter = reduced
    ? 0
    : progress.interpolate({
        inputRange: [0, 1],
        outputRange: [window.height, 0],
      });
  // Reduce Motion: no slide, the panel fades with the presence progress instead.
  const motionStyle = {
    opacity: reduced ? Animated.multiply(progress, fade) : fade,
    transform: [{translateY: Animated.add(Animated.add(enter, offset), align)}],
  };
  // The scrim thins onto a peek stop and out toward the dismiss line (core scrimOpacityForOffset).
  const scrimOpacity = Animated.multiply(
    progress,
    offset.interpolate({
      ...scrimInterpolation(offsets, sheetHeight),
      extrapolate: 'clamp',
    }),
  );
  const skirtReach = Math.max(budget, lift + 1);
  const skirtShift = offset.interpolate({
    inputRange: [-skirtReach, -lift, 0],
    outputRange: [0, skirtReach - lift, skirtReach - lift],
    extrapolate: 'clamp',
  });
  // On glass the opaque skirt would butt against the glass: it stays off (a lift past the top shows the page below).
  const skirt =
    sheetPaint === 'native' ? null : (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.panel.skirt,
          {
            height: skirtReach,
            opacity: skirtOpacity,
            transform: [{translateY: skirtShift}],
          },
        ]}
        {...(id !== undefined ? {testID: `${id}-skirt`} : null)}
      />
    );
  // The panel's grab bar, content and covered dim: inside the native drag view when the engine has one (it moves them),
  // else directly in the panel (the responder drag above moves the panel).
  const panelBody = (
    <>
      <OverlayBackdrop
        paint={showsGlass ? overlay : 'opaque'}
        corners={sheetCorners}
        {...(id !== undefined ? {testID: `${id}-material`} : null)}
      />
      {showsGlass ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            sheetCorners,
            styles.panel.cover,
            {opacity: opaqueCover},
          ]}
          {...(id !== undefined ? {testID: `${id}-opaque-cover`} : null)}
        />
      ) : null}
      <View
        {...(drawnDrag ? sheetHandlers.handle : null)}
        collapsable={false}
        style={styles.handle.strip}
        accessible={false}
        importantForAccessibility={
          isIOSHeading || hasDetents ? 'auto' : 'no-hide-descendants'
        }
        {...(id !== undefined ? {testID: `${id}-handle`} : null)}>
        {hasDetents ? null : <View style={styles.handle.bar} />}
        {isIOSHeading ? (
          <View
            ref={nameNode}
            accessible
            accessibilityRole="header"
            accessibilityLabel={label}
            pointerEvents="none"
            style={styles.handle.title}
            {...(id !== undefined ? {testID: `${id}-name`} : null)}
          />
        ) : null}
        {hasDetents ? (
          // With snap points the grab bar is the sheet's height control: screen readers step between stops with it.
          <View
            accessible
            {...stopsAccessibility}
            accessibilityActions={[...stopsAccessibility.accessibilityActions]}
            accessibilityLabel={strings.sheetHeight}
            style={styles.handle.adjust}
            {...(id !== undefined ? {testID: `${id}-height`} : null)}>
            <View style={styles.handle.bar} />
          </View>
        ) : null}
      </View>
      {content}
      {/* A covered sheet's dim, inside the panel so it moves with it (an exit, a drag). */}
      <Animated.View
        pointerEvents="none"
        style={[styles.recede.dim, {opacity: recede.dim}]}
        {...(id !== undefined ? {testID: `${id}-covered`} : null)}
      />
    </>
  );
  // iOS: drawn modal sheets go through the sheet host (internal/modalHost). Without sibling windows they share one window,
  // so only the top one is the modal accessibility view and the covered ones leave the accessibility tree; with sibling
  // windows each sheet has its own window (VoiceOver follows the top presentation) and none is hidden.
  const sharesWindow = Platform.select({ios: true, default: false});
  const oneWindow = sharesWindow && modalWindowView() === null;
  const panel = (
    <Animated.View
      {...base}
      role={purpose === 'required' ? 'alertdialog' : 'dialog'}
      accessibilityLabel={label}
      accessibilityViewIsModal={hasScrim && (depth === 0 || !oneWindow)}
      onLayout={event => {
        const measuredHeight = event.nativeEvent.layout.height;
        if (height === 'hug') {
          setMeasured(previous =>
            previous === measuredHeight ? previous : measuredHeight,
          );
        }
      }}
      {...(drawnDrag ? sheetHandlers.panel : null)}
      {...gestureOwner.touchProps}
      {...(onEscape ? {onAccessibilityEscape: onEscape} : null)}
      {...(isRetained ? {pointerEvents: 'none' as const} : null)}
      {...(isRetained || (oneWindow && hasScrim && depth > 0)
        ? {
            importantForAccessibility: 'no-hide-descendants' as const,
            accessibilityElementsHidden: true,
          }
        : null)}
      style={[
        styles.panel.box,
        sheetPaintStyle,
        sizeStyle,
        motionStyle,
        base.style,
      ]}>
      {NativeDrag !== null ? (
        <NativeDrag
          ref={nativeDrag}
          axis="vertical"
          detents={offsets}
          index={currentStop}
          vertical={nativeEdges}
          canDismiss={canSwipe}
          isReduceMotion={reduced}
          isEnabled={!isRetained}
          isRTL={a.isRTL}
          isScrollHandoff
          metrics={nativeMetrics}
          y={offset}
          onDragStateChange={onNativeDragState}
          onSnap={onNativeSnap}
          onDismiss={onNativeDismiss}
          onDismissAttempt={onNativeAttempt}
          style={
            height === 'hug' ? styles.panel.dragHug : styles.panel.dragFill
          }
          {...(id !== undefined ? {testID: `${id}-drag`} : null)}>
          {panelBody}
        </NativeDrag>
      ) : (
        panelBody
      )}
    </Animated.View>
  );

  if (!hasScrim) {
    return (
      <LayerSheet
        layerKey={key}
        presented={presented}
        layer={layer}
        skirt={skirt}
        sheetPanel={panel}
        placeFor={placeFor}
        isStale={isStale}
        onStale={rerender}
      />
    );
  }

  // The window hosts its own layers: a picker, menu or tooltip opened inside the sheet (a Typeahead's results, a
  // Selector's list) floats over the sheet. The app's LayerProvider is under this Modal's window, so its layers would
  // draw behind the sheet.
  // While open the window's layer is the topmost one: a toast raised on the page under the sheet shows in it.
  // Nothing in the window scrolls the page under the sheet (PageScrollCleared).
  // Android: the window root is at least the window's height. React Native's Android Modal lays its content out first at
  // the screen size less the status and navigation bars (Fabric's ModalHostView initial state,
  // getEncodedScreenSizeWithoutVerticalInsets, whatever statusBarTranslucent/navigationBarTranslucent say) and takes the
  // Dialog's full size one layout later; a panel anchored to that short root drew one frame the bars' height too high,
  // its bottom edge on the app's tab bar and the scrim short of the screen's bottom. With the floor,
  // the first frame is laid out in the full window; afterwards the root is the window and the floor changes nothing.
  const windowContent = (
    <PresentedLayerContext.Provider value={open}>
      <PageScrollCleared>
        <LayerProvider toast={sheetToast}>
          {/* The window root takes the VoiceOver escape the panel does not see: focus inside the window but outside the
            panel (a layer the sheet opened, its toast). Same action as the panel's escape. */}
          <View
            style={[
              styles.host.fill,
              !sharesWindow && {minHeight: window.height},
              !liftsNatively &&
                keyboardLift > 0 && {paddingBottom: keyboardLift},
            ]}
            {...(id !== undefined ? {testID: `${id}-modal`} : null)}
            {...(onEscape ? {onAccessibilityEscape: onEscape} : null)}>
            <Animated.View
              {...(id !== undefined ? {testID: `${id}-scrim`} : null)}
              style={[
                styles.scrim.box,
                paintsScrim ? styles.scrim.paint : null,
                {opacity: scrimOpacity},
              ]}
              accessible={false}
              importantForAccessibility="no"
              onStartShouldSetResponder={() => true}
              onResponderRelease={onScrim ?? NOTHING}
            />
            {liftsNatively ? (
              // The native lift (above): a keyboard dock filling the window over the scrim (which never moves), touch-through
              // where the panel is not, laid out with the settled lift. Its translation is its laid-out inset (`bottomInset`:
              // the lift plus the part under the IME) less where the IME's animated inset puts the panel (KeyboardDockMath:
              // max(`restingInset`, IME now)), so the panel's bottom stands `liftUnder` below the IME's top on every frame —
              // the body's bottom inset — and the translation is 0 once the lift laid out matches.
              <KeyboardDockView
                pointerEvents="box-none"
                bottomInset={keyboardLift + liftUnder}
                restingInset={liftUnder}
                onKeyboardDockChange={onLiftDockChange}
                style={[
                  StyleSheet.absoluteFill,
                  styles.host.lift,
                  {paddingBottom: keyboardLift},
                ]}
                {...(id !== undefined ? {testID: `${id}-lift`} : null)}>
                <Animated.View
                  style={recede.level}
                  pointerEvents="box-none"
                  {...(id !== undefined ? {testID: `${id}-level`} : null)}>
                  {skirt}
                  {panel}
                </Animated.View>
              </KeyboardDockView>
            ) : (
              <Animated.View
                style={recede.level}
                pointerEvents="box-none"
                {...(id !== undefined ? {testID: `${id}-level`} : null)}>
                {skirt}
                {panel}
              </Animated.View>
            )}
          </View>
        </LayerProvider>
      </PageScrollCleared>
    </PresentedLayerContext.Provider>
  );
  // iOS: every drawn modal sheet draws in one shared Modal (internal/modalHost): React Native's iOS Modal cannot present
  // over another sibling Modal, so a stacked or replacing sheet would never show. Android: a Modal (Dialog) per sheet.
  // `onRequestClose` is back (Android's hardware or system back): React Native's iOS Modal fires it only from a
  // sheet-style presentation's dismissal callbacks, which this transparent (over-full-screen) Modal never takes, so on
  // iOS it does not fire; the VoiceOver escape reaches the panel's and the window root's onAccessibilityEscape.
  if (sharesWindow) {
    return (
      <SharedSheetModal
        sheetKey={key}
        isPresented={presented}
        onRequestClose={onBack ?? NOTHING}
        onForcedClose={onWindowTakenAway}
        onWindowGone={dismissedReport.gone}>
        {/* The content renders at the host sheet's place in the tree: it keeps its own theme context (a sheet opened
            inside a nested AstryxProvider, Theme or MediaTheme draws in that theme, not the host's). Other contexts are
            the host's (internal/modalHost). */}
        <AstryxContext.Provider value={astryxContext}>
          <WindowInsetsRestore value={windowInsets}>
            {windowContent}
          </WindowInsetsRestore>
        </AstryxContext.Provider>
      </SharedSheetModal>
    );
  }
  return (
    <Modal
      visible={presented}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        if (keyboardOwnsBack()) {
          return;
        }
        (onBack ?? NOTHING)();
      }}>
      <WindowInsetsRestore value={windowInsets}>
        {windowContent}
      </WindowInsetsRestore>
    </Modal>
  );
}

/** A no-scrim sheet: floats in the LayerProvider (page interactive), or sits in place without one. */
type SheetPlace = (layerChrome: Insets4) => {
  bottom: number;
  maxHeight?: number;
};

function LayerSheet({
  layerKey,
  presented,
  layer,
  skirt,
  sheetPanel,
  placeFor,
  isStale,
  onStale,
}: {
  layerKey: string;
  presented: boolean;
  layer: ReturnType<typeof useLayerContext>;
  skirt: React.ReactElement | null;
  sheetPanel: React.ReactElement<{style?: StyleProp<ViewStyle>}>;
  placeFor: SheetPlace;
  isStale: () => boolean;
  onStale: () => void;
}): React.JSX.Element | null {
  const styles = useBottomSheetStyles();
  React.useEffect(() => {
    if (!layer) {
      return;
    }
    if (presented) {
      // Sized for bars that have changed since this render (a screen reported in this commit): render again first.
      if (isStale()) {
        onStale();
        return;
      }
      layer.present(layerKey, () => (
        <ClearedSheet
          skirt={skirt}
          sheetPanel={sheetPanel}
          placeFor={placeFor}
        />
      ));
    } else {
      layer.dismiss(layerKey);
    }
  });
  React.useEffect(() => () => layer?.dismiss(layerKey), [layer, layerKey]);
  if (layer) {
    return null;
  }
  return presented ? (
    <View style={styles.host.inPlace}>
      {skirt}
      {sheetPanel}
    </View>
  ) : null;
}

/**
 * The no-scrim sheet's place in the layer host (item 4: no drawn layer above a native bar): its bottom
 * edge at the sheet's rest (DrawnBottomSheet `restFor`: the keyboard while it is up, else the top of the app's bottom
 * bar on iOS, else the host's bottom edge under the safe area), applied here to the LayerProvider's bars as
 * they stand when the holder renders, so bars that change while the sheet is open move it in the same commit (the
 * provider re-renders its layers for the report). The sheet's height budget and padding are computed for the same
 * rest, so a tall sheet stays below the top bar and carries no home-indicator band while it rests on a bar.
 */
function ClearedSheet({
  skirt,
  sheetPanel,
  placeFor,
}: {
  skirt: React.ReactElement | null;
  sheetPanel: React.ReactElement<{style?: StyleProp<ViewStyle>}>;
  placeFor: SheetPlace;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  const {bottom, maxHeight} = placeFor(useLayerChrome().current());
  const panel =
    maxHeight === undefined
      ? sheetPanel
      : React.cloneElement(sheetPanel, {
          style: [sheetPanel.props.style, {maxHeight}],
        });
  const frame = useLayerFrame();
  const [placed, setPlaced] = React.useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  useNativeBarWarning('BottomSheet (no scrim)', placed, frame);
  const onLayout = (event: LayoutChangeEvent) => {
    const {x, y, width, height} = event.nativeEvent.layout;
    setPlaced(previous =>
      previous &&
      previous.x === x &&
      previous.y === y &&
      previous.width === width &&
      previous.height === height
        ? previous
        : {x, y, width, height},
    );
  };
  return (
    <View
      style={[styles.host.layer, bottom > 0 && {bottom}]}
      pointerEvents="box-none"
      onLayout={onLayout}
      testID="astryx-layer-sheet">
      {skirt}
      {panel}
    </View>
  );
}

/**
 * A covered sheet's recede (core): the level springs to the sheet's depth (0 on top, 1 the nearest covered sheet, 2
 * every deeper one) on the settle spring, so it moves back as the sheet above rises and forward as it leaves. The
 * level scales and lifts (SHEET_STACK) and its panel dims; under Reduce Motion it only dims, at once.
 */
function useRecede(
  depth: number,
  reduced: boolean,
): {level: object; dim: Animated.AnimatedInterpolation<number>} {
  const a = useAstryx();
  const recedeSpring = useSpring(SHEET_MOTION.spring);
  const step = Math.min(depth, SHEET_STACK.scale.length - 1);
  const value = useAnimatedValue(step);
  React.useEffect(
    () => {
      value.stopAnimation();
      if (reduced) {
        value.setValue(step);
      }
      // A stack step (0…2), so unitless rest thresholds: it eases the whole way instead of ending half a step short.
      else {
        Animated.spring(value, {
          toValue: step,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
          ...recedeSpring.config({rest: SPRING_REST_UNITLESS}),
        }).start();
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- the spring is read when the step changes
    [step, reduced, value],
  );
  return React.useMemo(() => {
    const inputRange = SHEET_STACK.scale.map((_, index) => index);
    const level = reduced
      ? {}
      : {
          transform: [
            {
              translateY: value.interpolate({
                inputRange,
                outputRange: SHEET_STACK.lift.map(
                  token => -a.tokens.space[token],
                ),
                extrapolate: 'clamp',
              }),
            },
            {
              scale: value.interpolate({
                inputRange,
                outputRange: [...SHEET_STACK.scale],
                extrapolate: 'clamp',
              }),
            },
          ],
        };
    const dim = value.interpolate({
      inputRange,
      outputRange: SHEET_STACK.scale.map((_, index) =>
        index === 0 ? 0 : SHEET_STACK.coveredDim,
      ),
      extrapolate: 'clamp',
    });
    return {level, dim};
  }, [a.tokens.space, reduced, value]);
}
