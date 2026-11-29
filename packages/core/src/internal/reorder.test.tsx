// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reorder.test.tsx
 * @input Core's internal reorder entry: a reorderable object's options, and
 *   List's reorder session run over rows that are not ListItems
 * @output Proof that the session reorders a list whose rows hold their own
 *   content: rows of any tag, with the handle anywhere inside each. It reports
 *   each move to the object and keeps a rejected row in place. The options
 *   read back as the object was made with them. The entry loads no reorder
 *   code: the handle comes with the object
 * @position Testing for packages/core/src/internal/reorder.ts, the internal
 *   entry that Core's TransferList uses
 */

import {readFileSync} from 'node:fs';
import {useId, useRef, useState, type Key, type ReactNode} from 'react';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {pointerQuery} from '../gestures/__tests__/pointerQuery';
import {useAnnounce} from '../hooks/useAnnounce';
import {INSERTION_LINE_THICKNESS} from '../List/ListReorderHandle';
import {MOUSE_DRAG_SLOP} from '../List/listReorderEngine';
import {createReorderable} from '../reorderable/createReorderable';
import {
  ListReorderScope,
  reorderableOptions,
  useListReorderScope,
  type ReorderRows,
} from './reorder';

/**
 * Rows 41 to 45 of 100 mount, between two spacers that hold no place. An
 * `apart` row mounts too, before them, as a window keeps a focused row. A
 * `detailAfter` row has a detail element after it that holds no place, as
 * an expanded table row does.
 */
function WindowedRows({
  onReorder,
  isReorderable,
  apart,
  detailAfter,
  markBeforeDetail = false,
  tick = 0,
}: {
  onReorder: (move: {key: Key; to: number}) => void;
  isReorderable?: (key: Key) => boolean;
  apart?: string;
  detailAfter?: string;
  /** An SVG element, with no box of its own, between the row and its details. */
  markBeforeDetail?: boolean;
  tick?: number;
}): ReactNode {
  const listRef = useRef<HTMLUListElement>(null);
  const hintId = useId();
  const [items, setItems] = useState(() =>
    Array.from({length: 100}, (_, index) => `Row ${index + 1}`),
  );
  const [reorderable] = useState(() =>
    createReorderable({
      onReorder: move => {
        onReorder(move);
        setItems(current => {
          const rest = current.filter(item => item !== move.key);
          return [
            ...rest.slice(0, move.to),
            String(move.key),
            ...rest.slice(move.to),
          ];
        });
      },
      isReorderable,
    }),
  );
  const itemsRef = useCommittedRef(items);
  const [rows] = useState<ReorderRows>(() => ({
    read: container =>
      Array.from(container.querySelectorAll<HTMLElement>('[data-row]')),
    holds: (element, container) =>
      element.parentElement === container && element.matches('[data-row]'),
    indexOf: row => Number(row.dataset.row),
    // The fixture's moves keep its 100 rows.
    count: () => 100,
    keyAt: place => itemsRef.current[place],
    fitPreview: (preview, row) => {
      preview.dataset.fittedFrom = row.dataset.row;
    },
  }));
  const scope = useListReorderScope(
    reorderable,
    () => listRef.current,
    hintId,
    rows,
  );
  const Handle = scope?.session.Handle;
  const row = (item: string, index: number) => (
    <li key={item} data-row={index}>
      {item}
      {Handle == null || isReorderable?.(item) === false ? null : (
        <Handle label={item === 'Row 44' ? '' : item} itemKey={item} />
      )}
    </li>
  );
  const apartAt = apart == null ? -1 : items.indexOf(apart);
  return (
    <ListReorderScope reorder={scope}>
      <ul ref={listRef} data-tick={tick}>
        {apartAt >= 0 && (apartAt < 40 || apartAt > 44)
          ? row(items[apartAt], apartAt)
          : null}
        <li aria-hidden="true" />
        {items
          .slice(40, 45)
          .flatMap((item, offset) =>
            item === detailAfter
              ? [
                  row(item, 40 + offset),
                  ...(markBeforeDetail ? [<svg key="mark" />] : []),
                  <li key="detail">Details</li>,
                ]
              : [row(item, 40 + offset)],
          )}
        <li aria-hidden="true" />
      </ul>
    </ListReorderScope>
  );
}

