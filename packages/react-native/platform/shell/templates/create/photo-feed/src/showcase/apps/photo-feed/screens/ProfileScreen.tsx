// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Profile (the Profile tab, and `Person` for anyone else): the header — avatar, the three counts, name and bio,
 * Edit/Share (yours) or Follow/Message (theirs), the highlights rail — then a glyph-only segmented control (Posts /
 * Tagged) over a three-column square grid. At large text the counts move under the avatar. A cell opens its post; a
 * touch-and-hold opens the post's menu (`components/PostMenu`). The avatar is the library's `Avatar size={96}`, the bio
 * the library's RichText, the highlights the library's PlaceholderArt; the ring is still hand-built (G8).
 */
import React, {useCallback, useMemo, useState} from 'react';
import {FlatList, useWindowDimensions, View} from 'react-native';
import {
  Avatar,
  Button,
  Carousel,
  SegmentedControl,
  SegmentedControlItem,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {RichText} from '../../../../local-components/RichText';
import type {RichTextEntity} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {useStackAtLargeText} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {
  compactCount,
  FEED,
  HIGHLIGHTS,
  ME,
  person,
  PROFILE_STATS,
  STORIES,
} from '../data';
import {usePhotoNav} from '../routes';
import type {PhotoStackParams} from '../routes';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {gridGutter} from '../tokens';
import {EmptyNote} from '../components/EmptyNote';
import {chunk, GridRow} from '../components/PhotoGrid';
import type {ExploreItem} from '../components/PhotoGrid';
import {PressableArea} from '../_standins/PressableArea';
import {StoryRing} from '../_standins/StoryRing';
import {useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** One of core's numeric Avatar sizes (the ledger asked for 86, which is not a core size; 96 is the nearest). */
const PROFILE_AVATAR_DP = 96;
const HIGHLIGHT_DP = 48;
const BIO_ENTITIES: ReadonlyArray<'mention' | 'hashtag'> = [
  'mention',
  'hashtag',
];

const useProfileStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: color.backgroundBody},
    header: {
      paddingHorizontal: space.s4,
      paddingTop: space.s2,
      paddingBottom: space.s3,
      gap: space.s3,
    },
    top: {flexDirection: 'row', alignItems: 'center', gap: space.s4},
    topStacked: {flexDirection: 'column', alignItems: 'flex-start'},
    stats: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'space-around',
      alignSelf: 'stretch',
      alignItems: 'center',
    },
    statsStacked: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    stat: {alignItems: 'center', gap: space.s0_5},
    buttons: {flexDirection: 'row', gap: space.s2},
    button: {flex: 1},
    highlight: {
      alignItems: 'center',
      gap: space.s1,
      width: a.scaled(HIGHLIGHT_DP + space.s8),
    },
    segments: {paddingHorizontal: space.s4, paddingBottom: space.s2},
    separator: {height: gridGutter(a)},
  };
});

function Stat({
  value,
  label,
}: {
  value: number;
  label: string;
}): React.JSX.Element {
  const s = useProfileStyles();
  return (
    <View
      style={s.stat}
      accessible
      accessibilityLabel={formatMessage(STRINGS.statLabel, {
        count: compactCount(value),
        label,
      })}>
      <Text type="large" weight="semibold" hasTabularNumbers>
        {compactCount(value)}
      </Text>
      <Text type="supporting" color="secondary">
        {label}
      </Text>
    </View>
  );
}

