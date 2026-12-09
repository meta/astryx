// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file createContextMenu.test.tsx
 * @input vitest (jsdom), createContextMenu on a plain element with no React
 *   around it
 * @output Checks the headless context menu's contract: it
 *   opens ContextMenu's own menu on the element's context request (a right
 *   click, Shift+F10) or open(at), focuses its first row as ContextMenu does,
 *   closes on Escape, a choice or close(), returns focus, renders a plain-JS
 *   `render` callback's content, registers nothing while disabled, reads
 *   layout in one pass per open, and destroy removes it all, every listener
 *   included
 * @position Testing for createContextMenu.tsx
 */

import {act, render, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {createRoot} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {LONG_PRESS_DURATION_MS} from '../motion/uikit/longPress';
import {stableClassName} from '../naming';
import {
  createContextMenu,
  type ContextMenuController,
} from './createContextMenu';
import {ContextMenu} from './ContextMenu';

let element: HTMLElement;
let controllers: ContextMenuController[] = [];
const restoreListeners: (() => void)[] = [];

const listenerIds = new WeakMap<object, number>();
let nextListenerId = 0;
function listenerId(listener: unknown): number {
  if (
    listener == null ||
    (typeof listener !== 'object' && typeof listener !== 'function')
  ) {
    return -1;
  }
  let id = listenerIds.get(listener);
  if (id == null) {
    id = nextListenerId++;
    listenerIds.set(listener, id);
  }
  return id;
}

/**
 * Counts the listeners added to the document, the window and `target` from
 * now on, net of their removals. Each case puts the methods back after it.
 */
function trackListeners(target: EventTarget): () => number {
  const live = new Set<string>();
  for (const on of [document, window, target]) {
    const ownAdd = Object.prototype.hasOwnProperty.call(on, 'addEventListener');
    const ownRemove = Object.prototype.hasOwnProperty.call(
      on,
      'removeEventListener',
    );
    const add = on.addEventListener;
    const remove = on.removeEventListener;
    const name =
      on === document ? 'document' : on === window ? 'window' : 'element';
    const key = (
      type: string,
      listener: unknown,
      options?: boolean | EventListenerOptions,
    ) => {
      const capture =
        typeof options === 'boolean' ? options : options?.capture === true;
      return `${name}:${type}:${capture}:${listenerId(listener)}`;
    };
    on.addEventListener = function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions,
    ) {
      live.add(key(type, listener, options));
      add.call(this, type, listener, options);
    };
    on.removeEventListener = function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | EventListenerOptions,
    ) {
      live.delete(key(type, listener, options));
      remove.call(this, type, listener, options);
    };
    restoreListeners.push(() => {
      if (ownAdd) {
        on.addEventListener = add;
      } else {
        Reflect.deleteProperty(on, 'addEventListener');
      }
      if (ownRemove) {
        on.removeEventListener = remove;
      } else {
        Reflect.deleteProperty(on, 'removeEventListener');
      }
    });
  }
  return () => live.size;
}

beforeEach(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('popover-open', '');
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('popover-open');
  });
  element = document.createElement('div');
  element.tabIndex = 0;
  element.textContent = 'Inbox';
  document.body.append(element);
});

afterEach(() => {
  act(() => {
    for (const controller of controllers) {
      controller.destroy();
    }
  });
  controllers = [];
  for (const restore of restoreListeners.splice(0)) {
    restore();
  }
  element.remove();
  vi.restoreAllMocks();
});

function attach(
  options: Parameters<typeof createContextMenu>[1],
  target: HTMLElement = element,
): ContextMenuController {
  // The factory renders its menu in a root of its own as it attaches.
  let controller: ContextMenuController | undefined;
  act(() => {
    controller = createContextMenu(target, options);
  });
  if (controller == null) {
    throw new Error('createContextMenu returned nothing');
  }
  controllers.push(controller);
  return controller;
}

