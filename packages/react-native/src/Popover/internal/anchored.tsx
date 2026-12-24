// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Anchored floating surfaces for Popover and HoverCard (not exported). Placement reuses B04's `placeTooltip`
 * (logical start/end resolved against the theme direction, flip, clamp inside the layer's safe bounds); the
 * surface measures itself and stays invisible until measured. Unlike the tooltip surface it is an accessibility
 * element group and takes touches.
 * - In a LayerProvider: the trigger is measured in the window when the surface opens (and when the trigger's own
 *   layout changes, or its owner calls `remeasure` after scrolling it into view, or the moving container it sits in — a
 *   sheet sliding in or settling — reports that it settled: internal/anchorSettle); the surface is drawn in the layer host.
 *   Not re-measured when an ancestor scrolls by itself.
 * - Above/below in a layer: the vertical fit is `fitPanel` (./fit): the preferred side when the surface's natural height
 *   fits, else the other side, else (`capsContent`: content that scrolls inside, a picker's list) the roomier side with
 *   the height capped to the room there (`keepsSide`, Popover: slid over the anchor, whole, while the bounds hold
 *   it); a surface without `capsContent` is clamped inside the bounds instead. The height fitted is the natural height
 *   plus the reserve the content reports (internal/floatingReserve: a calendar's week rows not shown yet). The layer's bounds end
 *   at the docked software keyboard (LayerProvider), so the surface is never behind it; the cap reaches the content
 *   through `useFloatingMaxHeight` (a picker's list scrolls inside it) and the surface clips anything else.
 * - Without one: the surface is drawn in place, absolutely positioned against the trigger wrapper (no flip, no
 *   clamp; an ancestor that clips its overflow clips it).
 * - Outside taps: `useOutsideDismiss` closes on a new touch anywhere under the LayerProvider that did not start
 *   in the trigger or the surface (both call `markInside` from their onTouchStart, which runs before the root's).
 *   A mark counts only while the surface is open, so the touch that opens it cannot swallow the next outside touch.
 *   While it listens it holds the provider's dismiss shield (LayerProvider), so the dismissing touch is consumed: it
 *   closes the surface and reaches nothing under it (rules.md R13). The trigger sits under the shield too: a tap on it
 *   closes the surface, as UIKit's does.
 * - Appear (`appear`, the drawn menus' platform look): once placed, the surface grows from `fromScale` and fades in
 *   over the theme's fast duration and standard easing, scaled about the point nearest its anchor (the trigger's centre
 *   clamped into the surface, on the edge facing the trigger), as UIMenu and Material 3's menu do. Under Reduce Motion
 *   it appears at once, unscaled (useMotion).
 */
import React from 'react';
import {Animated, StyleSheet, View, useAnimatedValue} from 'react-native';
import type {
  HostInstance,
  LayoutChangeEvent,
  StyleProp,
  ViewProps,
  ViewStyle,
} from 'react-native';
import {
  toHost,
  useLayerContext,
  useLayerFrame,
  useNativeBarWarning,
  type LayerContextValue,
} from '../../Layer/internal/context';
import {useAnchorSettle} from '../../internal/anchorSettle';
import {USE_NATIVE_DRIVER} from '../../internal/nativeDriver';
import {useMotion} from '../../platform/useMotion';
import {
  placeTooltip,
  type Rect,
  type TooltipAlignment,
  type TooltipPlacement,
} from '../../Tooltip/internal/place';
import {fitPanel, type VerticalSide} from './fit';
import {FloatingReserveContext} from '../../internal/floatingReserve';
import {hangFromAnchor} from './hang';
import {
  AstryxContext,
  type AstryxContextValue,
} from '../../theme/internal/state';
import {useAstryx} from '../../theme/useAstryx';
import {usePopoverStyles} from '../Popover.styles';
import {
  OverlayBackdrop,
  useOverlayMaterial,
  useOverlayPaintStyle,
} from '../../platform/capabilities/MaterialSurface';

/** The height a floating surface's content may take (its padding taken off), or undefined when it fits as it is. */
const FloatingMaxHeightContext = React.createContext<number | undefined>(
  undefined,
);
FloatingMaxHeightContext.displayName = 'AstryxFloatingMaxHeightContext';

/** Read by scrollable surface content (a picker's option list) to cap its own height to the room left. */
export function useFloatingMaxHeight(): number | undefined {
  return React.useContext(FloatingMaxHeightContext);
}

/**
 * The view that a Popover inside this provider anchors to in a layer, instead of its own trigger. A date field uses it
 * to open the calendar below the whole field, never over its text. In place (no LayerProvider) the trigger stays the
 * anchor.
 */
export const PopoverAnchorContext =
  React.createContext<React.RefObject<HostInstance | null> | null>(null);
PopoverAnchorContext.displayName = 'AstryxPopoverAnchorContext';

export type SurfaceA11y = Pick<
  ViewProps,
  | 'role'
  | 'accessibilityLabel'
  | 'accessibilityViewIsModal'
  | 'onAccessibilityEscape'
  | 'onPointerEnter'
  | 'onPointerLeave'
>;

export interface FloatingSurfaceProps {
  /** The trigger: window coordinates in a layer, the wrapper's own box in place. */
  anchor: Rect;
  inLayer: boolean;
  placement: TooltipPlacement;
  alignment: TooltipAlignment;
  padding: number;
  /** A caller's paint over the shared surface (HoverCard's fill and shadow), merged right after `surface.box`. */
  surfaceStyle?: StyleProp<ViewStyle> | undefined;
  a11y: SurfaceA11y;
  onTouchStart: () => void;
  testID?: string | undefined;
  /** The native view id of the surface (a menu's surfaces carry the menu's id: DropdownMenu/internal/menuLayerOwner). */
  nativeID?: string | undefined;
  /** Called once the surface has measured itself and is drawn in place (it is invisible while measuring). */
  onPlaced?: (() => void) | undefined;
  /**
   * Called once per opening when the placed surface has laid out (round T1): its first `onLayout` after it is drawn at
   * its position, or, when the position did not move it (no new layout event), the next animation frame after placing.
   */
  onLaidOut?: (() => void) | undefined;
  /**
   * With `keepsSide`: called instead of sliding over the anchor when the content fits neither side, at the first fit or
   * at any later one (the room shrank, the content grew). The surface stays or becomes unplaced (invisible), so its owner
   * can present the content another way (Popover: the bottom sheet on a compact window).
   */
  onNoSideFits?: (() => void) | undefined;
  /** Grow and fade in from the anchor once placed (see the file comment); omitted, the surface just appears. */
  appear?: {readonly fromScale: number} | undefined;
  /**
   * Called with the surface's natural (uncapped) height plus its content's reserve whenever it changes (a picker scrolls
   * its field to fit it).
   */
  onNaturalHeight?: ((height: number) => void) | undefined;
  /**
   * The content shrinks to `useFloatingMaxHeight` and scrolls inside (a picker's option list): when the surface fits
   * on neither side it is capped to the roomier side. Without it (Popover, HoverCard, a menu) such a surface keeps its
   * whole height and is clamped inside the bounds (it may cover the anchor), since a cap would clip content
   * that cannot scroll.
   */
  capsContent?: boolean | undefined;
  /**
   * A pull-down that hangs from its anchor (./hang): in a layer its width is capped to the room on the side it hangs to
   * (wrapping its rows at large text sizes), hanging to the other side when the requested one has less than `minWidth`.
   * Without it (Popover, HoverCard) the surface may be as wide as the bounds and is clamped inside them.
   */
  hangsFromAnchor?: {readonly minWidth: number} | undefined;
  /**
   * Keeps the placed surface transparent while true (a drawn menu until its rows' room is measured, so its first frame is
   * not drawn at a provisional height over or away from its trigger). Placement, callbacks and the appear motion run as
   * usual underneath.
   */
  isHeld?: boolean | undefined;
  /**
   * The surface is an overlay iOS draws in glass (a menu, a popover, a picker's list: platform/capabilities
   * useOverlayMaterial): on iOS 26+ with the platform on, its fill becomes the platform's glass. HoverCard and the web's
   * mega menu leave it off.
   */
  material?: boolean | undefined;
  /**
   * With `capsContent`: each fit while the surface stays open prefers the side it took last. It stays there while its
   * whole content fits, moves to the other side when only that side fits it, and when neither does it takes the
   * roomier side and slides over the anchor by the shortfall, whole, as long as the bounds hold it (capped and
   * scrolling only when they do not). Content that shrinks does not move it back. Popover uses it; the pickers fit
   * their lists again each time.
   */
  keepsSide?: boolean | undefined;
  children: React.ReactNode;
}

export function FloatingSurface({
  anchor,
  inLayer,
  placement,
  alignment,
  padding,
  surfaceStyle,
  a11y,
  onTouchStart,
  testID,
  nativeID,
  onPlaced,
  onLaidOut,
  onNoSideFits,
  appear,
  onNaturalHeight,
  capsContent = false,
  hangsFromAnchor,
  isHeld = false,
  material = false,
  keepsSide = false,
  children,
}: FloatingSurfaceProps): React.JSX.Element | null {
  const styles = usePopoverStyles();
  const a = useAstryx();
  const overlay = useOverlayMaterial();
  const paint = material ? overlay : 'opaque';
  const paintStyle = useOverlayPaintStyle(paint);
  const motion = useMotion();
  const animates = appear !== undefined && !motion.reduced;
  const progress = useAnimatedValue(animates ? 0 : 1);
  const frame = useLayerFrame();
  const [size, setSize] = React.useState<{
    width: number;
    height: number;
  } | null>(null);
  // The height cap in force, read by onLayout: a capped surface measures the cap, not its natural height.
  const capRef = React.useRef<number | undefined>(undefined);
  // keepsSide: the side of the last placement in this opening (the surface mounts once per opening).
  const keptSide = React.useRef<VerticalSide | undefined>(undefined);
  // Laid out at its position: armed once the placed commit's effect ran, reported once (layout or next frame).
  const laidOut = React.useRef<'idle' | 'armed' | 'reported'>('idle');
  const laidOutCallback = React.useRef(onLaidOut);
  laidOutCallback.current = onLaidOut;
  const reportLaidOut = React.useCallback(() => {
    if (laidOut.current !== 'armed') {
      return;
    }
    laidOut.current = 'reported';
    laidOutCallback.current?.();
  }, []);
  // The surface's own height measures its natural height only while it is under any cap. Capped (a picker's list fitted on
  // neither side), the box measures the cap — and under React Native's layout errata a capped box can even stay at the cap
  // after its content shrank (a scroll view's default grow fills it) — so the natural height is taken from the content
  // wrapper's own layout (plus the surface's padding and border) once it has reported; the box gives only the width.
  const chrome = React.useRef(0);
  const contentHeight = React.useRef<number | null>(null);
  const measuredHeight = React.useCallback(
    (
      boxHeight: number | null,
      previous: {width: number; height: number} | null,
    ): number => {
      const cap = capRef.current;
      const measured =
        contentHeight.current !== null
          ? contentHeight.current + chrome.current
          : (boxHeight ?? previous?.height ?? 0);
      // At the cap: the natural height is at least the last one known, so keep it (content that grew while capped shows
      // once the cap lifts). Below the cap it is the natural height, so a list that shrank is fitted again at its size.
      return cap !== undefined && measured >= cap - 0.5 && previous
        ? Math.max(previous.height, measured)
        : measured;
    },
    [],
  );
  // The extra height the content may still take (a calendar's week rows not shown yet): the fit counts it from the start,
  // so the content never outgrows the side it was placed on.
  // Once placed, a larger reserve waits for the surface's next measured size: it is reported as the calendar pages to a
  // shorter month, before the surface has measured that month, and fitted with the taller size it would count a row twice.
  const [reserve, setReserve] = React.useState(0);
  const reserveNow = React.useRef(0);
  const pendingReserve = React.useRef<number | null>(null);
  const placedNow = React.useRef(false);
  const applyReserve = React.useCallback((extra: number) => {
    pendingReserve.current = null;
    const next = Math.max(0, extra);
    if (Math.abs(reserveNow.current - next) < 0.5) {
      return;
    }
    reserveNow.current = next;
    setReserve(next);
  }, []);
  const reportReserve = React.useCallback(
    (extra: number) => {
      if (placedNow.current && extra > reserveNow.current + 0.5) {
        pendingReserve.current = extra;
        return;
      }
      applyReserve(extra);
    },
    [applyReserve],
  );
  const applyPendingReserve = React.useCallback(() => {
    if (pendingReserve.current !== null) {
      applyReserve(pendingReserve.current);
    }
  }, [applyReserve]);
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const {width, height: boxHeight} = event.nativeEvent.layout;
      setSize(previous => {
        const height = measuredHeight(boxHeight, previous);
        return previous &&
          previous.width === width &&
          previous.height === height
          ? previous
          : {width, height};
      });
      applyPendingReserve();
      reportLaidOut();
    },
    [reportLaidOut, measuredHeight, applyPendingReserve],
  );
  const onContentLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      contentHeight.current = event.nativeEvent.layout.height;
      // Before the box's own first layout the width is unknown: that layout sets the size (with this height).
      setSize(previous => {
        if (!previous) {
          return previous;
        }
        const height = measuredHeight(null, previous);
        return previous.height === height
          ? previous
          : {width: previous.width, height};
      });
      applyPendingReserve();
    },
    [measuredHeight, applyPendingReserve],
  );
  const naturalCallback = React.useRef(onNaturalHeight);
  naturalCallback.current = onNaturalHeight;
  const naturalHeight = size ? size.height + reserve : undefined;
  React.useEffect(() => {
    if (naturalHeight !== undefined) {
      naturalCallback.current?.(naturalHeight);
    }
  }, [naturalHeight]);
  const isDrawn = !(inLayer && !frame);
  const {gap, margin} = styles.metrics.offset;
  const local = inLayer && frame ? toHost(anchor, frame) : anchor;
  // Clear of the app's bars (`clear`: the safe area less the chrome), so a menu never opens under them.
  const bounds = inLayer && frame ? (frame.clear ?? frame.safe) : undefined;
  const vertical = placement === 'above' || placement === 'below';
  // A pull-down hangs from the trigger: its side and its widest (./hang); otherwise as wide as the bounds allow.
  const hang =
    hangsFromAnchor && bounds && vertical
      ? hangFromAnchor({
          anchor: local,
          bounds,
          margin,
          alignment,
          isRTL: a.isRTL,
          minWidth: hangsFromAnchor.minWidth,
        })
      : null;
  const tooltipPlaced =
    size && isDrawn
      ? placeTooltip({
          anchor: local,
          size,
          bounds,
          placement,
          alignment: hang?.alignment ?? alignment,
          isRTL: a.isRTL,
          gap,
          margin,
        })
      : null;
  const fitted =
    tooltipPlaced && size && bounds && vertical
      ? fitPanel({
          anchor: local,
          height: size.height + reserve,
          bounds,
          preferred: keptSide.current ?? placement,
          gap,
          margin,
          slides: keepsSide && capsContent,
          clipsAnchor: keepsSide && capsContent,
        })
      : null;
  if (keepsSide && capsContent && fitted) {
    keptSide.current = fitted.side;
  }
  // A cap only where the content can scroll inside it; otherwise the clamped placement (whole content, may cover the anchor).
  const fit =
    fitted && (fitted.maxHeight === undefined || capsContent) ? fitted : null;
  // An owner that presents a content fitting neither side another way gets the call instead of a slid surface.
  const defers = onNoSideFits !== undefined && fit?.slid === true;
  const placed = defers
    ? null
    : tooltipPlaced && fit
      ? {left: tooltipPlaced.left, top: fit.top}
      : tooltipPlaced;
  const noSideCallback = React.useRef(onNoSideFits);
  noSideCallback.current = onNoSideFits;
  // The fit comes from the content's layout and the layer frame, which arrive in separate updates; the owner hears the
  // result after the commit that computed it.
  React.useEffect(() => {
    if (defers) {
      noSideCallback.current?.();
    }
  }, [defers]);
  const maxHeight = fit?.maxHeight;
  capRef.current = maxHeight;
  const maxWidth = hang
    ? hang.maxWidth
    : bounds
      ? Math.max(0, bounds.width - 2 * margin)
      : undefined;
  const isPlaced = placed !== null;
  useNativeBarWarning(
    'A floating surface (Popover, HoverCard, a drawn menu)',
    inLayer && placed && size
      ? {
          x: placed.left,
          y: placed.top,
          width: size.width,
          height: Math.min(size.height, maxHeight ?? Number.POSITIVE_INFINITY),
        }
      : null,
    inLayer ? frame : null,
  );
  const placedCallback = React.useRef(onPlaced);
  placedCallback.current = onPlaced;
  React.useEffect(
    () => {
      placedNow.current = isPlaced;
      if (!isPlaced) {
        laidOut.current = 'idle';
        return undefined;
      }
      placedCallback.current?.();
      if (animates) {
        progress.setValue(0);
        Animated.timing(progress, {
          toValue: 1,
          duration: motion.fast,
          easing: motion.easing,
          useNativeDriver: USE_NATIVE_DRIVER,
        }).start();
      }
      laidOut.current = 'armed';
      const nextFrame = requestAnimationFrame(reportLaidOut);
      return () => cancelAnimationFrame(nextFrame);
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- the appear animation starts once per placing
    [isPlaced, reportLaidOut],
  );
  if (!isDrawn) {
    return null;
  }
  const style = [
    styles.surface.box,
    surfaceStyle,
    paintStyle,
    {padding},
    maxWidth !== undefined ? {maxWidth} : null,
    maxHeight !== undefined ? {maxHeight, overflow: 'hidden' as const} : null,
    placed
      ? surfacePosition({
          placed,
          side: fit?.side,
          hangs:
            (hangsFromAnchor !== undefined || capsContent) &&
            fit?.slid !== true,
          hostHeight: inLayer && frame ? frame.window.height : undefined,
          anchorTop: fit?.anchorTop ?? local.y,
          gap,
        })
      : styles.surface.measuring,
  ];
  const flat = StyleSheet.flatten([
    styles.surface.box,
    surfaceStyle,
    paintStyle,
  ]) as ViewStyle | undefined;
  chrome.current =
    2 * padding +
    borderEdge(flat, 'borderTopWidth') +
    borderEdge(flat, 'borderBottomWidth');
  const radius =
    paint === 'native'
      ? StyleSheet.flatten([styles.surface.box, surfaceStyle])?.borderRadius
      : undefined;
  const content = (
    <>
      <OverlayBackdrop
        paint={paint}
        {...(typeof radius === 'number' ? {cornerRadius: radius} : null)}
        {...(testID !== undefined ? {testID: `${testID}-material`} : null)}
      />
      <View
        style={CONTENT}
        onLayout={onContentLayout}
        {...(testID !== undefined ? {testID: `${testID}-content`} : null)}>
        <FloatingMaxHeightContext.Provider
          value={
            maxHeight === undefined
              ? undefined
              : Math.max(0, maxHeight - 2 * padding)
          }>
          <FloatingReserveContext.Provider value={reportReserve}>
            {children}
          </FloatingReserveContext.Provider>
        </FloatingMaxHeightContext.Provider>
      </View>
    </>
  );
  if (appear !== undefined) {
    const grow =
      animates && placed && size
        ? {
            opacity: progress,
            transform: [
              {
                scale: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [appear.fromScale, 1],
                }),
              },
            ],
            transformOrigin: [
              Math.min(
                size.width,
                Math.max(0, local.x + local.width / 2 - placed.left),
              ),
              placed.top >= local.y + local.height / 2 ? 0 : size.height,
              0,
            ],
          }
        : null;
    return (
      <Animated.View
        {...a11y}
        {...(testID !== undefined ? {testID} : null)}
        {...(nativeID !== undefined ? {nativeID} : null)}
        onLayout={onLayout}
        onTouchStart={onTouchStart}
        style={[...style, grow, isHeld ? HELD : null]}>
        {content}
      </Animated.View>
    );
  }
  return (
    <View
      {...a11y}
      {...(testID !== undefined ? {testID} : null)}
      {...(nativeID !== undefined ? {nativeID} : null)}
      onLayout={onLayout}
      onTouchStart={onTouchStart}
      style={[...style, isHeld ? HELD : null]}>
      {content}
    </View>
  );
}

