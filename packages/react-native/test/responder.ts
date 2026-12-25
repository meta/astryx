// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A small model of React Native's gesture responder negotiation for library tests: capture from the root down, then
 * bubble from the target up — over the ancestors of the lowest common ancestor with the current responder, skipping
 * it when it is the responder — and the termination request on a transfer; then the move, release or terminate goes
 * to the responder. Events carry a `touchHistory` like React Native's ResponderTouchHistoryStore (one touch), so
 * `PanResponder` computes its gesture state (dx, dy, vx, vy) from them as it does on a device.
 * Touch events follow the negotiation (React Native's ResponderEventPlugin runs before the plugin that dispatches touch
 * events): `onTouchStart` after the start negotiation, `onTouchMove` after the responder's move, `onTouchEnd` after the
 * responder's release and `onTouchCancel` after its termination, to every view under the finger, whoever holds the
 * touch.
 * `frame` (a page-coordinate rectangle) is what `currentTarget.measure` reports, so Pressability measures its press
 * rect and sends its own leave / re-enter signals; without it the region is never measured.
 * `scroll(view, event)` models a scroll view's user-driven scroll event during the touch: on iOS (Fabric) a scroll
 * event the finger drives carries `responderIgnoreScroll: false`, so it negotiates the responder too — capture from the
 * root down to the scroll view, then bubble from the scroll view up (a scroll view's descendants are never asked) — and
 * is then delivered to the scroll view's `onScroll`. `test/scrollModel.tsx` has a scroll view that claims such an
 * event the way React Native's ScrollView.js does.
 * These are test-renderer facts about which handler claims a touch, in which phase, and what it does with it — not
 * gesture, feel or device evidence.
 */
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';

export type ResponderKind = 'Start' | 'Move' | 'Scroll';

interface TouchRecord {
  touchActive: boolean;
  startPageX: number;
  startPageY: number;
  startTimeStamp: number;
  currentPageX: number;
  currentPageY: number;
  currentTimeStamp: number;
  previousPageX: number;
  previousPageY: number;
  previousTimeStamp: number;
}

const HOST_STUB = {measure: () => undefined, measureInWindow: () => undefined};

/** The host nodes from `target` up to the root. */
export function hostChain(target: ReactTestInstance): ReactTestInstance[] {
  const chain: ReactTestInstance[] = [];
  for (let node: ReactTestInstance | null = target; node; node = node.parent) {
    if (typeof node.type === 'string') {
      chain.push(node);
    }
  }
  return chain;
}

/**
 * The host that holds a press responder (a Pressable's View: Pressability's handlers): `node` or its nearest ancestor
 * that has one, else its first descendant that has one (an id that lands on a wrapper around the press target).
 */
export function pressHostOf(node: ReactTestInstance): ReactTestInstance {
  const isResponder = (candidate: ReactTestInstance) =>
    typeof candidate.type === 'string' &&
    typeof candidate.props.onResponderGrant === 'function';
  for (
    let current: ReactTestInstance | null = node;
    current;
    current = current.parent
  ) {
    if (isResponder(current)) {
      return current;
    }
  }
  const below = node.findAll(isResponder);
  if (below[0]) {
    return below[0];
  }
  throw new Error(
    'pressHostOf: no responder on the node, its ancestors or its descendants',
  );
}

/** Calls `name` on each host of the chain that is still mounted (React Native delivers nothing to a removed view). */
function deliverToChain(
  chain: readonly ReactTestInstance[],
  name: string,
  event: object,
) {
  for (const node of chain) {
    let handler: unknown;
    try {
      handler = node.props[name];
    } catch {
      continue;
    }
    if (typeof handler === 'function') {
      (handler as (event: object) => void)(event);
    }
  }
}

/** Runs one negotiation; returns the responder afterwards (the previous one when nobody claims or it refuses). */
export function negotiate(
  kind: ResponderKind,
  target: ReactTestInstance,
  event: object,
  responder: ReactTestInstance | null,
): ReactTestInstance | null {
  let path = hostChain(target);
  if (responder) {
    const responderPath = hostChain(responder);
    const ancestor = path.find(node => responderPath.includes(node));
    if (ancestor) {
      path = path.slice(
        path.indexOf(ancestor) + (ancestor === responder ? 1 : 0),
      );
    }
  }
  let wants: ReactTestInstance | null = null;
  // A should-set handler may update state (a swipe row closing another): one act around the negotiation.
  act(() => {
    wants =
      [...path]
        .reverse()
        .find(
          node =>
            node.props[`on${kind}ShouldSetResponderCapture`]?.(event) === true,
        ) ??
      path.find(
        node => node.props[`on${kind}ShouldSetResponder`]?.(event) === true,
      ) ??
      null;
  });
  const claimer = wants as ReactTestInstance | null;
  if (!claimer || claimer === responder) {
    return responder;
  }
  if (responder) {
    if (responder.props.onResponderTerminationRequest?.(event) === false) {
      claimer.props.onResponderReject?.(event);
      return responder;
    }
    act(() => responder.props.onResponderTerminate?.(event));
  }
  act(() => claimer.props.onResponderGrant?.(event));
  return claimer;
}

/**
 * One finger: `start` on a target, `move` to page points, `release` or `cancel`. Each step negotiates first and then
 * delivers the event to the responder, as React Native does. `responder()` reads who holds the touch.
 */
export interface FingerFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function finger(
  target: ReactTestInstance,
  x: number,
  y: number,
  t = 0,
  {frame}: {frame?: FingerFrame} = {},
) {
  const record: TouchRecord = {
    touchActive: true,
    startPageX: x,
    startPageY: y,
    startTimeStamp: t,
    currentPageX: x,
    currentPageY: y,
    currentTimeStamp: t,
    previousPageX: x,
    previousPageY: y,
    previousTimeStamp: t,
  };
  const history = {
    touchBank: [record],
    numberActiveTouches: 1,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: t,
  };
  let responder: ReactTestInstance | null = null;
  let now = t;
  // After a cancel the touch is over for JavaScript: React Native delivers no more of its events (on Android a native
  // gesture that took the touch stops the JS dispatcher for the rest of it).
  let over = false;
  const framed = frame
    ? {
        measure: (
          callback: (
            x: number,
            y: number,
            width: number,
            height: number,
            pageX: number,
            pageY: number,
          ) => void,
        ) => callback(0, 0, frame.width, frame.height, frame.x, frame.y),
        measureInWindow: (
          callback: (
            x: number,
            y: number,
            width: number,
            height: number,
          ) => void,
        ) => callback(frame.x, frame.y, frame.width, frame.height),
      }
    : HOST_STUB;
  const event = () => ({
    nativeEvent: {
      pageX: record.currentPageX,
      pageY: record.currentPageY,
      locationX: 0,
      locationY: 0,
      timestamp: now,
      identifier: 0,
      touches: record.touchActive
        ? [
            {
              pageX: record.currentPageX,
              pageY: record.currentPageY,
              identifier: 0,
            },
          ]
        : [],
      changedTouches: [
        {pageX: record.currentPageX, pageY: record.currentPageY, identifier: 0},
      ],
    },
    touchHistory: history,
    target,
    // Pressability measures the view it was granted on (`currentTarget.measure`); the renderer has no layout, so only
    // a given `frame` is reported.
    currentTarget: frame ? framed : HOST_STUB,
    persist: () => undefined,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  });
  // The start negotiates first (React Native's ResponderEventPlugin runs before the plugin that dispatches touch
  // events); then the touch start reaches every view under the finger (onTouchStart bubbles), whoever claimed it.
  responder = negotiate('Start', target, event(), null);
  act(() => {
    for (const node of hostChain(target)) {
      node.props.onTouchStart?.(event());
    }
  });
  const api = {
    responder: () => responder,
    /** Moves the finger to (x2, y2) at time t2 (default: 16 ms later). */
    move(x2: number, y2: number, t2 = now + 16) {
      if (over) {
        return api;
      }
      now = t2;
      record.previousPageX = record.currentPageX;
      record.previousPageY = record.currentPageY;
      record.previousTimeStamp = record.currentTimeStamp;
      record.currentPageX = x2;
      record.currentPageY = y2;
      record.currentTimeStamp = t2;
      history.mostRecentTimeStamp = t2;
      responder = negotiate('Move', target, event(), responder);
      const holder = responder;
      if (holder) {
        act(() => holder.props.onResponderMove?.(event()));
      }
      act(() => {
        for (const node of hostChain(target)) {
          node.props.onTouchMove?.(event());
        }
      });
      return api;
    },
    /**
     * A user-driven scroll event from `scroller` (a host node above the finger) while the finger is down: negotiates
     * the responder ('Scroll'), then reaches the scroller's `onScroll`. `nativeEvent` adds to the scroll metrics.
     */
    scroll(scroller: ReactTestInstance, nativeEvent: object = {}) {
      if (over) {
        return api;
      }
      const scrollEvent = {
        ...event(),
        target: scroller,
        nativeEvent: {
          contentOffset: {x: 0, y: 0},
          contentSize: {width: 0, height: 0},
          layoutMeasurement: {width: 0, height: 0},
          responderIgnoreScroll: false,
          timestamp: now,
          ...nativeEvent,
        },
      };
      responder = negotiate('Scroll', scroller, scrollEvent, responder);
      act(() => scroller.props.onScroll?.(scrollEvent));
      return api;
    },
    /** Moves in `steps` equal steps to (x2, y2) over `ms`. */
    drag(x2: number, y2: number, ms = 160, steps = 8) {
      const [x0, y0, t0] = [record.currentPageX, record.currentPageY, now];
      for (let step = 1; step <= steps; step++) {
        api.move(
          x0 + ((x2 - x0) * step) / steps,
          y0 + ((y2 - y0) * step) / steps,
          t0 + (ms * step) / steps,
        );
      }
      return api;
    },
    /**
     * Lifts the finger at time t2; `at` lifts it at another page point with no move before it (every move coalesced into
     * the release, as a busy UI thread or an injected 40 ms swipe can deliver it).
     */
    release(t2 = now + 16, at?: {x: number; y: number}) {
      if (over) {
        return null;
      }
      now = t2;
      if (at) {
        record.previousPageX = record.currentPageX;
        record.previousPageY = record.currentPageY;
        record.currentPageX = at.x;
        record.currentPageY = at.y;
      }
      record.touchActive = false;
      record.currentTimeStamp = t2;
      history.numberActiveTouches = 0;
      history.mostRecentTimeStamp = t2;
      const holder = responder;
      // The views under the finger as the release begins: a release that unmounts the target (a menu row closing its
      // menu) leaves them without a touch end.
      const chain = hostChain(target);
      if (holder) {
        act(() => holder.props.onResponderRelease?.(event()));
      }
      act(() => deliverToChain(chain, 'onTouchEnd', event()));
      responder = null;
      return holder;
    },
    /** The system takes the touch away (onResponderTerminate), as a scroll view or the OS can; the touch is then over. */
    cancel() {
      if (over) {
        return null;
      }
      over = true;
      record.touchActive = false;
      history.numberActiveTouches = 0;
      const holder = responder;
      const chain = hostChain(target);
      if (holder) {
        act(() => holder.props.onResponderTerminate?.(event()));
      }
      act(() => deliverToChain(chain, 'onTouchCancel', event()));
      responder = null;
      return holder;
    },
  };
  return api;
}
