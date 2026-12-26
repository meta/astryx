// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SelectorOption.tsx
 * @input Uses Item, Icon, the Selector row layout context, and the static
 *   label row (SelectorStaticLabelRow) for a label-only option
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
import {SelectorStaticLabelRow} from './SelectorStaticLabelRow';
import {useSelectorRowLayout} from './SelectorRowLayoutContext';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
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

/**
 * Props the Selector option row or the listbox owns. The option row owns the
 * role and the selected, disabled, and current state. The listbox owns focus.
 * On Item, `onClick` adds a second press target inside the option.
 */
type OwnedRowProps =
  | 'role'
  | 'aria-selected'
  | 'aria-disabled'
  | 'aria-current'
  | 'tabIndex'
  | 'onClick';

const OWNED_ROW_PROPS: ReadonlySet<string> = new Set<OwnedRowProps>([
  'role',
  'aria-selected',
  'aria-disabled',
  'aria-current',
  'tabIndex',
  'onClick',
]);

/**
 * The props `BaseProps` keeps that are not ARIA, data, event, or styling
 * props. The record lists each one, so a key that `BaseProps` gains fails to
 * compile until it is listed here.
 */
type GlobalAttribute = Exclude<
  keyof Omit<BaseProps<HTMLElement>, OwnedRowProps>,
  | `aria-${string}`
  | `data-${string}`
  | `on${string}`
  | 'className'
  | 'style'
  | 'xstyle'
>;

const GLOBAL_ATTRIBUTE_NAMES = {
  id: true,
  dir: true,
  draggable: true,
  hidden: true,
  inert: true,
  part: true,
} satisfies Record<GlobalAttribute, true>;

const GLOBAL_ATTRIBUTES: ReadonlySet<string> = new Set(
  Object.keys(GLOBAL_ATTRIBUTE_NAMES),
);

/**
 * The caller props that reach the row: global attributes, ARIA, data, and
 * event props, without the owned ones. A JavaScript caller can pass any prop.
 * Item props such as `href` or `isSelected` would add a link or a state
 * inside the option, so the row takes only DOM attribute names.
 */
function rowDomProps(props: Record<string, unknown>): Record<string, unknown> {
  const rowProps: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(props)) {
    const isDomName =
      GLOBAL_ATTRIBUTES.has(name) ||
      name.startsWith('aria-') ||
      name.startsWith('data-') ||
      /^on[A-Z]/.test(name);
    if (isDomName && !OWNED_ROW_PROPS.has(name)) {
      rowProps[name] = value;
    }
  }
  return rowProps;
}

export interface SelectorOptionProps extends Omit<
  BaseProps<HTMLElement>,
  OwnedRowProps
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
  const domProps = rowDomProps(rest);

  // A label-only row skips Item's hooks, so a long list mounts faster.
  if (
    typeof label === 'string' &&
    icon == null &&
    description == null &&
    endContent == null &&
    Object.keys(domProps).length === 0
  ) {
    const merged = mergeProps(themeProps('selector-option'), {
      className,
      style,
    });
    return (
      <SelectorStaticLabelRow
        ref={ref}
        label={label}
        xstyle={[embeddedStyles.root, xstyle]}
        className={merged.className}
        style={merged.style}
      />
    );
  }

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
