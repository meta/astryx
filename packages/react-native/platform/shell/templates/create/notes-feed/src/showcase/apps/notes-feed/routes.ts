// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Notes feed's routes and the navigation actions its pieces share.
 *
 * Root native stack (inside the Showcase's full-screen route):
 * - `Tabs`: the native bottom tabs — Home and Me — each a native stack with its root page.
 * - `Note`: a note's page, pushed over the tabs (the tab bar steps aside for the note's own bottom bar).
 * - `Person`: someone else's profile, pushed over the tabs.
 */
import {useCallback, useMemo} from 'react';
import {ME} from './data';
import {StackActions, useNavigation} from '../../../nav';
import type {NavigatorScreenParams} from '../../../nav';

export type NotesStackParams = {
  Home: undefined;
  Me: undefined;
};

export type NotesTabParams = {
  HomeTab: NavigatorScreenParams<NotesStackParams> | undefined;
  MeTab: NavigatorScreenParams<NotesStackParams> | undefined;
};

export type NotesRootParams = {
  Tabs: NavigatorScreenParams<NotesTabParams> | undefined;
  Note: {noteId: string};
  Person: {personId: string};
};

export interface NotesNav {
  openNote: (noteId: string) => void;
  openPerson: (personId: string) => void;
}

interface AnyNavigation {
  navigate: (...args: never[]) => void;
  dispatch: (action: ReturnType<typeof StackActions.push>) => void;
}

/** The app's navigation actions from any screen inside it. */
export function useNotesNav(): NotesNav {
  const navigation = useNavigation() as unknown as AnyNavigation;
  const navigate = navigation.navigate as unknown as (
    name: string,
    params?: object,
  ) => void;
  const openPerson = useCallback(
    (personId: string) => {
      if (personId === ME.id) {
        navigate('Tabs', {screen: 'MeTab', params: {screen: 'Me'}});
      } else {
        navigation.dispatch(StackActions.push('Person', {personId}));
      }
    },
    [navigate, navigation],
  );
  return useMemo(
    () => ({
      openNote: noteId =>
        navigation.dispatch(StackActions.push('Note', {noteId})),
      openPerson,
    }),
    [navigation, openPerson],
  );
}
