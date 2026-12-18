// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file ContextMenu.test.tsx
 * @input Uses vitest, @testing-library/react, ContextMenu component
 * @output Unit tests for ContextMenu component behavior
 * @position Testing; validates ContextMenu.tsx implementation
 *
 * SYNC: When ContextMenu.tsx changes, update tests to match new behavior
 */

import {useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {describe, it, expect, vi, beforeAll, beforeEach} from 'vitest';
import {
  render,
  screen,
  fireEvent,
  act,
  waitFor,
  cleanup,
  createEvent,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {readFileSync} from 'node:fs';
import {ContextMenu} from './ContextMenu';
import {ContextMenuGroup} from './index';
import {
  ContextMenuItem,
  ContextMenuDivider,
  ContextMenuCheckboxItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
} from './index';
import {DropdownMenuItem} from '../DropdownMenu/DropdownMenuItem';
import {DropdownMenuSubMenu} from '../DropdownMenu/DropdownMenuSubMenu';
import {Divider} from '../Divider';
import {useLayerDismissal} from '../Layer/useLayerDismissal';
import {warmMenuBottomSheet} from '../DropdownMenu/__tests__/warmMenuBottomSheet';
import {COMPACT_TOUCH_PRESENTATION_QUERY} from '../hooks/useAdaptivePresentation';

// The touch sheet is loaded lazily; resolve its modules once up front, so
// ContextMenu's own lazy sheet renders within the cases' waitFor.
beforeAll(warmMenuBottomSheet, 20000);

function NestedDismissibleLayer({onDismiss}: {onDismiss: () => void}) {
  const [isOpen, setIsOpen] = useState(true);
  const containerRef = useRef<HTMLButtonElement>(null);

  useLayerDismissal({
    isActive: isOpen,
    onDismiss: () => {
      setIsOpen(false);
      onDismiss();
    },
    getContainer: () => containerRef.current,
  });

  // Portaled outside the menu's DOM, so only the layer depth ContextMenu
  // provides can rank it above the menu.
  return isOpen
    ? createPortal(
        <button ref={containerRef} type="button">
          Nested layer
        </button>,
        document.body,
      )
    : null;
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.show = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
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
  const originalMatches = HTMLElement.prototype.matches;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = function (
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return this.hasAttribute('popover-open');
    }
    return originalMatches.call(this, selector);
  };
});

/** Opens the menu: its layer mounts at the first open (ContextMenu.tsx). */
function openMenu() {
  fireEvent.contextMenu(screen.getByText('Right-click me'));
}

