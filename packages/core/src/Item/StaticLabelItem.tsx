// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file StaticLabelItem.tsx
 * @input Uses React, StyleX, Item, the row styles Item shares
 *   (itemRow.stylex), and the edge-control and label-needed contexts
 * @output Exports StaticLabelItem and StaticLabelItemProps: a row with only a
 *   string label that renders Item's DOM without Item's hooks
 * @position Private to core; used by SelectorOption, tested by
 *   Item.staticLabel.test.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Item/Item.tsx (the DOM this row matches)
 */

import {use, type CSSProperties, type Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Item, type ItemAlign, type ItemDensity, type ItemProps} from './Item';
import {ItemLabelNeededContext} from './ItemLabelContext';
import {ItemTrailingContext} from './ItemTrailingContext';
import {itemDensityStyles, itemRowStyles} from './itemRow.stylex';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {focusWithinOwner} from '../privateAttributes/focusOwner.stylex';

export interface StaticLabelItemProps {
  label: string;
  align?: ItemAlign;
  density?: ItemDensity;
  xstyle?: ItemProps['xstyle'];
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLElement>;
}

/**
 * A row with only a string label and no action. It renders the same DOM as
 * Item, without Item's hooks and context providers, so a long list of these
 * rows mounts in less time. Under an edge control or a label-needed context,
 * it renders Item.
 */
export function StaticLabelItem({
  label,
  align = 'center',
  density = 'balanced',
  xstyle,
  className,
  style,
  ref,
}: StaticLabelItemProps) {
  const edgeControl = use(ItemTrailingContext);
  const isLabelNeeded = use(ItemLabelNeededContext);
  if (edgeControl != null || isLabelNeeded) {
    return (
      <Item
        ref={ref}
        label={label}
        align={align}
        density={density}
        xstyle={xstyle}
        className={className}
        style={style}
      />
    );
  }
  return (
    <div
      ref={ref as Ref<HTMLDivElement>}
      {...mergeProps(
        themeProps('item', {
          density,
          align,
          highlighted: null,
          selected: null,
          disabled: null,
        }),
        stylex.props(
          focusWithinOwner,
          itemRowStyles.root,
          itemDensityStyles[density],
          align === 'start' && itemRowStyles.alignStart,
          align === 'first-line' && itemRowStyles.alignFirstLine,
          xstyle,
        ),
        className,
        style,
      )}>
      <span {...stylex.props(itemRowStyles.content)}>
        <span
          {...stylex.props(
            itemRowStyles.label,
            itemRowStyles.labelSingleTruncate,
          )}>
          {label}
        </span>
      </span>
    </div>
  );
}
