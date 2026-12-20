// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The "Posting…" bar: after you post, a bar docks above the tab bar on every tab — the navigation tier's
 * `useDockedBar` (iOS 26+: the native tab accessory; elsewhere the library's DockedBar band, whose clearance the
 * screens' scroll views read). It shows an indeterminate library ProgressBar while the post uploads (simulated), then
 * "Your post is shared" with View, plays the success haptic (a significant action, rulebook R39) and leaves after a
 * few seconds; the post itself is already first in Home, so the bar is never the only way to reach it (R38).
 * Under a drawn tab bar (Android) the bar sits on the library's accessory card, which it fills; the card itself sits
 * the theme's `s4` space from the screen edges (16 dp; 24 dp in Matcha and Y2K), and the bar's row adds the app's
 * 16 dp padding inside the card's own inset.
 *
 * In the docked bar the status grows with its words at every text size: they wrap between words rather than shrink or
 * end in "…". At the default text size the thumbnail, the words and View share one row, View at its end. In the
 * drawn accessories (the iOS chrome capsule, the Android card), which grow to the bar, from `WORDS_OWN_ROW_AT_TEXT_SCALE`
 * up the words take the bar's whole width and the thumbnail and View sit in a row under them (as on the status card):
 * beside the thumbnail and View the words' column was left too narrow for one word (in Matcha and Y2K, whose `s4` and
 * `s3` spaces are 24 and 18 dp, Android at font scale 2.0 broke "Your post is shared" inside every word). There the
 * status always stays in the bar. The iOS system
 * accessory (the native tab accessory) is sized by the platform, so there the bar listens to `onOverflowChange`: when
 * its content is taller than that accessory (accessibility text sizes), the slot stays empty and the status shows on
 * the app's status card instead. The card floats above the tabs (the safe area plus the bars under it, as a toast
 * does), spans the screen between the app's 16 pt gutters, gives its words the card's whole width (they wrap between
 * words) with View and the close button always in a row under them, and shows the same progress bar while the post
 * uploads. It is the app's own card, not the library's Toast, because at those sizes the library Toast runs off the
 * screen (from about AX3 up: its region keeps core's widest width at the end edge while its words keep a minimum width
 * that grows with the text; the library has fixed this since, and moving back to its Toast is a later change).
 * The card paints the theme's floating surface (`color.backgroundPopover`, lifted one level in iOS dark mode, as the
 * library's menus and popovers are), and its words, View, the close button and the progress bar take their colours from
 * the same theme and mode, so the fill and what sits on it cannot come apart in any theme: a dark-only theme such as
 * Gothic paints its dark colours in light mode too, where an inverted fill with words from the mode's opposite side would
 * put pale words on a pale card.
 * So no word is clipped in the expanded bar or on the card. The card is kept for the text size it was needed at (and
 * larger), whatever the hidden bar reports meanwhile; a smaller size tries the bar again. The one place words shrink is the minimized accessory
 * beside the iOS tab bar (after a scroll), which has room for one line only.
 *
 * Screen readers hear both phases ("Posting…", then "Your post is shared") once each (the library's
 * `useAnnounceOnChange`). "Posting…" is queued after current speech. On iOS it is said as the phase begins. On Android it
 * is said once the composer sheet has closed: while the sheet closes, its content goes and TalkBack's focus moves inside
 * it (to the sheet's Close button, as Post goes), and TalkBack drops whatever it had queued then, so a "Posting…" asked
 * for as the phase began (behind TalkBack's own hint, after a quick double-tap on Post) was never spoken. So on Android
 * it waits for the composer's content to unmount, then one frame: the unmount reaches the native views at the next
 * frame, before that frame's timers, so the announcement follows the focus move the removal causes, and TalkBack queues
 * it after what it says there. A phase that ends first is not said late. On iOS and Android "Your post is shared" is
 * assertive, so VoiceOver and TalkBack speak it while it is on screen, interrupting whatever they are saying then, on
 * every post: just after the composer sheet closes the screen reader reads where its focus landed, and a queued "Your
 * post is shared" would wait behind that. The shared phase stays on screen for at least the hold, stretched to the
 * system's recommended time for content with a control
 * (`getRecommendedTimeoutMillis`, which a screen reader lengthens: TalkBack makes it 10 s), and while VoiceOver runs
 * until VoiceOver reports the words spoken to the end (`announcementFinished` with `success`). A report that VoiceOver
 * cut them off (the person touched the screen, or another announcement took over) does not count, and the words are not
 * said again: saying them again would talk over what the person is doing or over the other announcement. The status,
 * with View, stays on screen, where the person can move to it, until a later report of the words spoken to the end or the
 * give-up `POSTED_SPEECH_WAIT_MS` after the phase began. TalkBack reports nothing, so on Android the hold alone decides.
 * The app adds no live region on Android: "Posting…" begins while the composer sheet's window still covers the page,
 * and Android delivers no change from a covered window, so a region on the page never speaks that phase. The bar itself
 * stays one toolbar holding its words and View, the one element that reads them (no hidden copy for screen readers: that
 * would be a second stop).
 * In the iOS system accessory a phase is announced only once the bar has been laid out and its fit reported, so a phase
 * that moves to the card is announced once, wherever it shows; the card itself is not a live region.
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Platform, View} from 'react-native';
import {
  Button,
  IconButton,
  ProgressBar,
  Text,
  shadowStyle,
  useAnnounceOnChange,
  useAstryx,
  useHaptics,
  useInsets,
  useLayerChrome,
  useStrings,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {createStyles} from '@astryxdesign/react-native/styles';
import {elevatedSurface} from '@astryxdesign/react-native/theme';
import {useSocialStore} from '../store';
import type {PostingPhase} from '../store';
import {STRINGS} from '../strings';
import {APP_CHROME_RENDER, useDockedBar} from '../../../../nav';
import type {DockedBarPlacement} from '../../../../nav';

/**
 * What `usePostingBar` returns: tab options to spread (the bar as the tabs' `bottomAccessory`; typed loosely because
 * each platform's navigator takes its own accessory signature) and the `element` to render beside the tabs: the status's
 * card when the iOS system accessory cannot hold the bar (after whatever the docked bar itself renders there).
 */
export type PostingBar = {tabOptions: object; element?: React.ReactNode};

/**
 * How long the bar says "Your post is shared" before it leaves, at least: the system's recommended time for content with a
 * control can make it longer (a screen reader does), and while VoiceOver runs it also waits for VoiceOver to report the
 * words spoken to the end (at most `POSTED_SPEECH_WAIT_MS`).
 */
export const POSTED_HOLD_MS = 4000;

/**
 * The longest the shared phase waits, from when it begins, for VoiceOver to report its words spoken to the end. If that
 * report never comes (VoiceOver was turned off mid-sentence, or it cut the words off and nothing says them again), the
 * status leaves then.
 */
export const POSTED_SPEECH_WAIT_MS = 16000;

/**
 * The text scale from which the docked bar, in a drawn accessory, gives its words a row of their own, the bar's whole
 * width, with the thumbnail and View in a row under them: every size above the default (Android's next step is 1.15).
 * Beside the thumbnail and View the words' column is only a little wider than their widest word at the default size in
 * the themes with the wider spaces, and narrower than it at 2.0. The iOS system accessory keeps the one row: the platform
 * sizes it, and when the bar does not fit it the status moves to the status card, which already stacks.
 */
export const WORDS_OWN_ROW_AT_TEXT_SCALE = 1.1;

/** The bar's words in each phase. */
const POSTING_WORDS: Record<PostingPhase, string> = {
  posting: STRINGS.posting,
  posted: STRINGS.posted,
};

/** One phase of one post (what is announced once). */
const phaseKey = (posting: {
  readonly postId: string;
  readonly phase: PostingPhase;
}): string => `${posting.postId}:${posting.phase}`;

const useBarStyles = createStyles(a => {
  const {space, size} = a.tokens;
  return {
    // The docked bar's one row wraps: View moves under the words if they ever need the row's width.
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: space.s3,
      rowGap: space.s1,
      paddingHorizontal: space.s4,
      minHeight: size.elementLg,
    },
    rowInline: {paddingHorizontal: space.s2},
    // The thumbnail and the words; as wide as the words want, down to the row's width, where the words wrap.
    main: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      flexGrow: 1,
      flexShrink: 1,
    },
    thumb: {
      width: size.elementMd,
      borderRadius: a.tokens.radius.inner,
      overflow: 'hidden',
    },
    words: {flex: 1, gap: space.s1},
    // Drawn accessories from `WORDS_OWN_ROW_AT_TEXT_SCALE` up: the words, as wide as the bar, then the thumbnail and View
    // in a row under them.
    stacked: {
      gap: space.s2,
      paddingHorizontal: space.s4,
      paddingVertical: space.s2,
      minHeight: size.elementLg,
      justifyContent: 'center',
    },
    stackedWords: {gap: space.s1},
    under: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.s3,
    },
    // View keeps the row's end when there is no thumbnail.
    underEnd: {marginStart: 'auto'},
  };
});

