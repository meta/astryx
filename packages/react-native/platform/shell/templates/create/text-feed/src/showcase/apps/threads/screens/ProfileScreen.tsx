// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Profile (the Profile tab, yours) and Person (`Person`, pushed, anyone else's): the name and handle with the avatar
 * trailing (the library Avatar 72, in the library AvatarRing when they have something new), the bio (the library
 * ExpandableText: three lines, then "more"; @ and # spans open a profile or a tag), the followers line (a library
 * AvatarGroup and the count), Edit Profile / Share Profile (yours) or Follow / Mention (theirs), then Posts / Replies /
 * Reposts (ViewSwitch: SegmentedControl on iOS, TabList on Android) over that list. Someone else's profile has a More
 * menu in its header with Mute / Unmute and Copy Link (where a mute from a post can be undone, rulebook R38).
 */
import React, {useMemo, useState} from 'react';
import {FlatList, Platform, View} from 'react-native';
import {
  AppHeader,
  Avatar,
  AvatarGroup,
  Button,
  DropdownMenu,
  IconButton,
  MoreMenu,
  Text,
} from '@astryxdesign/react-native';
import {AvatarRing} from '../../../../local-components/AvatarRing';
import {ExpandableText} from '../../../../local-components/ExpandableText';
import type {RichTextEntity} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {useComposer} from '../compose';
import {compactCount, ME, PEOPLE, person} from '../data';
import type {Post} from '../data';
import {useTextFeedNav} from '../routes';
import type {TextFeedStackParams} from '../routes';
import {useTextFeedStore} from '../store';
import type {TextFeedState} from '../store';
import {STRINGS} from '../strings';
import {EmptyNote} from '../components/EmptyNote';
import {FeedItem} from '../components/FeedItem';
import {PostRow} from '../components/PostRow';
import {ViewSwitch} from '../components/ViewSwitch';
import type {ViewOption} from '../components/ViewSwitch';
import {useRoute, useScreenScrollProps} from '../../../../nav';
import type {RouteProp, StackScreenProps} from '../../../../nav';

export type ProfileTab = 'posts' | 'replies' | 'reposts';
export const PROFILE_TABS: readonly ViewOption<ProfileTab>[] = [
  {value: 'posts', label: STRINGS.tabPosts},
  {value: 'replies', label: STRINGS.tabReplies},
  {value: 'reposts', label: STRINGS.tabReposts},
];
/** One of core's numeric Avatar sizes. */
export const PROFILE_AVATAR = 72;
const BIO_LINES = 3;
const BIO_ENTITIES: ReadonlyArray<'mention' | 'hashtag'> = [
  'mention',
  'hashtag',
];

/** A profile tab's posts, newest first (pure; exported for tests). */
export function profilePosts(
  state: TextFeedState,
  posts: readonly Post[],
  personId: string,
  tab: ProfileTab,
): Post[] {
  const newest = (list: Post[]) =>
    list.sort((x, y) => x.minutesAgo - y.minutesAgo);
  if (tab === 'posts') {
    return newest(
      posts.filter(
        post => post.authorId === personId && post.parentId === undefined,
      ),
    );
  }
  if (tab === 'replies') {
    return newest(
      posts.filter(
        post => post.authorId === personId && post.parentId !== undefined,
      ),
    );
  }
  if (personId !== ME.id) {
    return [];
  }
  return posts.filter(post => state.reposted[post.id] === true);
}

const useProfileStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: color.backgroundBody},
    header: {paddingHorizontal: space.s4, paddingTop: space.s2, gap: space.s3},
    top: {flexDirection: 'row', alignItems: 'center', gap: space.s4},
    names: {flex: 1, gap: space.s0_5},
    followers: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    buttons: {flexDirection: 'row', gap: space.s2},
    button: {flex: 1},
    tabs: {
      paddingHorizontal: space.s4,
      paddingTop: space.s4,
      paddingBottom: space.s1,
    },
    reposted: {paddingHorizontal: space.s4, paddingTop: space.s3},
  };
});

