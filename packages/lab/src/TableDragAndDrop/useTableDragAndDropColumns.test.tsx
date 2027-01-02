// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableDragAndDropColumns.test.tsx
 * @input A Table whose columns reorder through `useTableDragAndDropColumns`,
 *   alone, in right-to-left, beside selection, and with column settings
 * @output Proof that each ordered column's header gets one reorder handle
 *   that leaves the header's own name alone. Reorder mode moves a column by
 *   key along the inline axis, mirrored in right-to-left, with one report per
 *   move, the focus kept on the handle, and each place announced among the
 *   ordered columns. A column the reorderable rejects bounds the moves, and
 *   the hint's buttons do what the keys do
 * @position Testing for useTableDragAndDropColumns.tsx
 */

import {useMemo, useState, type Key, type ReactNode} from 'react';
import {
  act,
  cleanup,
  fireEvent,
  within,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createReorderable, type ReorderableOptions} from '@astryxdesign/core';
import {Dialog} from '@astryxdesign/core/Dialog';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {
  Table,
  useTableColumnSettings,
  useTableColumnSettingsState,
  useTableSelection,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {useTableDragAndDropColumns} from './useTableDragAndDropColumns';

interface Task extends Record<string, unknown> {
  id: string;
  name: string;
  owner: string;
  status: string;
  due: string;
}

const TASKS: Task[] = [
  {id: 't1', name: 'Notes', owner: 'Ava', status: 'Open', due: 'Mon'},
  {id: 't2', name: 'Demo', owner: 'Liam', status: 'Done', due: 'Tue'},
];

const COLUMNS: TableColumn<Task>[] = [
  {key: 'name', header: 'Name'},
  {key: 'owner', header: 'Owner'},
  {key: 'status', header: 'Status'},
  {key: 'due', header: 'Due'},
];

function moveKey(keys: ReadonlyArray<string>, key: Key, to: number): string[] {
  const rest = keys.filter(item => item !== key);
  return [...rest.slice(0, to), String(key), ...rest.slice(to)];
}

function Tasks({
  onReorder,
  isReorderable,
  hasSelection = false,
  handle,
}: {
  onReorder: (move: {key: Key; to: number}) => void;
  isReorderable?: (key: Key) => boolean;
  hasSelection?: boolean;
  handle?: ReorderableOptions['handle'];
}): ReactNode {
  const [order, setOrder] = useState(() => COLUMNS.map(column => column.key));
  const reorderable = useMemo(
    () =>
      createReorderable({
        onReorder: move => {
          onReorder(move);
          setOrder(current => moveKey(current, move.key, move.to));
        },
        isReorderable,
        handle,
      }),
    [onReorder, isReorderable, handle],
  );
  const dragColumns = useTableDragAndDropColumns<Task>({
    reorderable,
    columnKeys: order,
  });
  const selection = useTableSelection<Task>({
    getIsItemSelected: () => false,
    onSelectItem: () => {},
    onSelectAll: () => {},
    getIsAllSelected: () => false,
    getRowLabel: task => task.name,
  });
  const columns = order.map(
    key => COLUMNS.find(column => column.key === key) as TableColumn<Task>,
  );
  return (
    <Table
      aria-label="Tasks"
      data={TASKS}
      columns={columns}
      idKey="id"
      plugins={hasSelection ? {selection, dragColumns} : {dragColumns}}
    />
  );
}

function SettingsTasks({
  onReorder,
}: {
  onReorder: (move: {key: Key; to: number}) => void;
}): ReactNode {
  const [active, setActive] = useState<ReadonlyArray<string>>([
    'name',
    'status',
    'due',
  ]);
  const settings = useTableColumnSettingsState({
    columns: COLUMNS.map(column => ({
      key: column.key,
      label: String(column.header),
    })),
    activeColumnKeys: active,
    onChangeActiveColumnKeys: setActive,
  });
  const columnSettings = useTableColumnSettings<Task>(
    settings.columnSettingsConfig,
  );
  const reorderable = useMemo(
    () =>
      createReorderable({
        onReorder: move => {
          onReorder(move);
          setActive(current => moveKey(current, move.key, move.to));
        },
      }),
    [onReorder],
  );
  const dragColumns = useTableDragAndDropColumns<Task>({
    reorderable,
    columnKeys: settings.activeColumnKeys,
  });
  return (
    <Table
      aria-label="Tasks"
      data={TASKS}
      columns={COLUMNS}
      idKey="id"
      plugins={{columnSettings, dragColumns}}
    />
  );
}

/** The hook in the component that renders, and the Table in a child that shows it later. */
function LaterTasks({
  onReorder,
  scrollRole,
}: {
  onReorder: ReorderableOptions['onReorder'];
  scrollRole?: 'region';
}): ReactNode {
  const reorderable = useMemo(
    () => createReorderable({onReorder}),
    [onReorder],
  );
  const dragColumns = useTableDragAndDropColumns<Task>({
    reorderable,
    columnKeys: COLUMNS.map(column => column.key),
  });
  return <Disclosure dragColumns={dragColumns} scrollRole={scrollRole} />;
}

function Disclosure({
  dragColumns,
  scrollRole,
}: {
  dragColumns: TablePlugin<Task>;
  scrollRole?: 'region';
}): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  const scrollWrapper: TablePlugin<Task> = {
    transformScrollWrapper: props => ({
      ...props,
      htmlProps: {...props.htmlProps, role: scrollRole},
    }),
  };
  return (
    <>
      <button type="button" onClick={() => setIsOpen(open => !open)}>
        Tasks
      </button>
      {isOpen ? (
        <Table
          aria-label="Tasks"
          data={TASKS}
          columns={COLUMNS}
          idKey="id"
          plugins={
            scrollRole == null ? {dragColumns} : {scrollWrapper, dragColumns}
          }
        />
      ) : null}
    </>
  );
}

