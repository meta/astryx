// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Showcase stand-in for gap G43 (a segmented, time-driven ProgressBar for story viewers); not an Astryx component.
 * Shared by the Social feed and Photo feed story viewers.
 *
 * - `useSegmentProgress({duration, segmentKey, isPaused, onComplete})`: one `Animated.timing` per segment on the native
 *   driver (linear, 0 → 1 over the time left), so the bar fills on the UI thread at the display's refresh rate (up to
 *   120 Hz on ProMotion) with no JavaScript per frame. Pausing stops the animation and pins the value where the clock
 *   (./storyClock) says it is; resuming starts a new animation over the remaining time. A new `segmentKey` starts the
 *   segment from empty. Finishing calls `onComplete` (the viewer steps on). The segment also pauses while the app is not
 *   active (backgrounded, or the app switcher or Control Centre covers it), as first-party story viewers do: otherwise
 *   the time away counts and the story steps on as soon as the app returns.
 * - `StoryProgress`: the row of segments drawn like the library ProgressBar (its track and fill tokens, a fully rounded
 *   track): finished segments full, later ones empty, the running one filled by a full-width rounded bar that slides in
 *   from the leading edge with `translateX` inside the clipped track (mirrored in right-to-left), so its rounded end
 *   is never squashed the way a `scaleX` fill would be. Hidden from screen readers (the viewer names the step).
 * - Reduce Motion keeps the fill: it tells the time left, it is not decoration (HIG › Motion: keep motion that conveys
 *   status); it is linear with no easing or bounce either way.
 */
import React from 'react';
import {Animated, AppState, Easing, View} from 'react-native';
import type {AppStateStatus} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {
  pauseClock,
  remainingMs,
  resumeClock,
  settledFill,
  STOPPED_CLOCK,
} from './storyClock';
import type {SegmentClock} from './storyClock';

/** The longest gap between the clock's end checks (ms): JavaScript work only, never a redraw. */
const CHECK_MS = 250;

// `performance` read off globalThis: an app's own tsconfig may declare no such global (React Native defines it at run time).
const now = (): number => {
  const clock = (globalThis as {performance?: {now?: () => number}})
    .performance;
  return typeof clock?.now === 'function' ? clock.now() : Date.now();
};

export interface SegmentProgressOptions {
  readonly duration: number;
  /** Changes when a new segment starts (a step, a new person, a restart of the same segment). */
  readonly segmentKey: string;
  readonly isPaused: boolean;
  readonly onComplete: () => void;
}

/** The running segment's progress, 0…1, animated on the native driver. */
export function useSegmentProgress({
  duration,
  segmentKey,
  isPaused,
  onComplete,
}: SegmentProgressOptions): Animated.Value {
  const [progress] = React.useState(() => new Animated.Value(0));
  const clock = React.useRef<SegmentClock>(STOPPED_CLOCK);
  const complete = React.useRef(onComplete);
  complete.current = onComplete;
  const [appState, setAppState] = React.useState<AppStateStatus>(
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'active',
  );
  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState);
    return () => subscription.remove();
  }, []);
  // Only a known away state holds the clock ('unknown', reported before the first change on some launches, does not).
  const isHeld =
    isPaused || appState === 'background' || appState === 'inactive';

  // A new segment starts empty.
  React.useLayoutEffect(() => {
    clock.current = STOPPED_CLOCK;
    progress.setValue(0);
  }, [segmentKey, progress]);

  React.useEffect(() => {
    if (isHeld) {
      return undefined;
    }
    const startedAt = now();
    clock.current = resumeClock(clock.current, startedAt);
    const left = remainingMs(clock.current, startedAt, duration);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: left,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start();
    // The step comes from the clock, not the animation's end callback: the clock stays the single source of truth (the
    // bar is only its picture), so a native animation that ends a frame early or late, or a test double that reports it
    // finished at once, cannot move the story. A short chain of checks (at most CHECK_MS apart, the last one landing
    // exactly on the end) rather than one long timer, so code that flushes pending timers (navigation settling, tests)
    // advances the clock a little instead of jumping to the end. No rendering happens in these checks.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const remaining = remainingMs(clock.current, now(), duration);
      if (remaining <= 0) {
        complete.current();
      } else {
        timer = setTimeout(check, Math.min(remaining, CHECK_MS));
      }
    };
    timer = setTimeout(check, Math.min(left, CHECK_MS));
    return () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      animation.stop();
      // Pin the bar where the clock is, so a pause holds still and a resume continues from exactly there.
      clock.current = pauseClock(clock.current, now(), duration);
      progress.setValue(clock.current.fraction);
    };
  }, [segmentKey, isHeld, duration, progress]);

  return progress;
}

const useStyles = createStyles(a => {
  const {space, color, radius} = a.tokens;
  return {
    row: {flexDirection: 'row', gap: space.s1},
    track: {
      flex: 1,
      height: space.s2,
      borderRadius: radius.full,
      backgroundColor: color.backgroundMuted,
      overflow: 'hidden',
    },
    fill: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      borderRadius: radius.full,
    },
    accent: {backgroundColor: color.accent},
    neutral: {backgroundColor: color.textDisabled},
  };
});

export interface StoryProgressProps {
  readonly count: number;
  /** The running segment, from 0. */
  readonly current: number;
  /** The running segment's progress (from useSegmentProgress). */
  readonly progress: Animated.Value;
  /** The fill colour, as the library ProgressBar's variants: accent, or neutral (`textDisabled`). */
  readonly variant?: 'accent' | 'neutral';
  readonly testID?: string;
  /** Each segment's testID is `${segmentTestID}-${index}`. */
  readonly segmentTestID?: string;
}

export function StoryProgress({
  count,
  current,
  progress,
  variant = 'accent',
  testID,
  segmentTestID,
}: StoryProgressProps): React.JSX.Element {
  const a = useAstryx();
  const s = useStyles();
  const [width, setWidth] = React.useState(0);
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setWidth(previous => (previous === next ? previous : next));
  }, []);
  const hidden = (a.isRTL ? 1 : -1) * width;
  // Every segment's offset stays an animated node (a constant interpolation for finished and later segments), never a
  // plain number: on the native driver, a view whose transform switches from an animated node to a static value keeps
  // whatever the node last wrote there (here, the reset to empty as the next segment starts), so a finished segment
  // showed empty. The same shape on every segment avoids it.
  const offsets = React.useMemo(
    () =>
      Array.from({length: count}, (_, index) => {
        const outputRange =
          index === current
            ? [hidden, 0]
            : settledFill(index, current) === 1
              ? [0, 0]
              : [hidden, hidden];
        return progress.interpolate({
          inputRange: [0, 1],
          outputRange,
          extrapolate: 'clamp',
        });
      }),
    [count, current, hidden, progress],
  );
  return (
    <View
      style={s.row}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...(testID !== undefined ? {testID} : null)}>
      {Array.from({length: count}, (_, index) => {
        const translateX = offsets[index]!;
        return (
          <View
            key={index}
            style={s.track}
            {...(index === 0 ? {onLayout} : null)}
            {...(segmentTestID !== undefined
              ? {testID: `${segmentTestID}-${index}`}
              : null)}>
            {width > 0 ? (
              <Animated.View
                style={[s.fill, s[variant], {transform: [{translateX}]}]}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
