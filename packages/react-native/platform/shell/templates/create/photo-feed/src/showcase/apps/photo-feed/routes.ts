// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Photo feed's routes and the navigation actions its pieces share.
 *
 * Root native stack (inside the Showcase's full-screen route):
 * - `Tabs`: the native bottom tabs — Home, Search, Create, Activity, Profile — each tab a native stack (Create is a
 *   tab button that presents the `Create` sheet and is never selected).
 * - `Story`: the story viewer, `fullScreenModal`, dark.
 * - `Comments`: a `formSheet` with detents 60% and full.
 * - `Create`: a full-height `formSheet` (new post).
 * Each tab's stack can push `Post`, `Person`, `Tag` and (Home) `Messages`.
 */
import {useCallback, useMemo} from 'react';
import {ME, personByHandle} from './data';
import {StackActions, useNavigation} from '../../../nav';
import type {NavigatorScreenParams} from '../../../nav';

export type PhotoStackParams = {
  Home: undefined;
  Search: undefined;
  Activity: undefined;
  Profile: undefined;
  Post: {postId: string};
  Person: {personId: string};
  Tag: {tag: string};
  Messages: undefined;
};

export type PhotoTabParams = {
  HomeTab: NavigatorScreenParams<PhotoStackParams> | undefined;
  SearchTab: NavigatorScreenParams<PhotoStackParams> | undefined;
  CreateTab: undefined;
  ActivityTab: NavigatorScreenParams<PhotoStackParams> | undefined;
  ProfileTab: NavigatorScreenParams<PhotoStackParams> | undefined;
};

export type PhotoRootParams = {
  Tabs: NavigatorScreenParams<PhotoTabParams> | undefined;
  Story: {storyIndex: number};
  Comments: {postId: string};
  Create: undefined;
};

export interface PhotoNav {
  openStory: (storyIndex: number) => void;
  openComments: (postId: string) => void;
  openPost: (postId: string) => void;
  openPerson: (personId: string) => void;
  openHandle: (handle: string) => void;
  openTag: (tag: string) => void;
  openCreate: () => void;
  openMessages: () => void;
}

interface AnyNavigation {
  navigate: (...args: never[]) => void;
  dispatch: (action: ReturnType<typeof StackActions.push>) => void;
}

/** The app's navigation actions from any screen inside it (a push lands on the current tab's stack). */
export function usePhotoNav(): PhotoNav {
  const navigation = useNavigation() as unknown as AnyNavigation;
  const navigate = navigation.navigate as unknown as (
    name: string,
    params?: object,
  ) => void;
  const push = useCallback(
    (name: keyof PhotoStackParams, params?: object) =>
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
      openStory: storyIndex => navigate('Story', {storyIndex}),
      openComments: postId => navigate('Comments', {postId}),
      openPost: postId => push('Post', {postId}),
      openPerson,
      openHandle: handle => {
        const found = personByHandle(handle);
        if (found) {
          openPerson(found.id);
        }
      },
      openTag: tag => push('Tag', {tag}),
      openCreate: () => navigate('Create'),
      openMessages: () => push('Messages'),
    }),
    [navigate, push, openPerson],
  );
}
