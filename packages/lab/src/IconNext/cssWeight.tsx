// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cssWeight.tsx
 * @input The `weight` prop, and the widest outline a drawing allows
 * @output Exports WeightFont, weightStyle, outlineProps and TopoiconTextType
 * @position Internal to IconNext; sets the icon's font weight, and turns the
 *   font weight into an outline on the ink
 *
 * SYNC: /packages/lab/scripts/generate-icon-weight-font.py writes FONT_DATA.
 */

import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import type {CSSProperties} from 'react';
import type {HeadingLevel} from '@astryxdesign/core/Heading';
import type {BuiltinTextType} from '@astryxdesign/core/theme';

/** Text whose theme weight a glyph can take: a Text type or a heading level. */
export type TopoiconTextType =
  Exclude<BuiltinTextType, 'inherit'> | `heading-${HeadingLevel}`;

/**
 * The "0" of this font is as wide as the font weight, so `1ch` is weight /
 * 1000 em.
 */
const FONT_NAME = 'Astryx Icon Weight';
const FONT_DATA =
  'd09GMgABAAAAAAFgAA0AAAAAA1QAAAEMAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP0hWQVI2BmAANC8kChQ0MCwBNgIkAwgLBgAEIAWBHAcgG4sCMJ4FdtMytR7lLEYjrf6KqFpqz62cI8r8izvCTA0NBaBTQsbMiEmAGOttU1rHNWvcjjtCNIgCM6iUM4TN/2gcNziOKMkxwAeWiXd8EBwY9oALwWj/gn0KWAUAwaxgXYQzGTQRqIESMaZHDHDqQqfTtwMaCqtKsKpnBz09QTfiN1lAsKiJVUw+9C0AEWoIARroISj0AD1AKlkTQBCwrYFtMPUZ08Y/nYGfsxp8RRD6f37vF47+J6uG8Hr4J88RQWkg1M4oBEQAAA0EQVMCGgAAxt1CEMsIaCYsC4TYUtKbEge2U828kzI01+cn/L+uHutUHldjZyiO4L6HXOi2hdwRgzKhEuqaGscSAAAAAA==';
const FONT_FACE = `@font-face{font-family:"${FONT_NAME}";src:url(data:font/woff2;base64,${FONT_DATA}) format("woff2");font-weight:1 1000}`;

/** The font's style sheet. React puts one copy in the document head. */
export function WeightFont() {
  return (
    <style href="astryx-lab-icon-weight" precedence="astryx-lab">
      {FONT_FACE}
    </style>
  );
}

const styles = stylex.create({
  // A heavy outline can pass the frame by a quarter of a pixel.
  frame: {
    overflow: 'visible',
  },
  weight: (fontWeight: number | string) => ({
    fontWeight,
  }),
  outline: {
    // The "0" of Times is 0.5em. An icon draws at weight 500 until the font
    // loads, and where a content security policy blocks it.
    fontFamily: `"${FONT_NAME}", "Times New Roman", Times, serif`,
    fontSize: '100px',
    fontSizeAdjust: 'none',
    fontVariationSettings: 'normal',
    strokeLinejoin: 'miter',
    // 0 units at weight 300, and 0.25 units more per 100.
    strokeWidth:
      'clamp(0px, 1ch * 0.025 - 0.75px, var(--_icon-max-outline, 1px))',
  },
});

/** The font weight of the icon. `inherit` leaves it to the text around the icon. */
export function weightStyle(
  weight: 'inherit' | number | TopoiconTextType,
): StyleXStyles {
  if (weight === 'inherit') {
    return styles.frame;
  }
  return [
    styles.frame,
    styles.weight(
      typeof weight === 'number' ? weight : `var(--text-${weight}-weight)`,
    ),
  ];
}

/** Props of the group whose ink takes the outline. */
export function outlineProps(maxOutline: number) {
  const style: CSSProperties & {'--_icon-max-outline'?: string} = {};
  if (maxOutline < 1) {
    style['--_icon-max-outline'] = `${Number(maxOutline.toFixed(4))}px`;
  }
  return {...stylex.props(styles.outline), style};
}
