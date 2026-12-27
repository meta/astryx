// Copyright (c) Meta Platforms, Inc. and affiliates.

// Outline styles (rn-library.md section 4; proposal B §2.2). The only Outline file with visual values. Track: a
// 2 dp rule on the start edge in `color.border`; the active indicator: the same width in `color.iconPrimary`
// (`radius.full`), sliding to the active entry with useMotion() (instant under Reduce Motion). Core sets the track
// beside the list with `space.s0_5` between them; here the track sits inside the list, so the list's start padding is
// the rule plus that gap. Entries (core `link`): body words in normal weight, `textSecondary`, rounded by
// `radius.element`, `space.s0_5` apart; the active entry `textPrimary` in semibold. Density: default `space.s2` block
// padding, compact `space.s1`; `space.s2` inline end padding. Indent per depth below the shallowest heading: core's
// level steps `space.s3`, `s7`, `s11`, then `s12`.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';
import type {OutlineCoreProps} from './Outline.contract';

export type OutlineDensity = NonNullable<OutlineCoreProps['density']>;

/** Track and indicator width: core Outline `track`/`dividerLine`/`indicator` `width: '2px'` (a literal, not a token). */
export const OUTLINE_RULE_WIDTH = 2;

export const useOutlineStyles = createStyles(a => {
  const {color: c, space} = a.tokens;
  const indents = [
    space.s3,
    space.s7,
    space.s11,
    space.s12,
    space.s12,
    space.s12,
  ];
  return {
    root: {alignSelf: 'stretch'},
    list: {
      position: 'relative',
      gap: space.s0_5,
      paddingStart: OUTLINE_RULE_WIDTH + space.s0_5,
    },
    track: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      width: OUTLINE_RULE_WIDTH,
      backgroundColor: c.border,
      borderRadius: a.tokens.radius.full,
    },
    /**
     * The active indicator: the rule's width in the primary icon colour, fully rounded. NativeCapsule draws it from these
     * values (round caps and a scaled middle, on the native driver); its box keeps the placement.
     */
    indicator: {
      position: 'absolute',
      start: 0,
      width: OUTLINE_RULE_WIDTH,
      backgroundColor: c.iconPrimary,
      borderRadius: a.tokens.radius.full,
    },
    item: {
      paddingEnd: space.s2,
      justifyContent: 'center',
      borderRadius: a.tokens.radius.element,
    },
    density: {
      default: {paddingVertical: space.s2},
      compact: {paddingVertical: space.s1},
    } satisfies Record<OutlineDensity, ViewStyle>,
    /** Inline start padding per depth below the shallowest heading (core `indentStyles` level1–level4). */
    depth: Object.fromEntries(
      indents.map((indent, depth) => [String(depth), {paddingStart: indent}]),
    ) as Record<string, ViewStyle>,
    words: {
      ...textStyle(a, 'body'),
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.normal,
      ),
      color: c.textSecondary,
    } satisfies TextStyle,
    activeWords: {
      color: c.textPrimary,
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.semibold,
      ),
    } satisfies TextStyle,
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
