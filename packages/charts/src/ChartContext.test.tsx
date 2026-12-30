// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A swizzled copy loads its own instance of the Charts modules beside the
 * package's. These tests load a second instance of the context module, as a
 * copy does, and check that the copy and the package still share each context
 * (spec:AST-110 FR3).
 */

import {createRequire} from 'node:module';
import {render, screen} from '@testing-library/react';
import {use} from 'react';
import type * as ReactModule from 'react';
import {describe, expect, it, vi} from 'vitest';
import type {ChartContext} from './types';

/** A new instance of a module, as a swizzled copy of it loads. */
async function freshInstance<T>(load: () => Promise<T>): Promise<T> {
  vi.resetModules();
  return load();
}

const loadContextModule = async () => import('./ChartContext');

describe('chart contexts shared by a swizzled copy and the package', () => {
  it('two instances of the context module give one context of each kind', async () => {
    const pkg = await freshInstance(loadContextModule);
    const copy = await freshInstance(loadContextModule);
    // Two module instances, as a copy and the package are.
    expect(copy).not.toBe(pkg);
    expect(copy.ChartProvider).toBe(pkg.ChartProvider);
    expect(copy.ChartValueTextContext).toBe(pkg.ChartValueTextContext);
  });

  it("the package's Chart provider reaches a copied consumer, and a copied provider reaches the package's", async () => {
    const pkg = await freshInstance(loadContextModule);
    const copy = await freshInstance(loadContextModule);
    const value = {} as ChartContext;
    function Probe({read, id}: {read: () => ChartContext; id: string}) {
      return <span data-testid={id}>{String(read() === value)}</span>;
    }
    render(
      <>
        <pkg.ChartProvider value={value}>
          <Probe id="copied-consumer" read={copy.useChart} />
        </pkg.ChartProvider>
        <copy.ChartProvider value={value}>
          <Probe id="package-consumer" read={pkg.useChart} />
        </copy.ChartProvider>
      </>,
    );
    expect(screen.getByTestId('copied-consumer').textContent).toBe('true');
    expect(screen.getByTestId('package-consumer').textContent).toBe('true');
  });

  it("the package's value-text context reaches a copied consumer", async () => {
    const pkg = await freshInstance(loadContextModule);
    const copy = await freshInstance(loadContextModule);
    const value = {} as NonNullable<
      React.ContextType<typeof pkg.ChartValueTextContext>
    >;
    function CopiedConsumer() {
      return (
        <span data-testid="probe">
          {String(use(copy.ChartValueTextContext) === value)}
        </span>
      );
    }
    render(
      <pkg.ChartValueTextContext value={value}>
        <CopiedConsumer />
      </pkg.ChartValueTextContext>,
    );
    expect(screen.getByTestId('probe').textContent).toBe('true');
  });
});

describe('chart contexts on two Reacts in one process', () => {
  /**
   * A second instance of React, as a server that loads two React copies has.
   * Node keeps one instance per resolved file, so drop React's files from
   * the require cache, load it again, then put the first instance back.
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

  it('gives a copy on another React a context of its own', async () => {
    const otherReact = secondReact();
    const onThisReact = await freshInstance(loadContextModule);
    vi.resetModules();
    vi.doMock('react', () => ({...otherReact, default: otherReact}));
    let onOtherReact: Awaited<ReturnType<typeof loadContextModule>>;
    try {
      onOtherReact = await loadContextModule();
    } finally {
      vi.doUnmock('react');
    }
    expect(onOtherReact.ChartProvider).not.toBe(onThisReact.ChartProvider);
    expect(onOtherReact.ChartValueTextContext).not.toBe(
      onThisReact.ChartValueTextContext,
    );
    // A second copy on that React shares its context.
    vi.resetModules();
    vi.doMock('react', () => ({...otherReact, default: otherReact}));
    try {
      expect((await loadContextModule()).ChartProvider).toBe(
        onOtherReact.ChartProvider,
      );
    } finally {
      vi.doUnmock('react');
    }
  });
});