/**
 * jsdom lays nothing out: 44 px rows and `spacerHeight` px spacers from 300
 * px down the viewport, each handle at its row's top.
 */
function layOut(list: HTMLElement, spacerHeight = 44) {
  const heightOf = (child: Element) =>
    child instanceof SVGElement
      ? 0
      : child.hasAttribute('data-row')
        ? 44
        : spacerHeight;
  const topOf = (row: Element) => {
    let top = 0;
    for (const child of Array.from(list.children)) {
      if (child === row) {
        return top;
      }
      top += heightOf(child);
    }
    return top;
  };
  for (const row of Array.from(list.children)) {
    Object.defineProperty(row, 'offsetParent', {
      configurable: true,
      get: () => list,
    });
    Object.defineProperty(row, 'offsetTop', {
      configurable: true,
      get: () => topOf(row),
    });
    Object.defineProperty(row, 'offsetHeight', {
      configurable: true,
      value: heightOf(row),
    });
    row.getBoundingClientRect = () =>
      DOMRect.fromRect({
        x: 0,
        y: 300 + topOf(row),
        width: 300,
        height: heightOf(row),
      });
    for (const handle of Array.from(row.querySelectorAll('button'))) {
      handle.getBoundingClientRect = () => row.getBoundingClientRect();
    }
  }
}

const MOUSE = {pointerType: 'mouse', pointerId: 1, button: 0, clientX: 280};

