// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Share, View} from 'react-native';
import {Icon, IconButton, Text} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useComposer} from '../compose';
import {compactCount, person} from '../data';
import type {Post} from '../data';
import {postCounts, useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {RepostMenuButton} from '../_standins/RepostMenuButton';
import type {RepostChoice} from '../_standins/RepostMenuButton';

const useActionStyles = createStyles(a => ({
  // Wraps at accessibility text sizes (one row ran Repost and Share past the screen edge).
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: a.tokens.space.s1,
    marginStart: -a.tokens.space.s2,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: a.tokens.space.s12,
  },
  count: {marginStart: -a.tokens.space.s1, paddingEnd: a.tokens.space.s1},
}));

function Count({
  value,
  one,
  many,
  testID,
}: {
  value: number;
  one: string;
  many: string;
  testID: string;
}): React.JSX.Element | null {
  const s = useActionStyles();
  if (value <= 0) {
    return null;
  }
  const words =
    value === 1 ? one : formatMessage(many, {count: compactCount(value)});
  return (
    <View style={s.count} accessible accessibilityLabel={words} testID={testID}>
      <Text type="supporting" color="secondary" hasTabularNumbers>
        {compactCount(value)}
      </Text>
    </View>
  );
}

/** The repost menu's choices for a post (pure; exported for tests): Quote first, the destructive removal last (R10). */
export function repostChoices(
  isReposted: boolean,
  act: {toggleRepost: () => void; quote: () => void},
): RepostChoice[] {
  return isReposted
    ? [
        {
          id: 'quote',
          label: STRINGS.quote,
          icon: 'compose',
          onSelect: act.quote,
        },
        {
          id: 'remove',
          label: STRINGS.removeRepost,
          icon: 'repeat',
          isDestructive: true,
          onSelect: act.toggleRepost,
        },
      ]
    : [
        {
          id: 'repost',
          label: STRINGS.repost,
          icon: 'repeat',
          onSelect: act.toggleRepost,
        },
        {
          id: 'quote',
          label: STRINGS.quote,
          icon: 'compose',
          onSelect: act.quote,
        },
      ];
}

/** The text a share carries: the post's words and a made-up permalink (nothing is sent by the app). */
export function shareMessage(post: Post): string {
  return `${post.text}\n${formatMessage(STRINGS.shareLink, {handle: person(post.authorId).handle, id: post.id})}`;
}

export function PostActions({
  post,
  testID,
}: {
  post: Post;
  testID: string;
}): React.JSX.Element {
  const s = useActionStyles();
  const {state, dispatch, posts} = useTextFeedStore();
  const composer = useComposer();
  const counts = postCounts(state, posts, post);
  const choices = repostChoices(counts.isReposted, {
    toggleRepost: () => dispatch({type: 'toggleRepost', postId: post.id}),
    quote: () => composer.open({kind: 'quote', postId: post.id}),
  });
  return (
    <View style={s.row} testID={`${testID}-actions`}>
      <View style={s.action}>
        <IconButton
          label={STRINGS.like}
          icon="heart"
          pressedIcon={<Icon icon="heartFill" color="error" />}
          isPressed={counts.isLiked}
          onPressedChange={() =>
            dispatch({type: 'toggleLike', postId: post.id})
          }
          variant="ghost"
          size="sm"
          count={counts.likes}
          countLabel={compactCount(counts.likes)}
          id={`${testID}-like`}
        />
      </View>
      <View style={s.action}>
        <IconButton
          label={STRINGS.reply}
          icon="comment"
          variant="ghost"
          size="sm"
          count={counts.replies}
          countLabel={compactCount(counts.replies)}
          onClick={() => composer.open({kind: 'reply', postId: post.id})}
          id={`${testID}-reply`}
        />
      </View>
      <View style={s.action}>
        <RepostMenuButton
          label={counts.isReposted ? STRINGS.reposted : STRINGS.repost}
          menuLabel={STRINGS.repostMenu}
          isReposted={counts.isReposted}
          choices={choices}
          testID={`${testID}-repost`}
        />
        <Count
          value={counts.reposts}
          one={STRINGS.repostsOne}
          many={STRINGS.repostsMany}
          testID={`${testID}-repost-count`}
        />
      </View>
      <View style={s.action}>
        <IconButton
          label={STRINGS.share}
          icon="send"
          variant="ghost"
          size="sm"
          onClick={() =>
            Share.share({message: shareMessage(post)}).catch(() => undefined)
          }
          id={`${testID}-share`}
        />
      </View>
    </View>
  );
}
