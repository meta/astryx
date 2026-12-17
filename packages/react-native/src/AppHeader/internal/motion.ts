// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/AppHeader/internal/motion.ts
 * @input The header's collapse crossings, its rows and the theme's colours
 * @output The header's timed parts (a value that runs to 1 when a part enters and back to 0 when it leaves, on the native
 *   driver, and whether the part is still mounted), Material 3's two bar fills, the Android band's lower edge and the
 *   floating header's collapsed slots. The pure parts are tested without a renderer.
 * @position AppHeader's content-props path (`startContent` / `endContent` / `search` / `searchEndContent`): the search
 *   field keeps its capsule while the scroll moves it, and the buttons that take its place in the bar materialize there
 *   at the collapse crossing (timed, never scrubbed by the scroll), sharing the trailing edge's glass. Headers written
 *   with the data props keep their scroll-linked capsule-to-circle collapse.
 */
import React from 'react';
import {Animated, Easing} from 'react-native';
import type {ColorValue} from 'react-native';
import {lightnessStep, opaqueOver} from '../../internal/paint';

/** How long a timed part takes (ms): UIKit's glass materialize, Material 3's fade, and the crossfade under Reduce Motion. */
export const TIMED_MS = {ios: 350, android: 150, crossfade: 200} as const;

/** A part that materializes starts at this scale (UIKit's materialize). */
export const MATERIALIZE_FROM = 0.82;

/** How wide each glyph that joins a shared capsule makes it (pt). */
export const JOINED_GLYPH = 40;

/** The duration of a timed part on this platform, a crossfade under Reduce Motion (or Prefer Cross-Fade Transitions). */
export function timedDuration(ios: boolean, crossfades: boolean): number {
  if (crossfades) {
    return TIMED_MS.crossfade;
  }
  return ios ? TIMED_MS.ios : TIMED_MS.android;
}

/**
 * The engine's microtask queue: every JavaScript engine React Native runs on has it, but React Native's own types do not
 * declare it (an app's TypeScript sees it only when another package brings Node's or the DOM's types).
 */
declare function queueMicrotask(callback: () => void): void;

/** Starts an animation after the commit's queued microtasks; the returned cleanup cancels or stops it. */
function startAfterCommit(
  make: () => Animated.CompositeAnimation,
  onEnd?: (finished: boolean) => void,
): () => void {
  let cancelled = false;
  let run: Animated.CompositeAnimation | null = null;
  queueMicrotask(() => {
    if (cancelled) {
      return;
    }
    run = make();
    run.start(({finished}) => onEnd?.(finished));
  });
  return () => {
    cancelled = true;
    run?.stop();
  };
}

/**
 * A timed part: `progress` runs to 1 when `on` turns true and back to 0 when it turns false (on the native driver; a
 * reversal mid-way runs back from where it is); `present` stays true until a part that left has run out, so the part can
 * stay mounted while it fades. The first render takes `on` at once (a header mounted already collapsed is collapsed).
 */
export function useTimed(
  on: boolean,
  duration: number,
): {progress: Animated.Value; present: boolean} {
  const progress = React.useRef<Animated.Value | null>(null);
  if (progress.current === null) {
    progress.current = new Animated.Value(on ? 1 : 0);
  }
  const value = progress.current;
  const [present, setPresent] = React.useState(on);
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    if (on) {
      setPresent(true);
    }
    // Started in a microtask: React Native detaches an unmounted view's animated props in a microtask queued during the
    // commit, and starting a native-driver animation first would walk into a view already gone.
    return startAfterCommit(
      () =>
        Animated.timing(value, {
          toValue: on ? 1 : 0,
          duration,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      finished => {
        if (finished && !on) {
          setPresent(false);
        }
      },
    );
  }, [on, duration, value]);
  return {progress: value, present: on || present};
}

/** An item leaving a shared capsule: drawn where it was while its glyph runs out, then dropped. */
export interface LeavingItem<T> {
  readonly item: T;
  /** Where it stood among the items (it is drawn back there while it leaves). */
  readonly index: number;
  readonly progress: Animated.Value;
}

/**
 * Items removed while `active` (an endContent button dropped while the header is collapsed) keep being drawn where they
 * were while their glyph runs out on the timer (dematerializing out of the shared capsule), then are dropped; the
 * capsule's glass springs to its new width once they are gone. Items removed while not `active` leave at once.
 */
