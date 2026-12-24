// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file setup.ts
 * @input Uses @testing-library/jest-dom/vitest
 * @output Extends Vitest expect with jest-dom matchers (toBeInTheDocument, etc.),
 *   jsdom polyfills (the Popover API stand-in tracks open state), and keeps
 *   the group last-member rule out of jsdom's stylesheet. Loads the tooltip
 *   layer code before each file's tests. Waits for each file's pending
 *   `import()` calls before its environment closes
 * @position Test setup; loaded by vitest.config.mts before all tests
 *
 * SYNC: When modified, update this header and /internal/test-utils/src/README.md
 */

/// <reference types="@testing-library/jest-dom" />
import '@testing-library/jest-dom/vitest';
import {configure} from '@testing-library/react';
import {afterAll, afterEach, beforeAll, vi} from 'vitest';
import {__resetClickGuardForTest} from '../../../packages/core/src/utils/clickGuard';
import {GROUP_LAST_MEMBER} from './jsdomRefusedRules';

// Text queries (getByText/findByText/…) target VISIBLE text. Astryx's
// `useAnnounce` renders a visually-hidden aria-live region
// (`data-astryx-live-region`) that MIRRORS visible labels for screen readers —
// used by ~17 components (Calendar, Pagination, Typeahead, Switch, …). So a bare
// `getByText('January 2026')` can match BOTH the label and its announcement, and
// whether both are present is timing-dependent (the region updates on an effect
// after interaction). That makes such assertions liable to flaky "found multiple
// elements" failures under load. Ignore live regions in text matching (tests
// that assert an announcement query the region directly, e.g. by role="status").
// A tooltip's description is a hidden copy of its text after the
// trigger (`<span hidden>`); text queries skip it too, and tests that
// assert the description read it through the trigger's accessible description.
// Keeps the jsdom defaults (script, style).
configure({
  defaultIgnore:
    'script, style, [data-astryx-live-region], span[hidden][id$="-description"]',
});

// The click guard (packages/core/src/utils/clickGuard.ts) is armed per
// document by a gesture that already acted and disarms itself 400 ms later.
// A test that ends inside that window would leave the timer to fire after
// the environment tears its window down, during a later file. Disarm every
// guard as each test ends.
afterEach(() => {
  __resetClickGuardForTest();
});

// A tooltip loads its layer code at its first hover, focus, tap or open
// request. Tests of what a tooltip does start with that code loaded, as a page
// does after its first tooltip, so each tooltip's own listeners answer every
// interaction. Tests of the first load itself import a fresh module
// (`vi.resetModules`).
// The import runs here, not at the top of this file, so the tooltip's styles
// load after the jsdom rule filter below is in place.
beforeAll(async () => {
  const {loadTooltipLayer} =
    await import('../../../packages/core/src/Tooltip/tooltipTrigger');
  await loadTooltipLayer();
}, 180_000);

// A component can start an `import()` that no test waits for: Tokenizer
// preloads its sheet module while the sheet presentation is active. When a
// file ends before that module loads, Vitest loads it after it closes the
// environment, and reports an unhandled error. Wait for every pending import
// as each file ends.
afterAll(async () => {
  await vi.dynamicImportSettled();
});

// jsdom's selector engine evaluates the group last-member rule,
// `:nth-last-child(1 of S)`, far too slowly and differently from browsers: a
// document of a few hundred elements took tens of seconds per
// `getComputedStyle`, which every role-and-name query calls, and a group
// member between two popovers did not match. So jsdom never receives that
// rule (ButtonGroup FR3); ButtonGroupCorners.interaction.browser.spec.ts checks
// group corners in a real browser, and jsdom tests assert group
// membership only. Other `of S` rules, such as Table's zebra striping, still
// reach jsdom.
const insertRule = CSSStyleSheet.prototype.insertRule;
CSSStyleSheet.prototype.insertRule = function insertRuleWithoutGroupLastMember(
  rule: string,
  index?: number,
): number {
  if (rule.includes(GROUP_LAST_MEMBER)) {
    // Refuse it as a browser refuses an unsupported rule, so StyleX's
    // injector records nothing inserted and keeps its group offsets right.
    throw new DOMException(
      'jsdom does not receive the group last-member rule',
      'SyntaxError',
    );
  }
  return insertRule.call(this, rule, index);
};

