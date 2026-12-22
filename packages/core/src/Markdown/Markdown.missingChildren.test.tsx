// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Markdown.missingChildren.test.tsx
 * @input Markdown rendered without a required prop
 * @output In development, the error names the component, the prop and the
 *   fix. In production, the component throws as it did before, and the
 *   bundle carries no check or message.
 * @position Tests; required-prop errors
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, render} from '@testing-library/react';
import type {ComponentType, ReactElement, ReactNode} from 'react';
import {bundleCoreExport} from '../utils/__tests__/devBundle';
// Load Markdown's module graph before Vitest starts timing the cases.
import {Markdown} from './Markdown';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

type Loose = ComponentType<Record<string, unknown> & {children?: ReactNode}>;

const CASES: {
  id: string;
  name: string;
  module: string;
  component: Loose;
  element: (C: Loose) => ReactElement;
  message: string;
  productionMessage: string;
}[] = [
  {
    id: 'Markdown',
    name: 'Markdown',
    module: 'Markdown/Markdown',
    component: Markdown as unknown as Loose,
    element: C => <C />,
    message:
      "Markdown: `children` is required: the Markdown source as a string, for example <Markdown>{'# Title'}</Markdown>.",
    productionMessage: "Cannot read properties of undefined (reading 'length')",
  },
];

/** The message a render throws, or null when it does not throw. */
function thrownBy(element: ReactElement): string | null {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    render(element);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** The part of the message the component passes to devPropError. */
function phraseOf(message: string): string {
  const afterProp = message.slice(
    message.indexOf('`', message.indexOf('`') + 1) + 1,
  );
  return afterProp.trim();
}

describe.each(CASES)('$id without its required prop', c => {
  it('names the prop and the fix', () => {
    expect(thrownBy(c.element(c.component))).toBe(c.message);
  });

  it('throws in production as it did before', () => {
    // Markdown checks NODE_ENV during render.
    vi.stubEnv('NODE_ENV', 'production');
    expect(thrownBy(c.element(c.component))).toBe(c.productionMessage);
  });

  it('keeps the message in a development bundle only', () => {
    const phrase = phraseOf(c.message);
    expect(bundleCoreExport(c.module, c.name, 'development')).toContain(phrase);
    expect(bundleCoreExport(c.module, c.name, 'production')).not.toContain(
      phrase,
    );
  });
});
