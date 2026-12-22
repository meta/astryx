// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native gesture primitives' contracts: the props the host views take, their command handles, and the metrics
 * (bands, durations, rubber) the library's gesture maths produce for them. The library imports these; the views
 * (`SwipeRowView`, `DragSnapView`, `ZoomPagerView`, `PanZoomView`) draw nothing themselves and move their children.
 */
import type * as React from 'react';
import type {
  Animated,
  GestureResponderEvent,
  LayoutChangeEvent,
  StyleProp,
  ViewStyle,
} from 'react-native';
import type {AccessibilityProps} from '../accessibility';

/** The drag's axis; `either` locks to the dominant axis at the claim (a Toast: sideways, or toward its edge). */
export type DragSnapAxis = 'vertical' | 'horizontal' | 'either';

export type DragSnapLockedAxis = 'x' | 'y';

export type DragSnapState = 'dragging' | 'settling' | 'idle';

/**
 * One axis's ends, in dp along it (+ down / + right; in RTL a horizontal axis's before/after are mirrored to the
 * inline start/end). `before`/`after`: past the first/last detent the drag is free (DRAG_SNAP_FREE), held (0), or
 * rubber-banded at most that far (> 0). `dismissBefore`/`dismissAfter`: a position past which a release (or its
 * projection, or a flick toward it) dismisses; NaN for none.
 */
export interface DragSnapEdges {
  readonly before: number;
  readonly after: number;
  readonly dismissBefore: number;
  readonly dismissAfter: number;
}

/** The gesture's numbers (dp, ms, dp/ms), the component's own (BottomSheet passes SHEET_DETENTS and its spring). */
export interface DragSnapMetrics {
  /** Travel before the axis is decided and the drag claimed. */
  readonly claim: number;
  /** `either`: a vertical claim needs |dy| > |dx| × this (Toast's vertical intent). */
  readonly verticalIntent: number;
  /** A release is judged where it would coast: position + velocity × this, once the drag travelled projectionMinTravel. 0: no projection. */
  readonly projectionFactor: number;
  readonly projectionMinTravel: number;
  /** One stop per fling, never back past the stop the drag started from; a throw from a taller stop steps to the next stop (a sheet). */
  readonly stepPerFling: boolean;
  /** A release this fast toward a dismiss line (dp/ms), after flickMinTravel, dismisses. 0: no flick rule. */
  readonly flickVelocity: number;
  readonly flickMinTravel: number;
  /** UIScrollView's rubber band: overshoot moves (1 − 1 / (overshoot · coefficient / dimension + 1)) · dimension. */
  readonly rubberDimension: number;
  readonly rubberCoefficient: number;
  /**
   * A release at least this fast (dp/ms) after `stepFlickMinTravel` dp settles on the first detent beyond it in the
   * fling's direction (the end detent when none lies beyond), wherever the nearest one is: a switch thrown toward on
   * turns on. Without `stepPerFling` only; omitted or 0: no step flick (the nearest detent, or the projection's).
   * Contract feature `AstryxDragSnap.step-flick`; an older binary ignores it.
   */
  readonly stepFlickVelocity?: number;
  readonly stepFlickMinTravel?: number;
  /**
   * Which detent a release exactly between two settles on (without `stepPerFling`): `'lower'` (omitted) or `'higher'`
   * index. Contract feature `AstryxDragSnap.nearest-tie`; an older binary keeps the lower.
   */
  readonly nearestTie?: 'lower' | 'higher';
  /**
   * How the view moves on its own (a `snapTo`, or `index` changing while idle): `durationMs` on a cubic bezier
   * (`easing`, CSS's four numbers) instead of the settle spring, which still settles a release. Omitted: the spring for
   * `snapTo`, and an idle `index` change anchors without motion. With `isSettle` a release settles on the curve too
   * (from where it was let go; its velocity is not carried). Reduce Motion lands at once. Contract feature
   * `AstryxDragSnap.timed-move`; an older binary ignores it.
   */
  readonly move?: {
    readonly durationMs: number;
    readonly easing: readonly [number, number, number, number];
    readonly isSettle?: boolean;
  };
  /** The settle spring (from the release velocity). */
  readonly spring: {
    readonly stiffness: number;
    readonly damping: number;
    readonly mass: number;
  };
}

