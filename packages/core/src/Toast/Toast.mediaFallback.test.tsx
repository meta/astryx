// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Toast.mediaFallback.test.tsx
 * @input Toast server markup under themes whose inverted surface is dark or
 *   light in either mode
 * @output Proves that before the surface is measured (a server render, a
 *   static page), the Toast's media side comes from the theme's resolved
 *   surface color by the measurement's own rule, not from the color mode
 * @position SSR test for the Toast's pre-measurement media side
 */

import {describe, expect, it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {Theme, defineTheme} from '../theme';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import {Toast} from './Toast';

/** A theme whose inverted surface is `surface` in both modes. */
const withSurface = (
  surface: string,
  onDark = '#ffffff',
  onLight = '#111111',
) => ({
  ...defineTheme({
    name: `toast-surface-${surface.replace(/[^a-z0-9]+/gi, '-')}`,
    tokens: {
      '--color-background-inverted': [surface, surface],
      '--color-on-dark': [onDark, onDark],
      '--color-on-light': [onLight, onLight],
    },
  }),
  __built: true as const,
});

const media = (theme: ReturnType<typeof withSurface>, mode: 'light' | 'dark') =>
  /data-astryx-media="([a-z]+)"/.exec(
    renderToStaticMarkup(
      <Theme theme={theme} mode={mode}>
        <Toast
          type="info"
          body="Changes saved"
          isAutoHide={false}
          autoHideDuration={0}
          onDismiss={() => {}}
        />
      </Theme>,
    ),
  )?.[1];

describe('Toast media side before measurement', () => {
  it('a light inverted surface takes dark text, in a light page too', () => {
    expect(media(withSurface('#f4f0e8'), 'light')).toBe('light');
    expect(media(withSurface('#f4f0e8'), 'dark')).toBe('light');
  });

  it('a dark inverted surface takes light text, in a dark page too', () => {
    expect(media(withSurface('#0a1317'), 'light')).toBe('dark');
    expect(media(withSurface('#0a1317'), 'dark')).toBe('dark');
  });

  it('a gothic-like light surface in a light page takes dark text', () => {
    // Gothic's inverted surface and its on-dark / on-light text colors.
    expect(media(withSurface('#e8f1f6', '#e8f1f6', '#101314'), 'light')).toBe(
      'light',
    );
  });

  it('a surface parseColor cannot read starts from the color mode', () => {
    expect(media(withSurface('oklch(0.95 0.01 230)'), 'light')).toBe('dark');
    expect(media(withSurface('hsl(200 30% 95%)'), 'dark')).toBe('light');
  });

  it('a translucent on-color is composited over the surface, as the measurement does', () => {
    expect(
      media(
        withSurface('#f4f0e8', 'rgba(255, 255, 255, 0.6)', '#111111'),
        'light',
      ),
    ).toBe('light');
  });

  it('a translucent surface or another named color starts from the color mode', () => {
    expect(media(withSurface('rgba(244, 240, 232, 0.9)'), 'light')).toBe(
      'dark',
    );
    expect(media(withSurface('ivory'), 'light')).toBe('dark');
  });

  it('an unread on-color stands in as white or black, so the surface picks the side', () => {
    expect(
      media(withSurface('#f4f0e8', 'oklch(1 0 0)', '#111111'), 'light'),
    ).toBe('light');
    expect(
      media(withSurface('#0a1317', '#ffffff', 'oklch(0.2 0 0)'), 'light'),
    ).toBe('dark');
  });

  it("a system page's card takes its light-page side, with its dark-page side beside it", () => {
    const flipping = {
      ...defineTheme({
        name: 'toast-surface-flipping',
        tokens: {
          '--color-background-inverted': ['#0a1317', '#f4f0e8'],
          '--color-on-dark': ['#ffffff', '#ffffff'],
          '--color-on-light': ['#111111', '#111111'],
        },
      }),
      __built: true as const,
    };
    const markup = (theme: typeof flipping, mode: 'system' | 'dark') =>
      renderToStaticMarkup(
        <Theme theme={theme} mode={mode}>
          <Toast
            type="info"
            body="Changes saved"
            isAutoHide={false}
            autoHideDuration={0}
            onDismiss={() => {}}
          />
        </Theme>,
      );
    const system = markup(flipping, 'system');
    expect(/data-astryx-media="([a-z]+)"/.exec(system)?.[1]).toBe('dark');
    expect(system).toContain('data-astryx-media-dark-page="light"');
    // A forced mode is known on the server: one side, no dark-page side.
    const dark = markup(flipping, 'dark');
    expect(/data-astryx-media="([a-z]+)"/.exec(dark)?.[1]).toBe('light');
    expect(dark).not.toContain('data-astryx-media-dark-page');
    // A card that takes one side in both page modes needs none either.
    expect(markup(withSurface('#0a1317'), 'system')).not.toContain(
      'data-astryx-media-dark-page',
    );
  });
});

// FR14: the card's text takes the on-color of the side it picks, so a caller's
// text follows it. Core's defaults set no media-side text of their own, so
// without this the card paints the page scheme's text (3.61:1 on the dark
// error card).
describe('Toast text on its media side', () => {
  const onDarkText = stylex
    .props(
      stylex.create({
        text: {'--color-text-primary': colorVars['--color-on-dark']},
      }).text,
    )
    .className!.split(' ')
    .filter(name => !name.includes('__'));

  const markup = (type: 'info' | 'error') =>
    renderToStaticMarkup(
      <Toast
        type={type}
        body="Changes saved"
        isAutoHide={false}
        autoHideDuration={0}
        onDismiss={() => {}}
      />,
    );

  it("gives a dark error card the dark side's on-color text", () => {
    const html = markup('error');
    const inside = html.slice(html.indexOf('data-astryx-media='));
    for (const name of onDarkText) {
      expect(inside).toContain(name);
    }
  });

  it('keeps the ambient text on a server render whose two sides differ', () => {
    // Core's info surface is dark in light mode and light in dark mode, so a
    // system-mode server render does not know the reader's side.
    const html = markup('info');
    const inside = html.slice(html.indexOf('data-astryx-media='));
    for (const name of onDarkText) {
      expect(inside).not.toContain(name);
    }
  });
});
