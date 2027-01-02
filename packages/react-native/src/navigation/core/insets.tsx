// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Screen insets: one app-facing model.
 * - `useScreenInsets()`: everything a screen's content must clear — the system bars and native bars (the host reports
 *   each screen's safe area with `onScreenInsetsChange`), plus drawn chrome reported inside it. Seeded before the host
 *   reports from the window insets (the library's `useInsets()`) and the native bars the screen will show.
 * - `useReportChromeInset(edge, height)`: drawn chrome (a drawn `AppHeader`, a drawn tab bar, a keyboard accessory) adds
 *   its height to the screen it covers; the navigators' `header`/`tabBar` wrappers and the library's
 *   KeyboardAccessoryView call it, app code rarely does (the hook lives in platform/insets; this provider is its sink).
 * - `useHeaderHeight()` / `useTabBarHeight()`: one-release migration aliases (the screen's top/bottom inset beyond
 *   the window's).
 * - `useVerticalBarEdge()`: where the system places this screen's vertical bar (iOS 27.1: iPhone Duo and other
 *   windows that resize while the app runs present the tab bar, nav items and toolbar items vertically in some window
 *   poses): `none` | `leading` | `trailing`, host-reported with the insets; `none` where the system places none (a
 *   `verticalBarBehavior: 'disabled'` screen, a pose without one), until a host reports (an older binary never does),
 *   and inherited by nested screens. Drawn chrome that mirrors the system's orientation reads it; content clears the
 *   bar's room through the insets. A presented route (`isPresented`) drops the inset on that edge: UIKit keeps the
 *   window's vertical-bar column in a sheet's safe area although no bar shows inside the sheet and its content is not
 *   narrowed (measured on the iPhone Duo simulator); the inset stands for room a bar takes, and there it takes none.
 *   Only that edge, only with a bar: a landscape notch (edge `none`) still insets a full-screen sheet.
 * Each screen also re-provides the library's `InsetsProvider` (window insets, chrome = what lies beyond them), so the
 * library's inset-aware surfaces (toasts, docked bars) keep working unchanged.
 * - Bars up to the overlay root (item 4, iOS): a focused screen also reports its chrome, and the native part of it
 *   (what its host reported for its native bars), to the nearest LayerProvider (platform/barsRegistry). That provider
 *   usually sits above the navigator, outside every screen's InsetsProvider, so without the report its in-page layers
 *   (toasts, popovers, anchored menus) would place over a system tab bar or navigation bar.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {useWindowDimensions} from 'react-native';
import {plausibleHostInsets} from './insetRules';
import {SafeAreaInsetsContext} from '../../../platform/src/safeArea/SafeAreaProvider';
import {useBarsRegistry} from '../../platform/barsRegistry';
import {BottomBarAwayContext} from '../../internal/bottomBarAway';
import {notifyRevealTopMoved} from '../../internal/revealAbove';
import {
  HeaderCollapseReportContext,
  TopChromeAwayContext,
} from '../../internal/headerCollapse';
import type {BarsRegistry} from '../../platform/barsRegistry';
import {isIOS} from '../../platform/constants';
import {
  ChromeInsetReportProvider,
  InsetsProvider,
  useInsets,
  useKeptWindowInsets,
  useReportChromeInset,
  WindowInsetsProvider,
  ZERO_INSETS,
} from '../../platform/insets';
import type {
  ChromeInsetReportOptions,
  Insets4,
  InsetEdge,
  WindowInsetsSnapshot,
} from '../../platform/insets';
import {useAstryx} from '../../theme/useAstryx';
import {ScrollContentBottomProvider} from '../../platform/internal/scrollContentBottom';
import type {VerticalBarEdge} from '../../../platform/src/navigation';

export type {InsetEdge};
export type {VerticalBarEdge};

type ScreenInsetsValue = {
  /** The window's safe area (no app chrome). */
  window: Insets4;
  /** The window's safe area as the content sees it: 0 on edges a host pads natively (this screen's or an enclosing one's). */
  contentWindow: Insets4;
  /**
   * The width the content's frame gets before its own side insets: the host-reported screen width (an enclosing screen's
   * frame without a report; the window's width at the root until then) less what this screen's host pads natively.
   */
  frameWidth: number;
  /** What the host reported for the screen (or the seed), before any reported drawn chrome. */
  base: Insets4;
  /**
   * Per edge, the part of the inset that scrolling has taken off screen with nothing drawn over its room: a slid-away
   * drawn tab bar at the bottom (0 wherever bottom chrome sits above the bar's room), a collapsed large title at the top
   * (0 when other top chrome is reported). Nested screens inherit it.
   */
  chromeAway: {readonly top: number; readonly bottom: number};
  /** The screen's insets: host-reported (or seeded) plus reported drawn chrome. */
  insets: Insets4;
  /** The part of the insets beyond the window's that native bars draw (host-reported), per edge. */
  native: Insets4;
  /**
   * `native` as the content sees it: 0 on edges a host pads natively (this screen's `safeAreaEdges`, or an enclosing
   * screen's when this one inherits its numbers): there the host's padding already clears the bar, and the content's
   * insets carry none of it.
   */
  nativeOverContent: Insets4;
  /**
   * The drawn bars laid over this screen by the navigators around it (a drawn tab bar), per edge: how far each covers the
   * screen's frame from that edge. The screen's inset there is at least that (a floor); no native host measures them,
   * so a screen whose host reports its own insets (a native stack nested in drawn tabs) is floored too.
   */
  drawn: Insets4;
  /**
   * The part of the drawn bars no system inset under the frame accounts for, per edge: `drawn` less the host's own
   * (pre-floor) numbers. A frame that ends above the system bar (host bottom 0) has the whole bar here; one reaching the
   * window's edge has what the bar adds beyond the home indicator or navigation bar.
   */
  drawnUncovered: Insets4;
  /**
   * The drawn bars over the content as a scroll view padding them must clear, per edge, when nothing pads the system
   * inset for it (Android: no automatic adjustment; the content runs edge to edge under the system bars): the whole bar
   * from the frame's edge (`drawn`), or `drawnUncovered` on an edge the host pads natively (`safeAreaEdges`).
   */
  drawnOverContent: Insets4;
  /**
   * The bottom chrome laid out in flow (a keyboard accessory: reported with `ridesKeyboard`), counted in `insets.bottom` for
   * floating surfaces but never in a scroll view's insets: the screen's scroll view already ends above it.
   */
  inFlowBottom: number;
  /** Whether this screen and every screen around it is the focused one (its bars are the ones on screen). */
  isFocused: boolean;
  /** Where the system places this screen's vertical bar (host-reported; inherited; `none` unreported or without one). */
  verticalBarEdge: VerticalBarEdge;
  /** Inside a presented route (a sheet, a modal): the vertical bar's side carries no inset here (inherited). */
  isPresented: boolean;
  /** The overlay root this screen reports its bars to (the nearest LayerProvider's registry; null without one). */
  registry: BarsRegistry | null;
  report(
    edge: InsetEdge,
    id: object,
    height: number,
    options?: ChromeInsetReportOptions,
  ): () => void;
};

const ScreenInsetsContext = createContext<ScreenInsetsValue | null>(null);

const EDGES: readonly InsetEdge[] = ['top', 'right', 'bottom', 'left'];

/**
 * Provides a screen's insets to its subtree. `base` is what the host reported for the screen (or a seed); without it
 * the screen inherits the enclosing screen's insets (a tab screen inside a stack screen), or the window's.
 * `nativeBars`: `base` and `extra` are a native host's numbers (its system bars), not drawn chrome. `drawnBars`: drawn
 * chrome a navigator lays over the screen (a drawn tab bar: its full height from the frame's edge, its own foot over the
 * home indicator included), a floor for the screen's inset there and for the screens nested in it even when their host
 * reports its own insets; never padded away by `safeAreaEdges`. `isFocused`: the
 * host's focus for this screen (default true; a screen inside an unfocused one is unfocused too).
 */
/**
 * `top`: the content's own top inset when it starts below a native bar (an opaque bar: the controller is laid out
 * below it), replacing the inherited top plus `extra`. `topBarBottom`: that bar's bottom edge in window coordinates (the
 * host's report); before it, `base`/`extra` estimate it. Content insets never count a bar the content starts below;
 * what is reported to the overlay root (a window-level layer) does — its toasts and menus must stay below the bar.
 */
export function ScreenInsetsProvider({
  base,
  extra,
  drawnBars,
  top,
  topBarBottom,
  paddedEdges,
  width,
  nativeBars = false,
  isFocused = true,
  isPresented = false,
  verticalBarEdge,
  bottomBarOnScreen,
  children,
}: {
  base?: Insets4 | undefined;
  extra?: Partial<Insets4> | undefined;
  drawnBars?: Partial<Insets4> | undefined;
  top?: number | undefined;
  topBarBottom?: number | undefined;
  paddedEdges?: ReadonlyArray<InsetEdge> | undefined;
  width?: number | undefined;
  nativeBars?: boolean;
  isFocused?: boolean;
  isPresented?: boolean;
  verticalBarEdge?: VerticalBarEdge | undefined;
  bottomBarOnScreen?: number | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  const parent = useContext(ScreenInsetsContext);
  // Focus decides which screen's bars an overlay root sees. It is inherited from the enclosing screen only when both
  // report to the same overlay root: a LayerProvider inside a surface the page's root never sees (a modal route's
  // content, which is unfocused for the page; a sheet with its own layers) starts a new chain, so the screens inside it
  // report to it, while the page's root still never hears them.
  const registry = useBarsRegistry();
  const inheritsFocus = parent !== null && parent.registry === registry;
  const focused = isFocused && (inheritsFocus ? parent.isFocused : true);
  // The host's edge for this screen; a screen without a report (a nested drawn screen, an older binary) takes its parent's.
  const barEdge: VerticalBarEdge =
    verticalBarEdge ?? parent?.verticalBarEdge ?? 'none';
  const isRTL = useAstryx().isRTL;
  // A presented route takes no vertical bar, yet UIKit keeps the column's inset in its safe area: the bar's side is 0
  // there (its physical side from the layout direction) — in the host's numbers and in the window the content sees — for
  // this screen and the screens nested in it (a stack inside the sheet reports the column too).
  const presented = isPresented || (parent?.isPresented ?? false);
  const clearedSide: InsetEdge | null =
    presented && barEdge !== 'none'
      ? (barEdge === 'leading') !== isRTL
        ? 'left'
        : 'right'
      : null;
  const windowInsets = useInsets();
  const outerWindow = parent?.window ?? windowInsets;
  const window = useMemo<Insets4>(
    () => clearedAt(outerWindow, clearedSide),
    [outerWindow, clearedSide],
  );
  // The host's reading, within what a screen can carry (insetRules): a bar beyond half the screen, or edges leaving no
  // room, is a measurement taken against a frame not yet in place (Android: a presented route still sliding in when its
  // first screen laid out reported ~690 dp at the bottom, and the composer resting above that "bar" took the screen);
  // such an edge keeps the window's inset alone.
  const {width: windowWidth, height: windowHeight} = useWindowDimensions();
  const hostBase = useMemo<Insets4 | undefined>(
    () =>
      base
        ? plausibleHostInsets(base, window, {
            width: width ?? windowWidth,
            height: windowHeight,
          })
        : base,
    [base, window, width, windowWidth, windowHeight],
  );
  // Drawn bars laid over the screen by the navigators around it (a drawn tab bar) cover the screen's frame from their edge
  // by their full height, so the inset there is at least that: a floor, never an addition (the bar's own foot already
  // clears the home indicator, and a frame that ends above the system bar — Android, a tab inside a modal — has no window
  // inset under the bar at all). A screen nested in a tab fills the tab's frame, so the floor carries down; no native host
  // measures the bar, so a host's own report is floored too. A presented route covers them (a sheet): it starts without.
  const parentDrawn = isPresented
    ? ZERO_INSETS
    : (parent?.drawn ?? ZERO_INSETS);
  const drawn = useMemo<Insets4>(
    () => ({
      top: Math.max(parentDrawn.top, drawnBars?.top ?? 0),
      right: Math.max(parentDrawn.right, drawnBars?.right ?? 0),
      bottom: Math.max(parentDrawn.bottom, drawnBars?.bottom ?? 0),
      left: Math.max(parentDrawn.left, drawnBars?.left ?? 0),
    }),
    [
      parentDrawn,
      drawnBars?.top,
      drawnBars?.right,
      drawnBars?.bottom,
      drawnBars?.left,
    ],
  );
  const inherited = hostBase ?? parent?.insets ?? window;
  const [reported, setReported] = useState<
    ReadonlyMap<
      object,
      {edge: InsetEdge; height: number; ridesKeyboard: boolean}
    >
  >(() => new Map());
  // The host's (or inherited) numbers before the drawn floor: what a host pads natively on `safeAreaEdges`.
  const rawBase = useMemo<Insets4>(
    () =>
      clearedAt(
        {
          top: top ?? inherited.top + (extra?.top ?? 0),
          right: inherited.right + (extra?.right ?? 0),
          bottom: inherited.bottom + (extra?.bottom ?? 0),
          left: inherited.left + (extra?.left ?? 0),
        },
        clearedSide,
      ),
    [
      inherited,
      top,
      extra?.top,
      extra?.right,
      extra?.bottom,
      extra?.left,
      clearedSide,
    ],
  );
  const baseInsets = useMemo<Insets4>(
    () => ({
      top: Math.max(rawBase.top, drawn.top),
      right: Math.max(rawBase.right, drawn.right),
      bottom: Math.max(rawBase.bottom, drawn.bottom),
      left: Math.max(rawBase.left, drawn.left),
    }),
    [rawBase, drawn],
  );
  // The drawn bar's room that nothing covers while hide-on-scroll has slid the bar away (the insets keep the room). Bottom
  // chrome reported in this screen (a docked bar band) sits above the bar's room, so a layer may not take it. A screen
  // with drawn bars of its own (nested tabs) starts from its own report. A presented route covers the bar (a sheet).
  const reportsBottom = useMemo(
    () =>
      [...reported.values()].some(
        entry => entry.edge === 'bottom' && entry.height > 0,
      ),
    [reported],
  );
  const barAway = reportsBottom
    ? 0
    : bottomBarOnScreen !== undefined
      ? Math.max(0, drawn.bottom - bottomBarOnScreen)
      : isPresented || (drawnBars?.bottom ?? 0) > 0
        ? 0
        : (parent?.chromeAway.bottom ?? 0);
  // The drawn header's collapsed part (its report stays at the expanded height). It counts only while the header is
  // the screen's one top report: other top chrome (a drawn search row) may rest in the room. A screen with top chrome
  // of its own starts from it; a presented route covers what is around it.
  const [headerAway, setHeaderAway] = useState(0);
  // A sheet's pending reveal follows the top chrome line when the header's collapse lands (internal/revealAbove).
  const reportHeaderAway = useCallback((away: number) => {
    setHeaderAway(away);
    notifyRevealTopMoved();
  }, []);
  const topReports = useMemo(
    () =>
      [...reported.values()].filter(
        entry => entry.edge === 'top' && entry.height > 0,
      ),
    [reported],
  );
  const topAway =
    topReports.length === 1
      ? Math.min(headerAway, topReports[0]!.height)
      : topReports.length > 1 || isPresented || (drawnBars?.top ?? 0) > 0
        ? 0
        : (parent?.chromeAway.top ?? 0);
  const chromeAway = useMemo(
    () => ({top: topAway, bottom: barAway}),
    [topAway, barAway],
  );
  const insets = useMemo<Insets4>(() => {
    const sum = {...baseInsets};
    for (const {edge, height} of reported.values()) {
      sum[edge] += height;
    }
    return sum;
  }, [baseInsets, reported]);
  // Stable, so a reporter's effect does not re-run (and re-report) whenever the insets it changed change.
  const report = useCallback<ScreenInsetsValue['report']>(
    (edge, id, height, options) => {
      const ridesKeyboard = options?.ridesKeyboard === true;
      setReported(previous => {
        const current = previous.get(id);
        if (
          current &&
          current.edge === edge &&
          current.height === height &&
          current.ridesKeyboard === ridesKeyboard
        ) {
          return previous;
        }
        const next = new Map(previous);
        next.set(id, {edge, height, ridesKeyboard});
        return next;
      });
      return () =>
        setReported(previous => {
          if (!previous.has(id)) {
            return previous;
          }
          const next = new Map(previous);
          next.delete(id);
          return next;
        });
    },
    [],
  );
  // The native bars' part: what the native host reported (or seeded) beyond the window, else the enclosing screen's.
  // Before the host reports, the seed starts from the window plus the enclosing screen's native bars — not its insets,
  // which also count drawn chrome.
  const parentNative = parent?.native ?? ZERO_INSETS;
  const ownNative = useMemo<Insets4 | null>(() => {
    if (!nativeBars) {
      return null;
    }
    const from = hostBase ?? {
      top: window.top + parentNative.top,
      right: window.right + parentNative.right,
      bottom: window.bottom + parentNative.bottom,
      left: window.left + parentNative.left,
    };
    // `top` (an opaque bar's content starting below it): the host's top inset itself.
    const host = {
      top: top ?? from.top + (extra?.top ?? 0),
      right: from.right + (extra?.right ?? 0),
      bottom: from.bottom + (extra?.bottom ?? 0),
      left: from.left + (extra?.left ?? 0),
    };
    return Object.fromEntries(
      EDGES.map(edge => [edge, Math.max(0, host[edge] - window[edge])]),
    ) as unknown as Insets4;
  }, [
    nativeBars,
    hostBase,
    top,
    parentNative,
    extra?.top,
    extra?.right,
    extra?.bottom,
    extra?.left,
    window,
  ]);
  const native = ownNative ?? parentNative;
  // The window band a native bar covers above content that starts below it (an opaque bar): the host's `topBarBottom`,
  // else the estimate (`base` or the window, plus `extra`). Null when neither applies. The band is a WINDOW band (from the
  // window's top edge, as the layer frame's bands are): the LayerProvider measures its host in the window
  // (measureInWindow) and clips the bands against that rect, so a root offset in the window (a namespaced runtime's
  // surface) is accounted there — nothing is subtracted here, which would count the offset twice. Content-relative
  // insets alone miss that offset, which is why the host's window value wins when it is larger.
  const coveredTop = useMemo<number | null>(() => {
    if (!nativeBars || (top === undefined && topBarBottom === undefined)) {
      return null;
    }
    const from = hostBase?.top ?? window.top + parentNative.top;
    return Math.max(0, (topBarBottom ?? from + (extra?.top ?? 0)) - window.top);
  }, [
    nativeBars,
    top,
    topBarBottom,
    hostBase?.top,
    window.top,
    parentNative.top,
    extra?.top,
  ]);
  // `paddedEdges` (the route's `safeAreaEdges`): the host already pads the content by the host's numbers (the base) on
  // those edges, so the content keeps only the drawn chrome reported there (a docked band, a drawn tab bar), and its
  // window safe area there is 0 — never padded twice. The bars reported to the overlay root keep the full numbers: the
  // bars still cover the window there.
  const paddedKey =
    paddedEdges && paddedEdges.length > 0
      ? [...paddedEdges].sort().join(',')
      : '';
  // The drawn bars stay: the host pads its own numbers (the raw base), never a drawn tab bar laid over the screen.
  const contentInsets = useMemo(
    () =>
      onPadded(paddedKey, insets, edge =>
        Math.max(0, insets[edge] - rawBase[edge]),
      ),
    [insets, rawBase, paddedKey],
  );
  const contentBase = useMemo(
    () => onPadded(paddedKey, baseInsets, () => 0),
    [baseInsets, paddedKey],
  );
  const parentNativeOverContent = parent?.nativeOverContent ?? ZERO_INSETS;
  const nativeOverContent = useMemo(
    () => onPadded(paddedKey, ownNative ?? parentNativeOverContent, () => 0),
    [paddedKey, ownNative, parentNativeOverContent],
  );
  const drawnOverContent = useMemo<Insets4>(
    () =>
      onPadded(paddedKey, drawn, edge =>
        Math.max(0, drawn[edge] - rawBase[edge]),
      ),
    [drawn, rawBase, paddedKey],
  );
  const drawnUncovered = useMemo<Insets4>(
    () =>
      onPadded(
        paddedKey,
        {
          top: Math.max(0, drawn.top - rawBase.top),
          right: Math.max(0, drawn.right - rawBase.right),
          bottom: Math.max(0, drawn.bottom - rawBase.bottom),
          left: Math.max(0, drawn.left - rawBase.left),
        },
        edge => Math.max(0, drawn[edge] - rawBase[edge]),
      ),
    [drawn, rawBase, paddedKey],
  );
  // Inside an enclosing padded screen the content's window is already 0 on its padded edges.
  const parentContentWindow = parent?.contentWindow;
  const outerContentWindow = useMemo<Insets4>(
    () => clearedAt(parentContentWindow ?? window, clearedSide),
    [parentContentWindow, window, clearedSide],
  );
  const contentWindow = useMemo(
    () => onPadded(paddedKey, outerContentWindow, () => 0),
    [outerContentWindow, paddedKey],
  );
  // `width`: the host-reported screen width (it follows folds, rotation and sheet resizes). Without one, the enclosing
  // screen's frame, else the window's width (the first frame's seed). The host pads its padded side edges inside it.
  const sidePadding =
    (paddedEdges?.includes('left') ? Math.max(0, baseInsets.left) : 0) +
    (paddedEdges?.includes('right') ? Math.max(0, baseInsets.right) : 0);
  const frameWidth = Math.max(
    0,
    (width ?? parent?.frameWidth ?? windowWidth) - sidePadding,
  );
  // The platform's measured safe area (useSafeAreaInsets) reads the same way inside: 0 on this screen's padded edges.
  const outerSafeArea = useContext(SafeAreaInsetsContext);
  const contentSafeArea = useMemo(() => {
    if (outerSafeArea === null) {
      return null;
    }
    const cleared = clearedAt(outerSafeArea, clearedSide);
    return paddedKey === '' ? cleared : onPadded(paddedKey, cleared, () => 0);
  }, [outerSafeArea, paddedKey, clearedSide]);
  // Surfaces that span the window (sheets) restore the window's own insets: kept here when this screen pads edges (an
  // enclosing padded screen's kept value passes through otherwise). Inside a presented route the vertical bar's side is
  // 0 in both halves of the snapshot (the window is cleared above; the safe area is cleared here the same way).
  const keptWindow = useKeptWindowInsets();
  const windowSnapshot = useMemo<WindowInsetsSnapshot | null>(
    () =>
      paddedKey === ''
        ? keptWindow
        : (keptWindow ?? {
            insets: window,
            safeArea:
              outerSafeArea === null
                ? null
                : clearedAt(outerSafeArea, clearedSide),
          }),
    [paddedKey, keptWindow, window, outerSafeArea, clearedSide],
  );
  // The bottom chrome that rides the keyboard (a keyboard accessory's composer): in flow by contract (the screen's scroll
  // view ends above it, keyboard or not), so the scroll helpers leave it out; the overlay root clears it above the keyboard
  // while one shows (floating surfaces count it).
  const keyboardChrome = useMemo(() => {
    let sum = 0;
    for (const {edge, height, ridesKeyboard} of reported.values()) {
      if (edge === 'bottom' && ridesKeyboard) {
        sum += height;
      }
    }
    return sum;
  }, [reported]);
  // Android's bottom room for the screen's scroll content (useScrollContentBottomInset): the content's bottom inset less
  // the in-flow chrome below the scroll view. The window's inset is part of that inset only where this screen's frame
  // reaches the window's bottom; with in-flow chrome it rests above the inset, so the inset is left out too. A drawn bar
  // over the bottom edge covers the frame by its whole height.
  const scrollContentBottom = useMemo(() => {
    const underInFlow = keyboardChrome === 0 ? 0 : contentWindow.bottom;
    return Math.max(
      0,
      contentInsets.bottom - underInFlow - keyboardChrome,
      drawnOverContent.bottom - keyboardChrome,
    );
  }, [
    keyboardChrome,
    contentWindow.bottom,
    contentInsets.bottom,
    drawnOverContent.bottom,
  ]);
  const value = useMemo<ScreenInsetsValue>(
    () => ({
      window,
      contentWindow,
      frameWidth,
      base: contentBase,
      chromeAway,
      insets: contentInsets,
      native,
      nativeOverContent,
      drawn,
      drawnUncovered,
      drawnOverContent,
      inFlowBottom: keyboardChrome,
      isFocused: focused,
      verticalBarEdge: barEdge,
      isPresented: presented,
      registry,
      report,
    }),
    [
      window,
      contentWindow,
      frameWidth,
      contentBase,
      chromeAway,
      contentInsets,
      native,
      nativeOverContent,
      drawn,
      drawnUncovered,
      drawnOverContent,
      keyboardChrome,
      focused,
      barEdge,
      presented,
      registry,
      report,
    ],
  );
  const chrome = useMemo(
    () =>
      Object.fromEntries(
        EDGES.map(edge => [edge, Math.max(0, insets[edge] - window[edge])]),
      ) as unknown as Insets4,
    [insets, window],
  );
  // Report the focused screen's bars to the overlay root (iOS; Android keeps InsetsProvider chrome alone).
  // In window coordinates: below an opaque bar the bar's band comes first, then the screen's own drawn chrome.
  const bars = useMemo(() => {
    if (coveredTop === null) {
      return {chrome, native};
    }
    const drawnTop = Math.max(0, insets.top - baseInsets.top);
    return {
      chrome: {...chrome, top: Math.max(chrome.top, coveredTop + drawnTop)},
      native: {...native, top: Math.max(native.top, coveredTop)},
    };
  }, [coveredTop, chrome, native, insets.top, baseInsets.top]);
  // The chrome the subtree reads, against the window it reads (InsetsProvider): the content's insets beyond the content's
  // window — the drawn part on a padded edge, the usual chrome elsewhere.
  const contentChrome = useMemo(
    () =>
      contentInsets === insets && contentWindow === window
        ? chrome
        : (Object.fromEntries(
            EDGES.map(edge => [
              edge,
              Math.max(0, contentInsets[edge] - contentWindow[edge]),
            ]),
          ) as unknown as Insets4),
    [contentInsets, insets, contentWindow, window, chrome],
  );
  const [reporter] = useState(() => ({}));
  useLayoutEffect(() => {
    if (!registry || !focused || !isIOS()) {
      return undefined;
    }
    return registry.report(
      reporter,
      keyboardChrome > 0 ? {...bars, keyboardChrome} : bars,
    );
  }, [registry, focused, reporter, bars, keyboardChrome]);
  return (
    <ScreenInsetsContext.Provider value={value}>
      <ChromeInsetReportProvider report={report}>
        <InsetsProvider insets={contentWindow} chrome={contentChrome}>
          <BottomBarAwayContext.Provider value={barAway}>
            <TopChromeAwayContext.Provider value={topAway}>
              <HeaderCollapseReportContext.Provider value={reportHeaderAway}>
                {/* Always this element (null when there is no SafeAreaProvider, as the default): toggling it would remount the content. */}
                <SafeAreaInsetsContext.Provider value={contentSafeArea}>
                  <WindowInsetsProvider value={windowSnapshot}>
                    <ScrollContentBottomProvider value={scrollContentBottom}>
                      {children}
                    </ScrollContentBottomProvider>
                  </WindowInsetsProvider>
                </SafeAreaInsetsContext.Provider>
              </HeaderCollapseReportContext.Provider>
            </TopChromeAwayContext.Provider>
          </BottomBarAwayContext.Provider>
        </InsetsProvider>
      </ChromeInsetReportProvider>
    </ScreenInsetsContext.Provider>
  );
}

/** `insets` with `side` at 0 (the same object without a side, or when it is 0 already). */
function clearedAt(insets: Insets4, side: InsetEdge | null): Insets4 {
  if (side === null || insets[side] === 0) {
    return insets;
  }
  return {
    top: side === 'top' ? 0 : insets.top,
    right: side === 'right' ? 0 : insets.right,
    bottom: side === 'bottom' ? 0 : insets.bottom,
    left: side === 'left' ? 0 : insets.left,
  };
}

/** `insets` with each edge in `key` (a sorted, comma-joined edge list) replaced by `value(edge)`; the same object when there are none. */
function onPadded(
  key: string,
  insets: Insets4,
  value: (edge: InsetEdge) => number,
): Insets4 {
  if (key === '') {
    return insets;
  }
  const out = {...insets};
  for (const edge of key.split(',') as InsetEdge[]) {
    out[edge] = value(edge);
  }
  return out;
}

/**
 * Where the system places this screen's vertical bar (iOS 27.1): `'leading'` or `'trailing'`, else `'none'` (below iOS
 * 27.1, in a pose without one, for a screen whose `verticalBarBehavior` is `'disabled'`, outside a screen, or before
 * the host reports). The bar's room is in `useScreenInsets()`; this says which side it is on, for chrome that follows it.
 */
export function useVerticalBarEdge(): VerticalBarEdge {
  return useContext(ScreenInsetsContext)?.verticalBarEdge ?? 'none';
}

/** Everything this screen's content must clear (system bars, native bars, drawn chrome). */
export function useScreenInsets(): Insets4 {
  const value = useContext(ScreenInsetsContext);
  const window = useInsets();
  return value?.insets ?? window;
}

/**
 * The part of the screen's insets that native bars draw beyond the window's, per edge (zero outside a native host). On
 * Android a screen's content lies under the native bar only where the bar covers it (a large title, a transparent bar):
 * there the top is above zero.
 */
export function useScreenNativeInsets(): Insets4 {
  const value = useContext(ScreenInsetsContext);
  return value?.native ?? ZERO_INSETS;
}

/**
 * The screen's insets before any reported drawn chrome: what the host reported (or the seed until it does). Chrome the
 * router draws against the native bar's edge (the header search field) sits at this top; its own height is reported.
 */
/**
 * The screen's bottom chrome laid out in flow below its scroll view (a keyboard accessory; 0 outside a screen): the scroll
 * helpers (useScreenScrollProps, ScreenScroll, useScreenContentStyle) subtract it from the bottom they clear.
 */
export function useScreenInFlowBottom(): number {
  return useContext(ScreenInsetsContext)?.inFlowBottom ?? 0;
}

/**
 * How much of the drawn bars over the screen's bottom edge no system inset under its frame accounts for (a drawn tab
 * bar over a frame that ends above the navigation bar: all of it). The screen scroll helpers pad at least this.
 */
export function useScreenDrawnBottomUncovered(): number {
  return useContext(ScreenInsetsContext)?.drawnUncovered.bottom ?? 0;
}

/**
 * The native bars' part of the screen's bottom inset as its content sees it (0 on a bottom edge the host pads natively):
 * what iOS's automatic scroll-view adjustment already clears beyond the window's safe area (useScreenScrollProps).
 */
export function useScreenNativeBottomOverContent(): number {
  return useContext(ScreenInsetsContext)?.nativeOverContent.bottom ?? 0;
}

export function useScreenBaseInsets(): Insets4 {
  const value = useContext(ScreenInsetsContext);
  const window = useInsets();
  return value?.base ?? window;
}

/**
 * The window's safe area as the screens see it from the root (never a host's padding or app chrome): what a surface
 * presented from here (a modal route's content) starts from instead of this screen's insets.
 */
export function useScreenWindowInsets(): Insets4 {
  const value = useContext(ScreenInsetsContext);
  const window = useInsets();
  return value?.window ?? window;
}

/**
 * Drawn chrome reports the height it covers at `edge` of the enclosing screen (0 or unmount = none): the library's
 * hook (platform/insets), whose sink this provider installs, so a root-barrel component (KeyboardAccessoryView) reports
 * without a navigation import.
 */
export {useReportChromeInset};

/** Migration alias: the screen's top inset beyond the window's (the header's height). */
export function useHeaderHeight(): number {
  const value = useContext(ScreenInsetsContext);
  return value ? Math.max(0, value.insets.top - value.contentWindow.top) : 0;
}

/**
 * The width a screen's content GETS: the host-reported screen width (a sheet, a sidebar column or a folded display is
 * narrower than the window) less what the host pads natively (`safeAreaEdges`) and the side insets the content clears
 * (`useScreenInsets()` left/right, which `ScreenScroll` pads). Size grids and media from it instead of
 * `useWindowDimensions()`. It updates on folds, rotation and sheet resizes, as `useScreenInsets()` does. Until the host
 * reports (the first frame) it starts from the window's width; outside any screen it is the window less its safe area's
 * sides.
 */
export function useContentWidth(): number {
  const value = useContext(ScreenInsetsContext);
  const window = useInsets();
  const {width} = useWindowDimensions();
  if (!value) {
    return Math.max(0, width - window.left - window.right);
  }
  return Math.max(0, value.frameWidth - value.insets.left - value.insets.right);
}

/**
 * Migration alias: the screen's bottom inset beyond the window's (the tab bar's height), limited to what the bar covers
 * now: 0 while hide-on-scroll has slid the drawn tab bar away (Android; the insets keep its height, so the content does
 * not jump).
 */
export function useTabBarHeight(): number {
  const value = useContext(ScreenInsetsContext);
  if (!value) {
    return 0;
  }
  return Math.max(
    0,
    value.insets.bottom - value.contentWindow.bottom - value.chromeAway.bottom,
  );
}
