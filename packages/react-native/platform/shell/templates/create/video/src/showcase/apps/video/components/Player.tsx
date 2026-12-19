// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The player: simulated playback over the library's PlaceholderArt (no video files). Always dark (a MediaTheme), 16:9
 * inline on the watch page or filling the full-screen route.
 *
 * - Frames: the video's art, slowly drifting (scale and pan, a native-driver loop) while it plays, still while paused
 *   and under Reduce Motion.
 * - Controls (a tap shows them; they hide again after `CONTROLS_HIDE_MS` while playing, never while a screen reader
 *   runs): Minimize (inline) at the top, Back 10 s · Play/Pause (Replay at the end) · Forward 10 s in the middle, the
 *   time and Full screen at the bottom. The time is read from the playback clock when the controls appear, on pause and
 *   on a seek; it does not tick.
 * - Scrubber (`Scrubber`): a thin bar on the player's bottom edge whose fill is the playback's natively animated
 *   progress (`scaleX`, no JS frames); dragging along it (a 44 pt band) pauses, follows the finger with a time bubble
 *   and seeks on release. Screen readers: an adjustable element ("1:02 of 12:34"), swipe up or down for ±10 s.
 * - Direction: media playback stays left to right in a right-to-left layout — the timeline, the scrubber and the seek
 *   buttons follow the direction of time, not of reading (Material's bidirectionality guidance; the system players do
 *   the same) — so the player lays out `direction: 'ltr'` and its seek chevrons are not mirrored.
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, PanResponder, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {
  Icon,
  IconButton,
  MediaTheme,
  Text,
  useAstryx,
  VStack,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {
  useDragOwner,
  MIN_TOUCH_TARGET,
  Pressable,
  useMotion,
  useScreenReaderEnabled,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {formatDuration, video} from '../data';
import {usePlayback} from '../playback';
import {STRINGS} from '../strings';
import {FullscreenGlyph} from '../_standins/FullscreenGlyph';

/** How long the controls stay after the last touch while playing (the platform players' few seconds). */
export const CONTROLS_HIDE_MS = 3000;
/** A seek button's step, and the scrubber's adjustable step. */
export const SEEK_STEP_SEC = 10;
/** How far the frames drift while playing: a slow scale and pan over `DRIFT_MS`. */
const DRIFT_SCALE = 1.08;
const DRIFT_MS = 12000;

const usePlayerStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  return {
    inline: {
      width: '100%',
      aspectRatio: 16 / 9,
      backgroundColor: color.backgroundBody,
      overflow: 'hidden',
      direction: 'ltr',
    },
    fill: {
      flex: 1,
      backgroundColor: color.backgroundBody,
      overflow: 'hidden',
      justifyContent: 'center',
      direction: 'ltr',
    },
    /** Undoes the library Icon's right-to-left mirroring inside the left-to-right player. */
    unmirror: {transform: [{scaleX: a.isRTL ? -1 : 1}]},
    frame: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
      justifyContent: 'center',
    },
    fitHeight: {height: '100%', aspectRatio: 16 / 9, alignSelf: 'center'},
    surface: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
    },
    controls: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
      justifyContent: 'space-between',
      backgroundColor: color.overlay,
    },
    // Over the picture every control is a glass circle (the system player's look; Showcase icon-button references):
    // Minimize and Full screen 44 pt, 16 pt from the edges; the seek pair 44 pt and Play 48 pt.
    topRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      padding: space.s4,
    },
    centerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.s8,
    },
    // The bottom row sits above the scrubber's touch band, so a tap on Full screen never lands on the scrubber.
    bottomRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space.s4,
      paddingBottom: MIN_TOUCH_TARGET - space.s2,
    },
    scrubber: {
      position: 'absolute',
      start: space.s0,
      end: space.s0,
      bottom: space.s0,
      height: MIN_TOUCH_TARGET,
      justifyContent: 'flex-end',
    },
    track: {
      height: space.s1,
      backgroundColor: color.track,
      overflow: 'visible',
    },
    fillBar: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
      backgroundColor: color.accent,
      transformOrigin: 'left',
    },
    thumb: {
      position: 'absolute',
      start: -space.s2,
      bottom: -space.s1 - size.borderWidth,
      width: space.s4,
      height: space.s4,
      borderRadius: space.s2,
      backgroundColor: color.accent,
    },
    bubble: {
      position: 'absolute',
      bottom: space.s6,
      alignSelf: 'center',
      paddingHorizontal: space.s2,
      paddingVertical: space.s1,
      borderRadius: a.tokens.radius.element,
      backgroundColor: color.backgroundCard,
    },
  };
});

