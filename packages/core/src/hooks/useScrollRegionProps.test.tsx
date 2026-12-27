// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useScrollRegionProps.test.tsx
 * @input LayoutContent, LayoutPanel, StackItem and Section, with the overflow
 *   observer
 *   replaced by one the test drives
 * @output Regression coverage for naming a scrolling region: only while it
 *   scrolls, the caller's role and label first, a translated default, and the
 *   observer stopping
 * @position Unit contract of useScrollRegionProps through its three callers;
 *   the Chromium spec in __tests__ reads the real accessibility tree
 */

import {act, render, screen} from '@testing-library/react';
import {createRef} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import {LayoutContent} from '../Layout/LayoutContent';
import {LayoutPanel} from '../Layout/LayoutPanel';
import {StackItem} from '../Stack/StackItem';
import {Section} from '../Section/Section';

const observers = vi.hoisted(
  () =>
    new Map<
      Element,
      {onChange: (overflows: boolean) => void; stopped: boolean}
    >(),
);

vi.mock('../AppShell/observeMainOverflow', () => ({
  observeMainOverflow: (
    element: Element,
    onChange: (overflows: boolean) => void,
  ) => {
    const entry = {onChange, stopped: false};
    observers.set(element, entry);
    return () => {
      entry.stopped = true;
    };
  },
}));

function setOverflow(element: Element, overflows: boolean) {
  const entry = observers.get(element);
  if (entry == null) {
    throw new Error('the region is not observed');
  }
  act(() => entry.onChange(overflows));
}

afterEach(() => {
  observers.clear();
});

describe('a scrolling LayoutContent', () => {
  it('is a group named "Content" only while it overflows', () => {
    render(<LayoutContent data-testid="region">Body</LayoutContent>);
    const region = screen.getByTestId('region');
    expect(region).not.toHaveAttribute('role');
    expect(region).not.toHaveAttribute('aria-label');

    setOverflow(region, true);
    expect(region).toHaveAttribute('role', 'group');
    expect(region).toHaveAttribute('aria-label', 'Content');

    setOverflow(region, false);
    expect(region).not.toHaveAttribute('role');
    expect(region).not.toHaveAttribute('aria-label');
  });

  it("takes the caller's label, which also names it while it fits", () => {
    render(
      <LayoutContent data-testid="region" label="Messages">
        Body
      </LayoutContent>,
    );
    const region = screen.getByTestId('region');
    expect(region).toHaveAttribute('aria-label', 'Messages');
    expect(region).not.toHaveAttribute('role');

    setOverflow(region, true);
    expect(region).toHaveAttribute('role', 'group');
    expect(region).toHaveAttribute('aria-label', 'Messages');
  });

  it("keeps a caller's landmark role with only the caller's name, and does not observe it", () => {
    render(
      <LayoutContent data-testid="region" role="main">
        Body
      </LayoutContent>,
    );
    const region = screen.getByTestId('region');
    expect(observers.has(region)).toBe(false);
    expect(region).toHaveAttribute('role', 'main');
    expect(region).not.toHaveAttribute('aria-label');
  });

  it('reads the name from the catalog', () => {
    render(
      <InternationalizationProvider
        locale="en"
        overrides={{en: {'@astryx.scrollRegion.label': 'Body text'}}}>
        <LayoutContent data-testid="region">Body</LayoutContent>
      </InternationalizationProvider>,
    );
    const region = screen.getByTestId('region');
    setOverflow(region, true);
    expect(region).toHaveAttribute('aria-label', 'Body text');
  });

  it('is never observed or named when it cannot scroll', () => {
    render(
      <LayoutContent data-testid="region" isScrollable={false}>
        Body
      </LayoutContent>,
    );
    const region = screen.getByTestId('region');
    expect(observers.has(region)).toBe(false);
    expect(region).not.toHaveAttribute('role');
    expect(region).not.toHaveAttribute('aria-label');
  });

  it('leaves the tab index to the browser', () => {
    render(<LayoutContent data-testid="region">Body</LayoutContent>);
    const region = screen.getByTestId('region');
    setOverflow(region, true);
    expect(region).not.toHaveAttribute('tabindex');
  });

  it("still gives the caller's ref the root, and stops observing on unmount", () => {
    const ref = createRef<HTMLDivElement>();
    const {unmount} = render(
      <LayoutContent data-testid="region" ref={ref}>
        Body
      </LayoutContent>,
    );
    const region = screen.getByTestId('region');
    expect(ref.current).toBe(region);
    const entry = observers.get(region);
    expect(entry?.stopped).toBe(false);

    unmount();
    expect(entry?.stopped).toBe(true);
    expect(ref.current).toBeNull();
  });
});

