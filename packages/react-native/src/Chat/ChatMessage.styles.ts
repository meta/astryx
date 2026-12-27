// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatMessage styles (rn-library.md section 4; proposal B §2.2). A row of avatar and body; the gap between them by
// density s1_5/s2/s3 (core `rootGap*`); name, children and metadata s1 apart (core's name and metadata margins), and the
// children s0_5/s1/s1_5 apart by density (core `childrenGap*`) inside their own full-width column. User messages mirror the row (row-reverse
// on logical edges), system messages centre the body. Name/metadata are supporting words in the secondary colour.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

export const useChatMessageStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    row: {flexDirection: 'row', alignItems: 'flex-start', alignSelf: 'stretch'},
    rowUser: {flexDirection: 'row-reverse'},
    rowSystem: {justifyContent: 'center'},
    gap: {
      compact: {gap: space.s1_5},
      balanced: {gap: space.s2},
      spacious: {gap: space.s3},
    },
    avatar: {flexShrink: 0},
    /**
     * The body starts at its content's width and then grows into, or shrinks to, the row's width beside the avatar. In
     * a bounded row its width is the row's share whatever the bubble measures, so the bubble's cap (a share of this
     * column's measured width) cannot feed back into it (visual audit VA-11: bubbles cut at the edge of ChatLayout). In
     * a row with no width of its own (a shrink-wrapping parent measuring its content) it is the bubble's width, which
     * the cap settles at most at 280 dp. A zero width instead (batch B) left such a row's bubbles with no width at all:
     * the doc stage's ChatMessage conversation drew empty pills.
     */
    body: {flexGrow: 1, flexShrink: 1, minWidth: 0, gap: space.s1},
    bodyStart: {alignItems: 'flex-start'},
    bodyEnd: {alignItems: 'flex-end'},
    bodyCenter: {alignItems: 'center'},
    /** The children's column: full width, aligned like the body, its own density gap. */
    children: {
      compact: {alignSelf: 'stretch', gap: space.s0_5},
      balanced: {alignSelf: 'stretch', gap: space.s1},
      spacious: {alignSelf: 'stretch', gap: space.s1_5},
    },
    name: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.semibold,
      color: color.textSecondary,
    },
    words: {...textStyle(a, 'body'), color: color.textPrimary},
    // Core ChatMessageMetadata `meta`: supporting size in `font-weight-normal`.
    meta: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.normal,
      color: color.textSecondary,
    },
  };
});