function rightClick(target: Element, x = 40, y = 50): MouseEvent {
  const event = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 2,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

function press(target: Element, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key,
    ...init,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

const menu = () => document.querySelector<HTMLElement>('[role="menu"]');
/** Whether the menu's popover is showing (the popover mocks above). */
const isOpen = () =>
  menu()?.closest('[popover]')?.hasAttribute('popover-open') === true;
/** Whether the menu inside `root` is showing (the popover mocks above). */
const isOpenIn = (root: ParentNode) =>
  root
    .querySelector('[role="menu"]')
    ?.closest('[popover]')
    ?.hasAttribute('popover-open') === true;
/** Whether the menu named `label` is showing (the popover mocks above). */
const isLabelledOpen = (label: string) =>
  document
    .querySelector(`[role="menu"][aria-label="${label}"]`)
    ?.closest('[popover]')
    ?.hasAttribute('popover-open') === true;
const rows = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'));

describe('createContextMenu', () => {
  it('opens on a right click, keeps the browser menu off, and reports the open', () => {
    const onOpenChange = vi.fn();
    attach({
      label: 'Inbox actions',
      onOpenChange,
      items: [{label: 'Archive'}, {label: 'Delete'}],
    });
    const event = rightClick(element);
    expect(event.defaultPrevented).toBe(true);
    expect(menu()?.getAttribute('aria-label')).toBe('Inbox actions');
    expect(rows().map(row => row.textContent)).toEqual(['Archive', 'Delete']);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it("is ContextMenu's own menu, with ContextMenu's theme class", () => {
    attach({items: [{label: 'Archive'}]});
    rightClick(element);
    expect(menu()?.classList.contains(stableClassName('context-menu'))).toBe(
      true,
    );
  });

  it('a right click focuses the first row, as ContextMenu does', async () => {
    attach({items: [{label: 'Archive'}, {label: 'Delete'}]});
    rightClick(element);
    await waitFor(() => expect(document.activeElement).toBe(rows()[0]));
  });

  it('Shift+F10 opens it with the first row focused', async () => {
    attach({items: [{label: 'Archive'}, {label: 'Delete'}]});
    element.focus();
    press(element, 'F10', {shiftKey: true});
    expect(isOpen()).toBe(true);
    await waitFor(() => expect(document.activeElement).toBe(rows()[0]));
  });

  it('the arrow keys move between rows, and Escape closes it and returns focus', async () => {
    const onOpenChange = vi.fn();
    attach({onOpenChange, items: [{label: 'Archive'}, {label: 'Delete'}]});
    element.focus();
    press(element, 'ContextMenu');
    await waitFor(() => expect(document.activeElement).toBe(rows()[0]));
    press(rows()[0], 'ArrowDown');
    expect(document.activeElement).toBe(rows()[1]);
    press(rows()[1], 'Escape');
    await waitFor(() => expect(isOpen()).toBe(false));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).toBe(element);
  });

  it('returns focus to the element on close, even when another control had it before the menu opened (spec:AST-107 FR8)', async () => {
    const other = document.createElement('button');
    other.textContent = 'Drafts';
    document.body.append(other);
    try {
      const menu = attach({items: [{label: 'Archive'}]});
      // Another control has the focus, as after a tap on it.
      other.focus();
      act(() => {
        menu.open();
      });
      await waitFor(() => expect(document.activeElement).toBe(rows()[0]));
      press(rows()[0], 'Escape');
      await waitFor(() => expect(isOpen()).toBe(false));
      expect(document.activeElement).toBe(element);
    } finally {
      other.remove();
    }
  });

  it('Home and End jump to the first and last rows (spec:AST-107 FR8)', async () => {
    attach({items: [{label: 'Archive'}, {label: 'Move'}, {label: 'Delete'}]});
    element.focus();
    press(element, 'F10', {shiftKey: true});
    await waitFor(() => expect(document.activeElement).toBe(rows()[0]));
    press(rows()[0], 'End');
    expect(document.activeElement).toBe(rows()[2]);
    press(rows()[2], 'Home');
    expect(document.activeElement).toBe(rows()[0]);
  });

  it('focus starts on the first enabled row (spec:AST-107 FR8)', async () => {
    attach({items: [{label: 'Archive', isDisabled: true}, {label: 'Delete'}]});
    element.focus();
    press(element, 'F10', {shiftKey: true});
    expect(isOpen()).toBe(true);
    await waitFor(() =>
      expect(document.activeElement?.textContent).toContain('Delete'),
    );
  });

  it("lives inside the element's dialog, where a modal dialog leaves it usable", () => {
    attach({items: [{label: 'Archive'}]});
    // The element moves into a dialog after the menu is attached.
    const dialog = document.createElement('dialog');
    document.body.append(dialog);
    dialog.append(element);
    rightClick(element);
    expect(isOpen()).toBe(true);
    expect(menu()?.closest('dialog')).toBe(dialog);
    expect(element.contains(menu())).toBe(false);
    dialog.remove();
  });

  it('on an element that is itself a dialog, lives inside it, where a modal dialog leaves it usable', () => {
    const dialog = document.createElement('dialog');
    dialog.textContent = 'Details';
    document.body.append(dialog);
    try {
      attach({items: [{label: 'Archive'}]}, dialog);
      rightClick(dialog);
      expect(isOpen()).toBe(true);
      expect(menu()?.closest('dialog')).toBe(dialog);
    } finally {
      dialog.remove();
    }
  });

  it('on an element that is itself a popover, lives inside it, so opening it leaves that popover open', () => {
    const popover = document.createElement('div');
    popover.setAttribute('popover', 'auto');
    popover.textContent = 'Details';
    document.body.append(popover);
    try {
      attach({items: [{label: 'Archive'}]}, popover);
      rightClick(popover);
      expect(isOpen()).toBe(true);
      expect(popover.contains(menu())).toBe(true);
    } finally {
      popover.remove();
    }
  });

  it('takes no input from inside another attached menu inside the element: a right click on a row menu open in a dialog element opens no dialog menu', () => {
    const dialog = document.createElement('dialog');
    const row = document.createElement('div');
    row.textContent = 'Row';
    dialog.append(row);
    document.body.append(dialog);
    try {
      attach({label: 'Dialog actions', items: [{label: 'Close'}]}, dialog);
      attach({label: 'Row actions', items: [{label: 'Archive'}]}, row);
      rightClick(row);
      expect(isLabelledOpen('Row actions')).toBe(true);
      const archive = rows().find(item => item.textContent === 'Archive');
      if (archive == null) {
        throw new Error('no Archive row');
      }
      rightClick(archive);
      expect(isLabelledOpen('Dialog actions')).toBe(false);
      expect(isLabelledOpen('Row actions')).toBe(true);
    } finally {
      dialog.remove();
    }
  });

  it('takes no input from inside an attached menu in a shadow root inside the element: a right click or Shift+F10 on a row menu open in an open shadow root opens no dialog menu', () => {
    const dialog = document.createElement('dialog');
    const shadowHost = document.createElement('div');
    dialog.append(shadowHost);
    document.body.append(dialog);
    const shadow = shadowHost.attachShadow({mode: 'open'});
    const row = document.createElement('div');
    row.textContent = 'Row';
    shadow.append(row);
    // The browser's own contextmenu and keydown events are composed: they
    // leave the shadow root, retargeted to its host.
    const composed = (target: Element, event: Event) => {
      act(() => {
        target.dispatchEvent(event);
      });
    };
    try {
      attach({label: 'Dialog actions', items: [{label: 'Close'}]}, dialog);
      attach({label: 'Row actions', items: [{label: 'Archive'}]}, row);
      composed(
        row,
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          composed: true,
          clientX: 40,
          clientY: 50,
          button: 2,
        }),
      );
      expect(isOpenIn(shadow)).toBe(true);
      const archive = Array.from(
        shadow.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      ).find(item => item.textContent === 'Archive');
      if (archive == null) {
        throw new Error('no Archive row');
      }
      composed(
        archive,
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          composed: true,
          clientX: 60,
          clientY: 70,
          button: 2,
        }),
      );
      expect(isLabelledOpen('Dialog actions')).toBe(false);
      composed(
        archive,
        new KeyboardEvent('keydown', {
          bubbles: true,
          cancelable: true,
          composed: true,
          key: 'F10',
          shiftKey: true,
        }),
      );
      expect(isLabelledOpen('Dialog actions')).toBe(false);
      expect(isOpenIn(shadow)).toBe(true);
    } finally {
      dialog.remove();
    }
  });

  it('lets an element inside another attached menu take its own input: a right click and Shift+F10 on a row of an open menu open the row’s own menu', () => {
    attach({
      label: 'Inbox actions',
      items: [{label: 'Archive'}, {label: 'Delete'}],
    });
    rightClick(element);
    expect(isLabelledOpen('Inbox actions')).toBe(true);
    const archive = rows().find(item => item.textContent === 'Archive');
    if (archive == null) {
      throw new Error('no Archive row');
    }
    const rowMenu = attach(
      {label: 'Archive actions', items: [{label: 'Archive all'}]},
      archive,
    );
    rightClick(archive);
    expect(isLabelledOpen('Archive actions')).toBe(true);
    act(() => {
      rowMenu.close();
    });
    expect(isLabelledOpen('Archive actions')).toBe(false);
    press(archive, 'F10', {shiftKey: true});
    expect(isLabelledOpen('Archive actions')).toBe(true);
  });

  it("lives inside the element's popover, so opening it leaves that popover open", () => {
    attach({items: [{label: 'Archive'}]});
    const popover = document.createElement('div');
    popover.setAttribute('popover', 'auto');
    document.body.append(popover);
    popover.append(element);
    rightClick(element);
    expect(popover.contains(menu())).toBe(true);
    expect(element.contains(menu())).toBe(false);
    popover.remove();
  });

  it("lives inside the element's shadow root, so the menu stays in the element's tree", () => {
    attach({items: [{label: 'Archive'}]});
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadow = shadowHost.attachShadow({mode: 'open'});
    shadow.append(element);
    rightClick(element);
    expect(isOpenIn(shadow)).toBe(true);
    expect(element.contains(shadow.querySelector('[role="menu"]'))).toBe(false);
    shadowHost.remove();
  });

  it('a mouse press outside the menu closes it (spec:AST-107 FR8)', () => {
    attach({items: [{label: 'Archive'}]});
    rightClick(element);
    expect(isOpen()).toBe(true);
    act(() => {
      document.body.dispatchEvent(
        new MouseEvent('mousedown', {bubbles: true, cancelable: true}),
      );
    });
    expect(isOpen()).toBe(false);
  });

  it('choosing a row runs it and closes the menu', async () => {
    const onArchive = vi.fn();
    attach({items: [{label: 'Archive', onClick: onArchive}]});
    rightClick(element);
    await userEvent.setup().click(rows()[0]);
    expect(onArchive).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(isOpen()).toBe(false));
  });

  it('a click inside the menu never reaches the element it is attached to', () => {
    const onElementClick = vi.fn();
    element.addEventListener('click', onElementClick);
    attach({items: [{label: 'Archive'}]});
    rightClick(element);
    act(() => {
      rows()[0].click();
    });
    expect(onElementClick).not.toHaveBeenCalled();
  });

  it('open(at) and close() drive it without a request', () => {
    const onOpenChange = vi.fn();
    const controller = attach({onOpenChange, items: [{label: 'Archive'}]});
    act(() => {
      controller.open({x: 10, y: 20});
    });
    expect(isOpen()).toBe(true);
    act(() => {
      controller.close();
    });
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('fills the menu through `render` in plain DOM once, and runs its cleanup when destroyed', () => {
    const cleanup = vi.fn();
    const controller = attach({
      render: container => {
        const button = document.createElement('button');
        button.setAttribute('role', 'menuitem');
        button.textContent = 'Custom';
        container.append(button);
        return cleanup;
      },
    });
    rightClick(element);
    expect(rows().map(row => row.textContent)).toEqual(['Custom']);
    act(() => {
      controller.close();
    });
    rightClick(element);
    expect(rows().map(row => row.textContent)).toEqual(['Custom']);
    expect(cleanup).not.toHaveBeenCalled();
    act(() => {
      controller.destroy();
    });
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('builds no menu and runs no `render` before an open; the first open runs it once, a reopen does not, and destroy runs its cleanup once', () => {
    const calls: HTMLElement[] = [];
    const cleanup = vi.fn();
    const render = (container: HTMLElement) => {
      calls.push(container);
      const button = document.createElement('button');
      button.setAttribute('role', 'menuitem');
      button.textContent = 'Custom';
      container.append(button);
      return cleanup;
    };
    const controller = attach({render});
    // More rows, each with its own menu, as a list gives every row one.
    const others = Array.from({length: 4}, (_, i) => {
      const row = document.createElement('div');
      row.tabIndex = 0;
      row.textContent = `Row ${i}`;
      document.body.append(row);
      return row;
    });
    const menus: ContextMenuController[] = [];
    act(() => {
      for (const row of others) {
        menus.push(createContextMenu(row, {render}));
      }
    });
    expect(calls).toEqual([]);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    rightClick(element);
    expect(calls).toHaveLength(1);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
    act(() => {
      controller.close();
    });
    rightClick(element);
    expect(calls).toHaveLength(1);
    // The menus that never opened have no cleanup to run.
    act(() => {
      for (const menu of menus) {
        menu.destroy();
      }
    });
    expect(cleanup).not.toHaveBeenCalled();
    act(() => {
      controller.destroy();
    });
    expect(cleanup).toHaveBeenCalledTimes(1);
    for (const row of others) {
      row.remove();
    }
  });

  it('moves no node and writes no attribute as a menu in a list opens (architecture:react-component-runtime INV18)', () => {
    // The theme attribute the menu's container mirrors from the page.
    document.body.setAttribute('data-theme', 'dark');
    try {
      const second = document.createElement('div');
      second.tabIndex = 0;
      second.textContent = 'Sent';
      document.body.append(second);
      const controller = attach({items: [{label: 'Archive'}]});
      attach({items: [{label: 'Archive'}]}, second);
      const hosts = [...document.body.children].filter(
        (node): node is HTMLElement =>
          node instanceof HTMLElement && node.style.position === 'fixed',
      );
      expect(hosts).toHaveLength(2);
      // The first menu's container is not its parent's last child.
      expect(document.body.lastElementChild).toBe(hosts[1]);
      const observer = new MutationObserver(() => {});
      observer.observe(document.body, {childList: true});
      for (const host of hosts) {
        observer.observe(host, {attributes: true});
      }
      act(() => {
        controller.open();
      });
      const records = observer.takeRecords();
      observer.disconnect();
      expect(isOpen()).toBe(true);
      const moved = records.flatMap(record =>
        [...record.addedNodes, ...record.removedNodes].filter(node =>
          hosts.includes(node as HTMLElement),
        ),
      );
      expect(moved).toEqual([]);
      expect(
        records
          .filter(record => record.type === 'attributes')
          .map(record => record.attributeName),
      ).toEqual([]);
      second.remove();
    } finally {
      document.body.removeAttribute('data-theme');
    }
  });

  it('fills a bottom sheet at each open and cleans up after each close, since the sheet mounts its content only while it shows', async () => {
    const showModal = HTMLDialogElement.prototype.showModal;
    const close = HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.showModal = vi.fn(function (
      this: HTMLDialogElement,
    ) {
      this.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.close = vi.fn(function (
      this: HTMLDialogElement,
    ) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    });
    try {
      // The sheet's module loads on first use; it loads here first, so the
      // first open waits on no module load.
      await import('../DropdownMenu/MenuBottomSheet');
      let fills = 0;
      const cleanup = vi.fn();
      const controller = attach({
        presentation: 'bottom-sheet',
        label: 'Row actions',
        render: container => {
          fills += 1;
          const button = document.createElement('button');
          button.setAttribute('role', 'menuitem');
          button.textContent = 'Custom';
          container.append(button);
          return cleanup;
        },
      });
      expect(fills).toBe(0);
      act(() => {
        controller.open();
      });
      await waitFor(() => expect(fills).toBe(1));
      act(() => {
        controller.close();
      });
      // Closed, the sheet stays until its dialog has closed (its exit).
      expect(cleanup).not.toHaveBeenCalled();
      const dialog = document.querySelector('dialog');
      expect(dialog).not.toBeNull();
      act(() => {
        dialog?.removeAttribute('open');
        dialog?.dispatchEvent(new Event('close'));
      });
      expect(cleanup).toHaveBeenCalledTimes(1);
      act(() => {
        controller.open();
      });
      await waitFor(() => expect(fills).toBe(2));
      act(() => {
        controller.destroy();
      });
      expect(cleanup).toHaveBeenCalledTimes(2);
    } finally {
      HTMLDialogElement.prototype.showModal = showModal;
      HTMLDialogElement.prototype.close = close;
    }
  });

  it('registers nothing while disabled: the browser keeps its own menu', () => {
    attach({isDisabled: true, items: [{label: 'Archive'}]});
    const event = rightClick(element);
    expect(event.defaultPrevented).toBe(false);
    expect(isOpen()).toBe(false);
  });

  it('destroy closes it and removes everything it added', () => {
    const before = document.body.childElementCount;
    const controller = attach({items: [{label: 'Archive'}]});
    rightClick(element);
    act(() => {
      controller.destroy();
    });
    expect(isOpen()).toBe(false);
    expect(document.body.childElementCount).toBe(before);
    const event = rightClick(element);
    expect(event.defaultPrevented).toBe(false);
    expect(isOpen()).toBe(false);
  });

  it('destroy leaves the element as it was before the attach, with no attribute left, data-astryx-touch-action included (spec:AST-107 FR8)', () => {
    const attributes = () =>
      element
        .getAttributeNames()
        .map(name => `${name}=${element.getAttribute(name)}`)
        .sort();
    const before = attributes();
    const controller = attach({items: [{label: 'Archive'}]});
    rightClick(element);
    expect(isOpen()).toBe(true);
    act(() => {
      controller.destroy();
    });
    expect(attributes()).toEqual(before);
  });

  it('after the page\u2019s first menu, destroy removes every listener a menu adds, the keys and the document press while open included (spec:AST-107 FR8)', () => {
    // A first menu adds what the document keeps for every menu after it.
    act(() => {
      attach({items: [{label: 'First'}]}).destroy();
    });
    const live = trackListeners(element);
    const controller = attach({items: [{label: 'Archive'}]});
    rightClick(element);
    expect(isOpen()).toBe(true);
    act(() => {
      controller.destroy();
    });
    expect(live()).toBe(0);
    const key = press(element, 'F10', {shiftKey: true});
    expect(key.defaultPrevented).toBe(false);
    expect(isOpen()).toBe(false);
  });

  it('forces at most one layout per open, and maps the point through a scaled containing block (architecture:react-component-runtime INV18)', () => {
    const controller = attach({items: [{label: 'Archive'}]});
    // The cursor anchor: its render sets its offsets.
    const anchor = [
      ...document.querySelectorAll<HTMLElement>('span[aria-hidden="true"]'),
    ].find(node => node.style.left !== '');
    expect(anchor).toBeDefined();
    // The anchor's containing block starts at (100, 200) and draws at half
    // size, as a transformed dialog does. A changed anchor offset leaves
    // layout to do, and the next layout read does it: a forced layout.
    const scale = 0.5;
    let isDirty = false;
    let forced = 0;
    const read = () => {
      if (isDirty) {
        forced += 1;
        isDirty = false;
      }
    };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        read();
        if (this === element) {
          return new DOMRect(10, 20, 30, 40);
        }
        const left = Number.parseFloat(this.style.left) || 0;
        const top = Number.parseFloat(this.style.top) || 0;
        return new DOMRect(100 + left * scale, 200 + top * scale, scale, scale);
      },
    );
    for (const size of ['offsetWidth', 'offsetHeight'] as const) {
      vi.spyOn(HTMLElement.prototype, size, 'get').mockImplementation(() => {
        read();
        return 1;
      });
    }
    for (const side of ['left', 'top'] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(
        CSSStyleDeclaration.prototype,
        side,
      );
      vi.spyOn(CSSStyleDeclaration.prototype, side, 'set').mockImplementation(
        function (this: CSSStyleDeclaration, value: string) {
          const before: unknown = descriptor?.get?.call(this);
          descriptor?.set?.call(this, value);
          if (
            this === anchor?.style &&
            descriptor?.get?.call(this) !== before
          ) {
            isDirty = true;
          }
        },
      );
    }

    act(() => {
      controller.open({x: 140, y: 250});
    });
    expect(isOpen()).toBe(true);
    expect([anchor?.style.left, anchor?.style.top]).toEqual(['80px', '100px']);
    // The one forced layout is the layer's own read of where the anchor is now.
    expect(forced).toBeLessThanOrEqual(1);

    act(() => {
      controller.close();
    });
    isDirty = false;
    forced = 0;
    act(() => {
      controller.open({x: 160, y: 300});
    });
    expect(isOpen()).toBe(true);
    expect([anchor?.style.left, anchor?.style.top]).toEqual(['120px', '200px']);
    expect(forced).toBeLessThanOrEqual(1);
  });
});

// The gesture host lives as long as the document and remembers the latest
// event time; each install of fake timers restarts `performance.now()` near 0,
// so every case moves the faked clock past the ones before it.
let clockEpoch = 0;

/** The primary pointer answers `matches` to `(pointer: coarse)`. */
function stubPointer(isCoarse: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: isCoarse && query === '(pointer: coarse)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

/** A finger as a browser reports it: its pointer event, then its touch event. */
function fingerDown(target: Element, x = 20, y = 20) {
  const pointer = new PointerEvent('pointerdown', {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX: x,
    clientY: y,
    buttons: 1,
  });
  Object.defineProperty(pointer, 'timeStamp', {value: performance.now()});
  target.dispatchEvent(pointer);
  const touch = {identifier: 1, target, clientX: x, clientY: y};
  const start = new Event('touchstart', {bubbles: true, cancelable: true});
  Object.defineProperties(start, {
    touches: {value: [touch]},
    targetTouches: {value: [touch]},
    changedTouches: {value: [touch]},
    timeStamp: {value: performance.now()},
  });
  target.dispatchEvent(start);
}

describe('createContextMenu under a finger', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
        'Date',
      ],
    });
    clockEpoch += 100_000;
    vi.advanceTimersByTime(clockEpoch);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('opens for a held finger at UIKit\u2019s long press, 500 ms, under any primary pointer (spec:AST-094 FR43)', () => {
    for (const isCoarse of [true, false]) {
      stubPointer(isCoarse);
      attach({items: [{label: 'Archive'}]});
      act(() => {
        fingerDown(element);
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_DURATION_MS - 1);
      });
      expect(isOpen()).toBe(false);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(isOpen()).toBe(true);
      act(() => {
        for (const controller of controllers.splice(0)) {
          controller.destroy();
        }
      });
      // The finger lifts before the next round.
      const up = new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
      });
      Object.defineProperty(up, 'timeStamp', {value: performance.now()});
      element.dispatchEvent(up);
      const end = new Event('touchend', {bubbles: true});
      Object.defineProperties(end, {
        touches: {value: []},
        changedTouches: {
          value: [{identifier: 1, target: element, clientX: 20, clientY: 20}],
        },
        timeStamp: {value: performance.now()},
      });
      element.dispatchEvent(end);
      vi.advanceTimersByTime(1_000);
      vi.unstubAllGlobals();
    }
  });

  it('after the page\u2019s first menu, a destroyed menu opens nothing for a held finger, and its long press leaves no listener (spec:AST-107 FR8)', () => {
    stubPointer(true);
    // A first menu adds what the document keeps for every menu after it.
    act(() => {
      attach({items: [{label: 'First'}]}).destroy();
    });
    const live = trackListeners(element);
    const controller = attach({items: [{label: 'Archive'}]});
    act(() => {
      controller.destroy();
    });
    expect(live()).toBe(0);
    act(() => {
      fingerDown(element);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
    });
    expect(isOpen()).toBe(false);
    // The finger lifts before the next case.
    const up = new PointerEvent('pointerup', {
      bubbles: true,
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
    });
    Object.defineProperty(up, 'timeStamp', {value: performance.now()});
    element.dispatchEvent(up);
    const end = new Event('touchend', {bubbles: true});
    Object.defineProperties(end, {
      touches: {value: []},
      changedTouches: {
        value: [{identifier: 1, target: element, clientX: 20, clientY: 20}],
      },
      timeStamp: {value: performance.now()},
    });
    element.dispatchEvent(end);
    vi.advanceTimersByTime(1_000);
  });
});

