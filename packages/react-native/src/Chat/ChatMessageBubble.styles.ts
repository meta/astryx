// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatMessageBubble styles (rn-library.md section 4; proposal B §2.2). Both senders paint `color.neutral` with
// primary words (the neutral theme's chat bubble; y2k paints its own neutral); `radius.chat`, `radius.container` in
// compact; grouped bubbles reduce the sender-side corners to `radius.inner`. Padding by density (core): vertical s3/s3/s4,
// inline s4/s4/s5. Name and metadata sit in the
// same inline padding so they align with the bubble text.
// Library additions (gap wave 2): `tone` accent paints `color.accent` with `onAccent` words; `hasTail` draws a right
// triangle `space.s2` on a side in the bubble's fill just outside its bottom sender-side corner (logical start/end, so it
// follows right-to-left), and squares that corner of the bubble so the two meet.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** core's default width cap: max(80%, 280px) of the message column (ChatMessage measures the column). */
export const CHAT_BUBBLE_MAX_FRACTION = 0.8;
export const CHAT_BUBBLE_MIN_CAP = 280;
/** core's width cap for a bubble in a column `width` dp wide: max(80%, 280px), never wider than the column. */
export function chatBubbleCap(width: number): number {
  return Math.min(
    width,
    Math.max(width * CHAT_BUBBLE_MAX_FRACTION, CHAT_BUBBLE_MIN_CAP),
  );
}

/** Without a ChatMessage (standalone bubble) the cap is the percentage alone. */
export const CHAT_BUBBLE_STANDALONE_MAX = '80%';

export const useChatMessageBubbleStyles = createStyles(a => {
  const {space, radius, color} = a.tokens;
  const corner = radius.inner;
  return {
    column: {gap: space.s1, minWidth: 0},
    alignStart: {alignSelf: 'flex-start', alignItems: 'flex-start'},
    alignEnd: {alignSelf: 'flex-end', alignItems: 'flex-end'},
    alignCenter: {alignSelf: 'center', alignItems: 'center'},
    fill: {alignSelf: 'stretch', width: '100%'},
    standalone: {maxWidth: CHAT_BUBBLE_STANDALONE_MAX},
    bubble: {borderRadius: radius.chat, overflow: 'hidden', maxWidth: '100%'},
    bubbleCompact: {borderRadius: radius.container},
    bubbleFill: {alignSelf: 'stretch'},
    filled: {backgroundColor: color.neutral},
    accent: {backgroundColor: color.accent},
    ghost: {backgroundColor: 'transparent'},
    pad: {
      compact: {paddingVertical: space.s3, paddingHorizontal: space.s4},
      balanced: {paddingVertical: space.s3, paddingHorizontal: space.s4},
      spacious: {paddingVertical: space.s4, paddingHorizontal: space.s5},
    },
    /** Ghost keeps the inline padding (alignment) but drops the vertical padding. */
    ghostPad: {paddingVertical: 0},
    inlinePad: {
      compact: {paddingHorizontal: space.s4},
      balanced: {paddingHorizontal: space.s4},
      spacious: {paddingHorizontal: space.s5},
    },
    /** Sender-side corners per group position; `start` for assistant/system, `end` for user (logical edges). */
    groupStart: {
      first: {borderBottomStartRadius: corner},
      middle: {borderTopStartRadius: corner, borderBottomStartRadius: corner},
      last: {borderTopStartRadius: corner},
    },
    groupEnd: {
      first: {borderBottomEndRadius: corner},
      middle: {borderTopEndRadius: corner, borderBottomEndRadius: corner},
      last: {borderTopEndRadius: corner},
    },
    words: {...textStyle(a, 'body'), color: color.textPrimary},
    accentWords: {...textStyle(a, 'body'), color: color.onAccent},
    tailHost: {position: 'relative', maxWidth: '100%'},
    tailCorner: {
      end: {borderBottomEndRadius: 0},
      start: {borderBottomStartRadius: 0},
    },
    /** A right triangle outside the corner: its right angle at the bubble's bottom edge, its point outward. */
    tail: {
      end: {
        position: 'absolute',
        bottom: 0,
        end: -space.s2,
        width: 0,
        height: 0,
        borderBottomWidth: space.s2,
        borderEndWidth: space.s2,
        borderEndColor: 'transparent',
      },
      start: {
        position: 'absolute',
        bottom: 0,
        start: -space.s2,
        width: 0,
        height: 0,
        borderBottomWidth: space.s2,
        borderStartWidth: space.s2,
        borderStartColor: 'transparent',
      },
    },
    tailNeutral: {
      end: {borderBottomColor: color.neutral},
      start: {borderBottomColor: color.neutral},
    },
    tailAccent: {
      end: {borderBottomColor: color.accent},
      start: {borderBottomColor: color.accent},
    },
    name: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.semibold,
      color: color.textSecondary,
    },
    meta: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.normal,
      color: color.textSecondary,
    },
  };
});
