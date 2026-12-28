// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayerProvider — the app's overlay root (core LayerProvider): non-modal layers float above the app here, and
 * it mounts the TooltipHost that every `useTooltipTrigger` control talks to.
 * @input children (the app), toast (core LayerToastConfig: position, maxVisible, inset); id/isHidden
 * @output A root View holding the app and, above it, a touch-transparent host for `useLayer()` layers and the
 *   tooltip surface; while a surface that closes on an outside tap is open (a popover, menu, context menu, HoverCard,
 *   tap-opened tooltip, picker list), a dismiss shield under the layers that takes the dismissing touch, so it never
 *   reaches the view under it; while a modal surface is open (a picker's option list) the host is the
 *   accessibility modal (iOS `accessibilityViewIsModal`: VoiceOver ignores the app beside it); LayerContext,
 *   LayerFrameContext (safe bounds ending at the docked software keyboard) and TooltipHostContext for the subtree,
 *   and the gesture-owner registry (a nested provider passes its parent's through); on Android, the window's
 *   assertive announcement region when it is a window root (the app's, a presented surface's)
 * @position Mounted once by the app inside AstryxProvider (and InsetsProvider); nearest provider wins (core passes a
 *   nested provider through). `toast` places the toast region; core's `inset` (numbers or CSS lengths) is not in the
 *   generated contract.
 * RN/system control: modal surfaces (Dialog, Drawer, BottomSheet) use RN `Modal`, but a Modal takes focus and
 *   touches from the app, which a tooltip, popover or toast must not; so the host is a plain absolute-fill View with
 *   `pointerEvents: 'box-none'`.
 * Bars: the host is a later sibling of the navigator's stack and tab hosts, so on iOS it draws above the system
 *   bars. It never covers them on purpose: surfaces that cover the bars present through UIKit (the presentation host,
 *   or RN `Modal`), and the in-page surfaces here place inside the frame's `clear` area — the safe area less the
 *   InsetsProvider `chrome` and the bars the focused screens report (iOS only).
 * Composition: React context; layers render in present() order; a floating surface (menu, popover, tooltip) wraps
 *   what it presents in its presenter's theme (the theme read where the surface opens, not this provider's); other
 *   layers present without it.
 */
import React from 'react';
import {useWindowDimensions, View} from 'react-native';
import type {
  GestureResponderEvent,
  HostInstance,
  LayoutChangeEvent,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  TooltipHostContext,
  type TooltipAnchor,
  type TooltipHost,
} from '../internal/tooltip';
import {GestureOwnerProvider} from '../platform/gestureOwner';
import {useChromeInsets, useInsets, ZERO_INSETS} from '../platform/insets';
import type {Insets4} from '../platform/insets';
import {
  BarsRegistryContext,
  isZeroInsets,
  maxInsets,
  sameInsets,
  type BarsRegistry,
  type BarsReport,
} from '../platform/barsRegistry';
import {BottomBarAwayContext} from '../internal/bottomBarAway';
import {TopChromeAwayContext} from '../internal/headerCollapse';
import {useKeyboardFrame} from '../platform/keyboard';
import type {Rect} from '../Tooltip/internal/place';
import {TooltipSurface} from '../Tooltip/internal/TooltipSurface';
import {
  aboveKeyboard,
  AnnounceWindow,
  LayerChromeContext,
  LayerContext,
  LayerFrameContext,
  LayerToastContext,
  PresentedLayerContext,
  resolveToastConfig,
  safeBounds,
  toHost,
  useLayerContext,
  type LayerApi,
  type LayerContextValue,
  type LayerFrame,
} from './internal/context';
import type {LayerProviderCoreProps} from './LayerProvider.contract';
import {useLayerProviderStyles} from './LayerProvider.styles';
import {
  HeaderPlacementContext,
  HeaderScreenContext,
} from '../AppHeader/internal/screenBar';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {INSPECT_NO_HOST} from '../platform/inspect/registry';

export type LayerProviderProps = LayerProviderCoreProps & RNBaseProps;
export type {LayerApi};

interface Entry {
  key: string;
  render: () => React.ReactNode;
}

const NO_LAYER: LayerApi = {present() {}, dismiss() {}};
const claimTouch = () => true;
const keepTouch = () => false;

/** The nearest LayerProvider's present/dismiss; without one, both do nothing. */
export function useLayer(): LayerApi {
  const context = useLayerContext();
  return React.useMemo(
    () =>
      context ? {present: context.present, dismiss: context.dismiss} : NO_LAYER,
    [context],
  );
}

export function LayerProvider({
  children,
  toast,
  id,
  isHidden,
}: LayerProviderProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  // Infrastructure (the overlay host around a whole page), like the context providers: never outlined.
  useInspectable('LayerProvider', INSPECT_NO_HOST);
  const styles = useLayerProviderStyles();
  // The provider under this one, and whether a presented surface hosts this one (it then registers with that one).
  const outer = useLayerContext();
  const isPresentedLayer = React.useContext(PresentedLayerContext);
  const insets = useInsets();
  // Hide-on-scroll can slide the screen's bottom bar away, and a large title can collapse its header. The chrome keeps
  // their room, so content does not jump. Layers take the part of that room that nothing covers now.
  const screenChrome = useChromeInsets();
  const barAway = React.useContext(BottomBarAwayContext);
  const topAway = React.useContext(TopChromeAwayContext);
  const providedChrome = React.useMemo<Insets4>(() => {
    if (topAway <= 0 && barAway <= 0) {
      return screenChrome;
    }
    const less = {
      ...screenChrome,
      top: Math.max(0, screenChrome.top - topAway),
      bottom: Math.max(0, screenChrome.bottom - barAway),
    };
    return isZeroInsets(less) ? ZERO_INSETS : less;
  }, [screenChrome, topAway, barAway]);
  // Bars the focused screens report (platform/barsRegistry; iOS): the navigator's native bars and drawn chrome, which
  // the provider's own InsetsProvider `chrome` cannot see from above the navigator. Reports land in a ref; the provider
  // re-renders for one only while something is presented (the frame is read only by presented layers), so focus and
  // insets changes on a page with no open layer cost no render here.
  const reports = React.useRef(new Map<object, BarsReport>());
  const [reportsVersion, setReportsVersion] = React.useState(0);
  const isPresenting = React.useRef(false);
  const registry = React.useMemo<BarsRegistry>(
    () => ({
      report(reporter, bars) {
        const current = reports.current.get(reporter);
        if (!(
          current &&
          sameInsets(current.chrome, bars.chrome) &&
          sameInsets(current.native, bars.native) &&
          (current.keyboardChrome ?? 0) === (bars.keyboardChrome ?? 0)
        )) {
          reports.current.set(reporter, bars);
          if (isPresenting.current) {
            setReportsVersion(version => version + 1);
          }
        }
        return () => {
          if (!reports.current.delete(reporter)) {
            return;
          }
          if (isPresenting.current) {
            setReportsVersion(version => version + 1);
          }
        };
      },
    }),
    [],
  );
  const [layers, setLayers] = React.useState<readonly Entry[]>([]);
  const [tip, setTip] = React.useState<{
    words: string;
    anchor: TooltipAnchor;
  } | null>(null);
  // In-page surfaces that are not layers but rest on the bars (InlineSheet) watch them: they count as presenting.
  const [watchers, setWatchers] = React.useState(0);
  const presenting = layers.length > 0 || tip !== null || watchers > 0;
  isPresenting.current = presenting;
  // Read when something is presented (and again for every report while it is): `presenting` and `reportsVersion` are
  // the keys; the reports themselves are in the ref.
  const chrome = React.useMemo<Insets4>(
    () => {
      if (!presenting || reports.current.size === 0) {
        return providedChrome;
      }
      const merged = maxInsets(
        [...reports.current.values()].map(entry => entry.chrome),
        providedChrome,
      );
      return isZeroInsets(merged) ? ZERO_INSETS : merged;
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- reportsVersion stands for the ref's contents
    [presenting, reportsVersion, providedChrome],
  );
  // The merged chrome now (InsetsProvider chrome and every report in the ref), for a presenter's first render and a
  // holder's render in the host. Presenters call it during render, so it reads refs in render: fine under the synchronous
  // renderer; a discarded render's read is corrected by the re-render a report triggers (LayerChrome `current`).
  const providedChromeRef = React.useRef(providedChrome);
  providedChromeRef.current = providedChrome;
  const currentChrome = React.useCallback((): Insets4 => {
    if (reports.current.size === 0) {
      return providedChromeRef.current;
    }
    const merged = maxInsets(
      [...reports.current.values()].map(entry => entry.chrome),
      providedChromeRef.current,
    );
    return isZeroInsets(merged) ? ZERO_INSETS : merged;
  }, []);
  const watchBars = React.useCallback(() => {
    setWatchers(count => count + 1);
    let held = true;
    return () => {
      if (!held) {
        return;
      }
      held = false;
      setWatchers(count => count - 1);
    };
  }, []);
  const layerChrome = React.useMemo(
    () => ({chrome, current: currentChrome, watch: watchBars}),
    [chrome, currentChrome, watchBars],
  );
  const nativeBars = React.useMemo<Insets4 | null>(
    () => {
      if (!presenting || reports.current.size === 0) {
        return null;
      }
      const merged = maxInsets(
        [...reports.current.values()].map(entry => entry.native),
        ZERO_INSETS,
      );
      return isZeroInsets(merged) ? null : merged;
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- reportsVersion stands for the ref's contents
    [presenting, reportsVersion],
  );
  // The bottom chrome riding the keyboard (the focused screens' keyboard accessories): cleared above the keyboard too.
  const keyboardChrome = React.useMemo<number>(
    () => {
      if (!presenting || reports.current.size === 0) {
        return 0;
      }
      return Math.max(
        0,
        ...[...reports.current.values()].map(
          entry => entry.keyboardChrome ?? 0,
        ),
      );
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- reportsVersion stands for the ref's contents
    [presenting, reportsVersion],
  );
  const windowSize = useWindowDimensions();
  const keyboard = useKeyboardFrame();
  const [hostRect, setHostRect] = React.useState<Rect | null>(null);
  const hostRef = React.useRef<HostInstance>(null);
  const touchListeners = React.useRef(
    new Set<(event: GestureResponderEvent) => void>(),
  );
  const [shields, setShields] = React.useState(0);
  // Triggers the shield leaves uncovered (holdDismissShield's `passthrough`, window coordinates); the newest one counts.
  const [passthroughs, setPassthroughs] = React.useState<
    ReadonlyArray<{token: object; rect: Rect}>
  >([]);
  // Modal surfaces open in the layers (a picker's option list): the host is then the accessibility modal.
  const [modals, setModals] = React.useState(0);
  // The touch the shield took: the shield stays until that touch ends, even when the surface closes at its start, so
  // the rest of the dismissing touch (its moves, its release) reaches nothing under it either.
  const [shieldTouch, setShieldTouch] = React.useState(false);
  const shieldHandlers = React.useMemo(
    () => ({
      onStartShouldSetResponder: claimTouch,
      onResponderTerminationRequest: keepTouch,
      onResponderGrant: () => setShieldTouch(true),
      onResponderRelease: () => setShieldTouch(false),
      onResponderTerminate: () => setShieldTouch(false),
    }),
    [],
  );

  // Presented layers above this one (newest last) and who hears `topmost()` change.
  const presentedAbove = React.useRef<
    Array<{child: LayerContextValue; off: () => void}>
  >([]);
  const topmostListeners = React.useRef(new Set<() => void>());
  const api = React.useMemo<LayerContextValue>(() => {
    const notifyTopmost = () => {
      for (const listener of [...topmostListeners.current]) {
        listener();
      }
    };
    const value: LayerContextValue = {
      present(key, render) {
        setLayers(previous => {
          const index = previous.findIndex(entry => entry.key === key);
          if (index < 0) {
            return [...previous, {key, render}];
          }
          const next = previous.slice();
          next[index] = {key, render};
          return next;
        });
      },
      dismiss(key) {
        setLayers(previous =>
          previous.some(entry => entry.key === key)
            ? previous.filter(entry => entry.key !== key)
            : previous,
        );
      },
      subscribeTouch(listener) {
        touchListeners.current.add(listener);
        return () => {
          touchListeners.current.delete(listener);
        };
      },
      holdDismissShield(passthrough) {
        setShields(count => count + 1);
        const token = {};
        if (passthrough) {
          setPassthroughs(list => [...list, {token, rect: passthrough}]);
        }
        let held = true;
        return () => {
          if (!held) {
            return;
          }
          held = false;
          setShields(count => count - 1);
          if (passthrough) {
            setPassthroughs(list =>
              list.filter(entry => entry.token !== token),
            );
          }
        };
      },
      holdModal() {
        setModals(count => count + 1);
        let held = true;
        return () => {
          if (!held) {
            return;
          }
          held = false;
          setModals(count => count - 1);
        };
      },
      registerPresented(child) {
        const entry = {
          child,
          off: child.subscribeTopmost
            ? child.subscribeTopmost(notifyTopmost)
            : () => {},
        };
        presentedAbove.current = [...presentedAbove.current, entry];
        notifyTopmost();
        return () => {
          if (!presentedAbove.current.includes(entry)) {
            return;
          }
          entry.off();
          presentedAbove.current = presentedAbove.current.filter(
            item => item !== entry,
          );
          notifyTopmost();
        };
      },
      topmost() {
        const top = presentedAbove.current[presentedAbove.current.length - 1];
        if (!top) {
          return value;
        }
        return top.child.topmost ? top.child.topmost() : top.child;
      },
      subscribeTopmost(listener) {
        topmostListeners.current.add(listener);
        return () => {
          topmostListeners.current.delete(listener);
        };
      },
    };
    return value;
  }, []);
  // Presented layers: a provider a presented surface hosts (PresentedLayerContext: a natively presented modal route, a
  // modal sheet's window) registers with the provider under it while it is up; a toast raised under it shows in the
  // topmost one (the page beneath is covered). Popovers and menus stay with their trigger's layer.
  React.useEffect(() => {
    if (!isPresentedLayer || !outer?.registerPresented) {
      return undefined;
    }
    return outer.registerPresented(api);
  }, [isPresentedLayer, outer, api]);

  const host = React.useMemo<TooltipHost>(
    () => ({
      show: (words, anchor) => setTip({words, anchor}),
      hide: () => setTip(null),
    }),
    [],
  );

  const onTouchStart = React.useCallback((event: GestureResponderEvent) => {
    for (const listener of [...touchListeners.current]) {
      listener(event);
    }
  }, []);
  // A control's held tooltip (useTooltipTrigger, the TooltipHost) is an open tooltip too: while it shows, the shield
  // is up, so a second finger elsewhere reaches nothing under it.

  const measureHost = React.useCallback(() => {
    hostRef.current?.measureInWindow((x, y, width, height) =>
      setHostRect(previous =>
        previous &&
        previous.x === x &&
        previous.y === y &&
        previous.width === width &&
        previous.height === height
          ? previous
          : {x, y, width, height},
      ),
    );
  }, []);
  const onHostLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const {width, height} = event.nativeEvent.layout;
      setHostRect(previous => ({
        x: previous?.x ?? 0,
        y: previous?.y ?? 0,
        width,
        height,
      }));
      measureHost();
    },
    [measureHost],
  );
  // A host inside a scrolling page (a doc-site stage) moves without a layout: measure it again whenever the layers
  // change, so a layer presented now (a toast raised after the page scrolled) is placed against where the host is now.
  React.useEffect(() => {
    if (layers.length > 0) {
      measureHost();
    }
  }, [layers, measureHost]);

  // Until the host has measured itself, assume it covers the window from its origin.
  const frame = React.useMemo<LayerFrame>(() => {
    const windowRect = hostRect ?? {
      x: 0,
      y: 0,
      width: windowSize.width,
      height: windowSize.height,
    };
    const safe = aboveKeyboard(
      safeBounds(windowRect, insets, windowSize),
      windowRect,
      keyboard.top,
    );
    if (chrome === ZERO_INSETS) {
      return {window: windowRect, safe};
    }
    // The bands at each window edge are the safe area plus the chrome over it; they reach into the host as the insets do.
    // With the keyboard up, chrome that rides it (a composer in a keyboard accessory) sits on the keyboard: the clear
    // area ends above the keyboard and that chrome, never at the keyboard's top under the composer.
    const bands = {
      top: insets.top + chrome.top,
      right: insets.right + chrome.right,
      bottom: insets.bottom + chrome.bottom,
      left: insets.left + chrome.left,
    };
    const clear = aboveKeyboard(
      safeBounds(windowRect, bands, windowSize),
      windowRect,
      keyboard.top,
      keyboardChrome,
    );
    if (!nativeBars) {
      return {window: windowRect, safe, clear, chrome};
    }
    // The top native bar's band is a window band too: its part inside the host below `safe.y`, clipped as `clear` is
    // (a host offset in the window — a sheet's layers, a namespaced runtime's surface — sees its own bar there, not the window's).
    const nativeTop =
      nativeBars.top > 0
        ? Math.max(
            0,
            safeBounds(
              windowRect,
              {...insets, top: insets.top + nativeBars.top},
              windowSize,
            ).y - safe.y,
          )
        : 0;
    return {
      window: windowRect,
      safe,
      clear,
      chrome,
      nativeBars:
        nativeTop === nativeBars.top
          ? nativeBars
          : {...nativeBars, top: nativeTop},
    };
  }, [
    hostRect,
    insets,
    chrome,
    nativeBars,
    keyboardChrome,
    windowSize,
    keyboard.top,
  ]);

  const toastKey = JSON.stringify(toast ?? null);
  const toastConfig = React.useMemo(
    () => resolveToastConfig(toast), // eslint-disable-next-line react-hooks/exhaustive-deps -- toastKey stands for the config's values
    [toastKey],
  );

  const base = baseTargetProps(inspectBase);
  const shieldHole =
    shields > 0 ? passthroughs[passthroughs.length - 1] : undefined;
  return (
    <GestureOwnerProvider>
      <PresentedLayerContext.Provider value={false}>
        <BarsRegistryContext.Provider value={registry}>
          <LayerChromeContext.Provider value={layerChrome}>
            <LayerToastContext.Provider value={toastConfig}>
              <LayerContext.Provider value={api}>
                <TooltipHostContext.Provider value={host}>
                  <View
                    {...base}
                    style={[styles.root.fill, base.style]}
                    onTouchStart={onTouchStart}>
                    <AnnounceWindow isWindow={isPresentedLayer}>
                      {children}
                      <View
                        ref={hostRef}
                        style={styles.root.host}
                        onLayout={onHostLayout}
                        testID="astryx-layer-host"
                        accessibilityViewIsModal={modals > 0}>
                        <LayerFrameContext.Provider value={frame}>
                          {shields > 0 || shieldTouch || tip !== null ? (
                            // The dismiss shield: over the app, under every layer. A touch outside the open surfaces lands
                            // here, is claimed (so no view under it gets it, a scroll included) and still reaches the root's
                            // onTouchStart, where the surfaces that close on an outside touch close.
                            shieldHole ? (
                              // With a trigger left uncovered: four pieces around it (a touch on the trigger reaches it).
                              <View
                                testID="astryx-layer-dismiss-shield"
                                style={styles.root.shield}
                                pointerEvents="box-none"
                                accessible={false}
                                importantForAccessibility="no">
                                {shieldPieces(
                                  toHost(shieldHole.rect, frame),
                                ).map((piece, index) => (
                                  <View
                                    key={index}
                                    testID={`astryx-layer-dismiss-shield-${index}`}
                                    style={piece}
                                    accessible={false}
                                    importantForAccessibility="no"
                                    {...shieldHandlers}
                                  />
                                ))}
                              </View>
                            ) : (
                              <View
                                testID="astryx-layer-dismiss-shield"
                                style={styles.root.shield}
                                accessible={false}
                                importantForAccessibility="no"
                                {...shieldHandlers}
                              />
                            )
                          ) : null}
                          {/* An AppHeader in a layer (a sheet, a dialog) draws in place: it is never the screen's bar. */}
                          <HeaderScreenContext.Provider value={null}>
                            <HeaderPlacementContext.Provider value="inline">
                              {layers.map(entry => (
                                <React.Fragment key={entry.key}>
                                  {entry.render()}
                                </React.Fragment>
                              ))}
                            </HeaderPlacementContext.Provider>
                          </HeaderScreenContext.Provider>
                          {tip ? (
                            <TooltipSurface
                              content={tip.words}
                              anchor={toHost(tip.anchor, frame)}
                              bounds={frame.clear ?? frame.safe}
                              placement="above"
                              alignment="center"
                              testID="astryx-tooltip-host-surface"
                            />
                          ) : null}
                        </LayerFrameContext.Provider>
                      </View>
                    </AnnounceWindow>
                  </View>
                </TooltipHostContext.Provider>
              </LayerContext.Provider>
            </LayerToastContext.Provider>
          </LayerChromeContext.Provider>
        </BarsRegistryContext.Provider>
      </PresentedLayerContext.Provider>
    </GestureOwnerProvider>
  );
}

/** The dismiss shield's four pieces around a trigger left uncovered (host coordinates): above, below, beside it. */
function shieldPieces(hole: Rect): Array<{
  position: 'absolute';
  left: number;
  top: number;
  width?: number;
  height?: number;
  right?: number;
  bottom?: number;
}> {
  const top = Math.max(0, hole.y);
  const bottom = Math.max(top, hole.y + hole.height);
  const left = Math.max(0, hole.x);
  const right = Math.max(left, hole.x + hole.width);
  return [
    {position: 'absolute', left: 0, right: 0, top: 0, height: top},
    {position: 'absolute', left: 0, right: 0, top: bottom, bottom: 0},
    {position: 'absolute', left: 0, top, width: left, height: bottom - top},
    {position: 'absolute', left: right, right: 0, top, height: bottom - top},
  ];
}
