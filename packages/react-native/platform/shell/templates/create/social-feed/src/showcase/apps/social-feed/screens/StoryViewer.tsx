// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The story viewer (`Story`, a `fullScreenModal`, dark whatever the theme through the library's MediaTheme): a row of
 * progress segments (one per photo; the current one fills smoothly on the native driver — the shared StoryProgress
 * stand-in, G43 — and pauses while a finger is down or a screen reader runs), the person's avatar, name and time, Close,
 * the photos in the library's Pager (a swipe steps; the timer steps too, then on to the next person's story, and after
 * the last one the viewer closes), and quick reactions as size-xl IconButtons (Send a like, Send love) that confirm with
 * a notice and the success haptic. Opening a story marks it seen (its ring goes muted in the row). Close is the
 * non-gesture way out (rulebook R19); the Pager's own page control reads the page to screen readers.
 *
 * The story chrome sits on dark media in both system appearances (the Facebook story viewer), so
 * everything that reads tokens — the surface's fill included — renders inside the MediaTheme: MediaTheme only swaps the
 * token context and paints nothing itself, so a style resolved above it would take the light page colour and leave the
 * white reaction glyphs on a near-white bar.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  HStack,
  IconButton,
  MediaTheme,
  Text,
  Timestamp,
  useAstryx,
  useHaptics,
} from '@astryxdesign/react-native';
import {Pager} from '../../../shared/Pager';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {useScreenReaderEnabled} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {StoryProgress, useSegmentProgress} from '../../../shared/StoryProgress';
import {useNotify} from '../chrome';
import {ago, person, STORIES} from '../data';
import type {SocialRootParams} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** How long one story photo shows before the viewer steps on. */
export const STORY_FRAME_MS = 5000;

const useStoryStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundBody},
    top: {
      position: 'absolute',
      start: 0,
      end: 0,
      paddingHorizontal: space.s2,
      gap: space.s2,
    },
    whoWords: {flex: 1},
    pager: {flex: 1, justifyContent: 'center'},
    bottom: {
      position: 'absolute',
      start: 0,
      end: 0,
      flexDirection: 'row',
      justifyContent: 'center',
      gap: space.s6,
    },
  };
});

export function StoryViewer(
  props: StackScreenProps<SocialRootParams, 'Story'>,
): React.JSX.Element {
  return (
    <MediaTheme mode="dark">
      <StorySurface {...props} />
    </MediaTheme>
  );
}

/** The viewer itself, under the dark MediaTheme so its styles (the root fill too) resolve on the dark side. */
function StorySurface({
  navigation,
  route,
}: StackScreenProps<SocialRootParams, 'Story'>): React.JSX.Element {
  const a = useAstryx();
  const s = useStoryStyles();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const notify = useNotify();
  const {dispatch} = useSocialStore();
  const [storyIndex, setStoryIndex] = useState(route.params?.storyIndex ?? 0);
  const [page, setPage] = useState(1);
  const [isTouching, setTouching] = useState(false);
  const isScreenReader = useScreenReaderEnabled();
  const story = STORIES[storyIndex] ?? STORIES[0]!;
  const who = person(story.personId);
  const count = story.frames.length;

  useEffect(() => {
    dispatch({type: 'seeStory', storyId: story.id});
  }, [dispatch, story.id]);

  const step = useCallback(() => {
    if (page < count) {
      setPage(page + 1);
    } else if (storyIndex < STORIES.length - 1) {
      setStoryIndex(storyIndex + 1);
      setPage(1);
    } else {
      navigation.goBack();
    }
  }, [page, count, storyIndex, navigation]);

  // One native-driver animation per photo; a finger on the photo or a screen reader pauses it (timed content, WCAG 2.2.2).
  const progress = useSegmentProgress({
    duration: STORY_FRAME_MS,
    segmentKey: `${story.id}-${page}`,
    isPaused: isTouching || isScreenReader,
    onComplete: step,
  });

  const send = () => {
    haptics.outcome('success');
    notify(formatMessage(STRINGS.storyReplySent, {name: who.first}));
  };

  return (
    <View style={s.root} testID="social-story">
      <View
        style={s.pager}
        onTouchStart={() => setTouching(true)}
        onTouchEnd={event =>
          event.nativeEvent.touches.length === 0 && setTouching(false)
        }
        onTouchCancel={() => setTouching(false)}>
        <Pager
          key={story.id}
          page={page}
          onPageChange={setPage}
          label={formatMessage(STRINGS.storyLabel, {name: who.name})}
          id="social-story-pager">
          {story.frames.map((seed, index) => (
            <View
              key={seed}
              accessible
              accessibilityRole="image"
              accessibilityLabel={formatMessage(STRINGS.storyFrame, {
                index: index + 1,
                count,
                name: who.name,
              })}>
              <PlaceholderArt seed={String(seed)} ratio={9 / 16} />
            </View>
          ))}
        </Pager>
      </View>
      <View style={[s.top, {top: insets.top + a.tokens.space.s2}]}>
        <StoryProgress
          count={count}
          current={page - 1}
          progress={progress}
          variant="neutral"
          testID="social-story-progress"
          segmentTestID="social-story-progress"
        />
        {/* A library stack centres Close on the name: outside one, a content-width button sits at the row's top. */}
        <HStack vAlign="center" gap={2} paddingInlineStart={1}>
          <Avatar name={who.name} size={36} tooltip={false} />
          <View style={s.whoWords}>
            <Text weight="semibold">{who.name}</Text>
            <Timestamp
              value={ago(story.minutesAgo)}
              format="relative_short"
              hasTooltip={false}
              type="supporting"
              color="secondary"
            />
          </View>
          <IconButton
            label={STRINGS.storyClose}
            icon="close"
            variant="ghost"
            size="lg"
            onClick={() => navigation.goBack()}
            id="social-story-close"
          />
        </HStack>
      </View>
      <View style={[s.bottom, {bottom: insets.bottom + a.tokens.space.s4}]}>
        <IconButton
          label={STRINGS.storySendLike}
          icon="social:thumbsUpFill"
          variant="secondary"
          size="xl"
          onClick={send}
          id="social-story-like"
        />
        <IconButton
          label={STRINGS.storySendLove}
          icon="heartFill"
          variant="secondary"
          size="xl"
          onClick={send}
          id="social-story-love"
        />
      </View>
    </View>
  );
}
