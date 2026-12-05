// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Toast.mediaSurface.dom.test.tsx
 * @input Toast server markup under a theme whose inverted surface is dark in
 *   both modes
 * @output Proves the Toast's media surface names its side in the public
 *   `data-astryx-media` attribute, in light and dark mode, for each type
 * @position SSR test for the Toast's static media surface
 */

import {describe, expect, it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {Theme, defineTheme} from '../theme';
import {Toast} from './Toast';

/** A theme whose inverted surface is dark in both modes, so the side is fixed. */
const fixedDarkSide = {
  ...defineTheme({
    name: 'toast-fixed-dark-side',
    tokens: {
      '--color-background-inverted': ['#0a1317', '#0a1317'],
      '--color-on-dark': ['#ffffff', '#ffffff'],
      '--color-on-light': ['#111111', '#111111'],
    },
  }),
  __built: true as const,
};

describe('Toast on the static media surface', () => {
  it.each([
    ['info', 'light'],
    ['info', 'dark'],
    ['error', 'light'],
    ['error', 'dark'],
  ] as const)('a %s toast in %s mode names the dark side', (type, mode) => {
    const markup = renderToStaticMarkup(
      <Theme theme={fixedDarkSide} mode={mode}>
        <Toast
          type={type}
          body="Changes saved"
          isAutoHide={false}
          autoHideDuration={0}
          onDismiss={() => {}}
        />
      </Theme>,
    );
    expect(markup.match(/data-astryx-media="([a-z]+)"/g)).toEqual([
      'data-astryx-media="dark"',
    ]);
  });
});