/**
 * The drag-and-snap view's events (principle 9: `on<Event>(event)` with one object, so a field can join without a new
 * signature). `onDragStateChange`: the drag began (`dragging`), was released and is settling, or
 * came to rest (`idle`), on the axis it locked to.
 */
export interface DragSnapStateChangeEvent {
  readonly state: DragSnapState;
  readonly axis: DragSnapLockedAxis;
}

/** `onSnap`: the view came to rest on detent `index`; `isChosen`: a drag put it there (not a command). */
export interface DragSnapSnapEvent {
  readonly index: number;
  readonly isChosen: boolean;
}

/**
 * `onDismiss`: a release crossed a dismiss line on `axis`, toward the after end (1) or the before end (-1), at
 * `velocity` (dp/ms along the axis, + down / + right): the component's exit continues at the finger's speed. 0 from a
 * binary without the `dismiss-velocity` contract feature.
 *
 * After a dismissal the view holds where it was let go: a prop change does not move it back to its rest index (nor send
 * that frame) until the next drag or a `snapTo` / `placeAt` command, so the component's exit on the values the view
 * drives runs to its end. Contract feature `AstryxDragSnap.dismiss-hold`; a binary without it puts the view back on its
 * rest index at the next prop change.
 */
export interface DragSnapDismissEvent {
  readonly axis: DragSnapLockedAxis;
  readonly direction: 1 | -1;
  readonly velocity: number;
}

/**
 * `onThresholdCross` (AstryxDragSnap revision 2): during a drag the release target changed — the stop a release at the
 * current position with no velocity would choose: detent `target`, or `'dismiss'` past a dismiss line (when the view
 * can be dismissed). With `stepPerFling` the dismiss line on the drag's side is a step line, as the release treats it:
 * past it the target is the next stop, or the end stop (or `'dismiss'`) when none is left. Once per crossing, 4 dp past the boundary (so a finger jittering on it reports once), moving back
 * included; never per frame, on settle or for a command. For armed feedback (a haptic as a sheet passes a stop, a
 * reply swipe arming).
 */
export interface DragSnapThresholdEvent {
  readonly target: number | 'dismiss';
  readonly axis: DragSnapLockedAxis;
}

/** `onDismissAttempt`: a release that would have dismissed with `canDismiss` false (it settled back). No fields yet. */
export type DragSnapDismissAttemptEvent = Readonly<Record<string, never>>;

/** The native drag-and-snap view's command handle (one options object per command). */
export interface NativeDragSnapHandle {
  /** Moves to detent `index` (a spring; a jump when `isAnimated` is false — default true — or under Reduce Motion), then onSnap (not chosen). */
  snapTo(options: {
    readonly index: number;
    readonly isAnimated?: boolean;
  }): void;
  /** Puts the view at `position` (dp, no event) resting on `index`: a displaced start for a following snapTo (a hug sheet that grew). */
  placeAt(options: {readonly position: number; readonly index: number}): void;
}

/**
 * The host view the engine provides. Its children are the component's surface (it draws nothing itself). The
 * accessibility props (`AccessibilityProps`: the component's custom actions and escape among them) reach the native
 * view, or the plain `View` that stands in where it is absent.
 * Placement: put the view INSIDE any gesture-owner frame that claims the same direction, never around it. A touch that
 * starts in an owner frame claiming the drag's axis belongs to that owner, so the view's pan never begins.
 */
