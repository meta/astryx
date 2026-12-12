// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MoreMenu — an overflow menu behind an icon-only "more" button (core MoreMenu).
 * @input items, label, variant, size, icon, isDisabled, placement, alignment, presentation, onOpenChange; surface ("glass", as IconButton), title (the menu's visible title, UIMenu's `title`); id/isHidden
 * @output An icon-only trigger (role button named by `label`, expanded state; a long press shows `label` as its
 *   tooltip) and DropdownMenu's menu for `items`
 * @position Row ends, card headers, toolbars, OverflowList's indicator
 * RN/system control: none fits (see DropdownMenu): DropdownMenu's own body with an
 *   icon-only trigger drawn from IconButton's square tables; B03 IconButton itself exposes no ref or expanded state.
 * Defaults: `label` is core's English default read from the generated contract; `icon` the theme's `moreHorizontal`.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {MenuButtonRoot} from '../DropdownMenu/internal/MenuButtonRoot';
import {renderOptions} from '../DropdownMenu/internal/options';
import {MORE_MENU_CONTRACT, type MoreMenuCoreProps} from './MoreMenu.contract';
import {MORE_MENU_ICON} from './MoreMenu.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type MoreMenuProps = MoreMenuCoreProps & RNBaseProps;

const DEFAULT_LABEL = String(MORE_MENU_CONTRACT.core.label?.default ?? '');

export function MoreMenu({
  items,
  title,
  label = DEFAULT_LABEL,
  variant = 'ghost',
  size = 'md',
  icon = MORE_MENU_ICON,
  isDisabled = false,
  placement = 'below',
  alignment = 'start',
  presentation = 'auto',
  onOpenChange,
  surface = 'default',
  id,
  isHidden,
}: MoreMenuProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('MoreMenu', inspectBase, variant, size);
  return (
    <MenuButtonRoot
      trigger={{
        component: 'MoreMenu',
        label,
        variant,
        size,
        icon,
        isIconOnly: true,
        hasChevron: false,
        isDisabled,
        tooltip: label,
        isGlass: surface === 'glass',
      }}
      title={label}
      byline={title}
      presentation={presentation}
      placement={placement}
      alignment={alignment}
      isOpen={undefined}
      onOpenChange={onOpenChange}
      base={inspectBase}>
      {renderOptions(items, undefined, label)}
    </MenuButtonRoot>
  );
}