/** The scrubber: the natively animated progress bar, draggable, adjustable for screen readers. */
/**
 * `isTurned`: the player is drawn a quarter turn clockwise (full screen). The pan's deltas are in screen space, so the
 * band's own axis is then the screen's y: a drag along it moves `dy`, not `dx` (on the simulator only the press
 * position counted, and the finger's travel along the band was lost).
 */
function Scrubber({
  showThumb,
  isTurned,
  onScrubStart,
  onScrubEnd,
}: {
  showThumb: boolean;
  isTurned: boolean;
  onScrubStart: () => void;
  onScrubEnd: () => void;
}): React.JSX.Element {
  const s = usePlayerStyles();
  const playback = usePlayback();
  const [width, setWidth] = useState(0);
  const [dragSec, setDragSec] = useState<number | null>(null);
  const drag = useRef({wasPlaying: false, width: 0, x0: 0});
  drag.current.width = width;
  const turned = useRef(isTurned);
  turned.current = isTurned;
  const live = useRef(playback);
  live.current = playback;

  const fractionAt = useCallback((x: number) => {
    const w = Math.max(1, drag.current.width);
    return Math.min(1, Math.max(0, x / w));
  }, []);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: event => {
          const p = live.current;
          drag.current.wasPlaying = p.isPlaying;
          drag.current.x0 = event.nativeEvent.locationX;
          p.pause();
          const fraction = fractionAt(event.nativeEvent.locationX);
          p.progress.setValue(fraction);
          setDragSec(fraction * p.durationSec);
          onScrubStart();
        },
        onPanResponderMove: (_event, g) => {
          const p = live.current;
          const fraction = fractionAt(
            drag.current.x0 + (turned.current ? g.dy : g.dx),
          );
          p.progress.setValue(fraction);
          setDragSec(fraction * p.durationSec);
        },
        onPanResponderRelease: (_event, g) => {
          const p = live.current;
          p.seek(
            fractionAt(drag.current.x0 + (turned.current ? g.dy : g.dx)) *
              p.durationSec,
            drag.current.wasPlaying,
          );
          setDragSec(null);
          onScrubEnd();
        },
        onPanResponderTerminate: () => {
          const p = live.current;
          if (drag.current.wasPlaying) {
            p.play();
          }
          setDragSec(null);
          onScrubEnd();
        },
      }),
    [fractionAt, onScrubStart, onScrubEnd],
  );

  // The scrub is a horizontal drag: register it as the drag's owner and draw the band as the gesture-owner frame, so
  // iOS 26's content-wide back swipe does not take a left-to-right scrub away and pop the watch page (seen on the
  // simulator: a scrub from the left third popped to Home). Without a native bridge both are no-ops.
  const gestureOwner = useDragOwner({
    owns: isTurned ? SCRUB_OWNS_TURNED : SCRUB_OWNS,
  });
  const OwnerView = gestureOwner.Frame;

  const position = playback.positionNow();
  const thumbX = playback.progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, width],
  });
  return (
    <OwnerView
      {...gestureOwner.frameProps}
      {...gestureOwner.touchProps}
      style={s.scrubber}
      testID="video-scrubber"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={STRINGS.scrubber}
      accessibilityValue={{
        text: formatMessage(STRINGS.position, {
          elapsed: formatDuration(position),
          total: formatDuration(playback.durationSec),
        }),
      }}
      accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
      onAccessibilityAction={event =>
        playback.seekBy(
          event.nativeEvent.actionName === 'increment'
            ? SEEK_STEP_SEC
            : -SEEK_STEP_SEC,
        )
      }
      {...responder.panHandlers}>
      {dragSec !== null ? (
        <View style={s.bubble} pointerEvents="none">
          <Text type="label" weight="semibold">
            {formatDuration(dragSec)}
          </Text>
        </View>
      ) : null}
      <View
        style={s.track}
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width)
        }>
        <Animated.View
          testID="video-progress"
          style={[s.fillBar, {transform: [{scaleX: playback.progress}]}]}
        />
        {showThumb || dragSec !== null ? (
          <Animated.View
            style={[s.thumb, {transform: [{translateX: thumbX}]}]}
          />
        ) : null}
      </View>
    </OwnerView>
  );
}

