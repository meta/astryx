// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The comments sheet (`Comments`, a native `formSheet` with detents 60% and full): a title with Close (rulebook R19,
 * besides the swipe down), the comments (avatar, name · age, selectable text, a like toggle with its count — the
 * library IconButton's pressed state) and the library's ChatComposer (compact). Comments you add lead the list for the
 * session. The composer rides the keyboard with React Native's KeyboardAvoidingView.
 */
import React, {useMemo, useState} from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Text as RNText,
  View,
} from 'react-native';
import {
  Avatar,
  ChatComposer,
  Divider,
  Heading,
  IconButton,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native/theme';
import {ageLabel, compactCount, video} from '../data';
import type {VideoComment} from '../data';
import type {VideoRootParams} from '../routes';
import {useVideoStore} from '../store';
import {STRINGS} from '../strings';
import {useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

const useCommentStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundSurface},
    title: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingTop: space.s4,
      paddingBottom: space.s2,
      paddingStart: space.s4,
      paddingEnd: space.s2,
    },
    titleWords: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: space.s2,
    },
    list: {flex: 1},
    listContent: {paddingVertical: space.s2},
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s3,
      paddingStart: space.s4,
      paddingEnd: space.s1,
      paddingVertical: space.s2,
    },
    words: {flex: 1, gap: space.s1},
    body: {...textStyle(a, 'body'), color: color.textPrimary},
    composer: {paddingHorizontal: space.s3, paddingTop: space.s2},
  };
});

function CommentRow({comment}: {comment: VideoComment}): React.JSX.Element {
  const s = useCommentStyles();
  const {state, dispatch} = useVideoStore();
  const isLiked = state.commentLiked[comment.id] === true;
  const likes = comment.likes + (isLiked ? 1 : 0);
  return (
    <View style={s.row} testID={`video-comment-${comment.id}`}>
      <Avatar name={comment.name} size="md" tooltip={false} />
      <View style={s.words}>
        <Text
          type="supporting"
          color="secondary">{`${comment.name} · ${comment.minutesAgo === 0 ? STRINGS.justNow : ageLabel(comment.minutesAgo)}`}</Text>
        <RNText style={s.body} selectable>
          {comment.text}
        </RNText>
      </View>
      <IconButton
        label={formatMessage(STRINGS.commentLike, {name: comment.name})}
        icon="thumbsUp"
        pressedIcon="thumbsUpFill"
        isPressed={isLiked}
        onPressedChange={() =>
          dispatch({type: 'toggleCommentLike', commentId: comment.id})
        }
        variant="ghost"
        size="sm"
        {...(likes > 0
          ? {count: likes, countLabel: compactCount(likes)}
          : null)}
        id={`video-comment-${comment.id}-like`}
      />
    </View>
  );
}

export function CommentsSheet({
  navigation,
  route,
}: StackScreenProps<VideoRootParams, 'Comments'>): React.JSX.Element {
  const a = useAstryx();
  const s = useCommentStyles();
  const insets = useSafeAreaInsets();
  const {state, dispatch} = useVideoStore();
  const item = video(route.params?.videoId ?? '');
  const [draft, setDraft] = useState('');
  const comments = useMemo(
    () =>
      item ? [...(state.addedComments[item.id] ?? []), ...item.comments] : [],
    [item, state.addedComments],
  );

  if (!item) {
    return <View style={s.root} />;
  }
  return (
    <KeyboardAvoidingView
      style={s.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="video-comments">
      <View style={s.title}>
        <View style={s.titleWords}>
          <Heading level={4} accessibilityLevel={1}>
            {STRINGS.commentsTitle}
          </Heading>
          <Text type="body" color="secondary">
            {compactCount(
              item.commentCount + (state.addedComments[item.id]?.length ?? 0),
            )}
          </Text>
        </View>
        <IconButton
          label={STRINGS.commentsClose}
          icon="close"
          variant="ghost"
          onClick={() => navigation.goBack()}
          id="video-comments-close"
        />
      </View>
      <Divider />
      <FlatList
        nestedScrollEnabled
        style={s.list}
        contentContainerStyle={s.listContent}
        data={comments}
        keyExtractor={comment => comment.id}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        renderItem={({item: comment}) => <CommentRow comment={comment} />}
        testID="video-comments-list"
      />
      <Divider />
      <View
        style={[
          s.composer,
          {paddingBottom: Math.max(insets.bottom, a.tokens.space.s2)},
        ]}>
        <ChatComposer
          placeholder={STRINGS.commentsComposer}
          value={draft}
          onChange={setDraft}
          onSubmit={value => {
            if (!value.trim()) {
              return;
            }
            dispatch({
              type: 'addComment',
              videoId: item.id,
              name: STRINGS.you,
              text: value,
            });
            setDraft('');
          }}
          density="compact"
          id="video-comments-composer"
        />
      </View>
    </KeyboardAvoidingView>
  );
}
