// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Photo feed's interactive state for the session: likes, saves, comments added, comment likes, stories seen,
 * follows, hidden posts, a pull to refresh's new posts and the posts the person shares. In memory only (the app is a
 * demo; nothing persists past the session and nothing goes over the network). A shared post's photos from the person's
 * library are exported copies in the app's file cache, removed when the app closes.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import type {Art, Comment, Post} from './data';
import {DEVICE_PHOTOS, releaseAll} from '../../shared/devicePhotos';
import type {PhotoFilesApi, PhotoLibraryApi} from '../../shared/devicePhotos';
import {
  ACTIVITY,
  EXPLORE,
  FEED,
  FRESH_POSTS,
  ME,
  MY_POSTS,
  RATIO_SQUARE,
  STORIES,
} from './data';

export interface PhotoState {
  readonly feed: readonly Post[];
  readonly myPosts: readonly Post[];
  readonly hasRefreshed: boolean;
  readonly liked: Readonly<Record<string, boolean>>;
  readonly saved: Readonly<Record<string, boolean>>;
  readonly hidden: Readonly<Record<string, boolean>>;
  readonly addedComments: Readonly<Record<string, readonly Comment[]>>;
  readonly commentLiked: Readonly<Record<string, boolean>>;
  readonly seenStories: Readonly<Record<string, boolean>>;
  readonly following: Readonly<Record<string, boolean>>;
  readonly activityUnread: number;
  readonly nextId: number;
}

export type PhotoAction =
  | {type: 'toggleLike'; postId: string}
  | {type: 'like'; postId: string}
  | {type: 'toggleSave'; postId: string}
  | {type: 'hide'; postId: string}
  | {type: 'unhide'; postId: string}
  | {type: 'addComment'; postId: string; text: string}
  | {type: 'toggleCommentLike'; commentId: string}
  | {type: 'seeStory'; storyId: string}
  | {type: 'toggleFollow'; personId: string}
  | {type: 'refresh'}
  | {type: 'readActivity'}
  /** A new post: its pictures in order (generated art, or exported copies of the person's photos) and the caption. */
  | {type: 'share'; media: readonly Art[]; caption: string};

export function initialPhotoState(): PhotoState {
  return {
    feed: FEED,
    myPosts: MY_POSTS,
    hasRefreshed: false,
    liked: {},
    saved: {},
    hidden: {},
    addedComments: {},
    commentLiked: {},
    seenStories: Object.fromEntries(
      STORIES.filter(story => story.seen).map(story => [story.id, true]),
    ),
    following: {},
    activityUnread: ACTIVITY.filter(item => item.isNew).length,
    nextId: 1,
  };
}

export function photoReducer(
  state: PhotoState,
  action: PhotoAction,
): PhotoState {
  switch (action.type) {
    case 'toggleLike':
      return {
        ...state,
        liked: {...state.liked, [action.postId]: !state.liked[action.postId]},
      };
    case 'like':
      return state.liked[action.postId]
        ? state
        : {...state, liked: {...state.liked, [action.postId]: true}};
    case 'toggleSave':
      return {
        ...state,
        saved: {...state.saved, [action.postId]: !state.saved[action.postId]},
      };
    case 'hide':
      return {...state, hidden: {...state.hidden, [action.postId]: true}};
    case 'unhide':
      return {...state, hidden: {...state.hidden, [action.postId]: false}};
    case 'addComment': {
      const text = action.text.trim();
      if (!text) {
        return state;
      }
      const comment: Comment = {
        id: `mine-${state.nextId}`,
        authorId: ME.id,
        text,
        minutesAgo: 0,
        likes: 0,
      };
      return {
        ...state,
        nextId: state.nextId + 1,
        addedComments: {
          ...state.addedComments,
          [action.postId]: [
            ...(state.addedComments[action.postId] ?? []),
            comment,
          ],
        },
      };
    }
    case 'toggleCommentLike':
      return {
        ...state,
        commentLiked: {
          ...state.commentLiked,
          [action.commentId]: !state.commentLiked[action.commentId],
        },
      };
    case 'seeStory':
      return state.seenStories[action.storyId]
        ? state
        : {
            ...state,
            seenStories: {...state.seenStories, [action.storyId]: true},
          };
    case 'toggleFollow':
      return {
        ...state,
        following: {
          ...state.following,
          [action.personId]: !state.following[action.personId],
        },
      };
    case 'refresh':
      return state.hasRefreshed
        ? state
        : {...state, hasRefreshed: true, feed: [...FRESH_POSTS, ...state.feed]};
    case 'readActivity':
      return state.activityUnread === 0 ? state : {...state, activityUnread: 0};
    case 'share': {
      const post: Post = {
        id: `mine-post-${state.nextId}`,
        authorId: ME.id,
        media:
          action.media.length > 0
            ? action.media
            : [{seed: 0, ratio: RATIO_SQUARE}],
        caption: action.caption.trim(),
        likes: 0,
        likedById: '',
        comments: [],
        commentCount: 0,
        minutesAgo: 0,
      };
      return {
        ...state,
        nextId: state.nextId + 1,
        feed: [post, ...state.feed],
        myPosts: [post, ...state.myPosts],
      };
    }
  }
}

interface PhotoStore {
  readonly state: PhotoState;
  readonly dispatch: React.Dispatch<PhotoAction>;
  readonly findPost: (id: string) => Post | undefined;
  /** The photo library and file calls (the app's; fakes in tests). */
  readonly photoLibrary: {api: PhotoLibraryApi; files: PhotoFilesApi};
}

const PhotoContext = createContext<PhotoStore | null>(null);
PhotoContext.displayName = 'PhotoFeedStore';

export function PhotoStoreProvider({
  children,
  photoLibrary = DEVICE_PHOTOS,
}: {
  children: React.ReactNode;
  photoLibrary?: {api: PhotoLibraryApi; files: PhotoFilesApi};
}): React.JSX.Element {
  const [state, dispatch] = useReducer(
    photoReducer,
    undefined,
    initialPhotoState,
  );
  // Shared posts' exported copies go when the app closes (the posts go with it).
  const latest = useRef(state);
  latest.current = state;
  useEffect(
    () => () =>
      releaseAll(
        photoLibrary.files,
        latest.current.myPosts.flatMap(post =>
          post.media.flatMap(art => (art.fileName ? [art.fileName] : [])),
        ),
      ),
    [photoLibrary],
  );
  const findPost = useCallback(
    (id: string) =>
      state.feed.find(post => post.id === id) ??
      state.myPosts.find(post => post.id === id) ??
      EXPLORE.find(cell => cell.post.id === id)?.post,
    [state.feed, state.myPosts],
  );
  const value = useMemo(
    () => ({state, dispatch, findPost, photoLibrary}),
    [state, findPost, photoLibrary],
  );
  return (
    <PhotoContext.Provider value={value}>{children}</PhotoContext.Provider>
  );
}

export function usePhotoStore(): PhotoStore {
  const store = useContext(PhotoContext);
  if (!store) {
    throw new Error('usePhotoStore outside PhotoStoreProvider');
  }
  return store;
}

/** A post's live numbers: the seed counts plus this session's like and comments. */
export function postCounts(
  state: PhotoState,
  post: Post,
): {likes: number; comments: number; isLiked: boolean; isSaved: boolean} {
  const isLiked = state.liked[post.id] === true;
  return {
    likes: post.likes + (isLiked ? 1 : 0),
    comments: post.commentCount + (state.addedComments[post.id]?.length ?? 0),
    isLiked,
    isSaved: state.saved[post.id] === true,
  };
}
