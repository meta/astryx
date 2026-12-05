// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file itemRow.stylex.ts
 * @input Uses StyleX and the spacing, radius, color and type scale tokens
 * @output Exports itemRowStyles and itemDensityStyles: the row, alignment,
 *   content and label styles that Item and StaticLabelItem share
 * @position Private styles of the Item folder; imported by Item.tsx and
 *   StaticLabelItem.tsx
 */

import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  radiusVars,
  spacingVars,
  typeScaleVars,
} from '../theme/tokens.stylex';

export const itemRowStyles = stylex.create({
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-2'],
    // The inline inset is published as --_item-inset-inline and the padding
    // derives from it, so consumers that need to compensate for the inset
    // (List's edge treatments) read the var instead of mirroring the values.
    // Themes that set paddingInline on `item` also feed this var via the
    // derived var registry, keeping padding and compensation in sync.
    '--_item-inset-inline': spacingVars['--spacing-2'],
    paddingInline: 'var(--_item-inset-inline)',
    // Room after a list marker for a control the row's neighbours put there.
    // Every row resets it, so a nested row never takes its parent's room.
    '--_item-marker-room': '0px',
    position: 'relative',
    boxSizing: 'border-box',
    textAlign: 'start',
    borderRadius: radiusVars['--radius-element'],
  },
  alignStart: {
    alignItems: 'flex-start',
  },
  // `first-line`: the row aligns its children on their first baselines. The
  // label's first baseline is its first line's; each slot gets the same
  // baseline from its strut (Item's firstLineSlot), which the slot centers
  // against its content. So each slot's center lands on the first line's
  // center for any slot height, and a taller slot pushes the text down instead
  // of leaving the row. Pure CSS: no measurement.
  alignFirstLine: {
    alignItems: 'baseline',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
    textAlign: 'start',
  },
  label: {
    // Falls back to the primary text token; a parent (e.g. a destructive menu
    // item) can recolor the label by setting --_item-label-color.
    color: `var(--_item-label-color, ${colorVars['--color-text-primary']})`,
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
  },
  labelSingleTruncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
});

export const itemDensityStyles = stylex.create({
  compact: {
    paddingBlock: spacingVars['--spacing-1'],
  },
  balanced: {
    paddingBlock: spacingVars['--spacing-2'],
  },
  spacious: {
    paddingBlock: spacingVars['--spacing-3'],
    '--_item-inset-inline': spacingVars['--spacing-3'],
  },
});
