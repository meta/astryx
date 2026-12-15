// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Safe-area insets (rn-library.md section 3.4; DECISIONS B3). The app passes its measured insets to InsetsProvider
 * (AstryxAppRoot does it from the platform's SafeAreaProvider when the app passes none), and the inset-aware surfaces
 * (sheets, toasts, bottom bars, a drawn header) read useInsets(). Without any provider above, useInsets() is the
 * platform's measured window safe area (`AstryxSafeArea.windowMetrics()`, a synchronous read: re-read when the window's
 * dimensions change and again on the next frame, after UIKit has applied the new safe area), and zero where the
 * platform's safe-area module is absent (Jest without the fake, an older binary, a host that does not serve it): a bare
 * tree (a NavigationRoot with no app root) does not draw under the status bar. Known: a safe-area change with no size
 * change (the status bar hidden on a device without a notch, the call bar) is not followed by this default; an app root
 * (AstryxAppRoot, or an InsetsProvider fed from SafeAreaProvider) follows it live.
 *
 * Inside a hosted project (the project's runtime: its entry imports `@astryxdesign/react-native/preview`, or the
 * Project host's prelude marked the runtime before its bundle) the default stays zero: the platform's window metrics there are the HOST app's key window, not the project's area, so a
 * project's surfaces must take insets from what it is fed (its own AstryxAppRoot's SafeAreaProvider measures inside the
 * project host's boundary). Follow-up (L8): the safe-area module answering a project runtime with the boundary's metrics.
 *
 * `chrome` is the app's own chrome floating over a window edge beyond the safe area — a navigator's tab bar or a
 * bottom toolbar — which the library cannot see either. Non-modal layers that float above the app (the toast
 * region) clear it; modal surfaces (sheets, dialogs, drawers) cover the chrome and ignore it, so `useInsets()` never
 * includes it. An app on a navigation library passes that library's bar height here (e.g. a tab navigator's bottom
 * bar), so the library stays free of any navigation dependency.
 *
 * Drawn chrome inside a screen reports the height it covers at an edge with `useReportChromeInset(edge, height)`: the
 * router's screen insets provider (src/navigation) installs the sink (`ChromeInsetReportProvider`) and adds the
 * reports to that screen's insets; without a sink the report is inert.
 */
import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import {Dimensions} from 'react-native';
import {SafeAreaInsetsContext} from '../../platform/src/safeArea/SafeAreaProvider';
import {AstryxSafeArea} from '../../platform/src/safeArea/safeArea';
import type {EdgeInsets} from '../../platform/src/safeArea/types';
import {isHostedProject} from '../../platform/src/hostPrelude';

export interface Insets4 {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const ZERO_INSETS: Insets4 = {top: 0, right: 0, bottom: 0, left: 0};

/** null: no InsetsProvider above (useInsets() then reads the measured window safe area). */
const InsetsContext = createContext<Insets4 | null>(null);
InsetsContext.displayName = 'InsetsContext';

const ChromeInsetsContext = createContext<Insets4>(ZERO_INSETS);
ChromeInsetsContext.displayName = 'ChromeInsetsContext';

export interface InsetsProviderProps {
  insets: Insets4;
  /**
   * The app's chrome over each edge beyond the safe area, in dp (a tab bar's height above the bottom inset). Omitted
   * edges are 0. Read by non-modal layers (toasts) through `useChromeInsets()`; never added to `useInsets()`.
   */
  chrome?: Partial<Insets4>;
  children: React.ReactNode;
}

export function InsetsProvider({
  insets,
  chrome,
  children,
}: InsetsProviderProps): React.JSX.Element {
  const top = chrome?.top ?? 0;
  const right = chrome?.right ?? 0;
  const bottom = chrome?.bottom ?? 0;
  const left = chrome?.left ?? 0;
  const chromeInsets = useMemo<Insets4>(
    () =>
      top || right || bottom || left ? {top, right, bottom, left} : ZERO_INSETS,
    [top, right, bottom, left],
  );
  return React.createElement(
    InsetsContext.Provider,
    {value: insets},
    React.createElement(
      ChromeInsetsContext.Provider,
      {value: chromeInsets},
      children,
    ),
  );
}

const subscribeNothing = (): (() => void) => () => {};
const noVersion = (): number => 0;

export function useInsets(): Insets4 {
  const provided = useContext(InsetsContext);
  // Without a provider: follow the measurement's version (bumped on a window change and once more on the next frame).
  const version = useSyncExternalStore(
    provided ? subscribeNothing : subscribeMeasured,
    provided ? noVersion : measuredVersion,
    provided ? noVersion : measuredVersion,
  );
  return useMemo(
    () => provided ?? measuredWindowInsets(),
    // `version` is the re-read trigger; the measurement itself is read inside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [provided, version],
  );
}

let measured: Insets4 | undefined;
let version = 0;
const measuredListeners = new Set<() => void>();
let watching = false;
let pendingFrame: number | undefined;

function bumpMeasured(): void {
  measured = undefined;
  version += 1;
  for (const listener of [...measuredListeners]) {
    listener();
  }
}

/** Re-read on a window change, and again on the next frame (the size event can come before UIKit's new safe area). */
function watchWindow(): void {
  if (watching) {
    return;
  }
  watching = true;
  Dimensions.addEventListener('change', () => {
    bumpMeasured();
    if (pendingFrame !== undefined) {
      cancelAnimationFrame(pendingFrame);
    }
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = undefined;
      bumpMeasured();
    });
  });
}

function subscribeMeasured(listener: () => void): () => void {
  watchWindow();
  measuredListeners.add(listener);
  return () => {
    measuredListeners.delete(listener);
  };
}

const measuredVersion = (): number => version;

