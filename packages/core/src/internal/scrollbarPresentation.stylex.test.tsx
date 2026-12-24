// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollbarPresentation.stylex.test.tsx
 * @input The drawn track and thumb styles, rendered with StyleX's runtime
 * @output Checks the token the drawn thumb paints against the injected CSS
 * @position Unit test beside scrollbarPresentation.stylex.ts
 */

import {render, screen} from '@testing-library/react';
import * as stylex from '@stylexjs/stylex';
import {describe, expect, it} from 'vitest';
import {getAllInjectedCss} from '../__tests__/forcedColors';
import {scrollbarPresentationStyles} from './scrollbarPresentation.stylex';

function renderDrawnBar() {
  render(
    <div
      data-testid="track"
      {...stylex.props(scrollbarPresentationStyles.drawnTrack)}>
      <div
        data-testid="thumb"
        {...stylex.props(scrollbarPresentationStyles.drawnThumb)}
      />
    </div>,
  );
  return {
    track: screen.getByTestId('track'),
    thumb: screen.getByTestId('thumb'),
  };
}

function carriesRule(element: HTMLElement, pattern: RegExp): boolean {
  return [...getAllInjectedCss().matchAll(pattern)].some(match =>
    element.classList.contains(match[1]),
  );
}

describe('scrollbarPresentation drawn bar', () => {
  it('paints the thumb in the secondary text color', () => {
    const {thumb} = renderDrawnBar();
    expect(
      carriesRule(
        thumb,
        /(?:^|\})\s*\.([\w-]+)[^{]*\{[^{}]*background-color:\s*var\(--color-text-secondary\)/g,
      ),
    ).toBe(true);
  });
});
