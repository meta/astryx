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