/**
 * A held surface: transparent, and no stray tap lands on it during that frame. It stays in the accessibility tree: the
 * menu's open focus is sent while it is held, and a hidden surface would lose it.
 */
const HELD = {opacity: 0, pointerEvents: 'none'} as const;

/** The content wrapper: it measures the content's own height and gives height up under a cap like its content does. */
const CONTENT = {flexShrink: 1} as const;

/** One edge's border width in a flattened surface style (`borderTopWidth` over `borderWidth`), 0 when unset. */
function borderEdge(
  style: ViewStyle | undefined,
  edge: 'borderTopWidth' | 'borderBottomWidth',
): number {
  const width = style?.[edge] ?? style?.borderWidth;
  return typeof width === 'number' ? width : 0;
}

/**
 * Where a placed surface's box goes. A hanging panel (a drawn menu) or a capping one (`capsContent`: a picker's list, the
 * drawn Popover) fitted above its trigger in a layer is held by its bottom edge at the trigger's gap (`hangs`), so it stays
 * attached however its height settles (a list that shrinks as a search narrows); everything else by its top.
 */
export function surfacePosition(input: {
  placed: {left: number; top: number};
  side: 'above' | 'below' | undefined;
  hangs: boolean;
  hostHeight: number | undefined;
  anchorTop: number;
  gap: number;
}): {left: number; top: number} | {left: number; bottom: number} {
  const {placed, side, hangs, hostHeight, anchorTop, gap} = input;
  return side === 'above' && hangs && hostHeight !== undefined
    ? {left: placed.left, bottom: hostHeight - (anchorTop - gap)}
    : {left: placed.left, top: placed.top};
}

