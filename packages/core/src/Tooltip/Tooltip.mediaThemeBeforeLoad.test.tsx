// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tooltip.mediaThemeBeforeLoad.test.tsx
 * @input Tooltip with `Text` content while its media side module has not
 *   loaded, under light, dark and system Themes and with no Theme
 * @output Proves that, before the side module loads, the content takes no
 *   media side, so its text and icon tokens take the surface's own text color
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

  for (const mode of ['light', 'dark', 'system', null] as const) {
    it(`Text content takes no media side (${mode ?? 'no Theme'})`, () => {
      if (mode === 'system' || mode == null) {
        preferDark();
      }
      expect(mediaOfContent(mode)).toBeUndefined();
    });
  }
});