function PostingContent({
  placement,
  onView,
  onLaidOut,
}: {
  placement: DockedBarPlacement;
  onView: () => void;
  onLaidOut: (key: string) => void;
}): React.JSX.Element | null {
  const s = useBarStyles();
  const a = useAstryx();
  const {state, findPost} = useSocialStore();
  const posting = state.posting;
  if (!posting) {
    return null;
  }
  const key = phaseKey(posting);
  const post = findPost(posting.postId);
  const art = post?.media[0];
  const inline = placement === 'inline';
  const thumb = art ? (
    <View style={s.thumb} testID="social-posting-thumb">
      <PlaceholderArt seed={String(art.seed)} ratio={1} />
    </View>
  ) : null;
  const view =
    posting.phase === 'posted' ? (
      <Button
        label={STRINGS.postedView}
        variant="ghost"
        size="sm"
        onClick={onView}
        id="social-posting-view"
      />
    ) : null;
  const progress =
    posting.phase === 'posting' && !inline ? (
      <ProgressBar
        label={STRINGS.postingProgress}
        isLabelHidden
        isIndeterminate
        id="social-posting-progress"
      />
    ) : null;
  if (
    !inline &&
    APP_CHROME_RENDER !== 'system' &&
    a.textScale >= WORDS_OWN_ROW_AT_TEXT_SCALE
  ) {
    // Large text: nothing beside the words, so their column is the bar's whole width and they wrap only between words.
    return (
      <View
        key={key}
        style={s.stacked}
        testID={`social-posting-${posting.phase}`}
        onLayout={() => onLaidOut(key)}>
        <View style={s.stackedWords} testID="social-posting-words">
          <Text weight="semibold">{POSTING_WORDS[posting.phase]}</Text>
          {progress}
        </View>
        {thumb || view ? (
          <View style={s.under} testID="social-posting-under">
            {thumb}
            {view ? <View style={s.underEnd}>{view}</View> : null}
          </View>
        ) : null}
      </View>
    );
  }
  return (
    // Keyed by the phase, so each phase lays out afresh (its first layout is when its fit is known).
    <View
      key={key}
      style={[s.row, inline ? s.rowInline : null]}
      testID={`social-posting-${posting.phase}`}
      onLayout={() => onLaidOut(key)}>
      <View style={s.main}>
        {thumb}
        <View style={s.words} testID="social-posting-words">
          {inline ? (
            // The minimized accessory beside the iOS tab bar has room for one line: there (only) the words shrink to fit it.
            <Text
              weight="semibold"
              maxLines={1}
              hasShrinkToFit
              minimumScale={0.1}>
              {POSTING_WORDS[posting.phase]}
            </Text>
          ) : (
            <Text weight="semibold">{POSTING_WORDS[posting.phase]}</Text>
          )}
          {progress}
        </View>
      </View>
      {view}
    </View>
  );
}

