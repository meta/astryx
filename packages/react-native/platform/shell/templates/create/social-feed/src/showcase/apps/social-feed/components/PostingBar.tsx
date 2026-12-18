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
 * Its slot has a fixed height that the app cannot grow (the system accessory on iOS, 48 pt; the library's card under a
 * drawn tab bar, 56 dp), so the bar holds its words only while they fit there: one line that shrinks to fit rather than
 * end in "…" (Text `hasShrinkToFit`, never below the 1× type size). From `POSTING_STATUS_TOAST_TEXT_SCALE` up (iOS
 * accessibility sizes, Android 150% and up) the words and View no longer fit that height, so the slot stays empty and
 * the post's status shows on the app's toast card instead (the library's Toast above the tabs), which grows with its
 * words and wraps View under them; that card is then the one voice for the status (its own polite announcement of each
 * phase), so the routes above stay quiet and nothing is said twice.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {
  Button,
  ProgressBar,
  Text,
  Toast,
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
 * each platform's navigator takes its own accessory signature) and the `element` to render beside the tabs: on Android
 * the bar's live region (it paints nothing and takes no space), and at large text sizes the status's toast card.
 */
export type PostingBar = {tabOptions: object; element?: React.ReactNode};

/** How long the bar says "Your post is shared" before it leaves. */
export const POSTED_HOLD_MS = 4000;

/**
 * The text scale from which the post's status leaves the docked slot for the toast card (iOS accessibility sizes, AX1 and
 * up; Android 150% and up). Below it the bar's tallest item, View, still fits the slot's height (iOS: 48 pt less the bar's
 * padding); at it View alone would be taller than the slot draws, and the words would leave it too (iOS AX5 laid the bar
 * out 100 pt tall in a 48 pt capsule, both invisible).
 */
export const POSTING_STATUS_TOAST_TEXT_SCALE = 1.4;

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

/**
 * At large text sizes: the post's status on the app's toast card (above the tabs, growing with its words; View wraps
 * under them when they need the width). Mounted for the whole post: its words change with the phase (the card announces
 * them politely), and it fades out when the status clears; dismissing it clears the status. Never hides by itself.
 */
function PostingToast({
  onView,
}: {
  onView: () => void;
}): React.JSX.Element | null {
  const {state, dispatch} = useSocialStore();
  const posting = state.posting;
  // The last status shown, kept while the card fades out after the status clears.
  const [last, setLast] = useState(posting);
  if (posting !== null && posting !== last) {
    setLast(posting);
  }
  const onDismiss = useCallback(
    (reason: 'auto' | 'manual') => {
      if (reason === 'manual') {
        dispatch({type: 'clearPosting'});
      }
    },
    [dispatch],
  );
  if (last === null) {
    return null;
  }
  return (
    <Toast
      key={last.postId}
      id="social-posting-toast"
      uniqueID="social-posting"
      body={POSTING_WORDS[last.phase]}
      isAutoHide={false}
      isHidden={posting === null}
      endContent={
        last.phase === 'posted' ? (
          <Button
            label={STRINGS.postedView}
            variant="ghost"
            size="sm"
            onClick={onView}
            id="social-posting-view"
          />
        ) : undefined
      }
      onDismiss={onDismiss}
    />
  );
}

/** The bar for the app's tab navigator: spread `tabOptions` into its screen options and render `element`, if any, beside it. */
export function usePostingBar(onView: () => void): PostingBar {
  const {state} = useSocialStore();
  const a = useAstryx();
  usePostingTimeline();
  // Large text: the status leaves the fixed-height slot for the toast card, which speaks for itself.
  const onCard = a.textScale >= POSTING_STATUS_TOAST_TEXT_SCALE;
  const words =
    state.posting && !onCard ? POSTING_WORDS[state.posting.phase] : undefined;
  const android = Platform.OS === 'android';
  // iOS: VoiceOver speaks each phase as it begins (never at mount; not again for the same words).
  useAnnounceOnChange(android ? undefined : words);
  const render = useCallback(
    (placement: DockedBarPlacement) => (
      <PostingContent placement={placement} onView={onView} />
    ),
    [onView],
  );
  const bar: {tabOptions: object; element?: React.ReactNode} = useDockedBar({
    label: STRINGS.postingLabel,
    render,
    isHidden: state.posting === null || onCard,
    testID: 'social-posting-bar',
  });
  const own = (
    <>
      {android ? <PostingLiveRegion words={words} /> : null}
      {onCard ? <PostingToast onView={onView} /> : null}
    </>
  );
  // Composed with any element the docked bar brings, never in its place.
  return {
    ...bar,
    element:
      bar.element !== undefined ? (
        <>
          {bar.element}
          {own}
        </>
      ) : (
        own
      ),
  };
}
