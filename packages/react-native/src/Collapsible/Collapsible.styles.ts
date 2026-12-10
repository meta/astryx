// Copyright (c) Meta Platforms, Inc. and affiliates.

// Collapsible styles (rn-library.md section 4; proposal B §2.2). The only Collapsible-family file with visual values.
// Trigger (core Collapsible `trigger`): a row of `large` words in semibold (`textPrimary`, `textDisabled` when disabled)
// and the chevron Icon at `sm` in `iconSecondary` (`iconDisabled`); the label fills the row, so an end chevron sits
// against it with no gap and a start chevron keeps `space.s2` after itself (core `chevronStart`); no radius of its own
// (core's trigger is square). Content starts `space.s1` under the trigger (core `content`). Density (core: block padding
// of trigger and content on a group's items): compact `space.s1`, balanced `space.s2`, spacious `space.s3`; no
// density = core's unpadded look. Group dividers: the theme border width in
// `a.border()` above every item but the first. Rotation of the chevron: an end chevron turns from down to up (180°),
// a start chevron from inward to down (90°, mirrored under RTL); duration from useMotion().
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';
import type {CollapsibleDensity} from './internal/group';

export const CHEVRON_TURN = {
  end: '180deg',
  start: '90deg',
  startRTL: '-90deg',
} as const;

export const useCollapsibleStyles = createStyles(a => {
  const {space, color: c} = a.tokens;
  return {
    root: {alignSelf: 'stretch'},
    trigger: {flexDirection: 'row', alignItems: 'center'},
    triggerStart: {},
    triggerContent: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    words: {
      ...textStyle(a, 'large'),
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.semibold,
      ),
      color: c.textPrimary,
    } satisfies TextStyle,
    wordsDisabled: {color: c.textDisabled},
    chevron: {flexShrink: 0},
    chevronStart: {marginEnd: space.s2},
    triggerDensity: {
      compact: {paddingVertical: space.s1},
      balanced: {paddingVertical: space.s2},
      spacious: {paddingVertical: space.s3},
    } satisfies Record<CollapsibleDensity, ViewStyle>,
    contentDensity: {
      compact: {paddingBottom: space.s1},
      balanced: {paddingBottom: space.s2},
      spacious: {paddingBottom: space.s3},
    } satisfies Record<CollapsibleDensity, ViewStyle>,
    content: {paddingTop: space.s1},
    hidden: {display: 'none'},
    divider: {
      borderTopWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    },
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
