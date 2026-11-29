// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, expect, it} from 'vitest';
import {isInsideHiddenWrapper, isTabStop} from './focusableSelector';
import {parentAcrossShadow} from '../utils/flatTree';

function buttonWith(tabindex: string | null): HTMLButtonElement {
  const button = document.createElement('button');
  if (tabindex != null) {
    button.setAttribute('tabindex', tabindex);
  }
  return button;
}

describe('isTabStop', () => {
  it('counts an element without tabindex, or with zero or a positive one', () => {
    expect(isTabStop(buttonWith(null))).toBe(true);
    expect(isTabStop(buttonWith('0'))).toBe(true);
    expect(isTabStop(buttonWith('2'))).toBe(true);
  });

  it('leaves out an element with any negative tabindex', () => {
    expect(isTabStop(buttonWith('-1'))).toBe(false);
    expect(isTabStop(buttonWith('-2'))).toBe(false);
  });

  it('counts an element whose tabindex is not a number, as the browser does', () => {
    expect(isTabStop(buttonWith('none'))).toBe(true);
  });
});

describe('isInsideHiddenWrapper', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  function mount(html: string): {container: HTMLElement; button: HTMLElement} {
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    return {container, button: container.querySelector('button')!};
  }

  it('finds a display: none wrapper outside a shadow root with the flat-tree parent', () => {
    const {container} = mount(
      '<span style="display: none"><span class="host"></span></span>',
    );
    const host = container.querySelector<HTMLElement>('.host')!;
    const button = document.createElement('button');
    host.attachShadow({mode: 'open'}).append(button);
    expect(isInsideHiddenWrapper(button, container)).toBe(false);
    expect(isInsideHiddenWrapper(button, container, parentAcrossShadow)).toBe(
      true,
    );
  });

  it('counts the container itself', () => {
    const {container, button} = mount('<button type="button">Go</button>');
    container.style.display = 'none';
    expect(isInsideHiddenWrapper(button, container)).toBe(true);
  });

  it('ignores a hidden ancestor outside the container and a shown wrapper', () => {
    const outer = document.createElement('div');
    outer.style.display = 'none';
    document.body.append(outer);
    const container = document.createElement('div');
    container.innerHTML = '<span><button type="button">Go</button></span>';
    outer.append(container);
    expect(
      isInsideHiddenWrapper(container.querySelector('button')!, container),
    ).toBe(false);
  });
});
