// Copyright (c) Meta Platforms, Inc. and affiliates.
// @vitest-environment jsdom

/**
 * The useTableSticky example is an orders Table in a Card with a set
 * height. Its sticky prop makes the header stick.
 */

import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import StickyHookUsage from '../../assets/templates/blocks/components/Table/StickyHookUsage';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT =
  true;

let root: Root | null = null;
let container: HTMLElement;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container.remove();
});

describe('StickyHookUsage', () => {
  it('renders the orders with a header row and every order', () => {
    act(() => root!.render(<StickyHookUsage />));
    const table = container.querySelector('table');
    expect(table?.getAttribute('aria-label')).toBe('Orders');
    expect(container.querySelectorAll('thead tr')).toHaveLength(1);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(30);
  });
});
