// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ButtonGroup — related buttons joined into one connected control (core ButtonGroup).
 * @input children (Button, IconButton), label, orientation, size, isDisabled, elevation; id/isHidden
 * @output one surface: members joined with dividers, outer corners rounded, one shadow; the label read first
 * @position for 2–4 related actions on the same object (copy/cut/paste, undo/redo); not for navigation
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: none fits — React Native has no segmented action bar (iOS UISegmentedControl is a selector,
 *   not actions). Views around the members (shared with ToggleButtonGroup).
 * Composition: position through PositionContext (withPositions), never cloneElement; default size through
 *   SlotSizeContext (an explicit member size wins); ButtonElevationOwnerContext drops member shadows;
 *   ConnectedGroupContext disables every member with the group and squares the
 *   corners members share (Button, IconButton and ToggleButton read it). A development
 *   warning names a member that is not a Button, IconButton or ToggleButton.
 */
import React from 'react';
import {Button} from '../Button/Button';
import type {RNBaseProps} from '../contract/base';
import {IconButton} from '../IconButton/IconButton';
import {astryxPartOf, isKnownNonMember} from '../internal/composition';
import type {ButtonGroupCoreProps} from './ButtonGroup.contract';
import {GroupFrame} from './internal/GroupFrame';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ButtonGroupProps = ButtonGroupCoreProps & RNBaseProps;

/** Member types core documents (Button, IconButton); ToggleButton (B06) marks itself with astryxPart. */
const MEMBER_TYPES: ReadonlySet<unknown> = new Set([Button, IconButton]);
const warned = new Set<string>();

function isMember(element: React.ReactElement): boolean {
  return (
    MEMBER_TYPES.has(element.type) || astryxPartOf(element) === 'ToggleButton'
  );
}

/** Warns for a child known not to be a button (text, a primitive, another library part); an app's own component passes. */
function checkMembers(children: React.ReactNode): void {
  if (!__DEV__) {
    return;
  }
  React.Children.forEach(children, child => {
    let name: string;
    if (typeof child === 'string' || typeof child === 'number') {
      if (String(child).trim() === '') {
        return;
      }
      name = 'text';
    } else if (
      !React.isValidElement(child) ||
      !isKnownNonMember(child, isMember)
    ) {
      return;
    } else {
      const type = child.type as {displayName?: string; name?: string} | string;
      name =
        astryxPartOf(child) ??
        (typeof type === 'string'
          ? `<${type}>`
          : (type.displayName ?? type.name ?? 'an unnamed component'));
    }
    if (warned.has(name)) {
      return;
    }
    warned.add(name);
    console.warn(
      `ButtonGroup: the children slot holds ${name}; it is documented to hold Button, IconButton.`,
    );
  });
}

export function ButtonGroup({
  children,
  label,
  orientation = 'horizontal',
  size = 'md',
  isDisabled = false,
  elevation = 'none',
  ...base
}: ButtonGroupProps): React.JSX.Element {
  useInspectable('ButtonGroup', base, undefined, size);
  checkMembers(children);
  return (
    <GroupFrame
      label={label}
      orientation={orientation}
      size={size}
      isDisabled={isDisabled}
      elevation={elevation}
      ownsElevation
      isMemberPressScaled={false}
      base={base}>
      {children}
    </GroupFrame>
  );
}
