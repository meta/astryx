// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AvatarGroup — avatars stacked in an overlapping row, optionally ending in an overflow chip (core AvatarGroup).
 * @input children (Avatar parts, then one optional AvatarGroupOverflow), size, shape; id/isHidden
 * @output a row: each child slides under its neighbour by a quarter of the avatar size, with a ring between them
 * @position participants, assignees, members; the caller slices the list (the group never slices)
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: none fits — React Native has no facepile; a row View over the library's Avatar.
 * Composition: AvatarGroupContext gives every Avatar and the overflow chip the group's size and shape (they win
 *   over each child's own, default included); withPositions gives each child its PositionContext, which Avatar
 *   and AvatarGroupOverflow read to overlap. Never cloneElement. The row itself is not an accessibility element:
 *   each avatar keeps its own name.
 */
import React from 'react';
import {View} from 'react-native';
import {
  AvatarGroupContext,
  type AvatarGroupValue,
} from '../Avatar/internal/context';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useContentAlignSelf} from '../Stack/internal/selfAlign';
import {checkSlotChildren, withPositions} from '../internal/composition';
import type {AvatarGroupCoreProps} from './AvatarGroup.contract';
import {useAvatarGroupStyles} from './AvatarGroup.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type AvatarGroupProps = AvatarGroupCoreProps & RNBaseProps;

const PARTS = ['Avatar', 'AvatarGroupOverflow'] as const;

export function AvatarGroup({
  children,
  size = 'md',
  shape = 'circle',
  ...base
}: AvatarGroupProps): React.JSX.Element {
  useInspectable('AvatarGroup', base, undefined, size);
  const selfAlign = useContentAlignSelf();
  const s = useAvatarGroupStyles();
  checkSlotChildren('AvatarGroup', 'children', children, PARTS);
  const value = React.useMemo<AvatarGroupValue>(
    () => ({size, shape}),
    [size, shape],
  );
  const baseProps = baseTargetProps(base);
  return (
    <View
      accessible={false}
      {...baseProps}
      style={[s.root, selfAlign, s.inset[size], baseProps.style]}>
      <AvatarGroupContext.Provider value={value}>
        {withPositions(children)}
      </AvatarGroupContext.Provider>
    </View>
  );
}
