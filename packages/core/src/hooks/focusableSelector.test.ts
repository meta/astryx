// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, expect, it} from 'vitest';
import {
  getFocusableElements,
  isInsideHiddenWrapper,
  isTabStop,
} from './focusableSelector';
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

describe('getFocusableElements', () => {
  function mount(html: string): HTMLElement {
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    return container;
  }

  it('leaves out a control that an enclosing fieldset disables', () => {
    const container = mount(
      '<button>First</button><fieldset disabled><button>Inside</button></fieldset><button>Last</button>',
    );
    try {
      expect(
        getFocusableElements(container).map(element => element.textContent),
      ).toEqual(['First', 'Last']);
    } finally {
      container.remove();
    }
  });

  it("keeps a control in a disabled fieldset's first legend, which the fieldset does not disable", () => {
    const container = mount(
      '<fieldset disabled><legend><button>In legend</button></legend><button>Inside</button></fieldset>',
    );
    try {
      expect(
        getFocusableElements(container).map(element => element.textContent),
      ).toEqual(['In legend']);
    } finally {
      container.remove();
    }
  });

  it('leaves out a control that the browser reports as not rendered, such as one inside an ancestor that does not display', () => {
    const container = mount(
      '<a href="/first">First</a><div style="display: none"><span><a href="/inside">Inside</a></span></div><a href="/last">Last</a>',
    );
    // jsdom has no checkVisibility(); this stands in for the browser's, which
    // reports false for an element inside a `display: none` ancestor.
    const inside = container.querySelector('[href="/inside"]');
    Object.defineProperty(inside, 'checkVisibility', {value: () => false});
    try {
      expect(
        getFocusableElements(container).map(element => element.textContent),
      ).toEqual(['First', 'Last']);
    } finally {
      container.remove();
    }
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
