// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The router's performance marks (the package README's "Performance marks"; platform/performance/marks.ts): standard `performance.mark` / `measure` entries
 * named `astryx.screen.first-content`, `astryx.navigation.push` and `astryx.navigation.pop`, emitted from the one place
 * every handled action passes — the store's commit — plus one layout signal from the hosts (`screenContentLaidOut`).
 * - First content: when an action puts a route on the focused chain for the first time, the request is marked; the
 *   host's content container reports its first layout and the measure ends (initial routes, which no action focused,
 *   measure from the root's first render without a start mark). Once per route key. The hosts report every first
 *   layout, recording or not, so a screen that laid out before recording started is known and never measured.
 * - Push / pop: the deepest stack on the focused path whose top changed. A top that was not in the stack before is a
 *   push (PUSH, NAVIGATE, REPLACE, …); a top that was is a pop (POP, GO_BACK, POP_TO, POP_TO_TOP, NAVIGATE to an earlier
 *   route). The measure ends at that route's `transitionEnd` (the host's `onDidShow`). A later action on the same stack
 *   supersedes a pending one (its start mark stays, no measure). Native pops (`NATIVE_POP`) are not measured: the
 *   transition is over when the router hears of them. A stack entering the tree has no previous top: no push.
 * While recording is off this costs one boolean read per action and one set write per screen's first layout.
 */
import {NATIVE_POP} from '../router/actions';
import {
  findNavigatorOfRoute,
  findPath,
  focusedChain,
  isNavigatorState,
  removedRoutes,
} from '../router/tree';
import type {NavigationAction, NavigatorState, Route} from '../router/types';
import {
  ASTRYX_PERFORMANCE_METRICS,
  AstryxPerformance,
  beginMeasure,
  endMeasure,
  isMeasuring,
  performanceNow,
  recordMeasure,
} from '../../platform/performance/marks';
import type {PendingMeasure} from '../../platform/performance/marks';
import type {NavigationStore} from './store';
import {reportFirstContent} from '../../../platform/src/performance/launchHold';

type Focus = {at: number; action: string; pending: PendingMeasure | null};
type Transition = {pending: PendingMeasure; off: () => void};

type PerformanceRecord = {
  rootAt: number;
  /** Route key → the action that focused it, until its first content lays out. */
  focus: Map<string, Focus>;
  /** Route keys whose content has laid out (measured, or laid out before recording started). */
  laidOut: Set<string>;
  /** Stack navigator key → the push or pop awaiting its `transitionEnd`. */
  transitions: Map<string, Transition>;
};

const records = new WeakMap<NavigationStore, PerformanceRecord>();

/** The deepest stack on `next`'s focused path whose top route changed, and whether that is a push or a pop. */
export function stackTopChange(
  previous: NavigatorState,
  next: NavigatorState,
): {navigatorKey: string; top: Route; kind: 'push' | 'pop'} | undefined {
  let result:
    {navigatorKey: string; top: Route; kind: 'push' | 'pop'} | undefined;
  let node: NavigatorState | undefined = next;
  while (node) {
    const top: Route | undefined = node.routes[node.index];
    if (node.type === 'stack' && top) {
      const path = findPath(previous, node.key);
      const before = path?.[path.length - 1];
      // A stack entering the tree has no previous top: nothing to compare.
      if (before) {
        const topBefore = before.routes[before.index];
        if (!topBefore || topBefore.key !== top.key) {
          result = {
            navigatorKey: node.key,
            top,
            kind: before.routes.some(route => route.key === top.key)
              ? 'pop'
              : 'push',
          };
        }
      }
    }
    node = top && isNavigatorState(top.state) ? top.state : undefined;
  }
  return result;
}

/** Observes the store's commits for marks; returns the detach. One per `NavigationRoot`, from its layout effect. */
export function attachNavigationPerformance(
  store: NavigationStore,
  rootAt: number,
): () => void {
  const record: PerformanceRecord = {
    rootAt,
    focus: new Map(),
    laidOut: new Set(),
    transitions: new Map(),
  };
  records.set(store, record);
  const supersede = (navigatorKey: string) => {
    const transition = record.transitions.get(navigatorKey);
    if (!transition) {
      return;
    }
    transition.off();
    record.transitions.delete(navigatorKey);
  };
  const onCommit = ({
    action,
    previous,
    next,
  }: {
    action: NavigationAction;
    previous: NavigatorState;
    next: NavigatorState;
  }) => {
    for (const route of removedRoutes(previous, next)) {
      record.focus.delete(route.key);
      record.laidOut.delete(route.key);
    }
    if (!AstryxPerformance.isEnabled()) {
      return;
    }
    const before = focusedChain(previous);
    const now = performanceNow();
    for (const route of focusedChain(next)) {
      if (
        record.laidOut.has(route.key) ||
        before.some(was => was.key === route.key)
      ) {
        continue;
      }
      const navigator =
        findNavigatorOfRoute(next, route.key)?.type ?? 'unknown';
      record.focus.set(route.key, {
        at: now,
        action: action.type,
        pending: beginMeasure(ASTRYX_PERFORMANCE_METRICS.screenFirstContent, {
          route: route.name,
          key: route.key,
          navigator,
          action: action.type,
        }),
      });
    }
    if (action.type === NATIVE_POP) {
      return;
    }
    const change = stackTopChange(previous, next);
    if (!change) {
      return;
    }
    supersede(change.navigatorKey);
    const pending = beginMeasure(
      change.kind === 'push'
        ? ASTRYX_PERFORMANCE_METRICS.navigationPush
        : ASTRYX_PERFORMANCE_METRICS.navigationPop,
      {route: change.top.name, key: change.top.key, action: action.type},
    );
    if (!pending) {
      return;
    }
    const off = store.addListener(change.top.key, 'transitionEnd', () => {
      off();
      record.transitions.delete(change.navigatorKey);
      endMeasure(pending);
    });
    record.transitions.set(change.navigatorKey, {pending, off});
  };
  store.commitListeners.add(onCommit);
  return () => {
    store.commitListeners.delete(onCommit);
    for (const transition of record.transitions.values()) {
      transition.off();
    }
    record.transitions.clear();
    records.delete(store);
  };
}

/**
 * A host's content container laid out for route `route` (every layout, recording or not): the first one ends the
 * route's `astryx.screen.first-content`, or records that it is showing when nothing was recording.
 */
export function screenContentLaidOut(
  store: NavigationStore,
  route: Route,
  navigator: 'stack' | 'tabs',
): void {
  const record = records.get(store);
  if (!record || record.laidOut.has(route.key)) {
    return;
  }
  record.laidOut.add(route.key);
  // The focused leaf's first layout is the app's first content: the Android shell lets its launch window go
  // (platform/src/performance/launchHold.ts; once per runtime, later screens do nothing).
  const chain = focusedChain(store.getTree());
  if (chain[chain.length - 1]?.key === route.key) {
    reportFirstContent();
  }
  const focus = record.focus.get(route.key);
  record.focus.delete(route.key);
  if (!isMeasuring(ASTRYX_PERFORMANCE_METRICS.screenFirstContent)) {
    return;
  }
  if (focus?.pending) {
    endMeasure(focus.pending, {navigator});
  } else {
    recordMeasure(
      ASTRYX_PERFORMANCE_METRICS.screenFirstContent,
      focus?.at ?? record.rootAt,
      performanceNow(),
      {
        route: route.name,
        key: route.key,
        navigator,
        action: focus?.action ?? 'initial',
      },
    );
  }
}
