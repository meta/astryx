// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Video app's session state: likes and dislikes, Watch later, subscriptions, hidden videos and the comments added
 * this session. In memory only, like every showcase app.
 */
import React from 'react';
import type {VideoComment} from './data';

export type Rating = 'like' | 'dislike';

export interface VideoState {
  readonly ratings: Readonly<Record<string, Rating>>;
  readonly saved: Readonly<Record<string, true>>;
  readonly subscribed: Readonly<Record<string, true>>;
  readonly hidden: Readonly<Record<string, true>>;
  readonly commentLiked: Readonly<Record<string, true>>;
  readonly addedComments: Readonly<Record<string, readonly VideoComment[]>>;
  readonly nextId: number;
}

export type VideoAction =
  | {type: 'rate'; videoId: string; rating: Rating}
  | {type: 'toggleSaved'; videoId: string}
  | {type: 'toggleSubscribed'; channelId: string}
  | {type: 'hide'; videoId: string}
  | {type: 'unhide'; videoId: string}
  | {type: 'toggleCommentLike'; commentId: string}
  | {type: 'addComment'; videoId: string; name: string; text: string};

export const INITIAL_VIDEO_STATE: VideoState = {
  ratings: {},
  saved: {},
  subscribed: {'ch-3': true},
  hidden: {},
  commentLiked: {},
  addedComments: {},
  nextId: 1,
};

function toggled<T extends Readonly<Record<string, true>>>(
  map: T,
  key: string,
): T {
  const next = {...map} as Record<string, true>;
  if (next[key]) {
    delete next[key];
  } else {
    next[key] = true;
  }
  return next as T;
}

export function videoReducer(
  state: VideoState,
  action: VideoAction,
): VideoState {
  switch (action.type) {
    case 'rate': {
      // Tapping the current rating again clears it; the other one replaces it.
      const ratings = {...state.ratings};
      if (ratings[action.videoId] === action.rating) {
        delete ratings[action.videoId];
      } else {
        ratings[action.videoId] = action.rating;
      }
      return {...state, ratings};
    }
    case 'toggleSaved':
      return {...state, saved: toggled(state.saved, action.videoId)};
    case 'toggleSubscribed':
      return {
        ...state,
        subscribed: toggled(state.subscribed, action.channelId),
      };
    case 'hide':
      return {...state, hidden: {...state.hidden, [action.videoId]: true}};
    case 'unhide': {
      const hidden = {...state.hidden};
      delete hidden[action.videoId];
      return {...state, hidden};
    }
    case 'toggleCommentLike':
      return {
        ...state,
        commentLiked: toggled(state.commentLiked, action.commentId),
      };
    case 'addComment': {
      const text = action.text.trim();
      if (!text) {
        return state;
      }
      const comment: VideoComment = {
        id: `mine-${state.nextId}`,
        name: action.name,
        text,
        minutesAgo: 0,
        likes: 0,
      };
      return {
        ...state,
        nextId: state.nextId + 1,
        addedComments: {
          ...state.addedComments,
          [action.videoId]: [
            comment,
            ...(state.addedComments[action.videoId] ?? []),
          ],
        },
      };
    }
  }
}

interface VideoStore {
  readonly state: VideoState;
  readonly dispatch: React.Dispatch<VideoAction>;
}

const VideoStoreContext = React.createContext<VideoStore | null>(null);

export function VideoStoreProvider({
  children,
  initialState = INITIAL_VIDEO_STATE,
}: {
  children: React.ReactNode;
  initialState?: VideoState;
}): React.JSX.Element {
  const [state, dispatch] = React.useReducer(videoReducer, initialState);
  const value = React.useMemo(() => ({state, dispatch}), [state]);
  return (
    <VideoStoreContext.Provider value={value}>
      {children}
    </VideoStoreContext.Provider>
  );
}

export function useVideoStore(): VideoStore {
  const store = React.useContext(VideoStoreContext);
  if (!store) {
    throw new Error('useVideoStore outside VideoStoreProvider');
  }
  return store;
}