/** A scrub drags either way along the band. */
const SCRUB_OWNS = {left: true, right: true} as const;
/** Turned a quarter (full screen), the band runs along the screen's y. */
const SCRUB_OWNS_TURNED = {up: true, down: true} as const;

export interface PlayerProps {
  mode: 'inline' | 'fullscreen';
  onMinimize?: () => void;
  onFullscreen: () => void;
}

/** The player under a dark MediaTheme: its styles and tokens resolve inside it (createStyles reads the nearest theme). */
export function Player(props: PlayerProps): React.JSX.Element {
  return (
    <MediaTheme mode="dark">
      <PlayerBody {...props} />
    </MediaTheme>
  );
}

function PlayerBody({
  mode,
  onMinimize,
  onFullscreen,
}: PlayerProps): React.JSX.Element | null {
  const a = useAstryx();
  const s = usePlayerStyles();
  const motion = useMotion();
  const isScreenReader = useScreenReaderEnabled();
  const playback = usePlayback();
  const item = playback.videoId ? video(playback.videoId) : undefined;
  const [shown, setShown] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);
  const [opacity] = useState(() => new Animated.Value(1));
  const [drift] = useState(() => new Animated.Value(0));
  const controlsVisible =
    shown || isScreenReader || !playback.isPlaying || scrubbing;

  // Fade the controls (native driver); while playing they hide after a pause in touches.
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: controlsVisible ? 1 : 0,
      duration: a.tokens.motion.fast,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [controlsVisible, opacity, a.tokens.motion.fast]);
  useEffect(() => {
    if (!shown || !playback.isPlaying || isScreenReader || scrubbing) {
      return undefined;
    }
    const timer = setTimeout(() => setShown(false), CONTROLS_HIDE_MS);
    return () => clearTimeout(timer);
  }, [
    shown,
    playback.isPlaying,
    playback.offsetSec,
    isScreenReader,
    scrubbing,
  ]);

  // The frames drift while playing (none under Reduce Motion).
  useEffect(() => {
    if (!playback.isPlaying || motion.reduced) {
      drift.stopAnimation();
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: DRIFT_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: DRIFT_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [playback.isPlaying, motion.reduced, drift]);

  const onScrubStart = useCallback(() => setScrubbing(true), []);
  const onScrubEnd = useCallback(() => {
    setScrubbing(false);
    setShown(true);
  }, []);
  const act = useCallback(
    (action: () => void) => () => {
      action();
      setShown(true);
    },
    [],
  );

  if (!item) {
    return null;
  }
  const position = playback.positionNow();
  const fg = a.tokens.color.iconPrimary;
  const isFullscreen = mode === 'fullscreen';
  const frameTransform = [
    {
      scale: drift.interpolate({
        inputRange: [0, 1],
        outputRange: [1, DRIFT_SCALE],
      }),
    },
    {
      translateX: drift.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -a.tokens.space.s4],
      }),
    },
  ];
  return (
    <View
      style={isFullscreen ? s.fill : s.inline}
      testID={`video-player-${mode}`}
      accessibilityLabel={formatMessage(STRINGS.player, {title: item.title})}>
      <Animated.View
        style={[s.frame, {transform: frameTransform}]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {/* Full screen fits the 16:9 picture to the height (pillarboxed); inline it fills the 16:9 frame. */}
        <View style={isFullscreen ? s.fitHeight : null}>
          <PlaceholderArt
            seed={item.seed}
            ratio={16 / 9}
            recipe={item.recipe}
            tone={item.tone}
            radius="none"
          />
        </View>
      </Animated.View>
      {/* A tap on the picture shows the controls, or hides them while playing. */}
      <Pressable
        style={s.surface}
        testID="video-player-surface"
        accessibilityRole="button"
        accessibilityLabel={STRINGS.showControls}
        accessibilityElementsHidden={controlsVisible}
        importantForAccessibility={
          controlsVisible ? 'no-hide-descendants' : 'yes'
        }
        onPress={() => setShown(current => !(current && playback.isPlaying))}
      />
      <Animated.View
        style={[s.controls, {opacity}]}
        pointerEvents={controlsVisible ? 'box-none' : 'none'}
        accessibilityElementsHidden={!controlsVisible}
        importantForAccessibility={
          controlsVisible ? 'auto' : 'no-hide-descendants'
        }
        testID="video-controls">
        <View style={s.topRow} pointerEvents="box-none">
          {onMinimize && !isFullscreen ? (
            <IconButton
              label={STRINGS.minimize}
              icon="chevronDown"
              variant="ghost"
              surface="glass"
              onClick={onMinimize}
              id="video-minimize"
            />
          ) : (
            <View />
          )}
        </View>
        <View style={s.centerRow} pointerEvents="box-none">
          {/* Each skip button in its own library stack (hugging it, so taps beside it still reach the video), so it centres
                on Play: a content-width button outside one sits at the row's top. */}
          <VStack hAlign="center">
            <IconButton
              label={STRINGS.back10}
              icon={
                <View style={s.unmirror}>
                  <Icon icon="chevronsLeft" />
                </View>
              }
              variant="ghost"
              surface="glass"
              onClick={act(() => playback.seekBy(-SEEK_STEP_SEC))}
              id="video-back10"
            />
          </VStack>
          <IconButton
            label={
              playback.isEnded
                ? STRINGS.replay
                : playback.isPlaying
                  ? STRINGS.pause
                  : STRINGS.play
            }
            icon={
              playback.isEnded
                ? 'repeat'
                : playback.isPlaying
                  ? 'pause'
                  : 'play'
            }
            variant="secondary"
            surface="glass"
            size="xl"
            onClick={act(playback.toggle)}
            id="video-play"
          />
          <VStack hAlign="center">
            <IconButton
              label={STRINGS.forward10}
              icon={
                <View style={s.unmirror}>
                  <Icon icon="chevronsRight" />
                </View>
              }
              variant="ghost"
              surface="glass"
              onClick={act(() => playback.seekBy(SEEK_STEP_SEC))}
              id="video-forward10"
            />
          </VStack>
        </View>
        <View style={s.bottomRow} pointerEvents="box-none">
          <Text type="supporting" weight="semibold" id="video-time">
            {formatMessage(STRINGS.time, {
              elapsed: formatDuration(position),
              total: formatDuration(playback.durationSec),
            })}
          </Text>
          <IconButton
            label={isFullscreen ? STRINGS.exitFullscreen : STRINGS.fullscreen}
            icon={<FullscreenGlyph color={fg} isExit={isFullscreen} />}
            variant="ghost"
            surface="glass"
            onClick={onFullscreen}
            id="video-fullscreen"
          />
        </View>
      </Animated.View>
      <Scrubber
        showThumb={controlsVisible}
        isTurned={isFullscreen}
        onScrubStart={onScrubStart}
        onScrubEnd={onScrubEnd}
      />
    </View>
  );
}
