// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FeedItem: one unit of a feed. A root post alone, with the repliers' avatars at the end of its thread line when it has
 * replies; or a self-thread — the root and its author's next post joined by the line (the second post continues the
 * first); or, once hidden through Not Interested, the in-place notice with Undo.
 */
import React from 'react';
import type {Post} from '../data';
import {continuationFor, repliesTo, useTextFeedStore} from '../store';
import {HiddenPost, PostRow} from './PostRow';

/** The distinct people who replied to a post, other than its author, in reply order. */
export function replierIds(posts: readonly Post[], post: Post): string[] {
  const ids: string[] = [];
  for (const reply of repliesTo(posts, post.id)) {
    if (reply.authorId !== post.authorId && !ids.includes(reply.authorId)) {
      ids.push(reply.authorId);
    }
  }
  return ids;
}

export interface FeedItemProps {
  post: Post;
  /** In a feed the menu can hide the post (Not Interested). */
  canHide?: boolean;
  showReplyingTo?: boolean;
}

export function FeedItem({
  post,
  canHide = true,
  showReplyingTo = false,
}: FeedItemProps): React.JSX.Element {
  const {state, posts} = useTextFeedStore();
  if (state.hidden[post.id]) {
    return <HiddenPost post={post} />;
  }
  const next = continuationFor(posts, post);
  if (next) {
    return (
      <>
        <PostRow post={post} lineBelow canHide={canHide} />
        <PostRow
          post={next}
          lineAbove
          repliers={replierIds(posts, next)}
          canHide={false}
        />
      </>
    );
  }
  return (
    <PostRow
      post={post}
      repliers={replierIds(posts, post)}
      canHide={canHide}
      showReplyingTo={showReplyingTo}
    />
  );
}