export function useLeaving<T extends {readonly id: string}>(
  items: readonly T[],
  active: boolean,
  duration: number,
): readonly LeavingItem<T>[] {
  const previous = React.useRef<readonly T[]>(items);
  const [leaving, setLeaving] = React.useState<readonly LeavingItem<T>[]>([]);
  const started = React.useRef(new Set<Animated.Value>());
  React.useLayoutEffect(() => {
    const now = new Set(items.map(item => item.id));
    const before = previous.current;
    previous.current = items;
    if (!active) {
      return;
    }
    const gone = before
      .map((item, index) => ({item, index}))
      .filter(({item}) => !now.has(item.id));
    if (gone.length === 0) {
      return;
    }
    setLeaving(list => [
      ...list.filter(entry => !now.has(entry.item.id)),
      ...gone.map(({item, index}) => ({
        item,
        index,
        progress: new Animated.Value(1),
      })),
    ]);
  }, [items, active]);
  React.useEffect(() => {
    const stops: Array<() => void> = [];
    for (const entry of leaving) {
      if (started.current.has(entry.progress)) {
        continue;
      }
      started.current.add(entry.progress);
      stops.push(
        startAfterCommit(
          () =>
            Animated.timing(entry.progress, {
              toValue: 0,
              duration,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
            }),
          () => {
            started.current.delete(entry.progress);
            setLeaving(list => list.filter(other => other !== entry));
          },
        ),
      );
    }
    return undefined;
  }, [leaving, duration]);
  return leaving;
}

/**
 * A number that moves to a new value on a timer (the bar title's offset as the trailing capsule grows), on the native
 * driver. Until `ready` (the parts it depends on are measured) and for the first value once ready, it takes the value at
 * once, so a screen never opens with its title sliding into place.
 */
