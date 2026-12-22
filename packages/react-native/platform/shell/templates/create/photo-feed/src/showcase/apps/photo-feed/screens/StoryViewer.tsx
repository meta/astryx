// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The story viewer (`Story`, a `fullScreenModal`, dark through the library's MediaTheme): one person's frames of 9:16
 * art (the library's PlaceholderArt), then the next person's, in the rail's order, then it closes.
 *
 * - Top: the segmented progress (the shared StoryProgress stand-in — G43: no segmented ProgressBar — one segment per
 *   frame, the running one filled by one native-driver animation, so it moves at the display's refresh rate),
 *   the avatar, the name, the time and Close.
 * - Each frame runs `STORY_FRAME_MS`; the current segment fills as it runs.
 * - Tap the leading third for the previous frame, elsewhere for the next. Hold to pause (the chrome fades while held,
 *   as first-party story viewers do); lifting after a hold resumes and never steps (HIG: a long press never fires the
 *   tap action). Swipe down past a threshold to close; a shorter drag springs back. iOS gives a `fullScreenModal` no
 *   interactive dismissal, so the swipe is hand-built: a responder drag that registers with the library's
 *   gesture-ownership protocol as the owner of downward drags, on the library's touch-frame component. Under Reduce
 *   Motion the frame does not follow the finger; a long enough swipe still closes.
 * - Screen readers: the frame is one element named "Ada Brooks's story, Story 2 of 4" with the actions Next, Previous
 *   and Pause/Resume and the escape gesture; while a screen reader runs, frames do not advance on their own (timed
 *   content, WCAG 2.2.2).
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Animated,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type {
  AccessibilityActionEvent,
  GestureResponderEvent,
} from 'react-native';
import {
  Avatar,
  Heading,
  IconButton,
  MediaTheme,
  Text,
  Timestamp,
  useAstryx,
  useSpring,
  touchKey,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {
  DRAG_SNAP_FREE,
  useDragOwner,
  ownsFrom,
  useMotion,
  useNativeDragSnap,
  useScreenReaderEnabled,
} from '@astryxdesign/react-native';
import type {
  DragSnapEdges,
  DragSnapMetrics,
  DragSnapState,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {StoryProgress, useSegmentProgress} from '../../../shared/StoryProgress';
import {ago, person, STORIES} from '../data';
import type {PhotoRootParams} from '../routes';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {railOrder} from '../components/StoryRail';
import {useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** How long one frame shows (first-party story viewers use about five seconds; no Astryx token carries it). */
export const STORY_FRAME_MS = 5000;
/** React Native's own long-press delay (Pressability's default), so a hold reads like any other long press. */
export const STORY_HOLD_MS = 500;

/** Owns only a downward drag: sideways drags and upward ones stay with whatever is under it. */
export const STORY_OWNS = ownsFrom(direction => direction === 'down');

const useStoryStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundBody},
    frame: {
      flex: 1,
      overflow: 'hidden',
      borderRadius: a.tokens.radius.container,
    },
    // First in reading order (the name, Close, then the frame: rulebook R45), drawn above the frame.
    chrome: {
      position: 'absolute',
      start: 0,
      end: 0,
      top: 0,
      paddingHorizontal: space.s2,
      gap: space.s2,
      zIndex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingStart: space.s1,
    },
    headerWords: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: space.s2,
      flexWrap: 'wrap',
    },
    paused: {
      position: 'absolute',
      start: 0,
      end: 0,
      bottom: space.s10,
      alignItems: 'center',
    },
  };
});

export interface StoryPosition {
  user: number;
  frame: number;
}

/** The next position in `order` (null: past the last frame of the last person, so the viewer closes). */
export function nextPosition(
  order: readonly number[],
  at: StoryPosition,
): StoryPosition | null {
  const frames = STORIES[order[at.user]!]!.frames.length;
  if (at.frame < frames - 1) {
    return {user: at.user, frame: at.frame + 1};
  }
  if (at.user < order.length - 1) {
    return {user: at.user + 1, frame: 0};
  }
  return null;
}

/** The previous position: the previous frame, else the previous person's first frame, else the same frame again. */
export function previousPosition(at: StoryPosition): StoryPosition {
  if (at.frame > 0) {
    return {user: at.user, frame: at.frame - 1};
  }
  if (at.user > 0) {
    return {user: at.user - 1, frame: 0};
  }
  return at;
}

