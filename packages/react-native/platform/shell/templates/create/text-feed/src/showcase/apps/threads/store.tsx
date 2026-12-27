// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Text feed's interactive state for the session: likes, reposts, follows, hidden posts and muted
 * people, the posts you publish (threads, replies and quotes), a pull to refresh's new posts and Activity's unread
 * count. In memory only (the app is a demo; nothing persists past the session and nothing goes over the network).
 */
import React, {createContext, useContext, useMemo, useReducer} from 'react';
import {
  ACTIVITY,
  ALL_POSTS,
  continuationOf,
  FRESH_POSTS,
  INITIAL_FOLLOWING,
  INITIAL_REPOSTS,
  ME,
  MY_POSTS,
} from './data';
import type {Media, Post} from './data';

/** Who can reply to and quote a new thread (the compose sheet's audience control). */
export type Audience = 'anyone' | 'following' | 'mentioned';

/** One post of a thread being written. */
export interface Draft {
  readonly key: string;
  readonly text: string;
  readonly media: readonly Media[];
}

/** What the compose sheet is writing: a new thread, a reply to a post or a quote of one. */
export type ComposeMode =
  | {readonly kind: 'new'; readonly mention?: string}
  | {readonly kind: 'reply'; readonly postId: string}
  | {readonly kind: 'quote'; readonly postId: string};

export interface TextFeedState {
  /** Posts you published this session, newest first. */
  readonly published: readonly Post[];
  /** The audience each published root was posted with. */
  readonly audiences: Readonly<Record<string, Audience>>;
  readonly liked: Readonly<Record<string, boolean>>;
  readonly reposted: Readonly<Record<string, boolean>>;
  readonly following: Readonly<Record<string, boolean>>;
  readonly hidden: Readonly<Record<string, boolean>>;
  readonly muted: Readonly<Record<string, boolean>>;
  readonly hasRefreshed: boolean;
  readonly activityUnread: number;
  readonly nextId: number;
}

export type TextFeedAction =
  | {type: 'toggleLike'; postId: string}
  | {type: 'toggleRepost'; postId: string}
  | {type: 'toggleFollow'; personId: string}
  | {type: 'hide'; postId: string}
  | {type: 'unhide'; postId: string}
  | {type: 'toggleMute'; personId: string}
  | {type: 'refresh'}
  | {type: 'readActivity'}
  | {
      type: 'publish';
      drafts: readonly Draft[];
      mode: ComposeMode;
      audience: Audience;
    };

export function initialTextFeedState(): TextFeedState {
  return {
    published: [],
    audiences: {},
    liked: {},
    reposted: Object.fromEntries(INITIAL_REPOSTS.map(id => [id, true])),
    following: Object.fromEntries(INITIAL_FOLLOWING.map(id => [id, true])),
    hidden: {},
    muted: {},
    hasRefreshed: false,
    activityUnread: ACTIVITY.filter(item => item.isNew).length,
    nextId: 1,
  };
}

/** The drafts worth posting: those with words or photos. */
export function postableDrafts(drafts: readonly Draft[]): Draft[] {
  return drafts.filter(
    draft => draft.text.trim().length > 0 || draft.media.length > 0,
  );
}

/** The id the first post of the next publish gets (so a caller can open it after publishing). */
export function nextPublishedId(state: TextFeedState): string {
  return `mine-${state.nextId}`;
}

export function threadsReducer(
  state: TextFeedState,
  action: TextFeedAction,
): TextFeedState {
  switch (action.type) {
    case 'toggleLike':
      return {
        ...state,
        liked: {...state.liked, [action.postId]: !state.liked[action.postId]},
      };
    case 'toggleRepost':
      return {
        ...state,
        reposted: {
          ...state.reposted,
          [action.postId]: !state.reposted[action.postId],
        },
      };
    case 'toggleFollow':
      return {
        ...state,
        following: {
          ...state.following,
          [action.personId]: !state.following[action.personId],
        },
      };
    case 'hide':
      return {...state, hidden: {...state.hidden, [action.postId]: true}};
    case 'unhide':
      return {...state, hidden: {...state.hidden, [action.postId]: false}};
    case 'toggleMute':
      return {
        ...state,
        muted: {
          ...state.muted,
          [action.personId]: !state.muted[action.personId],
        },
      };
    case 'refresh':
      return state.hasRefreshed ? state : {...state, hasRefreshed: true};
    case 'readActivity':
      return state.activityUnread === 0 ? state : {...state, activityUnread: 0};
    case 'publish': {
      const drafts = postableDrafts(action.drafts);
      if (drafts.length === 0) {
        return state;
      }
      let nextId = state.nextId;
      let parentId: string | undefined =
        action.mode.kind === 'reply' ? action.mode.postId : undefined;
      const posts: Post[] = drafts.map((draft, index) => {
        const id = `mine-${nextId++}`;
        const post: Post = {
          id,
          authorId: ME.id,
          text: draft.text.trim(),
          minutesAgo: 0,
          media: draft.media,
          ...(parentId !== undefined ? {parentId} : null),
          ...(index === 0 && action.mode.kind === 'quote'
            ? {quoteId: action.mode.postId}
            : null),
          likes: 0,
          reposts: 0,
          shares: 0,
        };
        parentId = id;
        return post;
      });
      // Newest first, and a thread's own posts in reading order after its root.
      return {
        ...state,
        nextId,
        published: [...posts, ...state.published],
        audiences: {...state.audiences, [posts[0]!.id]: action.audience},
      };
    }
  }
}