/**
 * Moves the bar through its phases: upload done after a short simulated wait, gone a few seconds later. The shared phase
 * leaves once its hold is over (at least `POSTED_HOLD_MS`, or the system's recommended time for content with a control
 * when that is longer) and, while VoiceOver runs, once VoiceOver reports "Your post is shared" spoken to the end (a report
 * that it was cut off does not count; at most `POSTED_SPEECH_WAIT_MS` after the phase began), so the status with View is
 * on screen while the words are spoken, and stays after a cut-off.
 */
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
      let live = true;
      let held = false;
      // VoiceOver reports when it has spoken an announcement; TalkBack reports nothing, so there the hold alone decides.
      const reports = Platform.OS === 'ios';
      let speaking = false;
      // Set when VoiceOver reports the words spoken to the end, or when the give-up comes first.
      let waitOver = false;
      const leave = () => {
        if (live && held && (!speaking || waitOver)) {
          live = false;
          dispatch({type: 'clearPosting'});
        }
      };
      const start = Date.now();
      const holdFor = (ms: number) =>
        setTimeout(() => {
          held = true;
          leave();
        }, ms);
      // The hold starts at once; a longer recommended time, when it is answered, only extends it.
      let hold = holdFor(POSTED_HOLD_MS);
      Promise.resolve(
        AccessibilityInfo.getRecommendedTimeoutMillis(POSTED_HOLD_MS),
      )
        .then(ms => {
          if (!live || held || typeof ms !== 'number' || ms <= POSTED_HOLD_MS) {
            return;
          }
          clearTimeout(hold);
          hold = holdFor(Math.max(0, ms - (Date.now() - start)));
        })
        .catch(() => undefined);
      const finished = reports
        ? AccessibilityInfo.addEventListener('announcementFinished', event => {
            // Only the shared words, spoken to the end. A report with `success` false (cut off) leaves the status on
            // screen and says nothing again; the give-up still ends the wait.
            if (event.announcement !== STRINGS.posted || !event.success) {
              return;
            }
            waitOver = true;
            leave();
          })
        : null;
      const giveUp = reports
        ? setTimeout(() => {
            waitOver = true;
            leave();
          }, POSTED_SPEECH_WAIT_MS)
        : undefined;
      if (reports) {
        Promise.resolve(AccessibilityInfo.isScreenReaderEnabled())
          .then(running => {
            speaking = running === true && !waitOver;
            leave();
          })
          .catch(() => undefined);
      }
      return () => {
        live = false;
        clearTimeout(hold);
        if (giveUp !== undefined) {
          clearTimeout(giveUp);
        }
        finished?.remove();
      };
    }
    return undefined;
  }, [phase, dispatch, haptics, a.tokens.motion.slow]);
}

