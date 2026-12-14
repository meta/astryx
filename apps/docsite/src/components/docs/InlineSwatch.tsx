// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file InlineSwatch.tsx
 * @input A swatch tag's color token and mode, from authored docs text.
 * @output A decorative swatch of the token's color in that mode, then the
 *   color as text, drawn as the color token tables draw a value.
 * @position Renders each swatch tag in /docs prose, list items, and table
 *   cells, through inlineMarkdown.tsx.
 *
 * The swatch and the value text are the color token tables' own
 * (ColorSwatch.tsx). The tables sit inside the neutral theme, so the tag
 * reads the radius, the gap, and the tokens the value text reads from the
 * neutral theme too. The value stays in capitals, as the CLI writes it. Its
 * colors
 * come from the CLI's swatch table (generated into swatchColors.ts), so it
 * shows the tag's mode whatever mode the reader views the page in: it sits
 * over that mode's page background, so a translucent color looks as it does
 * in that mode, inside that mode's border. In forced colors the swatch may
 * not show; the text carries the color.
 */

import * as stylex from '@stylexjs/stylex';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import type {StyleXStyles} from '@stylexjs/stylex';
import type {CSSProperties} from 'react';
import {ColorValueText, ContextSwatch} from '../tokens/ColorSwatch';
import {themeTokenCss, themeTokenForMode} from '../tokens/helpers';
import {swatchColors} from '../../generated/swatchColors';

/**
 * The corner radius the color token tables draw their swatches with: they
 * sit inside the neutral theme, which sets its own element radius.
 */
const TABLE_SWATCH_RADIUS = themeTokenForMode(
  neutralTheme as Parameters<typeof themeTokenForMode>[0],
  '--radius-element',
  'light',
);

/**
 * The tokens the gap and the value text read, as the neutral theme sets
 * them, so the tag draws its value as the tables do.
 */
const TABLE_TOKENS = Object.fromEntries(
  [
    '--spacing-2',
    '--font-family-code',
    '--text-code-size',
    '--text-code-leading',
    '--text-code-weight',
    '--color-text-secondary',
  ].map(name => [
    name,
    themeTokenCss(neutralTheme as Parameters<typeof themeTokenCss>[0], name),
  ]),
) as CSSProperties;

const styles = stylex.create({
  tag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-2'],
    verticalAlign: 'middle',
    whiteSpace: 'nowrap',
  },
});

export function InlineSwatch({
  token,
  mode,
  xstyle,
}: {
  token: string;
  mode: 'light' | 'dark';
  /** Styles a caller adds to the tag, such as letting its value wrap. */
  xstyle?: StyleXStyles;
}) {
  const side = mode === 'dark' ? 1 : 0;
  const color = swatchColors[token]?.[side];
  // The build fails on a tag that names no color token, so this only guards
  // a stale generated file.
  if (color == null) {
    return <>{`{@swatch ${token} ${mode}}`}</>;
  }
  return (
    <span style={TABLE_TOKENS} {...stylex.props(styles.tag, xstyle)}>
      <ContextSwatch
        value={color}
        surface={mode}
        backdrop={
          swatchColors['--color-background-body'][side] ?? 'transparent'
        }
        outline={swatchColors['--color-border-gray'][side] ?? 'transparent'}
        radius={TABLE_SWATCH_RADIUS || undefined}
        decorative
      />
      <ColorValueText>{color}</ColorValueText>
    </span>
  );
}
