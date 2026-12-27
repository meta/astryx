// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ContextMenu.surfaceLoading.test.tsx
 * @output Tests that ContextMenu loads its menu at the trigger's first intent:
 *   an open request made before the menu's module arrives opens the menu once
 *   when it does, at the request's point, from a pointer or the keyboard; a
 *   mouse that enters the trigger starts the load and a finger's does not;
 *   after a failed load every right-click is the browser's and asks for the
 *   menu again, until a load succeeds
 * @position Validates ContextMenu's on-demand menu surface
 *   (lazyContextMenuSurface.ts). Each test starts from a fresh module
 *   registry, holds the surface module's load until it releases it, and ends
 *   only when its loads have finished.
 */

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';

let loads = 0;
let release: () => void = () => {};
let failNext = false;
let pending: Promise<unknown>[] = [];

// Transform the menu's module graph once, so each test's fresh registry
// evaluates it without the cold transform.
beforeAll(async () => {
  await import('./ContextMenuSurface');
}, 60000);

// Each evaluation of the menu module counts as one load, held until released.
async function heldSurfaceLoad<T>(original: () => Promise<T>): Promise<T> {
  loads += 1;
  if (failNext) {
    failNext = false;
    throw new Error('the connection dropped');
  }
  await new Promise<void>(resolve => {
    const previous = release;
    release = () => {
      previous();
      resolve();
    };
  });
  return original();
}

function mockSurfaceLoad() {
  vi.doMock('./ContextMenuSurface', async original => {
    const load = heldSurfaceLoad(original);
    pending.push(load);
    return load;
  });
}

beforeEach(() => {
  loads = 0;
  release = () => {};
  failNext = false;
  pending = [];
  vi.resetModules();
  mockSurfaceLoad();
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('popover-open', '');
    const event = new Event('toggle', {bubbles: false});
    Object.defineProperty(event, 'newState', {value: 'open'});
    this.dispatchEvent(event);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('popover-open');
    const event = new Event('toggle', {bubbles: false});
    Object.defineProperty(event, 'newState', {value: 'closed'});
    this.dispatchEvent(event);
  });
});

// A test can pass while its load is still running. The next test resets the
// modules and asks again; a load still running from the test before can
// answer that request without the new mock, so the count stays 0. Each test
// releases its loads and waits for them, and for the module loads Vitest
// tracks, before it ends.
afterEach(async () => {
  vi.doUnmock('./ContextMenuSurface');
  release();
  await Promise.allSettled(pending);
  await vi.dynamicImportSettled();
});

async function renderMenu() {
  const {ContextMenu} = await import('./ContextMenu');
  render(
    <ContextMenu items={[{label: 'Edit'}, {label: 'Delete'}]}>
      <div>Right-click me</div>
    </ContextMenu>,
  );
  return screen.getByText('Right-click me');
}

// The import reaches the module's factory a few ticks after the request.
async function loadsReach(count: number) {
  await vi.waitFor(() => expect(loads).toBe(count), {timeout: 15000});
}

async function releaseLoad() {
  await act(async () => {
    release();
    await new Promise(resolve => setTimeout(resolve, 0));
  });
}

