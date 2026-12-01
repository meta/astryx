// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tooltip.mediaTheme.test.tsx
 * @input Tooltip with `Text` content under themes whose inverted surface is
 *   dark or light, in either color mode
 * @output Proves that the supplied content renders with a media side, so
 *   token-colored content such as `Text` does not take the surface's own
 *   color. jsdom paints no surface, so these cases read the side the theme's
 *   inverted surface gives once the side module has loaded; the Chromium
 *   contrast spec measures every shipped theme
 * @position Unit test for the tooltip content's media context
 */

import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Theme, defineTheme} from '../theme';
import {Text} from '../Text/Text';
import {MediaTheme} from '../theme/MediaTheme';
import {Tooltip} from './Tooltip';
import {preloadTooltipMediaSide} from './TooltipMediaContent';

/** A theme whose inverted surface is `surface` in both modes. */
const withSurface = (surface: string) => ({
  ...defineTheme({
    name: `tooltip-surface-${surface.replace(/[^a-z0-9]+/gi, '-')}`,
    tokens: {
      '--color-background-inverted': [surface, surface],
      '--color-on-dark': ['#ffffff', '#ffffff'],
      '--color-on-light': ['#111111', '#111111'],
    },
  }),
  __built: true as const,
});

/** A theme whose inverted surface is `light` on a light page, else `dark`. */
const withSurfaces = (light: string, dark: string) => ({
  ...defineTheme({
    name: `tooltip-surfaces-${light}-${dark}`.replace(/[^a-z0-9-]+/gi, '-'),
    tokens: {
      '--color-background-inverted': [light, dark],
      '--color-on-dark': ['#ffffff', '#ffffff'],
      '--color-on-light': ['#111111', '#111111'],
    },
  }),
  __built: true as const,
});

/** The reader prefers a dark scheme. */
const preferDark = () => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
};

const mediaOfContent = (
  theme: ReturnType<typeof withSurface> | null,
  mode: 'light' | 'dark' | 'system',
) => {
  const tooltip = (
    <Tooltip content={<Text type="body">Content text</Text>} isDefaultOpen>
      <button type="button">Trigger</button>
    </Tooltip>
  );
  render(
    theme == null ? (
      tooltip
    ) : (
      <Theme theme={theme} mode={mode}>
        {tooltip}
      </Theme>
    ),
  );
  return screen
    .getByText('Content text')
    .closest('[data-astryx-media]')
    ?.getAttribute('data-astryx-media');
};

describe('Tooltip content media context', () => {
  beforeAll(async () => {
    await preloadTooltipMediaSide();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('a dark inverted surface gives Text content light text in a light page', () => {
    expect(mediaOfContent(withSurface('#0a1317'), 'light')).toBe('dark');
  });

  it('a light inverted surface gives Text content dark text', () => {
    expect(mediaOfContent(withSurface('#f4f0e8'), 'dark')).toBe('light');
  });

  it('an inverted surface the side rule cannot read takes the side opposite the color mode', () => {
    expect(mediaOfContent(withSurface('rgb(10 19 23 / 50%)'), 'light')).toBe(
      'dark',
    );
  });

  it('a light inverted surface in a light page gives Text content dark text', () => {
    expect(mediaOfContent(withSurface('#e8f1f6'), 'light')).toBe('light');
  });

  it('a system Theme on a dark scheme takes the side of its dark-page surface', () => {
    preferDark();
    expect(mediaOfContent(withSurfaces('#0a1317', '#f4f0e8'), 'system')).toBe(
      'light',
    );
  });

  it('with no Theme on a dark preference, Text content takes the side of the dark-page surface', () => {
    preferDark();
    expect(mediaOfContent(null, 'system')).toBe('light');
  });

  it('content that holds a MediaTheme keeps its own side for what it holds', () => {
    render(
      <Theme theme={withSurface('#0a1317')} mode="light">
        <Tooltip
          content={
            <MediaTheme mode="light">
              <Text type="body">Own context</Text>
            </MediaTheme>
          }
          isDefaultOpen>
          <button type="button">Trigger</button>
        </Tooltip>
      </Theme>,
    );
    const text = screen.getByText('Own context');
    const media = text.closest('[data-astryx-media]');
    expect(media?.getAttribute('data-astryx-media')).toBe('light');
  });
});
