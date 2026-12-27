// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AspectRatio — keeps a width-to-height ratio for media and other fixed-proportion content (core AspectRatio).
 * @input ratio (width / height), shape, fit, children; id/isHidden
 * @output a View as wide as its container with Yoga `aspectRatio` (height = width / ratio), clipped, and an
 *   absolute-fill content slot
 * @position thumbnails, video posters, maps, avatars' frames; one child (wrap overlays in a single child)
 * RN/system control: React Native `View` with the `aspectRatio` layout style; no system view keeps a ratio.
 * `shape="ellipse"` clips with a 50 % radius. React Native has no object-fit and a parent cannot size its child
 * without cloning, so `fit="cover"`/`"contain"` give the child the full box and the child fills it (gap).
 * Composition: children render as given in the slot; adds no role and no name (the child carries them).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {textContent} from '../Layout/internal/content';
import {useAspectRatioStyles} from './AspectRatio.styles';
import type {AspectRatioCoreProps} from './AspectRatio.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type AspectRatioProps = AspectRatioCoreProps & RNBaseProps;

export function AspectRatio({
  ratio,
  shape = 'rectangle',
  fit,
  children,
  ...base
}: AspectRatioProps): React.JSX.Element {
  useInspectable('AspectRatio', base);
  const s = useAspectRatioStyles();
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[s.box, {aspectRatio: ratio}, s.shape[shape], baseProps.style]}>
      <View style={[s.slot, s.fit[fit ?? 'none']]}>
        {textContent(children)}
      </View>
    </View>
  );
}
