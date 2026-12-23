// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuGroup — a titled group of rows in a menu (core DropdownMenuGroup; the `{type: 'section'}` entry).
 * @input title, children, layout; id/isHidden
 * @output A group View (not an element, no label on it): the title as a heading Text read first, then the rows
 * @position Inside DropdownMenu, ContextMenu or a DropdownMenuSubMenu
 * RN/system control: none fits (RN has no menu-section view). X5 group pattern (A §4.2): the visible heading is the
 *   group's name and is never a menu item, so a screen reader moves past it like any heading.
 * Composition: checkSlotChildren (dev) for the rows core names; sets `astryxPart`.
 * Platform look: in an anchored menu on iOS the title is UIMenu's 13 pt section title, on Android
 *   Material's; core's heading elsewhere. A system menu draws the group as an inline titled section.
 * `layout="row"`: the items sit side by side as
 *   icon-only cells named by their labels (MenuRow's row cell), the drawn counterpart of UIKit's small menu elements
 *   (`UIMenu.preferredElementSize = .small`, iOS 16+), which a system menu host draws instead.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren} from '../internal/composition';
import {textRamp} from '../theme/typography';
import type {DropdownMenuGroupCoreProps} from './DropdownMenuGroup.contract';
import {useDropdownMenuGroupStyles} from './DropdownMenuGroup.styles';
import {
  MenuGroupLayoutContext,
  MenuRowLayoutContext,
  type MenuRowFrameReport,
} from './internal/context';
import {useDrawnMenu} from './internal/drawnLook';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DropdownMenuGroupProps = DropdownMenuGroupCoreProps & RNBaseProps;

const GROUP_PARTS = [
  'DropdownMenuItem',
  'DropdownMenuCheckboxItem',
  'DropdownMenuRadioGroup',
  'DropdownMenuSubMenu',
  'DropdownMenuDivider',
] as const;

export function DropdownMenuGroup({
  title,
  children,
  layout = 'list',
  ...base
}: DropdownMenuGroupProps): React.JSX.Element {
  useInspectable('DropdownMenuGroup', base);
  const s = useDropdownMenuGroupStyles();
  const drawn = useDrawnMenu();
  checkSlotChildren('DropdownMenuGroup', 'children', children, GROUP_PARTS);
  const baseProps = baseTargetProps(base);
  const hasTitle = title !== undefined && title !== '';
  // Rows report their frames to the menu's scroll view in the rows' coordinates: a group adds its own offset (a row's
  // y is in the group). A row-layout group's cells share one line and report nothing (the snap skips that line).
  const reportRow = React.useContext(MenuRowLayoutContext);
  const [groupY, setGroupY] = React.useState<number | null>(null);
  const groupYRef = React.useRef<number | null>(null);
  groupYRef.current = groupY;
  // The rows' frames relative to the group, kept so they are reported again at the group's offset whenever it is
  // known or moves (a row's own layout does not change when the group moves).
  const relative = React.useRef(
    new Map<number, {readonly y: number; readonly height: number}>(),
  );
  const report = React.useMemo<MenuRowFrameReport | null>(
    () =>
      reportRow === null
        ? null
        : (id, frame) => {
            if (frame === null) {
              relative.current.delete(id);
              reportRow(id, null);
              return;
            }
            relative.current.set(id, frame);
            const offset = groupYRef.current;
            if (offset !== null) {
              reportRow(id, {y: offset + frame.y, height: frame.height});
            }
          },
    [reportRow],
  );
  React.useEffect(() => {
    if (reportRow === null || groupY === null) {
      return;
    }
    relative.current.forEach((frame, id) =>
      reportRow(id, {y: groupY + frame.y, height: frame.height}),
    );
  }, [reportRow, groupY]);
  return (
    <View
      accessible={false}
      {...baseProps}
      {...(reportRow !== null
        ? {
            onLayout: (event: LayoutChangeEvent) =>
              setGroupY(event.nativeEvent.layout.y),
          }
        : null)}
      style={[s.root, baseProps.style]}>
      {hasTitle ? (
        <RNText
          accessibilityRole="header"
          style={drawn ? drawn.s.sectionTitle : s.title}
          {...textRamp('supporting')}>
          {title}
        </RNText>
      ) : null}
      <MenuRowLayoutContext.Provider value={layout === 'row' ? null : report}>
        {layout === 'row' ? (
          <MenuGroupLayoutContext.Provider value="row">
            <View style={s.row}>{children}</View>
          </MenuGroupLayoutContext.Provider>
        ) : (
          <MenuGroupLayoutContext.Provider value="list">
            {children}
          </MenuGroupLayoutContext.Provider>
        )}
      </MenuRowLayoutContext.Provider>
    </View>
  );
}
DropdownMenuGroup.astryxPart = 'DropdownMenuGroup';
