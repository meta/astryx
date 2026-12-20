// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, expect, it} from 'vitest';
import {firstSequentiallyFocusable} from '../BottomSheet/bottomSheetStack';
import {tabbablesIn} from '../DropdownMenu/menuRegionStops';
import {focusableWithin} from '../utils/focusReturn';
import {getFocusableElements, isRendered} from './focusableSelector';

const mounted: HTMLElement[] = [];

function mount(html: string): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.append(container);
  mounted.push(container);
  return container;
}

function labels(elements: ReadonlyArray<Element>): (string | null)[] {
  return elements.map(element => element.textContent);
}

afterEach(() => {
  for (const container of mounted.splice(0)) {
    container.remove();
  }
});

// jsdom has no checkVisibility(), so these cases read the ancestor walk that
// engines without it use. A popover stands in with its own `display: none`,
// as jsdom computes for an open popover.
describe('isRendered', () => {
  it('reports an element under a hidden ancestor as not rendered', () => {
    const container = mount('<div hidden><a href="/inside">Inside</a></div>');
    expect(isRendered(container.querySelector('a') as Element)).toBe(false);
  });

  it('reports an element that does not display itself as not rendered, a popover included', () => {
    const container = mount(
      '<a href="/own" style="display: none">Own</a><a href="/popover" popover style="display: none">Popover</a>',
    );
    for (const link of container.querySelectorAll('a')) {
      expect(isRendered(link)).toBe(false);
    }
  });

  it("asks the browser's checkVisibility(), with the visibility property, where it has one", () => {
    const container = mount('<a href="/link">Link</a>');
    const link = container.querySelector('a') as Element;
    const calls: unknown[] = [];
    Object.defineProperty(link, 'checkVisibility', {
      value: (options: unknown) => {
        calls.push(options);
        return false;
      },
    });
    expect(isRendered(link)).toBe(false);
    expect(calls).toEqual([{visibilityProperty: true}]);
  });
});

describe('isRendered on older engines', () => {
  it('reports a visibility: hidden element as not rendered where checkVisibility() ignores its visibility option', () => {
    // Chrome and Edge before 121 have checkVisibility() but not
    // `visibilityProperty`, so it answers true for this element.
    const container = mount(
      '<a href="/hidden" style="visibility: hidden">Hidden</a>',
    );
    const link = container.querySelector('a') as Element;
    Object.defineProperty(link, 'checkVisibility', {value: () => true});
    expect(isRendered(link)).toBe(false);
  });

  it('reports an element inside a closed popover as not rendered where the engine lays out pages', () => {
    // Safari 17.0 to 17.3: no checkVisibility(), but layout and
    // `:popover-open` are real, so a closed popover's display: none counts.
    const container = mount(
      '<div popover style="display: none"><a href="/inside">Inside</a></div>',
    );
    const root = document.documentElement;
    const box = new DOMRect(0, 0, 360, 640);
    Object.defineProperty(root, 'getClientRects', {
      configurable: true,
      value: () => ({length: 1, item: () => box, 0: box}),
    });
    try {
      expect(isRendered(container.querySelector('a') as Element)).toBe(false);
    } finally {
      delete (root as unknown as {getClientRects?: unknown}).getClientRects;
    }
  });

  it('reports an element inside an open dialog that a style keeps at display: none as not rendered where the engine lays out pages', () => {
    const container = mount(
      '<dialog open style="display: none"><a href="/inside">Inside</a></dialog>',
    );
    const root = document.documentElement;
    const box = new DOMRect(0, 0, 360, 640);
    Object.defineProperty(root, 'getClientRects', {
      configurable: true,
      value: () => ({length: 1, item: () => box, 0: box}),
    });
    try {
      expect(isRendered(container.querySelector('a') as Element)).toBe(false);
    } finally {
      delete (root as unknown as {getClientRects?: unknown}).getClientRects;
    }
  });

  it('reports a hidden element that an author style displays as rendered without checkVisibility(), as the browser does', () => {
    // It renders and takes focus. jsdom computes `display: none` for
    // `[hidden]` without the style, so the walk reads the computed display.
    const container = mount(
      '<button hidden style="display: inline-block">Shown</button>',
    );
    expect(isRendered(container.querySelector('button') as Element)).toBe(true);
  });

  it('reports a visibility: collapse element as not rendered without checkVisibility()', () => {
    const container = mount(
      '<a href="/collapsed" style="visibility: collapse">Collapsed</a>',
    );
    expect(isRendered(container.querySelector('a') as Element)).toBe(false);
  });
});

describe('every caller reads one reachability check', () => {
  // A control under a wrapper that does not display, between two that are
  // rendered, and one inside a popover.
  const ROW =
    '<a href="/first">First</a>' +
    '<div style="display: none"><a href="/wrapped">Wrapped</a></div>' +
    '<div popover style="display: none"><a href="/in-popover">In popover</a></div>' +
    '<a href="/last">Last</a>';

  it('the focus trap leaves out the wrapped control', () => {
    expect(labels(getFocusableElements(mount(ROW)))).toEqual([
      'First',
      'In popover',
      'Last',
    ]);
  });

  it("a DropdownMenu's header or footer finds the same stops as the focus trap", () => {
    const region = mount(ROW);
    expect(labels(tabbablesIn(region))).toEqual(
      labels(getFocusableElements(region)),
    );
  });

  it('focus return skips a first stop that is not rendered', () => {
    const container = mount(
      '<div style="display: none"><a href="/wrapped">Wrapped</a></div><a href="/next">Next</a>',
    );
    expect(focusableWithin(container)?.textContent).toBe('Next');
  });

  it("a bottom sheet's first stop skips a control that is not rendered", () => {
    const container = mount(
      '<div style="display: none"><a href="/wrapped">Wrapped</a></div><a href="/next">Next</a>',
    );
    expect(firstSequentiallyFocusable(container)?.textContent).toBe('Next');
  });

  it("a bottom sheet's first stop still counts a control the focus trap leaves out for assistive technology only", () => {
    // Sequential focus navigation, which the bottom sheet mirrors, reaches an
    // aria-hidden control; the focus trap does not.
    const container = mount(
      '<a href="/hidden-from-at" aria-hidden="true">Hidden from AT</a><a href="/next">Next</a>',
    );
    expect(firstSequentiallyFocusable(container)?.textContent).toBe(
      'Hidden from AT',
    );
    expect(labels(getFocusableElements(container))).toEqual(['Next']);
  });
});
