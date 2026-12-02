// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tooltip.mediaTheme.test.tsx
 * @input Tooltip with `Text` content, with its side module loaded, under
 *   light, dark and system Themes and with no Theme
 * @output Proves that before a measurement the content takes no media side,
 *   so its text and icon tokens take the surface's own text color, and that a
 *   MediaTheme inside the content keeps its own side. jsdom paints no
 *   surface, so it never measures; the Chromium contrast spec measures every
 *   shipped theme, before and after the side module loads
 * @position Unit test for the tooltip content's media context
 */

import {beforeAll, describe, expect, it} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Theme, defineTheme} from '../theme';
import {Text} from '../Text/Text';
import {MediaTheme} from '../theme/MediaTheme';
import {Tooltip} from './Tooltip';
import {preloadTooltipMediaSide} from './TooltipMediaContent';

const theme = {
  ...defineTheme({
    name: 'tooltip-media-loaded',
    tokens: {'--color-background-inverted': ['#0a1317', '#f4f0e8']},
  }),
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
  return screen.getByText('Content text').closest('[data-astryx-media]');
};

describe('Tooltip content media context, side module loaded', () => {
  beforeAll(async () => {
    await preloadTooltipMediaSide();
  });

  for (const mode of ['light', 'dark', 'system', null] as const) {
    it(`before a measurement, Text content takes no media side (${mode ?? 'no Theme'})`, () => {
      expect(mediaOfContent(mode)).toBeNull();
    });
  }

  it('content that holds a MediaTheme keeps its own side for what it holds', () => {
    render(
      <Theme theme={theme} mode="light">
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
    const media = screen
      .getByText('Own context')
      .closest('[data-astryx-media]');
    expect(media?.getAttribute('data-astryx-media')).toBe('light');
  });
});
