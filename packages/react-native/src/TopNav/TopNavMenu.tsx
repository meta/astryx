// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavMenu — a bar item that opens a menu of rich destinations (core TopNavMenu).
 * @input label, items (title, description, icon, href), delay, hideDelay; id/isHidden
 * @output A bar item trigger (button, expanded, chevron) and, while open, B12's menu: rows (menuitem, title +
 *   description, icon) in an anchored surface, or a bottom sheet on a compact window
 * @position TopNav `startContent` beside TopNavItems
 * RN/system control: none fits (RN bridges no UIMenu / PopupMenu). Trigger: RN `Pressable`;
 *   menu: B12's DropdownMenu internals.
 * Opening: a press toggles; with a pointer, entering opens after `delay`, leaving trigger and rows closes after
 *   `hideDelay` (not on a compact window). A row opens its href via LinkProvider (rejected: visible, inert) and closes
 *   the menu (and MobileNav's drawer around it).
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {MenuRow} from '../DropdownMenu/internal/MenuRow';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {useNavRenderMode} from './internal/context';
import {MenuHost} from './internal/MenuHost';
import {NavItemFrame} from './internal/NavItemFrame';
import {
  TOP_NAV_MENU_CONTRACT,
  type TopNavMenuCoreProps,
} from './TopNavMenu.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TopNavMenuProps = TopNavMenuCoreProps & RNBaseProps;

const DEFAULT_DELAY = Number(TOP_NAV_MENU_CONTRACT.core.delay?.default ?? 0);
const DEFAULT_HIDE_DELAY = Number(
  TOP_NAV_MENU_CONTRACT.core.hideDelay?.default ?? 0,
);

export function TopNavMenu({
  label,
  items,
  delay = DEFAULT_DELAY,
  hideDelay = DEFAULT_HIDE_DELAY,
  ...base
}: TopNavMenuProps): React.JSX.Element {
  useInspectable('TopNavMenu', base);
  const openURL = useOpenURL();
  const renderMode = useNavRenderMode();
  const isDrawer = renderMode.mode === 'drawer';
  return (
    <MenuHost
      title={label}
      isHidden={base.isHidden === true}
      hover={{delay, hideDelay}}
      testID={base.id}
      wrapperStyle={isDrawer ? 'fill' : 'inline'}
      renderTrigger={({isExpanded, toggle, triggerRef}) => (
        <NavItemFrame
          component="TopNavMenu"
          part="trigger"
          label={label}
          isIconOnly={false}
          isSelected={false}
          isDisabled={false}
          role="button"
          isExpanded={isExpanded}
          isStretched={isDrawer}
          onActivate={toggle}
          base={base}
          pressRef={triggerRef}
        />
      )}>
      {state =>
        items.map((item, index) => (
          <MenuRow
            key={`${index}-${item.title}`}
            part="TopNavMenu"
            label={item.title}
            description={item.description}
            icon={item.icon}
            isDisabled={false}
            base={{}}
            onActivate={() => {
              if (item.href !== undefined && isAcceptedHref(item.href)) {
                openURL(item.href);
              }
              state.close();
              renderMode.closeNav?.();
            }}
          />
        ))
      }
    </MenuHost>
  );
}
TopNavMenu.astryxPart = 'TopNavMenu';