/**
 * The platform's window safe area now (zero without the module, and zero inside a hosted project, whose window metrics
 * are the host's), cached until the window changes.
 */
export function measuredWindowInsets(): Insets4 {
  watchWindow();
  if (measured === undefined) {
    const metrics = isHostedProject() ? null : AstryxSafeArea.windowMetrics();
    measured = metrics
      ? {
          top: metrics.insets.top,
          right: metrics.insets.right,
          bottom: metrics.insets.bottom,
          left: metrics.insets.left,
        }
      : ZERO_INSETS;
  }
  return measured;
}

/** @internal Test seam: forget the cached measurement (a test that scripts the window's metrics). */
export function resetMeasuredWindowInsetsForTesting(): void {
  measured = undefined;
}

/** The app's chrome beyond the safe area (InsetsProvider `chrome`); every edge 0 without one. Non-modal layers only. */
export function useChromeInsets(): Insets4 {
  return useContext(ChromeInsetsContext);
}

export type InsetEdge = 'top' | 'right' | 'bottom' | 'left';

/**
 * What a report says about itself: `ridesKeyboard` — the chrome sits on the keyboard when one shows (a keyboard
 * accessory), so a host that composes keyboard geometry keeps it apart from fixed chrome (a tab bar). Such chrome is laid
 * out in flow below the screen's scroll view: floating surfaces (toasts, overlays) clear it, the screen's scroll helpers
 * do not (the scroll view already ends above it).
 */
export interface ChromeInsetReportOptions {
  readonly ridesKeyboard?: boolean;
}

/** A host's sink for drawn chrome: `report(edge, id, height, options)` returns the removal. */
export type ChromeInsetReporter = (
  edge: InsetEdge,
  id: object,
  height: number,
  options?: ChromeInsetReportOptions,
) => () => void;

const ChromeInsetReportContext = createContext<ChromeInsetReporter | null>(
  null,
);
ChromeInsetReportContext.displayName = 'ChromeInsetReportContext';

export interface ChromeInsetReportProviderProps {
  /** The sink; `null` makes every report inside inert (a modal surface, whose chrome is never the screen's). */
  readonly report: ChromeInsetReporter | null;
  readonly children: React.ReactNode;
}

/** The host's sink for `useReportChromeInset` (the router's screen insets provider installs one per screen). */
export function ChromeInsetReportProvider({
  report,
  children,
}: ChromeInsetReportProviderProps): React.JSX.Element {
  return React.createElement(
    ChromeInsetReportContext.Provider,
    {value: report},
    children,
  );
}

/**
 * Drawn chrome reports the height it covers at `edge` of the enclosing screen (0 or unmount = none); inert without a host.
 * The height is what it covers BEYOND the screen's base inset at that edge (`useScreenBaseInsets()`): a header drawn
 * under the status bar reports its rows, not the status bar the screen already has; the router's drawn header and the
 * screen helpers (ScreenScroll, useScreenScrollProps, useScreenContentStyle) count the base once, on both platforms.
 */
export function useReportChromeInset(
  edge: InsetEdge,
  height: number,
  options?: ChromeInsetReportOptions,
): void {
  const report = useContext(ChromeInsetReportContext);
  const [id] = useState(() => ({}));
  const ridesKeyboard = options?.ridesKeyboard === true;
  useLayoutEffect(() => {
    if (!report || height <= 0) {
      return undefined;
    }
    return report(
      edge,
      id,
      height,
      ridesKeyboard ? {ridesKeyboard: true} : undefined,
    );
  }, [report, edge, id, height, ridesKeyboard]);
}

/**
 * The window's own insets for a surface that spans the window (a sheet, a modal window): a screen whose host pads some
 * edges natively gives its content 0 there (the content is inside the padding), but a sheet opened from that content
 * still covers the whole window. The screen keeps the window's insets and measured safe area here; spanning surfaces
 * read them with `useWindowInsetsSnapshot()` at their own place in the tree and re-provide them around their content
 * with `WindowInsetsRestore` (also where the content renders in a shared window elsewhere).
 */
export interface WindowInsetsSnapshot {
  readonly insets: Insets4;
  readonly safeArea: EdgeInsets | null;
}

const WindowInsetsContext = createContext<WindowInsetsSnapshot | null>(null);
WindowInsetsContext.displayName = 'WindowInsetsContext';

/** For the router's screens: the window's insets kept for spanning surfaces (null: nothing kept here). */
export function WindowInsetsProvider({
  value,
  children,
}: {
  value: WindowInsetsSnapshot | null;
  children: React.ReactNode;
}): React.JSX.Element {
  return React.createElement(WindowInsetsContext.Provider, {value}, children);
}

/** The window's insets an enclosing padded screen kept (null: none kept). */
export function useKeptWindowInsets(): WindowInsetsSnapshot | null {
  return useContext(WindowInsetsContext);
}

/** The window's insets at this place: the ones a padded screen kept, else the current ones. */
export function useWindowInsetsSnapshot(): WindowInsetsSnapshot {
  const kept = useContext(WindowInsetsContext);
  const insets = useInsets();
  const safeArea = useContext(SafeAreaInsetsContext);
  return useMemo(() => kept ?? {insets, safeArea}, [kept, insets, safeArea]);
}

/** Re-provides a snapshot's insets and measured safe area around a spanning surface's content (chrome unchanged). */
export function WindowInsetsRestore({
  value,
  children,
}: {
  value: WindowInsetsSnapshot;
  children: React.ReactNode;
}): React.JSX.Element {
  const chrome = useChromeInsets();
  return React.createElement(InsetsProvider, {
    insets: value.insets,
    chrome,
    children: React.createElement(
      SafeAreaInsetsContext.Provider,
      {value: value.safeArea},
      children,
    ),
  });
}
