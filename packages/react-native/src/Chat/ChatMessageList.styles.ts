// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatMessageList styles (rn-library.md section 4; proposal B §2.2). The frame fills its owner (flex 1); rows are
// separated by the density's gap step (compact 2, balanced 4, spacious 6 on the space scale; `gap` overrides it); the
// older-messages spinner sits at the top with s3 around it. Rows are padded by density (core `gapCompact/Balanced/Spacious`:
// block s2/s4/s6, inline s3/s4/s6). align="bottom" (the default) bottom-anchors a short thread in the plain FlatList
// (flex-end in its content container); "top" leaves it at the top. The list is transparent for its first frame (an
// opacity on the native animation driver, in the component), until the tail has scrolled to its end.
import {createStyles} from '../styles/createStyles';
import type {SpaceStep} from '../Stack/Stack.styles';

/** core: "Defaults to the selected density". Steps chosen without vendored CSS; captures should compare with core. */
export const CHAT_LIST_DENSITY_GAP: Readonly<
  Record<'compact' | 'balanced' | 'spacious', SpaceStep>
> = {compact: 2, balanced: 4, spacious: 6};
/** dp from the end within which the list counts as "at the latest messages" (scroll button hidden; new rows followed). */
export const CHAT_LIST_LATEST_THRESHOLD = 24;

/** ms between scroll reports (one per frame at 60 Hz). */
export const CHAT_LIST_SCROLL_THROTTLE = 16;

/**
 * The first render region: the newest rows, FlatList's own default batch (`initialNumToRender` 10) — the same first
 * frame the inverted list had, so a mount costs what it did; the rows above arrive in FlatList's usual batches right
 * after (each well under a frame budget), anchored by maintainVisibleContentPosition, and a thread shorter than this is
 * whole at once. Measured with the example app's scaling runner (`run-scaling.sh ios --cases
 * chat-message-list`): a window-sized tail (19–29 rows) cost +45–90 % on first render-complete against the inverted
 * list; one commit with this region is within its budget.
 */
export const CHAT_LIST_INITIAL_TAIL = 10;

/**
 * The row height assumed for rows never laid out, in dp (internal/rowMetrics: FlatList's `getItemLayout` answers from
 * each cell's MEASURED height, this only for rows not rendered yet). The list mounts at its end through
 * `initialScrollIndex`, which needs a `getItemLayout`: without one FlatList lays the first region out with no room above
 * it, then re-windows over stale offsets (the build-56 lab stall: most of the thread rendered in one burst). With
 * `getItemLayout` set, VirtualizedList measures no cell of its own, so the cells report their heights to the list
 * (`CellRendererComponent`): the offsets follow the real layout, and only the never-rendered region is approximate,
 * corrected as rows render above (maintainVisibleContentPosition keeps the visible row in place).
 */
export const CHAT_LIST_ROW_ESTIMATE = 60;

/**
 * FlatList's `windowSize` while the thread is freshly open (until the reader's first drag): 1 — the viewport only, so
 * no rows render above it at rest. Rows filling in above grow the content at the top, and the scroll view's
 * `maintainVisibleContentPosition` compensates one frame late on Fabric: each batch drew one frame ~30 pt low on the
 * device rows of the build-56 follow-up. From the first drag the default window (21) applies and the rows above render
 * as the reader moves, where a late frame rides with the motion.
 */
export const CHAT_LIST_OPEN_WINDOW = 1;

/**
 * The reveal comes with the scroll event that shows the end on screen after the mount's pin (or at once for a thread
 * shorter than the frame); this cap after the first size report is the last resort should no such event come.
 */
export const CHAT_LIST_REVEAL_CAP_MS = 300;

/**
 * A thread that fits shows once UIKit's rest below a system bar is known (the scroll event its adjustment sends, a frame
 * or two after layout), or after this cap where no adjustment applies (no bar; Android).
 */
export const CHAT_LIST_FITS_REVEAL_CAP_MS = 80;

/** A rest offset UIKit set (−adjustedTop) is taken once it has stood this long with no other scroll event (a bounce back sends one every frame). */
export const CHAT_LIST_REST_QUIET_MS = 50;

/** After a frame change, the end is pinned again once the frame's native animation is done: the keyboard event's duration, else this. */
export const CHAT_LIST_FRAME_SETTLE_MS = 250;

/** ms a scroll the list itself starts (a follow to the end) counts as in flight: its scroll events judge nothing. */
export const CHAT_LIST_OWN_SCROLL_MS = 500;
/** `onStartReachedThreshold`: screens of content from the top within which older messages start loading. */
export const CHAT_LIST_START_REACHED_THRESHOLD = 0.5;

export const useChatMessageListStyles = createStyles(a => ({
  frame: {flex: 1, alignSelf: 'stretch'},
  list: {flex: 1},
  content: {},
  pad: {
    compact: {
      paddingVertical: a.tokens.space.s2,
      paddingHorizontal: a.tokens.space.s3,
    },
    balanced: {
      paddingVertical: a.tokens.space.s4,
      paddingHorizontal: a.tokens.space.s4,
    },
    spacious: {
      paddingVertical: a.tokens.space.s6,
      paddingHorizontal: a.tokens.space.s6,
    },
  },
  // The container is given the visible height (the frame less the insets UIKit and an overlaid dock apply) as its minimum
  // once the frame is known, so a short thread rests at the visible bottom, not behind the composer; before that it is
  // its natural height (the list is transparent then), so it only ever grows into place, never shrinks past the rows.
  alignBottomRows: {flexGrow: 0, justifyContent: 'flex-end'},
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: a.tokens.space.s4,
  },
  loading: {alignItems: 'center', paddingVertical: a.tokens.space.s3},
}));

/** A fixed-height stage for the doc-site examples (a FlatList needs a bounded height to scroll). */
export const useChatExampleStageStyles = createStyles(a => ({
  stage: {height: a.scaled(360), alignSelf: 'stretch'},
  tall: {height: a.scaled(520), alignSelf: 'stretch'},
}));
