// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback} from 'react';
import {ContextMenu, useHaptics} from '@astryxdesign/react-native';
import type {ContextMenuOption} from '@astryxdesign/react-native';
import {useCopy, useScreenReaderEnabled} from '@astryxdesign/react-native';
import {useNotify, useShare} from '../chrome';
import {ME} from '../data';
import type {Post, ReactionId} from '../data';
import {REACTION_LIST} from '../reactions';
import {useSocialNav} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {useNavigation, useRoute} from '../../../../nav';

export interface PostMenuActions {
  react: (reaction: ReactionId) => void;
  toggleSave: () => void;
  share: () => void;
  copyLink: () => void;
  openProfile: () => void;
  hide: () => void;
  report: () => void;
}

/** Where the rows go: the More menu (with the React section) or the media's context menu (without it). */
export type PostMenuPlace = 'more' | 'media';

/** The rows for a post (pure; exported for tests). */
export function postMenuItems(
  post: Post,
  place: PostMenuPlace,
  isSaved: boolean,
  act: PostMenuActions,
): ContextMenuOption[] {
  const isMine = post.authorId === ME.id;
  const rows: ContextMenuOption[] = [];
  if (place === 'more') {
    rows.push({
      type: 'section',
      title: STRINGS.reactSection,
      items: REACTION_LIST.map(reaction => ({
        label: reaction.label,
        icon: reaction.icon,
        onClick: () => act.react(reaction.id),
      })),
    });
  }
  rows.push(
    {
      label: isSaved ? STRINGS.menuUnsave : STRINGS.menuSave,
      icon: isSaved ? 'bookmarkFill' : 'bookmark',
      onClick: act.toggleSave,
    },
    {label: STRINGS.menuShare, icon: 'share', onClick: act.share},
    {label: STRINGS.menuCopyLink, icon: 'copy', onClick: act.copyLink},
  );
  if (isMine) {
    return rows;
  }
  rows.push({
    label: STRINGS.menuGoToProfile,
    icon: 'person',
    onClick: act.openProfile,
  });
  rows.push({type: 'divider'});
  rows.push({label: STRINGS.menuHide, icon: 'eyeSlash', onClick: act.hide});
  rows.push({
    label: STRINGS.menuReport,
    icon: 'warning',
    variant: 'destructive',
    onClick: act.report,
  });
  return rows;
}

/** A shareable address for a post (never opened: the demo has no network). */
export function postLink(post: Post): string {
  return `https://example.com/posts/${post.id}`;
}

/**
 * Opens the share sheet for a post. From the post sheet it closes that sheet first (rulebook R15: one modal at a time;
 * the share sheet never stacks on the post sheet).
 */
export function useOpenShare(): (postId: string) => void {
  const {openShare} = useShare();
  const route = useRoute();
  const navigation = useNavigation();
  return useCallback(
    (postId: string) => {
      if (route.name === 'Comments' && navigation.canGoBack()) {
        navigation.goBack();
      }
      openShare(postId);
    },
    [openShare, route.name, navigation],
  );
}

/** The rows for a post with the app's state, navigation and capabilities wired in. */
export function usePostMenuItems(): (
  post: Post,
  place: PostMenuPlace,
) => ContextMenuOption[] {
  const {state, dispatch} = useSocialStore();
  const nav = useSocialNav();
  const notify = useNotify();
  const haptics = useHaptics();
  const openShare = useOpenShare();
  const copy = useCopy({onCopied: () => notify(STRINGS.linkCopied)});
  return useCallback(
    (post: Post, place: PostMenuPlace) =>
      postMenuItems(post, place, state.saved[post.id] === true, {
        react: reaction => {
          haptics.select();
          dispatch({type: 'react', postId: post.id, reaction});
        },
        toggleSave: () => {
          notify(state.saved[post.id] ? STRINGS.unsaved : STRINGS.saved);
          dispatch({type: 'toggleSave', postId: post.id});
        },
        share: () => openShare(post.id),
        copyLink: () => copy.copy(postLink(post)),
        openProfile: () => nav.openProfile(post.authorId),
        hide: () => dispatch({type: 'hide', postId: post.id}),
        report: () => notify(STRINGS.reportSoon),
      }),
    [state.saved, dispatch, nav, notify, haptics, openShare, copy],
  );
}

export interface PostContextMenuProps {
  items: ContextMenuOption[];
  children: React.ReactNode;
  id?: string;
}

/**
 * A long press on the media opens the post's menu (the library's ContextMenu). Off while a screen reader runs: the
 * post's More button is the menu's button then (R45, R47), and ContextMenu's extra screen-reader button would be laid
 * out under the photo.
 */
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
