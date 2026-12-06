// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectorStaticLabelRow.tsx
 * @input Uses StyleX, the theme tokens, themeProps, mergeProps and the
 *   focus-within owner
 * @output Exports SelectorStaticLabelRow and its props: an option row with
 *   only a string label, in the DOM and styles that Item renders for it
 * @position Private to Selector; used by SelectorOption, tested by
 *   SelectorStaticLabelRow.test.tsx and SelectorOption.test.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Item/Item.tsx (the row's DOM and its default styles)
 */

import type {CSSProperties, Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import {
  colorVars,
  radiusVars,
  spacingVars,
  typeScaleVars,
} from '../theme/tokens.stylex';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {focusWithinOwner} from '../privateAttributes/focusOwner.stylex';

// Item's root, balanced density, content and label styles, declaration for
// declaration. The same declarations make the same classes, so
// SelectorStaticLabelRow.test.tsx fails when they drift from Item's.
const styles = stylex.create({
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-2'],
    '--_item-inset-inline': spacingVars['--spacing-2'],
    paddingInline: 'var(--_item-inset-inline)',
    '--_item-marker-room': '0px',
    position: 'relative',
    boxSizing: 'border-box',
    textAlign: 'start',
    borderRadius: radiusVars['--radius-element'],
  },
  balanced: {
    paddingBlock: spacingVars['--spacing-2'],
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
    textAlign: 'start',
  },
  label: {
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

export interface SelectorStaticLabelRowProps {
  label: string;
  xstyle?: StyleXStyles;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLElement>;
}

/**
 * An option row with only a string label. It renders the DOM that Item
 * renders for the same label, without Item's hooks and context providers.
 */
export function SelectorStaticLabelRow({
  label,
  xstyle,
  className,
  style,
  ref,
}: SelectorStaticLabelRowProps) {
  return (
    <div
      ref={ref as Ref<HTMLDivElement>}
      {...mergeProps(
        themeProps('item', {
          density: 'balanced',
          align: 'center',
          highlighted: null,
          selected: null,
          disabled: null,
        }),
        stylex.props(focusWithinOwner, styles.root, styles.balanced, xstyle),
        className,
        style,
      )}>
      <span {...stylex.props(styles.content)}>
        <span {...stylex.props(styles.label, styles.labelSingleTruncate)}>
          {label}
        </span>
      </span>
    </div>
  );
}
