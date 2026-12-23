// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Groups: the native large title, the library's filter TokenGroup (Your groups · Discover).
 * - Your groups: a library Carousel of your groups (library ClickableCards with procedural cover art), then recent
 *   posts from them (the feed's PostCard, headed by the group).
 * - Discover: groups you are not in as library Items with a Join button.
 * A group opens its page (pushed): cover, name, privacy and members, Join/Joined and Invite, About, then its posts (a
 * private group you have not joined shows why its posts are hidden).
 */
import React, {useMemo, useState} from 'react';
import {FlatList, ScrollView, View} from 'react-native';
import {
  Avatar,
  Button,
  Carousel,
  Token,
  TokenGroup,
  ClickableCard,
  Divider,
  Heading,
  Item,
  Text,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {compactCount, group, GROUP_POSTS, GROUPS} from '../data';
import type {Group, Post} from '../data';
import {useSocialNav} from '../routes';
import type {SocialStackParams} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {useScreenStyles} from '../styles';
import {STORY_AVATAR} from '../components/FeedHeader';
import {FeedItem} from '../components/PostCard';
import {FeedSeparator} from './FeedScreen';
import {ScreenView, useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

const useGroupStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    /** Two story cards wide (core Avatar size 96 is the story card's base). */
    tile: {width: STORY_AVATAR * 2 + space.s4},
    tileWords: {padding: space.s2, gap: space.s0_5},
    surface: {backgroundColor: color.backgroundSurface},
    hero: {backgroundColor: color.backgroundSurface, paddingBottom: space.s3},
    heroWords: {
      paddingHorizontal: space.s4,
      paddingTop: space.s3,
      gap: space.s1,
    },
    heroActions: {
      flexDirection: 'row',
      gap: space.s2,
      paddingHorizontal: space.s4,
      paddingTop: space.s3,
    },
    heroAction: {flex: 1},
    note: {
      padding: space.s6,
      alignItems: 'center',
      gap: space.s1,
      backgroundColor: color.backgroundSurface,
    },
  };
});

export function groupMeta(item: Group): string {
  return formatMessage(STRINGS.groupMeta, {
    privacy: item.isPrivate ? STRINGS.groupPrivate : STRINGS.groupPublic,
    members: formatMessage(STRINGS.groupMembers, {
      count: compactCount(item.members),
    }),
  });
}

function JoinButton({
  item,
  size = 'sm',
  width,
}: {
  item: Group;
  size?: 'sm' | 'md';
  width?: 'fill';
}): React.JSX.Element {
  const {state, dispatch} = useSocialStore();
  const isJoined = state.joined[item.id] === true;
  return (
    <Button
      label={isJoined ? STRINGS.groupJoined : STRINGS.groupJoin}
      icon={isJoined ? 'check' : 'social:groups'}
      variant={isJoined ? 'secondary' : 'primary'}
      size={size}
      {...(width ? {width} : null)}
      onClick={() => dispatch({type: 'toggleJoin', groupId: item.id})}
      id={`social-group-join-${item.id}`}
    />
  );
}

type GroupsView = 'yours' | 'discover';