/** Every post the app knows this session: yours, the refresh's, your seeded ones and the generated ones. */
export function allPosts(state: TextFeedState): Post[] {
  return [
    ...state.published,
    ...(state.hasRefreshed ? FRESH_POSTS : []),
    ...MY_POSTS,
    ...ALL_POSTS,
  ];
}

/** The direct replies to a post, oldest first (a thread reads top to bottom). */
export function repliesTo(posts: readonly Post[], postId: string): Post[] {
  return posts
    .filter(post => post.parentId === postId)
    .sort((x, y) => y.minutesAgo - x.minutesAgo || x.id.localeCompare(y.id));
}

/**
 * A root's continuation by its own author, which the feed draws joined to it: the generated self-threads, and the
 * second post of a thread you published.
 */
export function continuationFor(
  posts: readonly Post[],
  post: Post,
): Post | undefined {
  if (post.parentId !== undefined) {
    return undefined;
  }
  if (post.authorId === ME.id && post.id.startsWith('mine-')) {
    return posts.find(
      item => item.parentId === post.id && item.authorId === ME.id,
    );
  }
  return continuationOf(
    post.id,
    posts.filter(item => item.parentId !== undefined),
  );
}

export interface PostCounts {
  readonly likes: number;
  readonly replies: number;
  readonly reposts: number;
  readonly isLiked: boolean;
  readonly isReposted: boolean;
}

/** A post's live numbers: the seed counts plus this session's like, repost and replies. */
export function postCounts(
  state: TextFeedState,
  posts: readonly Post[],
  post: Post,
): PostCounts {
  const isLiked = state.liked[post.id] === true;
  const isReposted = state.reposted[post.id] === true;
  const wasReposted = INITIAL_REPOSTS.includes(post.id);
  return {
    likes: post.likes + (isLiked ? 1 : 0),
    replies: posts.filter(item => item.parentId === post.id).length,
    reposts: post.reposts + (isReposted ? 1 : 0) - (wasReposted ? 1 : 0),
    isLiked,
    isReposted,
  };
}

interface TextFeedStore {
  readonly state: TextFeedState;
  readonly dispatch: React.Dispatch<TextFeedAction>;
  /** `allPosts(state)`, computed once per state. */
  readonly posts: readonly Post[];
  readonly findPost: (id: string) => Post | undefined;
}

const TextFeedContext = createContext<TextFeedStore | null>(null);
TextFeedContext.displayName = 'TextFeedStore';

export function TextFeedStoreProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [state, dispatch] = useReducer(
    threadsReducer,
    undefined,
    initialTextFeedState,
  );
  const value = useMemo(() => {
    const posts = allPosts(state);
    const byId = new Map(posts.map(post => [post.id, post]));
    return {state, dispatch, posts, findPost: (id: string) => byId.get(id)};
  }, [state]);
  return (
    <TextFeedContext.Provider value={value}>
      {children}
    </TextFeedContext.Provider>
  );
}

export function useTextFeedStore(): TextFeedStore {
  const store = useContext(TextFeedContext);
  if (!store) {
    throw new Error('useTextFeedStore outside TextFeedStoreProvider');
  }
  return store;
}

/** Roots by people you have not muted (your own always show). */
function visibleRoot(state: TextFeedState, post: Post): boolean {
  return (
    post.parentId === undefined &&
    (post.authorId === ME.id || state.muted[post.authorId] !== true)
  );
}

/** For you: your new threads, the refresh's posts, then everyone's, as the feed ranks them (data order). */
export function forYouFeed(
  state: TextFeedState,
  posts: readonly Post[],
): Post[] {
  const seeded = new Set(MY_POSTS.map(post => post.id));
  return posts.filter(post => !seeded.has(post.id) && visibleRoot(state, post));
}

/** Following: threads by people you follow and yours, newest first. */
export function followingFeed(
  state: TextFeedState,
  posts: readonly Post[],
): Post[] {
  return posts
    .filter(
      post =>
        visibleRoot(state, post) &&
        (post.authorId === ME.id || state.following[post.authorId] === true),
    )
    .sort((x, y) => x.minutesAgo - y.minutesAgo);
}
