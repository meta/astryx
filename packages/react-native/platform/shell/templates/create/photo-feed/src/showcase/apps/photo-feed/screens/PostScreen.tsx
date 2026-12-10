// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Post (pushed from a grid, a tag or a mention): the one post, full width, scrollable. Messages: an honest placeholder
 * (messaging is another Showcase app's subject, not this one's).
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import type {PhotoStackParams} from '../routes';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {EmptyNote} from '../components/EmptyNote';
import {PostCard} from '../components/PostCard';
import {useScreenStyles} from './styles';
import {useScreenContentStyle, useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

export function PostScreen({
  route,
}: StackScreenProps<PhotoStackParams, 'Post'>): React.JSX.Element {
  const s = useScreenStyles();
  const scroll = useScreenScrollProps();
  const {findPost} = usePhotoStore();
  const post = findPost(route.params?.postId ?? '');
  return (
    <View style={s.screen} testID="photo-post-screen">
      <ScrollView {...scroll}>
        {post ? <PostCard post={post} /> : null}
      </ScrollView>
    </View>
  );
}

export function MessagesScreen(): React.JSX.Element {
  const s = useScreenStyles();
  const scroll = useScreenScrollProps();
  const contentStyle = useScreenContentStyle(s.center);
  return (
    <View style={s.screen} testID="photo-messages-screen">
      <ScrollView {...scroll} contentContainerStyle={contentStyle}>
        <EmptyNote title={STRINGS.messages} body={STRINGS.messagesSoon} />
      </ScrollView>
    </View>
  );
}
