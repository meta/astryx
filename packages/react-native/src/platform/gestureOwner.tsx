// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Gesture ownership (rn-library.md section 3.7, "Gesture ownership"): a small, dependency-free protocol by which a
 * component that handles a drag tells whoever else might take the same touch — an app's navigator above it (an
 * iOS-style content-wide back swipe, a pager, a drawer) — that a drag starting on it, in a given direction, is its own.
 *
 * - Owners (library components with a drag of their own: an Item row with swipe actions, Slider, Toast, BottomSheet,
 *   the library's horizontal scrollers) call `useGestureOwner({canHandle})` and spread its `touchProps` on the view the
 *   drag starts on. React Native delivers a touch start to every view under the finger (`onTouchStart` bubbles,
 *   whoever later becomes the responder), so each owner under the finger notes itself against that touch — the
 *   innermost first, as the touch start bubbles out from the view under the finger.
 * - Nested owners: an owner inside another (a swipe row in a horizontal strip) is an inner owner. The outer one hears
 *   the touch start after it, so it can ask `wants` before noting itself and learn what the inner owners take; a scroll
 *   owner (`useScrollGestureOwner`) defers to them — its scroll view is off for that touch — when they take every
 *   direction it could scroll, or once one of them claims the touch. The touch-frame hook (platform/gestureOwnerView)
 *   passes each frame its nesting `depth`, so a native provider can prefer the innermost frame too.
 * - Navigators ask, once the touch has a direction: `registry.wants(touchKey(startEvent), direction)` — is there an owner
 *   under this touch's start that takes a drag this way? If so the navigator defers: it does not claim the move, and it
 *   does not claim the touch from a scroll event either (a vertical list drifting under a mostly horizontal drag emits
 *   user-driven scroll events that negotiate the responder before the owner's own move claim can).
 * - Claims: whoever takes the touch records it (`claim`), so an owner that was shut out of the responder negotiation
 *   (a scroll view above it took the touch first) can tell a navigator's claim from a scroll view's and follow the
 *   touch itself only when no navigator holds it (`claimant`).
 *
 * Directions are physical (window coordinates: `right` is the finger moving toward larger x); an owner translates
 * them under RTL itself. Nothing is measured: an owner is "under the touch" because it heard the touch start.
 * A nested `GestureOwnerProvider` (a LayerProvider inside a doc-site stage) passes its parent's registry through, so
 * an app has one registry however its providers nest.
 *
 * These are responder-model facts (test/responder.ts), not device gesture or feel evidence.
 */
import React from 'react';
import type {GestureResponderEvent} from 'react-native';

export type GestureDirection = 'left' | 'right' | 'up' | 'down';

export interface GestureOwner {
  /** Whether a drag that starts on this owner and moves in `direction` is its own (asked when the direction is known). */
  canHandle(direction: GestureDirection): boolean;
}

/** Who took a touch: a navigator (by its own label) or an owner. */
export type GestureClaimant = GestureOwner | 'navigator';

/** Identifies one touch: the start event's timestamp (every handler of that touch start sees the same event). */
export type GestureTouchKey = number;

export interface GestureOwnerRegistry {
  /**
   * Navigator side, optional: a touch `key` starts (from a start-capture handler, which runs before any owner hears the
   * touch). Forgets the previous touch's owners and claim even when the key repeats.
   */
  beginTouch(key: GestureTouchKey): void;
  /** Owner side (`useGestureOwner` does it): this owner heard the touch `key` start on it. */
  noteTouch(owner: GestureOwner, key: GestureTouchKey): void;
  /** Navigator side: an owner under the start of touch `key` (other than `except`) takes a drag in `direction`. */
  wants(
    key: GestureTouchKey,
    direction: GestureDirection,
    except?: GestureOwner,
  ): boolean;
  /** Records who took touch `key` (a navigator on its grant, an owner when its drag starts). */
  claim(key: GestureTouchKey, claimant: GestureClaimant): void;
  /** Who took touch `key`, or null. */
  claimant(key: GestureTouchKey): GestureClaimant | null;
  /** Touch `key` ended (owners' `onTouchEnd`/`onTouchCancel` do it): the next note starts afresh even at the same key. */
  endTouch(key: GestureTouchKey): void;
  /**
   * Hears every claim as it is made (the press controller cancels a press of that touch at once, so its highlight goes
   * with the claim rather than at the release). Optional: a registry without it is polled at the press's next event.
   */
  subscribeClaims?(listener: (key: GestureTouchKey) => void): () => void;
}

/** The key of the touch an event belongs to, read from its start event (`onTouchStart`, a start negotiation). */
export function touchKey(event: GestureResponderEvent): GestureTouchKey {
  return event.nativeEvent.timestamp;
}

export function createGestureOwnerRegistry(): GestureOwnerRegistry {
  // Only the current touch is kept: a new key forgets the previous touch's owners and claim.
  let current: GestureTouchKey | null = null;
  let owners: GestureOwner[] = [];
  let claimedBy: GestureClaimant | null = null;
  let ended = false;
  const claimListeners = new Set<(key: GestureTouchKey) => void>();
  const enter = (key: GestureTouchKey) => {
    if (current === key && !ended) {
      return;
    }
    current = key;
    ended = false;
    owners = [];
    claimedBy = null;
  };
  return {
    beginTouch(key) {
      ended = true;
      enter(key);
    },
    noteTouch(owner, key) {
      enter(key);
      if (!owners.includes(owner)) {
        owners.push(owner);
      }
    },
    wants(key, direction, except) {
      return (
        current === key &&
        !ended &&
        owners.some(owner => owner !== except && owner.canHandle(direction))
      );
    },
    claim(key, claimant) {
      enter(key);
      claimedBy = claimant;
      for (const listener of [...claimListeners]) {
        listener(key);
      }
    },
    claimant(key) {
      return current === key && !ended ? claimedBy : null;
    },
    endTouch(key) {
      if (current === key) {
        ended = true;
      }
    },
    subscribeClaims(listener) {
      claimListeners.add(listener);
      return () => {
        claimListeners.delete(listener);
      };
    },
  };
}

export const GestureOwnerContext =
  React.createContext<GestureOwnerRegistry | null>(null);
GestureOwnerContext.displayName = 'AstryxGestureOwnerContext';

/** The nearest registry, or null outside every provider. */
export function useGestureOwnerRegistry(): GestureOwnerRegistry | null {
  return React.useContext(GestureOwnerContext);
}

/** Provides a registry to its subtree; inside another provider it passes that one through (one registry per app). */
export function GestureOwnerProvider({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  const parent = React.useContext(GestureOwnerContext);
  const [own] = React.useState(createGestureOwnerRegistry);
  return (
    <GestureOwnerContext.Provider value={parent ?? own}>
      {children}
    </GestureOwnerContext.Provider>
  );
}

export interface GestureOwnerBinding {
  /** Spread on the view the owner's drag starts on (call these from the view's own touch handlers when it has some). */
  readonly touchProps: {
    onTouchStart: (event: GestureResponderEvent) => void;
    onTouchEnd: (event: GestureResponderEvent) => void;
    onTouchCancel: (event: GestureResponderEvent) => void;
  };
  /** The registry the owner registered with (null outside every provider). */
  readonly registry: GestureOwnerRegistry | null;
  /** This owner, as the registry knows it (for `claim`). */
  readonly owner: GestureOwner;
}

/**
 * Registers a drag owner: `canHandle(direction)` is read when a navigator asks (keep it current through refs or state;
 * the latest function is used). With `enabled` false the owner notes nothing.
 */
export function useGestureOwner({
  canHandle,
  enabled = true,
}: {
  canHandle: (direction: GestureDirection) => boolean;
  enabled?: boolean;
}): GestureOwnerBinding {
  const registry = useGestureOwnerRegistry();
  const live = React.useRef({canHandle, enabled});
  live.current = {canHandle, enabled};
  const owner = React.useMemo<GestureOwner>(
    () => ({
      canHandle: direction =>
        live.current.enabled && live.current.canHandle(direction),
    }),
    [],
  );
  const onTouchStart = React.useCallback(
    (event: GestureResponderEvent) => {
      if (!registry || !live.current.enabled) {
        return;
      }
      if ((event.nativeEvent.touches?.length ?? 1) > 1) {
        return;
      }
      registry.noteTouch(owner, touchKey(event));
    },
    [registry, owner],
  );
  const lastKey = React.useRef<GestureTouchKey | null>(null);
  const onTouchStartTracked = React.useCallback(
    (event: GestureResponderEvent) => {
      lastKey.current = touchKey(event);
      onTouchStart(event);
    },
    [onTouchStart],
  );
  const onTouchEnd = React.useCallback(
    (event: GestureResponderEvent) => {
      if (
        (event.nativeEvent.touches?.length ?? 0) > 0 ||
        lastKey.current === null
      ) {
        return;
      }
      registry?.endTouch(lastKey.current);
    },
    [registry],
  );
  return React.useMemo(
    () => ({
      touchProps: {
        onTouchStart: onTouchStartTracked,
        onTouchEnd,
        onTouchCancel: onTouchEnd,
      },
      registry,
      owner,
    }),
    [onTouchStartTracked, onTouchEnd, registry, owner],
  );
}

/** The physical direction of a drag of (dx, dy) along its larger axis. */
export function dragDirection(dx: number, dy: number): GestureDirection {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}
