// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PostCard: one feed post on the surface, edge to edge — the header (avatar, name — or the group, then the name — the
 * time and the audience glyph; the More menu), the text (the library's ExpandableText: five lines, "… See more", @
 * mentions and # tags pressable, selectable prose), the media or a link preview and the action row (Like, Comment and
 * Share with their counts inline; no separate summary line). A hidden post keeps its place with what happened and Undo (rulebook R38: never a toast-only undo).
 */
import React, {useCallback} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  Button,
  Icon,
  MoreMenu,
  Text,
  Timestamp,
} from '@astryxdesign/react-native';
import {ExpandableText} from '../../../../local-components/ExpandableText';
import type {RichTextEntity} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ago, group, person, personByHandle} from '../data';
import type {Audience, Post} from '../data';
import {useSocialNav} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {PressRegion} from '../_standins/PressRegion';
import {ActionBar} from './Engagement';
import {LinkCard, PostMedia} from './PostMedia';
import {PostContextMenu, usePostMenuItems} from './PostMenu';

const usePostStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  return {
    root: {backgroundColor: color.backgroundSurface},
    // M4: the card breathes like a native feed card: the header and the words on the 16 pt gutter, more air above.
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      paddingStart: space.s3,
      paddingEnd: space.s2,
      paddingTop: space.s3,
    },
    author: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      minHeight: size.elementLg,
      padding: space.s1,
    },
    authorWords: {flex: 1},
    meta: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    text: {
      paddingHorizontal: space.s4,
      paddingTop: space.s1,
      paddingBottom: space.s3,
    },
    // The lifted preview is the text on the card's own surface.
    textArea: {backgroundColor: color.backgroundSurface},
    hidden: {
      backgroundColor: color.backgroundSurface,
      paddingHorizontal: space.s4,
      paddingVertical: space.s5,
      gap: space.s1,
      alignItems: 'flex-start',
    },
  };
});

export const POST_TEXT_LINES = 5;

export function audienceLabel(audience: Audience): string {
  return audience === 'public'
    ? STRINGS.audiencePublic
    : audience === 'friends'
      ? STRINGS.audienceFriends
      : STRINGS.audienceOnlyMe;
}

export function audienceIcon(
  audience: Audience,
): 'social:globe' | 'social:groups' | 'social:lock' {
  return audience === 'public'
    ? 'social:globe'
    : audience === 'friends'
      ? 'social:groups'
      : 'social:lock';
}

/** Post text finds @mentions (open the person), #tags and links; tags and links only say so (no network). */
export const POST_ENTITIES: ReadonlyArray<'mention' | 'hashtag' | 'link'> = [
  'mention',
  'hashtag',
  'link',
];

export function useEntityPress(): (entity: RichTextEntity) => void {
  const nav = useSocialNav();
  return useCallback(
    (entity: RichTextEntity) => {
      if (entity.kind !== 'mention') {
        return;
      }
      const who = personByHandle(entity.value);
      if (who) {
        nav.openProfile(who.id);
      }
    },
    [nav],
  );
}

export interface PostCardProps {
  post: Post;
  /** Inside the comments sheet: the whole text, no More menu repeated in the sheet's header. */
  isDetail?: boolean;
  testID?: string;
}

export function PostCard({
  post,
  isDetail = false,
  testID = `social-post-${post.id}`,
}: PostCardProps): React.JSX.Element {
  const s = usePostStyles();
  const nav = useSocialNav();
  const menuFor = usePostMenuItems();
  const onEntityPress = useEntityPress();
  const author = person(post.authorId);
  const inGroup = post.groupId ? group(post.groupId) : undefined;
  const audience = audienceLabel(post.audience);
  const text = post.text ? (
    <ExpandableText
      maxLines={isDetail ? undefined : POST_TEXT_LINES}
      defaultIsExpanded={isDetail}
      moreLabel={STRINGS.seeMore}
      entities={POST_ENTITIES}
      onEntityPress={onEntityPress}
      isSelectable={isDetail}
      type={
        post.media.length === 0 && !post.link && post.text.length < 90
          ? 'large'
          : 'body'
      }
      id={`${testID}-text`}>
      {post.text}
    </ExpandableText>
  ) : null;
  return (
    <View style={s.root} testID={testID}>
      <View style={s.header}>
        <PressRegion
          style={s.author}
          onPress={() =>
            inGroup ? nav.openGroup(inGroup.id) : nav.openProfile(author.id)
          }
          accessibilityLabel={
            inGroup ? `${inGroup.name}, ${author.name}` : author.name
          }
          accessibilityHint={formatMessage(STRINGS.audienceLabel, {audience})}
          testID={`${testID}-author`}>
          <Avatar
            name={inGroup ? inGroup.name : author.name}
            alt=""
            size={40}
            shape={inGroup ? 'rounded' : 'circle'}
            tooltip={false}
          />
          <View style={s.authorWords}>
            <Text weight="semibold" maxLines={2}>
              {inGroup ? inGroup.name : author.name}
            </Text>
            <View style={s.meta}>
              {inGroup ? (
                <Text
                  type="supporting"
                  color="secondary">{`${author.name} ·`}</Text>
              ) : null}
              {post.minutesAgo === 0 ? (
                <Text type="supporting" color="secondary">
                  {STRINGS.justNow}
                </Text>
              ) : (
                <Timestamp
                  value={ago(post.minutesAgo)}
                  format="relative_short"
                  hasTooltip={false}
                  type="supporting"
                  color="secondary"
                />
              )}
              <Text type="supporting" color="secondary">
                ·
              </Text>
              <Icon
                icon={audienceIcon(post.audience)}
                size="xsm"
                color="secondary"
              />
            </View>
          </View>
        </PressRegion>
        <MoreMenu
          label={STRINGS.moreOptions}
          variant="ghost"
          items={menuFor(post, 'more')}
          id={`${testID}-more`}
        />
      </View>

      {post.text ? (
        isDetail ? (
          <View style={s.text}>{text}</View>
        ) : (
          <PostContextMenu
            items={menuFor(post, 'media')}
            id={`${testID}-text-menu`}>
            <View style={[s.text, s.textArea]}>{text}</View>
          </PostContextMenu>
        )
      ) : null}

      <PostMedia post={post} testID={testID} />
      {post.link ? (
        <LinkCard link={post.link} testID={`${testID}-link`} />
      ) : null}

      <ActionBar post={post} testID={testID} />
    </View>
  );
}

export function HiddenPost({post}: {post: Post}): React.JSX.Element {
  const s = usePostStyles();
  const {dispatch} = useSocialStore();
  return (
    <View style={s.hidden} testID={`social-post-${post.id}-hidden`}>
      <Text weight="semibold">{STRINGS.hiddenTitle}</Text>
      <Text color="secondary">{STRINGS.hiddenBody}</Text>
      <Button
        label={STRINGS.undo}
        variant="secondary"
        size="sm"
        onClick={() => dispatch({type: 'unhide', postId: post.id})}
        id={`social-post-${post.id}-undo`}
      />
    </View>
  );
}

/** A feed item: the post, or its hidden placeholder. */
export function FeedItem({post}: {post: Post}): React.JSX.Element {
  const {state} = useSocialStore();
  return state.hidden[post.id] ? (
    <HiddenPost post={post} />
  ) : (
    <PostCard post={post} />
  );
}
