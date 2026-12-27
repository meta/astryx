// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuSubMenu — a menu row that reveals its own rows (core DropdownMenuSubMenu; a data entry with `items`).
 * @input label, icon, description, children, isDisabled, hasSpinner, onOpenChange, presentation, header, footer;
 *   id/isHidden
 * @output A trigger row (role menuitem, expanded state, trailing chevron or spinner) and, when opened, its rows:
 *   drilled in (they replace the menu's rows in the same box, led by a "Back to <parent>" row) or in a flyout beside
 *   the row
 * @position Inside DropdownMenu, ContextMenu, DropdownMenuGroup or another DropdownMenuSubMenu
 * RN/system control: React Native `Pressable` for the row. The flyout is B09's floating surface in
 *   the LayerProvider, placed at the row's logical end (B04 placement: flips and clamps inside the safe area).
 * Presentation: 'drill-in' drills in; 'adaptive' drills in, because a React Native menu is opened by touch (core
 *   drills in when a finger opened the menu; a mouse or trackpad is not told apart); 'flyout' flies out from an
 *   anchored menu inside a LayerProvider, and drills in inside a bottom sheet (core) or without a LayerProvider.
 * Focus: a drilled-in view focuses its Back row; a flyout its first enabled row; on close, focus returns to this row.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useAccessibilityFocusReturn} from '../internal/a11y';
import {useLayerContext} from '../Layer/internal/context';
import {
  FloatingSurface,
  useAnchor,
  useLayerPresentation,
} from '../Popover/internal/anchored';
import {MenuLayerIdContext, useMenuLayerId} from './internal/menuLayerOwner';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {useAstryx} from '../theme/useAstryx';
import {MENU_METRICS} from './DropdownMenu.styles';
import type {DropdownMenuSubMenuCoreProps} from './DropdownMenuSubMenu.contract';
import {useMenuContext} from './internal/context';
import {MenuRow} from './internal/MenuRow';
import {MenuViews} from './internal/MenuViews';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DropdownMenuSubMenuProps = DropdownMenuSubMenuCoreProps &
  RNBaseProps;

export function DropdownMenuSubMenu({
  label,
  icon,
  description,
  children,
  isDisabled = false,
  hasSpinner = false,
  onOpenChange,
  presentation = 'adaptive',
  header,
  footer,
  ...base
}: DropdownMenuSubMenuProps): React.JSX.Element {
  useInspectable('DropdownMenuSubMenu', base);
  const a = useAstryx();
  const menu = useMenuContext();
  const layer = useLayerContext();
  const key = `astryx-submenu-${React.useId()}`;
  // The flyout carries its menu's id, so the Android menu keys count it as the menu's own layer (menuLayerOwner).
  const menuLayerId = useMenuLayerId();
  const flies =
    presentation === 'flyout' &&
    menu !== null &&
    menu.surface === 'popover' &&
    menu.canFlyOut;
  const [isFlyoutOpen, setFlyoutOpen] = React.useState(false);
  const isOpen = flies ? isFlyoutOpen : (menu?.isViewOpen(key) ?? false);

  // Publish the current rows for the drilled-in view (re-published on every render while mounted).
  const publish = menu?.publishView;
  React.useEffect(() => {
    publish?.(key, {title: label, content: children, header, footer});
  });

  const onChange = React.useRef(onOpenChange);
  onChange.current = onOpenChange;
  const wasOpen = React.useRef(isOpen);
  React.useEffect(() => {
    if (wasOpen.current === isOpen) {
      return;
    }
    wasOpen.current = isOpen;
    onChange.current?.(isOpen);
  }, [isOpen]);

  const anchor = useAnchor(flies && isFlyoutOpen, layer);
  useAccessibilityFocusReturn(anchor.ref, isOpen);
  const windowAnchor = anchor.windowAnchor;
  useLayerPresentation(
    layer,
    key,
    flies && isFlyoutOpen && windowAnchor !== null,
    () =>
      windowAnchor && menu ? (
        <FloatingSurface
          anchor={windowAnchor}
          inLayer
          placement="end"
          alignment="start"
          padding={a.tokens.space.s1}
          onTouchStart={menu.markInside}
          a11y={{onAccessibilityEscape: () => setFlyoutOpen(false)}}
          nativeID={menuLayerId}
          {...(base.id !== undefined ? {testID: `${base.id}-flyout`} : null)}>
          <MenuLayerIdContext.Provider value={menuLayerId}>
            <SurfaceContent>
              <View style={{minWidth: MENU_METRICS.flyoutMinWidth}}>
                <MenuViews
                  surface="popover"
                  density={menu.density}
                  title={label}
                  header={header}
                  footer={footer}
                  rowsMaxHeight={MENU_METRICS.maxHeight}
                  canFlyOut
                  close={menu.close}
                  markInside={menu.markInside}
                  focusOnOpen
                  menuTestID={
                    base.id !== undefined ? `${base.id}-menu` : undefined
                  }>
                  {children}
                </MenuViews>
              </View>
            </SurfaceContent>
          </MenuLayerIdContext.Provider>
        </FloatingSurface>
      ) : null,
  );

  return (
    <MenuRow
      part="DropdownMenuSubMenu"
      label={label}
      description={description}
      icon={icon}
      isDisabled={isDisabled}
      trailing={hasSpinner ? 'spinner' : 'chevron'}
      isExpanded={isOpen}
      rowRef={anchor.ref}
      onLayout={anchor.onLayout}
      base={base}
      onActivate={() => {
        if (!menu) {
          return;
        }
        if (flies) {
          setFlyoutOpen(current => !current);
        } else if (isOpen) {
          menu.closeView(key);
        } else {
          menu.openView(key);
        }
      }}
    />
  );
}
DropdownMenuSubMenu.astryxPart = 'DropdownMenuSubMenu';