/** Measures the trigger wrapper: in the window while open in a layer, and its own size for in-place surfaces. */
export function useAnchor(
  isOpen: boolean,
  layer: LayerContextValue | null,
  /** Measured in the window instead of the trigger (PopoverAnchorContext); the trigger keeps its local box. */
  target?: React.RefObject<HostInstance | null> | null,
): {
  ref: React.RefObject<HostInstance | null>;
  windowAnchor: Rect | null;
  localAnchor: Rect;
  onLayout: (event: LayoutChangeEvent) => void;
  /** Measures the trigger in the window again (after its owner scrolled it). */
  remeasure: () => void;
} {
  const ref = React.useRef<HostInstance>(null);
  const [windowAnchor, setWindowAnchor] = React.useState<Rect | null>(null);
  const [localSize, setLocalSize] = React.useState({width: 0, height: 0});
  const measure = React.useCallback(() => {
    (target?.current ?? ref.current)?.measureInWindow((x, y, width, height) =>
      setWindowAnchor(previous =>
        previous &&
        previous.x === x &&
        previous.y === y &&
        previous.width === width &&
        previous.height === height
          ? previous
          : {x, y, width, height},
      ),
    );
  }, [target]);
  React.useEffect(() => {
    if (isOpen && layer) {
      measure();
    }
  }, [isOpen, layer, measure]);
  // A trigger inside a moving container (a sheet sliding in, springing to a stop, lifting over the keyboard) gets no
  // layout event when only a transform moved it: measured mid-movement, it is measured again once the movement settles.
  useAnchorSettle(isOpen && layer !== null, measure);
  const onLayout = (event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setLocalSize(previous =>
      previous.width === width && previous.height === height
        ? previous
        : {width, height},
    );
    if (isOpen && layer) {
      measure();
    }
  };
  return {
    ref,
    windowAnchor,
    localAnchor: {x: 0, y: 0, ...localSize},
    onLayout,
    remeasure: measure,
  };
}

