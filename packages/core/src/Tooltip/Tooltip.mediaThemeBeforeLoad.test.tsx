// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tooltip.mediaThemeBeforeLoad.test.tsx
 * @input Tooltip with `Text` content while its media side module has not
 *   loaded, under light, dark and system Themes and with no Theme
 * @output Proves that, before the side module loads, the content takes the
 *   side opposite the scheme the page draws in, the reader's preference
 *   included
 * @position Unit test for the tooltip content's pre-load side. The side
 *   module never loads in this file.
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Theme, defineTheme} from '../theme';
import {Text} from '../Text/Text';
import {Tooltip} from './Tooltip';

vi.mock('./tooltipSurfaceSide', () => {
  throw new Error('the side module does not load in this file');
});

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

const theme = {
  ...defineTheme({name: 'tooltip-before-load', tokens: {}}),
  __built: true as const,
};

const mediaOfContent = (mode: 'light' | 'dark' | 'system' | null) => {
  const tooltip = (
    <Tooltip content={<Text type="body">Content text</Text>} isDefaultOpen>
      <button type="button">Trigger</button>
    </Tooltip>
  );
  render(
    mode == null ? (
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

describe('Tooltip content media side before its module loads', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('a light Theme gives the dark side', () => {
    expect(mediaOfContent('light')).toBe('dark');
  });

  it('a dark Theme gives the light side', () => {
    expect(mediaOfContent('dark')).toBe('light');
  });

  it('a system Theme on a dark scheme gives the light side', () => {
    preferDark();
    expect(mediaOfContent('system')).toBe('light');
  });

  it('no Theme on a dark preference gives the light side', () => {
    preferDark();
    expect(mediaOfContent(null)).toBe('light');
  });
});