describe('createContextMenu: a finger\u2019s press outside (spec:AST-107 FR8)', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
        'Date',
      ],
    });
    // The gesture host remembers the latest event time across cases.
    clockEpoch += 100_000;
    vi.advanceTimersByTime(clockEpoch);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** A finger's press as a browser reports it: pointer, then touch. */
  function fingerDown(target: Element, id: number) {
    const pointer = new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: id,
      pointerType: 'touch',
      isPrimary: true,
      clientX: 20,
      clientY: 20,
      buttons: 1,
    });
    Object.defineProperty(pointer, 'timeStamp', {value: performance.now()});
    target.dispatchEvent(pointer);
    const touch = {identifier: id, target, clientX: 20, clientY: 20};
    const start = new Event('touchstart', {bubbles: true, cancelable: true});
    Object.defineProperties(start, {
      touches: {value: [touch]},
      targetTouches: {value: [touch]},
      changedTouches: {value: [touch]},
      timeStamp: {value: performance.now()},
    });
    target.dispatchEvent(start);
  }

  it('returns focus to the element after a hold opened it while another control had the focus (spec:AST-107 FR8)', () => {
    const other = document.createElement('button');
    other.textContent = 'Drafts';
    document.body.append(other);
    try {
      attach({items: [{label: 'Archive'}]});
      // A tap on Drafts focused it; a held finger on the element moves no
      // focus.
      other.focus();
      act(() => {
        fingerDown(element, 1);
      });
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
      expect(isOpen()).toBe(true);
      const menu = document.querySelector<HTMLElement>('[role="menu"]');
      if (menu == null) {
        throw new Error('no menu');
      }
      act(() => {
        menu.dispatchEvent(
          new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}),
        );
      });
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(isOpen()).toBe(false);
      expect(document.activeElement).toBe(element);
    } finally {
      other.remove();
    }
  });

  it("leaves the menu open through the opening press's own compatibility mousedown, and closes on a later press outside", () => {
    attach({items: [{label: 'Archive'}]});
    act(() => {
      fingerDown(element, 1);
    });
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(isOpen()).toBe(true);
    // The compatibility mousedown the browser sends for the same press.
    act(() => {
      element.dispatchEvent(
        new MouseEvent('mousedown', {bubbles: true, cancelable: true}),
      );
    });
    expect(isOpen()).toBe(true);
    // A new press outside is a new gesture.
    act(() => {
      fingerDown(document.body, 2);
      document.body.dispatchEvent(
        new MouseEvent('mousedown', {bubbles: true, cancelable: true}),
      );
    });
    expect(isOpen()).toBe(false);
  });

  it("in a browser that reports Android, opens at the browser's menu event for a held finger, with no timer of its own, and keeps open through that press's compatibility mousedown", () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgentData: {platform: 'Android'},
    });
    try {
      attach({items: [{label: 'Archive'}]});
      act(() => {
        fingerDown(element, 1);
      });
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
      expect(isOpen()).toBe(false);
      fingerMenuEvent(element);
      expect(isOpen()).toBe(true);
      act(() => {
        element.dispatchEvent(
          new MouseEvent('mousedown', {bubbles: true, cancelable: true}),
        );
      });
      expect(isOpen()).toBe(true);
      fingerUp(element);
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('in a browser that reports Android, a held finger on the element starts no text selection until it lifts', () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgentData: {platform: 'Android'},
    });
    try {
      attach({items: [{label: 'Archive'}]});
      const selectionStarts = () => {
        const event = new Event('selectstart', {
          bubbles: true,
          cancelable: true,
        });
        element.dispatchEvent(event);
        return !event.defaultPrevented;
      };
      expect(selectionStarts()).toBe(true);
      act(() => {
        fingerDown(element, 1);
      });
      expect(selectionStarts()).toBe(false);
      fingerMenuEvent(element);
      expect(isOpen()).toBe(true);
      expect(selectionStarts()).toBe(false);
      fingerUp(element);
      expect(selectionStarts()).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  /** An element inside a closed shadow root, and the browser's menu event for a held finger on it. */
  function closedRootRow() {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'closed'});
    const row = document.createElement('div');
    row.textContent = 'Row';
    shadow.append(row);
    const menuEvent = () => {
      const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX: 20,
        clientY: 20,
      });
      Object.defineProperty(event, 'pointerType', {value: 'touch'});
      act(() => {
        row.dispatchEvent(event);
      });
    };
    return {host, shadow, row, menuEvent};
  }

  it("in a browser that reports Android, opens for a held finger on an element inside a closed shadow root, at the browser's menu event", () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgentData: {platform: 'Android'},
    });
    const {host, shadow, row, menuEvent} = closedRootRow();
    try {
      attach({label: 'Row actions', items: [{label: 'Archive'}]}, row);
      act(() => {
        fingerDown(row, 1);
      });
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
      expect(isOpenIn(shadow)).toBe(false);
      menuEvent();
      expect(isOpenIn(shadow)).toBe(true);
      fingerUp(row);
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
    } finally {
      vi.unstubAllGlobals();
      host.remove();
    }
  });

  it('in a browser that reports Android, a held finger on an element inside a closed shadow root starts no text selection until it lifts', () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgentData: {platform: 'Android'},
    });
    const {host, row} = closedRootRow();
    try {
      attach({label: 'Row actions', items: [{label: 'Archive'}]}, row);
      const selectionStarts = () => {
        const event = new Event('selectstart', {
          bubbles: true,
          cancelable: true,
          composed: true,
        });
        row.dispatchEvent(event);
        return !event.defaultPrevented;
      };
      expect(selectionStarts()).toBe(true);
      act(() => {
        fingerDown(row, 1);
      });
      expect(selectionStarts()).toBe(false);
      // A real lift is composed, so it leaves the closed root.
      act(() => {
        row.dispatchEvent(
          new PointerEvent('pointerup', {
            bubbles: true,
            composed: true,
            pointerId: 1,
            pointerType: 'touch',
            isPrimary: true,
          }),
        );
      });
      expect(selectionStarts()).toBe(true);
    } finally {
      vi.unstubAllGlobals();
      host.remove();
    }
  });

  it('destroy returns focus to an element inside a closed shadow root when the menu had it', () => {
    const {host, shadow, row} = closedRootRow();
    row.tabIndex = 0;
    try {
      const controller = attach(
        {label: 'Row actions', items: [{label: 'Archive'}]},
        row,
      );
      act(() => {
        controller.open();
      });
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(shadow.activeElement?.getAttribute('role')).toBe('menuitem');
      act(() => {
        controller.destroy();
      });
      expect(shadow.activeElement).toBe(row);
    } finally {
      host.remove();
    }
  });

  it('a ContextMenu inside a closed shadow root inside an attached element answers its right click alone', () => {
    const outer = document.createElement('div');
    document.body.append(outer);
    const host = document.createElement('div');
    outer.append(host);
    const shadow = host.attachShadow({mode: 'closed'});
    const container = document.createElement('div');
    shadow.append(container);
    const innerRoot = createRoot(container);
    act(() => {
      innerRoot.render(
        <ContextMenu items={[{label: 'Inner action'}]} label="Inner menu">
          <div data-testid="inner-trigger">Inner</div>
        </ContextMenu>,
      );
    });
    const menuOpen = (label: string) =>
      [document, shadow].some(
        root =>
          root
            .querySelector(`[role="menu"][aria-label="${label}"]`)
            ?.closest('[popover]')
            ?.hasAttribute('popover-open') === true,
      );
    try {
      attach({label: 'Outer menu', items: [{label: 'Outer action'}]}, outer);
      const trigger = shadow.querySelector('[data-testid="inner-trigger"]');
      if (trigger == null) {
        throw new Error('the inner trigger did not render');
      }
      act(() => {
        trigger.dispatchEvent(
          new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            composed: true,
            clientX: 10,
            clientY: 10,
            button: 2,
          }),
        );
      });
      expect(menuOpen('Inner menu')).toBe(true);
      expect(menuOpen('Outer menu')).toBe(false);
    } finally {
      act(() => {
        innerRoot.unmount();
      });
      outer.remove();
    }
  });

  it('Shift+F10 on a ContextMenu inside a closed shadow root inside an attached element opens only its own menu', () => {
    const outer = document.createElement('div');
    document.body.append(outer);
    const host = document.createElement('div');
    outer.append(host);
    const shadow = host.attachShadow({mode: 'closed'});
    const container = document.createElement('div');
    shadow.append(container);
    const innerRoot = createRoot(container);
    act(() => {
      innerRoot.render(
        <ContextMenu items={[{label: 'Inner action'}]} label="Inner menu">
          <div data-testid="inner-trigger" tabIndex={0}>
            Inner
          </div>
        </ContextMenu>,
      );
    });
    const menuOpen = (label: string) =>
      [document, shadow].some(
        root =>
          root
            .querySelector(`[role="menu"][aria-label="${label}"]`)
            ?.closest('[popover]')
            ?.hasAttribute('popover-open') === true,
      );
    try {
      attach({label: 'Outer menu', items: [{label: 'Outer action'}]}, outer);
      const trigger = shadow.querySelector('[data-testid="inner-trigger"]');
      if (trigger == null) {
        throw new Error('the inner trigger did not render');
      }
      const key = new KeyboardEvent('keydown', {
        key: 'F10',
        shiftKey: true,
        bubbles: true,
        cancelable: true,
        composed: true,
      });
      act(() => {
        trigger.dispatchEvent(key);
      });
      // The browser's own menu event follows the key unless it was prevented.
      if (!key.defaultPrevented) {
        act(() => {
          trigger.dispatchEvent(
            new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              composed: true,
              clientX: 0,
              clientY: 0,
            }),
          );
        });
      }
      expect(menuOpen('Outer menu')).toBe(false);
      expect(menuOpen('Inner menu')).toBe(true);
    } finally {
      act(() => {
        innerRoot.unmount();
      });
      outer.remove();
    }
  });

  it('outside Android, opens no menu for a held finger on an element inside a closed shadow root', () => {
    const {host, shadow, row, menuEvent} = closedRootRow();
    try {
      attach({label: 'Row actions', items: [{label: 'Archive'}]}, row);
      act(() => {
        fingerDown(row, 1);
      });
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
      menuEvent();
      expect(isOpenIn(shadow)).toBe(false);
      fingerUp(row);
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
    } finally {
      host.remove();
    }
  });
});

