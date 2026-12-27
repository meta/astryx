// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Vector: paths and shapes drawn natively by the platform's path view (CoreGraphics on iOS, Canvas on Android).
 *
 * Paths and shapes drawn natively by the platform's `NativeVectorView` (iOS
 * CoreGraphics, Android Canvas). Each shape is
 * SVG path data (`d`, every command; arcs become cubics) or a builder's output (`rect`, `roundedRect`, `circle`,
 * `ellipse`, `line`, `polyline`, `polygon`, `arc`, `sector`, `smoothLine`), with a fill and/or a stroke
 * (colors, or linear/radial gradients), dashes, caps, joins, opacity and a transform. Shapes are in `viewBox`
 * coordinates, placed in the view like SVG's preserveAspectRatio (`fit` meet/slice/none, `alignX`/`alignY`); without
 * a box they are in the view's own points. The view is `width` × `height` points, or its parent's size. With a
 * `label` the drawing is one image for screen readers; without, it is decorative and hidden from them. Touches pass
 * through to what is under or around it (charts read touches on their own view). Without the native view or its scene
 * version (`AstryxVectorInfo`), or with the platform off (`isPlatformEnabled={false}`), nothing is drawn (Jest, the web,
 * an older binary); the view still takes its size.
 *
 * Groups (`kind: 'group'`) clip their children to a path, mask them with other shapes (alpha or luminance), fade them as
 * one or move them; a platform that reads only scene version 1 draws them unclipped and unmasked. Colors must have a
 * hex form (theme tokens do; PlatformColor does not: a development warning names it). Non-finite numbers never reach the
 * platform (that shape is skipped, with a development warning); a scene the platform cannot draw is named by a
 * development warning.
 *
 * Not offered: text (lay Text over it), filters and shadows, images, animation of paths, hit testing.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  isNativeVectorViewAvailable,
  NativeVectorView,
} from '../../platform/src/vector/VectorView';
import {probe, usePlatformEnabled} from '../platform/capabilities/context';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {encodeScene} from './internal/encode';
import {binarySceneVersion} from './internal/sceneVersion';
import type {VectorCoreProps} from './Vector.contract';
import {useVectorStyles} from './Vector.styles';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type VectorProps = VectorCoreProps & RNBaseProps;

function reportError(failure: {
  readonly reason: string;
  readonly message?: string;
}): void {
  if (__DEV__) {
    console.warn(
      `Vector: the platform did not draw a scene (${failure.reason}): ${failure.message ?? ''}`,
    );
  }
}

export function Vector({
  shapes,
  viewBox,
  fit = 'meet',
  alignX = 'center',
  alignY = 'center',
  width,
  height,
  label,
  ...base
}: VectorProps): React.JSX.Element {
  useInspectable('Vector', base, fit);
  const s = useVectorStyles();
  const isPlatformEnabled = usePlatformEnabled();
  const sceneVersion = React.useMemo(
    () =>
      isPlatformEnabled && probe(isNativeVectorViewAvailable)
        ? binarySceneVersion()
        : 0,
    [isPlatformEnabled],
  );
  const scene = React.useMemo(
    () =>
      sceneVersion > 0
        ? encodeScene({shapes, viewBox, fit, alignX, alignY}, sceneVersion)
        : null,
    [sceneVersion, shapes, viewBox, fit, alignX, alignY],
  );
  const baseProps = baseTargetProps(base);
  const size = {width: width ?? '100%', height: height ?? '100%'} as const;
  const a11y = label
    ? {
        ...screenReaderElementProps(),
        accessibilityRole: 'image' as const,
        accessibilityLabel: label,
      }
    : {
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
      };
  return (
    <View
      {...baseProps}
      {...a11y}
      pointerEvents="none"
      style={[s.root, size, baseProps.style]}>
      {scene ? (
        <NativeVectorView
          scene={scene}
          onError={reportError}
          fallback={null}
          style={s.view}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
    </View>
  );
}
