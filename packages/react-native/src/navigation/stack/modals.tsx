// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Modal routes (`presentation: 'modal' | 'formSheet' | 'fullScreenModal' | 'transparentModal'`) of a stack, presented
 * through the platform presentation host:
 * - A route the router removed stays presented with `isPresented: false` until the host reports `onDismissed` (its
 *   content stays during the dismissal, as stack screens do with `active: false`).
 * - A user dismissal (`onUserDismiss`: the sheet swiped away) is a native removal: the router removes the route without
 *   a veto. While the route prevents removal (`usePreventRemove`) the host gets `canDismiss: false`, so the swipe
 *   becomes `onDismissAttempt`, which asks the route (`onPrevented`).
 * - The presentation picks the host's kind (MODAL_KINDS), read once when the route first presents:
 *     `modal` → `pageSheet` (the system page sheet, swiped down to dismiss), `fullScreenModal` → `fullScreen` (no
 *     gesture), `transparentModal` → `overFullScreen` (the presenting screen stays drawn behind), `formSheet` → `sheet`
 *     (the detent sheet with the route's `sheetAllowedDetents`: each a fraction of the window height, the visible sheet
 *     height the native host takes; react-native-screens instead scales by its largest sheet height, so the same
 *     fraction opens a little taller here; the host's own `formSheet` kind is UIKit's form sheet, reached only through
 *     the presentation host directly).
 *   A host that does not build the kind (an older binary: the native host before revision 2) presents the route as a
 *   sheet at the large detent, with one development warning naming the revision it lacks.
 * - The VoiceOver escape on a presented route is the host's: it dismisses like the swipe when `canDismiss`, otherwise it
 *   is an `onDismissAttempt` (`escape`) — so under `usePreventRemove` the escape asks the route, as the back button does
 *   on a card. `gestureEnabled: false` turns off the swipe (`canDismiss` false): a resisted swipe (`swipe`) is ignored
 *   unless the route prevents removal, and the escape still goes back through the router. The drawn fallback does the
 *   same: its sheet holds escape, back and the scrim tap (purpose `form`, `required` while prevented) and reports how,
 *   and its swipe follows `canDismiss` as the native sheet's does: a swipe-dismissible route tracks the finger 1:1
 *   below its smallest stop and a release past the line pops it; a prevented or `gestureEnabled: false` route
 *   rubber-bands there and reports the attempt (ignored with `gestureEnabled: false`, asking the route while prevented),
 *   and a scrim tap is ignored on a `gestureEnabled: false` route while the escape and back still go back.
 * - `animation` passes to the host's `animation`: `none` → no animation (a route that draws its own entrance, such as a
 *   viewer growing from a grid cell), `fade` → a cross-dissolve, `default` and `slide_from_bottom` → the platform's
 *   slide up. The dismissal mirrors it; a swipe stays interactive. An older binary (before revision 2) always slides.
 * - `presentation`, `animation` and the other options read at presentation apply to a route's next presentation: a
 *   presented route keeps its kind and animation until it leaves.
 * - A natively presented route hosts its own layers (a LayerProvider inside its content, as a native BottomSheet does):
 *   the host presents it above the app's LayerProvider, so a popover, menu or toast raised inside it would otherwise
 *   draw behind it. While presented it is the topmost layer: a toast raised on the page under it shows in it. Its
 *   screens report their bars to that provider (a new focus chain, navigation/core/insets), never to the app's under it.
 * - A modal route's own `contentStyle` fills its sheet (a full-size view under the content, as a stack card's); with
 *   none the platform's sheet material shows (ModalPage).
 * - A presented route's content starts from the presentation's insets, not the presenting screen's (the route renders
 *   inside its presenter, whose status bar, navigation bar and tab bar it does not sit under): a sheet (page, form,
 *   detent) starts at top 0 with the window's sides and bottom (the drawn sheet: no bottom, it pads the home indicator
 *   itself); a full-screen presentation starts from the
 *   window's insets (no tab bar). Its screens' own bars add to that as usual (`presentedInsets`).
 * - Without a native host (Android, Jest, an app without it) the library's drawn BottomSheet presents the route; a
 *   removed route closes it and is dropped after the sheet's exit (a time bound: the drawn sheet reports no dismissal).
 *   The route renders in the sheet's fixed body (`bodyLayout="fixed"`): bounded to the sheet's settled visible height,
 *   with no ScrollView of the sheet's above it, so the route owns its scrolling as in the native sheet — a focused
 *   field's scroll-into-view (and the IME's) moves the route's own scroll view, never a pinned bar above it out of the
 *   sheet — and the keyboard lifts the panel.
 *   On Android a full-screen presentation (`fullScreenModal`, `transparentModal`) is a full-screen window instead
 *   (the library's ModalWindow, as a Dialog's: edge to edge, no grabber, no dimmed status bar, the window's insets), its
 *   back press reaching what is inside it first; `transparentModal` keeps the presenting screen drawn behind. Its window
 *   takes no touch itself (ModalWindow `claimsTouches={false}`): touches inside negotiate as on a screen, so a view that
 *   claims on its first moves (a map's pan and pinch) gets them. A sheet presentation stays the drawn sheet.
 * - Drawn sheets on iOS: where the platform's modal host provides sibling windows (`modalWindowView()`), each drawn
 *   modal route's sheet draws its own window at its own place, so two stacks' modal routes up at once (one tab's, then
 *   another tab's) each keep their own providers. Known gap only without it (an older binary; a namespaced runtime until the
 *   host is served there): the drawn sheets of one window scope share one window at the first presenter's place (React
 *   Native's iOS Modal refuses a sibling), so the second renders inside the FIRST route's providers. Development warns
 *   once when that happens between modal routes; an app's own drawn BottomSheet in one tab plus a modal route from
 *   another, or two NavigationRoots under one provider, share the window unwarned. Native iOS sheets (the presentation
 *   host) and Android (one window per sheet, in place) are correct.
 */
import React, {useEffect, useState} from 'react';
import {StyleSheet, View, useWindowDimensions} from 'react-native';
import {ModalWindow} from '../../internal/modalWindow';
import {WindowStatusBar} from '../../../platform/src/host';
import {useAstryx} from '../../theme/useAstryx';
import {hex} from '../chrome/color';
import {BottomSheetBody} from '../../BottomSheet/BottomSheet.shared';
import {SheetModalWindowScope} from '../../BottomSheet/internal/modalHost';
import {
  PresentedLayerContext,
  useLayerToastConfig,
} from '../../Layer/internal/context';
import type {ToastPosition} from '../../Layer/internal/context';
import {LayerProvider} from '../../Layer/LayerProvider';
import {isIOS, isPad} from '../../platform/constants';
import {BackRegistry} from '../../platform/backRegistry';
import {
  InsetsProvider,
  useChromeInsets,
  useInsets,
  useWindowInsetsSnapshot,
  ZERO_INSETS,
} from '../../platform/insets';
import type {Insets4} from '../../platform/insets';
import {usePresentationHost} from '../../platform/presentationHost';
import type {
  PresentationHost,
  PresentationKind,
} from '../../platform/presentationHost';
import type {PresentationAnimation} from '../../../platform/src/index';
import {AstryxPlatformInfo} from '../../../platform/src/platformInfo/platformInfo';
import {useChromeColorScheme} from '../chrome/colorScheme';
import {nativePop} from '../router/actions';
import type {Route} from '../router/types';
import {RootContext} from '../core/contexts';
import {ScreenInsetsProvider, useScreenWindowInsets} from '../core/insets';
import type {Descriptor} from '../core/types';
import type {NavigatorCore} from '../core/useNavigator';
import type {StackOptions} from './options';
import {modalWindowView} from '../../../platform/src/host';

/** The drawn sheet's exit, after which a removed modal route is unmounted. */
const DRAWN_EXIT_MS = 450;

/** The host kind each modal presentation asks for (`card` never presents). */
export const MODAL_KINDS: Readonly<
  Record<
    Exclude<NonNullable<StackOptions['presentation']>, 'card'>,
    PresentationKind
  >
> = {
  modal: 'pageSheet',
  fullScreenModal: 'fullScreen',
  transparentModal: 'overFullScreen',
  formSheet: 'sheet',
};

/** Which window edges a presented sheet's frame reaches (the window's inset applies only where it does). */
export type SheetReach = {
  readonly left: boolean;
  readonly right: boolean;
  readonly bottom: boolean;
};
/** An iPhone sheet at full width: it reaches the sides and the bottom. */
export const FULL_WIDTH_SHEET: SheetReach = {
  left: true,
  right: true,
  bottom: true,
};
/** A centred sheet (an iPad form sheet, a regular-width page sheet) or a floating one: clear of every window edge. */
export const CENTRED_SHEET: SheetReach = {
  left: false,
  right: false,
  bottom: false,
};
/**
 * The library's drawn sheet (no presentation host): full width, but it pads its own body by the window's bottom inset
 * (BottomSheet's body and footer), so the route's content takes no bottom inset — never the home indicator twice.
 */
export const DRAWN_SHEET: SheetReach = {left: true, right: true, bottom: false};

/**
 * The insets a presented route's content starts from: a full-screen presentation (`fullScreen`, `overFullScreen`)
 * covers the window, so the window's insets; any sheet starts below the window's top inset (its top edge is clear of
 * the status bar) and takes the window's side and bottom insets only on the edges it reaches (`reach`: a full-width
 * sheet reaches the sides and the bottom; a narrower one — an iPad form sheet, a floating sheet — none). Never the
 * presenter's (its bars are not over the route).
 */
export function presentedInsets(
  kind: PresentationKind,
  windowInsets: Insets4,
  reach: SheetReach = FULL_WIDTH_SHEET,
): Insets4 {
  if (kind === 'fullScreen' || kind === 'overFullScreen') {
    return windowInsets;
  }
  return {
    top: 0,
    right: reach.right ? windowInsets.right : 0,
    bottom: reach.bottom ? windowInsets.bottom : 0,
    left: reach.left ? windowInsets.left : 0,
  };
}

/** The native host's revision that builds the page and full-screen kinds. */
const KINDS_REVISION = 2;
const warnedKinds = new Set<string>();

/** The kind a route presents as on `host`: its presentation's kind when the host builds it, else the detent sheet. Pure apart from one warning. */
export function modalKind(
  presentation: StackOptions['presentation'],
  host: PresentationHost,
): PresentationKind {
  const wanted =
    presentation === undefined || presentation === 'card'
      ? 'sheet'
      : MODAL_KINDS[presentation];
  if (wanted === 'sheet' || host.supports(wanted)) {
    return wanted;
  }
  if (__DEV__ && !warnedKinds.has(wanted)) {
    warnedKinds.add(wanted);
    const revision = AstryxPlatformInfo.componentRevision(
      'AstryxPresentationHost',
    );
    console.warn(
      `Navigation: presentation '${String(presentation)}' presents as '${wanted}' from the native presentation host's revision ${KINDS_REVISION}; this binary's is ${revision ?? 'unknown'}, so the route presents as a sheet at the large detent. Rebuild the app with the current package.`,
    );
  }
  return 'sheet';
}

/** The host animation for a modal route's `animation` (`default` and `slide_from_bottom` are the platform's slide up). */
export function modalAnimation(
  animation: StackOptions['animation'],
): PresentationAnimation {
  return animation === 'none'
    ? 'none'
    : animation === 'fade'
      ? 'fade'
      : 'default';
}

/** `presenterKey`: the card that presented it (recorded at first presentation; it renders there until gone). */
export type ModalEntry = {
  route: Route;
  descriptor: Descriptor<StackOptions>;
  presented: boolean;
  presenterKey?: string | undefined;
};

/** Current modal routes plus removed ones still leaving, in their previous order. Pure. */
export function mergeModals(
  previous: readonly ModalEntry[],
  current: readonly ModalEntry[],
): ModalEntry[] {
  const keys = new Set(current.map(entry => entry.route.key));
  const leaving = previous
    .filter(entry => !keys.has(entry.route.key))
    .map(entry => ({...entry, presented: false}));
  return [...current, ...leaving];
}

type Props = {
  entries: readonly ModalEntry[];
  navigatorKey: string;
  isPrevented: (routeKey: string) => boolean;
  dispatch: NavigatorCore<StackOptions>['dispatch'];
  /** The host reported (or the drawn sheet's exit elapsed): unmount this leaving route. */
  onGone: (routeKey: string) => void;
};

/** Whether a route without a native host presents as a full-screen window (Android) rather than the drawn sheet. */
export function presentsDrawnFullScreen(
  presentation: StackOptions['presentation'],
  ios: boolean,
): boolean {
  return (
    !ios &&
    (presentation === 'fullScreenModal' || presentation === 'transparentModal')
  );
}

export function ModalRoutes({
  entries,
  navigatorKey,
  isPrevented,
  dispatch,
  onGone,
}: Props): React.JSX.Element {
  const host = usePresentationHost();
  const native = host !== null && host.supports('sheet');
  return (
    <>
      {entries.map(entry =>
        native ? (
          <NativeModal
            key={entry.route.key}
            entry={entry}
            host={host}
            prevented={isPrevented(entry.route.key)}
            navigatorKey={navigatorKey}
            dispatch={dispatch}
            onGone={onGone}
          />
        ) : presentsDrawnFullScreen(
            entry.descriptor.options.presentation,
            isIOS(),
          ) ? (
          <DrawnFullScreenModal
            key={entry.route.key}
            entry={entry}
            prevented={isPrevented(entry.route.key)}
            navigatorKey={navigatorKey}
            dispatch={dispatch}
            onGone={onGone}
          />
        ) : (
          <DrawnModal
            key={entry.route.key}
            entry={entry}
            prevented={isPrevented(entry.route.key)}
            navigatorKey={navigatorKey}
            dispatch={dispatch}
            onGone={onGone}
          />
        ),
      )}
    </>
  );
}

type OneProps = {
  entry: ModalEntry;
  prevented: boolean;
  navigatorKey: string;
  dispatch: Props['dispatch'];
  onGone: Props['onGone'];
};

function NativeModal({
  entry,
  host,
  prevented,
  navigatorKey,
  dispatch,
  onGone,
}: OneProps & {host: NonNullable<ReturnType<typeof usePresentationHost>>}) {
  const {route, descriptor, presented} = entry;
  const options = descriptor.options;
  const own = descriptor.ownOptions ?? options;
  const colorScheme = useChromeColorScheme();
  const {width, height} = useWindowDimensions();
  // The route's own layers place a toast where the app's provider would (edge, how many), as a native sheet's do.
  const appToast = useLayerToastConfig();
  const modalToast = React.useMemo(
    () => ({position: appToast.position, maxVisible: appToast.maxVisible}),
    [appToast.position, appToast.maxVisible],
  );
  // The window's safe area (the presenter's own insets and padding are not the route's).
  const windowInsets = usePresentationWindowInsets();
  const Host = host.component;
  // Read once, at the first presentation: UIKit fixes a presentation's style, so later option changes don't move it.
  const [kind] = useState(() => modalKind(options.presentation, host));
  const [animation] = useState(() => modalAnimation(options.animation));
  // The presented sheet's width, measured here until the presentation host reports one (an iPad form or page sheet is
  // narrower than the window): useContentWidth() inside it starts from this.
  const [contentWidth, setContentWidth] = useState<number | undefined>(
    undefined,
  );
  // The window edges the presented content reaches. A sheet is anchored to the window's bottom and sides unless it is
  // narrower than the window (an iPad form sheet or regular-width page sheet, centred; an iOS 26 sheet floating at a
  // partial detent), which keeps clear of every edge. Read from the content's laid-out width, which needs no window
  // coordinates (a measure inside a presented sheet can come back sheet-local); before the first layout, iPad or not.
  const reach: SheetReach =
    contentWidth !== undefined
      ? contentWidth >= width - 0.5
        ? FULL_WIDTH_SHEET
        : CENTRED_SHEET
      : isPad()
        ? CENTRED_SHEET
        : FULL_WIDTH_SHEET;
  const detents =
    options.presentation === 'formSheet' && options.sheetAllowedDetents?.length
      ? [...options.sheetAllowedDetents].sort((x, y) => y - x)
      : [1];
  const heights = detents.map(fraction => Math.round(fraction * height));
  // The initial detent counts from the smallest stop (the option's order); the host's heights are tallest first.
  const ascending = [...detents].reverse();
  const initial =
    ascending[options.sheetInitialDetentIndex ?? 0] ?? detents[0]!;
  return (
    <Host
      kind={kind}
      animation={animation}
      // The route's own status bar (a full-screen viewer hiding it): the presentation answers it (native host revision 3).
      // Only what the route set itself (its group, its options, setOptions), never the navigator's screenOptions: a theme default
      // stamped on every route would read as a request, and the host would answer it for the whole presentation over the
      // shown screen's own (B57's over-media status bar).
      {...(own.statusBarHidden !== undefined
        ? {statusBarHidden: own.statusBarHidden}
        : null)}
      {...(own.statusBarStyle !== undefined
        ? {statusBarStyle: own.statusBarStyle}
        : null)}
      isPresented={presented}
      isModal
      canDismiss={!prevented && options.gestureEnabled !== false}
      {...(kind === 'sheet'
        ? {
            sheet: {
              tallest: 'large',
              heights,
              fitHeight: 0,
              selectedIndex: Math.max(0, detents.indexOf(initial)),
              ...(options.sheetGrabberVisible !== undefined
                ? {hasGrabber: options.sheetGrabberVisible}
                : null),
              ...(options.sheetCornerRadius !== undefined
                ? {cornerRadius: options.sheetCornerRadius}
                : null),
            },
          }
        : null)}
      colorScheme={colorScheme === 'unspecified' ? 'system' : colorScheme}
      estimatedSize={{width, height}}
      onUserDismiss={() => dispatch(nativePop([route.key], navigatorKey))}
      onDismissAttempt={({reason}) => {
        // A swipe the host resisted only because the swipe is off (`gestureEnabled: false`) is not a request to leave.
        if (reason !== 'escape' && !prevented) {
          return;
        }
        dispatch({type: 'GO_BACK', source: route.key});
      }}
      onDismissed={() => {
        if (!presented) {
          onGone(route.key);
        }
      }}>
      <View
        testID={`astryx-modal-content:${route.key}`}
        style={styles.modalContent}
        collapsable={false}
        onLayout={event => {
          const measured = event.nativeEvent.layout.width;
          setContentWidth(previous =>
            previous === measured ? previous : measured,
          );
        }}>
        <PresentedScreenInsets
          kind={kind}
          windowInsets={windowInsets}
          width={contentWidth}
          reach={reach}>
          <ModalLayers toast={modalToast} presented={presented}>
            <ModalPage routeKey={route.key} contentStyle={own.contentStyle}>
              {descriptor.render()}
            </ModalPage>
          </ModalLayers>
        </PresentedScreenInsets>
      </View>
    </Host>
  );
}

/**
 * The window's safe area a presented route starts from: the screens' window insets from the root (app-fed through
 * InsetsProvider), and the platform's measured safe area where the root has one (an app that feeds no insets still has
 * the window's home indicator and status bar), the larger per edge. Never the presenter's padded or barred insets.
 */
function usePresentationWindowInsets(): Insets4 {
  const fed = useScreenWindowInsets();
  const measured = useWindowInsetsSnapshot().safeArea;
  return React.useMemo<Insets4>(
    () =>
      measured
        ? {
            top: Math.max(fed.top, measured.top),
            right: Math.max(fed.right, measured.right),
            bottom: Math.max(fed.bottom, measured.bottom),
            left: Math.max(fed.left, measured.left),
          }
        : fed,
    [fed, measured],
  );
}

/**
 * A presented route's screen insets: the presentation's (`presentedInsets`), with no native bar of the presenter's
 * carried in (`nativeBars` from that base: 0 beyond the window). Unfocused for the page: its screens report their bars
 * only to a LayerProvider inside the route (navigation/core/insets).
 */
function PresentedScreenInsets({
  kind,
  windowInsets,
  width,
  reach = FULL_WIDTH_SHEET,
  children,
}: {
  kind: PresentationKind;
  windowInsets: Insets4;
  width?: number | undefined;
  reach?: SheetReach;
  children: React.ReactNode;
}) {
  const base = React.useMemo(
    () => presentedInsets(kind, windowInsets, reach),
    [kind, windowInsets, reach],
  );
  return (
    <ScreenInsetsProvider
      isFocused={false}
      isPresented
      base={base}
      nativeBars
      width={width}>
      {children}
    </ScreenInsetsProvider>
  );
}

/**
 * A natively presented route's own layers. The chrome the page under it reports (its bars, its drawn chrome) is covered
 * by the presentation, so the layers start with none — the route's own screens report theirs (navigation/core/insets);
 * the content still reads the insets and chrome it read before. While presented it is the topmost layer.
 */
function ModalLayers({
  toast,
  presented,
  children,
}: {
  toast: {position: ToastPosition; maxVisible: number};
  presented: boolean;
  children: React.ReactNode;
}) {
  const insets = useInsets();
  const chrome = useChromeInsets();
  return (
    <PresentedLayerContext.Provider value={presented}>
      <InsetsProvider insets={insets} chrome={ZERO_INSETS}>
        <LayerProvider toast={toast}>
          <InsetsProvider insets={insets} chrome={chrome}>
            {children}
          </InsetsProvider>
        </LayerProvider>
      </InsetsProvider>
    </PresentedLayerContext.Provider>
  );
}

/** The drawn modal routes presented in one sheet window scope: route key → its stack's key. */
type DrawnRoutes = Map<string, string>;
/** Each NavigationRoot's top scope (a modal route's content opens a scope of its own below it). */
const rootDrawnRoutes = new WeakMap<object, DrawnRoutes>();
const DrawnRoutesContext = React.createContext<DrawnRoutes | null>(null);
let warnedSharedWindow = false;

/** For tests: say the shared-window warning again. */
export function resetDrawnModalRoutesForTesting(): void {
  warnedSharedWindow = false;
}

/** Development: a drawn modal route of one stack joining a window another stack's modal route hosts (the known gap). */
function useSharedWindowWarning(
  routeKey: string,
  navigatorKey: string,
  presented: boolean,
): void {
  const root = React.useContext(RootContext);
  const scoped = React.useContext(DrawnRoutesContext);
  const routes = React.useMemo(() => {
    if (scoped) {
      return scoped;
    }
    const key = root?.store ?? rootDrawnRoutes;
    let found = rootDrawnRoutes.get(key);
    if (!found) {
      rootDrawnRoutes.set(key, (found = new Map()));
    }
    return found;
  }, [scoped, root]);
  useEffect(() => {
    // With sibling windows (the platform's modal host) each drawn route draws its own window: nothing is shared.
    if (!presented || !isIOS() || modalWindowView() !== null) {
      return undefined;
    }
    const others = [...routes.values()].some(key => key !== navigatorKey);
    if (__DEV__ && others && !warnedSharedWindow) {
      warnedSharedWindow = true;
      console.warn(
        "Navigation: a drawn modal route opened while another stack's modal route is up shares that route's sheet window, so it reads the providers above that OTHER stack (React Native's iOS Modal refuses a second window beside the first). Native iOS (the presentation host) and Android are not affected. Avoid it by closing the first modal route before presenting from another stack.",
      );
    }
    routes.set(routeKey, navigatorKey);
    return () => {
      routes.delete(routeKey);
    };
  }, [routes, routeKey, navigatorKey, presented]);
}

function DrawnModal({
  entry,
  prevented,
  navigatorKey,
  dispatch,
  onGone,
}: OneProps) {
  const {route, descriptor, presented} = entry;
  const options = descriptor.options;
  const own = descriptor.ownOptions ?? options;
  // The window's safe area (the presenter's own insets and padding are not the route's).
  const windowInsets = usePresentationWindowInsets();
  useSharedWindowWarning(route.key, navigatorKey, presented);
  const [routesInside] = useState<DrawnRoutes>(() => new Map());
  const [gone] = useState(() => () => onGone(route.key));
  useEffect(() => {
    if (presented) {
      return undefined;
    }
    const timer = setTimeout(gone, DRAWN_EXIT_MS);
    return () => clearTimeout(timer);
  }, [presented, gone]);
  const snapPoints = drawnSnapPoints(options);
  return (
    <BottomSheetBody
      isOpen={presented}
      // The route owns its scrolling (no sheet ScrollView around it), in a body bounded to the sheet's visible height.
      bodyLayout="fixed"
      label={options.title ?? route.name}
      padding={0}
      closeButton="hidden"
      height={options.presentation === 'formSheet' ? 'capped' : 'tall'}
      {...(snapPoints ? {snapPoints} : null)}
      purpose={prevented ? 'required' : 'form'}
      // The swipe dismisses as the native sheet's does (NativeModal's `canDismiss`): the sheet then tracks the finger
      // 1:1 below its smallest stop down to dismissal; a prevented or `gestureEnabled: false` route rubber-bands there.
      isSwipeDismissible={!prevented && options.gestureEnabled !== false}
      onDismissAttempt={({reason}) => {
        // `gestureEnabled: false` turns off the swipe (and the scrim tap that would stand in for it); escape and back still go back.
        if (
          (reason === 'swipe' || reason === 'scrim') &&
          !prevented &&
          options.gestureEnabled === false
        ) {
          return;
        }
        dispatch({type: 'GO_BACK', source: route.key});
      }}
      onOpenChange={open => {
        if (!open && presented) {
          dispatch(nativePop([route.key], navigatorKey));
        }
      }}>
      {/* The drawn sheet's content renders in a shared window at the window host's place in the tree; a scope of its
          own makes sheets opened inside this route (a nested stack's modal routes, the app's sheets) draw their window
          here, inside the providers this route renders (an app store above a nested navigator). */}
      <SheetModalWindowScope>
        <DrawnRoutesContext.Provider value={routesInside}>
          <PresentedScreenInsets
            kind="sheet"
            windowInsets={windowInsets}
            reach={DRAWN_SHEET}>
            <ModalPage routeKey={route.key} contentStyle={own.contentStyle}>
              {descriptor.render()}
            </ModalPage>
          </PresentedScreenInsets>
        </DrawnRoutesContext.Provider>
      </SheetModalWindowScope>
    </BottomSheetBody>
  );
}

/**
 * The drawn sheet's snap points for a form-sheet route, its initial detent first: the sheet opens at the stop nearest
 * its first snap point (BottomSheet without `detentIndex`), and the route's `sheetInitialDetentIndex` counts from the
 * smallest detent, as the native sheet's (NativeModal: the detents in ascending order; out of range, the tallest). The
 * drawn sheet's own `detentIndex` counts from its top stop and drops detents above its height, so it is not passed.
 */
export function drawnSnapPoints(
  options: Pick<
    StackOptions,
    'presentation' | 'sheetAllowedDetents' | 'sheetInitialDetentIndex'
  >,
): number[] | undefined {
  if (
    options.presentation !== 'formSheet' ||
    !options.sheetAllowedDetents?.length
  ) {
    return undefined;
  }
  const ascending = [...options.sheetAllowedDetents].sort((x, y) => x - y);
  const initial =
    ascending[options.sheetInitialDetentIndex ?? 0] ??
    ascending[ascending.length - 1]!;
  return [
    initial,
    ...ascending.filter((_, index) => index !== ascending.indexOf(initial)),
  ];
}

/**
 * A full-screen presentation without a native host (Android): the library's ModalWindow (React Native's Modal there,
 * edge to edge under translucent status and navigation bars, with its own layers and sheet scope), the route's content
 * starting from the window's insets, sliding up (or fading, or none, by the route's `animation`). Android back goes to the back registry first (the route's drawers,
 * nested stacks and `useBackHandler` consumers), then asks the router (`GO_BACK`, so `usePreventRemove` still holds it). `fullScreen` fills with the theme's page colour under a route without its own `contentStyle`;
 * `overFullScreen` (`transparentModal`) leaves the presenting screen visible. Its own layers, as a native presentation's.
 * The route's own `statusBarStyle` / `statusBarHidden` steer that Dialog window's status bar (WindowStatusBar), as
 * iOS's presentation host answers them; React Native otherwise copies the activity's look into the window once.
 * A removed route slides out and is dropped after the exit (Android's Modal reports no dismissal).
 */
function DrawnFullScreenModal({entry, dispatch, onGone}: OneProps) {
  const {route, descriptor, presented} = entry;
  const options = descriptor.options;
  const own = descriptor.ownOptions ?? options;
  const a = useAstryx();
  const windowInsets = usePresentationWindowInsets();
  // Read once, at the first presentation (as a native presentation's kind and animation).
  const [kind] = useState<PresentationKind>(() =>
    options.presentation === 'transparentModal'
      ? 'overFullScreen'
      : 'fullScreen',
  );
  const [animation] = useState(() => modalAnimation(options.animation));
  const [gone] = useState(() => () => onGone(route.key));
  useEffect(() => {
    if (presented) {
      return undefined;
    }
    const timer = setTimeout(gone, DRAWN_EXIT_MS);
    return () => clearTimeout(timer);
  }, [presented, gone]);
  return (
    <ModalWindow
      isPresented={presented}
      animation={
        animation === 'none' ? 'none' : animation === 'fade' ? 'fade' : 'slide'
      }
      // A screen, not a dialog: the window's root takes no touch, so a view inside that claims on its first moves (a
      // map's pan and pinch, a dragged card) gets it, as on any screen (React Native's Modal would take every touch
      // nothing claims on start, and move negotiation then never asks the views inside).
      claimsTouches={false}
      // Android's Modal is a dialog: the activity hears no back press while it is up, so the press is handed to the back
      // registry as the system's would be (a drawer, a nested stack inside the route pop first); only when nothing takes
      // it does the route itself go back.
      onRequestClose={() => {
        if (!BackRegistry.dispatch()) {
          dispatch({type: 'GO_BACK', source: route.key});
        }
      }}>
      <View
        testID={`astryx-modal-content:${route.key}`}
        style={[
          styles.modalContent,
          kind === 'fullScreen' &&
            own.contentStyle === undefined && {
              backgroundColor: hex(a.tokens.color.backgroundBody),
            },
        ]}
        collapsable={false}>
        {/* The route's own status bar on its Dialog window, as the iOS presentation host answers it (only what the route
            set itself, never the navigator's screenOptions; NativeModal's note). Gone with the window: the activity's
            look was never touched, so a dismissal (back, a pop, a swipe) shows it unchanged. */}
        <WindowStatusBar
          style={own.statusBarStyle}
          hidden={own.statusBarHidden}
        />
        <PresentedScreenInsets kind={kind} windowInsets={windowInsets}>
          {/* While presented it is the topmost layer (a toast raised on the page under it shows in its window). */}
          <PresentedLayerContext.Provider value={presented}>
            <ModalPage routeKey={route.key} contentStyle={own.contentStyle}>
              {descriptor.render()}
            </ModalPage>
          </PresentedLayerContext.Provider>
        </PresentedScreenInsets>
      </View>
    </ModalWindow>
  );
}

/**
 * A modal route's page: the route's own `contentStyle` (its options, group or setOptions — as a stack card's content
 * view, e.g. `sheetOptions`' surface fill) on a full-size view under its content, so the sheet is filled at every
 * detent. A route that sets none gets a transparent view: the platform's material shows (iOS 26's glass at a partial
 * detent, the system background at the large one). Never the navigator's screenOptions: a theme page fill stamped
 * on every route (stackOptions' body colour) would paint over every sheet's material.
 */
function ModalPage({
  routeKey,
  contentStyle,
  children,
}: {
  routeKey: string;
  contentStyle: StackOptions['contentStyle'];
  children: React.ReactNode;
}): React.JSX.Element {
  // Always the same view (transparent without a style, so the material shows): a contentStyle set or dropped later
  // (setOptions, a theme switch) restyles it and never remounts the route's content.
  return (
    <View
      testID={`astryx-modal-page:${routeKey}`}
      style={
        contentStyle === undefined || contentStyle === null
          ? styles.modalContent
          : [styles.modalContent, contentStyle]
      }
      collapsable={false}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({modalContent: {flex: 1}});