describe('ContextMenu surface loading', () => {
  it('opens the menu once, when its module arrives, for right-clicks made before it', async () => {
    const trigger = await renderMenu();

    // The component owns the right-click from the first one on.
    expect(fireEvent.contextMenu(trigger, {clientX: 40, clientY: 20})).toBe(
      false,
    );
    expect(fireEvent.contextMenu(trigger, {clientX: 60, clientY: 30})).toBe(
      false,
    );
    await loadsReach(1);
    expect(screen.queryByRole('menu', {hidden: true})).toBeNull();

    await releaseLoad();

    expect(
      await screen.findByRole(
        'menuitem',
        {name: 'Edit', hidden: true},
        {timeout: 15000},
      ),
    ).toBeTruthy();
    expect(screen.getAllByRole('menu', {hidden: true})).toHaveLength(1);
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledTimes(1);
  });

  it('opens the menu once from the keyboard (Shift+F10) when its module arrives', async () => {
    const trigger = await renderMenu();

    // A keyboard `contextmenu` has no pointer coordinates.
    fireEvent.contextMenu(trigger, {clientX: 0, clientY: 0, detail: 0});
    await loadsReach(1);
    expect(screen.queryByRole('menu', {hidden: true})).toBeNull();

    await releaseLoad();

    expect(
      await screen.findByRole(
        'menu',
        {name: 'Context menu', hidden: true},
        {timeout: 15000},
      ),
    ).toBeTruthy();
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledTimes(1);
  });

  it('starts the load when a mouse enters the trigger, not when a finger does', async () => {
    const trigger = await renderMenu();

    fireEvent.pointerEnter(trigger, {pointerType: 'touch'});
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(loads).toBe(0);

    fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
    await loadsReach(1);
    await releaseLoad();
    const {contextMenuSurface} = await import('./lazyContextMenuSurface');
    await vi.waitFor(() => expect(contextMenuSurface.loaded()).not.toBeNull(), {
      timeout: 15000,
    });

    // The menu is here, so the right-click opens it at once.
    fireEvent.contextMenu(trigger, {clientX: 40, clientY: 20});
    expect(
      screen.getByRole('menuitem', {name: 'Edit', hidden: true}),
    ).toBeTruthy();
  });

  it('starts the load at focus', async () => {
    const trigger = await renderMenu();
    fireEvent.focusIn(trigger);
    await loadsReach(1);
    await releaseLoad();
  });

  it('starts the load at a finger press', async () => {
    const trigger = await renderMenu();
    fireEvent.pointerDown(trigger, {pointerType: 'touch'});
    await loadsReach(1);
    await releaseLoad();
  });

  it('starts no load during server render or the render that hydrates it', async () => {
    const {ContextMenu} = await import('./ContextMenu');
    const {renderToString} = await import('react-dom/server');
    const {hydrateRoot} = await import('react-dom/client');
    const element = (
      <ContextMenu items={[{label: 'Edit'}]}>
        <div>Right-click me</div>
      </ContextMenu>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    document.body.append(container);
    const root = await act(async () => hydrateRoot(container, element));
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(loads).toBe(0);
    act(() => root.unmount());
    container.remove();
  });

  it('focuses the first row of the first mouse-opened menu without the keyboard ring', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    try {
      const trigger = await renderMenu();
      fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
      await loadsReach(1);
      await releaseLoad();
      const {contextMenuSurface} = await import('./lazyContextMenuSurface');
      await vi.waitFor(
        () => expect(contextMenuSurface.loaded()).not.toBeNull(),
        {
          timeout: 15000,
        },
      );

      fireEvent.pointerDown(trigger, {pointerType: 'mouse', button: 2});
      fireEvent.contextMenu(trigger, {clientX: 40, clientY: 20});
      await vi.waitFor(() =>
        expect(focus.mock.contexts.at(-1)).toHaveTextContent('Edit'),
      );
      expect(focus.mock.calls.at(-1)?.[0]).toEqual(
        expect.objectContaining({focusVisible: false}),
      );
    } finally {
      focus.mockRestore();
    }
  });

  it('hands the next right-click to the browser, on this trigger and on another, after a load that a mouse entry started fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      failNext = true;
      const {ContextMenu} = await import('./ContextMenu');
      render(
        <>
          <ContextMenu items={[{label: 'Edit'}]}>
            <div>First trigger</div>
          </ContextMenu>
          <ContextMenu items={[{label: 'Edit'}]}>
            <div>Second trigger</div>
          </ContextMenu>
        </>,
      );
      const first = screen.getByText('First trigger');
      const second = screen.getByText('Second trigger');

      fireEvent.pointerEnter(first, {pointerType: 'mouse'});
      await loadsReach(1);
      await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));

      // The browser keeps its menu on the trigger that started the load...
      failNext = true;
      expect(fireEvent.contextMenu(first, {clientX: 40, clientY: 20})).toBe(
        true,
      );
      await loadsReach(2);
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });
      // ...and on every other trigger on the page.
      failNext = true;
      expect(fireEvent.contextMenu(second, {clientX: 40, clientY: 20})).toBe(
        true,
      );
      await loadsReach(3);
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });
      expect(screen.queryByRole('menu', {hidden: true})).toBeNull();
    } finally {
      warn.mockRestore();
    }
  });

  it('hands every right-click to the browser after a failed load, each asking for the menu again, until a load succeeds', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      failNext = true;
      const trigger = await renderMenu();

      expect(fireEvent.contextMenu(trigger, {clientX: 40, clientY: 20})).toBe(
        false,
      );
      await loadsReach(1);
      await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole('menu', {hidden: true})).toBeNull();

      // The load fails again: this press and the next are the browser's. A
      // press asks the loader once, its pointerdown included.
      failNext = true;
      fireEvent.pointerDown(trigger, {pointerType: 'mouse', button: 2});
      expect(fireEvent.contextMenu(trigger, {clientX: 40, clientY: 20})).toBe(
        true,
      );
      await loadsReach(2);
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });
      expect(fireEvent.contextMenu(trigger, {clientX: 40, clientY: 20})).toBe(
        true,
      );
      // That press asked again, and this load succeeds.
      await loadsReach(3);
      await releaseLoad();
      const {contextMenuSurface} = await import('./lazyContextMenuSurface');
      await vi.waitFor(
        () => expect(contextMenuSurface.loaded()).not.toBeNull(),
        {
          timeout: 15000,
        },
      );
      expect(screen.queryByRole('menu', {hidden: true})).toBeNull();

      // The next press opens the menu.
      expect(fireEvent.contextMenu(trigger, {clientX: 40, clientY: 20})).toBe(
        false,
      );
      expect(
        await screen.findByRole(
          'menuitem',
          {name: 'Edit', hidden: true},
          {timeout: 15000},
        ),
      ).toBeTruthy();
    } finally {
      warn.mockRestore();
    }
  });

  it('asks for the menu again at a mouse entry after a failed load, and the next right-click opens it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      failNext = true;
      const trigger = await renderMenu();

      fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
      await loadsReach(1);
      await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));

      // A later intent asks the loader again, and this load succeeds.
      fireEvent.pointerLeave(trigger, {pointerType: 'mouse'});
      fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
      await loadsReach(2);
      await releaseLoad();
      const {contextMenuSurface} = await import('./lazyContextMenuSurface');
      await vi.waitFor(
        () => expect(contextMenuSurface.loaded()).not.toBeNull(),
        {timeout: 15000},
      );

      expect(fireEvent.contextMenu(trigger, {clientX: 40, clientY: 20})).toBe(
        false,
      );
      expect(
        await screen.findByRole(
          'menuitem',
          {name: 'Edit', hidden: true},
          {timeout: 15000},
        ),
      ).toBeTruthy();
    } finally {
      warn.mockRestore();
    }
  });

  it('opens only the latest menu when two triggers are right-clicked before the module arrives', async () => {
    const {ContextMenu} = await import('./ContextMenu');
    render(
      <>
        <ContextMenu items={[{label: 'Edit row 1'}]}>
          <div>Row 1</div>
        </ContextMenu>
        <ContextMenu items={[{label: 'Edit row 2'}]}>
          <div>Row 2</div>
        </ContextMenu>
      </>,
    );
    fireEvent.contextMenu(screen.getByText('Row 1'), {
      clientX: 40,
      clientY: 20,
    });
    fireEvent.contextMenu(screen.getByText('Row 2'), {
      clientX: 40,
      clientY: 60,
    });
    await loadsReach(1);
    await releaseLoad();

    expect(
      await screen.findByRole(
        'menuitem',
        {name: 'Edit row 2', hidden: true},
        {timeout: 15000},
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole('menuitem', {name: 'Edit row 1', hidden: true}),
    ).toBeNull();
  });

  it('opens only the latest menu when a copied ContextMenu and the package one are right-clicked before the module arrives', async () => {
    const {ContextMenu: CopiedContextMenu} = await import('./ContextMenu');
    vi.resetModules();
    const {ContextMenu} = await import('./ContextMenu');
    render(
      <>
        <CopiedContextMenu items={[{label: 'Copied row'}]}>
          <div>Copy trigger</div>
        </CopiedContextMenu>
        <ContextMenu items={[{label: 'Package row'}]}>
          <div>Package trigger</div>
        </ContextMenu>
      </>,
    );
    fireEvent.contextMenu(screen.getByText('Copy trigger'), {
      clientX: 40,
      clientY: 20,
    });
    fireEvent.contextMenu(screen.getByText('Package trigger'), {
      clientX: 40,
      clientY: 60,
    });
    await loadsReach(2);
    await releaseLoad();

    expect(
      await screen.findByRole(
        'menuitem',
        {name: 'Package row', hidden: true},
        {timeout: 15000},
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole('menuitem', {name: 'Copied row', hidden: true}),
    ).toBeNull();
  });

  it("drops a copy's waiting open when a loaded ContextMenu opens at once", async () => {
    // The package copy loads its menu first.
    const {ContextMenu} = await import('./ContextMenu');
    const {loadContextMenuSurface} = await import('./lazyContextMenuSurface');
    const loaded = loadContextMenuSurface();
    await loadsReach(1);
    await releaseLoad();
    expect(await loaded).toBe(true);
    // A second copy of the code, whose menu is still loading. The mock is
    // registered again, so the copy evaluates its own menu module.
    vi.resetModules();
    mockSurfaceLoad();
    const {ContextMenu: CopiedContextMenu} = await import('./ContextMenu');
    render(
      <>
        <CopiedContextMenu items={[{label: 'Copied row'}]}>
          <div>Copy trigger</div>
        </CopiedContextMenu>
        <ContextMenu items={[{label: 'Package row'}]}>
          <div>Package trigger</div>
        </ContextMenu>
      </>,
    );
    fireEvent.contextMenu(screen.getByText('Copy trigger'), {
      clientX: 40,
      clientY: 20,
    });
    await loadsReach(2);
    fireEvent.contextMenu(screen.getByText('Package trigger'), {
      clientX: 40,
      clientY: 60,
    });
    expect(
      await screen.findByRole(
        'menuitem',
        {name: 'Package row', hidden: true},
        {timeout: 15000},
      ),
    ).toBeTruthy();
    await releaseLoad();
    const {contextMenuSurface} = await import('./lazyContextMenuSurface');
    await vi.waitFor(() => expect(contextMenuSurface.loaded()).not.toBeNull(), {
      timeout: 15000,
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    expect(
      screen.queryByRole('menuitem', {name: 'Copied row', hidden: true}),
    ).toBeNull();
  });
});
