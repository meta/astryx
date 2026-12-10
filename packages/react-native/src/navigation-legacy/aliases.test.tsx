// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The deprecated `./navigation-legacy` entry's aliases keep the shapes apps still on React Navigation read. Its options
 * hook gives React Navigation a whole theme (colors AND fonts: React Navigation 7+ reads `theme.fonts.regular`), as the
 * entry's hook did before build 59; a theme without fonts crashed preview-hello's NavigationContainer at first render.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {AstryxProvider, neutralTheme} from '../index';
import {useAstryxNavigationOptions} from './index';

describe('useAstryxNavigationOptions (deprecated)', () => {
  it('gives a whole React Navigation theme (colors and fonts) beside the stack, tab and sheet options', () => {
    let seen: ReturnType<typeof useAstryxNavigationOptions> | undefined;
    function Read() {
      seen = useAstryxNavigationOptions();
      return null;
    }
    act(() => {
      renderer.create(
        <AstryxProvider theme={neutralTheme} mode="light">
          <Read />
        </AstryxProvider>,
      );
    });
    expect(seen?.theme.colors).toBeDefined();
    expect(seen?.theme.fonts.regular).toMatchObject({
      fontWeight: expect.any(String),
    });
    expect(seen?.theme.fonts.bold).toBeDefined();
    expect(seen?.stack).toBeDefined();
    expect(seen?.tabs).toBeDefined();
    expect(seen?.sheet).toBeDefined();
  });
});
