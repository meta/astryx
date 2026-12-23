// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useContextMenu.test.tsx
 * @input vitest (jsdom), Testing Library, useContextMenu in a component
 * @output Checks the hook as ContextMenu's engine on the caller's element:
 *   a right click, open() and close(), `isDisabled`, a swapped or removed
 *   element, a long press, a disabled row inside a ContextMenu, focus return
 *   (inside a shadow root too), a menu rendered inside its element, menu
 *   content that reads the caller's context, the outside-press listener's
 *   lifetime, and server rendering
 * @position Testing for useContextMenu.tsx
 */

import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createContext, use, useState} from 'react';
import {renderToString} from 'react-dom/server';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ContextMenu, ContextMenuItem} from './index';
import {useContextMenu, type UseContextMenuOptions} from './useContextMenu';

beforeEach(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('popover-open', '');
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('popover-open');
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

let controls: {
  open: (at?: {x: number; y: number}) => void;
  close: () => void;
  isOpen: boolean;
};

function Row(props: UseContextMenuOptions) {
  const menu = useContextMenu(props);
  controls = menu;
  return (
    <>
      <ul>
        <li {...menu.triggerProps} tabIndex={0} data-testid="row">
          Inbox
          {menu.anchor}
        </li>
      </ul>
      {menu.menu}
    </>
  );
}

function rightClick(target: Element, x = 30, y = 40): MouseEvent {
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

const menuNamed = (name: string) =>
  document.querySelector<HTMLElement>(`[role="menu"][aria-label="${name}"]`);
/** Whether the named menu's popover is showing (the popover mocks above). */
const isShowing = (name: string) =>
  menuNamed(name)?.closest('[popover]')?.hasAttribute('popover-open') === true;

const AccountContext = createContext('none');
AccountContext.displayName = 'AccountContext';

function Swap() {
  const [isFirst, setIsFirst] = useState(true);
  const menu = useContextMenu({label: 'Swap', items: [{label: 'A'}]});
  return (
    <>
      <button type="button" onClick={() => setIsFirst(false)}>
        swap
      </button>
      {isFirst ? (
        <div key="first" {...menu.triggerProps} data-testid="first">
          First
          {menu.anchor}
        </div>
      ) : (
        <div key="second" {...menu.triggerProps} data-testid="second">
          Second
          {menu.anchor}
        </div>
      )}
      {menu.menu}
    </>
  );
}

function Removable() {
  const [isShown, setIsShown] = useState(true);
  const menu = useContextMenu({label: 'Gone', items: [{label: 'A'}]});
  controls = menu;
  return (
    <>
      <button type="button" onClick={() => setIsShown(false)}>
        remove
      </button>
      {isShown && (
        <div {...menu.triggerProps}>
          Row
          {menu.anchor}
        </div>
      )}
      {menu.menu}
    </>
  );
}

function Inside() {
  const menu = useContextMenu({label: 'Inside', items: [{label: 'A'}]});
  return (
    <div {...menu.triggerProps} data-testid="row">
      Row
      {menu.anchor}
      {menu.menu}
    </div>
  );
}

function AccountItem() {
  return <ContextMenuItem label={`Signed in as ${use(AccountContext)}`} />;
}

function WithContent() {
  const menu = useContextMenu({
    label: 'Content',
    menuContent: <AccountItem />,
  });
  return (
    <div {...menu.triggerProps} data-testid="row">
      Row
      {menu.anchor}
      {menu.menu}
    </div>
  );
}

function Server() {
  const menu = useContextMenu({label: 'Server', items: [{label: 'A'}]});
  return (
    <div {...menu.triggerProps}>
      Row
      {menu.anchor}
      {menu.menu}
    </div>
  );
}

function DisabledRowInRegion() {
  const menu = useContextMenu({
    label: 'Row',
    isDisabled: true,
    items: [{label: 'A'}],
  });
  return (
    <ContextMenu label="Region" items={[{label: 'B'}]}>
      <div {...menu.triggerProps} data-testid="row">
        Row
        {menu.anchor}
      </div>
      {menu.menu}
    </ContextMenu>
  );
}

describe('useContextMenu', () => {
  it('opens on a right click on its element, and a choice runs and closes the menu', () => {
    const onArchive = vi.fn();
    render(
      <Row label="Row" items={[{label: 'Archive', onClick: onArchive}]} />,
    );
    const event = rightClick(screen.getByTestId('row'));
    expect(event.defaultPrevented).toBe(true);
    expect(isShowing('Row')).toBe(true);
    expect(controls.isOpen).toBe(true);
    fireEvent.click(
      screen.getByRole('menuitem', {name: 'Archive', hidden: true}),
    );
    expect(onArchive).toHaveBeenCalledTimes(1);
    expect(isShowing('Row')).toBe(false);
  });

  it('open() opens the menu, at a point or at the element, and close() closes it', () => {
    render(<Row label="Row" items={[{label: 'A'}]} />);
    act(() => controls.open({x: 12, y: 14}));
    expect(isShowing('Row')).toBe(true);
    act(() => controls.close());
    expect(isShowing('Row')).toBe(false);
    act(() => controls.open());
    expect(isShowing('Row')).toBe(true);
  });

  it('a disabled menu opens neither from a right click nor from open()', () => {
    render(<Row label="Row" isDisabled items={[{label: 'A'}]} />);
    const event = rightClick(screen.getByTestId('row'));
    expect(event.defaultPrevented).toBe(false);
    act(() => controls.open());
    expect(isShowing('Row')).toBe(false);
  });

  it('follows its element: a swapped element opens the menu, the old one no longer does', () => {
    render(<Swap />);
    const first = screen.getByTestId('first');
    fireEvent.click(screen.getByRole('button', {name: 'swap'}));
    expect(rightClick(first).defaultPrevented).toBe(false);
    expect(isShowing('Swap')).toBe(false);
    rightClick(screen.getByTestId('second'));
    expect(isShowing('Swap')).toBe(true);
  });

  it('an element removed while the menu is closed leaves open() a no-op', () => {
    render(<Removable />);
    fireEvent.click(screen.getByRole('button', {name: 'remove'}));
    expect(() => act(() => controls.open())).not.toThrow();
    expect(isShowing('Gone')).toBe(false);
  });

  it('opens on a finger held still on its element', () => {
    vi.useFakeTimers();
    render(<Row label="Row" items={[{label: 'A'}]} />);
    const row = screen.getByTestId('row');
    fireEvent.touchStart(row, {touches: [{clientX: 20, clientY: 20}]});
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(isShowing('Row')).toBe(true);
  });

  it('a held finger on a disabled row inside a ContextMenu opens the region’s menu', () => {
    vi.useFakeTimers();
    render(<DisabledRowInRegion />);
    fireEvent.touchStart(screen.getByTestId('row'), {
      touches: [{clientX: 20, clientY: 20}],
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(isShowing('Row')).toBe(false);
    expect(isShowing('Region')).toBe(true);
  });

  it('returns focus to its element on close, though focus was elsewhere when it opened', async () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <Row label="Row" items={[{label: 'A'}]} />
      </>,
    );
    screen.getByRole('button', {name: 'Elsewhere'}).focus();
    rightClick(screen.getByTestId('row'));
    await waitFor(() => {
      expect(
        screen.getByRole('menuitem', {name: 'A', hidden: true}),
      ).toHaveFocus();
    });
    fireEvent.keyDown(document, {key: 'Escape'});
    expect(screen.getByTestId('row')).toHaveFocus();
  });

  it('returns focus to its element inside a shadow root', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'open'});
    const container = document.createElement('div');
    shadow.append(container);
    const elsewhere = document.createElement('button');
    elsewhere.textContent = 'Elsewhere';
    document.body.append(elsewhere);
    try {
      render(<Row label="Row" items={[{label: 'A'}]} />, {container});
      const row = shadow.querySelector<HTMLElement>('[data-testid="row"]')!;
      elsewhere.focus();
      rightClick(row);
      await waitFor(() => {
        expect(shadow.querySelector('[role="menuitem"]')).toBe(
          shadow.activeElement,
        );
      });
      act(() => controls.close());
      expect(shadow.activeElement).toBe(row);
    } finally {
      host.remove();
      elsewhere.remove();
    }
  });

  it('returns focus to what had it before, when its element takes no focus', async () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <ContextMenu label="Plain" items={[{label: 'A'}]}>
          <p data-testid="plain">Plain trigger</p>
        </ContextMenu>
      </>,
    );
    const elsewhere = screen.getByRole('button', {name: 'Elsewhere'});
    elsewhere.focus();
    rightClick(screen.getByTestId('plain'));
    await waitFor(() => {
      expect(
        screen.getByRole('menuitem', {name: 'A', hidden: true}),
      ).toHaveFocus();
    });
    fireEvent.keyDown(document, {key: 'Escape'});
    expect(elsewhere).toHaveFocus();
  });

  it('returns focus inside a same-origin frame to that frame’s own element', async () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const inner = frame.contentDocument!;
    const container = inner.createElement('div');
    inner.body.append(container);
    const elsewhere = document.createElement('button');
    elsewhere.textContent = 'Elsewhere';
    document.body.append(elsewhere);
    try {
      render(
        <>
          <button type="button">Inner</button>
          <ContextMenu label="Framed" items={[{label: 'A'}]}>
            <p data-testid="framed">Framed trigger</p>
          </ContextMenu>
        </>,
        {container},
      );
      const innerButton = inner.querySelector('button')!;
      const trigger = inner.querySelector<HTMLElement>(
        '[data-testid="framed"]',
      )!;
      // The top document has its own focus; the frame keeps the element the
      // menu must return to.
      elsewhere.focus();
      innerButton.focus();
      rightClick(trigger);
      await waitFor(() => {
        expect(inner.querySelector('[role="menuitem"]')).toBe(
          inner.activeElement,
        );
      });
      fireEvent.keyDown(inner, {key: 'Escape'});
      expect(inner.activeElement).toBe(innerButton);
    } finally {
      frame.remove();
      elsewhere.remove();
    }
  });

  it('a right click inside a menu rendered inside its element neither moves nor reopens it', () => {
    render(<Inside />);
    const row = screen.getByTestId('row');
    // A box the anchor's point can move inside.
    row.getBoundingClientRect = () => new DOMRect(0, 0, 500, 500);
    rightClick(row);
    const anchor = row.querySelector<HTMLElement>(':scope > span[aria-hidden]');
    const placed = anchor?.style.left;
    const item = screen.getByRole('menuitem', {name: 'A', hidden: true});
    rightClick(item, 300, 300);
    expect(placed).toBe('30px');
    expect(anchor?.style.left).toBe(placed);
    expect(isShowing('Inside')).toBe(true);
  });

  it('renders its menu content in the caller’s tree, so the content reads the caller’s context', () => {
    render(
      <AccountContext value="ada">
        <WithContent />
      </AccountContext>,
    );
    rightClick(screen.getByTestId('row'));
    expect(
      screen.getByRole('menuitem', {name: 'Signed in as ada', hidden: true}),
    ).toBeTruthy();
  });

  it('listens for a press outside only while the menu is open, and stops when the element unmounts', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const mousedowns = (spy: typeof add) =>
      spy.mock.calls.filter(([type]) => type === 'mousedown').length;
    const {unmount} = render(<Row label="Row" items={[{label: 'A'}]} />);
    const addsClosed = mousedowns(add);
    rightClick(screen.getByTestId('row'));
    expect(mousedowns(add)).toBe(addsClosed + 1);
    // A press outside closes the menu and drops its listener.
    const removesOpen = mousedowns(remove);
    act(() => {
      document.body.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
    });
    expect(isShowing('Row')).toBe(false);
    expect(mousedowns(remove)).toBe(removesOpen + 1);
    rightClick(screen.getByTestId('row'));
    const removesBefore = mousedowns(remove);
    unmount();
    expect(mousedowns(remove)).toBe(removesBefore + 1);
  });

  it('renders on the server with its menu closed', () => {
    const html = renderToString(<Server />);
    expect(html).toContain('Row');
    expect(html).not.toContain('role="menu"');
  });
});
