// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Chat demo's styles and geometry, all from tokens (`createStyles`). Named factors with no token
 * behind them are listed here with their reason; the gap file records the ones a library component should own.
 */
import type {ColorValue} from 'react-native';
import type {Astryx} from '@astryxdesign/react-native';
import {MIN_TOUCH_TARGET} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {scaledLineHeight, textStyle} from '@astryxdesign/react-native/theme';
import {toneColors} from '../../styles';
import type {Tone} from './data';

/**
 * A bubble's widest: three quarters of the message column, as Messages lays bubbles out (M3: at core
 * ChatMessageBubble's 80% the outgoing bubbles with their tails ran into the trailing edge). A layout bound (the bubble
 * wraps its words inside it), not a cap on what it holds.
 */
export const BUBBLE_MAX_WIDTH = '75%';

/** The tone's avatar fill and initials colour (a token colour family). */
export function toneOf(
  a: Astryx,
  tone: Tone,
): {fill: ColorValue; mark: ColorValue} {
  return toneColors(a, tone);
}

/** Gesture geometry: the touch slop that decides a drag's axis, and the travel each drag reveals. */
export function chatGestureMetrics(a: Astryx): {
  slop: number;
  timeColumn: number;
  replyThreshold: number;
  replyMax: number;
} {
  const {space} = a.tokens;
  return {
    slop: space.s2,
    // The time column grows with the text size: about six supporting-size characters ("10:42 PM") plus a gutter.
    timeColumn:
      Math.round(a.scaled(textStyle(a, 'supporting').fontSize! * 5.5)) +
      space.s3,
    replyThreshold: MIN_TOUCH_TARGET + space.s2,
    replyMax: MIN_TOUCH_TARGET + space.s8,
  };
}

/** Avatar sides by name: list rows use `lg`, thread gutters `sm`, the details header `xl`. */
export function avatarSide(
  a: Astryx,
  size: 'xs' | 'sm' | 'md' | 'lg' | 'xl',
): number {
  const {size: s, space} = a.tokens;
  switch (size) {
    case 'xs':
      return s.elementSm - space.s2;
    case 'sm':
      return s.elementSm;
    case 'md':
      return s.elementLg;
    case 'lg':
      return s.elementLg + space.s4;
    case 'xl':
      return (s.elementLg + space.s4) * 2;
  }
}

export const useChatStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius, size} = a.tokens;
  const supporting = textStyle(a, 'supporting');
  return {
    fill: {flex: 1},
    screen: {flex: 1, backgroundColor: c.backgroundBody},
    // Conversations
    listContent: {paddingBottom: space.s10},
    sectionLabel: {
      paddingHorizontal: space.s4,
      paddingTop: space.s4,
      paddingBottom: space.s1,
    },
    rowClip: {overflow: 'hidden', backgroundColor: c.backgroundBody},
    rowStart: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    unreadSlot: {width: space.s3, alignItems: 'center'},
    unreadDot: {
      width: space.s2 + space.s0_5,
      height: space.s2 + space.s0_5,
      borderRadius: radius.full,
      backgroundColor: c.accent,
    },
    rowEnd: {alignItems: 'flex-end', gap: space.s1},
    /** The time line: a row aligned on the baseline, so the time shares the name's (body text) baseline. */
    rowEndTime: {flexDirection: 'row', alignItems: 'baseline'},
    rowEndLine: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    emptyWrap: {paddingHorizontal: space.s4, paddingTop: space.s10},
    // Thread
    threadFrame: {flex: 1, overflow: 'hidden'},
    rowFrame: {position: 'relative'},
    timeColumn: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      end: space.s0,
      justifyContent: 'flex-end',
      paddingBottom: space.s2,
    },
    avatarGutter: {width: avatarSide(a, 'sm')},
    bubbleStack: {position: 'relative'},
    replyGlyph: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      justifyContent: 'center',
      alignItems: 'center',
      width: MIN_TOUCH_TARGET,
    },
    replyGlyphCircle: {
      width: size.elementMd,
      height: size.elementMd,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.backgroundMuted,
    },
    replyGlyphCircleArmed: {backgroundColor: c.accentMuted},
    // The drawer lays its items out in a wrapping row (core: chips and thumbnails side by side), so the quote takes the
    // whole line itself; without a width it sized to its content and its flex: 1 words got none on Yoga (iOS drew the
    // quote empty: only the bar and the close button) and all of them on the web (a long quote ran off the screen).
    quote: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s2,
    },
    quoteText: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0},
    replyContext: {paddingHorizontal: space.s3, paddingBottom: space.s1},
    replyContextLine: {
      borderStartWidth: size.borderWidth * 2,
      borderStartColor: a.border(),
      paddingStart: space.s2,
    },
    drawerRow: {flexDirection: 'row', flexWrap: 'wrap', gap: space.s2},
    drawerThumb: {
      width: size.elementLg + space.s6,
      borderRadius: radius.inner,
      overflow: 'hidden',
    },
    drawerThumbFrame: {position: 'relative'},
    drawerRemove: {position: 'absolute', top: -space.s2, end: -space.s2},
    morph: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
      alignItems: 'center',
      justifyContent: 'center',
    },
    morphLayer: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    receipt: {...supporting, color: c.textSecondary},
    timeText: {...supporting, color: c.textSecondary},
    timeInline: {paddingTop: space.s1},
    // Attachment sheet
    sheetBody: {gap: space.s4, paddingBottom: space.s4},
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.s2,
    },
    photoGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: space.s1},
    photoCell: {
      borderRadius: radius.inner,
      overflow: 'hidden',
      position: 'relative',
    },
    photoCheck: {
      position: 'absolute',
      top: space.s1,
      end: space.s1,
      width: size.elementSm - space.s1,
      height: size.elementSm - space.s1,
      borderRadius: radius.full,
      backgroundColor: c.accent,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: size.borderWidth * 2,
      borderColor: c.backgroundSurface,
    },
    photoSelected: {borderWidth: size.borderWidth * 3, borderColor: c.accent},
    // Details
    detailsContent: {
      paddingHorizontal: space.s4,
      paddingBottom: space.s10,
      gap: space.s6,
    },
    detailsHeader: {alignItems: 'center', gap: space.s2, paddingTop: space.s4},
    groupCard: {
      backgroundColor: c.backgroundCard,
      borderRadius: radius.container,
      overflow: 'hidden',
      borderWidth: size.borderWidth,
      borderColor: a.border(),
    },
    groupLabel: {paddingHorizontal: space.s1, paddingBottom: space.s2},
    // New message sheet
    sheetFrame: {flex: 1, backgroundColor: c.backgroundSurface},
    toField: {paddingHorizontal: space.s4, paddingBottom: space.s2},
    suggestions: {paddingHorizontal: space.s2},
    typingRow: {flexDirection: 'row', alignItems: 'flex-end', gap: space.s2},
    typingWords: {paddingStart: space.s4, paddingTop: space.s1},
    dividerTime: {lineHeight: scaledLineHeight(a, 'supporting')},
  };
});
