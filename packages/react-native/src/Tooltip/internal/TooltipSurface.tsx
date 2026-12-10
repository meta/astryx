// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The painted tooltip surface, shared by the catalog Tooltip and LayerProvider's TooltipHost (the
 * long-press surface every `useTooltipTrigger` control shows). Not exported from the package.
 * It measures itself (onLayout), stays invisible until measured, then places itself with `placeTooltip`.
 * It is hidden from screen readers and takes no touches: the words reach screen readers through the trigger
 * (its accessibilityHint, or the catalog Tooltip's VisuallyHidden copy), so the surface would read them twice.
 * Text: plain-string words are RN `Text` in the styles table's `surface.words` (core body type in
 * `color.backgroundSurface`, resolved from the page's theme); rich content sits under a MediaTheme of the inverse side
 * so its own text takes the on-colour of the surface (Text from B03 is not imported here).
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {LayoutChangeEvent, TextStyle} from 'react-native';
import {MediaTheme} from '../../theme/MediaTheme';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useTooltipStyles} from '../Tooltip.styles';
import {
  placeTooltip,
  type Rect,
  type TooltipAlignment,
  type TooltipPlacement,
} from './place';

export interface TooltipSurfaceProps {
  content: React.ReactNode;
  /** The anchor, in the coordinates of the surface's positioned parent. */
  anchor: Rect;
  /** The area to stay inside, same coordinates; omitted in place (no flip, no clamp). */
  bounds?: Rect | undefined;
  placement: TooltipPlacement;
  alignment: TooltipAlignment;
  testID?: string;
}

function TooltipWords({
  content,
  style,
}: {
  content: React.ReactNode;
  style: TextStyle;
}): React.JSX.Element {
  if (typeof content === 'string' || typeof content === 'number') {
    return (
      <Text style={style} {...textRamp('body')}>
        {content}
      </Text>
    );
  }
  return <>{content}</>;
}

export function TooltipSurface({
  content,
  anchor,
  bounds,
  placement,
  alignment,
  testID,
}: TooltipSurfaceProps): React.JSX.Element {
  const a = useAstryx();
  const styles = useTooltipStyles();
  const [size, setSize] = React.useState<{
    width: number;
    height: number;
  } | null>(null);
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setSize(previous =>
      previous && previous.width === width && previous.height === height
        ? previous
        : {width, height},
    );
  }, []);
  const {gap, margin} = styles.metrics.offset;
  const placed = size
    ? placeTooltip({
        anchor,
        size,
        bounds,
        placement,
        alignment,
        isRTL: a.isRTL,
        gap,
        margin,
      })
    : null;
  return (
    <View
      {...(testID !== undefined ? {testID} : null)}
      onLayout={onLayout}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.surface.box,
        placed
          ? {left: placed.left, top: placed.top}
          : styles.surface.measuring,
      ]}>
      <MediaTheme mode={a.mode === 'dark' ? 'light' : 'dark'}>
        <TooltipWords content={content} style={styles.surface.words} />
      </MediaTheme>
    </View>
  );
}