/**
 * A row with its own attached menu, inside a ContextMenu's region. The
 * innermost menu answers a request once, and the region's menu stays shut.
 */
function renderRowInContextMenu() {
  const view = render(
    <ContextMenu items={[{label: 'Region action'}]} label="Region menu">
      <div>
        <div data-testid="nested-row" tabIndex={0}>
          Row
        </div>
      </div>
    </ContextMenu>,
  );
  const row = view.getByTestId('nested-row');
  attach({items: [{label: 'Row action'}], label: 'Row menu'}, row);
  return {row, unmount: view.unmount};
}

/** A finger lifts from `target`, so the next case starts with none down. */
function fingerUp(target: Element) {
  const up = new PointerEvent('pointerup', {
    bubbles: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
  });
  Object.defineProperty(up, 'timeStamp', {value: performance.now()});
  const end = new Event('touchend', {bubbles: true});
  Object.defineProperties(end, {
    touches: {value: []},
    changedTouches: {
      value: [{identifier: 1, target, clientX: 20, clientY: 20}],
    },
    timeStamp: {value: performance.now()},
  });
  act(() => {
    target.dispatchEvent(up);
    target.dispatchEvent(end);
  });
}

/** The browser's own menu event for a finger's long press. */
function fingerMenuEvent(target: Element) {
  const event = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    clientX: 20,
    clientY: 20,
  });
  Object.defineProperty(event, 'pointerType', {value: 'touch'});
  act(() => {
    target.dispatchEvent(event);
  });
}

