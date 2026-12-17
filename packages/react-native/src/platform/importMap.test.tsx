// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The import map behind the Babel import rewrite (babel/import-map.json, generated beside the root barrel): every value
 * the root exports is declared by the module the map names — the same binding, by identity — and the one-button sample
 * (AstryxAppRoot + Button + neutralTheme) renders from the mapped modules alone, in a module registry where the root
 * barrel was never loaded (what a consumer app with the plugin runs).
 */
import path from 'path';
import React from 'react';
import renderer from 'react-test-renderer';
import map from '../../babel/import-map.json';
import * as root from '../index';

const PACKAGE = path.resolve(__dirname, '../..');
/** The mapped module's export for a root name (`module#name` names the declaring name). */
function mapped(name: string): unknown {
  const entry = String(map.modules[name as keyof typeof map.modules]);
  const hash = entry.indexOf('#');
  const file = hash === -1 ? entry : entry.slice(0, hash);
  const declared = hash === -1 ? name : entry.slice(hash + 1);
  return (require(path.join(PACKAGE, file)) as Record<string, unknown>)[
    declared
  ];
}

describe('the import map', () => {
  it('names every value the root barrel exports, and each mapped module exports that same binding', () => {
    const rootValues = Object.entries(root).filter(
      ([, value]) => value !== undefined,
    );
    const missing = rootValues
      .filter(([name]) => !(name in map.modules))
      .map(([name]) => name);
    expect(missing).toEqual([]);
    const different: string[] = [];
    for (const [name, value] of rootValues) {
      if (mapped(name) !== value) {
        different.push(name);
      }
    }
    expect(different).toEqual([]);
    expect(rootValues.length).toBeGreaterThan(300);
  });

  it('renders the one-button sample from the mapped modules alone (no root barrel in the registry)', () => {
    let text = '';
    // An isolated registry: React, the renderer and the three mapped modules load fresh, the root barrel never does.
    jest.isolateModules(() => {
      const IsolatedReact = require('react') as typeof React;
      const IsolatedRenderer =
        require('react-test-renderer') as typeof renderer;
      const AstryxAppRoot = mapped('AstryxAppRoot') as React.ComponentType<{
        theme: unknown;
        children?: React.ReactNode;
      }>;
      const Button = mapped('Button') as React.ComponentType<{
        label: string;
        onClick: () => void;
      }>;
      const neutralTheme = mapped('neutralTheme');
      let tree!: renderer.ReactTestRenderer;
      IsolatedRenderer.act(() => {
        tree = IsolatedRenderer.create(
          IsolatedReact.createElement(
            AstryxAppRoot,
            {theme: neutralTheme},
            IsolatedReact.createElement(Button, {
              label: 'Hello',
              onClick: () => undefined,
            }),
          ),
        );
      });
      text = JSON.stringify(tree.toJSON());
      IsolatedRenderer.act(() => tree.unmount());
    });
    expect(text).toContain('Hello');
  });
});
