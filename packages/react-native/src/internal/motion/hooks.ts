// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Motion values owned by a component: made once in its render (idle: nothing native, nothing counted, so StrictMode's
 * discarded render leaks nothing), held from its layout effect and released (with everything derived from them) when it
 * unmounts. StrictMode's effect replay releases and holds them again. A child component's effect may hold a derived
 * value before the parent's effect runs: holding a value holds its parents (motion/motionValue.ts).
 */
import React from 'react';
import {
  createMotionValue,
  createMotionValueXY,
  holdMade,
  makeDeferred,
  releaseMade,
} from './motionValue';
import type {
  MotionKind,
  MotionRoot,
  MotionValue,
  MotionValueXY,
} from './motionValue';
import {animate} from './sources';
import {motionStyle} from './style';
import type {MotionBoundStyle, MotionStyle} from './style';
import type {MotionTransition} from './transitions';

function useHeld<T>(made: {
  readonly value: T;
  readonly made: readonly object[];
}): T {
  React.useLayoutEffect(() => {
    holdMade(made.made);
    return () => releaseMade(made.made);
  }, [made]);
  return made.value;
}

/** A root value starting at [initial] (read once), owned by the calling component. */
export function useMotionValue(initial: number = 0): MotionRoot {
  const [made] = React.useState(() =>
    makeDeferred(() => createMotionValue(initial)),
  );
  return useHeld(made);
}

/** An x/y pair of root values starting at [initial] (read once), owned by the calling component. */
export function useMotionValueXY(
  initial: {readonly x: number; readonly y: number} = {x: 0, y: 0},
): MotionValueXY {
  const [made] = React.useState(() =>
    makeDeferred(() => createMotionValueXY(initial)),
  );
  return useHeld(made);
}

/**
 * The derived value [derive] makes from other motion values (`interpolate`, `add`, …), remade when [deps] change: the
 * old one is released, the new one held. Owned by the calling component.
 */
export function useDerivedMotion<K extends MotionKind>(
  derive: () => MotionValue<K>,
  deps: React.DependencyList,
): MotionValue<K> {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const made = React.useMemo(() => makeDeferred(derive), deps);
  return useHeld(made);
}

/**
 * A value that follows [target]: it starts there, and each time [target] changes it animates to it natively with the
 * latest [transition] (a running animation is replaced). Read-only: nothing else writes it. Starting an animation renders
 * nothing (a state-driven control re-renders once, for its new target, and never per animation).
 */
export function useMotionTarget(
  target: number,
  transition: MotionTransition,
): MotionValue<'number'> {
  const value = useMotionValue(target);
  const latest = React.useRef(transition);
  const driven = React.useRef(target);
  React.useLayoutEffect(() => {
    latest.current = transition;
  });
  React.useLayoutEffect(() => {
    if (driven.current === target) {
      return;
    }
    driven.current = target;
    animate(value, target, latest.current);
  }, [value, target]);
  return value;
}

/**
 * `motionStyle(build())`, remade only when [deps] change: the bound view gets the same style object across renders, so
 * a re-render does not hand React Native new animated props (on Android a re-commit of a natively animated prop can
 * put back its stale JavaScript value).
 */
export function useMotionStyle(
  build: () => MotionStyle,
  deps: React.DependencyList,
): MotionBoundStyle {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return React.useMemo(() => motionStyle(build()), deps);
}