describe('createContextMenu on a row inside a ContextMenu', () => {
  it('a right click on the row opens only the row menu', () => {
    const {row, unmount} = renderRowInContextMenu();
    rightClick(row);
    expect(isLabelledOpen('Row menu')).toBe(true);
    expect(isLabelledOpen('Region menu')).toBe(false);
    unmount();
  });

  it('a ContextMenu trigger removes its key listener when the menu is disabled and when it unmounts', () => {
    const view = render(
      <ContextMenu items={[{label: 'Region action'}]} label="Region menu">
        <div data-testid="region-content">Region</div>
      </ContextMenu>,
    );
    const trigger = view.getByTestId('region-content').parentElement;
    if (trigger == null) {
      throw new Error('the trigger did not render');
    }
    const remove = vi.spyOn(trigger, 'removeEventListener');
    const keyRemovals = () =>
      remove.mock.calls.filter(([type]) => type === 'keydown').length;
    view.rerender(
      <ContextMenu
        items={[{label: 'Region action'}]}
        label="Region menu"
        isDisabled>
        <div data-testid="region-content">Region</div>
      </ContextMenu>,
    );
    expect(keyRemovals()).toBe(1);
    view.rerender(
      <ContextMenu items={[{label: 'Region action'}]} label="Region menu">
        <div data-testid="region-content">Region</div>
      </ContextMenu>,
    );
    view.unmount();
    expect(keyRemovals()).toBe(2);
    remove.mockRestore();
  });

  it('Shift+F10 on the row opens the row menu from the key alone, with no echo menu event', () => {
    const {row, unmount} = renderRowInContextMenu();
    row.focus();
    const key = press(row, 'F10', {shiftKey: true});
    expect(key.defaultPrevented).toBe(true);
    expect(isLabelledOpen('Row menu')).toBe(true);
    expect(isLabelledOpen('Region menu')).toBe(false);
    unmount();
  });

  it("Shift+F10 on the row, and the key's echo menu event, open only the row menu", () => {
    const {row, unmount} = renderRowInContextMenu();
    row.focus();
    press(row, 'F10', {shiftKey: true});
    // Some browsers still send the key's own menu event after a handled key.
    const echo = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 0,
      clientY: 0,
      detail: 0,
    });
    act(() => {
      row.dispatchEvent(echo);
    });
    expect(isLabelledOpen('Row menu')).toBe(true);
    expect(isLabelledOpen('Region menu')).toBe(false);
    unmount();
  });
});

