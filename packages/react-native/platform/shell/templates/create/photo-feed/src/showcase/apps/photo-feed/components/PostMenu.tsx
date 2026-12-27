// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback} from 'react';
import {ContextMenu} from '@astryxdesign/react-native';
import type {ContextMenuOption} from '@astryxdesign/react-native';
import {useScreenReaderEnabled} from '@astryxdesign/react-native';
import {useNotify} from '../chrome';
import {ME} from '../data';
import type {Post} from '../data';
import {usePhotoNav} from '../routes';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';

/** Where the menu opens: on a post (it can hide the post) or on a grid cell (it can open the post). */
export type PostMenuPlace = 'post' | 'grid';

export interface PostMenuActions {
  toggleSave: () => void;
  share: () => void;
  copyLink: () => void;
  openPost: () => void;
  openProfile: () => void;
  hide: () => void;
  report: () => void;
}

/** The rows for a post (pure; exported for tests). */
export function postMenuItems(
  post: Post,
  place: PostMenuPlace,
  isSaved: boolean,
  act: PostMenuActions,
): ContextMenuOption[] {
  const isMine = post.authorId === ME.id;
  const rows: ContextMenuOption[] = [
    {
      label: isSaved ? STRINGS.menuUnsave : STRINGS.menuSave,
      icon: 'bookmark',
      onClick: act.toggleSave,
    },
    {label: STRINGS.menuShare, icon: 'share', onClick: act.share},
    {label: STRINGS.menuCopyLink, icon: 'copy', onClick: act.copyLink},
  ];
  if (place === 'grid') {
    rows.push({
      label: STRINGS.menuOpenPost,
      icon: 'photo',
      onClick: act.openPost,
    });
  }
  if (isMine) {
    return rows;
  }
  rows.push({
    label: STRINGS.menuProfile,
    icon: 'person',
    onClick: act.openProfile,
  });
  rows.push({type: 'divider'});
  if (place === 'post') {
    rows.push({
      label: STRINGS.menuNotInterested,
      icon: 'eyeSlash',
      onClick: act.hide,
    });
  }
  rows.push({
    label: STRINGS.menuReport,
    icon: 'warning',
    variant: 'destructive',
    onClick: act.report,
  });
  return rows;
}

/** The rows for a post with the app's state and navigation wired in. */
export function usePostMenuItems(): (
  post: Post,
  place: PostMenuPlace,
) => ContextMenuOption[] {
  const {state, dispatch} = usePhotoStore();
  const nav = usePhotoNav();
  const notify = useNotify();
  return useCallback(
    (post: Post, place: PostMenuPlace) =>
      postMenuItems(post, place, state.saved[post.id] === true, {
        toggleSave: () => dispatch({type: 'toggleSave', postId: post.id}),
        share: () => notify(STRINGS.shareSoon),
        copyLink: () => notify(STRINGS.linkCopied),
        openPost: () => nav.openPost(post.id),
        openProfile: () => nav.openPerson(post.authorId),
        hide: () => dispatch({type: 'hide', postId: post.id}),
        report: () => notify(STRINGS.reportSoon),
      }),
    [state.saved, dispatch, nav, notify],
  );
}

export interface PostContextMenuProps {
  items: ContextMenuOption[];
  children: React.ReactNode;
  id?: string;
}

/** A long press on the photo opens the post's menu (the library's ContextMenu; off while a screen reader runs). */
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
