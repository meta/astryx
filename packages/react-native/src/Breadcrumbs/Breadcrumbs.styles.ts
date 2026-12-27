// Copyright (c) Meta Platforms, Inc. and affiliates.

// Breadcrumbs styles (rn-library.md section 4). The trail row, the separator and the overflow menu slot. Spacing is core's:
// `space.s1` between steps (the list gap) and between a step's separator and words (the item gap).
import type {SlotSize} from '../internal/size';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

/** Icon separators and step icons draw at the small slot size (core passes `size="sm"` Icons). */
export const BREADCRUMB_ICON_SLOT: SlotSize = 'sm';
/** The overflow menu's trigger size per variant (core: supporting → sm). */
export const BREADCRUMB_MENU_SIZE = {default: 'sm', supporting: 'sm'} as const;

export const useBreadcrumbsStyles = createStyles(a => ({
  /** One line; steps keep their natural width and the overflow folds middle steps into a menu. */
  root: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    alignSelf: 'stretch',
    overflow: 'hidden',
    gap: a.tokens.space.s1,
  },
  separator: {
    default: {...textStyle(a, 'body'), color: a.tokens.color.textSecondary},
    supporting: {
      ...textStyle(a, 'supporting'),
      color: a.tokens.color.textSecondary,
    },
  },
  /** Core's separator: `space.s1` block padding; the steps' `space.s1` gaps space it from the words on both sides. */
  separatorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: a.tokens.space.s1,
  },
  separatorInk: {color: a.tokens.color.textSecondary},
  /** The built-in slash mirrors under RTL (core). */
  mirrored: {transform: [{scaleX: -1}]},
  /** The folded steps' menu: a step of its own (separator · trigger), spaced as one (core: the item's `space.s1` gap). */
  overflow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: a.tokens.space.s1,
  },
}));
