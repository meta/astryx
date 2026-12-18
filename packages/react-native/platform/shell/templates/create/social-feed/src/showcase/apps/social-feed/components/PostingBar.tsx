// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The "Posting…" bar: after you post, a bar docks above the tab bar on every tab — the navigation tier's
 * `useDockedBar` (iOS 26+: the native tab accessory; elsewhere the library's DockedBar band, whose clearance the
 * screens' scroll views read). It shows an indeterminate library ProgressBar while the post uploads (simulated), then
 * "Your post is shared" with View, plays the success haptic (a significant action, rulebook R39) and leaves after a
 * few seconds; the post itself is already first in Home, so the bar is never the only way to reach it (R38).
 * Under a drawn tab bar (Android) the bar draws its own card in the accessory slot (the slot's chrome hidden): the slot
 * lays its content out as a row sized to the content, so the card fills it, centres the bar and keeps the app's 16 dp
 * gutter (the slot sits `space.s3` in from the screen edges and keeps its hidden hairline's width).
 */
import React, {useCallback, useEffect, useMemo} from 'react';
import {View} from 'react-native';
import {
  Button,
  ProgressBar,
  Text,
  useAstryx,
  useHaptics,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {APP_CHROME_RENDER, useDockedBar} from '../../../../nav';
import type {DockedBarPlacement} from '../../../../nav';

/**
 * What `usePostingBar` returns: tab options to spread (the bar as the tabs' `bottomAccessory`; typed loosely because
 * each platform's navigator takes its own accessory signature) and, under React Navigation on Android, the band
 * `element` to render beside the tabs.
 */
export type PostingBar = {tabOptions: object; element?: React.ReactNode};

/** How long the bar says "Your post is shared" before it leaves. */
export const POSTED_HOLD_MS = 4000;

const useBarStyles = createStyles(a => {
  const {space, size, radius} = a.tokens;
  return {
    card: {
      flexGrow: 1,
      alignSelf: 'stretch',
      justifyContent: 'center',
      marginHorizontal: space.s4 - space.s3 - size.borderWidth,
      borderRadius: radius.container,
      borderWidth: size.borderWidth,
      borderColor: a.border(),
      backgroundColor: a.tokens.color.backgroundSurface,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      paddingHorizontal: space.s4,
      minHeight: size.elementLg,
    },
    rowInline: {paddingHorizontal: space.s2},
    thumb: {
      width: size.elementMd,
      borderRadius: a.tokens.radius.inner,
      overflow: 'hidden',
    },
    words: {flex: 1, gap: space.s1},
  };
});

function PostingContent({
  placement,
  onView,
}: {
  placement: DockedBarPlacement;
  onView: () => void;
}): React.JSX.Element | null {
  const s = useBarStyles();
  const {state, findPost} = useSocialStore();
  const posting = state.posting;
  if (!posting) {
    return null;
  }
  const post = findPost(posting.postId);
  const art = post?.media[0];
  return (
    <View
      style={[s.row, placement === 'inline' ? s.rowInline : null]}
      testID={`social-posting-${posting.phase}`}>
      {art ? (
        <View style={s.thumb}>
          <PlaceholderArt seed={String(art.seed)} ratio={1} />
        </View>
      ) : null}
      <View style={s.words}>
        <Text weight="semibold" maxLines={1}>
          {posting.phase === 'posting' ? STRINGS.posting : STRINGS.posted}
        </Text>
        {posting.phase === 'posting' && placement !== 'inline' ? (
          <ProgressBar
            label={STRINGS.postingProgress}
            isLabelHidden
            isIndeterminate
            id="social-posting-progress"
          />
        ) : null}
      </View>
      {posting.phase === 'posted' ? (
        <Button
          label={STRINGS.postedView}
          variant="ghost"
          size="sm"
          onClick={onView}
          id="social-posting-view"
        />
      ) : null}
    </View>
  );
}

/** Moves the bar through its phases: upload done after a short simulated wait, gone a few seconds later. */
function usePostingTimeline(): void {
  const a = useAstryx();
  const haptics = useHaptics();
  const {state, dispatch} = useSocialStore();
  const phase = state.posting?.phase;
  useEffect(() => {
    if (phase === 'posting') {
      const timer = setTimeout(() => {
        dispatch({type: 'posted'});
        haptics.outcome('success');
      }, a.tokens.motion.slow * 4);
      return () => clearTimeout(timer);
    }
    if (phase === 'posted') {
      const timer = setTimeout(
        () => dispatch({type: 'clearPosting'}),
        POSTED_HOLD_MS,
      );
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [phase, dispatch, haptics, a.tokens.motion.slow]);
}

/** The bar for the app's tab navigator: spread `tabOptions` into its screen options (and render `element`, if any, beside it). */
export function usePostingBar(onView: () => void): PostingBar {
  const {state} = useSocialStore();
  usePostingTimeline();
  const render = useCallback(
    (placement: DockedBarPlacement) => (
      <PostingContent placement={placement} onView={onView} />
    ),
    [onView],
  );
  const docked = useDockedBar({
    label: STRINGS.postingLabel,
    render,
    isHidden: state.posting === null,
    testID: 'social-posting-bar',
  });
  return useMemo(
    () => (APP_CHROME_RENDER === 'system' ? docked : onDrawnCard(docked)),
    [docked],
  );
}

/** The docked bar's tab options for a drawn tab bar: the bar on the app's own card, the slot's chrome hidden. */
function onDrawnCard(docked: ReturnType<typeof useDockedBar>): PostingBar {
  const accessory = docked.tabOptions.bottomAccessory;
  if (accessory === undefined) {
    return docked;
  }
  return {
    tabOptions: {
      bottomAccessory: (props: Parameters<typeof accessory>[0]) => (
        <DrawnCard>{accessory(props)}</DrawnCard>
      ),
      bottomAccessoryChromeHidden: true,
    },
  };
}

function DrawnCard({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useBarStyles();
  return (
    <View style={s.card} testID="social-posting-card">
      {children}
    </View>
  );
}
