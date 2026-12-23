// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavItem — a destination in the bar (core TopNavItem).
 * @input label, href, isSelected, isDisabled, isIconOnly, icon, children (custom content instead of the words); id/isHidden
 * @output One bar item: role link (named by label, selected / disabled state), its words or icon, a selected fill
 * @position TopNav `startContent` (or `children`), `endContent`; also MobileNav's drawer, where it fills the row
 * RN/system control: React Native `Pressable` (why no system bar item or B06 Link fits).
 * Navigation: a press opens `href` through the app's opener (LinkProvider / useOpenURL). A destination the shared rule
 *   rejects (javascript:, vbscript:, data:text/html) is drawn without a link role and opens nothing; a disabled item
 *   opens nothing and says it is disabled (core drops its href). Selected = core's aria-current="page": the selected
 *   state and fill (RN has no "current page" state).
 * isIconOnly: label names the item and the words are hidden; it needs `icon` (core requires one).
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {useNavRenderMode} from './internal/context';
import {NavItemFrame} from './internal/NavItemFrame';
import type {TopNavItemCoreProps} from './TopNavItem.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TopNavItemProps = TopNavItemCoreProps & RNBaseProps;

export function TopNavItem({
  label,
  href,
  isSelected = false,
  isDisabled = false,
  isIconOnly = false,
  icon,
  children,
  ...base
}: TopNavItemProps): React.JSX.Element {
  useInspectable('TopNavItem', base);
  const openURL = useOpenURL();
  const renderMode = useNavRenderMode();
  const accepted = href !== undefined && isAcceptedHref(href);
  return (
    <NavItemFrame
      component="TopNavItem"
      label={label}
      icon={icon}
      isIconOnly={isIconOnly && icon !== undefined}
      isSelected={isSelected}
      isDisabled={isDisabled}
      role={accepted ? 'link' : 'text'}
      isStretched={renderMode.mode === 'drawer'}
      base={base}
      onActivate={() => {
        if (!accepted) {
          return;
        }
        openURL(href);
        renderMode.closeNav?.();
      }}>
      {children}
    </NavItemFrame>
  );
}
TopNavItem.astryxPart = 'TopNavItem';
