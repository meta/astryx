// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Social feed's routes and the navigation actions its pieces share.
 *
 * Root native stack (inside the Showcase's full-screen route):
 * - `Tabs`: the native bottom tabs — Home, Groups, Marketplace, Notifications, Menu (five, the HIG's most for an iPhone
 *   tab bar; Profile, Friends and Saved live in Menu) — each tab a native stack;
 * - `Comments`: the post's threaded comments, a `formSheet` at its large detent with a grabber (a social feed's comments sheet);
 * - `Composer`: "Create post", a full-height `formSheet`;
 * - `Story`: the story viewer, `fullScreenModal`, dark.
 * Each tab's stack can push `Profile`, `Group`, `Listing`, `Search`, `Friends` and `Saved`.
 */
import {useCallback, useMemo} from 'react';
import {CommonActions, StackActions, useNavigation} from '../../../nav';
import type {NavigatorScreenParams} from '../../../nav';

export type SocialStackParams = {
  Feed: undefined;
  Groups: undefined;
  Marketplace: undefined;
  Notifications: undefined;
  Menu: undefined;
  Profile: {personId: string};
  Group: {groupId: string};
  Listing: {listingId: string};
  Search: undefined;
  Friends: undefined;
  Saved: undefined;
};

export type SocialTabParams = {
  HomeTab: NavigatorScreenParams<SocialStackParams> | undefined;
  GroupsTab: NavigatorScreenParams<SocialStackParams> | undefined;
  MarketplaceTab: NavigatorScreenParams<SocialStackParams> | undefined;
  NotificationsTab: NavigatorScreenParams<SocialStackParams> | undefined;
  MenuTab: NavigatorScreenParams<SocialStackParams> | undefined;
};

export type SocialRootParams = {
  Tabs: NavigatorScreenParams<SocialTabParams> | undefined;
  /** `showPost`: draw the post above the comments (opened away from the feed, where the post is not behind the sheet). */
  Comments: {postId: string; showPost?: boolean};
  /** `withPhoto`: open with a photo attached (the composer row's photo button, the Create menu's Photo). */
  Composer: {withPhoto?: boolean} | undefined;
  Story: {storyIndex: number};
};

export interface SocialNav {
  openComments: (postId: string, options?: {showPost?: boolean}) => void;
  openComposer: (withPhoto?: boolean) => void;
  openStory: (storyIndex: number) => void;
  openProfile: (personId: string) => void;
  openGroup: (groupId: string) => void;
  openListing: (listingId: string) => void;
  openSearch: () => void;
  openFriends: () => void;
  openSaved: () => void;
  /** Switches to a tab at its root (Menu's Groups and Marketplace shortcuts). */
  openTab: (tab: keyof SocialTabParams) => void;
}

interface AnyNavigation {
  navigate: (...args: never[]) => void;
  dispatch: (
    action:
      | ReturnType<typeof StackActions.push>
      | ReturnType<typeof CommonActions.navigate>,
  ) => void;
}

/** The app's navigation actions from any screen inside it (a push lands on the current tab's stack). */
export function useSocialNav(): SocialNav {
  const navigation = useNavigation() as unknown as AnyNavigation;
  const navigate = navigation.navigate as unknown as (
    name: string,
    params?: object,
  ) => void;
  const push = useCallback(
    (name: keyof SocialStackParams, params?: object) =>
      navigation.dispatch(StackActions.push(name, params)),
    [navigation],
  );
  return useMemo(
    () => ({
      openComments: (postId, options) =>
        navigate('Comments', {
          postId,
          ...(options?.showPost ? {showPost: true} : null),
        }),
      openComposer: withPhoto =>
        navigate('Composer', withPhoto ? {withPhoto} : undefined),
      openStory: storyIndex => navigate('Story', {storyIndex}),
      openProfile: personId => push('Profile', {personId}),
      openGroup: groupId => push('Group', {groupId}),
      openListing: listingId => push('Listing', {listingId}),
      openSearch: () => push('Search'),
      openFriends: () => push('Friends'),
      openSaved: () => push('Saved'),
      openTab: tab =>
        navigation.dispatch(CommonActions.navigate('Tabs', {screen: tab})),
    }),
    [navigate, push, navigation],
  );
}