describe('createContextMenu on a row inside a ContextMenu, under a finger', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
        'Date',
      ],
    });
    clockEpoch += 100_000;
    vi.advanceTimersByTime(clockEpoch);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("a held finger on the row opens only the row menu, and the browser's menu event after it opens nothing more", () => {
    const {row, unmount} = renderRowInContextMenu();
    act(() => {
      fingerDown(row);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
    });
    expect(isLabelledOpen('Row menu')).toBe(true);
    expect(isLabelledOpen('Region menu')).toBe(false);
    fingerMenuEvent(row);
    expect(isLabelledOpen('Row menu')).toBe(true);
    expect(isLabelledOpen('Region menu')).toBe(false);
    fingerUp(row);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    unmount();
  });

  it("in a browser that reports Android, a held finger on the row opens no menu by itself, and the browser's menu event opens only the row menu", () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgentData: {platform: 'Android'},
    });
    const {row, unmount} = renderRowInContextMenu();
    act(() => {
      fingerDown(row);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
    });
    expect(isLabelledOpen('Row menu')).toBe(false);
    expect(isLabelledOpen('Region menu')).toBe(false);
    fingerMenuEvent(row);
    expect(isLabelledOpen('Row menu')).toBe(true);
    expect(isLabelledOpen('Region menu')).toBe(false);
    fingerUp(row);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    unmount();
  });
});

