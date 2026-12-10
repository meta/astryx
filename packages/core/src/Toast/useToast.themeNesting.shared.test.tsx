// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useToast.themeNesting.shared.test.tsx
 * @input Fresh loads of useToast and theme/Theme, useToast first
 * @output Tests that useToast registers the same ThemeNestingContext that
 *   Theme reads, with the same default
 * @position Testing; useToast declares Theme's shared nesting context itself
 *   so that it does not import Theme. Whichever module loads first creates
 *   the context, so a different name, version or default breaks a root Theme.
 */

import {render, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

const KEY = Symbol.for('@astryxdesign/core/context/ThemeNestingContext/v1');

/** A fresh page: no module loaded and no shared nesting context registered. */
async function freshPage() {
  vi.resetModules();
  const realm = await import('../utils/sharedRealm');
  realm.resetSharedStateForTest('context/ThemeNestingContext/');
}

afterEach(freshPage);

describe('ThemeNestingContext when useToast loads before Theme', () => {
  it('useToast registers the context that Theme then reads', async () => {
    await freshPage();
    await import('./useToast');
    const registered = (globalThis as Record<symbol, unknown>)[KEY];
    expect(registered).toBeInstanceOf(WeakMap);
    const {createContext} = await import('react');
    const {ThemeNestingContext} = await import('../theme/Theme');
    expect((registered as WeakMap<object, unknown>).get(createContext)).toBe(
      ThemeNestingContext,
    );
  });

  it('a root Theme still writes <html>', async () => {
    await freshPage();
    await import('./useToast');
    const {Theme} = await import('../theme/Theme');
    const {defineTheme} = await import('../theme/defineTheme');
    const probe = defineTheme({name: 'nesting-order-probe', tokens: {}});
    render(
      <Theme theme={probe} mode="dark">
        <span>content</span>
      </Theme>,
    );
    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute(
        'data-astryx-theme',
        'nesting-order-probe',
      );
    });
  });
});