describe("Core's internal reorder entry", () => {
  // The live region outlives each test: clear it, so one test's message is
  // never read by the next.
  afterEach(() => {
    const {result, unmount} = renderHook(() => useAnnounce());
    act(() => result.current(''));
    unmount();
  });

  it('reads back the options a reorderable object was made with', () => {
    const onReorder = vi.fn();
    const isReorderable = (key: Key) => key !== 'pinned';
    const options = reorderableOptions(
      createReorderable({onReorder, isReorderable}),
    );
    expect(options.onReorder).toBe(onReorder);
    expect(options.isReorderable).toBe(isReorderable);
  });

  it('reorders rows that hold their own content, and keeps a rejected row in place', async () => {
    const onReorder = vi.fn();
    function Records(): ReactNode {
      const listRef = useRef<HTMLOListElement>(null);
      const hintId = useId();
      const [items, setItems] = useState(['Alpha', 'Beta', 'Gamma']);
      const [reorderable] = useState(() =>
        createReorderable({
          onReorder: move => {
            onReorder(move);
            setItems(current => {
              const rest = current.filter(item => item !== move.key);
              return [
                ...rest.slice(0, move.to),
                String(move.key),
                ...rest.slice(move.to),
              ];
            });
          },
          isReorderable: key => key !== 'Gamma',
        }),
      );
      const scope = useListReorderScope(
        reorderable,
        () => listRef.current,
        hintId,
      );
      const Handle = scope?.session.Handle;
      return (
        <ListReorderScope reorder={scope}>
          <ol ref={listRef}>
            {items.map(item => (
              <li key={item}>
                <input aria-label={`${item} name`} defaultValue={item} />
                {item === 'Gamma' || Handle == null ? null : (
                  <span>
                    <Handle label={item} itemKey={item} />
                  </span>
                )}
              </li>
            ))}
          </ol>
        </ListReorderScope>
      );
    }
    const user = userEvent.setup();
    render(<Records />);
    const handle = screen.getByRole('button', {name: 'Reorder Alpha'});
    // The scope renders the handles' instructions under the id it was given.
    expect(handle).toHaveAccessibleDescription(/Drag to move this item/);
    expect(screen.queryByRole('button', {name: 'Reorder Gamma'})).toBeNull();
    handle.focus();
    await user.keyboard('{Enter}{ArrowDown}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'Alpha', to: 1});
    // The rejected row bounds the others: Alpha cannot pass Gamma.
    await user.keyboard('{ArrowDown}');
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', {name: 'Reorder Alpha'})).toHaveFocus();
  });

  it("keeps a List's drag spacing, the space after its first row, when its rows sit at uneven gaps", () => {
    const stub = pointerQuery(false);
    try {
      function Rows(): ReactNode {
        const listRef = useRef<HTMLUListElement>(null);
        const hintId = useId();
        const [reorderable] = useState(() =>
          createReorderable({onReorder: () => {}}),
        );
        const scope = useListReorderScope(
          reorderable,
          () => listRef.current,
          hintId,
        );
        const Handle = scope?.session.Handle;
        return (
          <ListReorderScope reorder={scope}>
            <ul ref={listRef}>
              {['Alpha', 'Beta', 'Gamma'].map(item => (
                <li key={item}>
                  {item}
                  {Handle == null ? null : (
                    <Handle label={item} itemKey={item} />
                  )}
                </li>
              ))}
            </ul>
          </ListReorderScope>
        );
      }
      render(<Rows />);
      const handle = screen.getByRole('button', {name: 'Reorder Gamma'});
      const list = handle.closest('ul') as HTMLElement;
      // 44 px rows: 20 px after Alpha, none after Beta.
      const tops = [0, 64, 108];
      Array.from(list.children).forEach((row, index) => {
        Object.defineProperty(row, 'offsetParent', {
          configurable: true,
          get: () => list,
        });
        Object.defineProperty(row, 'offsetTop', {
          configurable: true,
          value: tops[index],
        });
        Object.defineProperty(row, 'offsetHeight', {
          configurable: true,
          value: 44,
        });
        row.getBoundingClientRect = () =>
          DOMRect.fromRect({
            x: 0,
            y: 300 + tops[index],
            width: 300,
            height: 44,
          });
        for (const button of Array.from(row.querySelectorAll('button'))) {
          button.getBoundingClientRect = () => row.getBoundingClientRect();
        }
      });
      fireEvent.pointerDown(handle, {...MOUSE, clientY: 430});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: 430 - MOUSE_DRAG_SLOP});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: 320});
      // Above Alpha, half the 20 px gap up.
      expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe(
        `${-10 - INSERTION_LINE_THICKNESS / 2}px`,
      );
      fireEvent.pointerCancel(handle, {...MOUSE, clientY: 320});
    } finally {
      stub.restore();
    }
  });

  it("draws reorder mode's line at the row's own edge when its rows overlap", async () => {
    const user = userEvent.setup();
    {
      function Rows(): ReactNode {
        const listRef = useRef<HTMLUListElement>(null);
        const hintId = useId();
        const [reorderable] = useState(() =>
          createReorderable({onReorder: () => {}}),
        );
        const scope = useListReorderScope(
          reorderable,
          () => listRef.current,
          hintId,
        );
        const Handle = scope?.session.Handle;
        return (
          <ListReorderScope reorder={scope}>
            <ul ref={listRef}>
              {['Alpha', 'Beta', 'Gamma'].map(item => (
                <li key={item}>
                  {item}
                  {Handle == null ? null : (
                    <Handle label={item} itemKey={item} />
                  )}
                </li>
              ))}
            </ul>
          </ListReorderScope>
        );
      }
      render(<Rows />);
      const handle = screen.getByRole('button', {name: 'Reorder Beta'});
      const list = handle.closest('ul') as HTMLElement;
      // 44 px rows that overlap by 10 px, as with a negative margin.
      const tops = [0, 34, 68];
      Array.from(list.children).forEach((row, index) => {
        Object.defineProperty(row, 'offsetParent', {
          configurable: true,
          get: () => list,
        });
        Object.defineProperty(row, 'offsetTop', {
          configurable: true,
          value: tops[index],
        });
        Object.defineProperty(row, 'offsetHeight', {
          configurable: true,
          value: 44,
        });
        row.getBoundingClientRect = () =>
          DOMRect.fromRect({
            x: 0,
            y: 300 + tops[index],
            width: 300,
            height: 44,
          });
        for (const button of Array.from(row.querySelectorAll('button'))) {
          button.getBoundingClientRect = () => row.getBoundingClientRect();
        }
      });
      handle.focus();
      await user.keyboard('{Enter}');
      // On Beta's top edge: no space to centre the line in.
      expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe(
        `${34 - INSERTION_LINE_THICKNESS / 2}px`,
      );
    }
  });

  it("warns for a collection's own rows, in its own words, and not while it has none", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Collection({
      items,
      hasKeys,
    }: {
      items: string[];
      hasKeys: boolean;
    }): ReactNode {
      const listRef = useRef<HTMLUListElement>(null);
      const hintId = useId();
      const [reorderable] = useState(() =>
        createReorderable({onReorder: () => {}}),
      );
      const [rows] = useState<ReorderRows>(() => ({
        read: container =>
          Array.from(container.querySelectorAll<HTMLElement>('[data-row]')),
        holds: (element, container) =>
          element.parentElement === container && element.matches('[data-row]'),
      }));
      const scope = useListReorderScope(
        reorderable,
        () => listRef.current,
        hintId,
        rows,
      );
      const Handle = scope?.session.Handle;
      return (
        <ListReorderScope reorder={scope}>
          <ul ref={listRef}>
            {/* A spacer, as a window or a table's head keeps: no row. */}
            <li aria-hidden="true" />
            {items.map(item => (
              <li key={item} data-row="">
                {item}
                {hasKeys && Handle != null ? (
                  <Handle label="" itemKey={item} />
                ) : null}
              </li>
            ))}
          </ul>
        </ListReorderScope>
      );
    }
    const {rerender} = render(<Collection items={[]} hasKeys={false} />);
    // No rows yet, as while a table loads: nothing to warn about.
    expect(warn).not.toHaveBeenCalled();
    rerender(<Collection items={['Alpha']} hasKeys={false} />);
    rerender(<Collection items={['Alpha', 'Beta']} hasKeys={true} />);
    // A handle's name settles after its row's label is read: each of the
    // two nameless rows warns once.
    await waitFor(() => expect(warn).toHaveBeenCalledTimes(3));
    const messages = warn.mock.calls.map(([message]) => String(message));
    // A collection with its own rows is no List: its warning names no
    // ListItem prop, and points to the key a Table's `idKey` names.
    expect(messages[0]).toMatch(/no row has a key: .+ a Table's `idKey`/);
    expect(messages[0]).not.toMatch(/itemKey/);
    expect(messages[1]).toMatch(/named after its place/);
    expect(messages[2]).toMatch(/named after its place/);
    for (const message of messages) {
      expect(message).toMatch(/Reorder/);
      expect(message).not.toMatch(/ListItem|List:/);
    }
  });

  it("keeps the hint's ends and the place names current after a move in a table, whose rows sit in its body", async () => {
    // Each row keeps its identity by its label, the nameless row's too.
    const keyOf = (item: string) => (item === '' ? 'nameless' : item);
    function TableRows(): ReactNode {
      const tableRef = useRef<HTMLTableElement>(null);
      const hintId = useId();
      const [items, setItems] = useState(['Alpha', '', 'Gamma']);
      const [reorderable] = useState(() =>
        createReorderable({
          onReorder: move =>
            setItems(current => {
              const rest = current.filter(item => keyOf(item) !== move.key);
              const moved = current.find(item => keyOf(item) === move.key);
              return moved == null
                ? current
                : [...rest.slice(0, move.to), moved, ...rest.slice(move.to)];
            }),
        }),
      );
      const [rows] = useState<ReorderRows>(() => ({
        read: container =>
          Array.from(container.querySelectorAll<HTMLElement>('tbody > tr')),
        holds: (element, container) =>
          element.matches('tr') &&
          element.parentElement?.parentElement === container,
      }));
      const scope = useListReorderScope(
        reorderable,
        () => tableRef.current,
        hintId,
        rows,
      );
      const Handle = scope?.session.Handle;
      return (
        <ListReorderScope reorder={scope}>
          <table ref={tableRef}>
            <tbody>
              {items.map(item => (
                <tr key={keyOf(item)}>
                  <td>
                    {Handle == null ? null : (
                      <Handle label={item} itemKey={keyOf(item)} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ListReorderScope>
      );
    }
    const user = userEvent.setup();
    render(<TableRows />);
    expect(
      await screen.findByRole('button', {name: 'Reorder item 2'}),
    ).toBeInTheDocument();
    screen.getByRole('button', {name: 'Reorder Alpha'}).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', {name: 'Reorder Alpha'})).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // jsdom never opens the hint's popover, so its buttons count as hidden.
    const moveUp = () =>
      screen.getByRole('button', {name: 'Move up', hidden: true});
    expect(moveUp()).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{ArrowDown}');
    // Alpha left the first place, and the nameless row took it.
    await waitFor(() => expect(moveUp()).not.toHaveAttribute('aria-disabled'));
    expect(
      await screen.findByRole('button', {name: 'Reorder item 1'}),
    ).toBeInTheDocument();
  });

  it('reports reorder mode moves and announces places in the full order of a collection that mounts some of its rows', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(<WindowedRows onReorder={onReorder} />);
    // A row without a name is named after its place in the full order.
    expect(
      await screen.findByRole('button', {name: 'Reorder item 44'}),
    ).toBeInTheDocument();
    screen.getByRole('button', {name: 'Reorder Row 42'}).focus();
    await user.keyboard('{Enter}{ArrowDown}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'Row 42', to: 42});
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Row 42, position 43 of 100, after Row 43, before Item 44',
      ),
    );
    await user.keyboard('{ArrowUp}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'Row 42', to: 41});
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Row 42, position 42 of 100, after Row 41, before Row 43',
      ),
    );
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Done, Row 42 at position 42 of 100',
      ),
    );
  });

  it("disables the hint's moves past the ends of the full order, not of the mounted rows", async () => {
    // jsdom never opens the hint's popover, so its buttons count as hidden.
    const user = userEvent.setup();
    const {unmount} = render(<WindowedRows onReorder={vi.fn()} />);
    // Row 41 is the first row mounted but the 41st place: both moves work.
    (await screen.findByRole('button', {name: 'Reorder Row 41'})).focus();
    await user.keyboard('{Enter}');
    expect(
      await screen.findByRole('button', {name: 'Move up', hidden: true}),
    ).not.toHaveAttribute('aria-disabled');
    expect(
      screen.getByRole('button', {name: 'Move down', hidden: true}),
    ).not.toHaveAttribute('aria-disabled');
    await user.keyboard('{Escape}');
    unmount();
    // Row 1, mounted apart, is the first place: Move up is disabled.
    render(<WindowedRows onReorder={vi.fn()} apart="Row 1" />);
    (await screen.findByRole('button', {name: 'Reorder Row 1'})).focus();
    await user.keyboard('{Enter}');
    expect(
      await screen.findByRole('button', {name: 'Move up', hidden: true}),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('button', {name: 'Move down', hidden: true}),
    ).not.toHaveAttribute('aria-disabled');
  });

  it('moves a row mounted apart from the others one place in the full order, and names its neighbours by place', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(<WindowedRows onReorder={onReorder} apart="Row 10" />);
    screen.getByRole('button', {name: 'Reorder Row 10'}).focus();
    await user.keyboard('{Enter}{ArrowDown}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'Row 10', to: 10});
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Row 10, position 11 of 100, after Item 10, before Item 12',
      ),
    );
  });

  it('passes a kept row at the end of the mounted rows when the full order goes on past it', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(
      <WindowedRows
        onReorder={onReorder}
        isReorderable={key => key !== 'Row 45'}
      />,
    );
    screen.getByRole('button', {name: 'Reorder Row 43'}).focus();
    await user.keyboard('{Enter}{ArrowDown}{ArrowDown}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'Row 43', to: 44});
    expect(document.body).not.toHaveTextContent("Can't move past");
  });

  it('refuses a move into a kept run that reaches the end of the order past the mounted rows', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    // Rows 45 to 100 stay in place; only Row 45 of them is mounted.
    const isReorderable = (key: Key) => Number(String(key).slice(4)) < 45;
    render(
      <WindowedRows onReorder={onReorder} isReorderable={isReorderable} />,
    );
    screen.getByRole('button', {name: 'Reorder Row 43'}).focus();
    await user.keyboard('{Enter}{ArrowDown}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'Row 43', to: 43});
    await user.keyboard('{ArrowDown}');
    expect(onReorder).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(document.body).toHaveTextContent("Can't move past Item 45"),
    );
  });

  it('keeps a drop out of a kept run that reaches the end of the order past the mounted rows', async () => {
    const stub = pointerQuery(false);
    try {
      const onReorder = vi.fn();
      const isReorderable = (key: Key) => Number(String(key).slice(4)) < 45;
      render(
        <WindowedRows onReorder={onReorder} isReorderable={isReorderable} />,
      );
      const handle = screen.getByRole('button', {name: 'Reorder Row 42'});
      layOut(handle.closest('ul') as HTMLElement);
      fireEvent.pointerDown(handle, {...MOUSE, clientY: 400});
      fireEvent.pointerMove(handle, {
        ...MOUSE,
        clientY: 400 + MOUSE_DRAG_SLOP,
      });
      // Past Row 45's place, at the end of the mounted rows.
      fireEvent.pointerMove(handle, {...MOUSE, clientY: 560});
      act(() => {
        fireEvent.pointerUp(handle, {...MOUSE, clientY: 560});
      });
      expect(onReorder).toHaveBeenCalledWith({key: 'Row 42', to: 43});
    } finally {
      stub.restore();
    }
  });

  it('drops a dragged row two places down while a row mounted apart sits above a tall spacer', () => {
    const stub = pointerQuery(false);
    try {
      const onReorder = vi.fn();
      render(<WindowedRows onReorder={onReorder} apart="Row 10" />);
      const handle = screen.getByRole('button', {name: 'Reorder Row 42'});
      // Row 10, then three rows of spacer, then rows 41 to 45.
      layOut(handle.closest('ul') as HTMLElement, 44 * 3);
      const y = handle.getBoundingClientRect().top + 22;
      fireEvent.pointerDown(handle, {...MOUSE, clientY: y});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + MOUSE_DRAG_SLOP});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + 88});
      act(() => {
        fireEvent.pointerUp(handle, {...MOUSE, clientY: y + 88});
      });
      expect(onReorder).toHaveBeenCalledWith({key: 'Row 42', to: 43});
    } finally {
      stub.restore();
    }
  });

  it('keeps a row nudged a few pixels in its place while a detail element sits below the first mounted row', () => {
    const stub = pointerQuery(false);
    try {
      const onReorder = vi.fn();
      render(<WindowedRows onReorder={onReorder} detailAfter="Row 41" />);
      const handle = screen.getByRole('button', {name: 'Reorder Row 42'});
      // 44 px rows; the spacers and Row 41's detail are 60 px.
      layOut(handle.closest('ul') as HTMLElement, 60);
      const y = handle.getBoundingClientRect().top + 22;
      fireEvent.pointerDown(handle, {...MOUSE, clientY: y});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + MOUSE_DRAG_SLOP});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + 14});
      act(() => {
        fireEvent.pointerUp(handle, {...MOUSE, clientY: y + 14});
      });
      expect(onReorder).not.toHaveBeenCalled();
    } finally {
      stub.restore();
    }
  });

  it("places a row dragged past an expanded row after that row's details, and draws the line there", () => {
    const stub = pointerQuery(false);
    try {
      const onReorder = vi.fn();
      render(<WindowedRows onReorder={onReorder} detailAfter="Row 43" />);
      const handle = screen.getByRole('button', {name: 'Reorder Row 42'});
      const list = handle.closest('ul') as HTMLElement;
      // 44 px rows; the spacers and Row 43's details are 60 px, so Row 43's
      // band runs from 148 to 252 px.
      layOut(list, 60);
      const y = handle.getBoundingClientRect().top + 22;
      fireEvent.pointerDown(handle, {...MOUSE, clientY: y});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + MOUSE_DRAG_SLOP});
      // Past Row 43, not past its details: no new place yet.
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + 30});
      expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe('');
      // Past the band's far edge less the row's height.
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + 90});
      expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe(
        `${252 - INSERTION_LINE_THICKNESS / 2}px`,
      );
      act(() => {
        fireEvent.pointerUp(handle, {...MOUSE, clientY: y + 90});
      });
      expect(onReorder).toHaveBeenCalledWith({key: 'Row 42', to: 42});
    } finally {
      stub.restore();
    }
  });

  it("keeps an expanded row's details in its band past an SVG element between them", () => {
    const stub = pointerQuery(false);
    try {
      const onReorder = vi.fn();
      render(
        <WindowedRows
          onReorder={onReorder}
          detailAfter="Row 43"
          markBeforeDetail
        />,
      );
      const handle = screen.getByRole('button', {name: 'Reorder Row 42'});
      const list = handle.closest('ul') as HTMLElement;
      // As without the SVG element, which takes no space: Row 43's band
      // runs from 148 to 252 px.
      layOut(list, 60);
      const y = handle.getBoundingClientRect().top + 22;
      fireEvent.pointerDown(handle, {...MOUSE, clientY: y});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + MOUSE_DRAG_SLOP});
      // Past Row 43, not past its details: no new place yet.
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + 30});
      expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe('');
      // Past the band's far edge less the row's height.
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + 90});
      expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe(
        `${252 - INSERTION_LINE_THICKNESS / 2}px`,
      );
      act(() => {
        fireEvent.pointerUp(handle, {...MOUSE, clientY: y + 90});
      });
      expect(onReorder).toHaveBeenCalledWith({key: 'Row 42', to: 42});
    } finally {
      stub.restore();
    }
  });

  it("draws reorder mode's line between the row and an expanded row's details above it, not through them", async () => {
    const user = userEvent.setup();
    render(<WindowedRows onReorder={vi.fn()} detailAfter="Row 44" />);
    const handle = screen.getByRole('button', {name: 'Reorder Row 45'});
    const list = handle.closest('ul') as HTMLElement;
    layOut(list, 60);
    handle.focus();
    await user.keyboard('{Enter}');
    // Row 44's details end at 296 px, where Row 45 starts.
    expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe(
      `${296 - INSERTION_LINE_THICKNESS / 2}px`,
    );
  });

  it("places a row dragged past the last mounted row after that row's details, and draws the line there", () => {
    const stub = pointerQuery(false);
    try {
      const onReorder = vi.fn();
      render(<WindowedRows onReorder={onReorder} detailAfter="Row 45" />);
      const handle = screen.getByRole('button', {name: 'Reorder Row 43'});
      const list = handle.closest('ul') as HTMLElement;
      // 44 px rows; the spacers and Row 45's details are 60 px, so Row 45's
      // band runs from 236 to 340 px, and the spacer after it holds none.
      layOut(list, 60);
      const y = handle.getBoundingClientRect().top + 22;
      fireEvent.pointerDown(handle, {...MOUSE, clientY: y});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + MOUSE_DRAG_SLOP});
      fireEvent.pointerMove(handle, {...MOUSE, clientY: y + 140});
      expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe(
        `${340 - INSERTION_LINE_THICKNESS / 2}px`,
      );
      act(() => {
        fireEvent.pointerUp(handle, {...MOUSE, clientY: y + 140});
      });
      expect(onReorder).toHaveBeenCalledWith({key: 'Row 43', to: 44});
    } finally {
      stub.restore();
    }
  });

  it("draws reorder mode's line at the row's own edge after a move leaves a spacer between it and its neighbour", async () => {
    const user = userEvent.setup();
    render(<WindowedRows onReorder={vi.fn()} apart="Row 10" />);
    const handle = screen.getByRole('button', {name: 'Reorder Row 10'});
    const list = handle.closest('ul') as HTMLElement;
    // Row 10 from 0 to 44 px, then a 60 px spacer, then Row 41.
    layOut(list, 60);
    handle.focus();
    await user.keyboard('{Enter}{ArrowDown}');
    await waitFor(() =>
      expect(list.style.getPropertyValue('--astryx-reorder-line-y')).toBe(
        `${44 - INSERTION_LINE_THICKNESS / 2}px`,
      ),
    );
  });

  it('keeps a drag through a commit while the rows reader matches its preview', async () => {
    const stub = pointerQuery(false);
    try {
      const onReorder = vi.fn();
      const {rerender} = render(<WindowedRows onReorder={onReorder} />);
      const handle = screen.getByRole('button', {name: 'Reorder Row 42'});
      layOut(handle.closest('ul') as HTMLElement);
      fireEvent.pointerDown(handle, {...MOUSE, clientY: 400});
      fireEvent.pointerMove(handle, {
        ...MOUSE,
        clientY: 400 + MOUSE_DRAG_SLOP,
      });
      fireEvent.pointerMove(handle, {...MOUSE, clientY: 470});
      await waitFor(() =>
        expect(document.body).toHaveTextContent(
          'Picked up, position 42 of 100',
        ),
      );
      // The preview, a copy of the row, carries the row's `data-row`.
      expect(
        document.querySelector('[data-astryx-reorder-preview]'),
      ).toHaveAttribute('data-row', '41');
      rerender(<WindowedRows onReorder={onReorder} tick={1} />);
      act(() => {
        fireEvent.pointerUp(handle, {...MOUSE, clientY: 470});
      });
      expect(onReorder).toHaveBeenCalledWith({key: 'Row 42', to: 43});
    } finally {
      stub.restore();
    }
  });

  it('fits the preview to its row, and reports a drop and announces the drag in the full order of a collection that mounts some of its rows', async () => {
    const stub = pointerQuery(false);
    try {
      const onReorder = vi.fn();
      render(<WindowedRows onReorder={onReorder} />);
      const handle = screen.getByRole('button', {name: 'Reorder Row 42'});
      layOut(handle.closest('ul') as HTMLElement);
      // Row 42 is the second mounted row: two rows down is Row 44's place.
      fireEvent.pointerDown(handle, {...MOUSE, clientY: 400});
      fireEvent.pointerMove(handle, {
        ...MOUSE,
        clientY: 400 + MOUSE_DRAG_SLOP,
      });
      fireEvent.pointerMove(handle, {...MOUSE, clientY: 470});
      await waitFor(() =>
        expect(document.body).toHaveTextContent(
          'Picked up, position 42 of 100',
        ),
      );
      // The collection fits the preview, a copy of the dragged row, to it.
      expect(
        document.querySelector('[data-astryx-reorder-preview]'),
      ).toHaveAttribute('data-fitted-from', '41');
      act(() => {
        fireEvent.pointerUp(handle, {...MOUSE, clientY: 470});
      });
      expect(onReorder).toHaveBeenCalledTimes(1);
      expect(onReorder).toHaveBeenCalledWith({key: 'Row 42', to: 43});
      await waitFor(() =>
        expect(document.body).toHaveTextContent('Dropped, position 44 of 100'),
      );
    } finally {
      stub.restore();
    }
  });

  it('renders its children alone without a reorderable object', () => {
    function Plain(): ReactNode {
      const listRef = useRef<HTMLUListElement>(null);
      const scope = useListReorderScope(
        undefined,
        () => listRef.current,
        'hint',
      );
      const Handle = scope?.session.Handle;
      return (
        <ListReorderScope reorder={scope}>
          <ul ref={listRef}>
            <li>
              Alpha
              {Handle == null ? null : <Handle label="Alpha" itemKey="Alpha" />}
            </li>
          </ul>
        </ListReorderScope>
      );
    }
    render(<Plain />);
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it("loads no reorder code: the entry and the scope import the context, the private attribute's owner and types only", () => {
    for (const file of ['./reorder.ts', '../List/ListReorderScope.tsx']) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8');
      const imports = Array.from(
        source.matchAll(
          /^(?:import|export)\s+(type\s+)?[^;]*?from\s+'([^']+)';/gms,
        ),
        match => ({isType: match[1] != null, from: match[2]}),
      );
      for (const {isType, from} of imports) {
        if (/reorder/i.test(from)) {
          expect(
            isType ||
              from.endsWith('/listReorderContext') ||
              from === './listReorderContext' ||
              from.endsWith('/ListReorderScope') ||
              from.endsWith('/privateAttributes/listReorder.stylex'),
            `${file} imports ${from}`,
          ).toBe(true);
        }
      }
    }
  });
});
