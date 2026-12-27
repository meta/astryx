// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * QuotePost: the post a quote quotes, as a bordered card inside it (gap G20, `QuoteCard`): the quoted author (library
 * Avatar `xsm`, the handle, the library Timestamp), up to four lines of its words and its first photo. The whole card
 * is one library ClickableCard (the row press model through the press controller) that pushes the quoted thread; its
 * name says whose post it is. Inside the compose sheet it is shown without a press (`isStatic`).
 */
import React from 'react';
import {View} from 'react-native';
import {
  Avatar,
  Card,
  ClickableCard,
  Text,
  Timestamp,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ago, person} from '../data';
import type {Post} from '../data';
import {useTextFeedNav} from '../routes';
import {STRINGS} from '../strings';

const useQuoteStyles = createStyles(a => ({
  body: {gap: a.tokens.space.s1_5},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: a.tokens.space.s1_5,
  },
  name: {flexShrink: 1},
  art: {
    overflow: 'hidden',
    borderRadius: a.tokens.radius.inner,
    marginTop: a.tokens.space.s1,
  },
}));

/** How many lines of the quoted words show. */
export const QUOTE_LINES = 4;

function QuoteBody({post}: {post: Post}): React.JSX.Element {
  const s = useQuoteStyles();
  const author = person(post.authorId);
  const art = post.media[0];
  return (
    <View style={s.body}>
      <View style={s.header}>
        <Avatar name={author.name} alt="" size="xsm" tooltip={false} />
        <View style={s.name}>
          <Text type="label" weight="semibold" maxLines={1}>
            {author.handle}
          </Text>
        </View>
        <Timestamp
          value={ago(post.minutesAgo)}
          format="relative_short"
          hasTooltip={false}
          type="supporting"
          color="secondary"
        />
      </View>
      {post.text ? <Text maxLines={QUOTE_LINES}>{post.text}</Text> : null}
      {art ? (
        <View style={s.art}>
          <PlaceholderArt
            seed={String(art.seed)}
            ratio={art.ratio > 1 ? art.ratio : 16 / 9}
          />
        </View>
      ) : null}
    </View>
  );
}

export interface QuotePostProps {
  post: Post | undefined;
  /** Drawn without a press (the compose sheet's preview). */
  isStatic?: boolean;
  testID: string;
}

export function QuotePost({
  post,
  isStatic = false,
  testID,
}: QuotePostProps): React.JSX.Element {
  const nav = useTextFeedNav();
  if (!post) {
    return (
      <Card variant="muted" padding={3} id={testID}>
        <Text color="secondary">{STRINGS.quoteUnavailable}</Text>
      </Card>
    );
  }
  if (isStatic) {
    return (
      <Card padding={3} id={testID}>
        <QuoteBody post={post} />
      </Card>
    );
  }
  return (
    <ClickableCard
      label={formatMessage(STRINGS.quotedLabel, {
        name: person(post.authorId).name,
        text: post.text,
      })}
      padding={3}
      onClick={() => nav.openThread(post.id)}
      id={testID}>
      <QuoteBody post={post} />
    </ClickableCard>
  );
}