const useCardStyles = createStyles(a => {
  const {space, size, color, radius, shadow} = a.tokens;
  return {
    // Above the tabs, between the app's gutters; touches outside the card reach the page.
    anchor: {position: 'absolute', start: 0, end: 0, pointerEvents: 'box-none'},
    // A floating surface of the page's own theme and mode (the library's menus and popovers paint the same one): its
    // fill and every colour on it come from one set of tokens. The container radius and the medium shadow, as a toast.
    card: {
      backgroundColor: elevatedSurface(a, 1, color.backgroundPopover),
      borderRadius: radius.container,
      paddingVertical: space.s3,
      paddingStart: space.s4,
      paddingEnd: space.s2,
      ...shadowStyle(shadow.med),
    },
    // The card is used at large text sizes, so its words take the card's whole width (they wrap between words, never
    // inside one) and View and the close button sit under them at the end edge.
    column: {
      gap: space.s2,
      minHeight: size.elementLg,
      justifyContent: 'center',
    },
    words: {gap: space.s2, paddingEnd: space.s2},
    end: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: space.s1,
    },
  };
});

/**
 * When the iOS system accessory cannot hold the bar: the post's status on the app's card above the tabs, its words, the
 * progress bar while the post uploads, then View under them; its close button clears the status. Mounted while there is a status;
 * its words change with the phase (`usePostingBar` announces each once). Placed as the library places a toast: the
 * window's safe area plus the chrome the layer reports under it (the tab bar), and `space.s4` above that, with the
 * app's gutters at both edges.
 */
export function PostingCard({
  onView,
}: {
  onView: () => void;
}): React.JSX.Element | null {
  const s = useCardStyles();
  const a = useAstryx();
  const strings = useStrings();
  const insets = useInsets();
  const layer = useLayerChrome();
  const {state, dispatch} = useSocialStore();
  // The card rests on the bars without being a layer: keep the layer's chrome live while it is up.
  useEffect(() => layer.watch(), [layer]);
  const posting = state.posting;
  if (!posting) {
    return null;
  }
  const gutter = a.tokens.space.s4;
  const place = {
    bottom: insets.bottom + layer.chrome.bottom + gutter,
    paddingStart: insets.left + gutter,
    paddingEnd: insets.right + gutter,
  };
  return (
    <View style={[s.anchor, place]} testID="social-posting-status-anchor">
      <View style={s.card} testID="social-posting-status-card">
        <View style={s.column}>
          <View style={s.words}>
            <Text weight="semibold" id="social-posting-status-message">
              {POSTING_WORDS[posting.phase]}
            </Text>
            {posting.phase === 'posting' ? (
              <ProgressBar
                label={STRINGS.postingProgress}
                isLabelHidden
                isIndeterminate
                id="social-posting-status-progress"
              />
            ) : null}
          </View>
          <View style={s.end}>
            {posting.phase === 'posted' ? (
              <Button
                label={STRINGS.postedView}
                variant="ghost"
                size="sm"
                onClick={onView}
                id="social-posting-view"
              />
            ) : null}
            <IconButton
              label={strings.dismiss}
              icon="close"
              variant="ghost"
              size="sm"
              onClick={() => dispatch({type: 'clearPosting'})}
              id="social-posting-status-dismiss"
            />
          </View>
        </View>
      </View>
    </View>
  );
}

