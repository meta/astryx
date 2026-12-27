// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteGroup — a run of palette items under a visible heading (core CommandPaletteGroup).
 * @input heading, children (CommandPaletteItem rows); id/isHidden
 * @output a View: the heading (RN Text, header role) then the items, each its own element
 * @position inside CommandPaletteList. CommandPalette builds the same heading for each `auxiliaryData.group` in its
 *   results, but as a row of its windowed list (so a long group still windows per row) rather than this wrapper.
 * RN/system control: none fits (React Native has no section view outside SectionList). The group follows the X5
 *   pattern: the container is not an element and carries no name; the heading is read first, then each item.
 * Composition: children are placed as given; `checkSlotChildren` warns in development for a non-item child.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren} from '../internal/composition';
import type {CommandPaletteGroupCoreProps} from './CommandPaletteGroup.contract';
import {useCommandPaletteGroupStyles} from './CommandPaletteGroup.styles';
import {GroupHeading} from './internal/GroupHeading';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CommandPaletteGroupProps = CommandPaletteGroupCoreProps &
  RNBaseProps;

export function CommandPaletteGroup({
  heading,
  children,
  id,
  isHidden,
}: CommandPaletteGroupProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('CommandPaletteGroup', inspectBase);
  const s = useCommandPaletteGroupStyles();
  checkSlotChildren('CommandPaletteGroup', 'children', children, [
    'CommandPaletteItem',
  ]);
  const base = baseTargetProps(inspectBase);
  return (
    <View {...base} accessible={false} style={[s.root, base.style]}>
      <GroupHeading
        heading={heading}
        testID={id !== undefined ? `${id}-heading` : undefined}
      />
      {children}
    </View>
  );
}
CommandPaletteGroup.astryxPart = 'CommandPaletteGroup';
