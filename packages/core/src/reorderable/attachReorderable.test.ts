// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {
  announceInModal,
  announceMessage,
  enclosingModalDialog,
} from '../hooks/useAnnounce';
import {INSERTION_LINE_THICKNESS} from '../List/ListReorderHandle';
import {createReorderable} from './createReorderable';
import type {ReorderMove} from './createReorderable';

type ReorderableAttachment = ReturnType<
  ReturnType<typeof createReorderable>['attach']
>;

vi.mock('../hooks/useAnnounce', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  announceMessage: vi.fn(() => null),
  announceInModal: vi.fn(() => null),
  enclosingModalDialog: vi.fn(() => null),
}));

const announced = () =>
  vi.mocked(announceMessage).mock.calls.map(([message]) => message);

type Apply = 'sync' | 'microtask' | 'chained' | 'rerender' | 'never' | 'late';

/** A plain list the app renders: one `<li>` per item, each with a button. */
function renderPlainList(
  names: string[],
  {
    apply = 'sync',
    isReorderable,
    handleTag = 'button',
    handleDescribedBy,
    handleText,
  }: {
    apply?: Apply;
    isReorderable?: (key: string | number) => boolean;
    handleTag?: 'button' | 'span';
    handleDescribedBy?: string;
    handleText?: string;
  } = {},
) {
  const container = document.createElement('ul');
  document.body.append(container);
  for (const name of names) {
    const row = document.createElement('li');
    row.dataset.key = name.toLowerCase();
    const text = document.createElement('span');
    text.textContent = name;
    const handle = document.createElement(handleTag);
    if (handle instanceof HTMLButtonElement) {
      handle.type = 'button';
    }
    handle.className = 'grip';
    if (handleText != null) {
      handle.textContent = handleText;
    }
    if (handleDescribedBy != null) {
      handle.setAttribute('aria-describedby', handleDescribedBy);
    }
    row.append(text, handle);
    container.append(row);
  }
  const rows = () => Array.from(container.querySelectorAll('li'));
  const moves: ReorderMove[] = [];
  const move = ({key, to}: ReorderMove) => {
    const row = rows().find(element => element.dataset.key === key);
    const rest = rows().filter(element => element !== row);
    if (row == null) {
      return;
    }
    const before = rest[to] ?? null;
    container.insertBefore(row, before);
  };
  const reorderable = createReorderable({
    onReorder: next => {
      moves.push(next);
      if (apply === 'sync') {
        move(next);
      } else if (apply === 'microtask') {
        // What React's flush of a setState made in this task does.
        queueMicrotask(() => move(next));
      } else if (apply === 'chained') {
        // A flush queued after attach's own check, still in this task.
        queueMicrotask(() => queueMicrotask(() => move(next)));
      } else if (apply === 'rerender') {
        // An app that renders every row again: new elements, same keys.
        move(next);
        for (const row of rows()) {
          row.replaceWith(row.cloneNode(true));
        }
      } else if (apply === 'late') {
        setTimeout(() => move(next), 0);
      }
    },
    isReorderable,
  });
  const attachment = reorderable.attach(container, {
    items: () =>
      rows().map(row => ({
        key: row.dataset.key ?? '',
        element: row,
        handle: row.querySelector<HTMLElement>('.grip') as HTMLElement,
      })),
  });
  const handle = (name: string) =>
    rows()
      .find(row => row.dataset.key === name.toLowerCase())
      ?.querySelector<HTMLElement>('.grip') as HTMLElement;
  const order = () => rows().map(row => row.textContent);
  return {container, reorderable, attachment, handle, order, moves};
}

/** Lets the end-of-task check and the controller's fallback run. */
async function settle() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
    await new Promise(resolve => setTimeout(resolve, 0));
  });
}

let attachments: ReorderableAttachment[] = [];
function track<T extends {attachment: ReorderableAttachment}>(value: T): T {
  attachments.push(value.attachment);
  return value;
}

beforeEach(() => {
  vi.mocked(announceMessage).mockClear();
});

afterEach(() => {
  for (const attachment of attachments) {
    attachment.detach();
  }
  attachments = [];
  document.body.innerHTML = '';
});