describe('ContextMenu', () => {
  it('renders trigger children', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    expect(screen.getByText('Right-click me')).toBeInTheDocument();
  });

  it('renders menu with role="menu"', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();
    expect(screen.getByRole('menu', {hidden: true})).toBeInTheDocument();
  });

  it('typeahead focuses the matching menu item (menus-11)', () => {
    render(
      <ContextMenu items={[{label: 'Cut'}, {label: 'Copy'}, {label: 'Paste'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const menu = screen.getByRole('menu', {hidden: true});
    fireEvent.keyDown(menu, {key: 'p'});
    expect(
      screen.getByRole('menuitem', {name: 'Paste', hidden: true}),
    ).toHaveFocus();
  });

  it('gives the menu an accessible name (menus-13)', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();
    // Defaults to "Context menu"; overridable via label.
    expect(
      screen.getByRole('menu', {name: 'Context menu', hidden: true}),
    ).toBeInTheDocument();
  });

  it('uses a custom label', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]} label="Row actions">
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();
    expect(
      screen.getByRole('menu', {name: 'Row actions', hidden: true}),
    ).toBeInTheDocument();
  });

  it('does not put aria-haspopup on the role-less trigger wrapper (menus-15)', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
        <div>Right-click me</div>
      </ContextMenu>,
    );
    expect(screen.getByTestId('ctx')).not.toHaveAttribute('aria-haspopup');
  });

  // architecture:interaction-modality INV1: a pointer-opened menu focuses its
  // first row without the keyboard ring; a keyboard open keeps it.
  it('focuses the first row with the focus the last input calls for', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    render(
      <ContextMenu items={[{label: 'Cut'}, {label: 'Copy'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    const target = screen.getByText('Right-click me');
    fireEvent.pointerDown(target, {pointerType: 'mouse', button: 2});
    fireEvent.contextMenu(target);
    await waitFor(() =>
      expect(focus).toHaveBeenCalledWith(
        expect.objectContaining({focusVisible: false}),
      ),
    );
    expect(focus.mock.contexts.at(-1)).toHaveTextContent('Cut');
    focus.mockRestore();
  });

  it('opens menu on right-click', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
  });

  it('composes the consumer context-menu handler with menu opening', () => {
    const onContextMenu = vi.fn();
    render(
      <ContextMenu items={[{label: 'Item 1'}]} onContextMenu={onContextMenu}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    expect(onContextMenu).toHaveBeenCalledOnce();
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledOnce();
  });

  it('keeps component-owned opening when a consumer prevents default', () => {
    render(
      <ContextMenu
        items={[{label: 'Item 1'}]}
        onContextMenu={event => event.preventDefault()}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledOnce();
  });

  it('lets a nested layer consume Escape before the context menu', () => {
    const onNestedDismiss = vi.fn();
    render(
      <ContextMenu
        menuContent={<NestedDismissibleLayer onDismiss={onNestedDismiss} />}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const nestedLayer = screen.getByRole('button', {
      name: 'Nested layer',
      hidden: true,
    });
    nestedLayer.focus();
    fireEvent.keyDown(nestedLayer, {key: 'Escape'});

    expect(onNestedDismiss).toHaveBeenCalledOnce();
    expect(HTMLElement.prototype.hidePopover).not.toHaveBeenCalled();

    fireEvent.keyDown(document, {key: 'Escape'});
    expect(HTMLElement.prototype.hidePopover).toHaveBeenCalledOnce();
  });

  it('opens the real menu content in a BottomSheet when requested', async () => {
    render(
      <ContextMenu
        presentation="bottom-sheet"
        label="Row actions"
        items={[{label: 'Edit'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    await waitFor(() =>
      expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledOnce(),
    );
    const dialog = screen.getByRole('dialog', {name: 'Row actions'});
    const actionList = dialog.querySelector('[data-autofocus]');
    expect(actionList).not.toBeNull();
    await waitFor(() => expect(actionList).toHaveFocus());
    expect(screen.getByRole('button', {name: 'Edit'})).not.toHaveFocus();
    expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
  });

  it.each([
    {pageDir: 'rtl', menuDir: 'ltr', isFlipped: false},
    {pageDir: 'ltr', menuDir: 'rtl', isFlipped: true},
  ] as const)(
    'points the sheet Back chevron by the menu direction, not the page (page $pageDir, menu $menuDir)',
    async ({pageDir, menuDir, isFlipped}) => {
      const user = userEvent.setup();
      render(
        <div dir={pageDir}>
          <div dir={menuDir}>
            <ContextMenu
              presentation="bottom-sheet"
              label="Row actions"
              items={[
                {label: 'Move to project', items: [{label: 'Apollo launch'}]},
              ]}>
              <div>Right-click me</div>
            </ContextMenu>
          </div>
        </div>,
      );

      fireEvent.contextMenu(screen.getByText('Right-click me'));
      await user.click(
        await screen.findByRole('button', {name: /Move to project/}),
      );
      const backIcon = screen
        .getByRole('button', {name: 'Back'})
        .querySelector('.astryx-icon');
      expect(backIcon).not.toBeNull();
      expect(
        getComputedStyle(backIcon as Element).transform === 'scaleX(-1)',
      ).toBe(isFlipped);
    },
  );

  it('names the sheet after a node-label submenu while its level shows', async () => {
    const user = userEvent.setup();

    render(
      <ContextMenu
        presentation="bottom-sheet"
        label="Row actions"
        items={[
          {
            label: (
              <>
                <em>Move</em> to project
              </>
            ),
            items: [{label: 'Apollo launch'}],
          },
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    await user.click(
      await screen.findByRole('button', {name: /Move to project/}),
    );
    expect(
      screen.getByRole('dialog', {name: 'Move to project'}),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: 'Back'}));
    expect(
      screen.getByRole('dialog', {name: 'Row actions'}),
    ).toBeInTheDocument();
  });

  it('drills into nested data items inside the BottomSheet', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();

    render(
      <ContextMenu
        presentation="bottom-sheet"
        label="Row actions"
        items={[
          {
            label: 'Move to project',
            items: [{label: 'Apollo launch', onClick: onMove}],
          },
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    // The sheet is lazy: its first render suspends once even when the module
    // is already loaded, so wait for the row rather than relying on an
    // earlier case to have rendered a sheet.
    await user.click(
      await screen.findByRole('button', {name: 'Move to project'}),
    );

    const submenuHeading = screen.getByRole('heading', {
      name: 'Move to project',
    });
    expect(submenuHeading).toBeInTheDocument();
    await waitFor(() => expect(submenuHeading).toHaveFocus());
    expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', {name: 'Apollo launch'}));
    expect(onMove).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  for (const mode of ['items', 'compound'] as const) {
    it(`insets a ${mode} menu sheet itself and publishes the inset to its rows`, async () => {
      render(
        mode === 'items' ? (
          <ContextMenu presentation="bottom-sheet" items={[{label: 'Edit'}]}>
            <div>Right-click me</div>
          </ContextMenu>
        ) : (
          <ContextMenu
            presentation="bottom-sheet"
            menuContent={<DropdownMenuItem label="Edit" />}>
            <div>Right-click me</div>
          </ContextMenu>
        ),
      );
      fireEvent.contextMenu(screen.getByText('Right-click me'));
      const content = await waitFor(() => {
        const element = document.querySelector<HTMLElement>(
          'dialog .astryx-context-menu',
        );
        expect(element).not.toBeNull();
        return element as HTMLElement;
      });
      // No Section wrapper: the menu element keeps the 4px side inset plus
      // its own 4px, and its own 4px below the band the sheet keeps under its
      // grab bar, and publishes the padding it applies.
      expect(content.parentElement?.closest('.astryx-section')).toBeNull();
      expect(content).toHaveStyle({
        paddingTop: 'var(--spacing-1)',
        paddingInline: 'calc(var(--spacing-1) + var(--spacing-1))',
        '--container-padding-block-start': 'var(--spacing-1)',
        '--container-padding-inline-start':
          'calc(var(--spacing-1) + var(--spacing-1))',
      });
    });
  }

  it('uses the BottomSheet for adaptive presentation on compact touch', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query === COMPACT_TOUCH_PRESENTATION_QUERY,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
    render(
      <ContextMenu presentation="adaptive" items={[{label: 'Edit'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    await waitFor(() =>
      expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledOnce(),
    );
    expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
  });

  it('exposes only the drilled-in view as a menu on compact touch (FR7)', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query === COMPACT_TOUCH_PRESENTATION_QUERY,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
    const user = userEvent.setup();
    render(
      <ContextMenu
        presentation="popover"
        label="Actions"
        items={[
          {label: 'Rename'},
          {label: 'Move to', items: [{label: 'Folder A'}]},
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const isShown = (el: HTMLElement) => el.closest('[hidden]') == null;
    const moveTo = screen
      .getAllByRole('menuitem', {name: /Move to/, hidden: true})
      .find(isShown)!;
    await user.click(moveTo);
    const view = await waitFor(() =>
      screen
        .getAllByRole('menu', {name: 'Move to', hidden: true})
        .find(isShown)!,
    );
    expect(view.parentElement?.closest('[role="menu"]')).toBeNull();
  });

  it('closes on Escape even when opened without auto-focus', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
    // Focus is not inside the menu, so the Escape path must be document-level.
    fireEvent.keyDown(document, {key: 'Escape'});
    expect(HTMLElement.prototype.hidePopover).toHaveBeenCalled();
  });

  it.each(['open', 'closed', 'nested'] as const)(
    'judges presses once inside a %s shadow root',
    mode => {
      const host = document.createElement('div');
      document.body.append(host);
      let root = host.attachShadow({mode: mode === 'open' ? 'open' : 'closed'});
      if (mode === 'nested') {
        const innerHost = document.createElement('div');
        root.append(innerHost);
        root = innerHost.attachShadow({mode: 'closed'});
      }
      const container = document.createElement('div');
      root.append(container);
      try {
        render(
          <ContextMenu items={[{label: 'Item 1'}]}>
            <div>Right-click me</div>
          </ContextMenu>,
          {container},
        );
        fireEvent.contextMenu(container.querySelector('div div')!);
        // At the document a press on the menu is retargeted to a shadow host.
        const item = container.querySelector('[role="menuitem"]')!;
        fireEvent.mouseDown(item, {composed: true});
        expect(HTMLElement.prototype.hidePopover).not.toHaveBeenCalled();
        // A press on the host itself is outside the menu.
        fireEvent.mouseDown(host);
        expect(HTMLElement.prototype.hidePopover).toHaveBeenCalled();
      } finally {
        host.remove();
      }
    },
  );

  it('closes the menu when Tab is pressed inside it (APG menu pattern)', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();

    const menu = screen.getByRole('menu', {hidden: true});
    fireEvent.keyDown(menu, {key: 'Tab'});
    expect(HTMLElement.prototype.hidePopover).toHaveBeenCalled();
  });

  it('ignores Escape during IME composition', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    fireEvent.keyDown(document, {key: 'Escape', isComposing: true});
    expect(HTMLElement.prototype.hidePopover).not.toHaveBeenCalled();
  });

  it('restores focus to the trigger on close', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <button type="button">Right-click me</button>
      </ContextMenu>,
    );

    const trigger = screen.getByRole('button', {name: 'Right-click me'});
    trigger.focus();
    expect(trigger).toHaveFocus();

    fireEvent.contextMenu(trigger);
    fireEvent.keyDown(document, {key: 'Escape'});
    expect(trigger).toHaveFocus();
  });

  it('prevents default context menu on right-click', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    const event = new MouseEvent('contextmenu', {bubbles: true});
    const preventDefault = vi.spyOn(event, 'preventDefault');
    screen.getByText('Right-click me').dispatchEvent(event);
    expect(preventDefault).toHaveBeenCalled();
  });

  it('prevents default context menu on the opened menu container', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const menu = screen.getByRole('menu', {hidden: true});
    const event = new MouseEvent('contextmenu', {bubbles: true});
    const preventDefault = vi.spyOn(event, 'preventDefault');
    menu.dispatchEvent(event);
    expect(preventDefault).toHaveBeenCalled();
  });

  it('does not open when isDisabled is true', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]} isDisabled>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
  });

  it('applies data-testid to trigger wrapper', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]} data-testid="my-context-menu">
        <div>Right-click me</div>
      </ContextMenu>,
    );
    expect(screen.getByTestId('my-context-menu')).toBeInTheDocument();
  });

  it('opens from a keyboard-invoked contextmenu (Shift+F10 / Menu key)', () => {
    render(
      <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
        <div>Right-click me</div>
      </ContextMenu>,
    );
    const trigger = screen.getByTestId('ctx');
    // Anchor the trigger box so the rect fallback has a position to read.
    trigger.getBoundingClientRect = () =>
      ({
        left: 40,
        top: 10,
        bottom: 30,
        right: 100,
        width: 60,
        height: 20,
      }) as DOMRect;
    // Keyboard-initiated contextmenu: coords are (0,0) and detail is 0.
    fireEvent.contextMenu(trigger, {clientX: 0, clientY: 0, detail: 0});
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
  });

  describe('a menu that was never opened', () => {
    it('adds no popover element and no menu until its first open, which mounts and shows it', () => {
      render(
        <ContextMenu items={[{label: 'Cut'}]}>
          <div>Right-click me</div>
        </ContextMenu>,
      );
      expect(document.querySelector('[popover]')).toBeNull();
      expect(screen.queryByRole('menu', {hidden: true})).toBeNull();
      openMenu();
      const popover = document.querySelector('[popover]');
      expect(popover).not.toBeNull();
      expect(popover?.hasAttribute('popover-open')).toBe(true);
      expect(
        screen.getByRole('menuitem', {name: 'Cut', hidden: true}),
      ).toBeInTheDocument();
    });

    it('shows a first open as its layer attaches, and a later open within the event', () => {
      render(
        <ContextMenu items={[{label: 'Cut'}]}>
          <div>Right-click me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByText('Right-click me');
      const open = () =>
        trigger.dispatchEvent(
          new MouseEvent('contextmenu', {bubbles: true, cancelable: true}),
        );
      const showPopover = vi.mocked(HTMLElement.prototype.showPopover);
      act(() => {
        open();
        // No layer yet: the show waits for its popover element.
        expect(showPopover).not.toHaveBeenCalled();
      });
      // The commit attached the layer, which showed it.
      expect(showPopover).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(document, {key: 'Escape'});
      act(() => {
        open();
        // Mounted: shown in the event itself.
        expect(showPopover).toHaveBeenCalledTimes(2);
      });
    });

    it('a keyboard open moves focus to the first item once the menu shows, and Escape returns it', async () => {
      render(
        <ContextMenu items={[{label: 'Cut'}, {label: 'Copy'}]}>
          <button type="button">Right-click me</button>
        </ContextMenu>,
      );
      const button = screen.getByRole('button', {name: 'Right-click me'});
      button.focus();
      // Shift+F10 / the Menu key: a contextmenu at (0, 0) with no click count.
      fireEvent.contextMenu(button, {clientX: 0, clientY: 0, detail: 0});
      await waitFor(() => {
        expect(
          screen.getByRole('menuitem', {name: 'Cut', hidden: true}),
        ).toHaveFocus();
      });
      fireEvent.keyDown(document, {key: 'Escape'});
      expect(button).toHaveFocus();
    });

    it('carries the same trigger and cursor anchor attributes as after it opened', () => {
      render(
        <ContextMenu items={[{label: 'Cut'}]} data-testid="ctx">
          <div>Right-click me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByTestId('ctx');
      const describe = () => ({
        trigger: [...trigger.attributes].map(a => `${a.name}=${a.value}`),
        anchor: [...(trigger.lastElementChild?.attributes ?? [])].map(
          a => a.name,
        ),
        anchorName: (
          (trigger.lastElementChild as HTMLElement | null)?.style as unknown as
            Record<string, string> | undefined
        )?.anchorName,
      });
      const before = describe();
      openMenu();
      fireEvent.keyDown(document, {key: 'Escape'});
      expect(describe()).toEqual(before);
      expect(trigger.hasAttribute('aria-controls')).toBe(false);
      expect(trigger.hasAttribute('aria-haspopup')).toBe(false);
    });

    it('keeps its layer mounted after the first close, and a second open shows the same menu', () => {
      render(
        <ContextMenu items={[{label: 'Cut'}]}>
          <div>Right-click me</div>
        </ContextMenu>,
      );
      openMenu();
      const menu = screen.getByRole('menu', {hidden: true});
      fireEvent.keyDown(document, {key: 'Escape'});
      expect(menu.isConnected).toBe(true);
      expect(
        document.querySelector('[popover]')?.hasAttribute('popover-open'),
      ).toBe(false);
      openMenu();
      expect(screen.getByRole('menu', {hidden: true})).toBe(menu);
      expect(HTMLElement.prototype.showPopover).toHaveBeenCalledTimes(2);
    });
  });

  it('opens on touch long-press', () => {
    vi.useFakeTimers();
    try {
      render(
        <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
          <div>Long-press me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByTestId('ctx');
      fireEvent.touchStart(trigger, {
        touches: [{clientX: 20, clientY: 20}],
      });
      // Not open until the long-press threshold elapses.
      expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("on Android, a held finger opens at the browser's contextmenu, with no timer of its own", () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgentData: {platform: 'Android'},
    });
    try {
      render(
        <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
          <div>Long-press me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByTestId('ctx');
      fireEvent.touchStart(trigger, {
        touches: [{clientX: 20, clientY: 20}],
      });
      act(() => {
        vi.advanceTimersByTime(550);
      });
      expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
      const menuEvent = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 20,
        clientY: 20,
      });
      Object.defineProperty(menuEvent, 'pointerType', {value: 'touch'});
      act(() => {
        trigger.dispatchEvent(menuEvent);
      });
      expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('after a touch open, the first arrow key moves focus without focusVisible: false', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    vi.useFakeTimers();
    try {
      render(
        <ContextMenu
          items={[{label: 'Cut'}, {label: 'Copy'}]}
          data-testid="ctx">
          <div>Long-press me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByTestId('ctx');
      fireEvent.pointerDown(trigger, {pointerType: 'touch'});
      fireEvent.touchStart(trigger, {touches: [{clientX: 20, clientY: 20}]});
      act(() => {
        vi.advanceTimersByTime(500);
      });
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      // A touch open focuses the first row without the indicator.
      expect(focus).toHaveBeenLastCalledWith(
        expect.objectContaining({focusVisible: false}),
      );
      expect(focus.mock.contexts.at(-1)).toHaveTextContent('Cut');
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: 'ArrowDown',
      });
      // The key asks for plain focus, so the browser's own keyboard
      // modality decides the ring.
      expect(focus.mock.contexts.at(-1)).toHaveTextContent('Copy');
      expect(focus.mock.calls.at(-1)?.[0]?.focusVisible).not.toBe(false);
    } finally {
      vi.useRealTimers();
      focus.mockRestore();
    }
  });

  it('composes consumer touch handlers with long-press detection', () => {
    vi.useFakeTimers();
    try {
      const onTouchStart = vi.fn();
      render(
        <ContextMenu
          items={[{label: 'Item 1'}]}
          data-testid="ctx"
          onTouchStart={onTouchStart}>
          <div>Long-press me</div>
        </ContextMenu>,
      );

      fireEvent.touchStart(screen.getByTestId('ctx'), {
        touches: [{clientX: 20, clientY: 20}],
      });
      expect(onTouchStart).toHaveBeenCalledOnce();

      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(HTMLElement.prototype.showPopover).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears a pending long-press when a consumer prevents default on touch end', () => {
    vi.useFakeTimers();
    try {
      render(
        <ContextMenu
          items={[{label: 'Item 1'}]}
          data-testid="ctx"
          onTouchEnd={event => event.preventDefault()}>
          <div>Long-press me</div>
        </ContextMenu>,
      );

      const trigger = screen.getByTestId('ctx');
      fireEvent.touchStart(trigger, {
        touches: [{clientX: 20, clientY: 20}],
      });
      fireEvent.touchEnd(trigger);

      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('suppresses native text selection on the long-press trigger', () => {
    const source = readFileSync(
      'packages/core/src/ContextMenu/ContextMenu.tsx',
      'utf8',
    );

    expect(source).toMatch(
      /trigger:[\s\S]*?WebkitUserSelect: 'none',[\s\S]*?userSelect: 'none'/,
    );
    // The iOS callout stays off, except after a failed sheet hands one long
    // press to the browser.
    expect(source).toMatch(/noCallout: \{\s*WebkitTouchCallout: 'none',/);
    expect(source).toMatch(/!isSheetUnavailable && styles\.noCallout/);
  });

  it('cancels the long-press when the finger moves past the threshold', () => {
    vi.useFakeTimers();
    try {
      render(
        <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
          <div>Long-press me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByTestId('ctx');
      fireEvent.touchStart(trigger, {touches: [{clientX: 20, clientY: 20}]});
      // Move past MOVE_CANCEL_PX (10px) — treated as a scroll, not a press.
      fireEvent.touchMove(trigger, {touches: [{clientX: 20, clientY: 40}]});
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('ContextMenu items', () => {
  it('renders items with labels', () => {
    render(
      <ContextMenu items={[{label: 'Cut'}, {label: 'Copy'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();
    expect(
      screen.getByRole('menuitem', {name: 'Cut', hidden: true}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', {name: 'Copy', hidden: true}),
    ).toBeInTheDocument();
  });

  it('calls onClick when item is clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(
      <ContextMenu items={[{label: 'Cut', onClick: handleClick}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    await user.click(screen.getByRole('menuitem', {name: 'Cut', hidden: true}));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('does not call onClick when disabled', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(
      <ContextMenu
        items={[{label: 'Cut', onClick: handleClick, isDisabled: true}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    await user.click(screen.getByRole('menuitem', {name: 'Cut', hidden: true}));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('has aria-disabled when disabled', () => {
    render(
      <ContextMenu items={[{label: 'Cut', isDisabled: true}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();
    expect(
      screen.getByRole('menuitem', {name: 'Cut', hidden: true}),
    ).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('ContextMenu destructive variant', () => {
  it('forwards a destructive item variant to the shared menu item', () => {
    render(
      <ContextMenu
        items={[
          {label: 'Delete', variant: 'destructive', onClick: () => {}},
          {label: 'Rename', onClick: () => {}},
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    expect(
      screen.getByRole('menuitem', {name: 'Delete', hidden: true}),
    ).toHaveAttribute('data-variant', 'destructive');
    expect(
      screen.getByRole('menuitem', {name: 'Rename', hidden: true}),
    ).not.toHaveAttribute('data-variant');
  });
});

describe('ContextMenu sections', () => {
  it('renders section with title', () => {
    render(
      <ContextMenu
        items={[
          {
            type: 'section',
            title: 'Edit',
            items: [{label: 'Cut'}, {label: 'Copy'}],
          },
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    expect(screen.getByText('Edit')).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', {name: 'Cut', hidden: true}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', {name: 'Copy', hidden: true}),
    ).toBeInTheDocument();
  });

  it('has role="group" with aria-label', () => {
    render(
      <ContextMenu
        items={[
          {
            type: 'section',
            title: 'Edit',
            items: [{label: 'Cut'}],
          },
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    const group = screen.getByRole('group', {name: 'Edit', hidden: true});
    expect(group).toBeInTheDocument();
  });
});

describe('ContextMenu dividers', () => {
  it('renders dividers between items', () => {
    render(
      <ContextMenu
        items={[{label: 'Cut'}, {type: 'divider'}, {label: 'Paste'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    expect(
      screen.getByRole('menuitem', {name: 'Cut', hidden: true}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', {name: 'Paste', hidden: true}),
    ).toBeInTheDocument();
    expect(screen.getByRole('separator', {hidden: true})).toBeInTheDocument();
  });
});

describe('ContextMenu compound mode', () => {
  it('shows a sub-menu with a header or footer as its rows alone, and says why in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(
        <ContextMenu
          menuContent={
            <>
              <DropdownMenuItem label="Rename" onClick={() => {}} />
              <DropdownMenuSubMenu
                label="Labels"
                header={<input aria-label="Filter labels" />}
                footer={<button type="button">Create label</button>}>
                <DropdownMenuItem label="Bug" onClick={() => {}} />
              </DropdownMenuSubMenu>
            </>
          }>
          <div>Right-click me</div>
        </ContextMenu>,
      );
      fireEvent.contextMenu(screen.getByText('Right-click me'));
      const row = screen.getByRole('menuitem', {name: /Labels/, hidden: true});
      // No region can sit outside this menu, so none renders inside it.
      expect(row).toHaveAttribute('aria-haspopup', 'menu');
      fireEvent.click(row, {detail: 1});
      await waitFor(() => expect(row).toHaveAttribute('aria-expanded', 'true'));
      expect(screen.queryByRole('dialog', {hidden: true})).toBeNull();
      expect(
        screen.queryByRole('textbox', {name: 'Filter labels', hidden: true}),
      ).toBeNull();
      expect(
        screen.getByRole('menuitem', {name: 'Bug', hidden: true}),
      ).toBeInTheDocument();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('DropdownMenuSubMenu: header and footer'),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('renders menuContent as menu items', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <DropdownMenuItem label="Cut" onClick={() => {}} />
            <DropdownMenuItem label="Copy" onClick={() => {}} />
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();
    expect(
      screen.getByRole('menuitem', {name: 'Cut', hidden: true}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', {name: 'Copy', hidden: true}),
    ).toBeInTheDocument();
  });

  it('renders ContextMenuItem endContent', () => {
    render(
      <ContextMenu
        menuContent={
          <ContextMenuItem
            label="Cut"
            endContent={<span data-testid="shortcut">⌘X</span>}
            onClick={() => {}}
          />
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    expect(screen.getByTestId('shortcut')).toHaveTextContent('⌘X');
  });

  it('renders the menu divider surface through the ContextMenu alias', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <ContextMenuItem label="Cut" onClick={() => {}} />
            <ContextMenuDivider />
            <ContextMenuItem label="Delete" onClick={() => {}} />
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    expect(screen.getByRole('separator', {hidden: true})).toHaveClass(
      'astryx-dropdown-menu-divider',
    );
  });

  it('calls onClick when compound item is clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(
      <ContextMenu
        menuContent={<DropdownMenuItem label="Cut" onClick={handleClick} />}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    await user.click(screen.getByRole('menuitem', {name: 'Cut', hidden: true}));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('renders dividers between compound items', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <DropdownMenuItem label="Cut" onClick={() => {}} />
            <Divider />
            <DropdownMenuItem label="Paste" onClick={() => {}} />
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();

    expect(
      screen.getByRole('menuitem', {name: 'Cut', hidden: true}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', {name: 'Paste', hidden: true}),
    ).toBeInTheDocument();
    expect(screen.getByRole('separator', {hidden: true})).toBeInTheDocument();
  });

  describe('cursor anchor positioning (#3465)', () => {
    // The menu is anchored to a 1px element placed at the cursor point
    // *inside the trigger*, so it is positioned relative to the trigger's
    // context (scroll-follow + auto-flip) rather than the viewport.
    function getCursorAnchor(trigger: HTMLElement): HTMLElement {
      const anchor = trigger.querySelector<HTMLElement>('[aria-hidden="true"]');
      if (!anchor) {
        throw new Error('cursor anchor not found');
      }
      return anchor;
    }

    it('renders a 1px cursor anchor inside the trigger', () => {
      render(
        <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
          <div>Right-click me</div>
        </ContextMenu>,
      );
      const anchor = getCursorAnchor(screen.getByTestId('ctx'));
      expect(anchor.tagName).toBe('SPAN');
      // Carries an anchor-name while the menu is open, so the menu is
      // anchored to it via CSS anchor positioning (context mode), not fixed
      // viewport coordinates. Closed, it is no anchor.
      expect(anchor.style.anchorName).toBe('');
      openMenu();
      expect(anchor.style.anchorName).toMatch(/^--astryx-layer-/);
      // Owns a box: WebKit counts an empty anchor box inside a scroll
      // container as clipped, and `position-visibility` hides the menu.
      expect(anchor).toHaveStyle({width: '1px', height: '1px'});
    });

    it('places the cursor anchor at the pointer position relative to the trigger', () => {
      render(
        <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
          <div>Right-click me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByTestId('ctx');
      trigger.getBoundingClientRect = () =>
        ({
          left: 100,
          top: 50,
          right: 300,
          bottom: 150,
          width: 200,
          height: 100,
        }) as DOMRect;
      // Pointer at viewport (170, 90) -> local trigger offset (70, 40).
      fireEvent.contextMenu(trigger, {clientX: 170, clientY: 90, detail: 1});
      const anchor = getCursorAnchor(trigger);
      expect(anchor.style.left).toBe('70px');
      expect(anchor.style.top).toBe('40px');
    });

    it('anchors a keyboard-invoked menu to the trigger bottom-left', () => {
      render(
        <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
          <div>Right-click me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByTestId('ctx');
      trigger.getBoundingClientRect = () =>
        ({
          left: 40,
          top: 10,
          right: 100,
          bottom: 30,
          width: 60,
          height: 20,
        }) as DOMRect;
      // Keyboard-initiated contextmenu: coords (0,0), detail 0 -> local (0, height).
      fireEvent.contextMenu(trigger, {clientX: 0, clientY: 0, detail: 0});
      const anchor = getCursorAnchor(trigger);
      expect(anchor.style.left).toBe('0px');
      // The 1px anchor steps back into the trigger's last pixel row, so its
      // bottom edge (where the menu starts) is still the trigger's bottom.
      expect(anchor.style.top).toBe('19px');
    });

    it('keeps the anchor inside the trigger at its end edges, and nowhere else', () => {
      render(
        <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
          <div>Right-click me</div>
        </ContextMenu>,
      );
      const trigger = screen.getByTestId('ctx');
      trigger.getBoundingClientRect = () =>
        ({
          left: 100,
          top: 50,
          right: 300,
          bottom: 150,
          width: 200,
          height: 100,
        }) as DOMRect;
      const anchor = getCursorAnchor(trigger);
      // A point on the trigger's end edges steps back by the anchor's pixel.
      fireEvent.contextMenu(trigger, {clientX: 300, clientY: 150, detail: 1});
      expect(anchor.style.left).toBe('199px');
      expect(anchor.style.top).toBe('99px');
      // A point past the trigger (content overflowing it) stays at the
      // pointer, as does a point on the trigger's start edges.
      fireEvent.contextMenu(trigger, {clientX: 320, clientY: 50, detail: 1});
      expect(anchor.style.left).toBe('220px');
      expect(anchor.style.top).toBe('0px');
    });
  });
});

describe('ContextMenu selectable items', () => {
  it('renders checkbox and radio items with correct roles and state', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <ContextMenuRadioGroup
              value="name"
              onChange={() => {}}
              label="Sort by">
              <ContextMenuRadioItem value="name" label="Sort by name" />
              <ContextMenuRadioItem value="date" label="Sort by date" />
            </ContextMenuRadioGroup>
            <ContextMenuCheckboxItem label="Show hidden" value={true} />
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();
    expect(
      screen.getByRole('menuitemradio', {name: 'Sort by name', hidden: true}),
    ).toHaveAttribute('aria-checked', 'true');
    expect(
      screen.getByRole('menuitemradio', {name: 'Sort by date', hidden: true}),
    ).toHaveAttribute('aria-checked', 'false');
    expect(
      screen.getByRole('menuitemcheckbox', {name: 'Show hidden', hidden: true}),
    ).toHaveAttribute('aria-checked', 'true');
    expect(
      screen.getByRole('group', {name: 'Sort by', hidden: true}),
    ).toBeInTheDocument();
  });

  it('fires onChange for radio and checkbox items', async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const onToggle = vi.fn();
    render(
      <ContextMenu
        menuContent={
          <>
            <ContextMenuRadioGroup
              value="name"
              onChange={onSort}
              label="Sort by">
              <ContextMenuRadioItem value="name" label="Sort by name" />
              <ContextMenuRadioItem value="date" label="Sort by date" />
            </ContextMenuRadioGroup>
            <ContextMenuCheckboxItem
              label="Show hidden"
              value={false}
              onChange={onToggle}
            />
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    openMenu();
    await user.click(
      screen.getByRole('menuitemradio', {name: 'Sort by date', hidden: true}),
    );
    expect(onSort).toHaveBeenCalledWith('date');
    await user.click(
      screen.getByRole('menuitemcheckbox', {name: 'Show hidden', hidden: true}),
    );
    expect(onToggle).toHaveBeenCalledWith(true);
  });
});

describe('ContextMenu keyboard access for menuitemradio/menuitemcheckbox (#3829)', () => {
  it('arrow navigation reaches consumer-rendered menuitemradio and menuitemcheckbox items', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <DropdownMenuItem label="Cut" onClick={() => {}} />
            <div role="menuitemradio" tabIndex={-1} aria-checked="false">
              Newest
            </div>
            <div role="menuitemcheckbox" tabIndex={-1} aria-checked="false">
              Archived
            </div>
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const menu = screen.getByRole('menu', {hidden: true});
    screen.getByRole('menuitem', {name: 'Cut', hidden: true}).focus();

    fireEvent.keyDown(menu, {key: 'ArrowDown'});
    expect(
      screen.getByRole('menuitemradio', {name: 'Newest', hidden: true}),
    ).toHaveFocus();

    fireEvent.keyDown(menu, {key: 'ArrowDown'});
    expect(
      screen.getByRole('menuitemcheckbox', {name: 'Archived', hidden: true}),
    ).toHaveFocus();
  });

  it('activates a focused menuitemradio with Enter and a menuitemcheckbox with Space', () => {
    const onSelect = vi.fn();
    const onToggle = vi.fn();
    render(
      <ContextMenu
        menuContent={
          <>
            <DropdownMenuItem label="Cut" onClick={() => {}} />
            <div
              role="menuitemradio"
              tabIndex={-1}
              aria-checked="false"
              onClick={onSelect}>
              Newest
            </div>
            <div
              role="menuitemcheckbox"
              tabIndex={-1}
              aria-checked="false"
              onClick={onToggle}>
              Archived
            </div>
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const menu = screen.getByRole('menu', {hidden: true});

    screen.getByRole('menuitemradio', {name: 'Newest', hidden: true}).focus();
    fireEvent.keyDown(menu, {key: 'Enter'});
    expect(onSelect).toHaveBeenCalledTimes(1);

    screen
      .getByRole('menuitemcheckbox', {name: 'Archived', hidden: true})
      .focus();
    fireEvent.keyDown(menu, {key: ' '});
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('typeahead matches a menuitemradio label', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <DropdownMenuItem label="Cut" onClick={() => {}} />
            <div role="menuitemradio" tabIndex={-1} aria-checked="false">
              Newest
            </div>
            <div role="menuitemcheckbox" tabIndex={-1} aria-checked="false">
              Archived
            </div>
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    fireEvent.keyDown(screen.getByRole('menu', {hidden: true}), {key: 'n'});
    expect(
      screen.getByRole('menuitemradio', {name: 'Newest', hidden: true}),
    ).toHaveFocus();
  });

  it('typeahead matches a menuitemcheckbox label', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <DropdownMenuItem label="Cut" onClick={() => {}} />
            <div role="menuitemradio" tabIndex={-1} aria-checked="false">
              Newest
            </div>
            <div role="menuitemcheckbox" tabIndex={-1} aria-checked="false">
              Archived
            </div>
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    fireEvent.keyDown(screen.getByRole('menu', {hidden: true}), {key: 'a'});
    expect(
      screen.getByRole('menuitemcheckbox', {name: 'Archived', hidden: true}),
    ).toHaveFocus();
  });

  it('typeahead reaches an aria-disabled item, which stays discoverable', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <DropdownMenuItem label="Cut" onClick={() => {}} />
            <div role="menuitemradio" tabIndex={-1} aria-disabled="true">
              Newest
            </div>
            <div role="menuitemcheckbox" tabIndex={-1} aria-checked="false">
              Nightly
            </div>
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    // Anchor the search on 'Cut' so typeahead scans forward and meets the
    // disabled 'Newest' (also an 'n' match) before the enabled 'Nightly'.
    screen.getByRole('menuitem', {name: 'Cut', hidden: true}).focus();
    fireEvent.keyDown(screen.getByRole('menu', {hidden: true}), {key: 'n'});
    expect(
      screen.getByRole('menuitemradio', {name: 'Newest', hidden: true}),
    ).toHaveFocus();
  });

  it('reaches aria-disabled menuitemradio and menuitemcheckbox items during arrow navigation', () => {
    render(
      <ContextMenu
        menuContent={
          <>
            <DropdownMenuItem label="Cut" onClick={() => {}} />
            <div role="menuitemradio" tabIndex={-1} aria-disabled="true">
              Newest
            </div>
            <div role="menuitemcheckbox" tabIndex={-1} aria-disabled="true">
              Archived
            </div>
            <div role="menuitemradio" tabIndex={-1} aria-checked="false">
              Oldest
            </div>
          </>
        }>
        <div>Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const menu = screen.getByRole('menu', {hidden: true});
    screen.getByRole('menuitem', {name: 'Cut', hidden: true}).focus();

    fireEvent.keyDown(menu, {key: 'ArrowDown'});
    expect(
      screen.getByRole('menuitemradio', {name: 'Newest', hidden: true}),
    ).toHaveFocus();
    fireEvent.keyDown(menu, {key: 'ArrowDown'});
    expect(
      screen.getByRole('menuitemcheckbox', {name: 'Archived', hidden: true}),
    ).toHaveFocus();
  });

  it('renders a submenu from a nested items array and keyboard-reaches an item after it', () => {
    // Same inline-flyout scoping the DropdownMenu fix covers: the submenu's
    // items must not pollute the ContextMenu's roving order, and an item after
    // the submenu row must stay keyboard-reachable.
    const onDelete = vi.fn();
    render(
      <ContextMenu
        items={[
          {label: 'Cut', onClick: () => {}},
          {
            label: 'Move to',
            items: [
              {label: 'Folder A', onClick: () => {}},
              {label: 'Folder B', onClick: () => {}},
            ],
          },
          {type: 'divider'},
          {label: 'Delete', onClick: onDelete},
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('Right-click me'));
    // Two role="menu" exist (the context menu + the inline submenu flyout);
    // the context menu is the first in DOM order.
    const menu = screen.getAllByRole('menu', {hidden: true})[0];
    // The submenu trigger renders as a menuitem with aria-haspopup.
    const submenuTrigger = screen.getByRole('menuitem', {
      name: /Move to/,
      hidden: true,
    });
    expect(submenuTrigger).toHaveAttribute('aria-haspopup', 'menu');
    // Cut → Move to → Delete, one step per press (submenu items not swept in).
    screen.getByRole('menuitem', {name: 'Cut', hidden: true}).focus();
    fireEvent.keyDown(menu, {key: 'ArrowDown'});
    expect(submenuTrigger).toHaveFocus();
    fireEvent.keyDown(menu, {key: 'ArrowDown'});
    expect(
      screen.getByRole('menuitem', {name: 'Delete', hidden: true}),
    ).toHaveFocus();
  });
});

describe('ContextMenu data-driven submenu inside a section', () => {
  it('renders a submenu row for an item with nested items inside a section', () => {
    render(
      <ContextMenu
        items={[
          {
            type: 'section',
            title: 'Organize',
            items: [
              {label: 'Rename', onClick: () => {}},
              {
                label: 'Move to',
                items: [
                  {label: 'Folder A', onClick: () => {}},
                  {label: 'Folder B', onClick: () => {}},
                ],
              },
            ],
          },
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const trigger = screen.getByRole('menuitem', {
      name: /Move to/,
      hidden: true,
    });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(
      screen.getByRole('menuitem', {name: 'Folder A', hidden: true}),
    ).toBeInTheDocument();
  });
});

describe('ContextMenu press model', () => {
  const touch = {pointerType: 'touch', pointerId: 1};
  const item = (name: string) =>
    screen.getByRole('menuitem', {name, hidden: true});
  it('acts on the row under a finger release, once, and swallows the stray click', () => {
    const onCut = vi.fn();
    const onPaste = vi.fn();
    render(
      <ContextMenu
        items={[
          {label: 'Cut', onClick: onCut},
          {label: 'Copy'},
          {label: 'Paste', onClick: onPaste},
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('Right-click me'));
    expect(screen.getByRole('menu', {hidden: true})).toHaveAttribute(
      'data-astryx-menu-press',
    );
    fireEvent.pointerDown(item('Cut'), touch);
    fireEvent.pointerMove(item('Paste'), touch);
    expect(item('Paste')).toHaveFocus();
    fireEvent.pointerUp(item('Paste'), touch);
    fireEvent.click(item('Cut'), {detail: 1});
    expect(onPaste).toHaveBeenCalledTimes(1);
    expect(onCut).not.toHaveBeenCalled();
  });
});

describe('ContextMenuGroup', () => {
  it('carries the group semantics through the alias, not just the component', async () => {
    // Three public surfaces alias this component at once. An alias that
    // re-exports without the semantics would pass a render test and fail a
    // screen reader.
    render(
      <ContextMenu
        menuContent={
          <ContextMenuGroup title="Version history">
            <DropdownMenuItem label="Restore" onClick={() => {}} />
            <DropdownMenuItem label="Compare" onClick={() => {}} />
          </ContextMenuGroup>
        }>
        <div data-testid="target">Right-click me</div>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByTestId('target'));
    await waitFor(() =>
      expect(
        screen.getByRole('menuitem', {name: 'Restore', hidden: true}),
      ).toBeInTheDocument(),
    );

    const group = screen.getByRole('group', {
      name: 'Version history',
      hidden: true,
    });
    const heading = screen.getByText('Version history');
    expect(group).toHaveAttribute('aria-labelledby', heading.id);
    expect(group).toContainElement(
      screen.getByRole('menuitem', {name: 'Restore', hidden: true}),
    );
  });
});

describe('ContextMenu keyboard', () => {
  const item = (name: string) =>
    screen.getByRole('menuitem', {name, hidden: true});

  it('wraps arrow navigation at the ends', () => {
    render(
      <ContextMenu items={[{label: 'Cut'}, {label: 'Copy'}, {label: 'Paste'}]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const menu = screen.getByRole('menu', {hidden: true});
    item('Paste').focus();
    fireEvent.keyDown(menu, {key: 'ArrowDown'});
    expect(item('Cut')).toHaveFocus();
    fireEvent.keyDown(menu, {key: 'ArrowUp'});
    expect(item('Paste')).toHaveFocus();
  });
});

describe('ContextMenu inline trigger (triggerAs)', () => {
  it('an inline trigger keeps its flow', () => {
    render(
      <p>
        Filed under{' '}
        <ContextMenu
          triggerAs="span"
          data-testid="ref"
          items={[{label: 'Open', onClick: () => {}}]}>
          T123
        </ContextMenu>{' '}
        yesterday.
      </p>,
    );
    const trigger = screen.getByTestId('ref');
    expect(trigger.tagName).toBe('SPAN');
    expect(trigger.parentElement?.tagName).toBe('P');
    expect(trigger).not.toHaveStyle({display: 'block'});
    fireEvent.contextMenu(trigger, {clientX: 20, clientY: 10, detail: 1});
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
  });

  it('defaults to a block trigger', () => {
    render(
      <ContextMenu data-testid="area" items={[{label: 'Open'}]}>
        Area
      </ContextMenu>,
    );
    expect(screen.getByTestId('area').tagName).toBe('DIV');
  });
});

describe('ContextMenu position fallbacks', () => {
  const fallbacksOf = (popover: HTMLElement | null) =>
    (popover?.style.positionTryFallbacks ?? '')
      .split(',')
      .map(option => option.trim());

  it('flips the menu through named position options, with no flip tactic', () => {
    render(
      <ContextMenu data-testid="area" items={[{label: 'Open'}]}>
        Area
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByTestId('area'), {
      clientX: 20,
      clientY: 10,
      detail: 1,
    });
    const fallbacks = fallbacksOf(
      document.querySelector<HTMLElement>('[popover]'),
    );
    expect(fallbacks).toEqual([
      '--astryx-layer-flip-above-start',
      '--astryx-layer-flip-below-end',
      '--astryx-layer-flip-above-end',
      '--astryx-layer-slide-below-same',
      '--astryx-layer-slide-below-opposite',
    ]);
  });

  it('installs the named flips in the document head before the menu shows', () => {
    render(
      <ContextMenu data-testid="area" items={[{label: 'Open'}]}>
        Area
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByTestId('area'), {
      clientX: 20,
      clientY: 10,
      detail: 1,
    });
    const sheet = document.head.querySelector('#astryx-layer-named-flips');
    expect(sheet?.textContent).toContain(
      '@position-try --astryx-layer-flip-below-end{',
    );
  });

  it('gives an inline trigger the same fallbacks', () => {
    render(
      <p>
        Filed under{' '}
        <ContextMenu
          triggerAs="span"
          data-testid="ref"
          items={[{label: 'Open'}]}>
          T123
        </ContextMenu>
      </p>,
    );
    fireEvent.contextMenu(screen.getByTestId('ref'), {
      clientX: 20,
      clientY: 10,
      detail: 1,
    });
    const fallbacks = fallbacksOf(
      document.querySelector<HTMLElement>('[popover]'),
    );
    for (const option of fallbacks) {
      expect(option).not.toMatch(/^flip-(block|inline)/);
    }
    expect(fallbacks).toContain('--astryx-layer-flip-below-end');
  });
});

describe('ContextMenu outside dismissal', () => {
  const finger = (pointerId: number) => ({pointerType: 'touch', pointerId});

  // Holds a finger on the trigger until the long-press opens the menu. Only
  // the long-press delay is faked.
  function longPress(trigger: HTMLElement, pointerId: number) {
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    try {
      fireEvent.pointerDown(trigger, finger(pointerId));
      fireEvent.touchStart(trigger, {touches: [{clientX: 20, clientY: 20}]});
      act(() => {
        vi.advanceTimersByTime(500);
      });
    } finally {
      vi.useRealTimers();
    }
  }

  // What a browser sends after a touch: the lift, then compatibility mouse
  // events aimed at the element the finger held.
  function lift(target: HTMLElement, pointerId: number) {
    fireEvent.pointerUp(target, finger(pointerId));
    fireEvent.touchEnd(target);
    fireEvent.mouseDown(target);
    fireEvent.mouseUp(target);
    fireEvent.click(target);
  }

  function renderMenu(onOpenChange: (isOpen: boolean) => void) {
    render(
      <>
        <ContextMenu
          items={[{label: 'Cut'}, {label: 'Copy'}]}
          data-testid="ctx"
          onOpenChange={onOpenChange}>
          <div>Long-press me</div>
        </ContextMenu>
        <button type="button">Outside</button>
      </>,
    );
    return {
      trigger: screen.getByTestId('ctx'),
      outside: screen.getByRole('button', {name: 'Outside'}),
    };
  }

  it('the long press that opened the menu does not close it, mid-hold or as it lifts; the next press outside does', () => {
    const onOpenChange = vi.fn<(isOpen: boolean) => void>();
    const {trigger, outside} = renderMenu(onOpenChange);
    longPress(trigger, 1);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    // iOS: a compatibility mousedown while the finger is still down.
    fireEvent.mouseDown(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    // Chromium: the compatibility events that follow the lift.
    lift(trigger, 1);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    // A new press is a new gesture: a mouse press outside closes the menu.
    fireEvent.pointerDown(outside, {pointerType: 'mouse', pointerId: 9});
    fireEvent.mouseDown(outside);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('a finger long press that opens the menu through a pointer contextmenu (Chromium) does not close it as it lifts', () => {
    const onOpenChange = vi.fn<(isOpen: boolean) => void>();
    const {trigger, outside} = renderMenu(onOpenChange);
    fireEvent.pointerDown(trigger, finger(8));
    const contextmenu = createEvent.contextMenu(trigger, {
      clientX: 20,
      clientY: 15,
      detail: 1,
    });
    Object.defineProperty(contextmenu, 'pointerType', {value: 'touch'});
    fireEvent(trigger, contextmenu);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    lift(trigger, 8);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    // A right-click is not a finger: its gesture's next mousedown, outside,
    // closes the menu.
    fireEvent.pointerDown(trigger, {pointerType: 'mouse', pointerId: 1});
    fireEvent.contextMenu(trigger, {clientX: 20, clientY: 15, detail: 1});
    fireEvent.mouseDown(outside);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('a long press that moves the open menu keeps it open as it lifts', () => {
    const onOpenChange = vi.fn<(isOpen: boolean) => void>();
    const {trigger} = renderMenu(onOpenChange);
    fireEvent.contextMenu(trigger, {clientX: 50, clientY: 15, detail: 1});
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    longPress(trigger, 2);
    lift(trigger, 2);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it('a tap outside closes the menu through its compatibility mousedown; a scroll that starts outside leaves it open', () => {
    const onOpenChange = vi.fn<(isOpen: boolean) => void>();
    const {trigger, outside} = renderMenu(onOpenChange);
    fireEvent.contextMenu(trigger, {clientX: 50, clientY: 15, detail: 1});
    // The browser takes this finger for a scroll: no compatibility events.
    fireEvent.pointerDown(outside, finger(3));
    fireEvent.pointerCancel(outside, finger(3));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    fireEvent.pointerDown(outside, finger(4));
    lift(outside, 4);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('a mouse press or a pen press outside closes the menu at the press', () => {
    for (const pointerType of ['mouse', 'pen']) {
      const onOpenChange = vi.fn<(isOpen: boolean) => void>();
      const {trigger, outside} = renderMenu(onOpenChange);
      fireEvent.contextMenu(trigger, {clientX: 50, clientY: 15, detail: 1});
      fireEvent.pointerDown(outside, {pointerType, pointerId: 7});
      fireEvent.mouseDown(outside);
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
      cleanup();
    }
  });

  it('presses that send no mousedown leave the menu open, as before: a cancelled pointerdown, a finger drag, a second finger', () => {
    const onOpenChange = vi.fn<(isOpen: boolean) => void>();
    const {trigger, outside} = renderMenu(onOpenChange);
    fireEvent.contextMenu(trigger, {clientX: 50, clientY: 15, detail: 1});
    // A control that cancels its pointerdown (a NumberInput stepper, a
    // resize handle): the browser sends no mousedown.
    fireEvent.pointerDown(outside, {pointerType: 'mouse', pointerId: 1});
    fireEvent.pointerUp(outside, {pointerType: 'mouse', pointerId: 1});
    // A finger drag on a surface that does not pan (a Slider), lifted.
    fireEvent.pointerDown(outside, finger(5));
    fireEvent.pointerMove(outside, finger(5));
    fireEvent.pointerUp(outside, finger(5));
    // A second finger's tap.
    fireEvent.pointerDown(outside, finger(6));
    fireEvent.pointerDown(outside, finger(7));
    fireEvent.pointerUp(outside, finger(7));
    fireEvent.pointerCancel(outside, finger(6));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});

describe('ContextMenu: Tab from a flyout leaves the whole menu (APG menu button)', () => {
  it('Tab on a sub-menu row closes every level, once', async () => {
    const onOpenChange = vi.fn();
    render(
      <ContextMenu
        onOpenChange={onOpenChange}
        items={[
          {label: 'Cut', onClick: () => {}},
          {
            label: 'Move to',
            items: [
              {label: 'Folder A', onClick: () => {}},
              {label: 'Folder B', onClick: () => {}},
            ],
          },
        ]}>
        <div>Right-click me</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('Right-click me'));
    const menu = screen.getAllByRole('menu', {hidden: true})[0];
    const moveTo = screen.getByRole('menuitem', {
      name: /Move to/,
      hidden: true,
    });
    fireEvent.click(moveTo, {detail: 1});
    await waitFor(() =>
      expect(moveTo).toHaveAttribute('aria-expanded', 'true'),
    );
    const folder = screen.getByRole('menuitem', {
      name: 'Folder A',
      hidden: true,
    });
    act(() => folder.focus());
    onOpenChange.mockClear();
    const tab = fireEvent.keyDown(folder, {key: 'Tab'});
    expect(tab).toBe(true);
    expect(moveTo).toHaveAttribute('aria-expanded', 'false');
    expect(menu.closest('[popover]')).not.toHaveAttribute('popover-open');
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