/**
 * Counts the listeners added to elements and not removed since. React's own
 * root listeners, bound functions it keeps for the page's life, are left out.
 */
function trackListeners(): () => number {
  const live = new Map<EventTarget, Set<string>>();
  const ids = new WeakMap<object, number>();
  let count = 0;
  const idOf = (value: object) => {
    let id = ids.get(value);
    if (id == null) {
      count += 1;
      id = count;
      ids.set(value, id);
    }
    return id;
  };
  const keyOf = (
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions,
  ) =>
    `${type}:${idOf(listener)}:${typeof options === 'boolean' ? options : options?.capture === true}`;
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  vi.spyOn(EventTarget.prototype, 'addEventListener').mockImplementation(
    function (this: EventTarget, type, listener, options) {
      if (
        this instanceof Element &&
        listener != null &&
        !String(listener).includes('[native code]')
      ) {
        const keys = live.get(this) ?? new Set<string>();
        keys.add(keyOf(type, listener, options));
        live.set(this, keys);
      }
      add.call(this, type, listener, options);
    },
  );
  vi.spyOn(EventTarget.prototype, 'removeEventListener').mockImplementation(
    function (this: EventTarget, type, listener, options) {
      if (listener != null) {
        live.get(this)?.delete(keyOf(type, listener, options));
      }
      remove.call(this, type, listener, options);
    },
  );
  return () => [...live.values()].reduce((sum, keys) => sum + keys.size, 0);
}

const handleOf = (name: string) =>
  screen.getByRole('button', {name: `Reorder ${name}`});

const headers = () =>
  screen.getAllByRole('columnheader').map(header => header.textContent);

