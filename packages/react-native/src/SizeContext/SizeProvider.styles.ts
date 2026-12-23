// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SizeProvider sample styles. The provider itself paints nothing; the doc-site preview draws one swatch per
 * slot size so the cascade is visible. Swatch edge = the theme's element size for that slot
 * (`size.elementSm/Md/Lg`), the same scale controls use for their heights.
 */
import {createStyles} from '../styles/createStyles';
import type {SlotSize} from '../internal/size';

export const useSizeProviderStyles = createStyles(a => {
  const {color, space, radius, size} = a.tokens;
  const swatch = (edge: number) => ({
    width: edge,
    height: edge,
    borderRadius: radius.inner,
    backgroundColor: color.accentMuted,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
  });
  const swatches: Record<SlotSize, ReturnType<typeof swatch>> = {
    sm: swatch(size.elementSm),
    md: swatch(size.elementMd),
    lg: swatch(size.elementLg),
  };
  return {
    sample: {
      row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s3,
        paddingVertical: space.s2,
      },
    },
    swatch: swatches,
    label: {text: {color: color.textSecondary}},
  };
});
