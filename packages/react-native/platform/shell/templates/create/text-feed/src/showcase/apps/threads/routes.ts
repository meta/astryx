// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Text feed's routes and the navigation actions its pieces share.
 *
 * Root native stack (inside the Showcase's full-screen route):
 * - `Tabs`: the native bottom tabs — Home, Search, Compose, Activity, Profile — each tab a native stack. Compose is a
 *   tab button that opens the compose sheet (the library BottomSheet, `compose.tsx`) and is never selected.
 * - `Media`: the photo viewer, `fullScreenModal`, dark (the library Pager).
 * Each tab's stack can push `Thread`, `Person` and `Tag`.
 */
import {useCallback, useMemo} from 'react';
import {ME, personByHandle} from './data';
import {StackActions, useNavigation} from '../../../nav';
import type {NavigatorScreenParams} from '../../../nav';

export type TextFeedStackParams = {
  Home: undefined;
  Search: undefined;
  Activity: undefined;
  Profile: undefined;
  Thread: {postId: string};
  Person: {personId: string};
  Tag: {tag: string};
};

export type TextFeedTabParams = {
  HomeTab: NavigatorScreenParams<TextFeedStackParams> | undefined;
  SearchTab: NavigatorScreenParams<TextFeedStackParams> | undefined;
  ComposeTab: undefined;
  ActivityTab: NavigatorScreenParams<TextFeedStackParams> | undefined;
  ProfileTab: NavigatorScreenParams<TextFeedStackParams> | undefined;
};

export type TextFeedRootParams = {
  Tabs: NavigatorScreenParams<TextFeedTabParams> | undefined;
  Media: {postId: string; index: number};
};

export interface TextFeedNav {
  openThread: (postId: string) => void;
  openPerson: (personId: string) => void;
  openHandle: (handle: string) => void;
  openTag: (tag: string) => void;
  openMedia: (postId: string, index: number) => void;
}

interface AnyNavigation {
  navigate: (...args: never[]) => void;
  dispatch: (action: ReturnType<typeof StackActions.push>) => void;
}

/** The app's navigation actions from any screen inside it (a push lands on the current tab's stack). */
export function useTextFeedNav(): TextFeedNav {
  const navigation = useNavigation() as unknown as AnyNavigation;
  const navigate = navigation.navigate as unknown as (
    name: string,
    params?: object,
  ) => void;
  const push = useCallback(
    (name: keyof TextFeedStackParams, params?: object) =>
      navigation.dispatch(StackActions.push(name, params)),
    [navigation],
  );
  const openPerson = useCallback(
    (personId: string) => {
      if (personId === ME.id) {
        navigate('Tabs', {screen: 'ProfileTab', params: {screen: 'Profile'}});
      } else {
        push('Person', {personId});
      }
    },
    [navigate, push],
  );
  return useMemo(
    () => ({
      openThread: postId => push('Thread', {postId}),
      openPerson,
      openHandle: handle => {
        const found = personByHandle(handle);
        if (found) {
          openPerson(found.id);
        }
      },
      openTag: tag => push('Tag', {tag}),
      openMedia: (postId, index) => navigate('Media', {postId, index}),
    }),
    [navigate, push, openPerson],
  );
}
