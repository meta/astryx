// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenu — an action menu hanging off a trigger button (core DropdownMenu).
 * @input button or renderTrigger (a caller-drawn control: {onClick, isExpanded, isDisabled, accessibilityState,
 *   accessibilityHint}), items
 *   (data mode) or children (compound mode), presentation, isMenuOpen, onOpenChange, menuMaxHeight, header, footer,
 *   placement, alignment, onClick, hasChevron, triggerLook, isDisabled, title (the menu's visible title,
 *   UIMenu's `title` on iOS, a header line when drawn); id/isHidden
 * @output A trigger (role button with the expanded state, B03 Button's look, trailing chevron) and, while open, the
 *   menu: an anchored surface in the nearest LayerProvider (in place without one), or a modal BottomSheet with
 *   spacious touch rows (`bottom-sheet`, or `adaptive` on a compact screen)
 * @position Anywhere an action set hangs off a control
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: none fits. RN core bridges no popup menu (iOS UIMenu / Android PopupMenu) and ActionSheetIOS
 *   cannot carry the theme, sections, checkable rows or header/footer content; so the trigger is a Pressable with
 *   Button's look, the anchored menu B09's floating surface and the touch menu B09's BottomSheet.
 * Title look (`triggerLook`): `title` / `large-title`
 *   draw the trigger as a screen title with a chevron (UIKit's navigation-bar title menu); the navigation tier's
 *   `astryxTitleMenuOptions` puts it in a native stack's title.
 * Composition: `items` are drawn as the compound parts, so both modes render the same rows; rows
 *   read MenuContext. Base props land on the trigger; the menu's role="menu" view is `<id>-menu`.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {checkSlotChildren} from '../internal/composition';
import {useStrings} from '../i18n/strings';
import type {DropdownMenuCoreProps} from './DropdownMenu.contract';
import {MenuButtonRoot} from './internal/MenuButtonRoot';
import {renderOptions} from './internal/options';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {warnIfNameHidesVisibleWords} from '../internal/accessibleNameOverride';

export type DropdownMenuProps = DropdownMenuCoreProps & RNBaseProps;

const DROPDOWN_MENU_PARTS = [
  'DropdownMenuItem',
  'DropdownMenuCheckboxItem',
  'DropdownMenuRadioGroup',
  'DropdownMenuGroup',
  'DropdownMenuDivider',
  'DropdownMenuSubMenu',
] as const;

export function DropdownMenu({
  button,
  renderTrigger,
  isDisabled,
  items,
  title,
  presentation = 'auto',
  isMenuOpen,
  onOpenChange,
  menuMaxHeight,
  header,
  footer,
  placement = 'below',
  alignment = 'start',
  onClick: onClickProp,
  onPress,
  hasChevron = true,
  triggerLook = 'button',
  children,
  id,
  isHidden,
}: DropdownMenuProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('DropdownMenu', inspectBase);
  const onClick = pressHandler(onPress, onClickProp);
  const strings = useStrings();
  checkSlotChildren('DropdownMenu', 'children', children, DROPDOWN_MENU_PARTS);
  // Core default `{label: 'Menu'}`: the catalog's localized word.
  const label = button?.label ?? strings.menu;
  const rows =
    items.length > 0 ? renderOptions(items, undefined, label) : children;
  warnIfNameHidesVisibleWords(
    'DropdownMenu',
    button?.accessibilityLabel,
    label,
  );
  return (
    <MenuButtonRoot
      trigger={{
        component: 'DropdownMenu',
        label,
        variant: button?.variant ?? 'secondary',
        size: button?.size ?? 'md',
        icon: button?.icon,
        // Icon-only only with an icon to draw: the label stays the accessibility name and tooltip.
        isIconOnly: button?.isIconOnly === true && button.icon !== undefined,
        isGlass:
          button?.isIconOnly === true &&
          button.icon !== undefined &&
          button.surface === 'glass',
        hasChevron,
        isDisabled: isDisabled ?? button?.isDisabled ?? false,
        isLoading: button?.isLoading,
        tooltip:
          button?.tooltip ??
          (button?.isIconOnly === true && button.icon !== undefined
            ? label
            : undefined),
        // The app's spoken name and hint (React Native's names, as Button takes them): "Library, places" for a title menu.
        spokenLabel: button?.accessibilityLabel,
        spokenHint: button?.accessibilityHint,
        look:
          triggerLook === 'title'
            ? 'title-inline'
            : triggerLook === 'large-title'
              ? 'title-large'
              : 'button',
      }}
      title={label}
      byline={title}
      presentation={presentation}
      placement={placement}
      alignment={alignment}
      isOpen={isMenuOpen}
      onOpenChange={onOpenChange}
      menuMaxHeight={menuMaxHeight}
      header={header}
      footer={footer}
      onClick={onClick}
      renderTrigger={renderTrigger}
      base={inspectBase}>
      {rows}
    </MenuButtonRoot>
  );
}
