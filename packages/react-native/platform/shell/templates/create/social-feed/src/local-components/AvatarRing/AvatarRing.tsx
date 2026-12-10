// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AvatarRing — a story-style ring around an Avatar: a gradient ring for something new, a muted ring once seen.
 * @input children (the Avatar), variant (unseen, seen); id/isHidden
 * @output two round frames around the child: the painted ring (unseen: the theme's bright yellow → orange → pink →
 *   purple data-scale stops as a linear gradient; seen: a thin borderEmphasized ring) and the body-coloured gap, then the Avatar
 * @position story rails, profile headers, a chat list's avatar with a new story
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: none — neither platform has a story ring; plain Views, the gradient through the library's gradient
 *   primitive (React Native 0.88 `backgroundImage`), a solid yellow (the first stop) ring where it is not drawn.
 * Composition: purely visual and not pressable: the ring adds no element for screen readers (the Avatar keeps its own
 *   name). Say the state in words on the pressable cell around it (for example Item `stateLabel` "New story"). Sizes
 *   itself from the child, so any Avatar size works.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import type {AvatarRingCoreProps} from './AvatarRing.contract';
import {useAvatarRingStyles} from './AvatarRing.styles';
import {useContentAlignSelf} from '../internal/sdk-first';

export type AvatarRingProps = AvatarRingCoreProps & RNBaseProps;

export function AvatarRing({
  children,
  variant = 'unseen',
  ...base
}: AvatarRingProps): React.JSX.Element {
  const selfAlign = useContentAlignSelf();
  const s = useAvatarRingStyles();
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[
        s.root,
        selfAlign,
        variant === 'unseen' ? s.unseen : s.seen,
        baseProps.style,
      ]}>
      <View style={s.gap}>{children}</View>
    </View>
  );
}

AvatarRing.astryxPart = 'AvatarRing';
