// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Spinner.ssr.test.tsx
 * @input Spinner server markup (`renderToString`)
 * @output Proves the server markup draws the ring before any stylesheet loads:
 *   the size's own arc dash, the frame size and the progressbar name
 * @position SSR acceptance test for Spinner; Spinner.test.tsx hydrates the
 *   same markup
 */

import {describe, expect, it} from 'vitest';
import {renderToString} from 'react-dom/server';
import {Spinner} from './Spinner';
import {SPINNER_ARC_FRACTION} from './spinnerRotor';

/** sm/md/lg/xl diameters and stroke widths, as Spinner.tsx defines them. */
const SIZES = {
  sm: {diameter: 10, border: 2},
  md: {diameter: 14, border: 3},
  lg: {diameter: 18, border: 3},
  xl: {diameter: 28, border: 4},
} as const;

const attributesOf = (markup: string, tag: string) =>
  [...markup.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'g'))].map(
    ([, attributes]) =>
      Object.fromEntries(
        [...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, n, v]) => [
          n,
          v,
        ]),
      ),
  );

describe('Spinner server render', () => {
  it.each(Object.entries(SIZES))(
    'draws the %s ring with no stylesheet',
    (size, {diameter, border}) => {
      const markup = renderToString(
        <Spinner size={size as keyof typeof SIZES} />,
      );
      const [progressbar] = attributesOf(markup, 'span');
      expect(progressbar.role).toBe('progressbar');
      expect(progressbar['aria-label']).toBe('Loading');
      const [track, arc] = attributesOf(markup, 'circle');
      const circumference = Math.PI * diameter;
      expect(arc['stroke-dasharray']).toBe(
        `${circumference * SPINNER_ARC_FRACTION} ${circumference * (1 - SPINNER_ARC_FRACTION)}`,
      );
      expect(arc['stroke-width']).toBe(String(border));
      expect(track['stroke-dasharray']).toBeUndefined();
      // The frame holds the ring and the stroke on each side of it. The arc
      // fills it; the track is zero-sized until a stylesheet sizes both, so
      // the bare markup draws one ring, not two discs side by side.
      const frame = diameter + border * 2;
      const [trackSvg, arcSvg] = attributesOf(markup, 'svg');
      expect([arcSvg.width, arcSvg.height]).toEqual([
        String(frame),
        String(frame),
      ]);
      expect([trackSvg.width, trackSvg.height]).toEqual(['0', '0']);
      expect(progressbar.style).toContain(`${frame}px`);
    },
  );
});