function ProfileHeader({
  personId,
  tab,
  onTab,
}: {
  personId: string;
  tab: ProfileTab;
  onTab: (tab: ProfileTab) => void;
}): React.JSX.Element {
  const s = useProfileStyles();
  const nav = useTextFeedNav();
  const notify = useNotify();
  const composer = useComposer();
  const {state, dispatch} = useTextFeedStore();
  const who = person(personId);
  const isMe = personId === ME.id;
  const isFollowing = state.following[personId] === true;
  const followers = who.followers + (isFollowing && !isMe ? 1 : 0);
  const faces = PEOPLE.filter(item => item.id !== personId).slice(0, 3);
  const avatar = (
    <Avatar name={who.name} size={PROFILE_AVATAR} tooltip={false} />
  );
  const onEntityPress = (entity: RichTextEntity) =>
    entity.kind === 'mention'
      ? nav.openHandle(entity.value)
      : entity.kind === 'hashtag'
        ? nav.openTag(entity.value)
        : undefined;
  return (
    <View testID={`threads-profile-header-${personId}`}>
      <View style={s.header}>
        <View style={s.top}>
          <View style={s.names}>
            <Text type="display-3" weight="bold">
              {who.name}
            </Text>
            <Text color="secondary">{who.handle}</Text>
          </View>
          {who.hasNew ? <AvatarRing>{avatar}</AvatarRing> : avatar}
        </View>
        <ExpandableText
          maxLines={BIO_LINES}
          moreLabel={STRINGS.more}
          entities={BIO_ENTITIES}
          onEntityPress={onEntityPress}
          isSelectable
          id={`threads-profile-bio-${personId}`}>
          {who.bio}
        </ExpandableText>
        <View
          style={s.followers}
          accessible
          accessibilityLabel={formatMessage(STRINGS.followersCount, {
            count: compactCount(followers),
          })}>
          <AvatarGroup size="xsm">
            {faces.map(item => (
              <Avatar key={item.id} name={item.name} tooltip={false} />
            ))}
          </AvatarGroup>
          <Text type="supporting" color="secondary">
            {formatMessage(STRINGS.followersCount, {
              count: compactCount(followers),
            })}
          </Text>
        </View>
        <View style={s.buttons}>
          {isMe ? (
            <>
              <View style={s.button}>
                <Button
                  label={STRINGS.editProfile}
                  variant="secondary"
                  width="fill"
                  onClick={() => notify(STRINGS.editProfileSoon)}
                  id="threads-profile-edit"
                />
              </View>
              <View style={s.button}>
                <Button
                  label={STRINGS.shareProfile}
                  variant="secondary"
                  width="fill"
                  onClick={() => notify(STRINGS.linkCopied)}
                  id="threads-profile-share"
                />
              </View>
            </>
          ) : (
            <>
              <View style={s.button}>
                <Button
                  label={isFollowing ? STRINGS.followingButton : STRINGS.follow}
                  variant={isFollowing ? 'secondary' : 'primary'}
                  width="fill"
                  onClick={() => dispatch({type: 'toggleFollow', personId})}
                  id="threads-profile-follow"
                />
              </View>
              <View style={s.button}>
                <Button
                  label={STRINGS.mention}
                  variant="secondary"
                  width="fill"
                  onClick={() =>
                    composer.open({kind: 'new', mention: who.handle})
                  }
                  id="threads-profile-mention"
                />
              </View>
            </>
          )}
        </View>
      </View>
      <View style={s.tabs}>
        <ViewSwitch
          label={STRINGS.profileTabsLabel}
          value={tab}
          onChange={onTab}
          options={PROFILE_TABS}
          id="threads-profile-tabs"
        />
      </View>
    </View>
  );
}

