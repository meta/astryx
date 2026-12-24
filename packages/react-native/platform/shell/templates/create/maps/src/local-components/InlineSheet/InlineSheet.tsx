// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InlineSheet — a nonmodal detent sheet that lives inside a screen, below its header and over its content, resting at
 * peek / half / full.
 * @input label, children, header, height (capped, tall), snapPoints, detentIndex, onDetentChange,
 *   onRestingHeightChange; id/isHidden
 * @output a frame filling its parent (pointer events pass through it) holding the sheet panel anchored to the bottom:
 *   grabber, pinned header, scrolling body. Stops are fractions of the parent's height, tallest first as BottomSheet's
 *   `detentIndex`; the lowest grows to show the grabber and the whole header (a middle stop below it is dropped)
 * @position the last child of a screen's content area (a map, a canvas), after the content it floats over; never in a
 *   Modal or a layer, so a screen pushed on top covers it and window-level overlays (the Showcase exit nub) stay above it
 * RN/system control: none — UIKit's sheet is a presented view controller (UISheetPresentationController) and cannot live
 *   inside a screen; Material 3's standard bottom sheet is a Compose layout, not reachable from React Native. Drawn, on
 *   BottomSheet's own detent geometry and release rule (detentOffsets, sheetRelease with no dismissal,
 *   UIScrollView's rubber band, UIKit's critically damped settle spring).
 * Motion on the UI thread (gesture-driven motion never runs frame by frame in JavaScript): with the
 *   platform's drag-and-snap view (dragSnap, as BottomSheet's drawn sheet) the drag,
 *   the stops, the rubber bands, the fling's projection, the settle spring and the hand-off to and from the body's scroll
 *   view run natively and drive the panel's offset through Animated's native driver; JavaScript hears the chosen stop
 *   only (onDetentChange) and sends a stop the app set (`detentIndex`, the grabber, a screen reader) as a command. Every
 *   animated style is a transform or an opacity (the native driver's), so nothing is laid out again while the sheet
 *   moves. Without the view the responder drag below runs under Jest only (the recording host); a device build without
 *   it rests at its stop, takes no drag and reports the missing view once per process (isDrawnDragAllowed, warnNoNativeDrag).
 * Why not BottomSheet: BottomSheet is presented — open state, purpose-controlled dismissal, a dialog (or alert dialog)
 *   role, a scrim, a Modal or a route-level layer, and on iOS UIKit's own sheet through the presentation host. An
 *   in-screen sheet has none of those: it is always there, cannot be dismissed and is not a dialog. A `container` mode
 *   would leave most of BottomSheet's contract meaningless and change its role, so this is its own component with
 *   BottomSheet's names where they mean the same.
 * Drag: the grabber strip and the header take a vertical drag; the body takes one below the full stop, or at the full
 *   stop while its content is at its top and the drag pulls down (the body's scroll view is off below the full stop and
 *   does not bounce there, so the two never move together). Registered with the gesture-ownership protocol as the owner
 *   of up and down on the panel (useDragOwner: the owner frame), so a navigator's back swipe and a parent pager keep
 *   horizontal drags. A drag that lands on another stop plays the `select` haptic moment (a detent change); taps and
 *   screen-reader adjusts play nothing.
 * Grabber: draggable, and a tap cycles the stops upward then back to the lowest, through the library Pressable
 *   (the press controller). Screen readers get it as an adjustable element named "<label>, Sheet height" whose
 *   increment/decrement step between stops.
 * Look: BottomSheet's (surface fill, `radius.page` top corners, UIKit's grabber, medium shadow); on iOS the lowest stop
 *   floats inset with rounded bottom corners (iOS 26), on Android it stays attached (Material 3). The float is a second
 *   backdrop (inset, every corner rounded) that fades in over the last stretch to the lowest stop as the attached one
 *   fades out (opacity on the native driver; it was a layout inset animated from JavaScript, which laid the whole sheet
 *   out again on every frame). Over an opaque fill only: under the platform's glass the sheet keeps the attached look
 *   (a glass faded in from 0 may never draw on iOS 26, and two glasses edge to edge mid-fade break the one-material rule). Glass
 *   shows at the lowest stop only: above it an opaque layer in the sheet's fill covers the glass (opacity from the panel's
 *   offset, native driver), as iOS 26's non-modal sheet turns opaque toward its taller detents. Under Reduce Motion a settle jumps. The body pads its end by the part of the window the
 *   keyboard covers. On Android the navigation-bar band stays plain sheet surface at the lowest stop (Material 3): a
 *   cover in the sheet's fill over the band, its opacity from the panel's offset (native driver), hides the body there.
 * Handle (`ref`): `scrollTo({y, isAnimated})` scrolls the body, which is the sheet's own scroll view (it must stay inside
 *   the native drag view for the drag to hand off to and from it), e.g. a row the app highlighted into view.
 * Stop names: the height control's value is the stop's name from the library's strings (Expanded, Half expanded,
 *   Collapsed: the platforms' sheet states), or "<n> of <m>" between more than three stops.
 * Sliding away (Maps while navigating): compose it. Wrap the sheet in an `Animated.View` that fills the same parent and
 *   slide it with a native-driver transform; give it `pointerEvents="none"` and `importantForAccessibility=
 *   "no-hide-descendants"` while away. The sheet stays mounted, so it keeps its stop and scroll (the slides-away example);
 *   treat its resting height as 0 while it is away.
 * Bottom clearance (M4): the container often reaches under the app's bottom chrome (a translucent native tab bar) and
 *   the home indicator. The sheet measures its container's bottom edge in the window and compares it with the band the
 *   safe area and the app's chrome (InsetsProvider `chrome`, a tab bar's height; the sheet is a non-modal in-screen
 *   surface, like the toast region) cover: over a bar, the whole sheet rests on top of it (the peek was hidden under
 *   Social's tab bar); over the home indicator alone, the panel runs under it and pads its content clear, as usual.
 *   A container that ends above the band (Android's bottom bar takes layout space) clears nothing. On iOS the chrome is
 *   the larger of its own and its LayerProvider's (the focused screen's reported bars), so a sheet mounted outside that
 *   screen (beside the navigator, in a stack screen hosting a tab navigator) rests on the tab bar too.
 * Top clearance: a host whose screen content runs under a header it draws natively (a translucent or floating native
 *   stack header: react-native-screens under another router, iOS) reports that header through InsetsProvider `chrome.top`
 *   (the header's height beyond the safe area, e.g. a navigation library's header height less the top inset; the
 *   library's own router feeds it for its screens). On iOS the sheet measures its container's top edge in the window
 *   and keeps out of the band the safe area and that chrome cover: the stops are fractions of the part of the container
 *   below it, so the top stop and the grabber stay below the header. A container that starts below the band (a sheet
 *   in a page's scroll view, a screen laid out below an opaque bar, a screen with no header) clears nothing, and without
 *   top chrome nothing changes. Android keeps its own layout (its app bar takes layout space).
 * Gutter (M4): the header and the body take the page gutter (`space.s4`) on both sides, so content never sits on the
 *   sheet's edge.
 */
import React from 'react';
import {Animated, ScrollView, View, useWindowDimensions} from 'react-native';
import type {
  GestureResponderEvent,
  HostInstance,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';
import {
  SHEET_DETENTS,
  SHEET_HEIGHT_FRACTION,
  SHEET_MOTION,
  SHEET_SWIPE,
} from '../internal/copies';
import {
  composeLabel,
  createVelocityTracker,
  type DragSnapMetrics,
  formatNumber,
  type NativeDragSnapHandle,
  ownsFrom,
  Pressable,
  type Strings,
  touchKey,
  useAstryx,
  useChromeInsets,
  useDragOwner,
  useDragSnapAccessibility,
  useHaptics,
  useInsets,
  useKeyboardInset,
  useMotion,
  useNativeDragSnap,
  useSpring,
  useStrings,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {
  detentOffsets,
  firstSnapStop,
  rubberBand,
  sheetRelease,
} from '../BottomSheet/internal/detents';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  DRAG_SNAP_UNBOUNDED,
  isDrawnDragAllowed,
  warnNoNativeDrag,
} from '../internal/copies';
import {USE_NATIVE_DRIVER} from '../internal/copies';
import {isAndroid, isIOS} from '../internal/copies';
import type {InlineSheetCoreProps} from './InlineSheet.contract';
import {useInlineSheetStyles} from './InlineSheet.styles';
import {inlineSheetTopClearance} from './internal/topClearance';
import {
  NearestSurfaceProvider,
  OverlayBackdrop,
  useBottomAccessoryTopReport,
  useElevatedSurfaceValue,
  useLayerChrome,
  useOverlayPaintStyle,
  useSheetOverlayMaterial,
} from '../internal/sdk-first';

/** What a ref to the sheet can do. */
export interface InlineSheetHandle {
  /** Scrolls the body to `y` (content coordinates; animated unless `isAnimated` is false or Reduce Motion is on). */
  scrollTo(options: {readonly y: number; readonly isAnimated?: boolean}): void;
}

export type InlineSheetProps = InlineSheetCoreProps &
  RNBaseProps & {ref?: React.Ref<InlineSheetHandle>};

/** The sheet owns vertical drags only. */
const SHEET_OWNS = ownsFrom(
  direction => direction === 'up' || direction === 'down',
);
/** Travel before a touch on the panel becomes a drag (dp). */
export const INLINE_SHEET_DRAG_SLOP = 6;
/** Within this of the content's top counts as at its top (sub-pixel scroll offsets). */
const EDGE = 0.5;

/**
 * The visible heights of the stops, tallest first: BottomSheet's geometry over the container, the lowest stop set to
 * `peekFloor` (the grabber, the whole header and what lies under it), never above the full stop. A header taller than
 * a middle stop drops that stop (the lowest shows the whole header, so the controls in it are never cut at large text:
 * capped at the next stop, the peek hid the header's last rows under the bar). A header as tall as the full stop
 * leaves that stop alone.
 */
export function inlineSheetHeights(input: {
  sheetHeight: number;
  snapPoints: ReadonlyArray<number> | undefined;
  containerHeight: number;
  peekFloor: number;
}): number[] {
  const {sheetHeight, snapPoints, containerHeight, peekFloor} = input;
  if (sheetHeight <= 0) {
    return [0];
  }
  const heights = detentOffsets(sheetHeight, snapPoints, containerHeight).map(
    offset => sheetHeight - offset,
  );
  if (heights.length > 1 && peekFloor > 0) {
    const full = heights[0]!;
    const lowest = Math.min(peekFloor, full);
    if (lowest >= full) {
      return [full];
    }
    return [
      full,
      ...heights.slice(1, -1).filter(height => height > lowest),
      lowest,
    ];
  }
  return heights;
}

/**
 * What the window's bottom band (the safe area plus the app's chrome over it) covers of the sheet's container: `lift`
 * raises the whole sheet above a bar it reaches under; `pad` is the safe area the panel runs under and pads its content
 * clear of. An unmeasured container is taken to reach the window's bottom.
 */
export function inlineSheetBottomClearance(input: {
  containerBottom: number | null;
  windowHeight: number;
  safeBottom: number;
  chromeBottom: number;
}): {lift: number; pad: number} {
  const {containerBottom, windowHeight, safeBottom, chromeBottom} = input;
  const band = Math.max(0, safeBottom) + Math.max(0, chromeBottom);
  const reach =
    containerBottom === null
      ? band
      : Math.max(0, Math.min(band, containerBottom - (windowHeight - band)));
  if (chromeBottom > 0 && reach > safeBottom) {
    return {lift: reach, pad: 0};
  }
  return {lift: 0, pad: reach};
}

/** The stop's spoken name (tallest first): the top stop Expanded, the lowest Collapsed, the middle of three Half expanded; otherwise "<n> of <m>". */
export function inlineSheetStopName(
  strings: Strings,
  index: number,
  count: number,
): string {
  if (count >= 2 && index === 0) {
    return strings.sheetStopExpanded;
  }
  if (count >= 2 && index === count - 1) {
    return strings.sheetStopCollapsed;
  }
  if (count === 3 && index === 1) {
    return strings.sheetStopHalf;
  }
  const position = count - index;
  return formatMessage(strings.positionOf, {
    index: formatNumber(strings, position),
    count: formatNumber(strings, count),
  });
}

export function InlineSheet({
  label,
  children,
  header,
  height = 'tall',
  snapPoints,
  detentIndex,
  onDetentChange,
  onRestingHeightChange,
  ref,
  ...base
}: InlineSheetProps): React.JSX.Element {
  const a = useAstryx();
  const s = useInlineSheetStyles();
  const strings = useStrings();
  const motion = useMotion();
  const haptics = useHaptics();
  const insets = useInsets();
  const localChrome = useChromeInsets();
  // iOS (item 4): a sheet mounted outside the focused screen (beside the navigator, or in a stack screen
  // hosting a tab navigator) sees that screen's bars only through its LayerProvider; it rests on the larger bottom
  // chrome of the two, watching the provider's bars so it follows them. Android keeps its own chrome.
  const layerChrome = useLayerChrome();
  const watchesBars = isIOS();
  const watchLayerBars = layerChrome.watch;
  React.useEffect(
    () => (watchesBars ? watchLayerBars() : undefined),
    [watchesBars, watchLayerBars],
  );
  const chromeBottom = watchesBars
    ? Math.max(localChrome.bottom, layerChrome.current().bottom)
    : localChrome.bottom;
  // Glass on iOS 26+ (useOverlayMaterial), as a non-modal UISheetPresentationController detent (Maps); opaque elsewhere,
  // and while it rests on the app's bottom chrome (`chromeBottom`, the same merged value its placement uses: no glass edge
  // to edge with a glass bar).
  const paint = useSheetOverlayMaterial(chromeBottom > 0);
  const paintStyle = useOverlayPaintStyle(paint);
  const window = useWindowDimensions();
  // One declaration (platform/dragOwner): up and down on the panel are the sheet's.
  const owner = useDragOwner({owns: SHEET_OWNS});
  const OwnerFrame = owner.Frame;
  const baseProps = baseTargetProps(base);

  const [containerHeight, setContainerHeight] = React.useState(0);
  const [containerBottom, setContainerBottom] = React.useState<number | null>(
    null,
  );
  const [containerTop, setContainerTop] = React.useState<number | null>(null);
  const [headerHeight, setHeaderHeight] = React.useState(0);
  const rootRef = React.useRef<HostInstance>(null);
  const {lift, pad} = inlineSheetBottomClearance({
    containerBottom,
    windowHeight: window.height,
    safeBottom: insets.bottom,
    chromeBottom,
  });
  // Below a native header the host reports (InsetsProvider `chrome.top`) that the container runs under (iOS).
  const topClear = isIOS()
    ? inlineSheetTopClearance({
        containerTop,
        containerHeight,
        safeTop: insets.top,
        chromeTop: localChrome.top,
      })
    : 0;
  // The stops are fractions of the part of the container above a bar the sheet rests on and below a header over it.
  const usableHeight = Math.max(0, containerHeight - lift - topClear);
  // The iOS float only over an opaque fill: a glass backdrop faded in from 0 may never draw on iOS 26 (the floating
  // Header's device finding), and two glasses edge to edge mid-fade break the one-material rule, so glass keeps the attached look.
  // iOS 26's floating lowest stop; Android's sheet stays attached (Material 3). Read at render (tests switch the platform).
  const floatInset = isIOS() && paint === 'opaque' ? a.tokens.space.s2 : 0;
  const sheetHeight = usableHeight * SHEET_HEIGHT_FRACTION[height];
  const peekFloor = headerHeight > 0 ? headerHeight + pad + floatInset : 0;
  const heights = React.useMemo(
    () =>
      inlineSheetHeights({
        sheetHeight,
        snapPoints,
        containerHeight: usableHeight,
        peekFloor,
      }),
    [sheetHeight, snapPoints, usableHeight, peekFloor],
  );
  const offsets = React.useMemo(
    () => heights.map(visible => sheetHeight - visible),
    [heights, sheetHeight],
  );
  const lowestStop = offsets.length - 1;

  // Controlled by `detentIndex`, else its own: first the stop nearest the first snap point (BottomSheet's opening rule).
  const [own, setOwn] = React.useState<number | null>(null);
  const initial = firstSnapStop(heights, snapPoints, usableHeight);
  const current = Math.max(
    0,
    Math.min(lowestStop, detentIndex ?? own ?? initial),
  );
  const choose = React.useCallback(
    (next: number) => {
      if (detentIndex === undefined) {
        setOwn(next);
      }
      onDetentChange?.(next);
    },
    [detentIndex, onDetentChange],
  );

  const [offset] = React.useState(() => new Animated.Value(0));
  // Native drag: with the platform's view, the drag and the settle run on the UI thread and drive
  // `offset` through the native driver; JavaScript hears the chosen stop. Without it, the responder drag below.
  const NativeDrag = useNativeDragSnap();
  const nativeDrag = React.useRef<NativeDragSnapHandle>(null);
  const isNativeDrag = NativeDrag !== null;
  // The responder drag only under Jest; a device build without the view rests at its stop (no JavaScript drag).
  const drawnDrag = !isNativeDrag && isDrawnDragAllowed();
  React.useEffect(() => {
    if (!isNativeDrag && !drawnDrag) {
      warnNoNativeDrag('InlineSheet');
    }
  }, [isNativeDrag, drawnDrag]);
  const [isDragging, setDragging] = React.useState(false);
  const scrollRef = React.useRef<ScrollViewInstance>(null);
  React.useImperativeHandle(
    ref,
    (): InlineSheetHandle => ({
      scrollTo: ({y, isAnimated = true}) =>
        scrollRef.current?.scrollTo({
          y: Math.max(0, y),
          animated: isAnimated && !live.current.reduced,
        }),
    }),
    [],
  );
  const [contentAtTop, setContentAtTop] = React.useState(true);
  // The part of the window the docked keyboard covers (the shared keyboard frame).
  const keyboard = useKeyboardInset();
  const scrollY = React.useRef(0);
  const live = React.useRef({
    offsets,
    current,
    lowestStop,
    choose,
    haptics,
    sheetHeight,
    reduced: motion.reduced,
    windowHeight: window.height,
  });
  live.current = {
    offsets,
    current,
    lowestStop,
    choose,
    haptics,
    sheetHeight,
    reduced: motion.reduced,
    windowHeight: window.height,
  };

  // BottomSheet's spring (theme/springs `smooth`), clamped (an inline sheet never overshoots its container); a release
  // springs on from the finger's speed (dp/ms; Animated's spring takes units per second).
  const sheetSpring = useSpring(SHEET_MOTION.spring);
  const animateTo = React.useCallback(
    (value: number, velocity = 0) => {
      offset.stopAnimation();
      if (motion.reduced) {
        offset.setValue(value);
      } else {
        Animated.spring(offset, {
          toValue: value,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
          ...sheetSpring.config({
            velocity: velocity * 1000,
            overshootClamping: true,
          }),
        }).start();
      }
    },
    [offset, motion.reduced, sheetSpring],
  );

  // The resting stop (or a new container height) moves the sheet; a drag in progress keeps the finger's. The first
  // measure places it at once.
  const placed = React.useRef(false);
  const settledKey = `${current}|${offsets.join(',')}`;
  // Android's native view: JavaScript never writes `offset` once the view drives it; the view anchors on its stops,
  // re-sends that frame over the next frames and is the only writer. A JavaScript setValue is an Animated operation
  // that Android Fabric runs on the UI thread a mount batch behind, so a first placement written from here could land
  // after the view's own frame for newer stops (the header measured: the peek floor) and leave the sheet at the old stop
  // value in the render that first mounts the view, before the view takes it over: a plain JavaScript value then (no
  // operation), carried into the native node when the node is made. iOS runs the queued operations right after the
  // mount and keeps the JavaScript first placement (24/24 at the peek with Reduce Motion and a warm deep link).
  const viewPlaces = isNativeDrag && isAndroid();
  const seeded = React.useRef(false);
  if (viewPlaces && !seeded.current && containerHeight > 0) {
    seeded.current = true;
    if (!(offset as unknown as {__isNative?: boolean}).__isNative) {
      offset.setValue(offsets[current] ?? 0);
    }
  }
  React.useEffect(() => {
    if (isDragging || containerHeight <= 0) {
      return;
    }
    const target = offsets[current] ?? 0;
    if (!placed.current) {
      placed.current = true;
      if (!viewPlaces) {
        offset.setValue(target);
      }
    } else if (nativeDrag.current) {
      // The native view settles on its own spring (a drag's chosen stop is already where it rests: no motion).
      nativeDrag.current.snapTo({index: current, isAnimated: !motion.reduced});
    } else {
      animateTo(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- settledKey stands for its inputs
  }, [settledKey, containerHeight]);

  // Measured from the container's bottom edge: a sheet resting on a bar reports the bar beneath it too.
  const restingHeight =
    (heights[current] ?? 0) +
    (current === lowestStop && lowestStop > 0 ? floatInset : 0) +
    lift;
  const reportHeight = React.useRef(onRestingHeightChange);
  reportHeight.current = onRestingHeightChange;
  React.useEffect(() => {
    if (containerHeight > 0) {
      reportHeight.current?.(restingHeight);
    }
  }, [restingHeight, containerHeight]);

  // The resting top for a host's floating control (the Showcase nub keeps above the sheet as above a composer): the
  // container's bottom in the window (measured on its layout and on a new window height) minus the resting height, which
  // changes with the settled stop only (never during a drag); null while the container is off screen when measured.
  // Limit: an ancestor's transform (an app sliding the sheet away) is not re-measured.
  const containerOnScreen =
    containerBottom !== null &&
    containerHeight > 0 &&
    containerBottom > 0 &&
    containerBottom - containerHeight < window.height;
  useBottomAccessoryTopReport(
    containerOnScreen && containerBottom !== null
      ? Math.round(containerBottom - restingHeight)
      : null,
  );

  // ——— Native drag: BottomSheet's numbers (SHEET_SWIPE, SHEET_DETENTS, SHEET_MOTION); rubber bands past the full and
  // the lowest stop, never dismissed.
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
      before: DRAG_SNAP_UNBOUNDED,
      after: DRAG_SNAP_UNBOUNDED,
      dismissBefore: Number.NaN,
      dismissAfter: Number.NaN,
    }),
    [],
  );
  // A stop the person chose that a controlling app did not take (its detentIndex stayed): the view goes back to it.
  const chosenStop = React.useRef<number | null>(null);
  const [snapTick, setSnapTick] = React.useState(0);
  const onNativeSnap = React.useCallback(
    ({index, isChosen}: {index: number; isChosen: boolean}) => {
      // A drag that lands on another stop: the select haptic and onDetentChange, as the responder release does.
      if (isChosen && index !== live.current.current) {
        live.current.haptics.select();
        live.current.choose(index);
        chosenStop.current = index;
        setSnapTick(tick => tick + 1);
      }
    },
    [],
  );
  React.useEffect(() => {
    const chosen = chosenStop.current;
    if (chosen === null) {
      return;
    }
    chosenStop.current = null;
    if (chosen !== current) {
      nativeDrag.current?.snapTo({index: current, isAnimated: !motion.reduced});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- after each chosen snap's render
  }, [snapTick]);
  // Only the start and the end of a drag reach JavaScript (the settle effect waits for the end).
  const onNativeDragState = React.useCallback(
    ({state}: {state: string}) =>
      setDragging(was =>
        was === (state === 'dragging') ? was : state === 'dragging',
      ),
    [],
  );

  // ——— Drag
  const drag = React.useRef({
    key: 0,
    y0: 0,
    x0: 0,
    dy: 0,
    axis: 'pending' as 'pending' | 'vertical' | 'other',
    active: false,
    base: 0,
    inHeader: false,
  });
  const [velocity] = React.useState(() => createVelocityTracker());
  const handlers = React.useMemo(() => {
    const axisOf = (event: GestureResponderEvent) => {
      const state = drag.current;
      const dx = event.nativeEvent.pageX - state.x0;
      const dy = event.nativeEvent.pageY - state.y0;
      state.dy = dy;
      if (
        state.axis === 'pending' &&
        Math.max(Math.abs(dx), Math.abs(dy)) > INLINE_SHEET_DRAG_SLOP
      ) {
        state.axis = Math.abs(dy) > Math.abs(dx) ? 'vertical' : 'other';
      }
      return state.axis;
    };
    const sheetTakes = () => {
      const state = drag.current;
      if (state.inHeader) {
        return true;
      }
      if (live.current.current > 0) {
        return true;
      }
      // At the full stop the body scrolls; the sheet takes a pull down once the content is at its top.
      return scrollY.current <= EDGE && state.dy > 0;
    };
    const start = () => {
      const state = drag.current;
      if (state.active) {
        return;
      }
      offset.stopAnimation();
      state.active = true;
      state.base = live.current.offsets[live.current.current] ?? 0;
      owner.registry?.claim(state.key, owner.owner);
      setDragging(true);
    };
    const follow = (raw: number) => {
      const {offsets: stops, sheetHeight: tall} = live.current;
      const lowest = stops[stops.length - 1] ?? 0;
      if (raw < 0) {
        return -rubberBand(-raw, tall);
      }
      if (raw > lowest) {
        return lowest + rubberBand(raw - lowest, tall);
      }
      return raw;
    };
    return {
      onTouchStartCapture: (event: GestureResponderEvent) => {
        const {pageX, pageY, timestamp} = event.nativeEvent;
        drag.current = {
          key: touchKey(event),
          x0: pageX,
          y0: pageY,
          dy: 0,
          axis: 'pending',
          active: false,
          base: 0,
          inHeader: false,
        };
        velocity.reset();
        velocity.add(pageX, pageY, timestamp);
      },
      onMoveShouldSetResponderCapture: (event: GestureResponderEvent) =>
        (event.nativeEvent.touches?.length ?? 1) <= 1 &&
        axisOf(event) === 'vertical' &&
        sheetTakes(),
      onResponderGrant: () => start(),
      onResponderMove: (event: GestureResponderEvent) => {
        const {pageX, pageY, timestamp} = event.nativeEvent;
        velocity.add(pageX, pageY, timestamp);
        axisOf(event);
        start();
        offset.setValue(follow(drag.current.base + drag.current.dy));
      },
      onResponderRelease: () => {
        const state = drag.current;
        if (!state.active) {
          return;
        }
        state.active = false;
        setDragging(false);
        const {offsets: stops, current: from, sheetHeight: tall} = live.current;
        const releaseVelocity = velocity.velocity().vy;
        const release = sheetRelease({
          offset: state.base + state.dy,
          velocity: releaseVelocity,
          travel: state.dy,
          base: state.base,
          offsets: stops,
          sheetHeight: tall,
          canDismiss: false,
          fromBottom: live.current.windowHeight - state.y0,
        });
        const target =
          release.kind === 'settle'
            ? release.offset
            : (stops[stops.length - 1] ?? 0);
        const next = Math.max(0, stops.indexOf(target));
        animateTo(stops[next] ?? 0, releaseVelocity);
        if (next !== from) {
          // The drag landed on another stop: the `select` moment (a detent change; HIG › Playing haptics).
          live.current.haptics.select();
          live.current.choose(next);
        }
      },
      onResponderTerminate: () => {
        drag.current.active = false;
        setDragging(false);
        animateTo(live.current.offsets[live.current.current] ?? 0);
      },
      onResponderTerminationRequest: () => false,
    };
  }, [offset, owner.registry, owner.owner, velocity, animateTo]);

  const markHeader = React.useCallback(() => {
    drag.current.inHeader = true;
  }, []);
  const onScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      scrollY.current = y;
      const atTop = y <= EDGE;
      setContentAtTop(was => (was === atTop ? was : atTop));
    },
    [],
  );
  const onContainerLayout = React.useCallback((event: LayoutChangeEvent) => {
    setContainerHeight(event.nativeEvent.layout.height);
    // Where the container ends (and starts) in the window decides what of the bottom (and top) band it reaches under.
    rootRef.current?.measureInWindow?.((_x, y, _width, measured) => {
      if (Number.isFinite(y) && Number.isFinite(measured) && measured > 0) {
        setContainerBottom(y + measured);
        setContainerTop(y);
      }
    });
  }, []);
  // A new window height (rotation, a split view) moves the band: measure again.
  React.useEffect(() => {
    rootRef.current?.measureInWindow?.((_x, y, _width, measured) => {
      if (Number.isFinite(y) && Number.isFinite(measured) && measured > 0) {
        setContainerBottom(y + measured);
        setContainerTop(y);
      }
    });
  }, [window.height]);
  const onHeaderLayout = React.useCallback(
    (event: LayoutChangeEvent) =>
      setHeaderHeight(event.nativeEvent.layout.height),
    [],
  );

  // A tap on the grabber cycles the stops upward (toward 0), then back to the lowest (HIG sheets; rulebook R17).
  const cycle = () => choose(current > 0 ? current - 1 : lowestStop);
  // The grabber's stops for screen readers (the shared drag-snap accessibility: adjustable, named stops).
  const stopsAccessibility = useDragSnapAccessibility({
    count: offsets.length,
    index: current,
    stopName: index => inlineSheetStopName(strings, index, offsets.length),
    onMove: choose,
  });

  // The iOS float: the floating backdrop (inset, every corner rounded) fades in over the last stretch to the lowest stop
  // as the attached one fades out; opacity only, on the native driver.
  const lowest = offsets[lowestStop] ?? 0;
  const next = offsets[lowestStop - 1] ?? lowest;
  const floats = floatInset > 0 && lowest > next;
  const floatIn = React.useMemo(
    () =>
      floats
        ? offset.interpolate({
            inputRange: [next, lowest],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          })
        : null,
    [floats, offset, next, lowest],
  );
  const floatOut = React.useMemo(
    () =>
      floatIn
        ? floatIn.interpolate({inputRange: [0, 1], outputRange: [1, 0]})
        : null,
    [floatIn],
  );
  const floatHeight = Math.max(0, (heights[lowestStop] ?? 0) - floatInset);
  // Glass only at the lowest stop (iOS 26's non-modal UISheetPresentationController: a partial-height sheet is glass, and
  // as it rises toward a taller detent its background turns opaque; Apple Maps' sheet above its peek is near-opaque). An
  // opaque layer in the sheet's own fill covers the glass, its opacity read from the panel's offset over the stretch
  // between the lowest stop and the next: 0 at the lowest stop (the glass look unchanged), 1 from the next stop up.
  // Opacity only, on the native driver (the native drag view drives `offset`): no JavaScript per frame.
  // Android's navigation-bar band at the peek (Material 3 / Google Maps: the band under the gesture handle or the 3-button
  // bar is plain sheet surface, the content ends above it). The peek is the header plus that band (`pad`), and the body
  // scroll view fills the panel, so its first rows drew in the band, under the handle or dimmed by the 3-button scrim
  // (at font scale 2 cut by the screen's edge). A cover in the sheet's fill, fixed to the container's bottom over the
  // band (outside the moving panel), hides the body there: opaque at the lowest stop, faded out over the last band's
  // height of travel above it, so the taller stops keep the body running under the bar as usual. Opacity from the
  // panel's offset on the native driver: no JavaScript per frame. iOS keeps its float and home-indicator padding.
  const coversNavBand = isAndroid() && pad > 0 && lowestStop > 0;
  const navBandOpacity = React.useMemo(
    () =>
      coversNavBand && lowest > next
        ? offset.interpolate({
            inputRange: [Math.max(next, lowest - pad), lowest],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          })
        : 1,
    [coversNavBand, offset, next, lowest, pad],
  );
  // iOS's band at the lowest stop (Apple Maps' collapsed sheet shows only its search field): the peek is the header plus
  // the home-indicator pad plus the float's inset, so the body's first row drew in that band, under the home indicator
  // (at AX5 a chip row cut by the screen's edge). The body is clipped at the band instead of covered, so the band shows
  // the panel's own material: the glass at iOS 26's lowest stop (a second glass faded in from 0 may never draw, and a
  // fill band over glass reads as a solid bar), the opaque float elsewhere. The clip window is the body's wrapper
  // (overflow hidden, from the header's bottom to the panel's bottom); the panel runs below the container by its
  // offset, so the window moves up by the offset (its bottom edge stays on the container's bottom) plus the band, ramped
  // in over the last band-height of travel to the lowest stop, while the scroll view inside moves down by as much and
  // stays where it is. (Raising the window by the band alone left its bottom the offset below the screen: it clipped
  // travel above it; never moved above the full stop (a rubber band past it keeps the body's top whole). translateY
  // from the panel's offset on the native driver, no JavaScript per frame. Resting on a tab bar the band is the
  // float's inset alone.
  const clipBand = isIOS() && lowestStop > 0 ? pad + floatInset : 0;
  const bandShift = React.useMemo(() => {
    if (clipBand <= 0) {
      return null;
    }
    // Points (offset → shift): 0 → 0, the ramp's start → itself (the window's bottom on the container's bottom), the
    // lowest stop → itself plus the band, then slope 1 below it (a rubber band past the lowest stop keeps the clip).
    // With no travel between the lowest stop and the next (equal stops) the band stays clipped at every offset.
    const rampStart = Math.max(0, next, lowest - clipBand);
    const points: Array<[number, number]> =
      lowest > next && lowest > 0
        ? [
            [0, 0],
            [rampStart, rampStart],
            [lowest, lowest + clipBand],
          ]
        : [[0, clipBand]];
    const unique = points.filter(([x], i) => i === 0 || x > points[i - 1]![0]);
    const input = [...unique.map(([x]) => x), lowest + 1];
    const output = [...unique.map(([, y]) => y), lowest + clipBand + 1];
    return offset.interpolate({
      inputRange: input,
      outputRange: output,
      extrapolateLeft: 'clamp',
      extrapolateRight: 'extend',
    });
  }, [clipBand, offset, next, lowest]);
  // Settled at the lowest stop with the whole body below the header clipped, its rows leave the accessibility tree too
  // (VoiceOver would still focus a clipped row); a settled value, not per frame.
  const bodyHidden =
    clipBand > 0 &&
    current === lowestStop &&
    !isDragging &&
    (heights[lowestStop] ?? 0) <= headerHeight + clipBand;
  const bandLift = React.useMemo(
    () =>
      bandShift === null
        ? null
        : bandShift.interpolate({inputRange: [0, 1], outputRange: [0, -1]}),
    [bandShift],
  );
  const risesOpaque = paint === 'native' && lowest > next;
  const riseFill = React.useMemo(
    () =>
      risesOpaque
        ? offset.interpolate({
            inputRange: [next, lowest],
            outputRange: [1, 0],
            extrapolate: 'clamp',
          })
        : null,
    [risesOpaque, offset, next, lowest],
  );

  const testID = base.id;
  const panelBackdrops = (
    <>
      <Animated.View
        pointerEvents="none"
        style={[s.backdrop, paintStyle, floatOut ? {opacity: floatOut} : null]}
        {...(testID !== undefined ? {testID: `${testID}-backdrop`} : null)}>
        <OverlayBackdrop
          paint={paint}
          corners={{
            borderTopLeftRadius: a.tokens.radius.page,
            borderTopRightRadius: a.tokens.radius.page,
          }}
          {...(testID !== undefined ? {testID: `${testID}-material`} : null)}
        />
        {riseFill ? (
          <Animated.View
            pointerEvents="none"
            style={[s.riseFill, {opacity: riseFill}]}
            {...(testID !== undefined ? {testID: `${testID}-fill`} : null)}
          />
        ) : null}
      </Animated.View>
      {floatIn ? (
        <Animated.View
          pointerEvents="none"
          style={[
            s.floatBackdrop,
            paintStyle,
            {
              left: floatInset,
              right: floatInset,
              height: floatHeight,
              opacity: floatIn,
            },
          ]}
          {...(testID !== undefined
            ? {testID: `${testID}-float`}
            : null)}></Animated.View>
      ) : null}
    </>
  );
  const panelBody = (
    <>
      <View onTouchStart={markHeader} onLayout={onHeaderLayout}>
        <View style={s.strip}>
          <Pressable
            accessible
            {...stopsAccessibility}
            accessibilityActions={[...stopsAccessibility.accessibilityActions]}
            accessibilityLabel={composeLabel(strings, [
              label,
              strings.sheetHeight,
            ])}
            onPress={cycle}
            style={s.grabber}
            {...(testID !== undefined ? {testID: `${testID}-grabber`} : null)}>
            <View style={s.bar} />
          </Pressable>
        </View>
        {header !== undefined && header !== null ? (
          <View style={s.gutter}>{header}</View>
        ) : null}
      </View>
      <Animated.View
        pointerEvents="box-none"
        accessibilityElementsHidden={bodyHidden}
        importantForAccessibility={bodyHidden ? 'no-hide-descendants' : 'auto'}
        style={[
          s.bodyClip,
          bandLift !== null ? {transform: [{translateY: bandLift}]} : null,
        ]}
        {...(testID !== undefined ? {testID: `${testID}-bandclip`} : null)}>
        <Animated.View
          pointerEvents="box-none"
          style={[
            s.body,
            bandShift !== null ? {transform: [{translateY: bandShift}]} : null,
          ]}
          {...(testID !== undefined ? {testID: `${testID}-bandbody`} : null)}>
          <ScrollView
            ref={scrollRef}
            style={s.body}
            // With the native drag the body's scroll view stays on: the native view hands the drag to and from it.
            // Without any drag (a device build missing the view) it simply scrolls.
            scrollEnabled={!drawnDrag || (!isDragging && current === 0)}
            nestedScrollEnabled={isNativeDrag}
            bounces={drawnDrag ? !contentAtTop : true}
            {...(drawnDrag ? {onScroll, scrollEventThrottle: 16} : null)}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={[
              s.gutter,
              {
                paddingBottom:
                  Math.max(keyboard - lift, pad) +
                  a.tokens.space.s6 +
                  (heights[0] ?? 0) -
                  (heights[current] ?? 0),
              },
            ]}
            {...(testID !== undefined ? {testID: `${testID}-body`} : null)}>
            {children}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </>
  );
  // The panel is presented content over the page (iOS dark: the elevated level): controls in it tint against it.
  const nearestSurface = useElevatedSurfaceValue(s.backdrop.backgroundColor);

  return (
    <View
      {...baseProps}
      ref={rootRef}
      pointerEvents="box-none"
      onLayout={onContainerLayout}
      style={[s.root, baseProps.style]}>
      {containerHeight > 0 ? (
        <View
          pointerEvents="box-none"
          style={[s.clip, {left: 0, right: 0, bottom: lift}]}>
          <OwnerFrame
            {...owner.frameProps}
            pointerEvents="box-none"
            style={s.fill}
            {...(testID !== undefined ? {testID: `${testID}-frame`} : null)}>
            <Animated.View
              {...(drawnDrag ? handlers : null)}
              {...owner.touchProps}
              style={[
                s.panel,
                {height: sheetHeight, transform: [{translateY: offset}]},
              ]}
              {...(testID !== undefined ? {testID: `${testID}-panel`} : null)}>
              {panelBackdrops}
              {NativeDrag !== null ? (
                <NativeDrag
                  ref={nativeDrag}
                  axis="vertical"
                  detents={offsets}
                  index={current}
                  vertical={nativeEdges}
                  canDismiss={false}
                  isReduceMotion={motion.reduced}
                  isEnabled
                  isRTL={a.isRTL}
                  isScrollHandoff
                  metrics={nativeMetrics}
                  y={offset}
                  onDragStateChange={onNativeDragState}
                  onSnap={onNativeSnap}
                  style={s.fill}
                  {...(testID !== undefined
                    ? {testID: `${testID}-drag`}
                    : null)}>
                  <NearestSurfaceProvider value={nearestSurface}>
                    {panelBody}
                  </NearestSurfaceProvider>
                </NativeDrag>
              ) : (
                <NearestSurfaceProvider value={nearestSurface}>
                  {panelBody}
                </NearestSurfaceProvider>
              )}
            </Animated.View>
          </OwnerFrame>
          {coversNavBand ? (
            <Animated.View
              pointerEvents="none"
              style={[s.navBand, {height: pad, opacity: navBandOpacity}]}
              {...(testID !== undefined ? {testID: `${testID}-navband`} : null)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

InlineSheet.astryxPart = 'InlineSheet';