/** The bar for the app's tab navigator: spread `tabOptions` into its screen options and render `element`, if any, beside it. */
export function usePostingBar(onView: () => void): PostingBar {
  const {state} = useSocialStore();
  const a = useAstryx();
  usePostingTimeline();
  const posting = state.posting;
  // Only the iOS system accessory has a platform-sized slot (drawn accessories grow to the bar and never report).
  const system = APP_CHROME_RENDER === 'system';

  // The text size at which the system accessory last reported the bar taller than itself: the card is used there and
  // above; at a smaller size the bar is tried again (and reports again if it still overflows).
  const textScale = useRef(a.textScale);
  textScale.current = a.textScale;
  const [overflowAt, setOverflowAt] = useState<number | null>(null);
  // While the status is on the card the bar is hidden, so what the accessory reports then says nothing about the bar's
  // fit: a report that it fits is ignored there (the card stays, rather than flickering back to an empty slot).
  const onCardNow = useRef(false);
  const onOverflowChange = useCallback((isOverflowing: boolean) => {
    if (!isOverflowing && onCardNow.current) {
      return;
    }
    setOverflowAt(isOverflowing ? textScale.current : null);
  }, []);
  const onCard = system && overflowAt !== null && a.textScale >= overflowAt;
  onCardNow.current = onCard;

  // In the system accessory a phase is spoken once its fit is known: its row's first layout, then one more commit, in
  // which the accessory's overflow report (made in the same effects pass as `laidOut` settles) has landed.
  const [laidOut, setLaidOut] = useState<string | null>(null);
  const [settled, setSettled] = useState<string | null>(null);
  const onLaidOut = useCallback(
    (key: string) =>
      setLaidOut(previous => (previous === key ? previous : key)),
    [],
  );
  useEffect(() => {
    if (laidOut !== null) {
      setSettled(laidOut);
    }
  }, [laidOut]);
  // Android: "Posting…" is spoken a frame after the composer's content has unmounted (see the file's comment).
  const closedKey =
    posting !== null && posting.phase === 'posting' && posting.isComposerClosed
      ? phaseKey(posting)
      : null;
  const [heardAfter, setHeardAfter] = useState<string | null>(null);
  useEffect(() => {
    if (closedKey === null) {
      return undefined;
    }
    const frame = requestAnimationFrame(() => setHeardAfter(closedKey));
    return () => cancelAnimationFrame(frame);
  }, [closedKey]);
  const canSpeak =
    posting !== null &&
    (posting.phase !== 'posting' ||
      Platform.OS !== 'android' ||
      heardAfter === phaseKey(posting));
  const ready =
    posting !== null &&
    canSpeak &&
    (!system || onCard || settled === phaseKey(posting));
  const words = posting && ready ? POSTING_WORDS[posting.phase] : undefined;
  // The screen reader speaks each phase once it is ready, in the bar or on the card (never at mount; not again for the
  // same words, so a phase that moves to the card is not spoken twice). "Your post is shared" is assertive on iOS and
  // Android: it is said while it is on screen, on every post, not after whatever the screen reader is reading when it
  // appears. "Posting…" is queued.
  const priority = posting?.phase === 'posted' ? 'assertive' : 'polite';
  useAnnounceOnChange(words, {priority});

  const render = useCallback(
    (placement: DockedBarPlacement) => (
      <PostingContent
        placement={placement}
        onView={onView}
        onLaidOut={onLaidOut}
      />
    ),
    [onView, onLaidOut],
  );
  const bar = useDockedBar({
    label: STRINGS.postingLabel,
    render,
    isHidden: posting === null || onCard,
    ...(system ? {onOverflowChange} : null),
    testID: 'social-posting-bar',
  });
  // Whatever the docked bar renders beside the tabs stays, with the card after it.
  const docked: {tabOptions: object; element?: React.ReactNode} = bar;
  const own = onCard ? <PostingCard onView={onView} /> : null;
  return {
    tabOptions: docked.tabOptions,
    element:
      docked.element !== undefined ? (
        <>
          {docked.element}
          {own}
        </>
      ) : (
        own
      ),
  };
}
