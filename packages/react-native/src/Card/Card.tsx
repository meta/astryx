// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Card — a bordered, optionally raised container for one discrete item (core Card).
 * @input children, padding, variant, elevation; id/isHidden
 * @output a View with the variant fill, the theme border and radius, the elevation shadow and token padding
 * @position one profile, notification, metric or product in a grid; Section is for page regions
 * RN/system control: React Native `View`. No system card view exists in React Native core (a Compose `Card` or a
 *   SwiftUI grouped background is not reachable from RN without native code), so the surface is token-drawn.
 * Composition: children render as given (words become body Text). The card publishes its padding step to
 *   ContainerInsetContext (a Layout inside it uses it) and a block container to B03's StackContext. It holds
 *   separately usable things, so it is not an accessibility element itself (A §4.2).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import type {CardCoreProps} from './Card.contract';
import {useCardSurface} from './internal/surface';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CardProps = CardCoreProps & RNBaseProps;

export function Card({
  children,
  padding,
  variant = 'default',
  elevation = 'none',
  ...base
}: CardProps): React.JSX.Element {
  useInspectable('Card', base, variant);
  const surface = useCardSurface({variant, elevation, padding});
  const baseProps = baseTargetProps(base);
  return (
    <View {...baseProps} style={[...surface.frame, baseProps.style]}>
      {surface.content(children)}
    </View>
  );
}
