// Copyright (c) Meta Platforms, Inc. and affiliates.

import vm from 'node:vm';
import {describe, expect, it} from 'vitest';
import {
  buildMeasureSource,
  MUTATING_STRATEGIES,
  placeRevealBubble,
  rectWithinViewport,
  STRATEGY_NAMES,
  toDevicePixelRect,
} from './crowdin-strategies.mjs';

function makeRect(x, y, width, height) {
  return {
    x,
    y,
    width,
    height,
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
  };
}

class MockElement {
  constructor(tagName, ownerDocument, attrs = {}) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
    this.children = [];
    this.parentElement = null;
    this.attributes = new Map();
    this.style = {};
    this._textContent = '';
    this._rect = makeRect(0, 0, 0, 0);
    this._visible = true;
    this._computedVisibility = 'visible';
    for (const [k, v] of Object.entries(attrs)) {
      this.setAttribute(k, v);
    }
  }

  get textContent() {
    if (this.children.length === 0) return this._textContent;
    return this._textContent + this.children.map(c => c.textContent).join('');
  }

  set textContent(value) {
    this._textContent = String(value);
    this.children = [];
  }

  setRect(rect, {visible = true, visibility = 'visible'} = {}) {
    this._rect = rect;
    this._visible = visible;
    this._computedVisibility = visibility;
    return this;
  }

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  getClientRects() {
    if (!this._visible || this._rect.width <= 0 || this._rect.height <= 0) {
      return [];
    }
    return [this._rect];
  }

  getBoundingClientRect() {
    if (this.style.position === 'fixed') {
      const left = Number.parseFloat(this.style.left || '0') || 0;
      const top = Number.parseFloat(this.style.top || '0') || 0;
      const width = this._rect.width || 60;
      const height = this._rect.height || 18;
      return makeRect(left, top, width, height);
    }
    return this._rect;
  }

  closest(selector) {
    let cur = this;
    while (cur) {
      if (matchesSimpleSelector(cur, selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  contains(other) {
    let cur = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  querySelectorAll(selector) {
    const out = [];
    const parts = selector.split(',').map(s => s.trim()).filter(Boolean);
    const walk = node => {
      for (const child of node.children) {
        if (parts.some(sel => matchesSimpleSelector(child, sel))) {
          out.push(child);
        }
        walk(child);
      }
    };
    walk(this);
    return out;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function matchesSimpleSelector(el, selector) {
  const tagMatch = selector.match(/^([a-zA-Z0-9_-]+)/);
  let rest = selector;
  if (tagMatch) {
    if (el.tagName !== tagMatch[1].toUpperCase()) return false;
    rest = selector.slice(tagMatch[1].length);
  }
  if (!rest) return Boolean(tagMatch);
  const attrRe = /\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]/g;
  let matchedAttr = false;
  let m;
  while ((m = attrRe.exec(rest)) !== null) {
    matchedAttr = true;
    const [, attr, val] = m;
    if (!el.hasAttribute(attr)) return false;
    if (val !== undefined && el.getAttribute(attr) !== val) return false;
  }
  return matchedAttr;
}

function createBrowserEnv({width = 1000, height = 800} = {}) {
  const doc = {
    body: null,
    _byId: new Map(),
    createElement(tag) {
      return new MockElement(tag, doc);
    },
    getElementById(id) {
      return doc._byId.get(id) || null;
    },
    querySelectorAll(selector) {
      return doc.body.querySelectorAll(selector);
    },
    querySelector(selector) {
      return doc.body.querySelector(selector);
    },
    elementFromPoint() {
      return null;
    },
  };
  doc.body = new MockElement('body', doc);
  doc.body.setRect(makeRect(0, 0, width, height));

  const windowObj = {
    innerWidth: width,
    innerHeight: height,
    getComputedStyle(el) {
      return {visibility: el._computedVisibility || 'visible'};
    },
  };

  const context = vm.createContext({
    window: windowObj,
    document: doc,
    CSS: {escape: s => String(s).replace(/"/g, '\\"')},
    NodeFilter: {SHOW_TEXT: 4},
    Number,
    Math,
    Array,
    Set,
    String,
    parseFloat,
  });

  const measure = vm.runInContext(buildMeasureSource(), context);
  return {doc, window: windowObj, measure};
}

describe('crowdin-strategies geometry helpers', () => {
  it('validates viewport containment with edge epsilon', () => {
    const vp = {width: 800, height: 600};
    expect(rectWithinViewport({x: 0, y: 0, width: 800, height: 600}, vp)).toBe(true);
    expect(rectWithinViewport({x: -1e-7, y: 0, width: 100, height: 40}, vp)).toBe(true);
    expect(rectWithinViewport({x: 0, y: 580, width: 100, height: 30}, vp)).toBe(false);
    expect(rectWithinViewport({x: 10, y: 10, width: 0, height: 20}, vp)).toBe(false);
    expect(rectWithinViewport(null, vp)).toBe(false);
  });

  it('places and clamps reveal bubbles inside viewport bounds', () => {
    const vp = {width: 400, height: 300};
    const widget = {x: 360, y: 270, width: 30, height: 24};
    const placed = placeRevealBubble(widget, {width: 80, height: 20}, 'right', vp);
    expect(placed).toEqual({x: 320, y: 272, width: 80, height: 20});
  });

  it('rounds edges to device pixels and rejects invalid DPR values', () => {
    expect(toDevicePixelRect({x: 10.2, y: 20.6, width: 50.4, height: 15.1}, 2)).toEqual({
      x: 20,
      y: 41,
      width: 101,
      height: 30,
    });
    expect(() => toDevicePixelRect({x: 0, y: 0, width: 10, height: 10}, 0)).toThrow(RangeError);
    expect(() => toDevicePixelRect({x: 0, y: 0, width: 10, height: 10}, -1)).toThrow(RangeError);
    expect(() => toDevicePixelRect({x: 0, y: 0, width: 10, height: 10}, Number.NaN)).toThrow(RangeError);
  });

  it('inlines all declared strategies into a self-contained browser function', () => {
    expect(MUTATING_STRATEGIES).toEqual(['srOnlyReveal', 'liveRegionReveal']);
    const {measure} = createBrowserEnv();
    expect(typeof measure).toBe('function');
    expect(measure('unknownStrategy', [])).toBeNull();
    expect(STRATEGY_NAMES.length).toBe(11);
  });
});

describe('crowdin-strategies browser measurement', () => {
  it('returns the same rect across pre-screenshot and measurement passes when multiple widgets share reveal text', () => {
    const {doc, measure} = createBrowserEnv({width: 1000, height: 800});
    const btn1 = new MockElement('button', doc, {'aria-label': 'Expand row'}).setRect(
      makeRect(20, 100, 24, 24),
    );
    const btn2 = new MockElement('button', doc, {'aria-label': 'Expand row'}).setRect(
      makeRect(20, 220, 24, 24),
    );
    doc.body.appendChild(btn1);
    doc.body.appendChild(btn2);

    const preScreenshotRect = measure('srOnlyReveal', ['Expand row', 'right']);
    const measuredRect = measure('srOnlyReveal', ['Expand row', 'right']);

    expect(preScreenshotRect).not.toBeNull();
    expect(measuredRect).toEqual(preScreenshotRect);
  });

  it('does not mistake a small visible label for an sr-only hidden label', () => {
    const {doc, measure} = createBrowserEnv({width: 1000, height: 800});
    const wrapper = new MockElement('div', doc).setRect(makeRect(40, 40, 200, 40));
    const visibleLabel = new MockElement('span', doc).setRect(makeRect(45, 50, 48, 16));
    visibleLabel.textContent = 'Status';
    wrapper.appendChild(visibleLabel);
    doc.body.appendChild(wrapper);

    expect(measure('srOnlyLabel', ['Status'])).toBeNull();
    expect(measure('srOnlyReveal', ['Status', 'right'])).toBeNull();
  });

  it('skips visibility:hidden controls when climbing to measurable ancestors or injecting reveal bubbles', () => {
    const {doc, measure} = createBrowserEnv({width: 1000, height: 800});
    const hiddenBtn = new MockElement('button', doc).setRect(
      makeRect(50, 50, 32, 32),
      {visible: true, visibility: 'hidden'},
    );
    const srSpan = new MockElement('span', doc).setRect(
      makeRect(50, 50, 1, 1),
      {visible: true, visibility: 'hidden'},
    );
    srSpan.textContent = 'Hidden action';
    hiddenBtn.appendChild(srSpan);
    doc.body.appendChild(hiddenBtn);

    expect(measure('srOnlyLabel', ['Hidden action'])).toBeNull();
    expect(measure('srOnlyReveal', ['Hidden action', 'right'])).toBeNull();
    expect(doc.querySelectorAll('[data-crowdin-reveal="1"]').length).toBe(0);
  });

  it('does not climb from a visibility:hidden control into a visible parent toolbar', () => {
    const {doc, measure} = createBrowserEnv({width: 1000, height: 800});
    const toolbar = new MockElement('div', doc).setRect(makeRect(10, 10, 400, 48));
    const hiddenBtn = new MockElement('button', doc).setRect(
      makeRect(20, 18, 32, 32),
      {visible: true, visibility: 'hidden'},
    );
    const srSpan = new MockElement('span', doc).setRect(
      makeRect(20, 18, 1, 1),
      {visible: true, visibility: 'hidden'},
    );
    srSpan.textContent = 'Hidden toolbar item';
    hiddenBtn.appendChild(srSpan);
    toolbar.appendChild(hiddenBtn);
    doc.body.appendChild(toolbar);

    expect(measure('srOnlyLabel', ['Hidden toolbar item'])).toBeNull();
    expect(measure('srOnlyReveal', ['Hidden toolbar item', 'below'])).toBeNull();
    expect(doc.querySelectorAll('[data-crowdin-reveal="1"]').length).toBe(0);
  });

  it('reads back the same reveal bubble when bubbles split across <body> and an open <dialog>', () => {
    const {doc, measure} = createBrowserEnv({width: 1000, height: 800});
    const pageBtn = new MockElement('button', doc, {'aria-label': 'Close'}).setRect(
      makeRect(40, 60, 24, 24),
    );
    const dialog = new MockElement('dialog', doc, {open: ''}).setRect(
      makeRect(200, 150, 400, 300),
    );
    const dialogBtn = new MockElement('button', doc, {'aria-label': 'Close'}).setRect(
      makeRect(550, 170, 24, 24),
    );
    dialog.appendChild(dialogBtn);
    // Dialog precedes pageBtn in source order, while pageBtn bubble appends to <body> after <dialog>
    doc.body.appendChild(dialog);
    doc.body.appendChild(pageBtn);

    const preScreenshotRect = measure('srOnlyReveal', ['Close', 'left']);
    const measuredRect = measure('srOnlyReveal', ['Close', 'left']);

    expect(preScreenshotRect).not.toBeNull();
    expect(measuredRect).toEqual(preScreenshotRect);
  });
});