// Polyfill for matchMedia (not supported in jsdom).
//
// `(hover: hover)` reports TRUE: jsdom models a desktop browser driven by a
// mouse, and userEvent's hover()/unhover() dispatch real mouseenter/mouseleave.
// Reporting false made every hover-gated behavior (useMenuHover, HoverCard,
// Tooltip) silently dead in tests — the hover-then-click bug fixed in #3121
// went unnoticed in three components partly because no unit test could reach
// the hover path. Tests that need a touch device override this per-test.
const HOVER_CAPABLE = /\(\s*hover\s*:\s*hover\s*\)/;

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) => {
    const mql: MediaQueryList = {
      matches: HOVER_CAPABLE.test(query),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    };
    return mql;
  };
}

// Popover API stand-in. jsdom has no popover state, so `showPopover()`,
// `hidePopover()` and `togglePopover()` record it in a test-only attribute,
// and `matches`, `closest`, `querySelector` and `querySelectorAll` read
// `:popover-open` as that attribute. The stand-in models only what this file
// wraps; nothing else about popovers is modeled.
const POPOVER_OPEN_ATTRIBUTE = 'data-jsdom-popover-open';
// An escaped colon (`.a\:popover-open`) is part of a name, not the pseudo-class.
const POPOVER_OPEN_PSEUDO_CLASS = /(?<!\\):popover-open(?![\w-])/g;
// A quoted string in a selector, such as an attribute value, is left as is.
const QUOTED_STRING = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/;

function readPopoverOpen(selector: string): string {
  // The selector methods turn any argument into a string, as a browser does.
  // A template literal converts as WebIDL does: a symbol throws a TypeError.
  return `${selector}`
    .split(QUOTED_STRING)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part.replace(
            POPOVER_OPEN_PSEUDO_CLASS,
            `[${POPOVER_OPEN_ATTRIBUTE}]`,
          ),
    )
    .join('');
}

/** Set once any element gets a shadow root, so clearing walks open shadow roots. */
let hasShadowRoots = false;

/**
 * Clears the open state of `node` and of every popover inside it, open
 * shadow roots included. A closed shadow root is not reached.
 */
function clearPopoverOpen(node: Node | null): void {
  if (
    !(node instanceof Element) &&
    !(node instanceof DocumentFragment) &&
    !(node instanceof Document)
  ) {
    return;
  }
  if (node instanceof Element) {
    node.removeAttribute(POPOVER_OPEN_ATTRIBUTE);
  }
  for (const open of node.querySelectorAll(`[${POPOVER_OPEN_ATTRIBUTE}]`)) {
    open.removeAttribute(POPOVER_OPEN_ATTRIBUTE);
  }
  if (hasShadowRoots) {
    const hosts = node instanceof Element ? [node] : [];
    for (const element of [...hosts, ...node.querySelectorAll('*')]) {
      if (element.shadowRoot != null) {
        clearPopoverOpen(element.shadowRoot);
      }
    }
  }
}

/**
 * The nodes a call inserts: a fragment's children, which leave the fragment
 * during the call, or the node itself.
 */
function insertedNodes(node: Node): Node[] {
  return node instanceof DocumentFragment ? [...node.childNodes] : [node];
}