describe('useTableDragAndDropColumns', () => {
  // The live region outlives each test: clear it, so one test's message is
  // never read by the next.
  afterEach(() => {
    const {result, unmount} = renderHook(() => useAnnounce());
    act(() => result.current(''));
    unmount();
    vi.restoreAllMocks();
  });

  it("puts one reorder handle in each ordered column's header, and keeps the header's own name", () => {
    render(<Tasks onReorder={vi.fn()} hasSelection />);
    for (const name of ['Name', 'Owner', 'Status', 'Due']) {
      const handle = handleOf(name);
      expect(handle).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByRole('columnheader', {name})).toContainElement(handle);
    }
    // The selection column is not one of the ordered columns.
    expect(screen.getAllByRole('button', {name: /^Reorder /})).toHaveLength(4);
  });

  it("names a handle by its header's text as it reads, block by block", () => {
    function TwoLineHeader(): ReactNode {
      const reorderable = useMemo(
        () => createReorderable({onReorder: () => {}}),
        [],
      );
      const dragColumns = useTableDragAndDropColumns<Task>({
        reorderable,
        columnKeys: ['name', 'due'],
      });
      return (
        <Table
          aria-label="Tasks"
          data={TASKS}
          columns={[
            {key: 'name', header: 'Name'},
            {
              key: 'due',
              header: (
                <span>
                  Due<div>date</div>
                </span>
              ),
            },
          ]}
          idKey="id"
          plugins={{dragColumns}}
        />
      );
    }
    render(<TwoLineHeader />);
    expect(
      screen.getByRole('button', {name: 'Reorder Due date'}),
    ).toBeInTheDocument();
  });

  it("reveals each handle with its header cell for the reorderable's adaptive reveal, and keeps it named and in the tab order", async () => {
    const user = userEvent.setup();
    render(
      <Tasks
        onReorder={vi.fn()}
        handle={{placement: 'start', revealBehavior: 'adaptive'}}
      />,
    );
    const handle = handleOf('Name');
    const header = screen.getByRole('columnheader', {name: 'Name'});
    expect(header).toContainElement(handle);
    const revealed = {handle: handle.className, header: header.className};
    await user.tab();
    expect(handle).toHaveFocus();
    cleanup();
    // The reveal hides only the paint, where the pointer is fine: a handle
    // that always shows takes neither reveal style.
    render(<Tasks onReorder={vi.fn()} handle={{placement: 'start'}} />);
    expect(handleOf('Name').className).not.toBe(revealed.handle);
    expect(screen.getByRole('columnheader', {name: 'Name'}).className).not.toBe(
      revealed.header,
    );
  });

  it('moves a column in reorder mode, one report per move, keeps the focus on its handle and announces its place and neighbours', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(<Tasks onReorder={onReorder} />);
    handleOf('Owner').focus();
    await user.keyboard('{Enter}');
    expect(handleOf('Owner')).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{ArrowRight}');
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder).toHaveBeenLastCalledWith({key: 'owner', to: 2});
    expect(headers()).toEqual(['Name', 'Status', 'Owner', 'Due']);
    expect(handleOf('Owner')).toHaveFocus();
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Owner, position 3 of 4, after Status, before Due',
      ),
    );
    await user.keyboard('{ArrowRight}');
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Owner, position 4 of 4, after Due, at the end',
      ),
    );
    // Past the end, nothing moves.
    await user.keyboard('{ArrowRight}');
    expect(onReorder).toHaveBeenCalledTimes(2);
    await user.keyboard('{Escape}');
    expect(handleOf('Owner')).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() =>
      expect(document.body).toHaveTextContent('Done, Owner at position 4 of 4'),
    );
  });

  it('returns the focus to the handle after a move from a hint button that holds it', async () => {
    const user = userEvent.setup();
    render(<Tasks onReorder={vi.fn()} />);
    handleOf('Owner').focus();
    await user.keyboard('{Enter}');
    // A screen reader's cursor can focus the hint's buttons.
    const right = screen.getByRole('button', {
      name: 'Move right',
      hidden: true,
    });
    right.focus();
    await user.click(right);
    expect(headers()).toEqual(['Name', 'Status', 'Owner', 'Due']);
    await waitFor(() => expect(handleOf('Owner')).toHaveFocus());
  });

  it('leaves focus on the host page when a frame loses its reorder handle', async () => {
    const frame = document.createElement('iframe');
    const outside = document.createElement('button');
    document.body.append(frame, outside);
    try {
      const doc = frame.contentDocument;
      if (doc == null) {
        throw new Error('Expected the table frame to have a document.');
      }
      const container = doc.createElement('div');
      doc.body.append(container);
      const onReorder = vi.fn();
      const view = render(<Tasks onReorder={onReorder} />, {container});
      const owner = within(container).getByRole('button', {
        name: 'Reorder Owner',
      });
      owner.focus();
      fireEvent.click(owner);
      expect(owner.getAttribute('aria-pressed')).toBe('true');
      outside.focus();
      expect(document.activeElement === outside).toBe(true);
      expect(doc.activeElement?.getAttribute('aria-label')).toBe(
        'Reorder Owner',
      );
      view.rerender(
        <Tasks onReorder={onReorder} isReorderable={key => key !== 'owner'} />,
      );
      await act(async () => {});
      expect(owner.isConnected).toBe(false);
      expect(document.activeElement === outside).toBe(true);
      expect(doc.activeElement?.tagName).toBe('BODY');
      view.unmount();
    } finally {
      frame.remove();
      outside.remove();
    }
  });

  it.each(['handle', 'hint', 'outside'])(
    'closes mode when its handle becomes ineligible (focus: %s)',
    async focus => {
      const onReorder = vi.fn();
      const user = userEvent.setup();
      const view = (isReorderable?: (key: Key) => boolean) => (
        <>
          <button>Outside</button>
          <Tasks onReorder={onReorder} isReorderable={isReorderable} />
        </>
      );
      const {rerender} = render(view());
      handleOf('Owner').focus();
      await user.keyboard('{Enter}');
      expect(handleOf('Owner')).toHaveAttribute('aria-pressed', 'true');
      const outside = screen.getByRole('button', {name: 'Outside'});
      if (focus === 'hint') {
        screen.getByRole('button', {name: 'Done', hidden: true}).focus();
      } else if (focus === 'outside') {
        outside.focus();
      }

      rerender(view(key => key !== 'owner'));
      await act(async () => {});

      expect(screen.queryByRole('button', {name: 'Reorder Owner'})).toBeNull();
      expect(
        screen.queryByRole('button', {name: 'Done', hidden: true}),
      ).toBeNull();
      expect(
        focus === 'outside'
          ? outside
          : screen.getByRole('columnheader', {name: 'Owner'}),
      ).toHaveFocus();
      expect(onReorder).not.toHaveBeenCalled();
      outside.focus();
      expect(
        screen.getByRole('columnheader', {name: 'Owner'}),
      ).not.toHaveAttribute('tabindex');
      rerender(view());
      expect(handleOf('Owner')).toHaveAttribute('aria-pressed', 'false');
    },
  );

  it('announces each move inside the modal its Table sits in', async () => {
    const user = userEvent.setup();
    // jsdom has no modal dialogs: stand in for one opened modally.
    const dialogs = HTMLDialogElement.prototype;
    const ownShowModal = Object.getOwnPropertyDescriptor(dialogs, 'showModal');
    const ownClose = Object.getOwnPropertyDescriptor(dialogs, 'close');
    dialogs.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
      this.dataset.modal = 'true';
    });
    dialogs.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      delete this.dataset.modal;
    });
    const matches = Element.prototype.matches;
    const isModal = vi
      .spyOn(Element.prototype, 'matches')
      .mockImplementation(function (this: Element, selector: string) {
        return selector === ':modal'
          ? this instanceof HTMLDialogElement &&
              this.open &&
              this.dataset.modal === 'true'
          : matches.call(this, selector);
      });
    try {
      function InDialog(): ReactNode {
        const [order, setOrder] = useState(() =>
          COLUMNS.map(column => column.key),
        );
        const reorderable = useMemo(
          () =>
            createReorderable({
              onReorder: ({key, to}) =>
                setOrder(current => moveKey(current, key, to)),
            }),
          [],
        );
        // The plugin's owner renders the dialog, so it sits outside it.
        const dragColumns = useTableDragAndDropColumns<Task>({
          reorderable,
          columnKeys: order,
        });
        return (
          <Dialog isOpen onOpenChange={() => {}} aria-label="Columns">
            <Table
              aria-label="Tasks"
              data={TASKS}
              columns={order.map(
                key =>
                  COLUMNS.find(
                    column => column.key === key,
                  ) as TableColumn<Task>,
              )}
              idKey="id"
              plugins={{dragColumns}}
            />
          </Dialog>
        );
      }
      render(<InDialog />);
      const dialog = screen.getByRole('dialog', {name: 'Columns'});
      handleOf('Owner').focus();
      await user.keyboard('{Enter}{ArrowRight}');
      await waitFor(() =>
        expect(
          dialog.querySelector(
            ':scope > [data-astryx-modal-live-region="polite"]',
          ),
        ).toHaveTextContent('Owner, position 3 of 4, after Status, before Due'),
      );
    } finally {
      cleanup();
      isModal.mockRestore();
      for (const [name, own] of [
        ['showModal', ownShowModal],
        ['close', ownClose],
      ] as const) {
        if (own == null) {
          Reflect.deleteProperty(dialogs, name);
        } else {
          Object.defineProperty(dialogs, name, own);
        }
      }
    }
  });

  it('mirrors the arrow keys in right-to-left', async () => {
    // jsdom computes no direction from `dir`: an element inside a
    // right-to-left subtree reads as one.
    const computed = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element, pseudo) => {
        const style = computed(element, pseudo);
        if (element.closest('[dir="rtl"]') == null) {
          return style;
        }
        return new Proxy(style, {
          get: (target, property) => {
            if (property === 'direction') {
              return 'rtl';
            }
            const value = Reflect.get(target, property, target);
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
      },
    );
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(
      <div dir="rtl">
        <Tasks onReorder={onReorder} />
      </div>,
    );
    handleOf('Owner').focus();
    await user.keyboard('{Enter}{ArrowLeft}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'owner', to: 2});
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'owner', to: 0});
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Owner, position 1 of 4, at the top, before Name',
      ),
    );
  });

  it('keeps a column the reorderable rejects in place, and refuses a move past it by name', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(
      <Tasks onReorder={onReorder} isReorderable={key => key !== 'name'} />,
    );
    expect(
      screen.queryByRole('button', {name: 'Reorder Name'}),
    ).not.toBeInTheDocument();
    // The kept column keeps its header as it is: no room for a handle.
    const name = screen.getByRole('columnheader', {name: 'Name'});
    const owner = screen.getByRole('columnheader', {name: /Owner/});
    expect(name.className).not.toBe(owner.className);
    handleOf('Owner').focus();
    await user.keyboard('{Enter}{ArrowLeft}');
    expect(onReorder).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(document.body).toHaveTextContent("Can't move past Name"),
    );
  });

  it("moves with the hint's buttons as with the keys", async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(<Tasks onReorder={onReorder} />);
    await user.click(handleOf('Status'));
    expect(handleOf('Status')).toHaveAttribute('aria-pressed', 'true');
    // jsdom never opens a popover, so the hint stays hidden there.
    await user.click(
      screen.getByRole('button', {name: 'Move left', hidden: true}),
    );
    expect(onReorder).toHaveBeenLastCalledWith({key: 'status', to: 1});
    expect(handleOf('Status')).toHaveFocus();
    await user.click(screen.getByRole('button', {name: 'Done', hidden: true}));
    expect(handleOf('Status')).toHaveAttribute('aria-pressed', 'false');
  });

  it("disables the hint's move past the first or last column, as a List's, mirrored in right-to-left", async () => {
    const user = userEvent.setup();
    const hintMove = (name: string) =>
      screen.getByRole('button', {name, hidden: true});
    const {unmount} = render(<Tasks onReorder={vi.fn()} />);
    await user.click(handleOf('Name'));
    // jsdom never opens a popover, so the hint stays hidden there.
    expect(hintMove('Move left')).toHaveAttribute('aria-disabled', 'true');
    expect(hintMove('Move right')).not.toHaveAttribute('aria-disabled');
    await user.click(hintMove('Move left'));
    expect(handleOf('Name')).toHaveAttribute('aria-pressed', 'true');
    // Once it moves on, the column can move back.
    await user.click(hintMove('Move right'));
    await waitFor(() =>
      expect(hintMove('Move left')).not.toHaveAttribute('aria-disabled'),
    );
    unmount();
    const computed = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element, pseudo) => {
        const style = computed(element, pseudo);
        if (element.closest('[dir="rtl"]') == null) {
          return style;
        }
        return new Proxy(style, {
          get: (target, property) => {
            if (property === 'direction') {
              return 'rtl';
            }
            const value = Reflect.get(target, property, target);
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
      },
    );
    render(
      <div dir="rtl">
        <Tasks onReorder={vi.fn()} />
      </div>,
    );
    await user.click(handleOf('Name'));
    // In right-to-left the first column is on the right.
    expect(hintMove('Move right')).toHaveAttribute('aria-disabled', 'true');
    expect(hintMove('Move left')).not.toHaveAttribute('aria-disabled');
  });

  it("starts reorder mode from the app's own action through the reorderable's start", async () => {
    const user = userEvent.setup();
    function WithAction(): ReactNode {
      const [order, setOrder] = useState(() =>
        COLUMNS.map(column => column.key),
      );
      const reorderable = useMemo(
        () =>
          createReorderable({
            onReorder: ({key, to}) =>
              setOrder(current => moveKey(current, key, to)),
          }),
        [],
      );
      const dragColumns = useTableDragAndDropColumns<Task>({
        reorderable,
        columnKeys: order,
      });
      return (
        <>
          <button type="button" onClick={() => reorderable.start('owner')}>
            Move Owner
          </button>
          <Table
            aria-label="Tasks"
            data={TASKS}
            columns={order.map(
              key =>
                COLUMNS.find(column => column.key === key) as TableColumn<Task>,
            )}
            idKey="id"
            plugins={{dragColumns}}
          />
        </>
      );
    }
    render(<WithAction />);
    await user.click(screen.getByRole('button', {name: 'Move Owner'}));
    expect(handleOf('Owner')).toHaveFocus();
    expect(handleOf('Owner')).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{ArrowRight}');
    expect(headers()).toEqual(['Name', 'Status', 'Owner', 'Due']);
  });

  it('removes every listener of its drags at unmount', () => {
    const listeners = trackListeners();
    render(<Tasks onReorder={vi.fn()} />);
    expect(listeners()).toBeGreaterThan(0);
    cleanup();
    expect(listeners()).toBe(0);
  });

  it.each(['group', 'region'] as const)(
    'moves a column in a %s a child shows later and releases the drag when hidden',
    async role => {
      const user = userEvent.setup();
      const onReorder = vi.fn();
      render(
        <LaterTasks
          onReorder={onReorder}
          scrollRole={role === 'region' ? role : undefined}
        />,
      );
      const toggle = screen.getByRole('button', {name: 'Tasks'});
      await user.click(toggle);
      const table = screen.getByRole('table');
      const area = screen.getByRole(role, {name: 'Tasks'});
      const bounds = () =>
        DOMRect.fromRect({x: 0, y: 0, width: 400, height: 120});
      area.getBoundingClientRect = bounds;
      table.getBoundingClientRect = bounds;
      screen.getAllByRole('columnheader').forEach((header, index) => {
        header.getBoundingClientRect = () =>
          DOMRect.fromRect({x: index * 100, y: 0, width: 100, height: 40});
      });
      const mouse = {
        pointerType: 'mouse',
        pointerId: 1,
        button: 0,
        clientY: 20,
      };
      fireEvent.pointerDown(handleOf('Owner'), {...mouse, clientX: 150});
      fireEvent.pointerMove(area, {...mouse, clientX: 160});
      fireEvent.pointerUp(area, {...mouse, clientX: 265});
      expect(onReorder).toHaveBeenCalledExactlyOnceWith({key: 'owner', to: 2});
      await user.click(toggle);
      expect(screen.queryByRole('table')).toBeNull();
      fireEvent.pointerUp(area, {...mouse, clientX: 320});
      expect(onReorder).toHaveBeenCalledTimes(1);
    },
  );

  it('counts the active columns of column settings, which own the order', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(<SettingsTasks onReorder={onReorder} />);
    expect(headers()).toEqual(['Name', 'Status', 'Due']);
    handleOf('Due').focus();
    await user.keyboard('{Enter}{ArrowLeft}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'due', to: 1});
    expect(headers()).toEqual(['Name', 'Due', 'Status']);
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Due, position 2 of 3, after Name, before Status',
      ),
    );
  });
});