describe('createReorderable attach (spec:AST-103 FR4b)', () => {
  it('wires each handle as a named reorder toggle in the Tab order', () => {
    const {handle} = track(renderPlainList(['Milk', 'Eggs']));
    const milk = handle('Milk');
    expect(milk).toHaveAttribute('aria-pressed', 'false');
    expect(milk).toHaveAccessibleName('Reorder Milk');
    // Attached handles start no drag yet, so the description names none.
    expect(milk).toHaveAccessibleDescription(
      'Press Space or Enter, then the arrow keys to move this item one place at a time. Press Escape when you are done.',
    );
    expect(milk).not.toHaveAttribute('role');
  });

  it('gives a handle that is not a button the button role and a Tab stop', () => {
    const {handle} = track(renderPlainList(['Milk'], {handleTag: 'span'}));
    const milk = handle('Milk');
    expect(milk).toHaveAttribute('role', 'button');
    expect(milk).toHaveAttribute('tabindex', '0');
    milk.focus();
    fireEvent.keyDown(milk, {key: 'Enter'});
    expect(milk).toHaveAttribute('aria-pressed', 'true');
  });

  it('moves an item in reorder mode and announces its new place once', async () => {
    const {handle, order, moves} = track(
      renderPlainList(['Milk', 'Eggs', 'Bread']),
    );
    const milk = handle('Milk');
    act(() => milk.click());
    expect(milk).toHaveAttribute('aria-pressed', 'true');
    expect(milk).toHaveFocus();
    fireEvent.keyDown(milk, {key: 'ArrowDown'});
    expect(moves).toEqual([{key: 'milk', to: 1}]);
    await settle();
    expect(order()).toEqual(['Eggs', 'Milk', 'Bread']);
    expect(announced()).toEqual([
      'Milk, position 2 of 3, after Eggs, before Bread',
    ]);
    expect(milk).toHaveFocus();
    expect(milk).toHaveAttribute('aria-pressed', 'true');
  });

  it("draws reorder mode's line between two items' own boxes, past a divider that is no item", async () => {
    const {container, handle} = track(
      renderPlainList(['Milk', 'Eggs', 'Bread']),
    );
    // A divider after Milk, which `items()` does not list.
    const divider = document.createElement('div');
    divider.setAttribute('role', 'separator');
    container.insertBefore(divider, container.children[1]);
    // Each element is 40 px tall, laid out in the container's order.
    for (const element of Array.from(container.children)) {
      Object.defineProperties(element, {
        offsetParent: {configurable: true, get: () => container},
        offsetTop: {
          configurable: true,
          get: () => Array.from(container.children).indexOf(element) * 40,
        },
        offsetHeight: {configurable: true, value: 40},
      });
    }
    const bread = handle('Bread');
    act(() => bread.click());
    fireEvent.keyDown(bread, {key: 'ArrowUp'});
    await settle();
    // Milk ends at 40 px and Bread starts at 80 px, below the divider: the
    // line stands midway, as if the divider were not there.
    await waitFor(() =>
      expect(container.style.getPropertyValue('--astryx-reorder-line-y')).toBe(
        `${60 - INSERTION_LINE_THICKNESS / 2}px`,
      ),
    );
  });

  it('commits a move the app applies in a microtask, as a React flush does', async () => {
    const {handle, order} = track(
      renderPlainList(['Milk', 'Eggs', 'Bread'], {apply: 'microtask'}),
    );
    const milk = handle('Milk');
    act(() => milk.click());
    fireEvent.keyDown(milk, {key: 'ArrowDown'});
    await settle();
    expect(order()).toEqual(['Eggs', 'Milk', 'Bread']);
    expect(announced()).toEqual([
      'Milk, position 2 of 3, after Eggs, before Bread',
    ]);
  });

  it("names a handle after its item without the handle's own text", () => {
    const {handle} = track(renderPlainList(['Milk'], {handleText: '⋮⋮'}));
    expect(handle('Milk')).toHaveAccessibleName('Reorder Milk');
  });

  it('commits a move the app applies in a later microtask of the same task', async () => {
    const {handle, order} = track(
      renderPlainList(['Milk', 'Eggs', 'Bread'], {apply: 'chained'}),
    );
    const milk = handle('Milk');
    act(() => milk.click());
    fireEvent.keyDown(milk, {key: 'ArrowDown'});
    await settle();
    expect(order()).toEqual(['Eggs', 'Milk', 'Bread']);
    expect(announced()).toEqual([
      'Milk, position 2 of 3, after Eggs, before Bread',
    ]);
  });

  it('commits a move the app applies by rendering its rows again, and the new handle keeps the mode and the focus', async () => {
    const {handle, order} = track(
      renderPlainList(['Milk', 'Eggs', 'Bread'], {apply: 'rerender'}),
    );
    act(() => handle('Milk').click());
    fireEvent.keyDown(handle('Milk'), {key: 'ArrowDown'});
    await settle();
    expect(order()).toEqual(['Eggs', 'Milk', 'Bread']);
    expect(announced()).toEqual([
      'Milk, position 2 of 3, after Eggs, before Bread',
    ]);
    expect(handle('Milk')).toHaveAttribute('aria-pressed', 'true');
    expect(handle('Milk')).toHaveFocus();
  });

  it('refuses and announces a move the app does not apply', async () => {
    const {handle, order} = track(
      renderPlainList(['Milk', 'Eggs', 'Bread'], {apply: 'never'}),
    );
    const milk = handle('Milk');
    act(() => milk.click());
    fireEvent.keyDown(milk, {key: 'ArrowDown'});
    await settle();
    expect(order()).toEqual(['Milk', 'Eggs', 'Bread']);
    expect(announced()).toEqual(["Can't move Milk"]);
  });

  it('refuses a move the app applies in a later task', async () => {
    const {handle} = track(
      renderPlainList(['Milk', 'Eggs', 'Bread'], {apply: 'late'}),
    );
    const milk = handle('Milk');
    act(() => milk.click());
    fireEvent.keyDown(milk, {key: 'ArrowDown'});
    await settle();
    expect(announced()).toEqual(["Can't move Milk"]);
  });

  it('ends reorder mode on Escape and announces where the item is', async () => {
    const {handle} = track(renderPlainList(['Milk', 'Eggs', 'Bread']));
    const milk = handle('Milk');
    act(() => milk.click());
    fireEvent.keyDown(milk, {key: 'ArrowDown'});
    await settle();
    vi.mocked(announceMessage).mockClear();
    fireEvent.keyDown(milk, {key: 'Escape'});
    expect(milk).toHaveAttribute('aria-pressed', 'false');
    expect(announced()).toEqual(['Done, Milk at position 2 of 3']);
  });

  it('shows the hint while in reorder mode, its buttons doing what the keys do', async () => {
    const {handle, order} = track(renderPlainList(['Milk', 'Eggs', 'Bread']));
    const milk = handle('Milk');
    act(() => milk.click());
    // jsdom never opens a popover, so the hint layer stays hidden there.
    const down = await waitFor(() =>
      screen.getByRole('button', {name: 'Move down', hidden: true}),
    );
    act(() => down.click());
    await settle();
    expect(order()).toEqual(['Eggs', 'Milk', 'Bread']);
    act(() => screen.getByRole('button', {name: 'Done', hidden: true}).click());
    expect(milk).toHaveAttribute('aria-pressed', 'false');
  });

  it.each([
    {scope: 'ltr', region: 'rtl'},
    {scope: 'rtl', region: 'ltr'},
  ] as const)(
    "gives the hint the container's direction ($region) inside a $scope theme scope",
    async ({scope, region}) => {
      const {container, handle} = track(renderPlainList(['Milk', 'Eggs']));
      const themeScope = document.createElement('div');
      themeScope.dataset.astryxTheme = 'neutral';
      themeScope.dir = scope;
      const directionRegion = document.createElement('div');
      directionRegion.dir = region;
      document.body.append(themeScope);
      themeScope.append(directionRegion);
      directionRegion.append(container);
      act(() => handle('Milk').click());
      const done = await waitFor(() =>
        screen.getByRole('button', {name: 'Done', hidden: true}),
      );
      expect(directionRegion).not.toContainElement(done);
      expect(done.closest('[dir]')).toHaveAttribute('dir', region);
    },
  );

  it("starts reorder mode from the app's own UI with start(key)", () => {
    const {handle, reorderable} = track(renderPlainList(['Milk', 'Eggs']));
    act(() => reorderable.start('eggs'));
    expect(handle('Eggs')).toHaveAttribute('aria-pressed', 'true');
    expect(handle('Eggs')).toHaveFocus();
  });

  it('wires no handle for an item isReorderable rejects, and refuses moves past one at the end', async () => {
    const {handle} = track(
      renderPlainList(['Milk', 'Eggs', 'Pinned'], {
        isReorderable: key => key !== 'pinned',
      }),
    );
    expect(handle('Pinned')).not.toHaveAttribute('aria-pressed');
    const eggs = handle('Eggs');
    act(() => eggs.click());
    fireEvent.keyDown(eggs, {key: 'ArrowDown'});
    await settle();
    expect(announced()).toEqual(["Can't move past Pinned"]);
  });

  it('wires an item the app adds after attach at the next press', () => {
    const {container, handle} = track(renderPlainList(['Milk']));
    const row = document.createElement('li');
    row.dataset.key = 'eggs';
    row.innerHTML =
      '<span>Eggs</span><button type="button" class="grip"></button>';
    container.append(row);
    expect(handle('Eggs')).not.toHaveAttribute('aria-pressed');
    act(() => handle('Milk').click());
    expect(handle('Eggs')).toHaveAttribute('aria-pressed', 'false');
    expect(handle('Eggs')).toHaveAccessibleName('Reorder Eggs');
  });

  it('detach puts back every attribute and element, and stops listening', async () => {
    const {container, handle, attachment} = renderPlainList(['Milk', 'Eggs'], {
      handleTag: 'span',
      handleDescribedBy: 'own',
    });
    const milk = handle('Milk');
    expect(milk.getAttribute('aria-describedby')).toMatch(/^own \S+$/);
    // Reorder mode anchors the hint to the handle; detach comes while it is on.
    act(() => milk.click());
    expect(milk).toHaveAttribute('aria-pressed', 'true');
    const nodes = document.body.children.length;
    attachment.detach();
    await act(async () => {
      await Promise.resolve();
    });
    // The instructions and the hint's host both go.
    expect(document.body.children.length).toBe(nodes - 2);
    // The description the app set before attach stays.
    expect(milk).toHaveAttribute('aria-describedby', 'own');
    for (const name of [
      'role',
      'tabindex',
      'aria-pressed',
      'aria-label',
      'style',
    ]) {
      expect(milk).not.toHaveAttribute(name);
    }
    expect(milk).not.toHaveAttribute('data-astryx-list-reorder');
    expect(container.children.length).toBe(2);
    fireEvent.keyDown(milk, {key: 'Enter'});
    expect(milk).not.toHaveAttribute('aria-pressed');
  });

  it.each(['flex', 'grid'])(
    "leaves a %s parent's children as they were, and puts its own elements in the theme scope",
    async display => {
      const scope = document.createElement('div');
      scope.setAttribute('data-astryx-theme', 'neutral');
      const parent = document.createElement('div');
      parent.style.display = display;
      const before = document.createElement('div');
      const container = document.createElement('div');
      const after = document.createElement('div');
      const row = document.createElement('div');
      row.textContent = 'Milk';
      const grip = document.createElement('button');
      row.append(grip);
      container.append(row);
      parent.append(before, container, after);
      scope.append(parent);
      document.body.append(scope);
      const attachment = createReorderable({onReorder: () => {}}).attach(
        container,
        {items: () => [{key: 'milk', element: row, handle: grip}]},
      );
      act(() => grip.click());
      expect(Array.from(parent.children)).toEqual([before, container, after]);
      expect(container.children.length).toBe(1);
      const owned = Array.from(scope.children).filter(
        child => child !== parent,
      );
      expect(owned.length).toBeGreaterThan(0);
      for (const element of owned) {
        expect(
          (element as HTMLElement).hidden ||
            getComputedStyle(element).position === 'fixed',
        ).toBe(true);
      }
      act(() => attachment.detach());
      // The hint's host goes once the detaching task's work is done.
      await act(async () => {
        await Promise.resolve();
      });
      expect(Array.from(scope.children)).toEqual([parent]);
    },
  );

  it('detach keeps a description the app set while attached, and takes back only the hint', () => {
    const {handle, attachment} = renderPlainList(['Milk'], {
      handleDescribedBy: 'own',
    });
    const milk = handle('Milk');
    const hint = milk.getAttribute('aria-describedby')?.split(' ')[1];
    milk.setAttribute('aria-describedby', `${hint} later`);
    attachment.detach();
    expect(milk).toHaveAttribute('aria-describedby', 'later');
  });

  it('leaves Space and Enter on a control inside an item that is its own handle to that control', () => {
    const container = document.createElement('ul');
    document.body.append(container);
    const row = document.createElement('li');
    row.textContent = 'Milk';
    row.dataset.key = 'milk';
    const box = document.createElement('input');
    box.type = 'checkbox';
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'More';
    details.append(summary);
    const note = document.createElement('span');
    note.setAttribute('contenteditable', 'true');
    note.textContent = 'note';
    const cell = document.createElement('span');
    cell.setAttribute('tabindex', '-1');
    cell.textContent = 'cell';
    row.append(box, details, note, cell);
    container.append(row);
    const reorderable = createReorderable({onReorder: () => {}});
    attachments.push(
      reorderable.attach(container, {
        items: () => [{key: 'milk', element: row, handle: row}],
      }),
    );
    try {
      act(() => box.focus());
      fireEvent.keyDown(box, {key: ' '});
      expect(row).toHaveAttribute('aria-pressed', 'false');
      fireEvent.keyDown(box, {key: 'Enter'});
      expect(row).toHaveAttribute('aria-pressed', 'false');
      // A checkbox's Space fires a click on it, which belongs to it too.
      act(() => box.click());
      expect(row).toHaveAttribute('aria-pressed', 'false');
      // So does a disclosure's Enter, and a click into editable text.
      act(() => summary.click());
      expect(row).toHaveAttribute('aria-pressed', 'false');
      act(() => note.click());
      expect(row).toHaveAttribute('aria-pressed', 'false');
      act(() => cell.click());
      expect(row).toHaveAttribute('aria-pressed', 'false');
      act(() => row.focus());
      fireEvent.keyDown(row, {key: 'Enter'});
      expect(row).toHaveAttribute('aria-pressed', 'true');
    } finally {
      container.remove();
    }
  });

  it('moves an item that is its own handle', async () => {
    const container = document.createElement('ul');
    document.body.append(container);
    for (const name of ['Milk', 'Eggs']) {
      const row = document.createElement('li');
      row.textContent = name;
      row.dataset.key = name.toLowerCase();
      container.append(row);
    }
    const rows = () => Array.from(container.querySelectorAll('li'));
    const reorderable = createReorderable({
      onReorder: ({key, to}) => {
        const row = rows().find(element => element.dataset.key === key);
        const rest = rows().filter(element => element !== row);
        if (row != null) {
          container.insertBefore(row, rest[to] ?? null);
        }
      },
    });
    attachments.push(
      reorderable.attach(container, {
        items: () =>
          rows().map(row => ({
            key: row.dataset.key ?? '',
            element: row,
            handle: row,
          })),
      }),
    );
    const milk = rows()[0];
    expect(milk).toHaveAccessibleName('Reorder Milk');
    act(() => milk.focus());
    fireEvent.keyDown(milk, {key: 'Enter'});
    fireEvent.keyDown(milk, {key: 'ArrowDown'});
    await settle();
    expect(rows().map(row => row.textContent)).toEqual(['Eggs', 'Milk']);
    // Each read names it again from its text, not from the label it got.
    expect(milk).toHaveAccessibleName('Reorder Milk');
    expect(announced()).toEqual([
      'Milk, position 2 of 2, after Eggs, at the end',
    ]);
  });

  it("takes an app's new aria-label on a self-handle as its own, and detach restores the new one", () => {
    const container = document.createElement('ul');
    const row = document.createElement('li');
    row.setAttribute('aria-label', 'Ace of spades');
    container.append(row);
    document.body.append(container);
    const attachment = createReorderable({onReorder: () => {}}).attach(
      container,
      {items: () => [{key: 'ace', element: row, handle: row}]},
    );
    expect(row).toHaveAccessibleName('Reorder Ace of spades');
    row.setAttribute('aria-label', 'Ace of hearts');
    act(() => row.click());
    expect(row).toHaveAccessibleName('Reorder Ace of hearts');
    act(() => attachment.detach());
    expect(row).toHaveAttribute('aria-label', 'Ace of hearts');
  });

  it('names a handle that has aria-labelledby "Reorder" plus its item, and detach restores it', () => {
    const container = document.createElement('ul');
    const row = document.createElement('li');
    const title = document.createElement('span');
    title.id = 'card-title';
    title.textContent = 'King of hearts';
    row.append(title);
    row.setAttribute('aria-labelledby', 'card-title');
    container.append(row);
    document.body.append(container);
    const attachment = createReorderable({onReorder: () => {}}).attach(
      container,
      {items: () => [{key: 'king', element: row, handle: row}]},
    );
    expect(row).toHaveAccessibleName('Reorder King of hearts');
    expect(row).not.toHaveAttribute('aria-labelledby');
    act(() => attachment.detach());
    expect(row).toHaveAttribute('aria-labelledby', 'card-title');
    expect(row).not.toHaveAttribute('aria-label');
  });

  it('wires no handle for a keyless item', () => {
    const container = document.createElement('div');
    const row = document.createElement('div');
    row.textContent = 'Milk';
    const grip = document.createElement('button');
    row.append(grip);
    container.append(row);
    document.body.append(container);
    attachments.push(
      createReorderable({onReorder: () => {}}).attach(container, {
        items: () => [
          {key: undefined as unknown as string, element: row, handle: grip},
        ],
      }),
    );
    expect(grip).not.toHaveAttribute('aria-pressed');
    expect(grip).not.toHaveAttribute('aria-label');
  });

  it('names an item with no accessible name or text by its place, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const container = document.createElement('div');
    const row = document.createElement('div');
    const grip = document.createElement('button');
    row.append(grip);
    container.append(row);
    document.body.append(container);
    attachments.push(
      createReorderable({onReorder: () => {}}).attach(container, {
        items: () => [{key: 'a', element: row, handle: grip}],
      }),
    );
    expect(grip).toHaveAccessibleName('Reorder item 1');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('has no accessible name or text'),
    );
    warn.mockRestore();
  });

  it('announces inside the modal dialog that encloses the container', async () => {
    const dialog = document.createElement('dialog');
    document.body.append(dialog);
    vi.mocked(enclosingModalDialog).mockReturnValue(dialog);
    try {
      const {handle} = track(renderPlainList(['Milk', 'Eggs']));
      act(() => handle('Milk').click());
      fireEvent.keyDown(handle('Milk'), {key: 'ArrowDown'});
      await settle();
      expect(announceInModal).toHaveBeenCalledWith(
        dialog,
        'Milk, position 2 of 2, after Eggs, at the end',
        'polite',
      );
      expect(announced()).toEqual([]);
    } finally {
      vi.mocked(enclosingModalDialog).mockReturnValue(null);
      vi.mocked(announceInModal).mockClear();
    }
  });

  it('reorders two containers attached to one object each on its own, and start reaches the one attached last, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const moves: ReorderMove[] = [];
    const reorderable = createReorderable({
      onReorder: move => moves.push(move),
    });
    const make = (names: string[]) => {
      const container = document.createElement('ul');
      for (const name of names) {
        const row = document.createElement('li');
        row.dataset.key = name.toLowerCase();
        row.innerHTML = `<span>${name}</span><button type="button" class="grip"></button>`;
        container.append(row);
      }
      document.body.append(container);
      attachments.push(
        reorderable.attach(container, {
          items: () =>
            Array.from(container.querySelectorAll('li')).map(row => ({
              key: row.dataset.key ?? '',
              element: row,
              handle: row.querySelector<HTMLElement>('.grip') as HTMLElement,
            })),
        }),
      );
      return container;
    };
    const first = make(['Milk', 'Eggs']);
    const second = make(['Tea', 'Coffee']);
    act(() => reorderable.start('coffee'));
    expect(second.querySelectorAll('[aria-pressed="true"]').length).toBe(1);
    expect(first.querySelectorAll('[aria-pressed="true"]').length).toBe(0);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('more than one'));
    const milkGrip = first.querySelector<HTMLElement>('.grip') as HTMLElement;
    act(() => milkGrip.click());
    fireEvent.keyDown(milkGrip, {key: 'ArrowDown'});
    expect(moves).toEqual([{key: 'milk', to: 1}]);
    warn.mockRestore();
  });

  it('detach removes the dialog live region its announcement added, and leaves no empty class or style', async () => {
    const dialog = document.createElement('dialog');
    const kept = document.createElement('div');
    kept.setAttribute('data-astryx-modal-live-region', 'assertive');
    dialog.append(kept);
    document.body.append(dialog);
    vi.mocked(enclosingModalDialog).mockReturnValue(dialog);
    // The real announcer makes the dialog's region on its first message.
    vi.mocked(announceInModal).mockImplementation(
      (target, _message, politeness) => {
        const urgency = politeness ?? 'polite';
        if (
          target.querySelector(
            `:scope > [data-astryx-modal-live-region="${urgency}"]`,
          ) == null
        ) {
          const region = document.createElement('div');
          region.setAttribute('data-astryx-modal-live-region', urgency);
          target.append(region);
        }
        return null;
      },
    );
    try {
      const {container, handle, attachment} = renderPlainList(['Milk', 'Eggs']);
      expect(container.hasAttribute('class')).toBe(false);
      expect(container.hasAttribute('style')).toBe(false);
      act(() => handle('Milk').click());
      fireEvent.keyDown(handle('Milk'), {key: 'ArrowDown'});
      await settle();
      expect(
        dialog.querySelector('[data-astryx-modal-live-region="polite"]'),
      ).not.toBeNull();
      act(() => attachment.detach());
      expect(
        dialog.querySelector('[data-astryx-modal-live-region="polite"]'),
      ).toBeNull();
      expect(kept.isConnected).toBe(true);
      expect(container.hasAttribute('class')).toBe(false);
      expect(container.hasAttribute('style')).toBe(false);
    } finally {
      vi.mocked(enclosingModalDialog).mockReturnValue(null);
      vi.mocked(announceInModal).mockReset();
      vi.mocked(announceInModal).mockImplementation(() => null);
      dialog.remove();
    }
  });

  it("leaves a dialog live region that holds another component's message", async () => {
    const dialog = document.createElement('dialog');
    document.body.append(dialog);
    vi.mocked(enclosingModalDialog).mockReturnValue(dialog);
    vi.mocked(announceInModal).mockImplementation(
      (target, message, politeness) => {
        const urgency = politeness ?? 'polite';
        let region = target.querySelector(
          `:scope > [data-astryx-modal-live-region="${urgency}"]`,
        );
        if (region == null) {
          region = document.createElement('div');
          region.setAttribute('data-astryx-modal-live-region', urgency);
          target.append(region);
        }
        region.textContent = message;
        return null;
      },
    );
    try {
      const {handle, attachment} = renderPlainList(['Milk', 'Eggs']);
      act(() => handle('Milk').click());
      fireEvent.keyDown(handle('Milk'), {key: 'ArrowDown'});
      await settle();
      const region = dialog.querySelector(
        '[data-astryx-modal-live-region="polite"]',
      ) as HTMLElement;
      // Another component in the dialog announces after the move.
      region.textContent = 'Saved';
      act(() => attachment.detach());
      expect(region.isConnected).toBe(true);
      expect(region.textContent).toBe('Saved');
    } finally {
      vi.mocked(enclosingModalDialog).mockReturnValue(null);
      vi.mocked(announceInModal).mockReset();
      vi.mocked(announceInModal).mockImplementation(() => null);
      dialog.remove();
    }
  });

  it.each([
    'input',
    'read-only input',
    'inputmode none input',
    'textarea',
    'contenteditable',
    'editable-root child',
    'design-mode block',
  ] as const)(
    'leaves a %s handle unwired, since its keys go to the text',
    kind => {
      const container = document.createElement('ul');
      const row = document.createElement('li');
      row.textContent = 'Milk';
      let handle: HTMLElement;
      if (kind === 'textarea') {
        handle = document.createElement('textarea');
      } else if (kind === 'contenteditable') {
        handle = document.createElement('div');
        handle.setAttribute('contenteditable', 'true');
      } else if (kind === 'editable-root child') {
        row.setAttribute('contenteditable', 'true');
        handle = document.createElement('p');
      } else if (kind === 'design-mode block') {
        document.designMode = 'on';
        handle = document.createElement('p');
      } else {
        const input = document.createElement('input');
        input.type = 'text';
        input.readOnly = kind === 'read-only input';
        if (kind === 'inputmode none input') {
          input.setAttribute('inputmode', 'none');
        }
        handle = input;
      }
      row.append(handle);
      container.append(row);
      document.body.append(container);
      const reorderable = createReorderable({onReorder: () => {}});
      const attachment = reorderable.attach(container, {
        items: () => [{key: 'milk', element: row, handle}],
      });
      try {
        expect(handle.hasAttribute('aria-pressed')).toBe(false);
        expect(handle.hasAttribute('role')).toBe(false);
        act(() => reorderable.start('milk'));
        expect(handle.hasAttribute('aria-pressed')).toBe(false);
      } finally {
        attachment.detach();
        container.remove();
        document.designMode = 'off';
      }
    },
  );

  it.each(['disabled', 'aria-disabled', 'shadow', 'fieldset'] as const)(
    'leaves a %s handle unwired, and start skips it',
    kind => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const container = document.createElement('ul');
      const row = document.createElement('li');
      row.textContent = 'Milk';
      let handle: HTMLButtonElement;
      if (kind === 'shadow') {
        const host = document.createElement('span');
        const root = host.attachShadow({mode: 'open'});
        handle = document.createElement('button');
        root.append(handle);
        row.append(host);
      } else if (kind === 'fieldset') {
        const fieldset = document.createElement('fieldset');
        fieldset.disabled = true;
        handle = document.createElement('button');
        fieldset.append(handle);
        row.append(fieldset);
      } else {
        handle = document.createElement('button');
        if (kind === 'disabled') {
          handle.disabled = true;
        } else {
          handle.setAttribute('aria-disabled', 'true');
        }
        row.append(handle);
      }
      container.append(row);
      document.body.append(container);
      const reorderable = createReorderable({onReorder: () => {}});
      const attachment = reorderable.attach(container, {
        items: () => [{key: 'milk', element: row, handle}],
      });
      try {
        expect(handle.hasAttribute('aria-pressed')).toBe(false);
        expect(handle.hasAttribute('aria-label')).toBe(false);
        act(() => reorderable.start('milk'));
        expect(handle.hasAttribute('aria-pressed')).toBe(false);
      } finally {
        attachment.detach();
        container.remove();
        warn.mockRestore();
      }
    },
  );

  it('removes a dialog live region that holds only its own joined messages', async () => {
    const dialog = document.createElement('dialog');
    document.body.append(dialog);
    vi.mocked(enclosingModalDialog).mockReturnValue(dialog);
    // The shared writer joins the messages of one frame with a space.
    vi.mocked(announceInModal).mockImplementation(
      (target, message, politeness) => {
        const urgency = politeness ?? 'polite';
        let region = target.querySelector(
          `:scope > [data-astryx-modal-live-region="${urgency}"]`,
        );
        if (region == null) {
          region = document.createElement('div');
          region.setAttribute('data-astryx-modal-live-region', urgency);
          target.append(region);
        }
        region.textContent = region.textContent
          ? `${region.textContent} ${message}`
          : message;
        return null;
      },
    );
    try {
      const {handle, attachment} = renderPlainList(['Milk', 'Eggs', 'Tea']);
      act(() => handle('Milk').click());
      fireEvent.keyDown(handle('Milk'), {key: 'ArrowDown'});
      await settle();
      fireEvent.keyDown(handle('Milk'), {key: 'ArrowDown'});
      await settle();
      const region = dialog.querySelector(
        '[data-astryx-modal-live-region="polite"]',
      ) as HTMLElement;
      expect(region.textContent).toContain(' ');
      act(() => attachment.detach());
      expect(region.isConnected).toBe(false);
    } finally {
      vi.mocked(enclosingModalDialog).mockReturnValue(null);
      vi.mocked(announceInModal).mockReset();
      vi.mocked(announceInModal).mockImplementation(() => null);
      dialog.remove();
    }
  });

  it('wires a container attached before it is inserted, and places its instructions once it is', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const container = document.createElement('ul');
    const row = document.createElement('li');
    row.textContent = 'Milk';
    const handle = document.createElement('button');
    row.append(handle);
    container.append(row);
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(container, {
      items: () => [{key: 'milk', element: row, handle}],
    });
    const scope = document.createElement('div');
    scope.setAttribute('data-astryx-theme', 'neutral');
    try {
      expect(warn).not.toHaveBeenCalled();
      expect(handle.getAttribute('aria-pressed')).toBe('false');
      scope.append(container);
      document.body.append(scope);
      act(() => handle.click());
      expect(handle.getAttribute('aria-pressed')).toBe('true');
      const describedBy = handle.getAttribute('aria-describedby') ?? '';
      const instructions = document.getElementById(describedBy.split(' ')[0]);
      expect(instructions?.parentElement).toBe(scope);
    } finally {
      attachment.detach();
      scope.remove();
      warn.mockRestore();
    }
  });

  it('leaves a grip outside the container unwired, and start skips it', () => {
    const container = document.createElement('ul');
    const row = document.createElement('li');
    row.textContent = 'Milk';
    container.append(row);
    const outside = document.createElement('button');
    outside.type = 'button';
    document.body.append(container, outside);
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(container, {
      items: () => [{key: 'milk', element: row, handle: outside}],
    });
    try {
      expect(outside.hasAttribute('aria-pressed')).toBe(false);
      expect(outside.hasAttribute('aria-label')).toBe(false);
      act(() => reorderable.start('milk'));
      expect(outside.hasAttribute('aria-pressed')).toBe(false);
    } finally {
      attachment.detach();
      container.remove();
      outside.remove();
    }
  });

  it('leaves a grip inside the container but outside its item unwired', () => {
    const container = document.createElement('div');
    const row = document.createElement('div');
    row.textContent = 'Milk';
    const grip = document.createElement('button');
    grip.type = 'button';
    container.append(grip, row);
    document.body.append(container);
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(container, {
      items: () => [{key: 'milk', element: row, handle: grip}],
    });
    try {
      expect(grip.hasAttribute('aria-pressed')).toBe(false);
      act(() => reorderable.start('milk'));
      expect(grip.hasAttribute('aria-pressed')).toBe(false);
    } finally {
      attachment.detach();
      container.remove();
    }
  });

  it('does nothing, with a development warning, on the document body', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const row = document.createElement('div');
    row.textContent = 'Milk';
    const grip = document.createElement('button');
    grip.type = 'button';
    row.append(grip);
    document.body.append(row);
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(document.body, {
      items: () => [{key: 'milk', element: row, handle: grip}],
    });
    try {
      expect(grip.hasAttribute('aria-pressed')).toBe(false);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('document body'),
      );
    } finally {
      attachment.detach();
      row.remove();
      warn.mockRestore();
    }
  });

  it.each(['input-button', 'editor'] as const)(
    'moves an item with the arrows on an %s grip',
    kind => {
      const container = document.createElement('ul');
      if (kind === 'editor') {
        container.setAttribute('contenteditable', 'true');
      }
      const rows = ['Milk', 'Eggs'].map(name => {
        const row = document.createElement('li');
        row.dataset.key = name.toLowerCase();
        const text = document.createElement('span');
        text.textContent = name;
        let grip: HTMLElement;
        if (kind === 'input-button') {
          const input = document.createElement('input');
          input.type = 'button';
          grip = input;
        } else {
          const button = document.createElement('button');
          button.type = 'button';
          button.setAttribute('contenteditable', 'false');
          grip = button;
        }
        grip.className = 'grip';
        row.append(text, grip);
        container.append(row);
        return row;
      });
      document.body.append(container);
      const moves: ReorderMove[] = [];
      const reorderable = createReorderable({
        onReorder: next => {
          moves.push(next);
        },
      });
      const attachment = reorderable.attach(container, {
        items: () =>
          rows.map(row => ({
            key: row.dataset.key ?? '',
            element: row,
            handle: row.querySelector<HTMLElement>('.grip') as HTMLElement,
          })),
      });
      try {
        const grip = rows[0].querySelector<HTMLElement>('.grip') as HTMLElement;
        act(() => grip.click());
        expect(grip.getAttribute('aria-pressed')).toBe('true');
        fireEvent.keyDown(grip, {key: 'ArrowDown'});
        expect(moves).toEqual([{key: 'milk', to: 1}]);
      } finally {
        attachment.detach();
        container.remove();
      }
    },
  );

  it('wires a grip the app remounts inside a wired item at the first key on it', () => {
    const {container, attachment} = renderPlainList(['Milk', 'Eggs']);
    const row = container.querySelector('li') as HTMLElement;
    const old = row.querySelector('.grip') as HTMLElement;
    expect(old.getAttribute('aria-pressed')).toBe('false');
    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'grip';
    old.replaceWith(grip);
    try {
      expect(grip.hasAttribute('aria-pressed')).toBe(false);
      fireEvent.keyDown(grip, {key: 'Tab'});
      expect(grip.getAttribute('aria-pressed')).toBe('false');
      act(() => grip.click());
      expect(grip.getAttribute('aria-pressed')).toBe('true');
    } finally {
      attachment.detach();
    }
  });

  it('wires a handle that items() moves within a wired row at the first key on it', () => {
    const container = document.createElement('ul');
    const row = document.createElement('li');
    row.textContent = 'Milk';
    const first = document.createElement('button');
    first.type = 'button';
    const second = document.createElement('button');
    second.type = 'button';
    row.append(first, second);
    container.append(row);
    document.body.append(container);
    let handle: HTMLElement = first;
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(container, {
      items: () => [{key: 'milk', element: row, handle}],
    });
    try {
      expect(first.getAttribute('aria-pressed')).toBe('false');
      handle = second;
      fireEvent.keyDown(second, {key: 'Tab'});
      expect(second.getAttribute('aria-pressed')).toBe('false');
      expect(first.hasAttribute('aria-pressed')).toBe(false);
    } finally {
      attachment.detach();
      container.remove();
    }
  });

  it('copies no item on a click when no item changed, and names an item again when its text changes', () => {
    const {container, handle, attachment} = renderPlainList(['Milk', 'Eggs']);
    const clone = vi.spyOn(Node.prototype, 'cloneNode');
    try {
      act(() => container.click());
      expect(clone).not.toHaveBeenCalled();
      const text = container.querySelector('li span') as HTMLElement;
      text.textContent = 'Oat milk';
      act(() => container.click());
      expect(handle('Milk')).toHaveAccessibleName('Reorder Oat milk');
    } finally {
      clone.mockRestore();
      attachment.detach();
    }
  });

  it('names an item again when a labelledby image or a hidden part changes', () => {
    const {container, handle, attachment} = renderPlainList(['Milk', 'Eggs']);
    const [milkRow, eggsRow] = Array.from(container.querySelectorAll('li'));
    const caption = document.createElement('span');
    caption.id = 'milk-caption';
    const picture = document.createElement('img');
    picture.alt = 'Milk';
    caption.append(picture);
    document.body.append(caption);
    const text = milkRow.querySelector('span') as HTMLElement;
    text.textContent = '';
    milkRow.setAttribute('aria-labelledby', 'milk-caption');
    const eggsText = eggsRow.querySelector('span') as HTMLElement;
    const extra = document.createElement('span');
    extra.textContent = ' large';
    extra.hidden = true;
    eggsText.after(extra);
    try {
      act(() => container.click());
      expect(handle('Milk')).toHaveAccessibleName('Reorder Milk');
      picture.alt = 'Oat milk';
      extra.hidden = false;
      act(() => container.click());
      expect(handle('Milk')).toHaveAccessibleName('Reorder Oat milk');
      expect(handle('Eggs')).toHaveAccessibleName('Reorder Eggs large');
    } finally {
      attachment.detach();
      caption.remove();
    }
  });

  it.each(['key', 'row'] as const)(
    'leaves no empty style after detach on a handle wired again in reorder mode (new %s)',
    async change => {
      const {handle, attachment, container} = renderPlainList(['Milk', 'Eggs']);
      const milk = handle('Milk');
      const row = milk.closest('li') as HTMLLIElement;
      act(() => milk.click());
      expect(milk).toHaveAttribute('aria-pressed', 'true');
      await act(async () => {
        await Promise.resolve();
      });
      if (change === 'key') {
        row.dataset.key = 'oat';
      } else {
        const replacement = document.createElement('li');
        replacement.dataset.key = 'milk';
        replacement.append(...row.childNodes);
        row.replaceWith(replacement);
      }
      act(() => container.click());
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });
      attachment.detach();
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(milk).not.toHaveAttribute('style');
    },
  );

  it('leaves no empty style on a handle unwired while it holds the reorder hint', async () => {
    const {handle, attachment, container} = renderPlainList(['Milk', 'Eggs']);
    const milk = handle('Milk');
    act(() => milk.click());
    expect(milk).toHaveAttribute('aria-pressed', 'true');
    milk.setAttribute('aria-disabled', 'true');
    act(() => container.click());
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(milk).not.toHaveAttribute('style');
    attachment.detach();
    await act(async () => {
      await Promise.resolve();
    });
    expect(milk).not.toHaveAttribute('style');
  });

  it('reads no items while someone types in an editable item', () => {
    const container = document.createElement('ul');
    const row = document.createElement('li');
    const editor = document.createElement('div');
    editor.setAttribute('contenteditable', 'true');
    editor.textContent = 'Milk';
    const grip = document.createElement('button');
    grip.type = 'button';
    row.append(editor, grip);
    container.append(row);
    document.body.append(container);
    const items = vi.fn(() => [{key: 'milk', element: row, handle: grip}]);
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(container, {items});
    try {
      const reads = items.mock.calls.length;
      fireEvent.keyDown(editor, {key: 'a'});
      fireEvent.keyDown(editor, {key: 'b'});
      expect(items.mock.calls.length).toBe(reads);
    } finally {
      attachment.detach();
      container.remove();
    }
  });

  it('wires a grip added since the last read at the first key on it', () => {
    const {container, attachment} = renderPlainList(['Milk']);
    const row = document.createElement('li');
    row.dataset.key = 'eggs';
    const text = document.createElement('span');
    text.textContent = 'Eggs';
    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'grip';
    row.append(text, grip);
    container.append(row);
    try {
      expect(grip.hasAttribute('aria-pressed')).toBe(false);
      fireEvent.keyDown(grip, {key: 'Tab'});
      expect(grip.getAttribute('aria-pressed')).toBe('false');
      expect(grip.getAttribute('aria-label')).toContain('Eggs');
    } finally {
      attachment.detach();
    }
  });

  it('unwires, with a development warning, a container moved into a shadow root after attach', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const container = document.createElement('ul');
    const row = document.createElement('li');
    row.textContent = 'Milk';
    const handle = document.createElement('button');
    row.append(handle);
    container.append(row);
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(container, {
      items: () => [{key: 'milk', element: row, handle}],
    });
    const host = document.createElement('div');
    const root = host.attachShadow({mode: 'open'});
    document.body.append(host);
    try {
      expect(handle.getAttribute('aria-pressed')).toBe('false');
      root.append(container);
      act(() => reorderable.start('milk'));
      expect(handle.hasAttribute('aria-pressed')).toBe(false);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('inside a shadow root'),
      );
    } finally {
      attachment.detach();
      host.remove();
      warn.mockRestore();
    }
  });

  it('moves the hint into a dialog the list moved into between modes', () => {
    const {handle, attachment, container} = renderPlainList(['Milk', 'Eggs']);
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    document.body.append(dialog);
    try {
      act(() => handle('Milk').click());
      act(() => handle('Milk').click());
      dialog.append(container);
      act(() => handle('Milk').click());
      const done = screen.getByRole('button', {name: 'Done', hidden: true});
      expect(dialog.contains(done)).toBe(true);
    } finally {
      attachment.detach();
      dialog.remove();
    }
  });

  it('does nothing, with a development warning, on a container inside a shadow root', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const host = document.createElement('div');
    const root = host.attachShadow({mode: 'open'});
    const container = document.createElement('ul');
    const row = document.createElement('li');
    row.textContent = 'Milk';
    const handle = document.createElement('button');
    row.append(handle);
    container.append(row);
    root.append(container);
    document.body.append(host);
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(container, {
      items: () => [{key: 'milk', element: row, handle}],
    });
    try {
      expect(handle.hasAttribute('aria-pressed')).toBe(false);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('inside a shadow root'),
      );
      expect(
        document.body.querySelector('[id^="astryx-reorder-attach-hint-"]'),
      ).toBeNull();
    } finally {
      attachment.detach();
      host.remove();
      warn.mockRestore();
    }
  });

  it("wires handles from another window's document", () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const other = frame.contentDocument as Document;
    const container = other.createElement('ul');
    const row = other.createElement('li');
    row.innerHTML =
      '<span>Milk</span><button type="button" class="grip"></button>';
    container.append(row);
    other.body.append(container);
    const reorderable = createReorderable({onReorder: () => {}});
    const attachment = reorderable.attach(container, {
      items: () => [
        {
          key: 'milk',
          element: row,
          handle: row.querySelector<HTMLElement>('.grip') as HTMLElement,
        },
      ],
    });
    try {
      const grip = row.querySelector<HTMLElement>('.grip') as HTMLElement;
      expect(grip.getAttribute('aria-pressed')).toBe('false');
      expect(grip.hasAttribute('role')).toBe(false);
      // The press reaches it: the engine's checks hold for a node from
      // another window too.
      act(() => grip.click());
      expect(grip.getAttribute('aria-pressed')).toBe('true');
    } finally {
      attachment.detach();
      frame.remove();
    }
  });

  it('refuses a second attach on the same container, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {container, handle, attachment, moves} = renderPlainList([
      'Milk',
      'Eggs',
    ]);
    const second = createReorderable({onReorder: move => moves.push(move)});
    // The same items as the first attachment, so a second controller would
    // report a second move.
    const extra = second.attach(container, {
      items: () =>
        Array.from(container.querySelectorAll('li')).map(row => ({
          key: row.dataset.key ?? '',
          element: row,
          handle: row.querySelector<HTMLElement>('.grip') as HTMLElement,
        })),
    });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('already attached'),
    );
    act(() => handle('Milk').click());
    fireEvent.keyDown(handle('Milk'), {key: 'ArrowDown'});
    expect(moves).toHaveLength(1);
    extra.detach();
    act(() => attachment.detach());
    warn.mockRestore();
  });

  it('start passes over a container removed without detach', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const reorderable = createReorderable({onReorder: () => {}});
    const make = (name: string) => {
      const container = document.createElement('ul');
      const row = document.createElement('li');
      row.innerHTML = `<span>${name}</span><button type="button" class="grip"></button>`;
      container.append(row);
      document.body.append(container);
      const attachment = reorderable.attach(container, {
        items: () => [
          {
            key: name.toLowerCase(),
            element: row,
            handle: row.querySelector<HTMLElement>('.grip') as HTMLElement,
          },
        ],
      });
      return {container, attachment};
    };
    const first = make('Milk');
    const second = make('Tea');
    second.container.remove();
    act(() => reorderable.start('milk'));
    expect(
      first.container.querySelector('[aria-pressed="true"]'),
    ).not.toBeNull();
    expect(warn).not.toHaveBeenCalledWith(
      expect.stringContaining('more than one'),
    );
    act(() => first.attachment.detach());
    second.attachment.detach();
    first.container.remove();
    warn.mockRestore();
  });

  it('detach removes only the class tokens attach added', () => {
    const {container, handle, attachment} = renderPlainList(['Milk', 'Eggs']);
    container.className = 'app-list';
    act(() => handle('Milk').click());
    container.classList.add('app-added-later');
    act(() => attachment.detach());
    expect(container.className).toBe('app-list app-added-later');
  });

  it('detach in a React commit leaves the hint root to unmount after it', async () => {
    const {handle, attachment} = renderPlainList(['Milk', 'Eggs']);
    act(() => handle('Milk').click());
    const before = document.body.children.length;
    attachment.detach();
    // The hint host is hidden at once, and removed once the task's
    // synchronous work is done.
    await Promise.resolve();
    expect(document.body.children.length).toBeLessThan(before);
  });

  it('puts its own elements in the dialog that encloses the container', () => {
    const dialog = document.createElement('dialog');
    const container = document.createElement('ul');
    const row = document.createElement('li');
    row.textContent = 'Milk';
    const grip = document.createElement('button');
    row.append(grip);
    container.append(row);
    dialog.append(container);
    document.body.append(dialog);
    attachments.push(
      createReorderable({onReorder: () => {}}).attach(container, {
        items: () => [{key: 'milk', element: row, handle: grip}],
      }),
    );
    act(() => grip.click());
    const owned = Array.from(dialog.children).filter(
      child => child !== container,
    );
    expect(owned.length).toBe(2);
    expect(document.body.children.length).toBe(1);
  });

  it('keeps its own elements in a container that is itself a dialog, so a modal one leaves them usable', () => {
    const container = document.createElement('dialog');
    const row = document.createElement('li');
    row.textContent = 'Milk';
    const grip = document.createElement('button');
    row.append(grip);
    container.append(row);
    document.body.append(container);
    const attachment = createReorderable({onReorder: () => {}}).attach(
      container,
      {items: () => [{key: 'milk', element: row, handle: grip}]},
    );
    act(() => grip.click());
    expect(container.children.length).toBe(3);
    expect(document.body.children.length).toBe(1);
    attachment.detach();
    container.remove();
  });

  it('puts nothing in a container that is itself a theme scope', () => {
    for (const make of [
      () => {
        const scope = document.createElement('ul');
        scope.setAttribute('data-astryx-theme', '');
        return scope;
      },
    ]) {
      const container = make();
      const row = document.createElement('li');
      row.textContent = 'Milk';
      const grip = document.createElement('button');
      row.append(grip);
      container.append(row);
      document.body.append(container);
      const attachment = createReorderable({onReorder: () => {}}).attach(
        container,
        {items: () => [{key: 'milk', element: row, handle: grip}]},
      );
      act(() => grip.click());
      expect(Array.from(container.children)).toEqual([row]);
      attachment.detach();
      container.remove();
    }
  });

  it("follows an item's rename and an unnamed item's move in its handle's name", async () => {
    const container = document.createElement('ul');
    const make = (key: string, text: string) => {
      const row = document.createElement('li');
      row.dataset.key = key;
      const label = document.createElement('span');
      label.textContent = text;
      const grip = document.createElement('button');
      row.append(label, grip);
      container.append(row);
      return {row, label, grip};
    };
    const milk = make('milk', 'Milk');
    const blank = make('blank', '');
    document.body.append(container);
    const rows = () => Array.from(container.querySelectorAll('li'));
    attachments.push(
      createReorderable({
        onReorder: ({key, to}) => {
          const row = rows().find(element => element.dataset.key === key);
          const rest = rows().filter(element => element !== row);
          if (row != null) {
            container.insertBefore(row, rest[to] ?? null);
          }
        },
      }).attach(container, {
        items: () =>
          rows().map(row => ({
            key: row.dataset.key ?? '',
            element: row,
            handle: row.querySelector('button') as HTMLElement,
          })),
      }),
    );
    expect(blank.grip).toHaveAccessibleName('Reorder item 2');
    milk.label.textContent = 'Oat milk';
    act(() => blank.grip.click());
    expect(milk.grip).toHaveAccessibleName('Reorder Oat milk');
    fireEvent.keyDown(blank.grip, {key: 'ArrowUp'});
    await settle();
    expect(blank.grip).toHaveAccessibleName('Reorder item 1');
  });

  it("counts a keyless item in each move's place, and an item passes it", async () => {
    const container = document.createElement('ul');
    for (const [key, text] of [
      ['milk', 'Milk'],
      ['', 'Note'],
      ['eggs', 'Eggs'],
    ]) {
      const row = document.createElement('li');
      row.dataset.key = key;
      row.innerHTML = `<span>${text}</span><button type="button"></button>`;
      container.append(row);
    }
    document.body.append(container);
    const rows = () => Array.from(container.querySelectorAll('li'));
    const moves: ReorderMove[] = [];
    attachments.push(
      createReorderable({
        onReorder: move => {
          moves.push(move);
          const row = rows().find(element => element.dataset.key === move.key);
          const rest = rows().filter(element => element !== row);
          if (row != null) {
            container.insertBefore(row, rest[move.to] ?? null);
          }
        },
      }).attach(container, {
        items: () =>
          rows().map(row => ({
            key: (row.dataset.key || undefined) as unknown as string,
            element: row,
            handle: row.querySelector('button') as HTMLElement,
          })),
      }),
    );
    const milkGrip = rows()[0].querySelector('button') as HTMLElement;
    act(() => milkGrip.click());
    fireEvent.keyDown(milkGrip, {key: 'ArrowDown'});
    await settle();
    fireEvent.keyDown(milkGrip, {key: 'ArrowDown'});
    await settle();
    expect(moves).toEqual([
      {key: 'milk', to: 1},
      {key: 'milk', to: 2},
    ]);
    expect(rows().map(row => row.textContent)).toEqual([
      'Note',
      'Eggs',
      'Milk',
    ]);
    expect(announced()).not.toContain("Can't move Milk");
    // A keyless neighbour is named by its text, not by its place.
    expect(announced()[0]).toBe(
      'Milk, position 2 of 3, after Note, before Eggs',
    );
  });

  it('puts a handle with its own tabindex="-1" in the Tab order, and detach restores it', () => {
    const container = document.createElement('ul');
    const row = document.createElement('li');
    row.textContent = 'Milk';
    const grip = document.createElement('button');
    grip.setAttribute('tabindex', '-1');
    row.append(grip);
    container.append(row);
    document.body.append(container);
    const attachment = createReorderable({onReorder: () => {}}).attach(
      container,
      {items: () => [{key: 'milk', element: row, handle: grip}]},
    );
    expect(grip).toHaveAttribute('tabindex', '0');
    attachment.detach();
    expect(grip).toHaveAttribute('tabindex', '-1');
  });

  it('detach ends reorder mode without a word and restores the container', async () => {
    const {container, handle, attachment} = renderPlainList(['Milk', 'Eggs']);
    const className = container.className;
    act(() => handle('Milk').click());
    vi.mocked(announceMessage).mockClear();
    act(() => attachment.detach());
    expect(announced()).toEqual([]);
    expect(container.className).toBe(className);
    expect(container.style.position).toBe('');
    expect(container.children.length).toBe(2);
    await act(async () => {
      await Promise.resolve();
    });
    expect(document.body.children.length).toBe(1);
  });
});
