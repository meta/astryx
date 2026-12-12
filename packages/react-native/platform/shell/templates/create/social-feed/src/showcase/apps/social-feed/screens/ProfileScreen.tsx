// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Profile (pushed from Menu, an author's name, the composer row's avatar): procedural cover art, the avatar
 * overlapping it (core's Avatar size 144 on a surface-coloured rim), the name, friends and bio, then actions — yours:
 * Add to Story and Edit Profile; someone else's: Add Friend (a toggle to Requested) and Message — and the library's
 * SegmentedControl (Posts · Photos · About; rulebook R30). Posts are feed PostCards, Photos a three-column library
 * Grid of their photos, About library Items.
 */
import React, {useMemo, useState} from 'react';
import {FlatList, View} from 'react-native';
import {
  Avatar,
  Button,
  Grid,
  Heading,
  Item,
  ItemGlyph,
  SegmentedControl,
  SegmentedControlItem,
  Text,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {RichText} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {compactCount, FEED, ME, person} from '../data';
import type {Post} from '../data';
import type {SocialStackParams} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {useScreenStyles} from '../styles';
import {FeedItem} from '../components/PostCard';
import {FeedSeparator} from './FeedScreen';
import {useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

export const PROFILE_AVATAR = 144 as const;

type Section = 'posts' | 'photos' | 'about';

const useProfileStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  return {
    hero: {backgroundColor: color.backgroundSurface, paddingBottom: space.s4},
    avatarRow: {marginTop: -PROFILE_AVATAR / 2, paddingHorizontal: space.s4},
    rim: {
      alignSelf: 'flex-start',
      borderRadius: PROFILE_AVATAR,
      borderWidth: size.borderWidth * 4,
      borderColor: color.backgroundSurface,
    },
    words: {paddingHorizontal: space.s4, paddingTop: space.s2, gap: space.s1},
    actions: {
      flexDirection: 'row',
      gap: space.s2,
      paddingHorizontal: space.s4,
      paddingTop: space.s3,
    },
    action: {flex: 1},
    segments: {paddingHorizontal: space.s4, paddingTop: space.s4},
    photos: {padding: space.s1, backgroundColor: color.backgroundSurface},
    about: {
      backgroundColor: color.backgroundSurface,
      paddingVertical: space.s2,
    },
    empty: {
      padding: space.s6,
      alignItems: 'center',
      backgroundColor: color.backgroundSurface,
    },
  };
});

export function ProfileScreen({
  route,
}: StackScreenProps<SocialStackParams, 'Profile'>): React.JSX.Element {
  const s = useScreenStyles();
  const p = useProfileStyles();
  const notify = useNotify();
  const scroll = useScreenScrollProps();
  const {state} = useSocialStore();
  const who = person(route.params?.personId ?? ME.id);
  const isMe = who.id === ME.id;
  const [section, setSection] = useState<Section>('posts');
  const [isRequested, setRequested] = useState(false);
  const posts = useMemo(
    () =>
      isMe ? state.myPosts : FEED.filter(post => post.authorId === who.id),
    [isMe, state.myPosts, who.id],
  );
  const photos = useMemo(() => posts.flatMap(post => post.media), [posts]);

  const header = (
    <View>
      <View style={p.hero}>
        <PlaceholderArt
          seed={`cover-${who.id}`}
          ratio={2}
          alt={STRINGS.profileCover}
        />
        <View style={p.avatarRow}>
          <View style={p.rim}>
            <Avatar name={who.name} size={PROFILE_AVATAR} tooltip={false} />
          </View>
        </View>
        <View style={p.words}>
          <Heading level={2} accessibilityLevel={1}>
            {who.name}
          </Heading>
          <Text color="secondary">
            {formatMessage(STRINGS.profileFriends, {
              count: compactCount(who.friends),
            })}
          </Text>
          <RichText isSelectable>{who.bio}</RichText>
        </View>
        <View style={p.actions}>
          {isMe ? (
            <>
              <View style={p.action}>
                <Button
                  label={STRINGS.profileAddStory}
                  icon="plus"
                  variant="primary"
                  width="fill"
                  onClick={() => notify(STRINGS.notInDemo)}
                  id="social-profile-story"
                />
              </View>
              <View style={p.action}>
                <Button
                  label={STRINGS.profileEdit}
                  icon="compose"
                  variant="secondary"
                  width="fill"
                  onClick={() => notify(STRINGS.notInDemo)}
                  id="social-profile-edit"
                />
              </View>
            </>
          ) : (
            <>
              <View style={p.action}>
                <Button
                  label={
                    isRequested
                      ? STRINGS.profileRequested
                      : STRINGS.profileAddFriend
                  }
                  icon={isRequested ? 'check' : 'social:addFriend'}
                  variant={isRequested ? 'secondary' : 'primary'}
                  width="fill"
                  onClick={() => setRequested(value => !value)}
                  id="social-profile-friend"
                />
              </View>
              <View style={p.action}>
                <Button
                  label={STRINGS.profileMessage}
                  icon="send"
                  variant="secondary"
                  width="fill"
                  onClick={() => notify(STRINGS.notInDemo)}
                  id="social-profile-message"
                />
              </View>
            </>
          )}
        </View>
        <View style={p.segments}>
          <SegmentedControl
            label={STRINGS.profileSections}
            value={section}
            onChange={value => setSection(value as Section)}
            layout="fill"
            id="social-profile-sections">
            <SegmentedControlItem value="posts" label={STRINGS.profilePosts} />
            <SegmentedControlItem
              value="photos"
              label={STRINGS.profilePhotos}
            />
            <SegmentedControlItem value="about" label={STRINGS.profileAbout} />
          </SegmentedControl>
        </View>
      </View>
      <FeedSeparator />
      {section === 'photos' ? (
        <View style={p.photos} testID="social-profile-photos">
          <Grid columns={3} gap={0.5}>
            {photos.map((art, index) => (
              <PlaceholderArt
                key={art.seed}
                seed={String(art.seed)}
                ratio={1}
                alt={formatMessage(STRINGS.photoCell, {index: index + 1})}
              />
            ))}
          </Grid>
        </View>
      ) : null}
      {section === 'about' ? (
        <View style={p.about} testID="social-profile-about">
          <Item
            label={formatMessage(STRINGS.profileWorksAt, {work: who.work})}
            startContent={<ItemGlyph icon="wrench" tone="blue" />}
          />
          <Item
            label={formatMessage(STRINGS.profileLivesIn, {city: who.city})}
            startContent={<ItemGlyph icon="home" tone="green" />}
          />
          <Item
            label={formatMessage(STRINGS.profileFrom, {city: who.from})}
            startContent={<ItemGlyph icon="location" tone="orange" />}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={s.screen} testID="social-profile">
      <FlatList<Post>
        {...scroll}
        data={section === 'posts' ? posts : []}
        extraData={state}
        keyExtractor={post => post.id}
        ListHeaderComponent={header}
        ItemSeparatorComponent={FeedSeparator}
        ListEmptyComponent={
          section === 'posts' ? (
            <View style={p.empty}>
              <Text color="secondary">{STRINGS.profileNoPosts}</Text>
            </View>
          ) : undefined
        }
        renderItem={({item}) => <FeedItem post={item} />}
      />
    </View>
  );
}