export function ProfileView({personId}: {personId: string}): React.JSX.Element {
  const s = useProfileStyles();
  const scroll = useScreenScrollProps();
  const {state, posts} = useTextFeedStore();
  const [tab, setTab] = useState<ProfileTab>('posts');
  const items = useMemo(
    () => profilePosts(state, posts, personId, tab),
    [state, posts, personId, tab],
  );
  const empty =
    tab === 'posts'
      ? STRINGS.noPosts
      : tab === 'replies'
        ? STRINGS.noRepliesYet
        : personId === ME.id
          ? STRINGS.noReposts
          : STRINGS.repostsPrivate;
  return (
    <View style={s.screen} testID={`threads-profile-${personId}`}>
      <FlatList<Post>
        {...scroll}
        testID="threads-profile-list"
        data={items}
        extraData={state}
        keyExtractor={post => `${tab}-${post.id}`}
        ListHeaderComponent={
          <ProfileHeader personId={personId} tab={tab} onTab={setTab} />
        }
        renderItem={({item}) =>
          tab === 'replies' ? (
            <PostRow post={item} showReplyingTo />
          ) : tab === 'reposts' ? (
            <View>
              <View style={s.reposted}>
                <Text type="supporting" color="secondary">
                  {STRINGS.youReposted}
                </Text>
              </View>
              <FeedItem post={item} canHide={false} />
            </View>
          ) : (
            <FeedItem post={item} canHide={false} />
          )
        }
        ListEmptyComponent={
          <EmptyNote title={empty} testID={`threads-profile-empty-${tab}`} />
        }
      />
    </View>
  );
}

export function ProfileScreen(): React.JSX.Element {
  return <ProfileView personId={ME.id} />;
}

/** Someone else's profile's header menu: Copy Link and Mute / Unmute (rendered in the header, so it reads the route). */
export function PersonMenu(): React.JSX.Element {
  const notify = useNotify();
  const route = useRoute() as unknown as RouteProp<
    TextFeedStackParams,
    'Person'
  >;
  const {state, dispatch} = useTextFeedStore();
  const personId = route.params.personId;
  const isMuted = state.muted[personId] === true;
  return (
    <MoreMenu
      label={STRINGS.moreOptions}
      variant="ghost"
      size="sm"
      alignment="end"
      id="threads-person-more"
      items={[
        {
          label: STRINGS.menuCopyLink,
          icon: 'copy',
          onClick: () => notify(STRINGS.linkCopied),
        },
        {
          label: isMuted ? STRINGS.menuUnmute : STRINGS.menuMute,
          icon: 'bell',
          onClick: () => dispatch({type: 'toggleMute', personId}),
        },
      ]}
    />
  );
}

export function PersonScreen({
  route,
}: StackScreenProps<TextFeedStackParams, 'Person'>): React.JSX.Element {
  return (
    <>
      <PersonHeader personId={route.params.personId} />
      <ProfileView personId={route.params.personId} />
    </>
  );
}

/**
 * Android's More menu in the drawn header (Copy Link and Mute / Unmute): the screen's AppHeader declares the bar (the
 * composed header's buttons carry no menu). iOS shows PersonMenu in the system bar.
 */
function PersonHeader({
  personId,
}: {
  personId: string;
}): React.JSX.Element | null {
  const notify = useNotify();
  const {state, dispatch} = useTextFeedStore();
  const isMuted = state.muted[personId] === true;
  if (Platform.OS === 'ios') {
    return null;
  }
  return (
    <AppHeader
      id="threads-person-header"
      title={person(personId).handle}
      endContent={
        <DropdownMenu
          id="threads-person-more"
          items={[
            {
              id: 'copy',
              label: STRINGS.menuCopyLink,
              icon: 'copy',
              onClick: () => notify(STRINGS.linkCopied),
            },
            {
              id: 'mute',
              label: isMuted ? STRINGS.menuUnmute : STRINGS.menuMute,
              icon: 'bell',
              onClick: () => dispatch({type: 'toggleMute', personId}),
            },
          ]}
          renderTrigger={trigger => (
            <IconButton
              icon="moreVertical"
              label={STRINGS.moreOptions}
              onClick={trigger.onClick}
            />
          )}
        />
      }
    />
  );
}