export interface NativeDragSnapProps extends AccessibilityProps {
  readonly axis: DragSnapAxis;
  /** Rest positions along the axis, ascending (a sheet's offsets below fully open; a Toast's [0]). */
  readonly detents: readonly number[];
  /**
   * The detent the view rests on: anchored without motion when it changes while idle (on `metrics.move`'s curve with
   * one). After a dismissal the view holds where it was let go until the next drag or command (`dismiss-hold`).
   */
  readonly index: number;
  readonly vertical?: DragSnapEdges;
  readonly horizontal?: DragSnapEdges;
  /** false: a release past a dismiss line settles back (onDismissAttempt instead of onDismiss). */
  readonly canDismiss: boolean;
  readonly isReduceMotion: boolean;
  readonly isEnabled: boolean;
  readonly isRTL: boolean;
  /** Hand the drag to and from a vertical scroll view inside (scroll-to-expand; vertical axis). */
  readonly isScrollHandoff: boolean;
  readonly metrics: DragSnapMetrics;
  /**
   * The positions (dp) and `progress` (|position − first detent| ÷ the view's size on the axis, 0…1), driven through
   * Animated's native driver: bind them with native-driver interpolation, never read them per frame. Under `isRTL` a
   * horizontal axis's before/after (and dismiss sides) are its leading/trailing ends.
   */
  readonly x?: Animated.Value;
  readonly y?: Animated.Value;
  readonly progress?: Animated.Value;
  /** The drag began, is settling or came to rest (`state`), on the axis it locked to. */
  readonly onDragStateChange?: (event: DragSnapStateChangeEvent) => void;
  /** The view came to rest on detent `index`; `isChosen`: a drag put it there (not a command). */
  readonly onSnap?: (event: DragSnapSnapEvent) => void;
  /** A release crossed a dismiss line: the view holds where it was let go and the component runs its exit. */
  readonly onDismiss?: (event: DragSnapDismissEvent) => void;
  /** A release that would have dismissed with canDismiss false (it settled back). */
  readonly onDismissAttempt?: (event: DragSnapDismissAttemptEvent) => void;
  /** During a drag, the release target changed (a detent, or 'dismiss'): once per crossing, with hysteresis. Revision 2. */
  readonly onThresholdCross?: (event: DragSnapThresholdEvent) => void;
  /** The command handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeDragSnapHandle>;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  /** The surface's style, Animated values allowed (the component drives its own transform). */
  readonly style?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

export interface ZoomSize {
  readonly width: number;
  readonly height: number;
}

export interface ZoomPoint {
  readonly x: number;
  readonly y: number;
}

/** A page's zoom: its scale and its offset from the viewport's centre (dp). */
export interface ZoomState {
  readonly s: number;
  readonly x: number;
  readonly y: number;
}

/** The gesture's numbers (dp, ms, dp/ms), the component's own (the Gallery passes its ZoomPager constants). */
export interface ZoomPagerMetrics {
  readonly zoomMax: number;
  readonly doubleTapZoom: number;
  /** While pinching the scale may go this far past its limits (half of it below 1×, twice it above the maximum). */
  readonly pinchSlack: number;
  /** The share of the travel past a limit that the content follows. */
  readonly rubber: number;
  /** A page turns past this share of the width, or with a fling faster than pageFling. */
  readonly pageShare: number;
  readonly pageFling: number;
  /** A downward release past dismissDistance or faster than dismissFling dismisses; an upward one past half reports swipe-up. */
  readonly dismissDistance: number;
  readonly dismissFling: number;
  /**
   * With `dismissDirections: 'downOrRight'`: a release toward the trailing side (right; left under RTL) past this, or
   * faster than dismissFling, dismisses too. Omitted (or 0): dismissDistance.
   */
  readonly dismissDistanceRight?: number;
  /**
   * With `dismissDirections: 'downOrRight'`: that release's fling (faster than this toward the trailing side dismisses).
   * Omitted (or 0): dismissFling. A viewer whose down drag never closes (dismissFling out of reach) keeps the right flick.
   */
  readonly dismissFlingRight?: number;
  /** Panning a zoomed page this share of the width past its edge turns the page. */
  readonly panPageShare: number;
  /** The dragged page shrinks to this at a full viewport's height of travel (the host's transition reads progress). */
  readonly dragMinScale: number;
  /** Travel before a gesture is decided; taps within this (and doubleTapMs) are a double tap. */
  readonly slop: number;
  readonly doubleTapMs: number;
  /** Durations of a page settle and a zoom change. */
  readonly pageMs: number;
  readonly zoomMs: number;
}

/**
 * Which drags at 1× dismiss: `down` (the default), or `downOrRight`: a drag toward the trailing side too (right; left
 * under RTL), which follows the finger on both axes like a drag down, its progress the larger of the two distances. Only
 * on the first page: from a later page a drag that way goes back a page, as it always does. Toward the leading side a
 * drag still pages (or rubber-bands with one page). Older native builds ignore it (down only).
 */
export type ZoomDismissDirections = 'down' | 'downOrRight';

/** The zoom pager's events (one object each, principle 9). `onIndexChange`: a page settle ended on page `index`. */
export interface ZoomPagerIndexChangeEvent {
  readonly index: number;
}

/** `onZoom`: the zoom scale a gesture or command settled to. */
export interface ZoomPagerZoomEvent {
  readonly scale: number;
}

/** `onDismiss`: a dismiss drag was released past the line. No fields yet. */
export type ZoomPagerDismissEvent = Readonly<Record<string, never>>;

/** `onTap`: a tap on the page, reported once the double-tap window has passed. No fields yet. */
export type ZoomPagerTapEvent = Readonly<Record<string, never>>;

/** `onSwipeUp`: an upward release past half the viewport at 1×. No fields yet. */
export type ZoomPagerSwipeUpEvent = Readonly<Record<string, never>>;

/** The native zoom pager's command handle (one options object per command). */
export interface NativeZoomPagerHandle {
  /** Moves to page `index` (a slide; a jump when `isAnimated` is false — default true — or under Reduce Motion), then onIndexChange. */
  setIndex(options: {
    readonly index: number;
    readonly isAnimated?: boolean;
  }): void;
  /** Zooms the current page back to 1× (a jump when `isAnimated` is false; default true). */
  resetZoom(options?: {readonly isAnimated?: boolean}): void;
  /** Double-tap at `point` (viewport dp): zooms in there, or back out when zoomed. */
  toggleZoom(point: ZoomPoint): void;
  /** Sets the zoom (a zoom-in accessibility action: doubleTapZoom about the centre); a jump when `isAnimated` is false (default true). */
  zoomTo(options: {
    readonly zoom: ZoomState;
    readonly isAnimated?: boolean;
  }): void;
}

/**
 * The host view the engine provides. Its children are the component's strip and pages (it draws nothing itself). It is
 * one accessibility element with the `adjustable` role unless the accessibility props (`AccessibilityProps`) say
 * otherwise; they reach the native view, or the plain `View` that stands in where it is absent.
 */
export interface NativeZoomPagerProps extends AccessibilityProps {
  readonly count: number;
  readonly index: number;
  readonly viewport: ZoomSize;
  /** The current page's content size at 1× (its contain-fit frame). */
  readonly contentSize: ZoomSize;
  readonly isRTL: boolean;
  readonly isReduceMotion: boolean;
  readonly isEnabled: boolean;
  readonly metrics: ZoomPagerMetrics;
  /** Driven through Animated's native driver: the strip's x, the current page's zoom, the dismiss drag. */
  readonly strip: Animated.Value;
  readonly zoomScale: Animated.Value;
  readonly zoomX: Animated.Value;
  readonly zoomY: Animated.Value;
  readonly dragX: Animated.Value;
  readonly dragY: Animated.Value;
  /** The dismiss drag's progress, 0 (in place) to 1 (a viewport's height): for the host's grow and shrink transition. */
  readonly dismissProgress?: Animated.Value;
  /** Which drags at 1× dismiss (default `down`; see ZoomDismissDirections). */
  readonly dismissDirections?: ZoomDismissDirections;
  /**
   * A single-image viewer (default false: one finger pans a zoomed page, as Photos does). True: one finger never pans or
   * pages, at any zoom; the only one-finger drag that does anything is one toward the trailing side — iOS 26+'s
   * full-width back swipe where it can begin, else the `downOrRight` close, at any zoom (Android: the close). Two fingers
   * zoom and pan (rubber-banded at the edges). An older native build ignores it.
   */
  readonly panRequiresTwoFingers?: boolean;
  /**
   * A double-tap at 1× zooms into a box centred on the tap, so the tapped point moves to the centre (UIScrollView's
   * `zoom(to:)`), clamped at the edges. Default false: the tapped point stays under the finger. An older native build
   * ignores it.
   */
  readonly doubleTapCenters?: boolean;
  /**
   * A zoomed pan's release glide (revision 3): `fast` (the default, Photos') keeps 0.99 of the velocity per ms, `normal`
   * 0.998 — UIScrollView.DecelerationRate's values. An older native build ignores it and stops at lift-off.
   */
  readonly decelerationRate?: 'normal' | 'fast';
  /** A page settle ended on another page. */
  readonly onIndexChange: (event: ZoomPagerIndexChangeEvent) => void;
  /** The zoom a gesture or command settles to (native-driven values never report back). */
  readonly onZoom?: (event: ZoomPagerZoomEvent) => void;
  /** A dismiss drag was released past the line: the view holds where it was let go and the component runs its close. */
  readonly onDismiss: (event: ZoomPagerDismissEvent) => void;
  /** A tap on the page, reported once the double-tap window has passed (the viewer toggles its chrome). */
  readonly onTap?: (event: ZoomPagerTapEvent) => void;
  /** An upward release past half the viewport at 1× (the viewer shows its details). */
  readonly onSwipeUp?: (event: ZoomPagerSwipeUpEvent) => void;
  /** The command handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeZoomPagerHandle>;
  /** The viewer's style, Animated values allowed. */
  readonly style?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

/**
 * The pan and zoom surface's camera: the content point at the viewport's centre (`x`, `y`, dp in the content at scale 1)
 * and the `scale`. A camera out of reach (past the content's edges at that scale) clamps to them.
 */
export interface PanZoomCamera {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** `animateTo`'s curve: `easeInOut` (the default; UIKit's, cubic-bezier 0.42 0 0.58 1), `easeOut`, `linear`. */
export type PanZoomEasing = 'easeInOut' | 'easeOut' | 'linear';

/** What moved the camera: a person's gesture (pan, glide, pinch, double-tap), `animateTo`, or `setCamera`. */
export type PanZoomCameraChangeReason = 'gesture' | 'animation' | 'set';

/** `onCameraChange`: the camera, whether it is at rest, and what moved it. */
export interface PanZoomCameraChangeEvent extends PanZoomCamera {
  readonly isSettled: boolean;
  readonly reason: PanZoomCameraChangeReason;
}

/** `onCameraAnimationEnd`: one per `animateTo` (its `id`), `isFinished` false when interrupted. */
export interface PanZoomAnimationEndEvent {
  readonly id: number;
  readonly isFinished: boolean;
}

/**
 * `onTap` (revision 3): a single tap on the surface that no child took. `x`, `y` = the tapped content point (dp in the
 * content at scale 1, the camera's space); `viewX`, `viewY` = the point in the view (dp from its top-left corner).
 */
export interface PanZoomTapEvent {
  readonly x: number;
  readonly y: number;
  readonly viewX: number;
  readonly viewY: number;
}

/** `animateTo`'s options: the target camera, the duration (default 300 ms) and the curve (default `easeInOut`). */
export interface PanZoomAnimateOptions extends PanZoomCamera {
  readonly durationMs?: number;
  readonly easing?: PanZoomEasing;
}

/** The pan and zoom surface's camera handle. */
export interface PanZoomViewHandle {
  /**
   * Moves the camera to the target on the UI thread over `durationMs` with `easing`. Resolves once with `isFinished` true
   * when it arrives, false when a touch, a newer `animateTo` or `setCamera` interrupts it. Under Reduce Motion it jumps
   * and resolves finished.
   */
  animateTo(
    options: PanZoomAnimateOptions,
  ): Promise<{readonly isFinished: boolean}>;
  /** Jumps the camera (no animation; interrupts a running `animateTo`). */
  setCamera(camera: PanZoomCamera): void;
  /** The last camera the view reported (the initial camera before any report). */
  getCamera(): PanZoomCamera;
}

/**
 * `PanZoomView`'s per-frame camera (`values`): Animated values the view drives every frame the camera moves — a pan, its
 * glide and bounce, a pinch (rubber band included), a double-tap or two-finger tap zoom, `animateTo` — through Animated's
 * native driver, so no frame reaches JavaScript. `scale` is the camera's scale; `x` and `y` are the camera's centre: the
 * content point at the viewport's centre, in dp of the content at scale 1 (the same camera as `onCameraChange` and
 * `getCamera`). Each starts at the current camera when given. Use them in native-driver styles, e.g. a label that keeps
 * its screen size while the content zooms: `transform: [{scale: Animated.divide(1, scale)}]`. The view keeps each given
 * value attached for its whole life, so a consumer that unmounts and mounts again finds it still driven.
 */
export interface PanZoomCameraValues {
  readonly scale?: Animated.Value;
  readonly x?: Animated.Value;
  readonly y?: Animated.Value;
}

/**
 * `PanZoomView`: a native 2D pan and zoom surface. Its children are the content, laid out at scale 1 in `contentSize`;
 * one finger pans them with the platform's deceleration, two zoom about the fingers, a double-tap zooms in and a
 * two-finger tap out — all on the UI thread, with no per-frame JavaScript. The camera moves natively too (the handle).
 * By default the surface is a container (its children stay reachable by screen readers); with `accessible` it is one
 * adjustable element whose increment and decrement zoom in and out by `doubleTapScale` (its value: the zoom, as a
 * locale percent); the caller's own accessibility actions are merged in (theirs replace increment / decrement).
 */
export interface PanZoomViewProps extends AccessibilityProps {
  /**
   * The content's size at scale 1 (dp): the pan bounds and the zoom's frame. Lay the children out at exactly this size
   * (a child with a later intrinsic size, an image, gets an explicit one); a child past it is clipped.
   */
  readonly contentSize: ZoomSize;
  /** Default 1. */
  readonly minScale?: number;
  /** Default 4. */
  readonly maxScale?: number;
  /** The first camera (default: the content's centre at scale 1). Later changes are ignored: use the handle. */
  readonly initialCamera?: PanZoomCamera;
  /**
   * A double-tap multiplies the scale by this, a two-finger tap divides by it; 1 turns both off. Default 2. Also the
   * accessible surface's adjust step (2 when this is 1 or less).
   */
  readonly doubleTapScale?: number;
  /** The pan's release glide: `normal` (the default, UIScrollView's) or `fast`. */
  readonly decelerationRate?: 'normal' | 'fast';
  /** In-flight `onCameraChange` at most once per this many ms; 0 (the default): only when the camera comes to rest. */
  readonly cameraChangeInterval?: number;
  /** Gestures on (default true); the handle works either way. */
  readonly isEnabled?: boolean;
  /** Treat Reduce Motion as on whatever the system says (default false: the system setting decides). */
  readonly isReduceMotion?: boolean;
  readonly onCameraChange?: (event: PanZoomCameraChangeEvent) => void;
  readonly onCameraAnimationEnd?: (event: PanZoomAnimationEndEvent) => void;
  /**
   * A single tap on the surface that no child took (revision 3; see `PanZoomTapEvent`), as a UIKit map's tap: from a
   * native single-tap recognizer that waits for the double-tap window to pass (a double-tap zooms and sends none), never
   * for a pan, a pinch, a two-finger tap or a touch that only stopped a glide. A child that handles the touch itself (a
   * pressable pin) gets its press and no `onTap` is sent. Only while gestures are on (`isEnabled`). Where the view is
   * absent (the testing fake), a press released on the surface itself sends it at once.
   */
  readonly onTap?: (event: PanZoomTapEvent) => void;
  /**
   * Animated values driven every frame the camera moves, on the UI thread (revision 2; see `PanZoomCameraValues`): `scale`
   * and the camera's centre `x`, `y` (content dp at scale 1). Without them the view sends no frames.
   */
  readonly values?: PanZoomCameraValues;
  /** The camera handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<PanZoomViewHandle>;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

/**
 * `PinchScaleView`'s per-move pinch (`values`): Animated values the view drives every move of a two-finger pinch, on the
 * UI thread through Animated's native driver, so no move reaches JavaScript. `scale` is the fingers' span over their span
 * when the pinch began (1 at the begin, never clamped: clamp or map it with `interpolate` / `diffClamp`); `focalX`,
 * `focalY` are the fingers' midpoint in the view (dp). Each is set to 1 / the focal point when a pinch begins and keeps
 * its last value after the pinch ends, until the view's next render (the one that carries what `onPinchEnd` set): then
 * the view drives `scale` back to exactly 1 natively, in the same frame as the held content scale goes back and the new
 * layout draws, so anything keyed to `scale` (a header counter-scaled against the grid) returns to normal with the grid.
 * Keep the same values across pinches; there is no need to swap them or set `scale` yourself. The view keeps each given value attached for its whole life, so a consumer that unmounts
 * and mounts again finds it still driven.
 */
export interface PinchScaleValues {
  readonly scale?: Animated.Value;
  readonly focalX?: Animated.Value;
  readonly focalY?: Animated.Value;
}

/** `onPinchBegin`: where the fingers are when the pinch begins (dp, in the view). */
export interface PinchScaleBeginEvent {
  readonly focalX: number;
  readonly focalY: number;
}

/**
 * `onPinchEnd`: once per begun pinch. `scale`, `focalX`, `focalY` as the last move had them; `velocity` = the scale's
 * rate of change when it ended (per second; above 0 while spreading, below 0 while closing); `isCancelled` when the
 * system took the touch, the view left the screen or the pinch was turned off.
 */
export interface PinchScaleEndEvent {
  readonly scale: number;
  readonly focalX: number;
  readonly focalY: number;
  readonly velocity: number;
  readonly isCancelled: boolean;
}

/**
 * `PinchScaleView`: a native two-finger pinch source around a scroll view (a List, a ScrollView, a FlatList), for a
 * pinch-to-resize grid with no JavaScript per move. Its children lay out as a plain view's and it adds no scroll view, so
 * a screen's large title keeps collapsing with the scroll view inside it. While two fingers are down the scroll view
 * inside stops dragging (until every finger lifts); one finger scrolls as usual. A pinch begins once the fingers' span
 * changes past the platform's slop, cancels React Native's touch (a pressed row lets go), scales the scroll view's
 * content natively about the fingers (`isContentScaled`), drives `values` on the UI thread and ends with one
 * `onPinchEnd`. Where the native view is absent (the web, Jest, an app built
 * without it, an older binary) the children render in a plain View and the pinch does nothing (one warning in
 * development). Pinching has no screen-reader gesture: give the same outcome through `accessibilityActions` (a grid's
 * larger / smaller columns).
 */
export interface PinchScaleViewProps extends AccessibilityProps {
  /** Animated values driven every move of a pinch, on the UI thread (see `PinchScaleValues`). Without them no move is sent. */
  readonly values?: PinchScaleValues;
  readonly onPinchBegin?: (event: PinchScaleBeginEvent) => void;
  readonly onPinchEnd?: (event: PinchScaleEndEvent) => void;
  /** Pinch on (default true). Off: the scroll view is never held and no event is sent. */
  readonly isEnabled?: boolean;
  /**
   * The view draws the pinch itself on the scroll view's content (default true): the content scales natively so the
   * point under the fingers when the pinch began follows them, with no style of the caller's. After the end it holds its
   * last scale until the next render of the view (the one that carries what `onPinchEnd` set, such as a new column
   * count), then is back at 1 in that same frame: change the layout inside `onPinchEnd`. Off: nothing moves; drive
   * your own native-driver styles from `values`.
   */
  readonly isContentScaled?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

/** Where a swipe row can rest: `snapTo`'s index and `onSettle`'s report. */
export const SWIPE_ROW_SNAP = {
  closed: 0,
  /** The leading panel uncovered (the row moved toward the inline end). */
  leading: 1,
  /** The trailing panel uncovered (the row moved toward the inline start). */
  trailing: 2,
  /** Out past the inline-end edge (a fired leading entry that holds the row out). */
  leadingOut: 3,
  /** Out past the inline-start edge. */
  trailingOut: 4,
} as const;

export type SwipeRowSnap = (typeof SWIPE_ROW_SNAP)[keyof typeof SWIPE_ROW_SNAP];

export type SwipeRowSide = 'leading' | 'trailing';

/**
 * What a closed row does with a horizontal drag toward a side (`NativeSwipeRowProps.leadingDrag` / `trailingDrag`,
 * native swipe row revision 2): `panel` takes it when the side has a panel; `none` never takes it, so an enclosing
 * gesture (iOS 26's full-width back swipe, a scroll view) has it — the side still opens through `snapTo` and a row open
 * on it still drags closed; `hold` takes it even without a panel and only rubber-bands, so no enclosing gesture begins.
 * An open row takes either direction (it closes first). The back direction uncovers the leading side.
 */
export type SwipeRowDrag = 'panel' | 'none' | 'hold';

/** The gesture's numbers, in dp, ms and dp/ms (the component's own: Item passes ITEM_SWIPE and its axis lock). */
export interface SwipeRowMetrics {
  /** Travel before the axis is decided (the theme's touch slop). */
  readonly axisLock: number;
  /** The commit point: this far past the panel, or `commitFraction` of the row, whichever is greater. */
  readonly commitPastPanel: number;
  readonly commitFraction: number;
  /** `reveal`: a release this far into the panel rests open. */
  readonly restFraction: number;
  /** Row travel per dp of finger past the commit point. */
  readonly overshootResistance: number;
  /** A release this fast toward the side (dp/ms) commits from `flingMin`. */
  readonly flingVelocity: number;
  readonly flingMin: number;
  /** A slide-out's travel past the row's edge and its duration. */
  readonly slideOutOvershoot: number;
  readonly slideOutMs: number;
  /** The settle spring (critically damped, clamped). */
  readonly spring: {
    readonly stiffness: number;
    readonly damping: number;
    readonly mass: number;
  };
}

/** The swipe row's events (one object each, principle 9). `onBegin`: a drag began toward `side`. */
export interface SwipeRowBeginEvent {
  readonly side: SwipeRowSide;
}

/** `onThreshold`: the drag crossed the commit point (`isArmed` true) or came back below it (false). */
export interface SwipeRowThresholdEvent {
  readonly isArmed: boolean;
}

/** `onSettle`: the row came to rest at `index` (a `SWIPE_ROW_SNAP` value). */
export interface SwipeRowSettleEvent {
  readonly index: SwipeRowSnap;
}

/** `onCommit`: a release past the commit point (or a fling) slid the row out toward `side`. */
export interface SwipeRowCommitEvent {
  readonly side: SwipeRowSide;
}

/** The native swipe row's command handle (one options object per command). */
export interface NativeSwipeRowHandle {
  /** Moves the row to a rest point (spring; a slide for the out points; a jump under Reduce Motion), then `onSettle`. */
  snapTo(options: {readonly index: SwipeRowSnap}): void;
}

/**
 * The host view the engine provides. Its children are the component's panels and row (it does not draw them). The
 * accessibility props (`AccessibilityProps`: the row's custom actions — one per swipe entry — and escape among them)
 * reach the native view, or the plain `View` that stands in where it is absent.
 */
export interface NativeSwipeRowProps extends AccessibilityProps {
  /** The panels' widths (0: no entries on that side; the drag toward it is not taken). */
  readonly leadingWidth: number;
  readonly trailingWidth: number;
  /** `reveal` rests open past the rest fraction; `commit` only fires or closes. */
  readonly behavior: 'reveal' | 'commit';
  readonly isRTL: boolean;
  readonly isReduceMotion: boolean;
  readonly isEnabled: boolean;
  /** The leading side's drag rule (`SwipeRowDrag`). Default `panel`. An older binary (revision 1) ignores it. */
  readonly leadingDrag?: SwipeRowDrag;
  /** The trailing side's drag rule. Default `panel`. */
  readonly trailingDrag?: SwipeRowDrag;
  readonly metrics: SwipeRowMetrics;
  /** The row's physical offset (+ right), driven by the native view through Animated's native driver. */
  readonly offset: Animated.Value;
  /** A drag began toward `side` (also when it grabs a settling row). */
  readonly onBegin: (event: SwipeRowBeginEvent) => void;
  /** The drag crossed the commit point (`isArmed`) or came back. */
  readonly onThreshold: (event: SwipeRowThresholdEvent) => void;
  /** The row came to rest at `index`. */
  readonly onSettle: (event: SwipeRowSettleEvent) => void;
  /** A release past the commit point (or a fling) slid the row out toward `side`: the component fires its outer entry. */
  readonly onCommit: (event: SwipeRowCommitEvent) => void;
  /** The command handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeSwipeRowHandle>;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly onTouchStart?: (event: GestureResponderEvent) => void;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}