/**
 * Closes on a touch outside the trigger and the surface (needs a LayerProvider). While active it holds the layer's
 * dismiss shield, so that touch reaches nothing under it (R13; this supersedes M1's menu-only `swallows` scrim).
 */
export function useOutsideDismiss(
  active: boolean,
  onDismiss: () => void,
  passthrough?: Rect | null,
): {markInside: () => void} {
  const layer = useLayerContext();
  const inside = React.useRef(false);
  const latest = React.useRef(onDismiss);
  latest.current = onDismiss;
  // Marks count only while a listener can consume them: the touch that opens the surface starts while it is
  // still closed, and a mark left by it would swallow the first outside touch after a tap-open.
  const listening = React.useRef(false);
  listening.current = active && layer !== null;
  // `passthrough`: the trigger's window rectangle, left uncovered by the shield (a Typeahead's field: a tap on it reaches
  // the field and marks the touch inside). Held again when it moves.
  const hole = passthrough
    ? `${passthrough.x},${passthrough.y},${passthrough.width},${passthrough.height}`
    : '';
  const holeRect = React.useRef(passthrough ?? null);
  holeRect.current = passthrough ?? null;
  React.useEffect(() => {
    if (!active || !layer) {
      return undefined;
    }
    inside.current = false;
    const releaseShield = layer.holdDismissShield(holeRect.current);
    const unsubscribe = layer.subscribeTouch(() => {
      if (inside.current) {
        inside.current = false;
        return;
      }
      latest.current();
    });
    return () => {
      unsubscribe();
      releaseShield();
      inside.current = false;
    };
  }, [active, layer, hole]);
  return React.useMemo(
    () => ({
      markInside: () => {
        if (listening.current) {
          inside.current = true;
        }
      },
    }),
    [],
  );
}

