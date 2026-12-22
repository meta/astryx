// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Social feed's interactive state for the session: your reactions, comments and replies you add, comment likes,
 * saved and hidden posts, stories seen, notifications read and removed, groups joined, listings saved, friend
 * requests answered, a pull to refresh's new posts and the post you are sharing (its "Posting…" bar). In memory only:
 * nothing persists past the session and nothing goes over the network.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
} from 'react';
import type {Audience, Comment, Post, ReactionId} from './data';
import {
  FEED,
  FRESH_POSTS,
  GROUP_POSTS,
  JOINED_GROUP_IDS,
  ME,
  MY_POSTS,
  NOTIFICATIONS,
  STORIES,
} from './data';

/** The "Posting…" bar's phases: `posting` while the post uploads (simulated), `posted` once it is in the feed. */
export type PostingPhase = 'posting' | 'posted';

export interface SocialState {
  readonly feed: readonly Post[];
  readonly myPosts: readonly Post[];
  readonly hasRefreshed: boolean;
  readonly reactions: Readonly<Record<string, ReactionId>>;
  readonly addedComments: Readonly<Record<string, readonly Comment[]>>;
  readonly addedReplies: Readonly<Record<string, readonly Comment[]>>;
  readonly commentLiked: Readonly<Record<string, boolean>>;
  readonly saved: Readonly<Record<string, boolean>>;
  readonly hidden: Readonly<Record<string, boolean>>;
  readonly seenStories: Readonly<Record<string, boolean>>;
  readonly read: Readonly<Record<string, boolean>>;
  readonly removed: Readonly<Record<string, boolean>>;
  /** The Notifications tab was visited: its badge is cleared (rows stay highlighted until read). */
  readonly notificationsSeen: boolean;
  readonly joined: Readonly<Record<string, boolean>>;
  readonly savedListings: Readonly<Record<string, boolean>>;
  readonly hiddenListings: Readonly<Record<string, boolean>>;
  readonly requests: Readonly<Record<string, 'confirmed' | 'deleted'>>;
  /** The post being shared, its phase, and whether the composer it came from has closed (its content unmounted). */
  readonly posting: {
    readonly postId: string;
    readonly phase: PostingPhase;
    readonly isComposerClosed?: boolean;
  } | null;
  readonly nextId: number;
}

export type SocialAction =
  | {type: 'react'; postId: string; reaction: ReactionId}
  | {type: 'toggleLike'; postId: string}
  | {type: 'addComment'; postId: string; text: string}
  | {type: 'addReply'; postId: string; commentId: string; text: string}
  | {type: 'toggleCommentLike'; commentId: string}
  | {type: 'toggleSave'; postId: string}
  | {type: 'hide'; postId: string}
  | {type: 'unhide'; postId: string}
  | {type: 'seeStory'; storyId: string}
  | {type: 'refresh'}
  | {type: 'seeNotifications'}
  | {type: 'read'; id: string}
  | {type: 'readAll'}
  | {type: 'removeNotification'; id: string}
  | {type: 'toggleJoin'; groupId: string}
  | {type: 'toggleSaveListing'; listingId: string}
  | {type: 'hideListing'; listingId: string}
  | {type: 'unhideListings'}
  | {type: 'answerRequest'; id: string; answer: 'confirmed' | 'deleted'}
  | {type: 'publish'; text: string; audience: Audience; photoSeed?: number}
  | {type: 'posted'}
  | {type: 'composerClosed'}
  | {type: 'clearPosting'};

export function initialSocialState(): SocialState {
  return {
    feed: FEED,
    myPosts: MY_POSTS,
    hasRefreshed: false,
    reactions: {},
    addedComments: {},
    addedReplies: {},
    commentLiked: {},
    saved: {},
    hidden: {},
    seenStories: Object.fromEntries(
      STORIES.filter(story => story.seen).map(story => [story.id, true]),
    ),
    read: {},
    removed: {},
    notificationsSeen: false,
    joined: Object.fromEntries(JOINED_GROUP_IDS.map(id => [id, true])),
    savedListings: {},
    hiddenListings: {},
    requests: {},
    posting: null,
    nextId: 1,
  };
}

const flip = (record: Readonly<Record<string, boolean>>, key: string) => ({
  ...record,
  [key]: !record[key],
});

function comment(state: SocialState, text: string): Comment {
  return {
    id: `added-${state.nextId}`,
    authorId: ME.id,
    text: text.trim(),
    minutesAgo: 0,
    likes: 0,
    replies: [],
  };
}

