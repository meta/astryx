// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The mini player: the playing video docked at the bottom of every page once you leave the watch page, the way the big
 * video apps keep a video going while you browse. A card (the library's surface fill, a shadow) with the frame, the
 * title and channel, Play/Pause and Close, and the playback's natively animated progress along its top edge. A tap
 * opens the watch page again; Close stops the video. It slides up from the bottom (a fade under Reduce Motion) and
 * reports its height, so lists end above it (`useMiniClearance`).
 *
 * Hand-built: the library has no docked-accessory or picture-in-picture surface (gap ledger).
 */
import React, {useEffect, useState} from 'react';
import {Animated, View} from 'react-native';
import {IconButton, Text, useAstryx} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {
  Pressable,
  useMotion,
  usePressFeedback,
} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useMiniClearance} from '../chrome';
import {channel, video} from '../data';
import {usePlayback} from '../playback';
import {STRINGS} from '../strings';
import {useSafeAreaInsets} from '../../../../nav';

const useMiniStyles = createStyles(a => {
  const {space, color, radius} = a.tokens;
  return {
    dock: {
      position: 'absolute',
      start: space.s2,
      end: space.s2,
      bottom: space.s0,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      paddingEnd: space.s1,
      borderRadius: radius.container,
      backgroundColor: color.backgroundPopover,
      boxShadow: a.tokens.shadow.med,
      overflow: 'hidden',
    },
    open: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s3},
    art: {width: space.s12 * 2 + space.s4},
    words: {flex: 1, gap: space.s1, paddingVertical: space.s2},
    // Media progress runs left to right in either layout direction (see Player).
    track: {
      position: 'absolute',
      top: space.s0,
      start: space.s0,
      end: space.s0,
      height: a.tokens.size.borderWidth * 2,
      backgroundColor: color.track,
      direction: 'ltr',
    },
    fill: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
      backgroundColor: color.accent,
      transformOrigin: 'left',
    },
  };
});

export function MiniPlayer({
  isVisible,
  onOpen,
}: {
  isVisible: boolean;
  onOpen: () => void;
}): React.JSX.Element | null {
  const a = useAstryx();
  const s = useMiniStyles();
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  const playback = usePlayback();
  const {setClearance} = useMiniClearance();
  const feedback = usePressFeedback(a.tokens.radius.container);
  const [shown] = useState(() => new Animated.Value(0));
  const [height, setHeight] = useState(0);
  const item = playback.videoId ? video(playback.videoId) : undefined;
  const isDocked = isVisible && item !== undefined;

  useEffect(() => {
    Animated.timing(shown, {
      toValue: isDocked ? 1 : 0,
      duration: a.tokens.motion.medium,
      easing: motion.easing,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [isDocked, shown, a.tokens.motion.medium, motion.easing]);
  useEffect(() => {
    setClearance(isDocked ? height + a.tokens.space.s2 : 0);
    return () => setClearance(0);
  }, [isDocked, height, setClearance, a.tokens.space.s2]);

  if (!item) {
    return null;
  }
  const ch = channel(item.channelId);
  const bottom = insets.bottom + a.tokens.space.s2;
  const slide = motion.reduced
    ? []
    : [
        {
          translateY: shown.interpolate({
            inputRange: [0, 1],
            outputRange: [height + bottom, 0],
          }),
        },
      ];
  return (
    <Animated.View
      style={[s.dock, {bottom, opacity: shown, transform: slide}]}
      pointerEvents={isDocked ? 'box-none' : 'none'}
      accessibilityElementsHidden={!isDocked}
      importantForAccessibility={isDocked ? 'auto' : 'no-hide-descendants'}
      onLayout={event => setHeight(event.nativeEvent.layout.height)}
      testID="video-mini">
      <View style={s.card}>
        <Pressable
          style={s.open}
          testID="video-mini-open"
          accessibilityRole="button"
          accessibilityLabel={formatMessage(STRINGS.miniPlayer, {
            title: item.title,
          })}
          accessibilityHint={STRINGS.miniPlayerHint}
          onPress={onOpen}
          android_ripple={feedback.androidRipple}>
          {state => (
            <>
              <View style={s.art}>
                <PlaceholderArt
                  seed={item.seed}
                  ratio={16 / 9}
                  recipe={item.recipe}
                  tone={item.tone}
                  radius="none"
                />
              </View>
              <View style={s.words}>
                <Text type="label" weight="semibold" maxLines={1}>
                  {item.title}
                </Text>
                <Text type="supporting" color="secondary" maxLines={1}>
                  {ch.name}
                </Text>
              </View>
              {feedback.overlay(state)}
            </>
          )}
        </Pressable>
        <IconButton
          label={
            playback.isPlaying
              ? STRINGS.pause
              : playback.isEnded
                ? STRINGS.replay
                : STRINGS.play
          }
          icon={
            playback.isPlaying ? 'pause' : playback.isEnded ? 'repeat' : 'play'
          }
          variant="ghost"
          onClick={playback.toggle}
          id="video-mini-play"
        />
        <IconButton
          label={STRINGS.closePlayer}
          icon="close"
          variant="ghost"
          onClick={playback.close}
          id="video-mini-close"
        />
        <View style={s.track} pointerEvents="none">
          <Animated.View
            style={[s.fill, {transform: [{scaleX: playback.progress}]}]}
            testID="video-mini-progress"
          />
        </View>
      </View>
    </Animated.View>
  );
}
