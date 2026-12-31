// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ModalWindow — the window a modal drawn surface (Dialog, AlertDialog, CommandPalette, the modal Drawer) opens in. Not
 * exported from the package.
 * @input isPresented, animation (fade | slide | none), onRequestClose (Android back, the VoiceOver escape the content
 *   does not handle; undefined: the surface cannot be closed that way), testID, children (the scrim and the panel)
 * @output iOS with a presentation host that builds `overFullScreen` (a PresentationHostProvider, the platform
 *   package's host, revision 2+): the children in the host's over-full-screen presentation — a UIKit-presented clear
 *   container above everything, both bars included, stacked with the library's native sheets through the host's one
 *   queue (it presents from the topmost presented controller, so a dialog opened while a sheet is up comes on top; an
 *   RN `Modal` presents from the controller that holds it in the page, which UIKit refuses while that controller
 *   presents something else). Otherwise (Android, no host, an older binary, Jest without a host): an RN `Modal`,
 *   `transparent`, drawn under the status and navigation bars.
 * Touches: React Native's `Modal` makes its host view take every touch nothing inside claims on start (its
 *   `onStartShouldSetResponder` is always true, Libraries/Modal/Modal.js), so move negotiation then starts at that host
 *   and never asks the views inside: a view that claims a touch on its first moves (a map's pan and pinch, a draggable
 *   card: `onMoveShouldSetResponderCapture`) never gets it. A dialog's own scrim and panel claim their touches anyway.
 *   `claimsTouches={false}` (a full-screen modal route, which is a screen) opens the same Android window through React
 *   Native's Modal host view directly, without that claim (WindowWithoutClaim): the route's touches negotiate as on any
 *   screen, as they do on iOS inside the presentation host. Known gap there against React Native's Modal wrapper: no
 *   development inspector container (as the native modal host's window, platform/src/modal).
 * Animation: `fade` cross-dissolves, `slide` is the platform's slide up (Reduce Motion: a fade, as UIKit's own
 *   surfaces do), `none` draws nothing of its own (a surface that animates its scrim and panel itself). The dismissal
 *   mirrors it; through the host the window stays mounted until it reports it left, so the fade-out keeps its content.
 *   A presentation the host reports it could not make (`onError`) leaves no invisible window. On iOS the window is
 *   asked of the host again a little later (HOST_RETRIES times, HOST_RETRY_MS apart): iOS never falls back to React
 *   Native's Modal, whose window can outlive its owner (the library's own hosts guard that; React Native's does not).
 *   When the last try fails too, the opening ends loudly, never silently: the failure is logged in every build
 *   (console.error with the host's message), the window reports itself gone once (`onDismissed`), and the owner is
 *   asked to close (`onRequestClose`, so its isOpen goes back to false; a surface that cannot be closed that way stays
 *   open with nothing shown, and its owner still hears onDismissed). Elsewhere that opening falls back to the RN Modal,
 *   and the next opening tries the host again.
 * Inside the window, on both paths: insets with no app chrome (the window covers the bars, so a layer in it has none to
 *   clear), its own LayerProvider (a tooltip, toast or drawn menu opened in the surface floats over it, not in the page's
 *   layer host beneath; toasts keep the app's placement, its toast-only inset included), its own assertive announcement
 *   region on Android, its own sheet-window scope (a drawn sheet opened in the
 *   surface presents from it, above it, instead of joining a sheet window beneath the surface), and no scroll of the
 *   page beneath (PageScrollCleared).
 * Accessibility: the host marks the container modal for VoiceOver and gives focus back on dismissal; the RN `Modal`
 *   does both itself. The content's own `onAccessibilityEscape` comes first on either path.
 */
import React from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import type {HostComponent, ViewProps} from 'react-native';
import {useDismissedReport} from './dismissedReport';
import {SheetModalWindowScope} from '../BottomSheet/internal/modalHost';
import {AnnounceWindow, useLayerToastConfig} from '../Layer/internal/context';
import {LayerProvider} from '../Layer/LayerProvider';
import {PageScrollCleared} from './pageScrollCleared';
import {InsetsProvider, useInsets} from '../platform/insets';
import {ScrollContentBottomProvider} from '../platform/internal/scrollContentBottom';
import {
  selectPresentation,
  usePresentationHost,
} from '../platform/presentationHost';
import {isAndroid, isIOS} from '../platform/constants';
import type {PresentationAnimation} from '../../platform/src/index';
import {useMotion} from '../platform/useMotion';

export type ModalWindowAnimation = 'fade' | 'slide' | 'none';

export interface ModalWindowProps {
  isPresented: boolean;
  animation: ModalWindowAnimation;
  /** Android back and an unhandled VoiceOver escape; undefined when the surface cannot be closed that way. */
  onRequestClose: (() => void) | undefined;
  testID?: string;
  /**
   * The window is gone after `isPresented` turned false (or the host's own dismissal): the host's report, React Native's
   * iOS Modal `onDismiss`; on Android, as the Modal drops its dialog (React Native's Android Modal reports nothing).
   */
  onDismissed?: () => void;
  /**
   * Whether the window's root takes a touch nothing inside claims on start (default true, React Native's Modal). False:
   * on Android without the presentation host the window does not (WindowWithoutClaim), so a view inside that claims on
   * its first moves gets the touch — for a surface that is a screen (a full-screen modal route), not a dialog.
   */
  claimsTouches?: boolean;
  children: React.ReactNode;
}

/** React Native's Modal host view props that WindowWithoutClaim sends (the ones its Modal sends on Android). */
type ModalHostViewProps = ViewProps & {
  visible: boolean;
  transparent: boolean;
  animationType: ModalWindowAnimation;
  presentationStyle: 'overFullScreen';
  statusBarTranslucent: boolean;
  navigationBarTranslucent: boolean;
  hardwareAccelerated: boolean;
  onRequestClose: () => void;
};

/**
 * React Native's own Modal host view (the native view its Modal renders), read at first use. Not on the package's
 * public surface, so a deep import of the pinned version (its package exports `./Libraries/*`).
 */
let modalHostView: HostComponent<ModalHostViewProps> | null = null;
function nativeModalHostView(): HostComponent<ModalHostViewProps> {
  if (modalHostView === null) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const required =
      require('react-native/Libraries/Modal/RCTModalHostViewNativeComponent') as {
        default: HostComponent<ModalHostViewProps>;
      };
    modalHostView = required.default;
  }
  return modalHostView;
}

export type WindowWithoutClaimProps = {
  visible: boolean;
  animationType: ModalWindowAnimation;
  onRequestClose: () => void;
  testID?: string | undefined;
  children: React.ReactNode;
};

/**
 * Android: the window React Native's Modal opens (`transparent`, under translucent status and navigation bars, the same
 * native view and props), without the wrapper's start claim on its host view, so the touches inside negotiate as on a
 * screen. Like the Modal on Android, nothing renders while not visible (the dialog is dropped at once).
 */
export function WindowWithoutClaim({
  visible,
  animationType,
  onRequestClose,
  testID,
  children,
}: WindowWithoutClaimProps): React.JSX.Element | null {
  if (!visible) {
    return null;
  }
  const Host = nativeModalHostView();
  return (
    <Host
      visible
      transparent
      animationType={animationType}
      presentationStyle="overFullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      hardwareAccelerated={false}
      onRequestClose={onRequestClose}
      {...(testID !== undefined ? {testID} : null)}
      style={styles.host}>
      <View style={styles.container} collapsable={false}>
        {children}
      </View>
    </Host>
  );
}

const NOTHING = () => undefined;
/** iOS: how many times a window the host could not present is asked again, and how long after each failure (ms). */
const HOST_RETRIES = 3;
const HOST_RETRY_MS = 250;
const NO_CHROME = {top: 0, right: 0, bottom: 0, left: 0};

/** The host's animation for a window animation (Reduce Motion turns the slide into a fade). */
export function hostAnimation(
  animation: ModalWindowAnimation,
  isReduced: boolean,
): PresentationAnimation {
  if (animation === 'none') {
    return 'none';
  }
  if (animation === 'fade' || isReduced) {
    return 'fade';
  }
  return 'default';
}

export function ModalWindow({
  isPresented,
  animation,
  onRequestClose,
  testID,
  onDismissed,
  claimsTouches = true,
  children,
}: ModalWindowProps): React.JSX.Element | null {
  const host = usePresentationHost();
  const isNative =
    selectPresentation('auto', 'overFullScreen', host) === 'native';
  const motion = useMotion();
  const window = useWindowDimensions();
  const insets = useInsets();
  const appToast = useLayerToastConfig();
  // The app's whole toast placement (edge, how many, its toast-only inset), so a toast raised in the window sits where
  // the app's would.
  const {position, maxVisible} = appToast;
  const {
    top: insetTop,
    bottom: insetBottom,
    start: insetStart,
    end: insetEnd,
  } = appToast.inset;
  const toast = React.useMemo(
    () => ({
      position,
      maxVisible,
      inset: {
        top: insetTop,
        bottom: insetBottom,
        start: insetStart,
        end: insetEnd,
      },
    }),
    [position, maxVisible, insetTop, insetBottom, insetStart, insetEnd],
  );
  // Through the host the window stays until it reports it left (a fade-out keeps its content).
  const [isShown, setShown] = React.useState(isPresented);
  // The host reported it could not present this opening: it falls back to the RN Modal until the surface closes.
  const [hostFailed, setHostFailed] = React.useState(false);
  // iOS: the host could not present; the window waits to be asked again (`hostAttempt` remounts the host's view).
  const [hostWaiting, setHostWaiting] = React.useState(false);
  const [hostAttempt, setHostAttempt] = React.useState(0);
  const hostFailures = React.useRef(0);
  if (isPresented && !isShown && !hostFailed && !hostWaiting) {
    setShown(true);
  }
  if (!isPresented && hostFailed) {
    setHostFailed(false);
  }
  if (!isPresented) {
    hostFailures.current = 0;
  }
  const waitingNow = React.useRef(hostWaiting);
  waitingNow.current = hostWaiting;
  // iOS: the last try failed and the opening was settled (reported gone, close asked): its close reports nothing more.
  const gaveUp = React.useRef(false);
  // onDismissed, once per presentation after it has left (internal/dismissedReport). The presentation host: from its
  // onPresented to its gone report (a person's dismissal takes it away first). React Native's Modal: while `isPresented`;
  // iOS reports the window gone (onDismiss), Android's Modal reports nothing (gone as it drops its dialog).
  const dismissedReport = useDismissedReport(onDismissed);
  const viaHost = isNative && host !== null && !hostFailed;
  const presentedNow = React.useRef(isPresented);
  presentedNow.current = isPresented;
  const wasPresented = React.useRef(isPresented);
  // A layout effect: the leave is registered before the host's own report of the same commit.
  React.useLayoutEffect(() => {
    const was = wasPresented.current;
    wasPresented.current = isPresented;
    if (was === isPresented) {
      return;
    }
    if (viaHost) {
      if (!isPresented && waitingNow.current) {
        // Closed while waiting to be asked of the host again: no window ever went up, so it is gone now (reported once;
        // an opening the last try already settled was reported then).
        if (!gaveUp.current) {
          dismissedReport.presented();
          dismissedReport.leaving(true, false);
        }
        gaveUp.current = false;
        setHostWaiting(false);
      } else if (!isPresented) {
        dismissedReport.leaving(true, true);
      }
      return;
    }
    if (isPresented) {
      dismissedReport.presented();
    } else {
      dismissedReport.leaving(
        true,
        Platform.select({ios: true, default: false}) === true,
      );
    }
  }, [isPresented, viaHost, dismissedReport]);
  // React Native's Modal opened on mount: that presentation counts too.
  const mountedPresented = React.useRef(false);
  React.useEffect(
    () => {
      if (mountedPresented.current) {
        return;
      }
      mountedPresented.current = true;
      if (isPresented && !viaHost) {
        dismissedReport.presented();
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only
    [],
  );

  // The modal covers the screen's bars: its scroll content takes the window's bottom room, not the screen's.
  const content = (
    <AnnounceWindow>
      <InsetsProvider insets={insets} chrome={NO_CHROME}>
        <ScrollContentBottomProvider value={null}>
          <PageScrollCleared>
            <LayerProvider toast={toast}>
              <SheetModalWindowScope>{children}</SheetModalWindowScope>
            </LayerProvider>
          </PageScrollCleared>
        </ScrollContentBottomProvider>
      </InsetsProvider>
    </AnnounceWindow>
  );

  if (isNative && host !== null && !hostFailed) {
    if (!isPresented && !isShown) {
      return null;
    }
    if (hostWaiting) {
      return null;
    }
    const Host = host.component;
    return (
      <Host
        key={hostAttempt}
        kind="overFullScreen"
        isPresented={isPresented}
        isModal
        canDismiss={onRequestClose !== undefined}
        animation={hostAnimation(animation, motion.reduced)}
        estimatedSize={{width: window.width, height: window.height}}
        {...(testID !== undefined ? {testID: `${testID}-window`} : null)}
        onUserDismiss={() => {
          dismissedReport.takenAway();
          onRequestClose?.();
        }}
        onPresented={() => {
          dismissedReport.presented();
          // Closed before UIKit finished presenting it: it leaves at once (its gone report follows).
          if (!presentedNow.current) {
            dismissedReport.leaving(true, true);
          }
        }}
        onDismissed={() => {
          // A late report from the previous presentation after a quick reopen leaves the reopened window's host mounted.
          if (!presentedNow.current) {
            setShown(false);
          }
          dismissedReport.gone();
        }}
        // A presentation the host could not make leaves no invisible window behind (it would hold nothing on screen,
        // but its content would stay mounted): the window unmounts, and the development build says why.
        onError={failure => {
          setShown(false);
          if (isIOS()) {
            // Never React Native's Modal on iOS: ask the host again a little later, while the surface is still open.
            hostFailures.current += 1;
            const again = hostFailures.current <= HOST_RETRIES;
            setHostWaiting(true);
            if (again) {
              setTimeout(() => {
                if (!presentedNow.current) {
                  return;
                }
                setHostWaiting(false);
                setHostAttempt(n => n + 1);
              }, HOST_RETRY_MS);
            }
            if (again) {
              if (__DEV__) {
                console.warn(
                  `ModalWindow: the presentation host could not present (${failure.message}); asking it again.`,
                );
              }
              return;
            }
            // The last try failed: the opening ends here, loudly (every build), reported gone once, onRequestClose called.
            console.error(
              `ModalWindow: the presentation host could not present after ${HOST_RETRIES + 1} tries (${failure.message}); the surface is closed.`,
            );
            gaveUp.current = true;
            dismissedReport.presented();
            dismissedReport.leaving(true, false);
            onRequestClose?.();
            return;
          }
          setHostFailed(true);
          if (__DEV__) {
            console.warn(
              `ModalWindow: the presentation host could not present (${failure.message}); using the RN Modal for this opening.`,
            );
          }
        }}>
        {content}
      </Host>
    );
  }
  if (!claimsTouches && isAndroid()) {
    return (
      <WindowWithoutClaim
        visible={isPresented}
        animationType={animation}
        onRequestClose={onRequestClose ?? NOTHING}
        testID={testID}>
        {content}
      </WindowWithoutClaim>
    );
  }
  return (
    <Modal
      visible={isPresented}
      transparent
      animationType={animation}
      statusBarTranslucent
      navigationBarTranslucent
      // Android back: consumed when the surface cannot be closed that way (purpose="required"), so it never closes on its own.
      onRequestClose={onRequestClose ?? NOTHING}
      // iOS: React Native reports the window gone after its dismissal.
      onDismiss={dismissedReport.gone}>
      {content}
    </Modal>
  );
}

// React Native's Modal's own styles (Libraries/Modal/Modal.js): the host view placed absolutely (its native side sizes
// the window), the content filling it, transparent.
const styles = StyleSheet.create({
  host: {position: 'absolute'},
  container: {left: 0, top: 0, flex: 1, backgroundColor: 'transparent'},
});
