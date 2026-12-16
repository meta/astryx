// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The mini player: docked above the native tab bar on every tab (through the DockedBar stand-in, a floating
 * controls-layer bar: glass under a capabilities provider's material, its surface fill otherwise), showing the current
 * track's artwork, title and artist, play/pause and next (library `IconButton`s with the built-in media icons). Tapping
 * the track area opens Now Playing; dragging the bar up lifts Now Playing with the finger. Inert and hidden from screen
 * readers while Now Playing is open (transparent too, except under the iOS capsule, where Now Playing fades into it as it
 * lands and so it stays drawn under the panel); when Now Playing closes, screen-reader focus comes back to the track area (`openerRef`, R45).
 *
 * The tabs host sizes the accessory at 48 at every text size on both platforms (iOS: UIKit's tab accessory, where Apple
 * Music's mini player sits; Android: the host's 48dp accessory slot above the bar), so the row fills those 48 with no
 * vertical padding of its own, its content centred, and keeps its size as the text grows (its words, artwork and
 * buttons; the buttons' minimum touch targets come from hit slop). A padded or text-scaled row is taller than the slot
 * and loses its bottom inset to the slot's clip (Android before this). Now Playing carries the large text. On iOS,
 * at the accessibility sizes a stationary long press shows each part in the large content viewer, as the system's bars
 * do: the track area by its short title (the words the row can't grow), not the spoken "Now playing" label, and each
 * transport button with its glyph (the current one: play or pause); the drag view lets both run (a pan past slop starts
 * the drag and cancels the viewer). Android has no viewer.
 */
import React, {useCallback} from 'react';
import {Platform, Text as InkText, View} from 'react-native';
import {Icon, Text, useAstryx} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {IconName} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {LargeContentGlyph, largeContentProps} from '@astryxdesign/react-native';
import {
  MIN_TOUCH_TARGET,
  Pressable,
  usePressFeedback,
} from '@astryxdesign/react-native';
import {
  useCurrentTrack,
  useMusicChrome,
  usePlayer,
  usePlayerStore,
} from '../PlayerContext';
import {DockedBar} from '../_standins/DockedBar';
import {useExpandDrag, useExpansion} from '../_standins/ExpandingPlayer';
import {artSeed} from '../components';
import {STRINGS} from '../strings';
import {useMusicStyles} from '../styles';

/**
 * The row keeps its size at every text size (the host's accessory stays 48), so its words do not grow: a root Text the
 * library Text inside inherits from. iOS caps growth at the standard size (maxFontSizeMultiplier 1). Android turns the
 * system text size off instead: React Native 0.88's Android text (TextAttributeProps.lineHeight) grows the line height
 * with the text size even under maxFontSizeMultiplier, so a capped title still drew two lines tall at 2.0 (b85a1a1f7).
 */
const FIXED_TYPE =
  Platform.OS === 'android'
    ? {allowFontScaling: false}
    : {maxFontSizeMultiplier: 1};

/**
 * A transport button that keeps its size at every text size: the ghost IconButton `lg` look (the element-size square, a
 * md glyph in the primary ink, the platform press feedback: iOS's overlay, Android's ripple clipped to the circle), with
 * hit slop out to the minimum touch target, and the large content viewer (iOS): its label and its glyph
 * (`LargeContentGlyph` on the drawn glyph, so Play/Pause follows the state), as the system HUD shows a glyph-only button.
 */
function MiniControl({
  icon,
  label,
  onPress,
  id,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  id: string;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useMusicStyles();
  const side = a.tokens.size.elementLg;
  const feedback = usePressFeedback(side / 2);
  const slop = Math.max(0, (MIN_TOUCH_TARGET - side) / 2);
  return (
    <Pressable
      testID={id}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...largeContentProps(label)}
      onPress={onPress}
      hitSlop={slop}
      android_ripple={feedback.androidRipple}
      style={[
        s.miniControl,
        feedback.clip,
        {width: side, height: side, borderRadius: side / 2},
      ]}>
      {state => (
        <>
          <LargeContentGlyph>
            <Icon icon={icon} size="md" scalesWithText={false} />
          </LargeContentGlyph>
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

export function MiniPlayer({
  openerRef,
}: {
  openerRef?: React.Ref<React.ComponentRef<typeof View>>;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useMusicStyles();
  const store = usePlayerStore();
  const {track, album, artist} = useCurrentTrack();
  const isPlaying = usePlayer(state => state.isPlaying);
  const expansion = useExpansion();
  const chrome = useMusicChrome();
  const drag = useExpandDrag();
  const feedback = usePressFeedback(a.tokens.radius.element);
  const openLabel = formatMessage(STRINGS.openPlayer, {
    title: track.title,
    artist: artist.name,
  });
  const togglePlay = useCallback(() => store.togglePlay(), [store]);
  const next = useCallback(() => store.next(), [store]);
  return (
    <DockedBar
      label={STRINGS.miniPlayerRegion}
      isHidden={expansion.isOpen}
      isDrawnWhileHidden={expansion.isCapsule}
      onClearanceChange={chrome.reportMiniPlayerClearance}
      testID="music-mini-player">
      <drag.Frame
        style={drag.isNative ? s.miniFill : s.mini}
        testID="music-mini-frame"
        {...drag.props}>
        {drag.wrap(
          <>
            <Pressable
              ref={openerRef}
              testID="music-mini-open"
              accessibilityRole="button"
              accessibilityLabel={openLabel}
              accessibilityHint={STRINGS.openPlayerHint}
              {...largeContentProps(track.title)}
              onPress={expansion.open}
              android_ripple={feedback.androidRipple}
              style={s.miniOpen}>
              {state => (
                <>
                  <View style={s.miniArt}>
                    <PlaceholderArt
                      seed={artSeed(album.artSeed)}
                      tone={album.tone}
                      radius="inner"
                    />
                  </View>
                  <View style={s.miniWords}>
                    <InkText numberOfLines={1} {...FIXED_TYPE}>
                      <Text type="label">{track.title}</Text>
                    </InkText>
                    <InkText numberOfLines={1} {...FIXED_TYPE}>
                      <Text type="supporting" color="secondary">
                        {artist.name}
                      </Text>
                    </InkText>
                  </View>
                  {feedback.overlay(state)}
                </>
              )}
            </Pressable>
            <View style={s.miniControls}>
              <MiniControl
                icon={isPlaying ? 'pause' : 'play'}
                label={isPlaying ? STRINGS.pause : STRINGS.play}
                onPress={togglePlay}
                id="music-mini-play"
              />
              <MiniControl
                icon="next"
                label={STRINGS.next}
                onPress={next}
                id="music-mini-next"
              />
            </View>
          </>,
          s.mini,
        )}
      </drag.Frame>
    </DockedBar>
  );
}
