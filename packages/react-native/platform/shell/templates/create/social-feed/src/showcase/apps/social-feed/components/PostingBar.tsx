// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The "Posting…" bar: after you post, a bar docks above the tab bar on every tab — the navigation tier's
 * `useDockedBar` (iOS 26+: the native tab accessory; elsewhere the library's DockedBar band, whose clearance the
 * screens' scroll views read). It shows an indeterminate library ProgressBar while the post uploads (simulated), then
 * "Your post is shared" with View, plays the success haptic (a significant action, rulebook R39) and leaves after a
 * few seconds; the post itself is already first in Home, so the bar is never the only way to reach it (R38).
 * Under a drawn tab bar (Android) the bar sits on the library's accessory card, which it fills; its content keeps the
 * app's 16 dp gutter.
 *
 * Screen readers hear both phases ("Posting…", then "Your post is shared") when they begin: on Android through a polite
 * live region (`accessibilityLiveRegion`, the platform's route) that stays mounted beside the tabs (`element`), so its
 * words change on a view that is already on screen, which TalkBack reads (a region that appears together with its words
 * is not read); on iOS VoiceOver is asked to speak them, queued after current speech (the library's
 * `useAnnounceOnChange`). The bar itself stays one toolbar holding its words and View.
 *
 * Its slot has a fixed height (the system accessory on iOS, the library's card under a drawn tab bar), so the words
 * stay one line and shrink to fit it rather than end in "…" at the largest text sizes (Text `hasShrinkToFit`, never
 * below the 1× type size); a second line would leave the slot. At accessibility text sizes the post's decorative
 * thumbnail steps aside, so the words keep that room.
 */
import React, {useCallback, useEffect} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {
  Button,
  ProgressBar,
  Text,
  VisuallyHidden,
  useAnnounceOnChange,
  useAstryx,
  useHaptics,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useSocialStore} from '../store';
import type {PostingPhase} from '../store';
import {STRINGS} from '../strings';
import {useDockedBar} from '../../../../nav';
import type {DockedBarPlacement} from '../../../../nav';

/**
 * What `usePostingBar` returns: tab options to spread (the bar as the tabs' `bottomAccessory`; typed loosely because
 * each platform's navigator takes its own accessory signature) and, on Android, the bar's live region `element` to
 * render beside the tabs (it paints nothing and takes no space).
 */
export type PostingBar = {tabOptions: object; element?: React.ReactNode};

/** How long the bar says "Your post is shared" before it leaves. */
export const POSTED_HOLD_MS = 4000;

/**
 * The text scale from which the bar drops its thumbnail (accessibility sizes: Android 200%, iOS AX2 and up), where the
 * words and View at that size would otherwise leave the words too little of the slot's width.
 */
export const POSTING_THUMB_DROP_TEXT_SCALE = 2;

/** The bar's words in each phase. */
const POSTING_WORDS: Record<PostingPhase, string> = {
  posting: STRINGS.posting,
  posted: STRINGS.posted,
};

const useBarStyles = createStyles(a => {
  const {space, size} = a.tokens;
  return {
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

const styles = StyleSheet.create({
  region: {position: 'absolute', top: 0, left: 0},
});

function PostingContent({
  placement,
  onView,
}: {
  placement: DockedBarPlacement;
  onView: () => void;
}): React.JSX.Element | null {
  const s = useBarStyles();
  const a = useAstryx();
  const {state, findPost} = useSocialStore();
  const posting = state.posting;
  if (!posting) {
    return null;
  }
  const post = findPost(posting.postId);
  const art =
    a.textScale >= POSTING_THUMB_DROP_TEXT_SCALE ? undefined : post?.media[0];
  return (
    <View
      style={[s.row, placement === 'inline' ? s.rowInline : null]}
      testID={`social-posting-${posting.phase}`}>
      {art ? (
        <View style={s.thumb} testID="social-posting-thumb">
          <PlaceholderArt seed={String(art.seed)} ratio={1} />
        </View>
      ) : null}
      <View style={s.words}>
        {/* The library keeps the shrunk words at or above the 1× type size; minimumScale only lets them reach it. */}
        <Text weight="semibold" maxLines={1} hasShrinkToFit minimumScale={0.1}>
          {POSTING_WORDS[posting.phase]}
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

/**
 * Android: the polite live region that speaks the bar's phases. Mounted with the tabs (empty while there is no post), so
 * each phase changes the words of a view TalkBack already knows; empty words say nothing.
 */
function PostingLiveRegion({
  words,
}: {
  words: string | undefined;
}): React.JSX.Element {
  return (
    <View
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={styles.region}
      testID="social-posting-live">
      <VisuallyHidden>{words ?? ''}</VisuallyHidden>
    </View>
  );
}

/** The bar for the app's tab navigator: spread `tabOptions` into its screen options and render `element`, if any, beside it. */
export function usePostingBar(onView: () => void): PostingBar {
  const {state} = useSocialStore();
  usePostingTimeline();
  const words = state.posting ? POSTING_WORDS[state.posting.phase] : undefined;
  const android = Platform.OS === 'android';
  // iOS: VoiceOver speaks each phase as it begins (never at mount; not again for the same words).
  useAnnounceOnChange(android ? undefined : words);
  const render = useCallback(
    (placement: DockedBarPlacement) => (
      <PostingContent placement={placement} onView={onView} />
    ),
    [onView],
  );
  const bar = useDockedBar({
    label: STRINGS.postingLabel,
    render,
    isHidden: state.posting === null,
    testID: 'social-posting-bar',
  });
  return android ? {...bar, element: <PostingLiveRegion words={words} />} : bar;
}
