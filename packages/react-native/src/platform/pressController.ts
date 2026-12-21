// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The shared press controller (docs/research/hig/rules.md R1–R7, audit rows 1, 2, 4 and 16): the one place that decides
 * whether a touch on a library press target may activate it. Every library press target goes through it — the
 * library's Pressable (platform/Pressable.tsx) for views, `textPressProps` for a pressable span of text — so the rule
 * is the same for rows, cards, buttons, menu rows, links, tabs and the rest.
 *
 * Why the library owns this: React Native 0.88's Pressability has no movement tolerance. It keeps a press alive while
 * the touch stays inside the press rect (frame + hitSlop + `pressRetentionOffset`, default 20/20/20/30 pt), re-arms it
 * when a finger that left comes back (ENTER_PRESS_RECT), and fires `onPress` on any release inside; only a release
 * outside, a responder termination or a recognised long press with `onLongPress` set drops the tap.
 *
 * The controller tracks the touch from touch-down and cancels the press — the highlight and the activation together —
 * when:
 * - `travel`: the finger moves more than PRESS_SLOP (platform/constants.ts) from where it went down, in any direction.
 *   UIKit: a scroll view's pan begins after about 10 pt and cancels its content's touches (`canCancelContentTouches`).
 *   The release is checked too: a touch that ends more than PRESS_SLOP away never activates, even when no move reached
 *   the target before it (a fast swipe whose moves all coalesced into the release).
 * - `exit`: Pressability sends press-out without a release (the finger left the element, or a scroll view or the
 *   system took the touch), or a second press-in in the same touch (Pressability re-arming a finger that left and came
 *   back). The press rect has no retention margin (PRESS_RETENTION_OFFSET), so the element is its frame + hitSlop.
 * - `claim`: a gesture owner or a navigator claimed the touch in the gesture-owner registry (platform/gestureOwner; the
 *   native bridge's claim when a platform gesture takes the touch).
 * - `hold`: a long-press affordance consumed the hold — the target's own `onLongPress`, or a press-hold scope around it
 *   (ContextMenu, Tooltip) whose hold was recognised: UIKit's `UIGestureRecognizer.cancelsTouchesInView` (default true).
 * A cancelled press never activates and never re-arms until the next touch-down.
 *
 * What does not cancel: a still hold on a target with no long-press affordance fires on release (R3; UIButton and
 * UITableViewCell fire on touch-up after any hold — audit section 1, case B). An activation with no touch in progress
 * (VoiceOver or TalkBack activate, a hardware keyboard) involves no travel and always passes.
 *
 * Event order (React Native's ResponderEventPlugin runs before the plugin that dispatches touch events): a target with
 * no press delay hears press-in during the responder grant, before its own `onTouchStart`; a release's press-out and
 * press come before `onTouchEnd`. The tracker accepts either order. These are responder-model facts (test/responder.ts),
 * not device feel.
 */
import React from 'react';
import type {GestureResponderEvent} from 'react-native';
import {LONG_PRESS_MS, PRESS_RETENTION_OFFSET, PRESS_SLOP} from './constants';
import {
  touchKey,
  useGestureOwnerRegistry,
  type GestureOwnerRegistry,
  type GestureTouchKey,
} from './gestureOwner';

export type PressCancelReason = 'travel' | 'exit' | 'claim' | 'hold';

/** idle: no touch; down: a touch that may still activate; cancelled: a touch that never will. */
export type PressPhase = 'idle' | 'down' | 'cancelled';

export interface PressTrackerCallbacks {
  /** The press was cancelled; `hadPressIn` when a press-in had been delivered and its press-out is owed. */
  onCancel(
    reason: PressCancelReason,
    event: GestureResponderEvent | null,
    hadPressIn: boolean,
  ): void;
  /** The touch is over and the tracker is idle again (a cancelled press may paint on the next touch). */
  onReset(): void;
}

/** A member of a press-hold scope: a tracker, or a nested scope. */
export interface PressHoldMember {
  consumeHold(): void;
}

export interface PressTracker extends PressHoldMember {
  readonly phase: () => PressPhase;
  setRegistry(registry: GestureOwnerRegistry | null): void;
  /** Cancels a press of the current touch as soon as `registry` records a claim of it; returns the unsubscribe. */
  listenForClaims(registry: GestureOwnerRegistry | null): () => void;
  touchStart(event: GestureResponderEvent): void;
  touchEnd(event: GestureResponderEvent): void;
  touchCancel(event: GestureResponderEvent): void;
  move(event: GestureResponderEvent): void;
  /** Whether the caller's press-in may run. */
  pressIn(event: GestureResponderEvent): boolean;
  /** Whether the caller's press-out may run (once per delivered press-in). */
  pressOut(event: GestureResponderEvent): boolean;
  /** Whether the activation may run. */
  press(event: GestureResponderEvent): boolean;
  /** A recognised long press on the target itself: cancels the tap; whether the caller's onLongPress may run. */
  longPress(event: GestureResponderEvent): boolean;
  cancel(reason: PressCancelReason, event?: GestureResponderEvent | null): void;
  dispose(): void;
}

function touchCount(
  event: GestureResponderEvent | undefined,
  fallback: number,
): number {
  return event?.nativeEvent?.touches?.length ?? fallback;
}

function pagePoint(
  event: GestureResponderEvent | undefined,
): {x: number; y: number} | null {
  const native = event?.nativeEvent;
  if (
    !native ||
    typeof native.pageX !== 'number' ||
    typeof native.pageY !== 'number'
  ) {
    return null;
  }
  return {x: native.pageX, y: native.pageY};
}

/** The press tracker of one target (plain logic; the hooks below give it to React). */
export function createPressTracker(
  callbacks: PressTrackerCallbacks,
): PressTracker {
  let phase: PressPhase = 'idle';
  let origin: {x: number; y: number} | null = null;
  let key: GestureTouchKey | null = null;
  let registry: GestureOwnerRegistry | null = null;
  // Press-ins seen in this touch (a second is Pressability re-arming a finger that came back).
  let pressIns = 0;
  // A press-in delivered whose press-out is still owed (it outlives the touch: Pressability may delay press-out).
  let pressedIn = false;
  let released = false;
  // The touch has ended (touch end or cancel seen): the next touch-down or press-in starts afresh.
  let ended = false;
  // A press-in opened this touch before its touch start arrived (no press delay): the touch start adopts it.
  let awaitingTouchStart = false;
  let lastEvent: GestureResponderEvent | null = null;
  let exitTimer: ReturnType<typeof setTimeout> | null = null;
  let resetTimer: ReturnType<typeof setTimeout> | null = null;

  const clearExit = () => {
    if (exitTimer !== null) {
      clearTimeout(exitTimer);
    }
    exitTimer = null;
  };
  const clearReset = () => {
    if (resetTimer !== null) {
      clearTimeout(resetTimer);
    }
    resetTimer = null;
  };
  const reset = () => {
    clearExit();
    clearReset();
    const wasActive = phase !== 'idle';
    phase = 'idle';
    origin = null;
    key = null;
    pressIns = 0;
    released = false;
    ended = false;
    awaitingTouchStart = false;
    if (wasActive) {
      callbacks.onReset();
    }
  };
  const touchKeyOf = (event: GestureResponderEvent): GestureTouchKey | null => {
    const value = event?.nativeEvent?.timestamp;
    return typeof value === 'number' ? touchKey(event) : null;
  };
  const begin = (event: GestureResponderEvent, fromPressIn: boolean) => {
    if (phase !== 'idle') {
      reset();
    }
    phase = 'down';
    origin = pagePoint(event);
    key = fromPressIn ? null : touchKeyOf(event);
    awaitingTouchStart = fromPressIn;
  };
  const cancel = (
    reason: PressCancelReason,
    event: GestureResponderEvent | null = null,
  ) => {
    if (phase !== 'down') {
      return;
    }
    phase = 'cancelled';
    clearExit();
    const owed = pressedIn;
    pressedIn = false;
    callbacks.onCancel(reason, event ?? lastEvent, owed);
  };
  const claimed = () =>
    key !== null && registry !== null && registry.claimant(key) !== null;
  const travelled = (point: {x: number; y: number} | null) =>
    origin !== null &&
    point !== null &&
    Math.hypot(point.x - origin.x, point.y - origin.y) > PRESS_SLOP;
  const live = () => phase === 'down' && !ended;

  return {
    phase: () => phase,
    setRegistry(next) {
      registry = next;
    },
    listenForClaims(source) {
      // A claim of this touch cancels the press at once (its highlight goes with it), not at the press's next event.
      return (
        source?.subscribeClaims?.(claimedKey => {
          if (phase === 'down' && key !== null && claimedKey === key) {
            cancel('claim');
          }
        }) ?? (() => undefined)
      );
    },
    touchStart(event) {
      // A second finger joins the touch: it neither starts a press nor ends this one.
      if (touchCount(event, 1) > 1 && phase !== 'idle' && !ended) {
        return;
      }
      lastEvent = event;
      if (awaitingTouchStart && !ended && phase !== 'idle') {
        awaitingTouchStart = false;
        key = touchKeyOf(event);
        origin = origin ?? pagePoint(event);
        return;
      }
      begin(event, false);
    },
    touchEnd(event) {
      if (touchCount(event, 0) > 0) {
        return;
      }
      if (phase === 'idle') {
        return;
      }
      // A touch end before the release's own press (a press delay, or the order a test model uses): the same check.
      if (live() && !released && travelled(pagePoint(event))) {
        cancel('travel', event);
      }
      ended = true;
      clearReset();
      // After the release's own press (which may follow the touch end in a test model), before any later activation.
      resetTimer = setTimeout(reset, 0);
    },
    touchCancel(event) {
      if (phase === 'idle') {
        return;
      }
      cancel('exit', event);
      ended = true;
      clearReset();
      resetTimer = setTimeout(reset, 0);
    },
    move(event) {
      lastEvent = event;
      if (!live()) {
        return;
      }
      if (claimed()) {
        cancel('claim', event);
        return;
      }
      const point = pagePoint(event);
      if (!origin || !point) {
        origin = origin ?? point;
        return;
      }
      if (travelled(point)) {
        cancel('travel', event);
      }
    },
    pressIn(event) {
      lastEvent = event;
      if (phase === 'idle' || ended) {
        begin(event, true);
      }
      if (phase !== 'down') {
        return false;
      }
      pressIns += 1;
      if (pressIns > 1) {
        cancel('exit', event);
        return false;
      }
      if (claimed()) {
        cancel('claim', event);
        return false;
      }
      clearExit();
      pressedIn = true;
      return true;
    },
    pressOut(event) {
      if (!pressedIn) {
        return false;
      }
      pressedIn = false;
      // A press-out with no release in the same turn: the finger left, or the touch was taken. The release's own
      // press follows its press-out synchronously (or precedes a press-out Pressability delayed).
      if (live() && !released) {
        clearExit();
        exitTimer = setTimeout(() => {
          exitTimer = null;
          if (phase === 'down' && !released) {
            cancel('exit', event);
          }
        }, 0);
      }
      return true;
    },
    press(event) {
      if (phase === 'cancelled') {
        return false;
      }
      if (phase === 'down' && claimed()) {
        cancel('claim', event);
        return false;
      }
      if (phase === 'idle') {
        return true;
      }
      // The release itself is a travel check: a touch can end far from where it went down with no move in between that
      // reached the target (every move coalesced into the release on a busy thread, or a scroll view that never saw a
      // move past its slop), and Pressability fires on any release it did not see leave.
      if (travelled(pagePoint(event))) {
        cancel('travel', event);
        return false;
      }
      // A release inside: the touch is over for this target (a later press-in starts afresh even if its touch end
      // never comes, as when a test drives the responder directly).
      released = true;
      ended = true;
      clearExit();
      clearReset();
      resetTimer = setTimeout(reset, 0);
      return true;
    },
    longPress(event) {
      if (phase !== 'down') {
        return false;
      }
      cancel('hold', event);
      return true;
    },
    consumeHold() {
      if (live()) {
        cancel('hold');
      }
    },
    cancel(reason, event) {
      cancel(reason, event ?? null);
    },
    dispose() {
      clearExit();
      clearReset();
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Press-hold scopes: a long-press affordance around press targets (ContextMenu, Tooltip) consumes the hold.

export interface PressHoldScope extends PressHoldMember {
  /** Adds a tracker (or a nested scope); returns its removal. */
  register(member: PressHoldMember): () => void;
  /** The scope's hold was recognised: every press under it that is still live is cancelled (reason `hold`). */
  consume(): void;
}

export function createPressHoldScope(): PressHoldScope {
  const members = new Set<PressHoldMember>();
  const consume = () => {
    for (const member of [...members]) {
      member.consumeHold();
    }
  };
  return {
    register(member) {
      members.add(member);
      return () => {
        members.delete(member);
      };
    },
    consume,
    consumeHold: consume,
  };
}

export const PressHoldScopeContext = React.createContext<PressHoldScope | null>(
  null,
);
PressHoldScopeContext.displayName = 'AstryxPressHoldScopeContext';

/**
 * A press-hold scope for a long-press affordance: provide it around the children (PressHoldScopeContext) and call
 * `consume()` when the hold is recognised. Nested in another scope, it registers there too, so an outer hold reaches it.
 */
export function usePressHoldScope(): PressHoldScope {
  const parent = React.useContext(PressHoldScopeContext);
  const [scope] = React.useState(createPressHoldScope);
  React.useEffect(
    () => (parent ? parent.register(scope) : undefined),
    [parent, scope],
  );
  return scope;
}

// ---------------------------------------------------------------------------------------------------------------
// The hook: a tracker composed with a target's own press handlers.

/** The press handlers a target hands the controller (all optional; the controller decides when they run). */
export interface PressHandlers {
  onTouchStart?: ((event: GestureResponderEvent) => void) | null | undefined;
  onTouchEnd?: ((event: GestureResponderEvent) => void) | null | undefined;
  onTouchCancel?: ((event: GestureResponderEvent) => void) | null | undefined;
  onPressIn?: ((event: GestureResponderEvent) => void) | null | undefined;
  onPressMove?: ((event: GestureResponderEvent) => void) | null | undefined;
  onPressOut?: ((event: GestureResponderEvent) => void) | null | undefined;
  onPress?: ((event: GestureResponderEvent) => void) | null | undefined;
  onLongPress?: ((event: GestureResponderEvent) => void) | null | undefined;
  /** The press was cancelled (before the press-out the controller delivers for it): a row hides its fill at once. */
  onPressCancel?: ((reason: PressCancelReason) => void) | null | undefined;
}

/** A press-rect margin on every side (Pressable and Text take the rect form). */
export interface PressRect {
  readonly top: number;
  readonly left: number;
  readonly bottom: number;
  readonly right: number;
}

const RETENTION: PressRect = Object.freeze({
  top: PRESS_RETENTION_OFFSET,
  left: PRESS_RETENTION_OFFSET,
  bottom: PRESS_RETENTION_OFFSET,
  right: PRESS_RETENTION_OFFSET,
});

/** The composed handlers to spread on the target (a Pressable). `onPress`/`onLongPress` are present only when the target has them. */
export interface ControlledPressProps {
  onTouchStart: (event: GestureResponderEvent) => void;
  onTouchEnd: (event: GestureResponderEvent) => void;
  onTouchCancel: (event: GestureResponderEvent) => void;
  onPressIn: (event: GestureResponderEvent) => void;
  onPressMove: (event: GestureResponderEvent) => void;
  onPressOut: (event: GestureResponderEvent) => void;
  onPress?: (event: GestureResponderEvent) => void;
  onLongPress?: (event: GestureResponderEvent) => void;
  pressRetentionOffset: PressRect;
}

export interface PressControl {
  /** Spread on the press target. */
  readonly props: ControlledPressProps;
  /** True from a cancel until the touch is over: draw no pressed state (the target's highlight is off). */
  readonly isCancelled: boolean;
  readonly tracker: PressTracker;
}

/**
 * No longer read or written (kept exported): the controller records its touch-start handlers in a module-level WeakSet
 * instead of a symbol-keyed property on the function, which typed-bytecode runtimes refuse. Use `isPressControlled`.
 */
export const PRESS_CONTROLLED: unique symbol = Symbol.for(
  'astryx.pressControlled',
);

/** The controller's touch-start handlers, so a test can tell a controlled press target from a raw one. */
const PRESS_CONTROLLED_HANDLERS = new WeakSet<object>();

/** Whether a host's `onTouchStart` is the shared press controller's (library tests use it). */
export function isPressControlled(handler: unknown): boolean {
  return (
    typeof handler === 'function' && PRESS_CONTROLLED_HANDLERS.has(handler)
  );
}

/**
 * The shared press controller for one target: pass the target's own handlers, spread `props` on it. Handlers are
 * stable; the latest ones passed are the ones called.
 */
export function usePressControl(handlers: PressHandlers): PressControl {
  const registry = useGestureOwnerRegistry();
  const scope = React.useContext(PressHoldScopeContext);
  const latest = React.useRef(handlers);
  latest.current = handlers;
  const [isCancelled, setCancelled] = React.useState(false);
  const [tracker] = React.useState(() =>
    createPressTracker({
      onCancel(reason, event, hadPressIn) {
        setCancelled(true);
        latest.current.onPressCancel?.(reason);
        if (hadPressIn) {
          latest.current.onPressOut?.(
            event ?? ({nativeEvent: {}} as GestureResponderEvent),
          );
        }
      },
      onReset() {
        setCancelled(false);
      },
    }),
  );
  tracker.setRegistry(registry);
  React.useEffect(
    () => (scope ? scope.register(tracker) : undefined),
    [scope, tracker],
  );
  React.useEffect(() => () => tracker.dispose(), [tracker]);
  React.useEffect(() => tracker.listenForClaims(registry), [tracker, registry]);

  // Pressability reads `onPress != null` / `onLongPress != null` (a long press skips the tap only when onLongPress is
  // set), so a handler the target does not have stays absent.
  const hasPress = typeof handlers.onPress === 'function';
  const hasLongPress = typeof handlers.onLongPress === 'function';
  const props = React.useMemo<ControlledPressProps>(() => {
    const onTouchStart = (event: GestureResponderEvent) => {
      tracker.touchStart(event);
      latest.current.onTouchStart?.(event);
    };
    PRESS_CONTROLLED_HANDLERS.add(onTouchStart);
    return {
      onTouchStart,
      onTouchEnd: event => {
        tracker.touchEnd(event);
        latest.current.onTouchEnd?.(event);
      },
      onTouchCancel: event => {
        tracker.touchCancel(event);
        latest.current.onTouchCancel?.(event);
      },
      onPressIn: event => {
        if (tracker.pressIn(event)) {
          latest.current.onPressIn?.(event);
        }
      },
      onPressMove: event => {
        tracker.move(event);
        latest.current.onPressMove?.(event);
      },
      onPressOut: event => {
        if (tracker.pressOut(event)) {
          latest.current.onPressOut?.(event);
        }
      },
      ...(hasPress
        ? {
            onPress: (event: GestureResponderEvent) => {
              if (tracker.press(event)) {
                latest.current.onPress?.(event);
              }
            },
          }
        : null),
      ...(hasLongPress
        ? {
            onLongPress: (event: GestureResponderEvent) => {
              if (tracker.longPress(event)) {
                latest.current.onLongPress?.(event);
              }
            },
          }
        : null),
      pressRetentionOffset: RETENTION,
    };
  }, [tracker, hasPress, hasLongPress]);
  return React.useMemo(
    () => ({props, isCancelled, tracker}),
    [props, isCancelled, tracker],
  );
}

/**
 * The controlled press props for a pressable span of React Native Text (a Markdown inline link). Text has no
 * `onPressMove`: its `onResponderMove` runs after Pressability's own, so travel is read there.
 * a11y-alternative: none of its own — the controller relays a component's press and hold handlers; the component
 * declares the hold's alternative (docs/architecture/gesture-accessibility.md).
 */
export function textPressProps(control: PressControl): Omit<
  ControlledPressProps,
  'onPressMove'
> & {
  onResponderMove: (event: GestureResponderEvent) => void;
} {
  const {onPressMove, ...rest} = control.props;
  return {...rest, onResponderMove: onPressMove};
}

/** The long-press delay to hand Pressable so the whole hold is LONG_PRESS_MS whatever its press-in delay (R4). */
export function longPressDelay(pressDelay: number | null | undefined): number {
  return LONG_PRESS_MS - (pressDelay ?? 0);
}
