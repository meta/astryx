// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Selector.missingOptions.test.tsx
 * @input Selector and MultiSelector rendered without an `options` array
 * @output In development, the error names the component, the prop and the
 *   fix. In production, the component behaves as it did before, and the
 *   bundle carries no check or message.
 * @position Tests; the Selector family's required-prop errors
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, render} from '@testing-library/react';
import type {ComponentType, ReactNode} from 'react';
import {Selector} from './Selector';
import {MultiSelector} from '../MultiSelector/MultiSelector';
import {bundleCoreExport} from '../utils/__tests__/devBundle';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

type Loose = ComponentType<Record<string, unknown> & {children?: ReactNode}>;

/** The message a render throws, or null when it does not throw. */
function thrownBy(render: () => unknown): string | null {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    render();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

const CASES = [
  {
    name: 'Selector',
    component: Selector,
    module: 'Selector/Selector',
    load: async () => (await import('./Selector')).Selector,
  },
  {
    name: 'MultiSelector',
    component: MultiSelector,
    module: 'MultiSelector/MultiSelector',
    load: async () =>
      (await import('../MultiSelector/MultiSelector')).MultiSelector,
  },
];
const PHRASE = 'does not read <option> children';

// Keep the cold module load out of the development assertions' time budget.
describe.each(CASES)('$name without options', testCase => {
  const {name, component, module, load} = testCase;
  const Component = component as unknown as Loose;

  it('names the component, the prop and the fix when given <option> children', () => {
    const message = thrownBy(() =>
      render(
        <Component label="City" value={null} onChange={() => {}}>
          <option value="nyc">New York</option>
        </Component>,
      ),
    );
    expect(message).toBe(
      `${name}: \`options\` must be an array of options, for example options={[{value: 'nyc', label: 'New York'}]}. ${name} does not read <option> children.`,
    );
  });

  it('names the prop when options is an object', () => {
    const message = thrownBy(() =>
      render(
        <Component
          label="City"
          options={{nyc: 'New York'}}
          value={null}
          onChange={() => {}}
        />,
      ),
    );
    expect(message).toMatch(new RegExp(`^${name}: \`options\` must be`));
  });

  it('keeps the production behavior', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.resetModules();
    const ProductionComponent = (await load()) as unknown as Loose;
    const message = thrownBy(() =>
      render(
        <ProductionComponent label="City" value={null} onChange={() => {}} />,
      ),
    );
    expect(message).toBe('options is not iterable');
  });

  it('keeps the message in a development bundle only', () => {
    expect(bundleCoreExport(module, name, 'development')).toContain(PHRASE);
    expect(bundleCoreExport(module, name, 'production')).not.toContain(PHRASE);
  });
});
