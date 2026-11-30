// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SelectorOption.tsx
 * @input Uses Item, Icon, and the Selector row layout context
 * @output Exports SelectorOption component for custom option rendering; its
 *   `ref` and DOM props reach the row
 * @position Sub-component; used by Selector and consumers for custom options
 *
 * Composes Item for the shared start content + label + description + end content layout.
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import {renderIconSlot, type IconType} from '../Icon';
import {Item} from '../Item';
import {useSelectorRowLayout} from './SelectorRowLayoutContext';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils';
import {themeProps} from '../utils/themeProps';

const embeddedStyles = stylex.create({
  root: {
    paddingBlock: 0,
    paddingInline: 0,
    borderRadius: 0,
    // The host row lays this out as a flex item, whose automatic minimum
    // size is the full label width. Without the reset a long label runs
    // past a narrow popover and is clipped instead of ellipsizing.
    minWidth: 0,
  },
});

export interface SelectorOptionProps extends Omit<
  BaseProps<HTMLElement>,
  'role' | 'aria-selected' | 'onClick' | 'tabIndex'
> {
  /**
   * Ref to the row element.
   */
  ref?: React.Ref<HTMLElement>;

  /**
   * Icon to display before the label.
   */
  icon?: ReactNode | IconType;

  /**
   * Primary label text.
   */
  label: ReactNode;

  /**
   * Secondary description text: below the label in the stacked layout, on
   * the same line in the inline layout.
   */
  description?: ReactNode;

  /**
   * How the label and description sit together. `stacked` puts the
   * description on its own line below the label; `inline` keeps both on one
   * line, with the description ellipsizing first.
   *
   * In a Selector trigger this is the caller's choice and the trigger sizes
   * itself to it — one line at the size token, two lines exactly one text line
   * taller. As a trigger value inside an `InputGroup` the row height is pinned
   * by the group, so `inline` is forced; options in the list keep this choice.
   *
   * @default 'stacked'
   */
  layout?: 'stacked' | 'inline';

  /**
   * Additional content to render after the label/description.
   */
  endContent?: ReactNode;

  /**
   * StyleX styles created via `stylex.create()`. Merged with the component's
   * base styles inside a single `stylex.props()` call for optimal deduplication.
   *
   * @example
   * ```
   * const overrides = stylex.create({ root: { marginBottom: 8 } });
   * <Component xstyle={overrides.root} />
   * ```
   */
  xstyle?: StyleXStyles;
  /**
   * CSS class name(s) appended to the root element.
   * If you're using StyleX, prefer `xstyle` for optimal style deduplication.
   */
  className?: string;
  /**
   * Inline styles to apply to the root element. Spread after StyleX
   * inline styles, so these values take priority.
   */
  style?: React.CSSProperties;
}

/**
 * A helper component for rendering custom selector options with consistent styling.
 *
 * Use this inside the `renderOption` or `renderValue` function of Selector to
 * create custom option layouts while maintaining design system consistency.
 *
 * @example
 * ```
 * <Selector
 *   label="User"
 *   options={users}
 *   value={value}
 *   onChange={setValue}
 *   renderOption={option => (
 *     <SelectorOption
 *       icon={UserIcon}
 *       label={option.label}
 *       description={option.email}
 *     />
 *   )}
 * />
 * ```
 */
export function SelectorOption({
  icon,
  label,
  description,
  layout,
  endContent,
  xstyle,
  className,
  style,
  ref,
  ...rest
}: SelectorOptionProps) {
  // A height-pinned host (the trigger inside an InputGroup) overrides the
  // caller's choice: the row physically cannot be two lines there.
  const enforcedLayout = useSelectorRowLayout();
  // The Selector option row owns the role, the selected state, the press and
  // the focus. On Item, `onClick` would add a second press target inside the
  // option, and a `tabIndex` a tab stop inside the listbox.
  const {
    role: _role,
    'aria-selected': _selected,
    onClick: _onClick,
    tabIndex: _tabIndex,
    ...domProps
  } = rest as typeof rest & {
    role?: unknown;
    'aria-selected'?: unknown;
    onClick?: unknown;
    tabIndex?: unknown;
  };

  return (
    <Item
      {...domProps}
      ref={ref}
      startContent={
        icon
          ? renderIconSlot(icon, {size: 'sm', color: 'secondary'})
          : undefined
      }
      label={label}
      description={description}
      layout={enforcedLayout === 'inline' ? 'inline' : layout}
      endContent={endContent}
      xstyle={[embeddedStyles.root, xstyle]}
      {...mergeProps(themeProps('selector-option'), {className, style})}
    />
  );
}

SelectorOption.displayName = 'SelectorOption';