export function GroupsScreen(): React.JSX.Element {
  const s = useScreenStyles();
  const g = useGroupStyles();
  const nav = useSocialNav();
  const scroll = useScreenScrollProps();
  const {state} = useSocialStore();
  const [view, setView] = useState<GroupsView>('yours');
  const yours = GROUPS.filter(item => state.joined[item.id]);
  const others = GROUPS.filter(item => !state.joined[item.id]);
  const posts = useMemo(
    () =>
      GROUP_POSTS.filter(post => post.groupId && state.joined[post.groupId]),
    [state.joined],
  );
  return (
    <View style={s.screen} testID="social-groups" collapsable={false}>
      <ScrollView {...scroll}>
        <View style={[s.padded, s.chips]}>
          <TokenGroup
            label={STRINGS.groupsFilter}
            type="single"
            value={[view]}
            onChange={value =>
              setView((value[0] as GroupsView | undefined) ?? 'yours')
            }
            layout="scroll"
            id="social-groups-filter">
            <Token label={STRINGS.groupsYours} value="yours" variant="filter" />
            <Token
              label={STRINGS.groupsDiscover}
              value="discover"
              variant="filter"
            />
          </TokenGroup>
        </View>
        {view === 'yours' ? (
          <View>
            {yours.length > 0 ? (
              <Carousel
                hasButtons={false}
                hasEdgeFade={false}
                gap={2}
                padding={4}>
                {yours.map(item => (
                  <View key={item.id} style={g.tile}>
                    <ClickableCard
                      label={item.name}
                      onClick={() => nav.openGroup(item.id)}
                      padding={0}
                      id={`social-group-tile-${item.id}`}>
                      <PlaceholderArt seed={String(item.seed)} ratio={16 / 9} />
                      <View style={g.tileWords}>
                        <Text weight="semibold" maxLines={2}>
                          {item.name}
                        </Text>
                        <Text type="supporting" color="secondary" maxLines={1}>
                          {formatMessage(STRINGS.groupMembers, {
                            count: compactCount(item.members),
                          })}
                        </Text>
                      </View>
                    </ClickableCard>
                  </View>
                ))}
              </Carousel>
            ) : null}
            <View style={s.section}>
              <Text type="label" weight="semibold">
                {STRINGS.groupsFeed}
              </Text>
            </View>
            {posts.map(post => (
              <View key={post.id}>
                <FeedItem post={post} />
                <FeedSeparator />
              </View>
            ))}
          </View>
        ) : (
          <View style={g.surface}>
            <View style={s.section}>
              <Text type="label" weight="semibold">
                {STRINGS.groupsSuggested}
              </Text>
            </View>
            {others.map(item => (
              <Item
                key={item.id}
                label={item.name}
                description={groupMeta(item)}
                startContent={
                  <Avatar
                    name={item.name}
                    size={48}
                    shape="rounded"
                    tooltip={false}
                  />
                }
                endContent={<JoinButton item={item} />}
                onClick={() => nav.openGroup(item.id)}
                id={`social-group-row-${item.id}`}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

export function GroupScreen({
  route,
}: StackScreenProps<SocialStackParams, 'Group'>): React.JSX.Element {
  const s = useScreenStyles();
  const g = useGroupStyles();
  const notify = useNotify();
  const scroll = useScreenScrollProps();
  const {state} = useSocialStore();
  const item = group(route.params.groupId);
  const isJoined = state.joined[item.id] === true;
  const canSee = isJoined || !item.isPrivate;
  const posts: Post[] = canSee
    ? GROUP_POSTS.filter(post => post.groupId === item.id)
    : [];
  return (
    <ScreenView options={{title: item.name}} testID="social-group">
      <FlatList<Post>
        {...scroll}
        style={s.screen}
        data={posts}
        extraData={state}
        keyExtractor={post => post.id}
        ListHeaderComponent={
          <View>
            <View style={g.hero}>
              <PlaceholderArt
                seed={String(item.seed)}
                ratio={16 / 9}
                alt={item.name}
              />
              <View style={g.heroWords}>
                <Heading level={2} accessibilityLevel={1}>
                  {item.name}
                </Heading>
                <Text color="secondary">{groupMeta(item)}</Text>
              </View>
              <View style={g.heroActions}>
                <View style={g.heroAction}>
                  <JoinButton item={item} size="md" width="fill" />
                </View>
                <View style={g.heroAction}>
                  <Button
                    label={STRINGS.groupInvite}
                    icon="plus"
                    variant="secondary"
                    width="fill"
                    onClick={() => notify(STRINGS.notInDemo)}
                    id="social-group-invite"
                  />
                </View>
              </View>
              <View style={g.heroWords}>
                <Text type="label" weight="semibold">
                  {STRINGS.groupAbout}
                </Text>
                <Text color="secondary">{item.about}</Text>
              </View>
            </View>
            <Divider />
            <FeedSeparator />
          </View>
        }
        ItemSeparatorComponent={FeedSeparator}
        ListEmptyComponent={
          <View style={g.note}>
            <Text weight="semibold">
              {canSee ? STRINGS.groupNoPosts : STRINGS.groupPrivate}
            </Text>
            {canSee ? null : (
              <Text color="secondary">{STRINGS.groupJoinToSee}</Text>
            )}
          </View>
        }
        renderItem={({item: post}) => <FeedItem post={post} />}
      />
    </ScreenView>
  );
}