describe('a scrolling LayoutPanel', () => {
  it('is a group named "Content" only while it overflows', () => {
    render(<LayoutPanel data-testid="region">Sections</LayoutPanel>);
    const region = screen.getByTestId('region');
    expect(region).not.toHaveAttribute('role');

    setOverflow(region, true);
    expect(region).toHaveAttribute('role', 'group');
    expect(region).toHaveAttribute('aria-label', 'Content');
  });

  it("keeps the caller's role and label, and does not observe it", () => {
    render(
      <LayoutPanel data-testid="region" label="Sections" role="navigation">
        Sections
      </LayoutPanel>,
    );
    const region = screen.getByTestId('region');
    expect(observers.has(region)).toBe(false);
    expect(region).toHaveAttribute('role', 'navigation');
    expect(region).toHaveAttribute('aria-label', 'Sections');
  });
});

describe('a scrollable StackItem', () => {
  it('is a group named "Content" only while it overflows', () => {
    render(
      <StackItem data-testid="region" isScrollable>
        Items
      </StackItem>,
    );
    const region = screen.getByTestId('region');
    expect(region).not.toHaveAttribute('role');

    setOverflow(region, true);
    expect(region).toHaveAttribute('role', 'group');
    expect(region).toHaveAttribute('aria-label', 'Content');

    setOverflow(region, false);
    expect(region).not.toHaveAttribute('role');
    expect(region).not.toHaveAttribute('aria-label');
  });

  it("keeps the caller's role and aria-label, and its ref", () => {
    const ref = createRef<HTMLElement>();
    render(
      <StackItem
        aria-label="Results"
        data-testid="region"
        isScrollable
        ref={ref}
        role="region">
        Items
      </StackItem>,
    );
    const region = screen.getByTestId('region');
    expect(ref.current).toBe(region);
    expect(observers.has(region)).toBe(false);
    expect(region).toHaveAttribute('role', 'region');
    expect(region).toHaveAttribute('aria-label', 'Results');
  });

  it('keeps the own role of another element, such as a list, and does not observe it', () => {
    render(
      <StackItem as="ul" data-testid="region" isScrollable>
        <li>Item</li>
      </StackItem>,
    );
    const region = screen.getByTestId('region');
    expect(region.tagName).toBe('UL');
    expect(observers.has(region)).toBe(false);
    expect(region).not.toHaveAttribute('role');
    expect(region).not.toHaveAttribute('aria-label');
  });

  it('is never observed or named when it is not scrollable', () => {
    render(<StackItem data-testid="region">Items</StackItem>);
    const region = screen.getByTestId('region');
    expect(observers.has(region)).toBe(false);
    expect(region).not.toHaveAttribute('role');
    expect(region).not.toHaveAttribute('aria-label');
  });
});

