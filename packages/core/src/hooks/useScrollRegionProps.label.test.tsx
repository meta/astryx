// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useScrollRegionProps.label.test.tsx
 * @input useScrollRegionProps in a fresh module graph, with the overflow
 *   observer replaced by one the test drives
 * @output Proof that the translated default name is the same with a
 *   provider, with the default resolver loaded, before it loads and after it
 *   loads late, and through server render and hydration
 * @position Unit contract of the default name's translation paths
 */

import {act, render, screen} from '@testing-library/react';
import {createElement} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';

const observers = vi.hoisted(
  () => new Map<Element, (overflows: boolean) => void>(),
);

vi.mock('../AppShell/observeMainOverflow', () => ({
  observeMainOverflow: (
    element: Element,
    onChange: (overflows: boolean) => void,
  ) => {
    observers.set(element, onChange);
    return () => {};
  },
}));

function overflow(element: Element) {
  const onChange = observers.get(element);
  if (onChange == null) {
    throw new Error('the region is not observed');
  }
  act(() => onChange(true));
}

async function loadRegion() {
  const {useScrollRegionProps} = await import('./useScrollRegionProps');
  return function Region() {
    const region = useScrollRegionProps({isScrollable: true});
    return createElement('div', {
      'data-testid': 'region',
      ref: region.ref,
      role: region.role,
      'aria-label': region['aria-label'],
    });
  };
}

afterEach(() => {
  observers.clear();
  vi.resetModules();
});

describe('the default name of a scroll region', () => {
  it('is "Content" before any translating module loads, and after one loads late', async () => {
    vi.resetModules();
    const {defaultTranslator} = await import('../i18n/defaultTranslator');
    const Region = await loadRegion();
    expect(defaultTranslator.translate).toBeUndefined();
    const {rerender} = render(createElement(Region));
    const region = screen.getByTestId('region');
    overflow(region);
    expect(region).toHaveAttribute('aria-label', 'Content');

    await import('../i18n/translatingContext');
    expect(defaultTranslator.translate).toBeDefined();
    rerender(createElement(Region));
    expect(region).toHaveAttribute('aria-label', 'Content');
  });

  it('uses the provider translation, in German too', async () => {
    const Region = await loadRegion();
    const {InternationalizationProvider} =
      await import('../i18n/InternationalizationProvider');
    render(
      createElement(
        InternationalizationProvider,
        {
          locale: 'de-DE',
          messages: {'de-DE': {'@astryx.scrollRegion.label': 'Inhalt'}},
        },
        createElement(Region),
      ),
    );
    const region = screen.getByTestId('region');
    overflow(region);
    expect(region).toHaveAttribute('aria-label', 'Inhalt');
  });

  it('is translated after server render and hydration, and the server markup carries no name', async () => {
    const Region = await loadRegion();
    const {InternationalizationProvider} =
      await import('../i18n/InternationalizationProvider');
    const tree = createElement(
      InternationalizationProvider,
      {
        locale: 'de-DE',
        messages: {'de-DE': {'@astryx.scrollRegion.label': 'Inhalt'}},
      },
      createElement(Region),
    );
    const html = renderToString(tree);
    expect(html).not.toContain('aria-label');
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    await act(async () => {
      hydrateRoot(container, tree);
    });
    const region = container.querySelector('[data-testid="region"]');
    if (region == null) {
      throw new Error('no region');
    }
    overflow(region);
    expect(region).toHaveAttribute('aria-label', 'Inhalt');
    container.remove();
  });
});
