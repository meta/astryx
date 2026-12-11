// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file InlineSwatch.tsx
 * @input A swatch tag's color token and mode, from authored docs text.
 * @output A decorative swatch of the token's color in that mode, then the
 *   color as text.
 * @position Renders each swatch tag in /docs prose, list items, and table
 *   cells, through inlineMarkdown.tsx.
 *
 * The swatch is the color token tables' own (ColorSwatch.tsx), with their
 * corner radius from the neutral theme. Its colors
 * come from the CLI's swatch table (generated into swatchColors.ts), so it
 * shows the tag's mode whatever mode the reader views the page in: it sits
 * over that mode's page background, so a translucent color looks as it does
 * in that mode, inside that mode's border. In forced colors the swatch may
 * not show; the text carries the color.
 */

import * as stylex from '@stylexjs/stylex';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {ContextSwatch} from '../tokens/ColorSwatch';
import {themeTokenForMode} from '../tokens/helpers';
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
}: {
  token: string;
  mode: 'light' | 'dark';
}) {
  const side = mode === 'dark' ? 1 : 0;
  const color = swatchColors[token]?.[side];
  // The build fails on a tag that names no color token, so this only guards
  // a stale generated file.
  if (color == null) {
    return <>{`{@swatch ${token} ${mode}}`}</>;
  }
  return (
    <span {...stylex.props(styles.tag)}>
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
      {color}
    </span>
  );
}