/**
 * A ContextMenu inside a row that React renders, with the row's own attached
 * menu. The row's listeners hear a menu event before React does, and the
 * innermost menu, the ContextMenu, still answers once.
 */
function renderContextMenuInRow() {
  const view = render(
    <div data-testid="menu-row" tabIndex={0}>
      Row with a{' '}
      <ContextMenu
        items={[{label: 'Chip action'}]}
        label="Chip menu"
        triggerAs="span">
        <span data-testid="chip">chip</span>
      </ContextMenu>
    </div>,
  );
  const row = view.getByTestId('menu-row');
  attach({items: [{label: 'Row action'}], label: 'Row menu'}, row);
  return {chip: view.getByTestId('chip'), unmount: view.unmount};
}

/**
 * The same row, with ContextMenu's trigger element replaced while
 * ContextMenu stays mounted: `triggerAs` turns from a div into a span.
 */
function renderContextMenuInRowWithReplacedTrigger() {
  const tree = (triggerAs: 'div' | 'span') => (
    <div data-testid="menu-row" tabIndex={0}>
      Row with a{' '}
      <ContextMenu
        items={[{label: 'Chip action'}]}
        label="Chip menu"
        triggerAs={triggerAs}>
        <span data-testid="chip">chip</span>
      </ContextMenu>
    </div>
  );
  const view = render(tree('div'));
  attach(
    {items: [{label: 'Row action'}], label: 'Row menu'},
    view.getByTestId('menu-row'),
  );
  view.rerender(tree('span'));
  return {chip: view.getByTestId('chip'), unmount: view.unmount};
}