export function socialReducer(
  state: SocialState,
  action: SocialAction,
): SocialState {
  switch (action.type) {
    case 'react':
      return {
        ...state,
        reactions: {...state.reactions, [action.postId]: action.reaction},
      };
    case 'toggleLike': {
      // A tap on Like gives Like, or takes back whatever reaction you gave (the platforms' reaction buttons).
      const next = {...state.reactions};
      if (next[action.postId]) {
        delete next[action.postId];
      } else {
        next[action.postId] = 'like';
      }
      return {...state, reactions: next};
    }
    case 'addComment': {
      if (!action.text.trim()) {
        return state;
      }
      const list = state.addedComments[action.postId] ?? [];
      return {
        ...state,
        addedComments: {
          ...state.addedComments,
          [action.postId]: [...list, comment(state, action.text)],
        },
        nextId: state.nextId + 1,
      };
    }
    case 'addReply': {
      if (!action.text.trim()) {
        return state;
      }
      const list = state.addedReplies[action.commentId] ?? [];
      return {
        ...state,
        addedReplies: {
          ...state.addedReplies,
          [action.commentId]: [...list, comment(state, action.text)],
        },
        nextId: state.nextId + 1,
      };
    }
    case 'toggleCommentLike':
      return {
        ...state,
        commentLiked: flip(state.commentLiked, action.commentId),
      };
    case 'toggleSave':
      return {...state, saved: flip(state.saved, action.postId)};
    case 'hide':
      return {...state, hidden: {...state.hidden, [action.postId]: true}};
    case 'unhide': {
      const next = {...state.hidden};
      delete next[action.postId];
      return {...state, hidden: next};
    }
    case 'seeStory':
      return state.seenStories[action.storyId]
        ? state
        : {
            ...state,
            seenStories: {...state.seenStories, [action.storyId]: true},
          };
    case 'refresh':
      return state.hasRefreshed
        ? state
        : {...state, hasRefreshed: true, feed: [...FRESH_POSTS, ...state.feed]};
    case 'seeNotifications':
      return state.notificationsSeen
        ? state
        : {...state, notificationsSeen: true};
    case 'read':
      return state.read[action.id]
        ? state
        : {...state, read: {...state.read, [action.id]: true}};
    case 'readAll':
      return {
        ...state,
        notificationsSeen: true,
        read: Object.fromEntries(NOTIFICATIONS.map(item => [item.id, true])),
      };
    case 'removeNotification':
      return {...state, removed: {...state.removed, [action.id]: true}};
    case 'toggleJoin':
      return {...state, joined: flip(state.joined, action.groupId)};
    case 'toggleSaveListing':
      return {
        ...state,
        savedListings: flip(state.savedListings, action.listingId),
      };
    case 'hideListing':
      return {
        ...state,
        hiddenListings: {...state.hiddenListings, [action.listingId]: true},
      };
    case 'unhideListings':
      return {...state, hiddenListings: {}};
    case 'answerRequest':
      return {
        ...state,
        requests: {...state.requests, [action.id]: action.answer},
      };
    case 'publish': {
      const id = `new-${state.nextId}`;
      const post: Post = {
        id,
        authorId: ME.id,
        minutesAgo: 0,
        audience: action.audience,
        text: action.text.trim(),
        media:
          action.photoSeed !== undefined
            ? [{seed: action.photoSeed, ratio: 4 / 3}]
            : [],
        reactions: {like: 0, love: 0, laugh: 0, wow: 0, sad: 0, angry: 0},
        comments: [],
        shares: 0,
      };
      return {
        ...state,
        feed: [post, ...state.feed],
        myPosts: [post, ...state.myPosts],
        posting: {postId: id, phase: 'posting', isComposerClosed: false},
        nextId: state.nextId + 1,
      };
    }
    case 'posted':
      return state.posting
        ? {...state, posting: {...state.posting, phase: 'posted'}}
        : state;
    case 'composerClosed':
      return state.posting && !state.posting.isComposerClosed
        ? {...state, posting: {...state.posting, isComposerClosed: true}}
        : state;
    case 'clearPosting':
      return state.posting ? {...state, posting: null} : state;
  }
}

/** Unread notifications that are not removed. */
export function unreadCount(state: SocialState): number {
  return NOTIFICATIONS.filter(
    item => item.isUnread && !state.read[item.id] && !state.removed[item.id],
  ).length;
}

/** The tab badge: unread notifications until the tab is visited. */
export function notificationBadge(state: SocialState): number {
  return state.notificationsSeen ? 0 : unreadCount(state);
}

interface SocialStore {
  state: SocialState;
  dispatch: React.Dispatch<SocialAction>;
  findPost: (id: string) => Post | undefined;
}

const StoreContext = createContext<SocialStore | null>(null);
StoreContext.displayName = 'SocialFeedStore';

export function SocialStoreProvider({
  children,
  initial,
}: {
  children: React.ReactNode;
  initial?: SocialState;
}): React.JSX.Element {
  const [state, dispatch] = useReducer(
    socialReducer,
    initial ?? null,
    value => value ?? initialSocialState(),
  );
  const findPost = useCallback(
    (id: string) =>
      state.feed.find(post => post.id === id) ??
      state.myPosts.find(post => post.id === id) ??
      GROUP_POSTS.find(post => post.id === id),
    [state.feed, state.myPosts],
  );
  const value = useMemo(() => ({state, dispatch, findPost}), [state, findPost]);
  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useSocialStore(): SocialStore {
  const store = useContext(StoreContext);
  if (!store) {
    throw new Error('useSocialStore outside SocialStoreProvider');
  }
  return store;
}
