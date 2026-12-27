// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Notes feed's interactive state for the session: the loaded feed pages, a pull to refresh's new notes, likes,
 * saves, follows, comments added and comment likes. In memory only (the app is a demo; nothing persists past the
 * session and nothing goes over the network).
 */
import React, {createContext, useContext, useMemo, useReducer} from 'react';
import type {Comment, Note} from './data';
import {
  findNote,
  FIRST_PAGE,
  FRESH_NOTES,
  INITIAL_FOLLOWING,
  ME,
  notesPage,
  PAGE_COUNT,
} from './data';

export interface NotesState {
  /** The Discover feed as loaded so far (pages in order; the refresh's notes first once pulled). */
  readonly feed: readonly Note[];
  /** Pages loaded (1 at launch, up to `PAGE_COUNT`). */
  readonly pages: number;
  readonly hasRefreshed: boolean;
  readonly liked: Readonly<Record<string, boolean>>;
  readonly saved: Readonly<Record<string, boolean>>;
  readonly following: Readonly<Record<string, boolean>>;
  readonly addedComments: Readonly<Record<string, readonly Comment[]>>;
  readonly commentLiked: Readonly<Record<string, boolean>>;
  readonly nextId: number;
}

export type NotesAction =
  | {type: 'toggleLike'; noteId: string}
  | {type: 'toggleSave'; noteId: string}
  | {type: 'toggleFollow'; personId: string}
  | {type: 'addComment'; noteId: string; text: string}
  | {type: 'toggleCommentLike'; commentId: string}
  | {type: 'refresh'}
  | {type: 'loadMore'};

export function initialNotesState(): NotesState {
  return {
    feed: FIRST_PAGE,
    pages: 1,
    hasRefreshed: false,
    liked: {},
    saved: {},
    following: Object.fromEntries(INITIAL_FOLLOWING.map(id => [id, true])),
    addedComments: {},
    commentLiked: {},
    nextId: 1,
  };
}

/** Whether the feed has pages left to load. */
export function hasMore(state: NotesState): boolean {
  return state.pages < PAGE_COUNT;
}

export function notesReducer(
  state: NotesState,
  action: NotesAction,
): NotesState {
  switch (action.type) {
    case 'toggleLike':
      return {
        ...state,
        liked: {...state.liked, [action.noteId]: !state.liked[action.noteId]},
      };
    case 'toggleSave':
      return {
        ...state,
        saved: {...state.saved, [action.noteId]: !state.saved[action.noteId]},
      };
    case 'toggleFollow':
      return {
        ...state,
        following: {
          ...state.following,
          [action.personId]: !state.following[action.personId],
        },
      };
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
          [action.noteId]: [
            ...(state.addedComments[action.noteId] ?? []),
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
    case 'refresh':
      return state.hasRefreshed
        ? state
        : {...state, hasRefreshed: true, feed: [...FRESH_NOTES, ...state.feed]};
    case 'loadMore':
      return hasMore(state)
        ? {
            ...state,
            pages: state.pages + 1,
            feed: [...state.feed, ...notesPage(state.pages)],
          }
        : state;
  }
}

interface NotesStore {
  readonly state: NotesState;
  readonly dispatch: React.Dispatch<NotesAction>;
}

const NotesContext = createContext<NotesStore | null>(null);
NotesContext.displayName = 'NotesFeedStore';

export function NotesStoreProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [state, dispatch] = useReducer(
    notesReducer,
    undefined,
    initialNotesState,
  );
  const value = useMemo(() => ({state, dispatch}), [state]);
  return (
    <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
  );
}

export function useNotesStore(): NotesStore {
  const store = useContext(NotesContext);
  if (!store) {
    throw new Error('useNotesStore outside NotesStoreProvider');
  }
  return store;
}

/** The notes saved this session, in the order they were first saved (Home's Saved feed and the Me tab's Saved). */
export function savedNotes(state: NotesState): Note[] {
  return Object.keys(state.saved)
    .filter(id => state.saved[id])
    .map(id => findNote(id))
    .filter((note): note is Note => note !== undefined);
}

/** A note's live numbers: the seed counts plus this session's like, save and comments. */
export function noteCounts(
  state: NotesState,
  note: Note,
): {
  likes: number;
  saves: number;
  comments: number;
  isLiked: boolean;
  isSaved: boolean;
} {
  const isLiked = state.liked[note.id] === true;
  const isSaved = state.saved[note.id] === true;
  return {
    likes: note.likes + (isLiked ? 1 : 0),
    saves: note.saves + (isSaved ? 1 : 0),
    comments: note.commentCount + (state.addedComments[note.id]?.length ?? 0),
    isLiked,
    isSaved,
  };
}
