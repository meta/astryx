// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Spinner.ssr.test.tsx
 * @input Spinner server markup and React hydration
 * @output Proves a Spinner renders on the server with its named progressbar,
 *   with and without a label, and hydrates without a recoverable error or a
 *   console error (component:Spinner PR1)
 * @position SSR acceptance test for Spinner
 */

import {act} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {Spinner} from './Spinner';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('Spinner on the server', () => {
  it.each([
    ['without a label', <Spinner key="bare" />, 'Loading'],
    ['with a string label', <Spinner key="label" label="Saving" />, 'Saving'],
  ])(
    'renders a named progressbar %s and hydrates cleanly',
    async (_, element, name) => {
      const html = renderToString(element);
      expect(html).toContain('role="progressbar"');
      expect(html).toContain(`aria-label="${name}"`);

      const container = document.createElement('div');
      container.innerHTML = html;
      document.body.append(container);
      const consoleError = vi.spyOn(console, 'error');
      const onRecoverableError = vi.fn();
      await act(async () => {
        hydrateRoot(container, element, {onRecoverableError});
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(consoleError).not.toHaveBeenCalled();
    },
  );
});