if (typeof HTMLElement.prototype.showPopover === 'undefined') {
  HTMLElement.prototype.showPopover = function () {
    this.setAttribute(POPOVER_OPEN_ATTRIBUTE, '');
  };
  HTMLElement.prototype.hidePopover = function () {
    this.removeAttribute(POPOVER_OPEN_ATTRIBUTE);
  };
  HTMLElement.prototype.togglePopover = function (
    options?: boolean | {force?: boolean},
  ) {
    const force = typeof options === 'boolean' ? options : options?.force;
    const isOpen = force ?? !this.hasAttribute(POPOVER_OPEN_ATTRIBUTE);
    if (isOpen) {
      this.showPopover();
    } else {
      this.hidePopover();
    }
    return isOpen;
  };

  // A browser hides a popover that leaves the document or moves, and never
  // shows one outside the document. So once one of these five calls
  // completes, each node it inserted or removed (for a fragment, the
  // fragment's children), and every popover inside it, is not shown. A
  // popover in a closed shadow root keeps its state.
  const {attachShadow} = Element.prototype;
  Element.prototype.attachShadow = function (init: ShadowRootInit) {
    hasShadowRoots = true;
    return attachShadow.call(this, init);
  };
  const {appendChild, insertBefore, removeChild, replaceChild} = Node.prototype;
  Node.prototype.appendChild = function <T extends Node>(node: T): T {
    const nodes = insertedNodes(node);
    const inserted = appendChild.call(this, node) as T;
    nodes.forEach(clearPopoverOpen);
    return inserted;
  };
  Node.prototype.insertBefore = function <T extends Node>(
    node: T,
    child: Node | null,
  ): T {
    const nodes = insertedNodes(node);
    const inserted = insertBefore.call(this, node, child) as T;
    nodes.forEach(clearPopoverOpen);
    return inserted;
  };
  Node.prototype.removeChild = function <T extends Node>(child: T): T {
    const removed = removeChild.call(this, child) as T;
    clearPopoverOpen(child);
    return removed;
  };
  Node.prototype.replaceChild = function <T extends Node>(
    node: Node,
    child: T,
  ): T {
    const nodes = insertedNodes(node);
    const replaced = replaceChild.call(this, node, child) as T;
    nodes.forEach(clearPopoverOpen);
    clearPopoverOpen(child);
    return replaced;
  };
  const {remove} = Element.prototype;
  Element.prototype.remove = function () {
    const wasConnected = this.parentNode != null;
    remove.call(this);
    if (wasConnected) {
      clearPopoverOpen(this);
    }
  };

  // A `cloneNode` or `importNode` copy of a shown popover is not shown, as in
  // a browser. Markup copied as text (`innerHTML`, `outerHTML`,
  // `insertAdjacentHTML`) and a `Range` copy keep the test-only attribute.
  const {cloneNode} = Node.prototype;
  Node.prototype.cloneNode = function (deep?: boolean) {
    const copy = cloneNode.call(this, deep);
    clearPopoverOpen(copy);
    return copy;
  };
  const {importNode} = Document.prototype;
  Document.prototype.importNode = function <T extends Node>(
    node: T,
    options?: boolean | ImportNodeOptions,
  ): T {
    const copy = importNode.call(this, node, options) as T;
    clearPopoverOpen(copy);
    return copy;
  };

  // A call with no selector reaches jsdom unchanged, so it throws jsdom's own
  // TypeError, as in a browser.
  const readSelectorArguments = (args: string[]): string[] =>
    args.length === 0 ? args : [readPopoverOpen(args[0])];
  const {matches, closest} = Element.prototype;
  Element.prototype.matches = function (this: Element, ...args: string[]) {
    return matches.apply(this, readSelectorArguments(args) as [string]);
  } as typeof Element.prototype.matches;
  Element.prototype.closest = function (this: Element, ...args: string[]) {
    return closest.apply(this, readSelectorArguments(args) as [string]);
  } as typeof Element.prototype.closest;
  for (const owner of [
    Element.prototype,
    Document.prototype,
    DocumentFragment.prototype,
  ]) {
    const {querySelector, querySelectorAll} = owner;
    owner.querySelector = function (this: ParentNode, ...args: string[]) {
      return querySelector.apply(this, readSelectorArguments(args) as [string]);
    } as typeof owner.querySelector;
    owner.querySelectorAll = function (this: ParentNode, ...args: string[]) {
      return querySelectorAll.apply(
        this,
        readSelectorArguments(args) as [string],
      );
    } as typeof owner.querySelectorAll;
  }
}

// Polyfill for matchMedia (not supported in jsdom)
// Used by useMediaQuery → useXDSTheme → useXDSStreamingText
if (typeof window.matchMedia === 'undefined') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: HOVER_CAPABLE.test(query),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

// Polyfill for localStorage (this jsdom build exposes none).
// Used by useResizable's `autoSaveId` persistence.
if (typeof window.localStorage === 'undefined') {
  const store = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    writable: true,
    value: {
      get length() {
        return store.size;
      },
      key: (index: number) => [...store.keys()][index] ?? null,
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      },
    } satisfies Storage,
  });
}
