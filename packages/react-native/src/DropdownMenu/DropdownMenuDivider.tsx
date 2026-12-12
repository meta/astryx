// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuDivider — the rule between groups of rows (core DropdownMenuDivider; the `{type: 'divider'}` entry).
 * @input id/isHidden (core documents no other portable prop)
 * @output A hairline View in the theme border colour, hidden from screen readers
 * @position Between rows of DropdownMenu, ContextMenu or a DropdownMenuSubMenu
 * RN/system control: none fits: React Native has no separator view or role (B03 Divider records the same), so the
 *   rule is decorative and never a stop in the screen-reader order (core: never a stop in the arrow-key order).
 * Platform look: an inset hairline between sections on iOS (UIMenu), a full-width rule with 8 dp
 *   margins on Android (Material 3); a system menu turns it into a section break.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import type {DropdownMenuDividerCoreProps} from './DropdownMenuDivider.contract';
import {useDropdownMenuDividerStyles} from './DropdownMenuDivider.styles';
import {useDrawnMenu} from './internal/drawnLook';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DropdownMenuDividerProps = DropdownMenuDividerCoreProps &
  RNBaseProps;

export function DropdownMenuDivider(
  props: DropdownMenuDividerProps,
): React.JSX.Element {
  useInspectable('DropdownMenuDivider', props);
  const s = useDropdownMenuDividerStyles();
  const drawn = useDrawnMenu();
  const baseProps = baseTargetProps(props);
  return (
    <View
      accessible={false}
      importantForAccessibility="no"
      accessibilityElementsHidden
      {...baseProps}
      style={[drawn ? drawn.s.divider : s.rule, baseProps.style]}
    />
  );
}
DropdownMenuDivider.astryxPart = 'DropdownMenuDivider';
