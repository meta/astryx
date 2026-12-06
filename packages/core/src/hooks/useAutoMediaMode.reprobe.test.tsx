// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useAutoMediaMode.reprobe.test.tsx
 * @input useSurfaceMediaMode on a painted surface, under a Theme and with no
 *   Theme above, and a spy on the color probe it adds
 * @output Tests that the measurement probes again when the theme or the color
 *   mode changes, and only then, for an unchanged backdrop
 * @position Unit tests for hooks/useAutoMediaMode.ts's cache key
 */

import {useRef} from 'react';
import {act, render} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Theme} from '../theme/Theme';
import {defineTheme} from '../theme/defineTheme';
import {useSurfaceMediaMode} from './useAutoMediaMode';
import {pickInvertedSide} from './mediaSide';

const oneTheme = defineTheme({name: 'one', tokens: {}});
const otherTheme = defineTheme({name: 'other', tokens: {}});

function Surface() {
  const ref = useRef<HTMLDivElement>(null);
  useSurfaceMediaMode(ref, true, pickInvertedSide);
  return (
    <div
      ref={ref}
      style={{backgroundColor: '#0A1317', backgroundImage: 'none'}}
    />
  );
}

/** Counts the hidden probes the measurement adds. */
function countProbes() {
  const createElement = document.createElement.bind(document);
  let probes = 0;
  vi.spyOn(document, 'createElement').mockImplementation(
    (tag: string, options?: ElementCreationOptions) => {
      if (tag === 'span') {
        probes += 1;
      }
      return createElement(tag, options);
    },
  );
  return () => probes;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('data-theme');
});

describe('useAutoMediaMode cache key', () => {
  it('probes again when the Theme or its mode changes, and not on a render that changes neither', () => {
    const probes = countProbes();
    const {rerender} = render(
      <Theme theme={oneTheme} mode="light">
        <Surface />
      </Theme>,
    );
    const first = probes();
    expect(first).toBeGreaterThan(0);

    rerender(
      <Theme theme={oneTheme} mode="light">
        <Surface />
      </Theme>,
    );
    expect(probes()).toBe(first);

    rerender(
      <Theme theme={oneTheme} mode="dark">
        <Surface />
      </Theme>,
    );
    const afterMode = probes();
    expect(afterMode).toBeGreaterThan(first);

    rerender(
      <Theme theme={otherTheme} mode="dark">
        <Surface />
      </Theme>,
    );
    expect(probes()).toBeGreaterThan(afterMode);
  });

  it('with no Theme above, probes again when <html data-theme> changes', async () => {
    document.documentElement.setAttribute('data-theme', 'light');
    const probes = countProbes();
    render(<Surface />);
    const first = probes();
    expect(first).toBeGreaterThan(0);

    await act(async () => {
      document.documentElement.setAttribute('data-theme', 'dark');
    });
    expect(probes()).toBeGreaterThan(first);
  });
});