function ProfileHeader({
  personId,
  postCount,
  tab,
  onTab,
}: {
  personId: string;
  postCount: number;
  tab: string;
  onTab: (tab: string) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useProfileStyles();
  const nav = usePhotoNav();
  const notify = useNotify();
  const stacked = useStackAtLargeText();
  const {state, dispatch} = usePhotoStore();
  const who = person(personId);
  const isMe = personId === ME.id;
  const story = STORIES.findIndex(item => item.personId === personId);
  const ringState =
    story < 0
      ? 'none'
      : state.seenStories[STORIES[story]!.id]
        ? 'seen'
        : 'unseen';
  const isFollowing = state.following[personId] === true;
  const followers = isMe
    ? PROFILE_STATS.followers
    : 200 + ((who.name.length * 7919) % 9000) + (isFollowing ? 1 : 0);
  const following = isMe
    ? PROFILE_STATS.following
    : 80 + ((who.name.length * 104729) % 700);
  const avatar = (
    <StoryRing size={PROFILE_AVATAR_DP} state={ringState}>
      <Avatar name={who.name} size={PROFILE_AVATAR_DP} tooltip={false} />
    </StoryRing>
  );
  return (
    <View testID={`photo-profile-header-${personId}`}>
      <View style={s.header}>
        <View style={[s.top, stacked && s.topStacked]}>
          {story >= 0 ? (
            <PressableArea
              onPress={() => nav.openStory(story)}
              radius={a.tokens.radius.full}
              accessibilityLabel={formatMessage(STRINGS.storyLabel, {
                name: who.name,
              })}>
              {avatar}
            </PressableArea>
          ) : (
            avatar
          )}
          <View style={stacked ? s.statsStacked : s.stats}>
            <Stat value={postCount} label={STRINGS.profilePosts} />
            <Stat value={followers} label={STRINGS.profileFollowers} />
            <Stat value={following} label={STRINGS.profileFollowing} />
          </View>
        </View>
        <View>
          <Text weight="semibold">{who.name}</Text>
          <RichText
            entities={BIO_ENTITIES}
            onEntityPress={(entity: RichTextEntity) =>
              entity.kind === 'mention'
                ? nav.openHandle(entity.value)
                : nav.openTag(entity.value)
            }>
            {who.bio}
          </RichText>
        </View>
        <View style={s.buttons}>
          {isMe ? (
            <>
              <View style={s.button}>
                <Button
                  label={STRINGS.profileEdit}
                  variant="secondary"
                  width="fill"
                  onClick={() => notify(STRINGS.profileEditSoon)}
                  id="photo-profile-edit"
                />
              </View>
              <View style={s.button}>
                <Button
                  label={STRINGS.profileShare}
                  variant="secondary"
                  width="fill"
                  onClick={() => notify(STRINGS.shareSoon)}
                  id="photo-profile-share"
                />
              </View>
            </>
          ) : (
            <>
              <View style={s.button}>
                <Button
                  label={isFollowing ? STRINGS.following : STRINGS.follow}
                  variant={isFollowing ? 'secondary' : 'primary'}
                  width="fill"
                  onClick={() => dispatch({type: 'toggleFollow', personId})}
                  id="photo-profile-follow"
                />
              </View>
              <View style={s.button}>
                <Button
                  label={STRINGS.messages}
                  variant="secondary"
                  width="fill"
                  onClick={nav.openMessages}
                  id="photo-profile-message"
                />
              </View>
            </>
          )}
        </View>
      </View>
      {isMe ? (
        <Carousel hasButtons={false} hasEdgeFade={false} gap={2} padding={4}>
          {HIGHLIGHTS.map(item => (
            <View
              key={item.id}
              style={s.highlight}
              accessible
              accessibilityLabel={formatMessage(STRINGS.profileHighlight, {
                name: item.name,
              })}>
              <StoryRing size={HIGHLIGHT_DP} state="seen">
                <View style={{width: HIGHLIGHT_DP, height: HIGHLIGHT_DP}}>
                  <PlaceholderArt seed={String(item.seed)} ratio={1} />
                </View>
              </StoryRing>
              <Text type="supporting" justify="center">
                {item.name}
              </Text>
            </View>
          ))}
        </Carousel>
      ) : null}
      <View style={[s.segments, {paddingTop: s.header.paddingBottom}]}>
        <SegmentedControl
          label={STRINGS.profileGridLabel}
          value={tab}
          onChange={onTab}
          layout="fill"
          id="photo-profile-tabs">
          <SegmentedControlItem
            value="grid"
            label={STRINGS.profileGrid}
            icon="photo:grid"
            isLabelHidden
          />
          <SegmentedControlItem
            value="tagged"
            label={STRINGS.profileTagged}
            icon="photo:tagged"
            isLabelHidden
          />
        </SegmentedControl>
      </View>
    </View>
  );
}

function Separator(): React.JSX.Element {
  const s = useProfileStyles();
  return <View style={s.separator} />;
}

export function ProfileView({personId}: {personId: string}): React.JSX.Element {
  const s = useProfileStyles();
  const nav = usePhotoNav();
  const scroll = useScreenScrollProps();
  const {width} = useWindowDimensions();
  const {state} = usePhotoStore();
  const [tab, setTab] = useState('grid');
  const posts = useMemo(
    () =>
      personId === ME.id
        ? state.myPosts
        : FEED.filter(post => post.authorId === personId),
    [personId, state.myPosts],
  );
  const items = useMemo<ExploreItem[]>(
    () =>
      posts.map((post, index) => ({
        id: post.id,
        post,
        seed: post.media[0]!.seed,
        label: formatMessage(STRINGS.profileCell, {index: index + 1}),
      })),
    [posts],
  );
  const open = useCallback(
    (item: ExploreItem) => nav.openPost(item.post.id),
    [nav],
  );
  const rows = tab === 'grid' ? chunk(items, 3) : [];
  return (
    <View style={s.screen} testID={`photo-profile-${personId}`}>
      <FlatList
        {...scroll}
        data={rows}
        keyExtractor={(_, index) => `row-${index}`}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <ProfileHeader
            personId={personId}
            postCount={posts.length}
            tab={tab}
            onTab={setTab}
          />
        }
        ListEmptyComponent={
          tab === 'tagged' ? (
            <EmptyNote
              title={STRINGS.taggedEmpty}
              body={STRINGS.taggedEmptyBody}
              testID="photo-profile-tagged-empty"
            />
          ) : undefined
        }
        renderItem={({item}) => (
          <GridRow items={item} width={width} onOpen={open} />
        )}
      />
    </View>
  );
}

export function ProfileScreen(): React.JSX.Element {
  return <ProfileView personId={ME.id} />;
}

export function PersonScreen({
  route,
}: StackScreenProps<PhotoStackParams, 'Person'>): React.JSX.Element {
  return <ProfileView personId={route.params?.personId ?? ME.id} />;
}
