// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * StoryRail: the horizontal rail of ringed avatars above the feed — "Your story" first (a plus badge; it opens Create),
 * then everyone's stories, unseen first, seen with the muted ring. A tap opens the story viewer at that story. Built on
 * the library's Carousel (no previous/next buttons, as phone rails have none; it shows them to screen readers). Avatars
 * are the library's `Avatar size={64}`; the "Your story" plus is the library's Badge (a glyph badge on the
 * bottom-trailing corner); the ring is the library AvatarRing (`_standins/StoryRing` adapts it, M3).
 */
import React, {useMemo} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  Carousel,
  Badge,
  Text,
  VStack,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ME, person, STORIES} from '../data';
import {usePhotoNav} from '../routes';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {ringMetrics, StoryRing} from '../_standins/StoryRing';
import {PressableArea} from '../_standins/PressableArea';

export const RAIL_AVATAR = 64 as const;
const RAIL_AVATAR_DP = RAIL_AVATAR;

const useRailStyles = createStyles(a => {
  const {space} = a.tokens;
  const {ring, gap} = ringMetrics(a);
  const cell = Math.max(
    RAIL_AVATAR_DP + (ring + gap) * 2 + space.s2,
    a.scaled(RAIL_AVATAR_DP + space.s6),
  );
  return {
    rail: {paddingVertical: space.s2},
    cell: {width: cell, alignItems: 'center', gap: space.s1},
  };
});

/** The stories in rail order: unseen first, then seen, each group in data order. */
export function railOrder(seen: Readonly<Record<string, boolean>>): number[] {
  const indexes = STORIES.map((_, index) => index);
  return [
    ...indexes.filter(index => !seen[STORIES[index]!.id]),
    ...indexes.filter(index => seen[STORIES[index]!.id]),
  ];
}

export function StoryRail(): React.JSX.Element {
  const s = useRailStyles();
  const nav = usePhotoNav();
  const {state} = usePhotoStore();
  const order = useMemo(
    () => railOrder(state.seenStories),
    [state.seenStories],
  );
  return (
    <View style={s.rail} testID="photo-story-rail">
      <Carousel hasButtons={false} hasEdgeFade={false} gap={1} padding={2}>
        <PressableArea
          key="me"
          style={s.cell}
          onPress={nav.openCreate}
          accessibilityLabel={STRINGS.storyAddLabel}
          testID="photo-story-me">
          {/* In a library stack, so your ring centres over its label like the others: a Badge alone sits at the start. */}
          <VStack hAlign="center">
            <Badge
              glyph="plus"
              variant="info"
              placement="bottom-end"
              id="photo-story-me-badge">
              <StoryRing size={RAIL_AVATAR_DP} state="none">
                <Avatar
                  name={ME.name}
                  alt=""
                  size={RAIL_AVATAR}
                  tooltip={false}
                />
              </StoryRing>
            </Badge>
          </VStack>
          <Text type="supporting" justify="center">
            {STRINGS.yourStory}
          </Text>
        </PressableArea>
        {order.map(index => {
          const story = STORIES[index]!;
          const who = person(story.personId);
          const seen = state.seenStories[story.id] === true;
          return (
            <PressableArea
              key={story.id}
              style={s.cell}
              onPress={() => nav.openStory(index)}
              accessibilityLabel={formatMessage(
                seen ? STRINGS.storyLabelSeen : STRINGS.storyLabel,
                {name: who.name},
              )}
              testID={`photo-story-${index}`}>
              <StoryRing
                size={RAIL_AVATAR_DP}
                state={seen ? 'seen' : 'unseen'}
                testID={`photo-story-ring-${index}`}>
                <Avatar
                  name={who.name}
                  alt=""
                  size={RAIL_AVATAR}
                  tooltip={false}
                />
              </StoryRing>
              <Text
                type="supporting"
                justify="center"
                color={seen ? 'secondary' : 'primary'}>
                {who.handle.split('.')[0]!}
              </Text>
            </PressableArea>
          );
        })}
      </Carousel>
    </View>
  );
}
