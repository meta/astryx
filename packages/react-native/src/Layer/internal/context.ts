// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayerProvider's internal contexts (not exported from the package; other folders import them).
 * - LayerContext: present/dismiss plus `subscribeTouch`, which tells a tap-opened surface that a new touch
 *   started anywhere under the root, so it can close (touch platforms have no "click outside"), and
 *   `holdDismissShield`, which a surface that closes on an outside tap holds while it is open: the provider then lays a
 *   touch-catching shield over the app, under the layers, so the tap that dismisses the surface goes nowhere else
 *   (rules.md R13; UIKit popovers and menus swallow their dismissing tap), optionally leaving the surface's own trigger
 *   uncovered (a Typeahead's field); and `holdModal`, which a surface that is
 *   modal for assistive technology (a picker's option list) holds while it is open: the layer host is then the
 *   accessibility modal (`accessibilityViewIsModal`), so VoiceOver reads only the layers, not the app beside them.
 * - LayerFrameContext: where the layer host sits in the window, so a surface can turn a measureInWindow
 *   anchor into host coordinates, and the safe bounds it must stay inside (app-fed insets, DECISIONS B3), ending at
 *   the docked software keyboard's top while it is up (platform/keyboard), so no layer is drawn behind it.
 * - LayerToastContext: the provider's `toast` config resolved with core's defaults (bottomEnd, 5 visible, no inset):
 *   the toast region places its stack by it and a Toast swipes toward its edge.
 * - PresentedLayerContext: true around a LayerProvider that a presented surface hosts above the layer under it (a
 *   natively presented modal route, a modal sheet's window). That provider registers with the one under it while it is
 *   up, and a toast raised under it shows in it (`topmost`): the page beneath is covered, so a toast there would be
 *   invisible. Popovers and menus stay in their trigger's layer. A provider resets it for its own subtree.
 * - AnnounceWindow and writeAssertive: each window's assertive announcement region on Android (below; src/internal/a11y
 *   writes to it).
 */
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import type {GestureResponderEvent} from 'react-native';
import {isIOS} from '../../platform/constants';
import type {Insets4} from '../../platform/insets';
import type {LayerToastConfig} from '../LayerProvider.contract';
import type {Rect} from '../../Tooltip/internal/place';

export interface LayerApi {
  /** Shows `render()` above the app, after earlier layers; presenting an existing key replaces it in place. */
  present(key: string, render: () => React.ReactNode): void;
  /** Removes the layer with this key; unknown keys are ignored. */
  dismiss(key: string): void;
}

export interface LayerContextValue extends LayerApi {
  /** Hears every touch that starts under the root (its start event: a listener may claim that touch, platform/gestureOwner). */
  subscribeTouch(listener: (event: GestureResponderEvent) => void): () => void;
  /**
   * While held (until the returned release runs), a shield under the layers takes every touch outside them. With
   * `passthrough` (a rectangle in window coordinates: the open surface's own trigger, such as a Typeahead's field) the
   * shield leaves that rectangle uncovered, so a touch there reaches the trigger (UIKit popovers' passthrough views):
   * a tap on the focused field brings its keyboard back instead of being swallowed as a dismissing tap.
   */
  holdDismissShield(passthrough?: Rect | null): () => void;
  /**
   * While held, the layer host is the accessibility modal (iOS `accessibilityViewIsModal`; the app beside the host is
   * its sibling, so VoiceOver ignores it): a modal surface in a layer keeps the screen reader inside the layers.
   */
  holdModal(): () => void;
  /** A presented surface's provider registers here while it is up (PresentedLayerContext); the newest is on top. */
  registerPresented?(child: LayerContextValue): () => void;
  /** Where a toast raised in this layer shows: the topmost presented layer above it, else this layer. */
  topmost?(): LayerContextValue;
  /** Hears every change of `topmost()` (a presented layer above registering or leaving, at any depth). */
  subscribeTopmost?(listener: () => void): () => void;
}

export const LayerContext = React.createContext<LayerContextValue | null>(null);
LayerContext.displayName = 'AstryxLayerContext';

export interface LayerFrame {
  /** The host's rectangle in window coordinates. */
  readonly window: Rect;
  /**
   * The host-local area a surface stays inside: the host minus whatever part of the safe-area insets overlaps it, and
   * minus the part the docked software keyboard covers.
   */
  readonly safe: Rect;
  /**
   * The safe area less the app's chrome that reaches into the host (InsetsProvider `chrome`: a transparent navigation
   * bar over the top, a floating tab bar over the bottom): where an anchored surface (a popover, a menu) is placed, so
   * it never opens under the bars. Toasts add the chrome to `safe` themselves. Absent in a frame built without it.
   */
  readonly clear?: Rect;
  /**
   * The chrome `clear` was computed with (InsetsProvider `chrome` merged with the bars the focused screens report,
   * platform/barsRegistry), in dp beyond the safe area. Absent where no chrome reaches the provider.
   */
  readonly chrome?: Insets4;
  /**
   * The native part of `chrome` (a system navigation bar, a system tab bar; iOS). Absent when no native bar reported.
   * `top` is the part of the top native bar's window band that reaches into the host below `safe.y` (as `clear` is
   * clipped), so a host offset in the window (a sheet's layers, a namespaced runtime's surface) gets its own bar's band, not the
   * window's.
   */
  readonly nativeBars?: Insets4;
}

export const LayerFrameContext = React.createContext<LayerFrame | null>(null);
LayerFrameContext.displayName = 'AstryxLayerFrameContext';

const NO_CHROME: Insets4 = {top: 0, right: 0, bottom: 0, left: 0};
/**
 * The nearest LayerProvider's chrome for its subtree (item 4): its InsetsProvider `chrome` merged with
 * the bars the focused screens report (platform/barsRegistry; iOS), recomputed while a layer is presented. A presenter
 * that sizes itself before it is drawn in the host (the no-scrim sheet) reads it beside the chrome at its own place: a
 * surface mounted outside the focused screen (beside the navigator, or in a screen that hosts a tab navigator) sees
 * the focused screen's bars only here.
 */
export interface LayerChrome {
  /** The merged chrome as of the provider's last render (it re-renders for a report while a layer is presented). */
  readonly chrome: Insets4;
  /**
   * The merged chrome now, read from the reports as they stand: for a presenter's first render, before it is presented,
   * and for a holder in the host while the bars change. It reads the provider's report ref during render: sound under
   * React Native's synchronous rendering here; a render React discarded could have read a report a later commit
   * removes, and the provider's re-render for that report (the `chrome` subscription) corrects it.
   */
  current(): Insets4;
  /**
   * While held (until the returned release runs), the provider re-renders for every report even with nothing presented,
   * so `chrome` stays live: for an in-page surface that rests on the bars but is not a layer (InlineSheet).
   */
  watch(): () => void;
}
const NO_LAYER_CHROME: LayerChrome = {
  chrome: NO_CHROME,
  current: () => NO_CHROME,
  watch: () => () => {},
};
export const LayerChromeContext =
  React.createContext<LayerChrome>(NO_LAYER_CHROME);
LayerChromeContext.displayName = 'AstryxLayerChromeContext';

export function useLayerChrome(): LayerChrome {
  return React.useContext(LayerChromeContext);
}

/**
 * Host-local safe bounds: the host rectangle less the window insets that reach into it. An inset reaches into the host
 * at an edge only when that edge of the host lies inside the inset's band at the window's edge (a host that covers the
 * window: every inset). A host whose edge lies beyond the window — a doc-site stage further down or up a scrolled page
 * — has no inset at that edge: its own bounds are what a layer anchors to there (G2: a bottom toast in an off-window
 * stage was lifted by the whole stage height, above the stage).
 */
export function safeBounds(
  host: Rect,
  insets: Insets4,
  windowSize: {width: number; height: number},
): Rect {
  const reach = (edge: number, band: number) =>
    edge > 0 && edge <= band ? edge : 0;
  // How far each host edge sits inside the window's inset band at that side (0 when it is clear of the band or beyond
  // the window).
  const left = reach(insets.left - host.x, insets.left);
  const top = reach(insets.top - host.y, insets.top);
  const right = reach(
    host.x + host.width - (windowSize.width - insets.right),
    insets.right,
  );
  const bottom = reach(
    host.y + host.height - (windowSize.height - insets.bottom),
    insets.bottom,
  );
  return {
    x: left,
    y: top,
    width: Math.max(0, host.width - left - right),
    height: Math.max(0, host.height - top - bottom),
  };
}

/**
 * Safe bounds less the docked software keyboard: the bottom edge moves up to the keyboard's top (window coordinates)
 * where it reaches into the host. A keyboard below the host (Android adjustResize: the window already ends above it)
 * changes nothing.
 */
export function aboveKeyboard(
  safe: Rect,
  host: Rect,
  keyboardTop: number | null,
  keyboardChrome = 0,
): Rect {
  if (keyboardTop === null) {
    return safe;
  }
  // Chrome that rides the keyboard (a keyboard accessory's composer) sits on it: the clear area ends above that too.
  const top = keyboardTop - host.y - Math.max(0, keyboardChrome);
  if (top >= safe.y + safe.height) {
    return safe;
  }
  return {...safe, height: Math.max(0, top - safe.y)};
}

/** A window-coordinate rectangle in host coordinates. */
export function toHost(rect: Rect, frame: LayerFrame): Rect {
  return {
    x: rect.x - frame.window.x,
    y: rect.y - frame.window.y,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * The native bars' bands in host coordinates (item 4): from the host's top edge to the bottom of a reported top
 * native bar, and from the top of a reported bottom native bar to the host's bottom edge. Empty without `nativeBars`.
 */
export function nativeBarBands(frame: LayerFrame): Rect[] {
  const bars = frame.nativeBars;
  if (!bars) {
    return [];
  }
  const bands: Rect[] = [];
  const width = frame.window.width;
  if (bars.top > 0) {
    bands.push({x: 0, y: 0, width, height: frame.safe.y + bars.top});
  }
  if (bars.bottom > 0) {
    const top = frame.safe.y + frame.safe.height - bars.bottom;
    bands.push({
      x: 0,
      y: top,
      width,
      height: Math.max(0, frame.window.height - top),
    });
  }
  return bands;
}

/** Whether a host-local rectangle reaches into a native bar's band (by more than half a point). */
export function overlapsNativeBar(rect: Rect, frame: LayerFrame): boolean {
  const slop = 0.5;
  return nativeBarBands(frame).some(
    band =>
      rect.width > 0 &&
      rect.height > 0 &&
      rect.x < band.x + band.width - slop &&
      rect.x + rect.width > band.x + slop &&
      rect.y < band.y + band.height - slop &&
      rect.y + rect.height > band.y + slop,
  );
}

const warnedOverBars = new Set<string>();

/** Test hook: forget which components already warned. */
export function resetNativeBarWarnings(): void {
  warnedOverBars.clear();
}

/**
 * Development warning (iOS, item 4: no drawn layer above a native bar): a layer surface placed at `rect` (host
 * coordinates; null while unplaced) that reaches into a reported native bar's band warns once per component. A
 * library surface places inside `frame.clear`, so this fires only when one cannot fit there (or an app's own layer
 * covers a bar): such content belongs in a UIKit presentation (the presentation host, a modal), not over the bar.
 */
export function useNativeBarWarning(
  component: string,
  rect: Rect | null,
  frame: LayerFrame | null,
): void {
  const over =
    __DEV__ &&
    isIOS() &&
    rect !== null &&
    frame !== null &&
    overlapsNativeBar(rect, frame);
  React.useEffect(() => {
    if (!over || warnedOverBars.has(component)) {
      return;
    }
    warnedOverBars.add(component);
    console.warn(
      `Astryx: ${component} draws over a native bar (a system navigation or tab bar). A drawn layer never sits above a native bar: place it inside the layer frame's clear area, or present it through the presentation host or a modal.`,
    );
  }, [over, component]);
}

export function useLayerContext(): LayerContextValue | null {
  return React.useContext(LayerContext);
}

export const PresentedLayerContext = React.createContext(false);
PresentedLayerContext.displayName = 'AstryxPresentedLayerContext';

const noSubscription = () => () => {};
/**
 * The layer a toast raised under `layer` shows in: the topmost presented layer above it (a modal route's or a modal
 * sheet's), else `layer` itself; follows presentations coming and going.
 */
export function useTopmostLayer(
  layer: LayerContextValue | null,
): LayerContextValue | null {
  const subscribe = layer?.subscribeTopmost ?? noSubscription;
  const read = () => (layer?.topmost ? layer.topmost() : layer);
  return React.useSyncExternalStore(subscribe, read, read);
}

export function useLayerFrame(): LayerFrame | null {
  return React.useContext(LayerFrameContext);
}

export type ToastPosition = NonNullable<LayerToastConfig['position']>;
export interface ResolvedToastConfig {
  readonly position: ToastPosition;
  readonly maxVisible: number;
  readonly inset: {
    readonly top: number;
    readonly bottom: number;
    readonly start: number;
    readonly end: number;
  };
}
/** core LayerToastConfig defaults: position 'bottomEnd', maxVisible 5, no extra inset. */
export const DEFAULT_TOAST_CONFIG: ResolvedToastConfig = {
  position: 'bottomEnd',
  maxVisible: 5,
  inset: {top: 0, bottom: 0, start: 0, end: 0},
};

export function resolveToastConfig(
  config: LayerToastConfig | undefined,
): ResolvedToastConfig {
  if (!config) {
    return DEFAULT_TOAST_CONFIG;
  }
  const inset = config.inset ?? {};
  return {
    position: config.position ?? DEFAULT_TOAST_CONFIG.position,
    maxVisible: config.maxVisible ?? DEFAULT_TOAST_CONFIG.maxVisible,
    inset: {
      top: inset.top ?? 0,
      bottom: inset.bottom ?? 0,
      start: inset.start ?? 0,
      end: inset.end ?? 0,
    },
  };
}

export const LayerToastContext =
  React.createContext<ResolvedToastConfig>(DEFAULT_TOAST_CONFIG);
LayerToastContext.displayName = 'AstryxLayerToastContext';

export function useLayerToastConfig(): ResolvedToastConfig {
  return React.useContext(LayerToastContext);
}

// The assertive announcement channel on Android. React Native's Android announcement drops the queue option, so
// TalkBack queues it. A change in an assertive live region stops TalkBack's current speech instead. Each window has one
// region. The windows are the root LayerProvider, a presented surface's LayerProvider, ModalWindow, and on Android
// Lightbox and the AppShell drawer. A LayerProvider nested in a page has none. The deepest window takes the words;
// between windows at one depth, the one mounted last does.

const ANNOUNCE_CLEAR_DELAY_MS = 2000;

const AnnounceDepthContext = React.createContext(0);
AnnounceDepthContext.displayName = 'AstryxAnnounceDepthContext';

interface AnnounceRegionEntry {
  readonly depth: number;
  readonly order: number;
  readonly clear: () => void;
  readonly put: (text: string) => void;
}

const announceRegions = new Set<AnnounceRegionEntry>();
let announceMountOrder = 0;
let announcePending: string[] = [];
let announceFrame: number | null = null;
let announceClearTimer: ReturnType<typeof setTimeout> | null = null;
let announceWritten: AnnounceRegionEntry | null = null;

function topAnnounceRegion(): AnnounceRegionEntry | null {
  let best: AnnounceRegionEntry | null = null;
  for (const region of announceRegions) {
    if (
      best === null ||
      region.depth > best.depth ||
      (region.depth === best.depth && region.order > best.order)
    ) {
      best = region;
    }
  }
  return best;
}

function scheduleAnnounceClear(): void {
  if (announceClearTimer !== null) {
    clearTimeout(announceClearTimer);
  }
  // Empties the region after the last message, so a later swipe through the screen does not find old words.
  announceClearTimer = setTimeout(() => {
    announceClearTimer = null;
    announceWritten?.clear();
    announceWritten = null;
  }, ANNOUNCE_CLEAR_DELAY_MS);
}

/**
 * Puts `message` in the top window's assertive region (Android). Returns false when no region is mounted, so the
 * caller speaks it another way.
 */
export function writeAssertive(message: string): boolean {
  const target = topAnnounceRegion();
  if (target === null) {
    return false;
  }
  if (!announcePending.includes(message)) {
    announcePending.push(message);
  }
  if (announceFrame === null) {
    // Clear now and write on the next frame, in the other slot: the same words again are then a change that TalkBack
    // reads.
    if (announceWritten !== null && announceWritten !== target) {
      announceWritten.clear();
    }
    target.clear();
    announceWritten = target;
    announceFrame = requestAnimationFrame(() => {
      announceFrame = null;
      const text = announcePending.join(' ');
      announcePending = [];
      const region = topAnnounceRegion();
      if (region !== null) {
        region.put(text);
        announceWritten = region;
      }
    });
  }
  scheduleAnnounceClear();
  return true;
}

interface AnnounceSlots {
  readonly words: readonly [string, string];
  readonly last: 0 | 1;
}

const EMPTY_SLOTS: AnnounceSlots = {words: ['', ''], last: 1};

function AnnounceRegion({depth}: {depth: number}): React.JSX.Element {
  const [slots, setSlots] = React.useState(EMPTY_SLOTS);
  React.useEffect(() => {
    announceMountOrder += 1;
    const region: AnnounceRegionEntry = {
      depth,
      order: announceMountOrder,
      clear: () =>
        setSlots(current =>
          current.words[0] === '' && current.words[1] === ''
            ? current
            : {words: ['', ''], last: current.last},
        ),
      put: text =>
        setSlots(current =>
          current.last === 0
            ? {words: ['', text], last: 1}
            : {words: [text, ''], last: 0},
        ),
    };
    announceRegions.add(region);
    return () => {
      announceRegions.delete(region);
      if (announceWritten === region) {
        announceWritten = null;
      }
    };
  }, [depth]);
  // Two slots, written in turn. A message goes into the slot that the message before it emptied. So the same words
  // again are still a change, even when the clear and the write reach the native view together.
  return React.createElement(
    View,
    {
      collapsable: false,
      pointerEvents: 'none',
      style: announceStyles.region,
      testID: 'astryx-announce-assertive',
    },
    announceSlot(slots.words[0], 0),
    announceSlot(slots.words[1], 1),
  );
}

// TalkBack reads a live region's children only when they are visible, so the words are the slot's own label. The
// label is an empty string, never undefined: a removed label stays on the native view, so a clear never reached it.
// `collapsable={false}` keeps a View with no paint in the native tree.
function announceSlot(words: string, index: 0 | 1): React.JSX.Element {
  return React.createElement(View, {
    key: index,
    accessibilityLabel: words,
    accessibilityLiveRegion: 'assertive',
    collapsable: false,
    style: announceStyles.region,
    testID: 'astryx-announce-assertive-slot',
  });
}

/**
 * A window's content, and on Android the window's assertive announcement region after it, one window deeper.
 * With `isWindow={false}`, it passes through when a window region is above it. A LayerProvider that is not a window
 * root uses that, so a provider nested in a page never takes the page's messages.
 */
export function AnnounceWindow({
  children,
  isWindow = true,
}: {
  children: React.ReactNode;
  isWindow?: boolean;
}): React.JSX.Element {
  const outer = React.useContext(AnnounceDepthContext);
  const isAndroid = Platform.select({android: true, default: false});
  // One element shape either way, so a provider that stops being a window (a closing sheet) keeps its content mounted.
  const hasRegion = isWindow || outer === 0;
  const depth = hasRegion ? outer + 1 : outer;
  return React.createElement(
    AnnounceDepthContext.Provider,
    {value: depth},
    children,
    hasRegion && isAndroid
      ? React.createElement(AnnounceRegion, {depth})
      : null,
  );
}

// One point at the parent's top start corner: TalkBack reads a live region only while it is on screen.
const announceStyles = StyleSheet.create({
  region: {
    position: 'absolute',
    top: 0,
    start: 0,
    width: 1,
    height: 1,
  },
});
