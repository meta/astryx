// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sharedContext.test.ts
 * @input Chart's private contexts, loaded as the package and as a second
 *   module evaluation (a module copy), on one React and on a second React
 * @output Proof that copies on one React share each of Chart's contexts, and
 *   that a copy on another React gets contexts of its own
 * @position Charts unit tests for Chart's contexts, which Core's
 *   shared-context helper registers. Module-copy tests: they load the
 *   modules again; they do not run the swizzle CLI.
 */

import {createRequire} from 'node:module';
import type * as ReactModule from 'react';
import {describe, expect, it, vi} from 'vitest';
import type * as ChartContextModule from './ChartContext';

/** A new evaluation of a module on the current React. */
async function freshInstance<T>(load: () => Promise<T>): Promise<T> {
  vi.resetModules();
  return load();
}

/**
 * A second instance of React. Node keeps one instance per resolved file, so
 * drop React's files from the require cache, load it again, then put the
 * first instance back.
 */
function secondReact(): typeof ReactModule {
  const require = createRequire(import.meta.url);
  const isReactFile = (file: string) =>
    /[\\/]node_modules[\\/]react[\\/]/.test(file);
  const saved = Object.keys(require.cache)
    .filter(isReactFile)
    .map(file => [file, require.cache[file]] as const);
  for (const [file] of saved) {
    Reflect.deleteProperty(require.cache, file);
  }
  try {
    return require('react') as typeof ReactModule;
  } finally {
    for (const [file, module] of saved) {
      require.cache[file] = module;
    }
  }
}

const contextsOf = (chart: typeof ChartContextModule) => [
  chart.ChartProvider,
  chart.ChartValueTextContext,
  chart.ChartPointModeContext,
];

describe('Chart contexts shared by module copies', () => {
  it('gives copies on one React the same three contexts', async () => {
    const pkg = await freshInstance(async () => import('./ChartContext'));
    const copy = await freshInstance(async () => import('./ChartContext'));
    expect(copy).not.toBe(pkg);
    expect(contextsOf(copy)).toEqual(contextsOf(pkg));
    contextsOf(copy).forEach((context, i) =>
      expect(context).toBe(contextsOf(pkg)[i]),
    );
  });

  it('gives a copy on another React contexts of its own', async () => {
    const pkg = await freshInstance(async () => import('./ChartContext'));
    const otherReact = secondReact();
    expect(otherReact.createContext).not.toBe(
      (await import('react')).createContext,
    );
    vi.resetModules();
    vi.doMock('react', () => ({...otherReact, default: otherReact}));
    let onOtherReact: typeof ChartContextModule;
    try {
      onOtherReact = await import('./ChartContext');
    } finally {
      vi.doUnmock('react');
    }
    contextsOf(onOtherReact).forEach((context, i) =>
      expect(context).not.toBe(contextsOf(pkg)[i]),
    );
    // Two copies on that other React share its contexts.
    vi.resetModules();
    vi.doMock('react', () => ({...otherReact, default: otherReact}));
    try {
      const again = await import('./ChartContext');
      contextsOf(again).forEach((context, i) =>
        expect(context).toBe(contextsOf(onOtherReact)[i]),
      );
    } finally {
      vi.doUnmock('react');
    }
  });
});