export function StoryViewer({
  navigation,
  route,
}: StackScreenProps<PhotoRootParams, 'Story'>): React.JSX.Element {
  return (
    <MediaTheme mode="dark">
      <StoryViewerBody
        storyIndex={route.params?.storyIndex ?? 0}
        onClose={() => navigation.goBack()}
      />
    </MediaTheme>
  );
}

function StoryViewerBody({
  storyIndex,
  onClose,
}: {
  storyIndex: number;
  onClose: () => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useStoryStyles();
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  const {width, height} = useWindowDimensions();
  const {state, dispatch} = usePhotoStore();
  const isScreenReader = useScreenReaderEnabled();
  const owner = useDragOwner({owns: STORY_OWNS});
  const OwnerFrame = owner.Frame;
  // With the platform's drag-and-snap view the swipe-down runs on the UI thread and drives `drag` on the native driver
  // (no motion in JS); the responder below then keeps only the taps and the hold.
  const NativeDrag = useNativeDragSnap();
  const backSpring = useSpring('quick');

  // The rail's order when the viewer opened (seeing a story must not reorder the run under the finger).
  const [order] = useState(() => railOrder(state.seenStories));
  const [at, setAt] = useState<StoryPosition>(() => ({
    user: Math.max(0, order.indexOf(storyIndex)),
    frame: 0,
  }));
  // Bumped when a step lands on the same frame (Previous on the first one), so its segment starts over.
  const [restarts, setRestarts] = useState(0);
  const [isHeld, setHeld] = useState(false);
  const [isPausedByUser, setPausedByUser] = useState(false);
  const [isDragging, setDragging] = useState(false);
  const [drag] = useState(() => new Animated.Value(0));

  const story = STORIES[order[at.user]!]!;
  const who = person(story.personId);
  const frame = story.frames[at.frame]!;
  const isPaused = isHeld || isPausedByUser || isDragging || isScreenReader;

  const close = onClose;
  const goNext = useCallback(() => {
    const next = nextPosition(order, at);
    if (next) {
      setAt(next);
    } else {
      close();
    }
  }, [order, at, close]);
  const goPrevious = useCallback(() => {
    setAt(previousPosition(at));
    setRestarts(n => n + 1);
  }, [at]);

  useEffect(() => {
    dispatch({type: 'seeStory', storyId: story.id});
  }, [dispatch, story.id]);

  const progress = useSegmentProgress({
    duration: STORY_FRAME_MS,
    segmentKey: `${at.user}-${at.frame}-${restarts}`,
    isPaused,
    onComplete: goNext,
  });

  // Touches: tap zones, hold to pause, swipe down to close.
  const gesture = useRef<{
    key: number;
    x: number;
    y: number;
    at: number;
    held: boolean;
    dragging: boolean;
    hold: ReturnType<typeof setTimeout> | null;
  } | null>(null);
  const slop = a.tokens.space.s2;
  const closeDistance = Math.min(height * 0.2, a.tokens.space.s12 * 3);
  const endGesture = useCallback(() => {
    const g = gesture.current;
    if (g?.hold) {
      clearTimeout(g.hold);
    }
    gesture.current = null;
    setHeld(false);
    setDragging(false);
  }, []);
  const springBack = useCallback(() => {
    if (motion.reduced) {
      drag.setValue(0);
    } else {
      Animated.spring(drag, {
        toValue: 0,
        useNativeDriver: true,
        overshootClamping: true,
      }).start();
    }
  }, [drag, motion.reduced]);

  // The native drag: one downward axis from rest (held above it), a close line below; released short, it springs back.
  const nativeVertical = useMemo<DragSnapEdges>(
    () => ({
      before: 0,
      after: DRAG_SNAP_FREE,
      dismissBefore: Number.NaN,
      dismissAfter: closeDistance,
    }),
    [closeDistance],
  );
  const nativeMetrics = useMemo<DragSnapMetrics>(
    () => ({
      claim: slop,
      verticalIntent: 1,
      projectionFactor: 0,
      projectionMinTravel: 0,
      stepPerFling: false,
      flickVelocity: 0,
      flickMinTravel: 0,
      rubberDimension: 0,
      rubberCoefficient: 0,
      spring: backSpring.physics,
    }),
    [slop, backSpring.physics],
  );
  const onNativeDragState = useCallback(
    ({state}: {readonly state: DragSnapState}) => {
      const isOn = state === 'dragging';
      if (isOn) {
        const g = gesture.current;
        // The drag registry hears the claim as it did from the drawn drag, so JS navigators defer to this downward drag.
        if (g) {
          owner.registry?.claim(g.key, owner.owner);
        }
        if (g?.hold) {
          clearTimeout(g.hold);
        }
        gesture.current = null;
        setHeld(false);
      }
      setDragging(isOn);
    },
    [owner.registry, owner.owner],
  );
  const isNativeDrag = NativeDrag !== null;

  const responder = useMemo(
    () => ({
      onStartShouldSetResponder: () => true,
      onResponderGrant: (event: GestureResponderEvent) => {
        const {pageX, pageY, timestamp} = event.nativeEvent;
        const hold = setTimeout(() => {
          if (gesture.current && !gesture.current.dragging) {
            gesture.current.held = true;
            setHeld(true);
          }
        }, STORY_HOLD_MS);
        gesture.current = {
          key: touchKey(event),
          x: pageX,
          y: pageY,
          at: timestamp,
          held: false,
          dragging: false,
          hold,
        };
      },
      // The drawn drag (no native view): every move is a setValue from JS.
      ...(isNativeDrag
        ? null
        : {
            onResponderMove: (event: GestureResponderEvent) => {
              const g = gesture.current;
              if (!g) {
                return;
              }
              const dx = event.nativeEvent.pageX - g.x;
              const dy = event.nativeEvent.pageY - g.y;
              if (!g.dragging && dy > slop && Math.abs(dy) > Math.abs(dx)) {
                g.dragging = true;
                if (g.hold) {
                  clearTimeout(g.hold);
                }
                owner.registry?.claim(g.key, owner.owner);
                setDragging(true);
              }
              if (g.dragging && !motion.reduced) {
                drag.setValue(Math.max(0, dy));
              }
            },
          }),
      onResponderTerminationRequest: () => !gesture.current?.dragging,
      onResponderRelease: (event: GestureResponderEvent) => {
        const g = gesture.current;
        if (!g) {
          return;
        }
        const dy = event.nativeEvent.pageY - g.y;
        if (g.dragging) {
          endGesture();
          if (dy > closeDistance) {
            close();
          } else {
            springBack();
          }
          return;
        }
        const wasHeld = g.held;
        const moved = Math.hypot(event.nativeEvent.pageX - g.x, dy) > slop;
        endGesture();
        if (wasHeld || moved) {
          return;
        }
        const leading = a.isRTL
          ? event.nativeEvent.pageX > (width * 2) / 3
          : event.nativeEvent.pageX < width / 3;
        if (leading) {
          goPrevious();
        } else {
          goNext();
        }
      },
      onResponderTerminate: () => {
        if (isNativeDrag) {
          // The native drag took the touch (its pan cancels the responder): it owns the story's motion and the paused
          // state from here (onNativeDragState); only the hold timer is cleared.
          const g = gesture.current;
          if (g?.hold) {
            clearTimeout(g.hold);
          }
          gesture.current = null;
          setHeld(false);
          return;
        }
        endGesture();
        springBack();
      },
    }),
    [
      slop,
      owner.registry,
      owner.owner,
      motion.reduced,
      drag,
      endGesture,
      closeDistance,
      close,
      springBack,
      a.isRTL,
      width,
      goPrevious,
      goNext,
      isNativeDrag,
    ],
  );

  const onAccessibilityAction = useCallback(
    (event: AccessibilityActionEvent) => {
      switch (event.nativeEvent.actionName) {
        case 'increment':
        case 'next':
          goNext();
          return;
        case 'decrement':
        case 'previous':
          goPrevious();
          return;
        case 'pause':
          setPausedByUser(current => !current);
          return;
        case 'escape':
          close();
      }
    },
    [goNext, goPrevious, close],
  );

  const stepLabel = formatMessage(STRINGS.storyStep, {
    index: at.frame + 1,
    count: story.frames.length,
  });
  const chromeOpacity = isHeld ? 0 : 1;
  return (
    <View style={s.root} testID="photo-story-viewer">
      <StatusBar hidden={isHeld} animated />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            transform: [{translateY: drag}],
          },
        ]}>
        <View
          style={[
            s.chrome,
            {top: insets.top + a.tokens.space.s2, opacity: chromeOpacity},
          ]}
          pointerEvents="box-none">
          <StoryProgress
            count={story.frames.length}
            current={at.frame}
            progress={progress}
            testID="photo-story-segments"
            segmentTestID="photo-story-segment"
          />
          <View style={s.header}>
            <Avatar name={who.name} size="sm" tooltip={false} />
            <View style={s.headerWords}>
              <Heading level={6} accessibilityLevel={1} id="photo-story-name">
                {who.handle}
              </Heading>
              <Timestamp
                value={ago(frame.minutesAgo)}
                format="relative_short"
                hasTooltip={false}
              />
            </View>
            <IconButton
              label={STRINGS.storyClose}
              icon="close"
              variant="ghost"
              onClick={close}
              id="photo-story-close"
            />
          </View>
        </View>
        <OwnerFrame
          {...owner.frameProps}
          style={s.frame}
          testID="photo-story-surface"
          onTouchStart={owner.touchProps.onTouchStart}
          onTouchEnd={owner.touchProps.onTouchEnd}
          onTouchCancel={owner.touchProps.onTouchEnd}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`${formatMessage(STRINGS.storyLabel, {name: who.name})}, ${stepLabel}`}
          accessibilityHint={STRINGS.storyHint}
          accessibilityActions={[
            {name: 'increment', label: STRINGS.storyNext},
            {name: 'decrement', label: STRINGS.storyPrevious},
            {name: 'next', label: STRINGS.storyNext},
            {name: 'previous', label: STRINGS.storyPrevious},
            {
              name: 'pause',
              label: isPausedByUser ? STRINGS.storyResume : STRINGS.storyPause,
            },
            {name: 'escape'},
          ]}
          onAccessibilityAction={onAccessibilityAction}
          onAccessibilityEscape={close}
          {...responder}>
          {/* Inside the surface's owner frame, as InlineSheet nests its drag view: an owner frame INSIDE the drag view
              would keep the downward drag for itself, and the native pan would never begin. */}
          <StoryDragHost
            NativeDrag={NativeDrag}
            vertical={nativeVertical}
            metrics={nativeMetrics}
            drag={drag}
            isReduceMotion={motion.reduced}
            isRTL={a.isRTL}
            onDragStateChange={onNativeDragState}
            onDismiss={close}>
            <PlaceholderArt
              seed={String(frame.seed)}
              id={`photo-story-art-${story.id}-${at.frame}`}
            />
          </StoryDragHost>
        </OwnerFrame>
        {isPausedByUser ? (
          <View style={s.paused} pointerEvents="none">
            <Text type="label">{STRINGS.storyPaused}</Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** The native drag view around the story when the platform has one; otherwise its children as they are. */
function StoryDragHost({
  NativeDrag,
  vertical,
  metrics,
  drag,
  isReduceMotion,
  isRTL,
  onDragStateChange,
  onDismiss,
  children,
}: {
  NativeDrag: ReturnType<typeof useNativeDragSnap>;
  vertical: DragSnapEdges;
  metrics: DragSnapMetrics;
  drag: Animated.Value;
  isReduceMotion: boolean;
  isRTL: boolean;
  onDragStateChange: (event: {readonly state: DragSnapState}) => void;
  onDismiss: () => void;
  children: React.ReactNode;
}): React.JSX.Element {
  if (NativeDrag === null) {
    return <>{children}</>;
  }
  return (
    <NativeDrag
      axis="vertical"
      detents={STORY_DETENTS}
      index={0}
      vertical={vertical}
      canDismiss
      isReduceMotion={isReduceMotion}
      isEnabled
      isRTL={isRTL}
      isScrollHandoff={false}
      metrics={metrics}
      y={drag}
      onDragStateChange={onDragStateChange}
      onDismiss={onDismiss}
      style={StyleSheet.absoluteFill}
      testID="photo-story-drag">
      {children}
    </NativeDrag>
  );
}

const STORY_DETENTS = [0] as const;