/**
 * `node` in the presenter's theme: `theme` is the AstryxContext read where the surface opens (a MediaTheme, a nested
 * theme or another theme scope around the trigger). Core's layers keep the theme of the place they open from; the
 * layer host's own context is the provider's, so a panel styled by the presenter would otherwise get contents styled
 * in another theme. Every floating surface wraps what it presents with this: useLayerPresentation below, and Tooltip
 * and the Tokenizer list, which present into the layer themselves.
 */
export function inPresenterTheme(
  theme: AstryxContextValue | null,
  node: React.ReactNode,
): React.ReactNode {
  return theme === null ? (
    node
  ) : (
    <AstryxContext.Provider value={theme}>{node}</AstryxContext.Provider>
  );
}

/**
 * Presents `render()` in the layer under `key` while `visible`, in the presenter's theme (`inPresenterTheme`); removes
 * it otherwise and on unmount.
 */
export function useLayerPresentation(
  layer: LayerContextValue | null,
  key: string,
  visible: boolean,
  render: () => React.ReactNode,
): void {
  const theme = React.useContext(AstryxContext);
  React.useEffect(() => {
    if (!layer) {
      return;
    }
    if (visible) {
      layer.present(key, () => inPresenterTheme(theme, render()));
    } else {
      layer.dismiss(key);
    }
  });
  React.useEffect(() => () => layer?.dismiss(key), [layer, key]);
}