export function useTimedNumber(
  target: number,
  duration: number,
  ready = true,
): Animated.Value {
  const ref = React.useRef<Animated.Value | null>(null);
  if (ref.current === null) {
    ref.current = new Animated.Value(target);
  }
  const value = ref.current;
  const last = React.useRef<number | null>(ready ? target : null);
  React.useEffect(() => {
    if (!ready || last.current === null) {
      if (ready) {
        last.current = target;
      }
      value.setValue(target);
      return undefined;
    }
    if (last.current === target) {
      return undefined;
    }
    last.current = target;
    return startAfterCommit(() =>
      Animated.timing(value, {
        toValue: target,
        duration,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    );
  }, [target, duration, value, ready]);
  return value;
}

/**
 * The side of a crossing the scroll is on (`value >= at`), as React state set only at a crossing (no listener when
 * `enabled` is false). Seeded from the value at mount.
 */
export function useCrossing(
  scrollY: Animated.Value,
  at: number,
  enabled: boolean,
): boolean {
  const read = (scrollY as unknown as {__getValue?: () => number}).__getValue;
  const now = typeof read === 'function' ? read.call(scrollY) : 0;
  const [side, setSide] = React.useState(enabled && now >= at);
  const current = React.useRef(side);
  React.useEffect(() => {
    if (!enabled) {
      current.current = false;
      setSide(false);
      return undefined;
    }
    const sync = (value: number) => {
      if (value >= at !== current.current) {
        current.current = value >= at;
        setSide(current.current);
      }
    };
    const get = (scrollY as unknown as {__getValue?: () => number}).__getValue;
    sync(typeof get === 'function' ? get.call(scrollY) : 0);
    const listener = scrollY.addListener(({value}) => sync(value));
    return () => scrollY.removeListener(listener);
  }, [scrollY, at, enabled]);
  return side;
}

/** Calls `onChange` when `value` changes after the first render (never for the value it mounted with). */
export function useOnChange(
  value: boolean,
  onChange: ((value: boolean) => void) | undefined,
): void {
  const latest = React.useRef(onChange);
  latest.current = onChange;
  const last = React.useRef(value);
  React.useEffect(() => {
    if (last.current === value) {
      return;
    }
    last.current = value;
    latest.current?.(value);
  }, [value]);
}

/** One step of Material 3's surface containers (CIE L*): surface → surfaceContainer is about this far in each mode. */
export const M3_CONTAINER_STEP: Readonly<Record<'light' | 'dark', number>> = {
  light: 3.5,
  dark: 6,
};

const channels = (hex: string): [number, number, number] =>
  [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)) as [
    number,
    number,
    number,
  ];
const toHex = (rgb: readonly number[]): string =>
  `#${rgb
    .map(v =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/**
 * `page` stepped `steps` container steps off itself (darker in light mode, lighter in dark, as Material's surface
 * containers), by mixing toward black or white until the lightness step is reached. Unreadable colours come back as given.
 */
export function steppedOff(
  page: ColorValue,
  steps: number,
  mode: 'light' | 'dark',
): ColorValue {
  const base = opaqueOver(page, undefined);
  if (base === null) {
    return page;
  }
  const target = M3_CONTAINER_STEP[mode] * steps;
  const rgb = channels(base);
  const toward = mode === 'dark' ? 255 : 0;
  for (let t = 0.005; t <= 1; t += 0.005) {
    const candidate = toHex(rgb.map(v => v + (toward - v) * t));
    if (lightnessStep(candidate, base) >= target - 0.05) {
      return candidate;
    }
  }
  return toHex(rgb.map(() => toward));
}

/**
 * Material 3's top app bar fills (pure): the container once content scrolls under it (`scrolled`: surfaceContainer, one
 * step off the page) and the search bar on it (`field`: surfaceContainerHigh, a step above the scrolled bar). The theme's
 * `backgroundMuted` is the scrolled fill where it stands a whole step off the page, else (Neutral, whose muted is its
 * page) the page stepped by one. The field is the theme's search fill (`fieldTheme`) where it stands at least a step
 * further from the page than the scrolled fill, else the page stepped by two.
 */
export function m3BarFills({
  page,
  muted,
  fieldTheme,
  mode,
}: {
  page: ColorValue;
  muted: ColorValue;
  fieldTheme: ColorValue;
  mode: 'light' | 'dark';
}): {scrolled: ColorValue; field: ColorValue} {
  const step = M3_CONTAINER_STEP[mode];
  const mutedStep = lightnessStep(muted, page);
  const scrolled =
    mutedStep >= step - 0.05 && mutedStep <= 2 * step
      ? muted
      : steppedOff(page, 1, mode);
  const fieldStep = lightnessStep(fieldTheme, page);
  const scrolledStep = lightnessStep(scrolled, page);
  const field =
    fieldStep >= scrolledStep + step - 0.05 &&
    lightnessStep(fieldTheme, scrolled) >= step - 0.05
      ? fieldTheme
      : steppedOff(page, 2, mode);
  return {scrolled, field};
}

/**
 * The Android container's lift on the content-props path with a search row that hides (pure; for tests and the
 * interpolation): how far the band's lower edge has risen at offset `y`. The large row's part rises with the scroll; the
 * search row's part stays whole until the field has faded (at `large + 0.6 · search`), then closes over the rest of the row.
 */
export function m3BandLift(y: number, large: number, search: number): number {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  return (
    Math.min(Math.max(0, y), large) +
    search * clamp((y - (large + 0.6 * search)) / Math.max(1, 0.4 * search))
  );
}

/** Where the floating header's collapsed parts sit (pure): what the trailing slots hold, leading to trailing. */
export interface FloatingCollapsedRow {
  /** Keys in collapsed order, leading to trailing: search, the controls row's buttons, the top row's buttons. */
  readonly keys: readonly string[];
  /** Each key's centre from the header's trailing edge (pt). */
  readonly fromTrailing: Readonly<Record<string, number>>;
  /** The trailing edge's whole width taken by the slots and words buttons (pt). */
  readonly width: number;
}

/**
 * The floating header's collapsed trailing row (pure): search, the controls row's buttons, then the top row's buttons,
 * leading to trailing; slots counted from the trailing edge at a 48 pt pitch (44 pt targets 4 apart), a words button
 * taking its own width plus 4. `trailing` is the inset from the edge (8 pt).
 */
export function floatingCollapsedRow(
  keys: readonly string[],
  wordsWidth: Readonly<Record<string, number>>,
  trailing: number,
  target = 44,
  spacing = 4,
): FloatingCollapsedRow {
  const fromTrailing: Record<string, number> = {};
  let edge = trailing;
  for (let index = keys.length - 1; index >= 0; index -= 1) {
    const key = keys[index]!;
    const words = wordsWidth[key];
    const width = words !== undefined ? words : target;
    fromTrailing[key] = edge + width / 2;
    edge += width + spacing;
  }
  return {
    keys,
    fromTrailing,
    width: edge - trailing - (keys.length > 0 ? spacing : 0),
  };
}
