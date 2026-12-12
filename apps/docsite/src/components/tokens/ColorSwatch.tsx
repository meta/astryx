// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ColorSwatch.tsx
 * @input A color, and for a mode swatch the mode it shows and, optionally,
 *   the backdrop and outline to draw it with.
 * @output A rounded-square swatch of the color, and the color's value as
 *   text.
 * @position The one swatch and value text the docsite draws for a color: the
 *   color token tables (ColorTokenTable.tsx) and a doc's swatch tags
 *   (InlineSwatch.tsx) both use them, so the two keep one shape, size,
 *   border, and text style.
 */

import type {CSSProperties} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import {Text} from '@astryxdesign/core/Text';

const styles = stylex.create({
  surface: {
    display: 'block',
    width: 28,
    height: 28,
    borderRadius: 'var(--radius-element)',
    flexShrink: 0,
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-gray)',
  },
  swatchInner: {
    display: 'block',
    width: '100%',
    height: '100%',
  },
  swatch: {
    display: 'block',
    width: 28,
    height: 28,
    borderRadius: 'var(--radius-element)',
    flexShrink: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-gray)',
  },
});

/**
 * A swatch of a color as it shows in one mode: drawn over that mode's
 * surface, so a translucent color shows its own mode's result. `backdrop`,
 * `outline`, and `radius` replace the surface color, the border color, and
 * the corner radius, for a swatch drawn outside the tables' theme.
 */
export function ContextSwatch({
  value,
  surface,
  backdrop,
  outline,
  radius,
  decorative = false,
}: {
  value: string;
  surface: 'light' | 'dark';
  backdrop?: string;
  outline?: string;
  radius?: string;
  /** Hide the swatch from assistive technology: text beside it says the color. */
  decorative?: boolean;
}) {
  const frame: CSSProperties = {
    backgroundColor: backdrop ?? (surface === 'light' ? '#FFFFFF' : '#1C1C1E'),
    colorScheme: surface,
  };
  if (outline != null) {
    frame.borderColor = outline;
  }
  if (radius != null) {
    frame.borderRadius = radius;
  }
  return (
    <span
      aria-hidden={decorative ? 'true' : undefined}
      style={frame}
      {...stylex.props(styles.surface)}>
      <span
        {...stylex.props(styles.swatchInner)}
        style={{backgroundColor: value}}
      />
    </span>
  );
}

/** A swatch of a color with no mode of its own. */
export function Swatch({value}: {value: string}) {
  return (
    <span {...stylex.props(styles.swatch)} style={{backgroundColor: value}} />
  );
}

/**
 * A color's value as text beside its swatch, with each hex color in capitals,
 * as the CLI writes a swatch tag. Its style comes from the theme
 * around it: the token tables sit in the neutral theme.
 */
export function ColorValueText({
  children,
  xstyle,
}: {
  children: string;
  xstyle?: StyleXStyles;
}) {
  return (
    <Text type="code" color="secondary" xstyle={xstyle}>
      {hexInCapitals(children)}
    </Text>
  );
}

/**
 * A color value with each hex color in capitals, inside a function too.
 * Function names and token names keep their case.
 */
function hexInCapitals(value: string): string {
  return value.replace(/#[0-9a-f]{3,8}\b/gi, hex => hex.toUpperCase());
}
