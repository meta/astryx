// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback} from 'react';
import {ContextMenu} from '@astryxdesign/react-native';
import type {ContextMenuOption} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {useScreenReaderEnabled} from '@astryxdesign/react-native';
import {useNotify} from '../chrome';
import {ME, person} from '../data';
import type {Post} from '../data';
import {useTextFeedStore} from '../store';
import {STRINGS} from '../strings';

export interface PostMenuActions {
  copyLink: () => void;
  toggleFollow: () => void;
  hide: () => void;
  toggleMute: () => void;
  report: () => void;
}

export interface PostMenuState {
  readonly isFollowing: boolean;
  readonly isMuted: boolean;
  /** Not Interested hides a post in a feed; a thread page has no feed to hide it from. */
  readonly canHide: boolean;
}

/** The rows for a post (pure; exported for tests). */
export function postMenuItems(
  post: Post,
  state: PostMenuState,
  act: PostMenuActions,
): ContextMenuOption[] {
  const rows: ContextMenuOption[] = [
    {label: STRINGS.menuCopyLink, icon: 'copy', onClick: act.copyLink},
  ];
  if (post.authorId === ME.id) {
    return rows;
  }
  const first = person(post.authorId).name.split(' ')[0]!;
  rows.push({
    label: formatMessage(
      state.isFollowing ? STRINGS.menuUnfollow : STRINGS.menuFollow,
      {name: first},
    ),
    icon: 'person',
    onClick: act.toggleFollow,
  });
  if (state.canHide) {
    rows.push({
      label: STRINGS.menuNotInterested,
      icon: 'eyeSlash',
      onClick: act.hide,
    });
  }
  rows.push({
    label: state.isMuted ? STRINGS.menuUnmute : STRINGS.menuMute,
    icon: 'bell',
    onClick: act.toggleMute,
  });
  rows.push({type: 'divider'});
  rows.push({
    label: STRINGS.menuReport,
    icon: 'warning',
    variant: 'destructive',
    onClick: act.report,
  });
  return rows;
}

/** The rows for a post with the app's state wired in. */
export function usePostMenuItems(): (
  post: Post,
  canHide: boolean,
) => ContextMenuOption[] {
  const {state, dispatch} = useTextFeedStore();
  const notify = useNotify();
  return useCallback(
    (post: Post, canHide: boolean) => {
      const authorId = post.authorId;
      const isMuted = state.muted[authorId] === true;
      return postMenuItems(
        post,
        {isFollowing: state.following[authorId] === true, isMuted, canHide},
        {
          copyLink: () => notify(STRINGS.linkCopied),
          toggleFollow: () =>
            dispatch({type: 'toggleFollow', personId: authorId}),
          hide: () => dispatch({type: 'hide', postId: post.id}),
          toggleMute: () => {
            dispatch({type: 'toggleMute', personId: authorId});
            // Muting hides their posts from the feeds; Undo is here and in their profile's menu (R38).
            if (!isMuted) {
              notify(
                formatMessage(STRINGS.mutedNotice, {
                  name: person(authorId).name,
                }),
                {
                  label: STRINGS.undo,
                  onPress: () =>
                    dispatch({type: 'toggleMute', personId: authorId}),
                },
              );
            }
          },
          report: () => notify(STRINGS.reported),
        },
      );
    },
    [state.muted, state.following, dispatch, notify],
  );
}

export interface PostContextMenuProps {
  items: ContextMenuOption[];
  children: React.ReactNode;
  id?: string;
}

/** A touch-and-hold on a post opens its menu (the library's ContextMenu; off while a screen reader runs). */
export function PostContextMenu({
  items,
  children,
  id,
}: PostContextMenuProps): React.JSX.Element {
  const isScreenReader = useScreenReaderEnabled();
  return (
    <ContextMenu
      label={STRINGS.postMenu}
      items={items}
      isDisabled={isScreenReader}
      {...(id !== undefined ? {id} : null)}>
      {children}
    </ContextMenu>
  );
}
