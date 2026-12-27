// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file jsdomPopoverState.test.ts
 * @input The Popover API stand-in in internal/test-utils/src/setup.ts
 * @output Verifies that a shown popover matches :popover-open until hidden
 * @position Test of the shared jsdom setup that every Core suite runs on
 */

import {afterEach, describe, expect, it} from 'vitest';

function popover(id: string, parent: ParentNode = document.body): HTMLElement {
  const element = document.createElement('div');
  element.id = id;
  element.setAttribute('popover', 'manual');
  parent.appendChild(element);
  return element;
}

describe('jsdom popover state', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('matches :popover-open while shown, and not before or after', () => {
    const element = popover('menu');
    expect(element.matches(':popover-open')).toBe(false);

    element.showPopover();
    expect(element.matches(':popover-open')).toBe(true);
    expect(element.matches('div:popover-open')).toBe(true);

    element.hidePopover();
    expect(element.matches(':popover-open')).toBe(false);
  });

  it('toggles, takes a force, and returns the new state', () => {
    const element = popover('menu');
    expect(element.togglePopover()).toBe(true);
    expect(element.matches(':popover-open')).toBe(true);
    expect(element.togglePopover(true)).toBe(true);
    expect(element.matches(':popover-open')).toBe(true);
    expect(element.togglePopover({force: false})).toBe(false);
    expect(element.matches(':popover-open')).toBe(false);
    expect(element.togglePopover()).toBe(true);
    expect(element.togglePopover()).toBe(false);
    expect(element.matches(':popover-open')).toBe(false);
  });

  it('hides a shown popover that appendChild moves or remove() takes out of the document', () => {
    const first = document.createElement('section');
    const second = document.createElement('section');
    document.body.append(first, second);
    const moved = popover('moved', first);
    const nested = popover('nested', moved);
    const removed = popover('removed', first);
    moved.showPopover();
    nested.showPopover();
    removed.showPopover();

    second.appendChild(moved);
    expect(moved.matches(':popover-open')).toBe(false);
    expect(nested.matches(':popover-open')).toBe(false);

    moved.showPopover();
    expect(moved.matches(':popover-open')).toBe(true);

    removed.remove();
    expect(removed.matches(':popover-open')).toBe(false);
  });

  it('leaves the state alone when a wrapped call throws', () => {
    const parent = document.createElement('section');
    document.body.appendChild(parent);
    const shown = popover('shown', parent);
    const inner = document.createElement('div');
    shown.appendChild(inner);
    shown.showPopover();

    expect(() => document.body.removeChild(inner)).toThrow();
    expect(() => inner.appendChild(shown)).toThrow();
    expect(shown.matches(':popover-open')).toBe(true);
  });

  it('clears a popover that appendChild inserts from outside the document', () => {
    const parent = document.createElement('section');
    document.body.appendChild(parent);
    const shown = popover('shown', parent);
    shown.showPopover();
    // replaceChildren is not wrapped, so the removed popover keeps its state.
    parent.replaceChildren();

    document.body.appendChild(shown);
    expect(shown.matches(':popover-open')).toBe(false);
  });

  it('does not copy the open state to a cloneNode or importNode copy', () => {
    const menu = popover('menu');
    const submenu = popover('submenu', menu);
    menu.showPopover();
    submenu.showPopover();

    const clone = menu.cloneNode(true) as HTMLElement;
    const imported = document.importNode(menu, true);
    // Checked before insertion, which clears state on its own.
    expect(clone.matches(':popover-open')).toBe(false);
    expect(clone.querySelector(':popover-open')).toBeNull();
    expect(imported.matches(':popover-open')).toBe(false);
    expect(imported.querySelector(':popover-open')).toBeNull();
    expect(document.querySelectorAll(':popover-open')).toHaveLength(2);
  });

  it('clears a popover that arrives through a fragment or sits in a moved open shadow root', () => {
    const fragment = document.createDocumentFragment();
    const fromFragment = popover('from-fragment', fragment);
    fromFragment.showPopover();
    document.body.appendChild(fragment);
    expect(fromFragment.matches(':popover-open')).toBe(false);

    const first = document.createElement('section');
    const second = document.createElement('section');
    document.body.append(first, second);
    const host = document.createElement('div');
    first.appendChild(host);
    const shadow = host.attachShadow({mode: 'open'});
    const inShadow = popover('in-shadow', shadow);
    inShadow.showPopover();
    second.appendChild(host);
    expect(inShadow.matches(':popover-open')).toBe(false);

    inShadow.showPopover();
    host.remove();
    expect(inShadow.matches(':popover-open')).toBe(false);
  });

  it('keeps an escaped :popover-open in a class name as text', () => {
    const element = popover('menu');
    element.className = 'a:popover-open';
    expect(element.matches('.a\\:popover-open')).toBe(true);
    element.showPopover();
    expect(element.matches('.a\\:popover-open:popover-open')).toBe(true);
  });

  it('turns a selector that is not a string into one, as the DOM does', () => {
    const element = popover('menu');
    expect(element.matches(null as unknown as string)).toBe(false);
    expect(document.querySelector(undefined as unknown as string)).toBeNull();
    // jsdom throws its own window's TypeError, so the name is compared.
    const thrownName = (call: () => unknown) => {
      try {
        call();
      } catch (error) {
        return (error as Error).name;
      }
      return null;
    };
    expect(
      thrownName(() => element.matches(Symbol('x') as unknown as string)),
    ).toBe('TypeError');
    expect(
      thrownName(() =>
        (element.matches as unknown as () => boolean).call(element),
      ),
    ).toBe('TypeError');
    expect(
      thrownName(() =>
        (document.querySelector as unknown as () => Element | null).call(
          document,
        ),
      ),
    ).toBe('TypeError');
  });

  it('keeps :popover-open inside a quoted attribute value as text', () => {
    const element = popover('menu');
    element.title = 'a:popover-open';
    expect(element.matches('[title="a:popover-open"]')).toBe(true);
    element.showPopover();
    expect(element.matches('[title="a:popover-open"]:popover-open')).toBe(true);
  });

  it('finds only shown popovers by query, closest, in a compound selector, and in a shadow root', () => {
    const layer = popover('layer');
    const nested = popover('nested', layer);
    const closed = popover('closed', layer);
    const item = document.createElement('span');
    nested.appendChild(item);
    layer.showPopover();
    nested.showPopover();

    const ids = (found: Iterable<Element>) => [...found].map(e => e.id);
    expect(ids(document.querySelectorAll(':popover-open'))).toEqual([
      'layer',
      'nested',
    ]);
    expect(ids(layer.querySelectorAll(':popover-open'))).toEqual(['nested']);
    expect(document.querySelector('#layer > :popover-open')).toBe(nested);
    expect(item.closest(':popover-open')).toBe(nested);
    expect(closed.matches(':not(:popover-open)')).toBe(true);

    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({mode: 'open'});
    const inShadow = popover('in-shadow', shadow);
    inShadow.showPopover();
    expect(shadow.querySelector(':popover-open')).toBe(inShadow);
  });
});
