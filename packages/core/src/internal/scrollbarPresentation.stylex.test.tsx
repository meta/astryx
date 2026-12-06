// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollbarPresentation.stylex.test.tsx
 * @input The drawn track and thumb styles, rendered with StyleX's runtime
 * @output Checks the token the drawn thumb paints and its coarse-pointer
 *   rules against the injected CSS
 * @position Unit test beside scrollbarPresentation.stylex.ts; the 3:1 of
 *   the token is checked in theme/contrast.test.ts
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
  it('paints the thumb in the control edge color', () => {
    const {thumb} = renderDrawnBar();
    expect(
      carriesRule(
        thumb,
        /(?:^|\})\s*\.([\w-]+)[^{]*\{[^{}]*background-color:\s*var\(--color-border-control\)/g,
      ),
    ).toBe(true);
  });

  it('hides the thumb under a coarse pointer', () => {
    const {thumb} = renderDrawnBar();
    expect(
      carriesRule(
        thumb,
        /@media \(pointer:\s*coarse\)[^{]*\{\s*\.([\w-]+)[^{]*\{[^{}]*opacity:\s*0\b/g,
      ),
    ).toBe(true);
  });

  it('stops the track taking pointer input under a coarse pointer', () => {
    const {track} = renderDrawnBar();
    expect(
      carriesRule(
        track,
        /@media \(pointer:\s*coarse\)[^{]*\{\s*\.([\w-]+)[^{]*\{[^{}]*pointer-events:\s*none/g,
      ),
    ).toBe(true);
  });
});