describe('a scrollable Section', () => {
  const surfaceOf = (section: HTMLElement) =>
    section.firstElementChild as HTMLElement;

  it('names its scrolling surface "Content" and makes it a Tab stop only while it overflows', () => {
    render(
      <Section data-testid="section" isScrollable>
        Text only
      </Section>,
    );
    const surface = surfaceOf(screen.getByTestId('section'));
    expect(surface).not.toHaveAttribute('role');
    expect(surface).not.toHaveAttribute('tabindex');

    setOverflow(surface, true);
    expect(surface).toHaveAttribute('role', 'group');
    expect(surface).toHaveAttribute('aria-label', 'Content');
    expect(surface).toHaveAttribute('tabindex', '0');

    setOverflow(surface, false);
    expect(surface).not.toHaveAttribute('role');
    expect(surface).not.toHaveAttribute('aria-label');
    expect(surface).not.toHaveAttribute('tabindex');
  });

  it("gives the caller's aria-label to the scrolling surface, not the outer box", () => {
    render(
      <Section aria-label="Inbox" data-testid="section" isScrollable>
        Text only
      </Section>,
    );
    const section = screen.getByTestId('section');
    const surface = surfaceOf(section);
    expect(section).not.toHaveAttribute('aria-label');
    expect(surface).toHaveAttribute('aria-label', 'Inbox');
    setOverflow(surface, true);
    expect(surface).toHaveAttribute('aria-label', 'Inbox');
  });

  it("moves a caller's role and name to the surface together, and is a Tab stop while it overflows", () => {
    render(
      <Section
        aria-label="Inbox"
        data-testid="section"
        isScrollable
        role="region">
        Text only
      </Section>,
    );
    const section = screen.getByTestId('section');
    const surface = surfaceOf(section);
    expect(section).not.toHaveAttribute('role');
    expect(section).not.toHaveAttribute('aria-label');
    expect(surface).toHaveAttribute('role', 'region');
    expect(surface).toHaveAttribute('aria-label', 'Inbox');
    setOverflow(surface, true);
    expect(surface).toHaveAttribute('role', 'region');
    expect(surface).toHaveAttribute('aria-label', 'Inbox');
    expect(surface).toHaveAttribute('tabindex', '0');
  });

  it('names a caller role with no label by the default while it is a Tab stop, except main', () => {
    render(
      <>
        <Section data-testid="region" isScrollable role="region">
          Text only
        </Section>
        <Section data-testid="main" isScrollable role="main">
          Text only
        </Section>
        <Section
          aria-labelledby="heading"
          data-testid="labelled"
          isScrollable
          role="region">
          Text only
        </Section>
      </>,
    );
    const region = surfaceOf(screen.getByTestId('region'));
    const main = surfaceOf(screen.getByTestId('main'));
    const labelled = surfaceOf(screen.getByTestId('labelled'));
    for (const surface of [region, main, labelled]) {
      setOverflow(surface, true);
      expect(surface).toHaveAttribute('tabindex', '0');
    }
    expect(region).toHaveAttribute('role', 'region');
    expect(region).toHaveAttribute('aria-label', 'Content');
    expect(main).toHaveAttribute('role', 'main');
    expect(main).not.toHaveAttribute('aria-label');
    expect(labelled).toHaveAttribute('aria-labelledby', 'heading');
    expect(labelled).not.toHaveAttribute('aria-label');
  });

  it('keeps focus on the surface when it stops overflowing, then drops the Tab stop on blur', () => {
    render(
      <Section data-testid="section" isScrollable>
        Text only
      </Section>,
    );
    const surface = surfaceOf(screen.getByTestId('section'));
    setOverflow(surface, true);
    act(() => surface.focus());
    expect(document.activeElement).toBe(surface);
    setOverflow(surface, false);
    expect(surface).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(surface);
    act(() => surface.blur());
    expect(surface).not.toHaveAttribute('tabindex');
  });

  it('renders no client island, observer or name when it is not scrollable', () => {
    render(
      <Section aria-label="Inbox" data-testid="section">
        Text only
      </Section>,
    );
    const section = screen.getByTestId('section');
    expect(section).toHaveAttribute('aria-label', 'Inbox');
    expect(observers.has(surfaceOf(section))).toBe(false);
    expect(surfaceOf(section)).not.toHaveAttribute('tabindex');
  });
});