describe('a ContextMenu inside a row with its own attached menu', () => {
  it('a right click on the ContextMenu opens only its menu', () => {
    const {chip, unmount} = renderContextMenuInRow();
    rightClick(chip);
    expect(isLabelledOpen('Chip menu')).toBe(true);
    expect(isLabelledOpen('Row menu')).toBe(false);
    unmount();
  });

  it('after its trigger element is replaced while it stays mounted, a right click on the ContextMenu still opens only its menu', () => {
    const {chip, unmount} = renderContextMenuInRowWithReplacedTrigger();
    rightClick(chip);
    expect(isLabelledOpen('Chip menu')).toBe(true);
    expect(isLabelledOpen('Row menu')).toBe(false);
    unmount();
  });

  it('a disabled ContextMenu leaves its right click to the row, and takes it back once enabled', () => {
    const tree = (isDisabled: boolean) => (
      <div data-testid="menu-row" tabIndex={0}>
        Row with a{' '}
        <ContextMenu
          items={[{label: 'Chip action'}]}
          label="Chip menu"
          triggerAs="span"
          isDisabled={isDisabled}>
          <span data-testid="chip">chip</span>
        </ContextMenu>
      </div>
    );
    const view = render(tree(true));
    const row = view.getByTestId('menu-row');
    const controller = attach(
      {items: [{label: 'Row action'}], label: 'Row menu'},
      row,
    );
    rightClick(view.getByTestId('chip'));
    expect(isLabelledOpen('Row menu')).toBe(true);
    act(() => {
      controller.close();
    });
    view.rerender(tree(false));
    rightClick(view.getByTestId('chip'));
    expect(isLabelledOpen('Chip menu')).toBe(true);
    expect(isLabelledOpen('Row menu')).toBe(false);
    view.unmount();
  });

  it('calls a callback ref passed to ContextMenu once, though isDisabled turns on and off', () => {
    const ref = vi.fn();
    const tree = (isDisabled: boolean) => (
      <ContextMenu
        ref={ref}
        items={[{label: 'Chip action'}]}
        label="Chip menu"
        isDisabled={isDisabled}>
        <span>chip</span>
      </ContextMenu>
    );
    const view = render(tree(false));
    view.rerender(tree(true));
    view.rerender(tree(false));
    expect(ref.mock.calls.map(([element]) => element != null)).toEqual([true]);
    view.unmount();
  });
});

describe('a ContextMenu inside a row with its own attached menu, under a finger', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
        'Date',
      ],
    });
    clockEpoch += 100_000;
    vi.advanceTimersByTime(clockEpoch);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('a held finger on the ContextMenu opens only its menu', () => {
    const {chip, unmount} = renderContextMenuInRow();
    act(() => {
      fingerDown(chip);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
    });
    expect(isLabelledOpen('Chip menu')).toBe(true);
    expect(isLabelledOpen('Row menu')).toBe(false);
    fingerUp(chip);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    unmount();
  });

  it('after its trigger element is replaced while it stays mounted, a held finger on the ContextMenu still opens only its menu', () => {
    const {chip, unmount} = renderContextMenuInRowWithReplacedTrigger();
    act(() => {
      fingerDown(chip);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
    });
    expect(isLabelledOpen('Chip menu')).toBe(true);
    expect(isLabelledOpen('Row menu')).toBe(false);
    fingerUp(chip);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    unmount();
  });

  it("in a browser that reports Android, a held finger on the ContextMenu opens only its menu, at the browser's menu event", () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgentData: {platform: 'Android'},
    });
    const {chip, unmount} = renderContextMenuInRow();
    act(() => {
      fingerDown(chip);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
    });
    expect(isLabelledOpen('Chip menu')).toBe(false);
    expect(isLabelledOpen('Row menu')).toBe(false);
    fingerMenuEvent(chip);
    expect(isLabelledOpen('Chip menu')).toBe(true);
    expect(isLabelledOpen('Row menu')).toBe(false);
    fingerUp(chip);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    unmount();
  });
});
