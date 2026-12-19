// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableAccessibilityGrid.test.tsx
 * @input tableAccessibilityGrid, Table, sibling plugins, React testing
 *   utilities
 * @output Functional tests for the accessibility slot and the grid module's
 *   role, Tab stop and keys
 * @position Test file; validates module:Table/TableAccessibility through Table
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useState, type ReactNode} from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Table} from '../../Table';
import {TableRow} from '../../TableRow';
import {TableCell} from '../../TableCell';
import {TableBody} from '../../TableBody';
import type {
  TableAccessibilityModule,
  TableColumn,
  TablePlugin,
} from '../../types';
import {useTableSelection} from '../selection/useTableSelection';
import {useTableSortable} from '../sortable/useTableSortable';
import {useTableRowExpansion} from '../rowExpansion/useTableRowExpansion';
import {useTableRowsVirtualization} from '../virtualization/useTableRowsVirtualization';
import {tableAccessibilityGrid} from './tableAccessibilityGrid';
import {FOCUSABLE_SELECTOR} from '../../../hooks/focusableSelector';

interface Person extends Record<string, unknown> {
  id: string;
  name: string;
  role: string;
}

const people: Person[] = [
  {id: 'a', name: 'Alice', role: 'Engineer'},
  {id: 'b', name: 'Bob', role: 'Designer'},
  {id: 'c', name: 'Carol', role: 'Manager'},
  {id: 'd', name: 'Dan', role: 'Writer'},
];

const textColumns: TableColumn<Person>[] = [
  {key: 'name', header: 'Name'},
  {key: 'role', header: 'Role'},
];

const controlColumns: TableColumn<Person>[] = [
  {key: 'name', header: 'Name'},
  {
    key: 'actions',
    header: 'Actions',
    renderCell: item => (
      <>
        <button type="button">Edit {item.name}</button>
        <button type="button">Delete {item.name}</button>
      </>
    ),
  },
];

const editableColumns: TableColumn<Person>[] = [
  {key: 'name', header: 'Name'},
  {
    key: 'note',
    header: 'Note',
    renderCell: item => (
      <>
        <input aria-label={`Note for ${item.name}`} defaultValue="hello" />
        <button type="button">Save {item.name}</button>
      </>
    ),
  },
];

function GridTable({
  data = people,
  columns = textColumns,
  plugins,
  label = 'People',
  idKey = 'id',
  ...rest
}: {
  data?: Person[];
  columns?: TableColumn<Person>[];
  plugins?: Record<string, TablePlugin<Person>>;
  label?: string | null;
  idKey?: 'id' | null;
  role?: string;
  dir?: string;
  emptyState?: ReactNode;
  accessibility?: TableAccessibilityModule | null;
}) {
  return (
    <Table
      data={data}
      columns={columns}
      idKey={idKey ?? undefined}
      aria-label={label ?? undefined}
      plugins={plugins}
      accessibility={tableAccessibilityGrid}
      {...rest}
    />
  );
}

function bodyRows(container: HTMLElement): HTMLTableRowElement[] {
  return Array.from(container.querySelectorAll('tbody > tr'));
}

function rowNamed(name: string): HTMLTableRowElement {
  const row = screen.getByText(name).closest('tr');
  if (row == null) {
    throw new Error(`No row for ${name}`);
  }
  return row;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('tableAccessibilityGrid: activity (FR5)', () => {
  it('is inert with a caller role and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {container} = render(<GridTable role="table" />);
    expect(screen.queryByRole('grid')).toBeNull();
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('tabindex');
    }
    expect(
      warn.mock.calls.filter(call =>
        call.join(' ').includes('accessibility module'),
      ),
    ).toHaveLength(1);
  });

  it('is inert over a non-flat row model and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Expandable() {
      const expansion = useTableRowExpansion<Person>({
        expandedKeys: new Set<string>(),
        onToggle: () => {},
        getRowKey: item => item.id,
        renderExpanded: item => <span>Details for {item.name}</span>,
      });
      return <GridTable plugins={{expansion}} />;
    }
    const {container} = render(<Expandable />);
    expect(screen.queryByRole('grid')).toBeNull();
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('tabindex');
    }
    expect(
      warn.mock.calls.some(call =>
        call.join(' ').includes('accessibility module'),
      ),
    ).toBe(true);
  });

  it('is inert under admitted row windowing and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const many = Array.from({length: 40}, (_, i) => ({
      id: String(i),
      name: `Person ${i}`,
      role: 'Staff',
    }));
    function Windowed() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 40,
        initialViewportHeight: 200,
      });
      return (
        <Table
          data={many}
          columns={textColumns}
          idKey="id"
          aria-label="People"
          virtualization={virtualization}
          accessibility={tableAccessibilityGrid}
        />
      );
    }
    const {container} = render(<Windowed />);
    expect(screen.queryByRole('grid')).toBeNull();
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('tabindex');
    }
    expect(
      warn.mock.calls.some(call =>
        call.join(' ').includes('accessibility module'),
      ),
    ).toBe(true);
  });

  it('is inert without an explicit idKey and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {container} = render(<GridTable idKey={null} />);
    expect(screen.queryByRole('grid')).toBeNull();
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('tabindex');
    }
    const calls = warn.mock.calls.filter(call =>
      call.join(' ').includes('accessibility module'),
    );
    expect(calls).toHaveLength(1);
    expect(calls[0].join(' ')).toContain('the Table has no explicit idKey');
  });

  it('is inert for empty data without an explicit idKey, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<GridTable data={[]} idKey={null} />);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.getByRole('table')).toBeInTheDocument();
    const calls = warn.mock.calls.filter(call =>
      call.join(' ').includes('accessibility module'),
    );
    expect(calls).toHaveLength(1);
    expect(calls[0].join(' ')).toContain('the Table has no explicit idKey');
    expect(calls[0].join(' ')).not.toContain('a row has no');
  });

  it('is inert while two rows share a key and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const twins = [
      {id: 'a', name: 'Alice', role: 'Engineer'},
      {id: 'a', name: 'Bob', role: 'Designer'},
    ];
    const {container} = render(<GridTable data={twins} />);
    expect(screen.queryByRole('grid')).toBeNull();
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('tabindex');
    }
    expect(
      warn.mock.calls.some(
        call =>
          call.join(' ').includes('accessibility module') &&
          call.join(' ').includes('a row has no unique valid key'),
      ),
    ).toBe(true);
  });

  it('is inert in children mode', () => {
    function ChildrenTable() {
      return (
        <Table aria-label="People" accessibility={tableAccessibilityGrid}>
          <TableBody>
            <TableRow>
              <TableCell>Alice</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      );
    }
    render(<ChildrenTable />);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.getByText('Alice').closest('tr')).not.toHaveAttribute(
      'tabindex',
    );
  });

  it('is inert in children mode with data and an idKey', () => {
    render(
      <Table
        aria-label="People"
        data={people}
        columns={textColumns}
        idKey="id"
        accessibility={tableAccessibilityGrid}>
        <TableBody>
          <TableRow>
            <TableCell>Alice</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.getByText('Alice').closest('tr')).not.toHaveAttribute(
      'tabindex',
    );
  });

  it('runs after every named plugin and replaces an earlier row tabIndex', () => {
    const earlier: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: props => ({
        ...props,
        htmlProps: {...props.htmlProps, tabIndex: 0},
      }),
    };
    const {container} = render(<GridTable plugins={{earlier}} />);
    expect(
      bodyRows(container).map(row => row.getAttribute('tabindex')),
    ).toEqual(['0', '-1', '-1', '-1']);
  });
});

describe('tableAccessibilityGrid: roles and name (FR6)', () => {
  it('keeps the native header and body cells inside the grid', () => {
    const {container} = render(<GridTable />);
    const grid = screen.getByRole('grid', {name: 'People'});
    expect(within(grid).getAllByRole('columnheader')).toHaveLength(2);
    expect(container.querySelectorAll('tbody td:not([role])')).toHaveLength(8);
  });

  it('adds no row name', () => {
    const {container} = render(<GridTable />);
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('aria-label');
    }
  });

  it('warns once for a grid without an accessible name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<GridTable label={null} />);
    expect(
      warn.mock.calls.filter(call =>
        call.join(' ').includes('accessible name'),
      ),
    ).toHaveLength(1);
  });
});

describe('tableAccessibilityGrid: one Tab stop (FR7)', () => {
  it('gives the first body row the stop and the others -1', () => {
    const {container} = render(<GridTable />);
    const rows = bodyRows(container);
    expect(rows[0]).toHaveAttribute('tabindex', '0');
    for (const row of rows.slice(1)) {
      expect(row).toHaveAttribute('tabindex', '-1');
    }
  });

  it('takes body-cell controls out of the Tab order', () => {
    render(<GridTable columns={controlColumns} />);
    for (const button of screen.getAllByRole('button', {name: /Edit|Delete/})) {
      expect(button).toHaveAttribute('tabindex', '-1');
    }
  });

  it('keeps header controls in the Tab order', () => {
    function Sorted() {
      const sort = useTableSortable<Person>({sort: [], onSortChange: () => {}});
      return (
        <GridTable
          columns={[
            {key: 'name', header: 'Name', sortable: true},
            {key: 'role', header: 'Role'},
          ]}
          plugins={{sort}}
        />
      );
    }
    render(<Sorted />);
    const header = screen.getByRole('columnheader', {name: /Name/});
    const sortButton = within(header).getByRole('button');
    expect(sortButton).not.toHaveAttribute('tabindex', '-1');
  });

  it('moves the stop to a row focused by pointer or script', async () => {
    const user = userEvent.setup();
    const {container} = render(<GridTable columns={controlColumns} />);
    await user.click(rowNamed('Carol').cells[0]);
    expect(rowNamed('Carol')).toHaveFocus();
    expect(rowNamed('Carol')).toHaveAttribute('tabindex', '0');
    expect(rowNamed('Alice')).toHaveAttribute('tabindex', '-1');
    act(() => {
      screen.getByRole('button', {name: 'Edit Bob'}).focus();
    });
    expect(rowNamed('Bob')).toHaveAttribute('tabindex', '0');
    expect(
      bodyRows(container).filter(row => row.getAttribute('tabindex') === '0'),
    ).toHaveLength(1);
  });

  it('Tab from a row leaves the grid', async () => {
    const user = userEvent.setup();
    render(
      <>
        <GridTable columns={controlColumns} />
        <button type="button">After</button>
      </>,
    );
    act(() => rowNamed('Alice').focus());
    await user.tab();
    expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();
  });

  it('gives the empty-state row no stop', () => {
    const {container} = render(<GridTable data={[]} />);
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('tabindex', '0');
    }
  });

  it('keeps an empty-state action in the Tab order', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <GridTable
          data={[]}
          emptyState={<button type="button">Add a person</button>}
        />
      </>,
    );
    const action = screen.getByRole('button', {name: 'Add a person'});
    expect(action).not.toHaveAttribute('tabindex');
    act(() => screen.getByRole('button', {name: 'Before'}).focus());
    await user.tab();
    expect(action).toHaveFocus();
  });

  it.each([null, '0'])(
    'restores a moved control with authored tabindex %s',
    async original => {
      const user = userEvent.setup();
      render(
        <>
          <button type="button">Before</button>
          <GridTable columns={controlColumns} />
          <button type="button">After</button>
        </>,
      );
      const edit = screen.getByRole('button', {name: 'Edit Bob'});
      const after = screen.getByRole('button', {name: 'After'});
      if (original != null) {
        await act(async () => edit.setAttribute('tabindex', original));
      }
      expect(edit).toHaveAttribute('tabindex', '-1');

      await act(async () => after.before(edit));

      expect(edit.getAttribute('tabindex')).toBe(original);
      await user.tab();
      expect(screen.getByRole('button', {name: 'Before'})).toHaveFocus();
      await user.tab();
      expect(rowNamed('Alice')).toHaveFocus();
      await user.tab();
      expect(edit).toHaveFocus();
      await user.tab();
      expect(after).toHaveFocus();
    },
  );

  it('restores control and row attributes when the plugin goes away', () => {
    function Toggle({isOn}: {isOn: boolean}) {
      return (
        <Table
          data={people}
          columns={controlColumns}
          idKey="id"
          aria-label="People"
          accessibility={isOn ? tableAccessibilityGrid : null}
        />
      );
    }
    const view = render(<Toggle isOn />);
    expect(screen.getByRole('button', {name: 'Edit Alice'})).toHaveAttribute(
      'tabindex',
      '-1',
    );
    view.rerender(<Toggle isOn={false} />);
    expect(screen.getByRole('table')).not.toHaveAttribute('role');
    expect(
      screen.getByRole('button', {name: 'Edit Alice'}),
    ).not.toHaveAttribute('tabindex');
    for (const row of bodyRows(view.container)) {
      expect(row).not.toHaveAttribute('tabindex');
    }
  });
});

describe('tableAccessibilityGrid: row keys (FR7)', () => {
  it('moves between rows with Up and Down and stops at the ends', async () => {
    const user = userEvent.setup();
    render(<GridTable />);
    act(() => rowNamed('Alice').focus());
    await user.keyboard('{ArrowDown}');
    expect(rowNamed('Bob')).toHaveFocus();
    expect(rowNamed('Bob')).toHaveAttribute('tabindex', '0');
    expect(rowNamed('Alice')).toHaveAttribute('tabindex', '-1');
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(rowNamed('Alice')).toHaveFocus();
    await user.keyboard('{End}{ArrowDown}');
    expect(rowNamed('Dan')).toHaveFocus();
  });

  it('moves to the first and last rows with Home, End and their Control chords', async () => {
    const user = userEvent.setup();
    render(<GridTable />);
    act(() => rowNamed('Bob').focus());
    await user.keyboard('{End}');
    expect(rowNamed('Dan')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(rowNamed('Alice')).toHaveFocus();
    await user.keyboard('{Control>}{End}{/Control}');
    expect(rowNamed('Dan')).toHaveFocus();
    await user.keyboard('{Control>}{Home}{/Control}');
    expect(rowNamed('Alice')).toHaveFocus();
  });

  it('enters the row with the inline-end arrow and does nothing without a control', async () => {
    const user = userEvent.setup();
    const view = render(<GridTable columns={controlColumns} />);
    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Edit Bob'})).toHaveFocus();
    view.unmount();
    render(<GridTable />);
    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}{ArrowLeft}');
    expect(rowNamed('Bob')).toHaveFocus();
  });

  it('mirrors the inline arrows from the DOM direction', async () => {
    const user = userEvent.setup();
    render(<GridTable columns={controlColumns} dir="rtl" />);
    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}');
    expect(rowNamed('Bob')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('button', {name: 'Edit Bob'})).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(rowNamed('Bob')).toHaveFocus();
  });

  it('leaves Enter and Space on a row to later handlers', async () => {
    const user = userEvent.setup();
    const seen: {key: string; isPrevented: boolean}[] = [];
    const later: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: props => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          onKeyDown: event => {
            props.htmlProps.onKeyDown?.(event);
            seen.push({key: event.key, isPrevented: event.defaultPrevented});
          },
        },
      }),
    };
    render(<GridTable plugins={{later}} />);
    act(() => rowNamed('Alice').focus());
    await user.keyboard('{Enter}{ }');
    expect(seen).toEqual([
      {key: 'Enter', isPrevented: false},
      {key: ' ', isPrevented: false},
    ]);
    expect(rowNamed('Alice')).toHaveFocus();
  });
});

describe('tableAccessibilityGrid: cell-control keys (FR8)', () => {
  it('moves between a row’s press controls and back to the row', async () => {
    const user = userEvent.setup();
    render(<GridTable columns={controlColumns} />);
    act(() => screen.getByRole('button', {name: 'Edit Bob'}).focus());
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Delete Bob'})).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Delete Bob'})).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('button', {name: 'Edit Bob'})).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('button', {name: 'Delete Bob'})).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(rowNamed('Bob')).toHaveFocus();
  });

  it('moves from a control to the previous and next rows, and to the row with Escape', async () => {
    const user = userEvent.setup();
    render(<GridTable columns={controlColumns} />);
    act(() => screen.getByRole('button', {name: 'Delete Bob'}).focus());
    await user.keyboard('{ArrowDown}');
    expect(rowNamed('Carol')).toHaveFocus();
    act(() => screen.getByRole('button', {name: 'Delete Bob'}).focus());
    await user.keyboard('{ArrowUp}');
    expect(rowNamed('Alice')).toHaveFocus();
    act(() => screen.getByRole('button', {name: 'Delete Bob'}).focus());
    await user.keyboard('{Control>}{End}{/Control}');
    expect(rowNamed('Dan')).toHaveFocus();
    act(() => screen.getByRole('button', {name: 'Edit Bob'}).focus());
    await user.keyboard('{Escape}');
    expect(rowNamed('Bob')).toHaveFocus();
  });

  it('leaves Enter and Space to a press control', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <GridTable
        columns={[
          {key: 'name', header: 'Name'},
          {
            key: 'go',
            header: 'Go',
            renderCell: item => (
              <button
                type="button"
                onClick={() => {
                  onClick(item.id);
                }}>
                Open {item.name}
              </button>
            ),
          },
        ]}
      />,
    );
    act(() => screen.getByRole('button', {name: 'Open Bob'}).focus());
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledWith('b');
    expect(screen.getByRole('button', {name: 'Open Bob'})).toHaveFocus();
  });

  it('leaves arrows to an editable control and returns with Escape', async () => {
    const user = userEvent.setup();
    render(<GridTable columns={editableColumns} />);
    const input = screen.getByRole('textbox', {name: 'Note for Bob'});
    act(() => input.focus());
    await user.keyboard('{ArrowDown}{ArrowUp}{ArrowLeft}{Home}{End}');
    expect(input).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(rowNamed('Bob')).toHaveFocus();
  });

  it('moves with Tab between the controls of a row that holds an editable control', async () => {
    const user = userEvent.setup();
    render(
      <>
        <GridTable columns={editableColumns} />
        <button type="button">After</button>
      </>,
    );
    const input = screen.getByRole('textbox', {name: 'Note for Bob'});
    act(() => input.focus());
    await user.tab();
    expect(screen.getByRole('button', {name: 'Save Bob'})).toHaveFocus();
    await user.tab({shift: true});
    expect(input).toHaveFocus();
    await user.tab({shift: true});
    expect(rowNamed('Bob')).toHaveFocus();
    act(() => screen.getByRole('button', {name: 'Save Bob'}).focus());
    await user.tab();
    expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();
  });

  it('Shift+Tab from a control in a row without an editable control moves to the row', async () => {
    const user = userEvent.setup();
    render(<GridTable columns={controlColumns} />);
    act(() => screen.getByRole('button', {name: 'Delete Bob'}).focus());
    await user.tab({shift: true});
    expect(rowNamed('Bob')).toHaveFocus();
  });
});

describe('tableAccessibilityGrid: controls that change (FR7, FR8)', () => {
  it('skips a control that becomes disabled and takes it back when enabled', async () => {
    const user = userEvent.setup();
    render(<GridTable columns={controlColumns} />);
    const edit = screen.getByRole('button', {name: 'Edit Bob'});
    expect(edit).toHaveAttribute('tabindex', '-1');
    await act(async () => {
      edit.setAttribute('disabled', '');
    });
    expect(edit).not.toHaveAttribute('tabindex');
    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Delete Bob'})).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(rowNamed('Bob')).toHaveFocus();

    await act(async () => {
      edit.removeAttribute('disabled');
    });
    expect(edit).toHaveAttribute('tabindex', '-1');
    await user.keyboard('{ArrowRight}');
    expect(edit).toHaveFocus();
  });

  it('skips a control the browser reports as not visible', async () => {
    const user = userEvent.setup();
    render(<GridTable columns={controlColumns} />);
    // A closed <details> or a content-visibility: hidden wrapper, which
    // jsdom does not compute.
    Object.defineProperty(
      screen.getByRole('button', {name: 'Edit Bob'}),
      'checkVisibility',
      {value: () => false},
    );
    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Delete Bob'})).toHaveFocus();
  });

  it('skips controls that CSS hides, on them or on a wrapper', async () => {
    const user = userEvent.setup();
    render(
      <GridTable
        columns={[
          {key: 'name', header: 'Name'},
          {
            key: 'tools',
            header: 'Tools',
            renderCell: item => (
              <>
                <button type="button">First {item.name}</button>
                <button type="button" style={{display: 'none'}}>
                  Gone {item.name}
                </button>
                <button type="button" style={{visibility: 'hidden'}}>
                  Unseen {item.name}
                </button>
                <span style={{display: 'none'}}>
                  <button type="button">Wrapped {item.name}</button>
                </span>
                <button type="button">Last {item.name}</button>
              </>
            ),
          },
        ]}
      />,
    );
    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'First Bob'})).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Last Bob'})).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('button', {name: 'First Bob'})).toHaveFocus();
  });

  it('takes a control out of the Tab order when its hidden ancestor shows', async () => {
    function Revealing({item}: {item: Person}) {
      return (
        <span hidden data-testid={`reveal-${item.id}`}>
          <button type="button">More {item.name}</button>
        </span>
      );
    }
    render(
      <GridTable
        columns={[
          {key: 'name', header: 'Name'},
          {
            key: 'more',
            header: 'More',
            renderCell: item => <Revealing item={item} />,
          },
        ]}
      />,
    );
    const more = screen.getByText('More Bob');
    expect(more).not.toHaveAttribute('tabindex');
    await act(async () => {
      screen.getByTestId('reveal-b').removeAttribute('hidden');
    });
    expect(more).toHaveAttribute('tabindex', '-1');
  });
});

describe('tableAccessibilityGrid: widgets that move their own stop (FR7, FR8)', () => {
  // Turning the grid off here makes it inert in place, with a diagnostic.
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  /** A two-item group that keeps its own roving Tab stop, as SegmentedControl does. */
  function ViewPicker({item}: {item: Person}) {
    const [active, setActive] = useState(0);
    return (
      <span role="radiogroup" aria-label={`View for ${item.name}`}>
        {['Day', 'Week'].map((label, index) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={index === active}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}>
            {label} {item.name}
          </button>
        ))}
      </span>
    );
  }

  /** A host whose open shadow root holds a button. */
  function ShadowShare({item}: {item: Person}) {
    return (
      <span
        data-testid={`share-${item.id}`}
        ref={host => {
          if (host == null || host.shadowRoot != null) {
            return;
          }
          const button = host.ownerDocument.createElement('button');
          button.type = 'button';
          button.textContent = `Share ${item.name}`;
          host.attachShadow({mode: 'open'}).append(button);
        }}
      />
    );
  }

  function Page({
    isOn,
    columns,
  }: {
    isOn: boolean;
    columns: TableColumn<Person>[];
  }) {
    return (
      <>
        <button type="button">Before</button>
        <Table
          data={people}
          columns={columns}
          idKey="id"
          aria-label="People"
          accessibility={tableAccessibilityGrid}
          role={isOn ? undefined : 'table'}
        />
        <button type="button">After</button>
      </>
    );
  }

  const pickerColumns: TableColumn<Person>[] = [
    {key: 'name', header: 'Name'},
    {
      key: 'view',
      header: 'View',
      renderCell: item => <ViewPicker item={item} />,
    },
  ];

  const shadowColumns: TableColumn<Person>[] = [
    {key: 'name', header: 'Name'},
    {
      key: 'share',
      header: 'Share',
      renderCell: item => <ShadowShare item={item} />,
    },
  ];

  it('keeps the stop a widget moves out of the Tab order, and gives each item its latest value back', async () => {
    const user = userEvent.setup();
    const view = render(<Page isOn columns={pickerColumns} />);
    const day = screen.getByRole('radio', {name: 'Day Bob'});
    const week = screen.getByRole('radio', {name: 'Week Bob'});
    expect(day).toHaveAttribute('tabindex', '-1');
    expect(week).toHaveAttribute('tabindex', '-1');

    await user.click(week);
    await act(async () => {});
    expect(week).toHaveAttribute('aria-checked', 'true');
    expect(week).toHaveAttribute('tabindex', '-1');
    expect(day).toHaveAttribute('tabindex', '-1');

    act(() => rowNamed('Alice').focus());
    await user.tab();
    expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();

    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}');
    expect(week).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(rowNamed('Bob')).toHaveFocus();

    view.rerender(<Page isOn={false} columns={pickerColumns} />);
    expect(week).toHaveAttribute('tabindex', '0');
    expect(day).toHaveAttribute('tabindex', '-1');
  });

  /** Attaches an open shadow root with one button to a host after mount. */
  function attachLateShadow(host: HTMLElement, label: string) {
    const button = host.ownerDocument.createElement('button');
    button.type = 'button';
    button.textContent = label;
    act(() => {
      host.attachShadow({mode: 'open'}).append(button);
    });
    return button;
  }

  const lateColumns: TableColumn<Person>[] = [
    {key: 'name', header: 'Name'},
    {
      key: 'share',
      header: 'Share',
      renderCell: item => <span data-testid={`late-${item.id}`} />,
    },
  ];

  it('finds a shadow root attached after mount when focus enters the grid, and before Tab moves focus', async () => {
    const user = userEvent.setup();
    render(<Page isOn columns={lateColumns} />);
    const bob = attachLateShadow(screen.getByTestId('late-b'), 'Share Bob');
    expect(bob).not.toHaveAttribute('tabindex');

    act(() => screen.getByRole('button', {name: 'Before'}).focus());
    await user.tab();
    expect(rowNamed('Alice')).toHaveFocus();
    expect(bob).toHaveAttribute('tabindex', '-1');

    const carol = attachLateShadow(screen.getByTestId('late-c'), 'Share Carol');
    await user.tab();
    expect(carol).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();
  });

  it('moves Tab entry onto a late shadow root control to the stop row, and keeps pointer entry', async () => {
    render(<Page isOn columns={lateColumns} />);
    const dan = attachLateShadow(screen.getByTestId('late-d'), 'Share Dan');
    const after = screen.getByRole('button', {name: 'After'});
    act(() => after.focus());
    // What Shift+Tab from After does in a browser; jsdom's Tab skips shadow roots.
    fireEvent.keyDown(after, {key: 'Tab', shiftKey: true});
    act(() => dan.focus());
    expect(rowNamed('Alice')).toHaveFocus();
    expect(dan).toHaveAttribute('tabindex', '-1');

    const carolHost = screen.getByTestId('late-c');
    const carol = attachLateShadow(carolHost, 'Share Carol');
    act(() => after.focus());
    fireEvent.pointerDown(carolHost);
    act(() => carol.focus());
    expect(carolHost.shadowRoot?.activeElement).toBe(carol);
  });

  function wrappedShadowColumns(
    wrapper: 'inert' | 'display: none',
  ): TableColumn<Person>[] {
    return [
      {key: 'name', header: 'Name'},
      {
        key: 'actions',
        header: 'Actions',
        renderCell: item => (
          <>
            {wrapper === 'inert' ? (
              <span inert>
                <ShadowShare item={item} />
              </span>
            ) : (
              <span style={{display: 'none'}}>
                <ShadowShare item={item} />
              </span>
            )}
            <button type="button">Open {item.name}</button>
          </>
        ),
      },
    ];
  }

  it.each(['inert', 'display: none'] as const)(
    'skips a shadow root control under a wrapper outside its root (%s)',
    async wrapper => {
      const user = userEvent.setup();
      render(<Page isOn columns={wrappedShadowColumns(wrapper)} />);
      act(() => rowNamed('Bob').focus());
      await user.keyboard('{ArrowRight}');
      expect(screen.getByRole('button', {name: 'Open Bob'})).toHaveFocus();
    },
  );

  /**
   * The same picker, with its value held above the Table. With selection, each
   * row also gets a merged ref callback that is new on each render.
   */
  function ControlledPage({
    isOn,
    withSelection,
  }: {
    isOn: boolean;
    withSelection: boolean;
  }) {
    const selection = useTableSelection<Person>({
      getIsItemSelected: () => false,
      onSelectItem: () => {},
      onSelectAll: () => {},
      getIsAllSelected: () => false,
      getRowLabel: item => item.name,
    });
    const [views, setViews] = useState<Record<string, number>>({});
    const columns: TableColumn<Person>[] = [
      {key: 'name', header: 'Name'},
      {
        key: 'view',
        header: 'View',
        renderCell: item => (
          <span role="radiogroup" aria-label={`View for ${item.name}`}>
            {['Day', 'Week'].map((label, index) => {
              const active = views[item.id] ?? 0;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={index === active}
                  tabIndex={index === active ? 0 : -1}
                  onClick={() =>
                    setViews(current => ({...current, [item.id]: index}))
                  }>
                  {label} {item.name}
                </button>
              );
            })}
          </span>
        ),
      },
    ];
    return (
      <>
        <button type="button">Before</button>
        <Table
          data={people}
          columns={columns}
          idKey="id"
          aria-label="People"
          plugins={withSelection ? {selection} : {}}
          accessibility={tableAccessibilityGrid}
          role={isOn ? undefined : 'table'}
        />
        <button type="button">After</button>
      </>
    );
  }

  it.each([false, true])(
    'keeps the chosen item of a picker whose value lives above the Table (selection: %s)',
    async withSelection => {
      const user = userEvent.setup();
      const view = render(
        <ControlledPage isOn withSelection={withSelection} />,
      );
      const day = screen.getByRole('radio', {name: 'Day Bob'});
      const week = screen.getByRole('radio', {name: 'Week Bob'});

      await user.click(week);
      await act(async () => {});
      expect(week).toHaveAttribute('aria-checked', 'true');
      expect(week).toHaveAttribute('tabindex', '-1');
      expect(day).toHaveAttribute('tabindex', '-1');

      act(() => rowNamed('Alice').focus());
      await user.tab();
      expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();

      act(() => rowNamed('Bob').focus());
      // The selection checkbox, when there is one, comes first.
      await user.keyboard(
        withSelection ? '{ArrowRight}{ArrowRight}' : '{ArrowRight}',
      );
      expect(week).toHaveFocus();

      view.rerender(
        <ControlledPage isOn={false} withSelection={withSelection} />,
      );
      expect(week).toHaveAttribute('tabindex', '0');
      expect(day).toHaveAttribute('tabindex', '-1');
    },
  );

  it('gives back the value a widget wrote in the commit that makes the grid inert', async () => {
    // A caller role makes the grid inert while the rows stay mounted.
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    function PickToLeave() {
      const [isPicked, setIsPicked] = useState(false);
      const columns: TableColumn<Person>[] = [
        {key: 'name', header: 'Name'},
        {
          key: 'view',
          header: 'View',
          renderCell: item => (
            <span role="radiogroup" aria-label={`View for ${item.name}`}>
              {['Day', 'Week'].map((label, index) => {
                const active = isPicked && item.id === 'b' ? 1 : 0;
                return (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={index === active}
                    tabIndex={index === active ? 0 : -1}
                    onClick={() => setIsPicked(true)}>
                    {label} {item.name}
                  </button>
                );
              })}
            </span>
          ),
        },
      ];
      return (
        <Table
          data={people}
          columns={columns}
          idKey="id"
          aria-label="People"
          role={isPicked ? 'table' : undefined}
          accessibility={tableAccessibilityGrid}
        />
      );
    }
    const user = userEvent.setup();
    render(<PickToLeave />);
    const day = screen.getByRole('radio', {name: 'Day Bob'});
    const week = screen.getByRole('radio', {name: 'Week Bob'});
    await user.click(week);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(week.isConnected).toBe(true);
    expect(week).toHaveAttribute('tabindex', '0');
    expect(day).toHaveAttribute('tabindex', '-1');
  });

  /** A Rename button outside the Table that mounts a focused field in Bob's row. */
  function RenamePage() {
    const [renaming, setRenaming] = useState<string | null>(null);
    const columns: TableColumn<Person>[] = [
      {
        key: 'name',
        header: 'Name',
        renderCell: item =>
          item.id === renaming ? (
            <input
              aria-label={`New name for ${item.name}`}
              defaultValue={item.name}
              ref={field => field?.focus()}
            />
          ) : (
            item.name
          ),
      },
    ];
    return (
      <>
        <button type="button" onClick={() => setRenaming('b')}>
          Rename Bob
        </button>
        <Table
          data={people}
          columns={columns}
          idKey="id"
          aria-label="People"
          accessibility={tableAccessibilityGrid}
        />
      </>
    );
  }

  it('keeps focus that a key other than Tab moves onto an unseen control', () => {
    render(<Page isOn columns={lateColumns} />);
    const host = screen.getByTestId('late-d');
    const dan = attachLateShadow(host, 'Share Dan');
    const before = screen.getByRole('button', {name: 'Before'});
    act(() => before.focus());
    // A shadow root is unseen even after the records are read.
    fireEvent.keyDown(before, {key: 'Enter'});
    act(() => dan.focus());
    expect(host.shadowRoot?.activeElement).toBe(dan);
  });

  it('reads pending records before it calls a newly focused control unseen', () => {
    render(<RenamePage />);
    const rename = screen.getByRole('button', {name: 'Rename Bob'});
    act(() => rename.focus());
    // The last key is Tab, so only the unread records tell the field apart.
    fireEvent.keyDown(rename, {key: 'Tab'});
    act(() => rename.click());
    expect(
      screen.getByRole('textbox', {name: 'New name for Bob'}),
    ).toHaveFocus();
  });

  it('takes a control inside an open shadow root out of the Tab order, and gives its value back', async () => {
    const user = userEvent.setup();
    const view = render(<Page isOn columns={shadowColumns} />);
    const root = screen.getByTestId('share-b').shadowRoot;
    if (root == null) {
      throw new Error('No shadow root');
    }
    const share = within(root as unknown as HTMLElement).getByRole('button');
    expect(share).toHaveAttribute('tabindex', '-1');

    const later = document.createElement('button');
    later.type = 'button';
    later.textContent = 'Copy Bob';
    root.append(later);
    await act(async () => {});
    expect(later).toHaveAttribute('tabindex', '-1');

    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}');
    expect(root.activeElement).toBe(share);
    await user.keyboard('{Escape}');
    expect(rowNamed('Bob')).toHaveFocus();

    view.rerender(<Page isOn={false} columns={shadowColumns} />);
    expect(share).not.toHaveAttribute('tabindex');
    expect(later).not.toHaveAttribute('tabindex');
  });
});

describe('tableAccessibilityGrid: key filter and paging (FR7, FR8)', () => {
  it('passes modified keys and printable characters through', async () => {
    const user = userEvent.setup();
    render(<GridTable />);
    act(() => rowNamed('Alice').focus());
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
    await user.keyboard('{Meta>}{ArrowDown}{/Meta}');
    await user.keyboard('c');
    expect(rowNamed('Alice')).toHaveFocus();
  });

  it('skips a key an earlier handler prevented', async () => {
    const user = userEvent.setup();
    const earlier: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: props => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          onKeyDown: event => {
            event.preventDefault();
            props.htmlProps.onKeyDown?.(event);
          },
        },
      }),
    };
    function Composed() {
      return (
        <Table
          data={people}
          columns={textColumns}
          idKey="id"
          aria-label="People"
          plugins={{earlier}}
          accessibility={tableAccessibilityGrid}
        />
      );
    }
    render(<Composed />);
    act(() => rowNamed('Alice').focus());
    await user.keyboard('{ArrowDown}');
    expect(rowNamed('Alice')).toHaveFocus();
  });

  it('pages by at least one row', async () => {
    const user = userEvent.setup();
    render(<GridTable />);
    act(() => rowNamed('Alice').focus());
    await user.keyboard('{PageDown}');
    expect(rowNamed('Alice')).not.toHaveFocus();
    await user.keyboard('{PageUp}');
    expect(rowNamed('Alice')).toHaveFocus();
  });
});

describe('tableAccessibilityGrid: focus across data changes (FR9)', () => {
  function Mutable({
    children,
  }: {
    children: (props: {
      data: Person[];
      setData: (next: Person[]) => void;
    }) => ReactNode;
  }) {
    const [data, setData] = useState(people);
    return <>{children({data, setData})}</>;
  }

  /**
   * Chromium blurs an element that a DOM move takes out and puts back, as
   * React does to reorder rows; jsdom keeps its focus. This puts Chromium's
   * behaviour into jsdom for the test.
   */
  function blurOnMove() {
    const originalInsertBefore = Node.prototype.insertBefore;
    const originalAppendChild = Node.prototype.appendChild;
    function blurIfMoving(node: Node) {
      const active = node.ownerDocument?.activeElement;
      if (
        node.isConnected &&
        active instanceof HTMLElement &&
        node.contains(active)
      ) {
        active.blur();
      }
    }
    const insertBefore = vi
      .spyOn(Node.prototype, 'insertBefore')
      .mockImplementation(function <T extends Node>(
        this: Node,
        node: T,
        child: Node | null,
      ): T {
        blurIfMoving(node);
        return originalInsertBefore.call(this, node, child) as T;
      });
    const appendChild = vi
      .spyOn(Node.prototype, 'appendChild')
      .mockImplementation(function <T extends Node>(this: Node, node: T): T {
        blurIfMoving(node);
        return originalAppendChild.call(this, node) as T;
      });
    return () => {
      insertBefore.mockRestore();
      appendChild.mockRestore();
    };
  }

  it('keeps focus on a row that a sort or reorder moved', async () => {
    let setData: (next: Person[]) => void = () => {};
    render(
      <Mutable>
        {props => {
          setData = props.setData;
          return <GridTable data={props.data} />;
        }}
      </Mutable>,
    );
    act(() => rowNamed('Bob').focus());
    // An engine that keeps focus on a moved row.
    act(() => setData([...people].reverse()));
    expect(rowNamed('Bob')).toHaveFocus();
    expect(rowNamed('Bob')).toHaveAttribute('tabindex', '0');
    // An engine that blurs it, as Chromium does.
    const restore = blurOnMove();
    try {
      await act(async () => {
        setData([...people]);
      });
    } finally {
      restore();
    }
    expect(rowNamed('Bob')).toHaveFocus();
    expect(rowNamed('Bob')).toHaveAttribute('tabindex', '0');
  });

  it('puts focus back on a cell control that a reorder moved', async () => {
    let setData: (next: Person[]) => void = () => {};
    render(
      <Mutable>
        {props => {
          setData = props.setData;
          return <GridTable data={props.data} columns={controlColumns} />;
        }}
      </Mutable>,
    );
    const button = screen.getByRole('button', {name: 'Edit Carol'});
    act(() => button.focus());
    const restore = blurOnMove();
    try {
      await act(async () => {
        setData([...people].reverse());
      });
    } finally {
      restore();
    }
    expect(button).toHaveFocus();
    expect(rowNamed('Carol')).toHaveAttribute('tabindex', '0');
  });

  it('leaves focus on the page after a person moved it there', async () => {
    let setData: (next: Person[]) => void = () => {};
    render(
      <Mutable>
        {props => {
          setData = props.setData;
          return <GridTable data={props.data} />;
        }}
      </Mutable>,
    );
    act(() => rowNamed('Bob').focus());
    act(() => rowNamed('Bob').blur());
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    const restore = blurOnMove();
    try {
      await act(async () => {
        setData([...people].reverse());
      });
    } finally {
      restore();
    }
    expect(document.body).toHaveFocus();
  });

  it('moves focus to the row now at its position when the focused row goes', async () => {
    let setData: (next: Person[]) => void = () => {};
    render(
      <Mutable>
        {props => {
          setData = props.setData;
          return <GridTable data={props.data} />;
        }}
      </Mutable>,
    );
    act(() => rowNamed('Bob').focus());
    await act(async () => {
      setData(people.filter(person => person.id !== 'b'));
    });
    expect(rowNamed('Carol')).toHaveFocus();
    expect(rowNamed('Carol')).toHaveAttribute('tabindex', '0');
  });

  it('moves focus to the previous row when the last row goes', async () => {
    let setData: (next: Person[]) => void = () => {};
    render(
      <Mutable>
        {props => {
          setData = props.setData;
          return <GridTable data={props.data} />;
        }}
      </Mutable>,
    );
    act(() => rowNamed('Dan').focus());
    await act(async () => {
      setData(people.slice(0, 3));
    });
    expect(rowNamed('Carol')).toHaveFocus();
  });

  it('moves focus to the Scroll region when every row goes', async () => {
    let setData: (next: Person[]) => void = () => {};
    const {container} = render(
      <Mutable>
        {props => {
          setData = props.setData;
          return <GridTable data={props.data} />;
        }}
      </Mutable>,
    );
    act(() => rowNamed('Bob').focus());
    await act(async () => {
      setData([]);
    });
    const region = container.querySelector('[role="group"]');
    expect(region).not.toBeNull();
    expect(region).toHaveFocus();
  });

  it('moves the stop without moving focus when focus is elsewhere', async () => {
    let setData: (next: Person[]) => void = () => {};
    render(
      <>
        <Mutable>
          {props => {
            setData = props.setData;
            return <GridTable data={props.data} />;
          }}
        </Mutable>
        <button type="button">Elsewhere</button>
      </>,
    );
    act(() => rowNamed('Bob').focus());
    act(() => screen.getByRole('button', {name: 'Elsewhere'}).focus());
    await act(async () => {
      setData(people.filter(person => person.id !== 'b'));
    });
    expect(rowNamed('Carol')).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', {name: 'Elsewhere'})).toHaveFocus();
  });
});

describe('tableAccessibilityGrid: composition (FR10)', () => {
  function SelectionGrid() {
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const selection = useTableSelection<Person>({
      getIsItemSelected: item => selected.has(item.id),
      onSelectItem: ({item, isSelected}) => {
        const next = new Set(selected);
        if (isSelected) {
          next.add(item.id);
        } else {
          next.delete(item.id);
        }
        setSelected(next);
      },
      onSelectAll: () => {},
      getIsAllSelected: () => false,
      getRowLabel: item => item.name,
    });
    return <GridTable plugins={{selection}} />;
  }

  it('reaches the selection checkbox with the inline-end arrow', async () => {
    const user = userEvent.setup();
    render(<SelectionGrid />);
    const checkbox = screen.getByRole('checkbox', {name: 'Select Bob'});
    expect(checkbox).toHaveAttribute('tabindex', '-1');
    act(() => rowNamed('Bob').focus());
    await user.keyboard('{ArrowRight}');
    expect(checkbox).toHaveFocus();
    await user.keyboard(' ');
    expect(checkbox).toBeChecked();
  });

  it('does not toggle selection with Space on a row', async () => {
    const user = userEvent.setup();
    render(<SelectionGrid />);
    act(() => rowNamed('Bob').focus());
    await user.keyboard(' ');
    expect(
      screen.getByRole('checkbox', {name: 'Select Bob'}),
    ).not.toBeChecked();
  });

  function SelectablePeople({
    accessibility,
    role,
  }: {
    accessibility: TableAccessibilityModule | null;
    role?: string;
  }) {
    const selection = useTableSelection<Person>({
      getIsItemSelected: item => item.id === 'a',
      onSelectItem: () => {},
      onSelectAll: () => {},
      getIsAllSelected: () => false,
      getIsItemSelectable: item => item.id !== 'd',
      getIsItemEnabled: item => item.id !== 'c',
    });
    return (
      <Table
        data={people}
        columns={textColumns}
        idKey="id"
        aria-label="People"
        role={role}
        plugins={{selection}}
        accessibility={accessibility}
      />
    );
  }

  it('exposes multiple selection while active: multiselectable, and false on unselected selectable rows', () => {
    render(<SelectablePeople accessibility={tableAccessibilityGrid} />);
    expect(screen.getByRole('grid')).toHaveAttribute(
      'aria-multiselectable',
      'true',
    );
    expect(rowNamed('Alice')).toHaveAttribute('aria-selected', 'true');
    expect(rowNamed('Bob')).toHaveAttribute('aria-selected', 'false');
    // Disabled, but still selectable.
    expect(rowNamed('Carol')).toHaveAttribute('aria-selected', 'false');
    expect(rowNamed('Dan')).not.toHaveAttribute('aria-selected');
  });

  it('writes neither in the default mode, under null, or once the module turns inert', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = render(<SelectablePeople accessibility={null} />);
    expect(screen.getByRole('table')).not.toHaveAttribute(
      'aria-multiselectable',
    );
    expect(rowNamed('Bob')).not.toHaveAttribute('aria-selected');
    view.rerender(<SelectablePeople accessibility={tableAccessibilityGrid} />);
    expect(rowNamed('Bob')).toHaveAttribute('aria-selected', 'false');
    view.rerender(
      <SelectablePeople accessibility={tableAccessibilityGrid} role="table" />,
    );
    expect(screen.getByRole('table')).not.toHaveAttribute(
      'aria-multiselectable',
    );
    expect(rowNamed('Bob')).not.toHaveAttribute('aria-selected');
    expect(rowNamed('Alice')).toHaveAttribute('aria-selected', 'true');
  });

  it('writes no aria-multiselectable without a multiple-selection plugin', () => {
    const {container} = render(<GridTable />);
    expect(screen.getByRole('grid')).not.toHaveAttribute(
      'aria-multiselectable',
    );
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('aria-selected');
    }
  });
});

describe('Table accessibility slot (FR1, FR2, FR4, FR5)', () => {
  const treeGridLike: TableAccessibilityModule = {
    mode: 'treeGrid',
    plugin: () => ({}),
  };

  function warnings(warn: {mock: {calls: unknown[][]}}, text: string) {
    return warn.mock.calls.filter(call => call.join(' ').includes(text));
  }

  it('lets one module value serve two Tables, each with its own stop', () => {
    const {container} = render(
      <>
        <GridTable label="First" />
        <GridTable label="Second" />
      </>,
    );
    const [first, second] = Array.from(container.querySelectorAll('table'));
    act(() => first.querySelectorAll<HTMLElement>('tbody tr')[2].focus());
    expect(first.querySelectorAll('tbody tr')[2].getAttribute('tabindex')).toBe(
      '0',
    );
    expect(
      second.querySelectorAll('tbody tr')[0].getAttribute('tabindex'),
    ).toBe('0');
  });

  it('applies an admitted public grid module without a private runtime method', () => {
    const module: TableAccessibilityModule = {
      mode: 'grid',
      plugin: () => ({
        transformTable: props => ({
          ...props,
          htmlProps: {...props.htmlProps, role: 'grid'},
        }),
      }),
    };
    const view = render(<GridTable accessibility={module} />);
    expect(screen.getByRole('grid', {name: 'People'})).toBeTruthy();

    view.rerender(<GridTable accessibility={module} idKey={null} />);
    expect(screen.getByRole('table', {name: 'People'})).toBeTruthy();

    view.rerender(
      <GridTable accessibility={module} data={[people[0], people[0]]} />,
    );
    expect(screen.getByRole('table', {name: 'People'})).toBeTruthy();
  });

  it('accepts a module written by hand, and keeps the stop when a new value has the same runtime', () => {
    const handWritten = {mode: 'grid', plugin: tableAccessibilityGrid.plugin};
    function Page({module}: {module: TableAccessibilityModule}) {
      return (
        <Table
          data={people}
          columns={textColumns}
          idKey="id"
          aria-label="People"
          accessibility={module}
        />
      );
    }
    const view = render(
      <Page module={handWritten as TableAccessibilityModule} />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
    const bob = rowNamed('Bob');
    act(() => bob.focus());
    view.rerender(<Page module={{...tableAccessibilityGrid}} />);
    expect(rowNamed('Bob')).toBe(bob);
    expect(bob).toHaveFocus();
    expect(bob).toHaveAttribute('tabindex', '0');
  });

  it('remounts the Table when the module changes runtime', () => {
    const wrapped: TableAccessibilityModule = {
      mode: 'grid',
      plugin: <T extends Record<string, unknown>>() =>
        tableAccessibilityGrid.plugin<T>(),
    };
    const view = render(<GridTable accessibility={tableAccessibilityGrid} />);
    const bob = rowNamed('Bob');
    view.rerender(<GridTable accessibility={{...tableAccessibilityGrid}} />);
    expect(rowNamed('Bob')).toBe(bob);
    view.rerender(<GridTable accessibility={wrapped} />);
    expect(rowNamed('Bob')).not.toBe(bob);
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('remounts the Table when the module changes mode', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const asTreeGrid: TableAccessibilityModule = {
      mode: 'treeGrid',
      plugin: tableAccessibilityGrid.plugin,
    };
    const view = render(<GridTable accessibility={tableAccessibilityGrid} />);
    const bob = rowNamed('Bob');
    view.rerender(<GridTable accessibility={asTreeGrid} />);
    expect(rowNamed('Bob')).not.toBe(bob);
    const inert = rowNamed('Bob');
    view.rerender(<GridTable accessibility={tableAccessibilityGrid} />);
    expect(rowNamed('Bob')).not.toBe(inert);
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('treats a malformed object as no module, with one diagnostic', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Table
        data={people}
        columns={textColumns}
        idKey="id"
        aria-label="People"
        accessibility={{mode: 'list', plugin: () => ({})} as never}
      />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(warnings(warn, 'not a module')).toHaveLength(1);
  });

  it('resolves the prop, then null, then the first plugin default', () => {
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: tableAccessibilityGrid},
    };
    function Page({
      accessibility,
    }: {
      accessibility?: TableAccessibilityModule | null;
    }) {
      return (
        <Table
          data={people}
          columns={textColumns}
          idKey="id"
          aria-label="People"
          plugins={{offersGrid}}
          accessibility={accessibility}
        />
      );
    }
    const view = render(<Page />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    view.rerender(<Page accessibility={null} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    view.rerender(<Page accessibility={tableAccessibilityGrid} />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('keeps the first of two disagreeing plugin defaults and warns once, naming both', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: tableAccessibilityGrid},
    };
    const offersTree: TablePlugin<Person> = {
      accessibility: {defaultModule: treeGridLike},
    };
    render(
      <GridTable
        plugins={{offersGrid, offersTree}}
        accessibility={undefined}
      />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
    const calls = warnings(warn, 'different modes');
    expect(calls).toHaveLength(1);
    expect(calls[0].join(' ')).toContain('"offersGrid"');
    expect(calls[0].join(' ')).toContain('"offersTree"');
  });

  it('keeps a caller tree grid module inert without tree facts, with a diagnostic', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Table
        data={people}
        columns={textColumns}
        idKey="id"
        aria-label="People"
        accessibility={treeGridLike}
      />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(warnings(warn, 'tree facts')).toHaveLength(1);
  });

  it('keeps an inert plugin default silent', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: tableAccessibilityGrid},
    };
    render(
      <GridTable
        idKey={null}
        plugins={{offersGrid}}
        accessibility={undefined}
      />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(warnings(warn, 'accessibility module')).toHaveLength(0);
  });

  it('counts keys as the Table renders them: 0 and "0" are one key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const mixed = [
      {id: 0, name: 'Alice'},
      {id: '0', name: 'Bob'},
    ];
    render(
      <Table
        data={mixed}
        columns={[{key: 'name', header: 'Name'}]}
        idKey={item => item.id}
        aria-label="People"
        accessibility={tableAccessibilityGrid}
      />,
    );
    expect(screen.queryByRole('grid')).toBeNull();
    expect(warnings(warn, 'a row has no unique valid key')).toHaveLength(1);
  });

  it('checks the keys again when the data changes', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const columns = [{key: 'name', header: 'Name'}];
    const unique = [
      {id: 'a', name: 'Alice'},
      {id: 'b', name: 'Bob'},
    ];
    const {rerender} = render(
      <Table
        data={unique}
        columns={columns}
        idKey="id"
        aria-label="People"
        accessibility={tableAccessibilityGrid}
      />,
    );
    expect(screen.getByRole('grid')).toBeTruthy();
    rerender(
      <Table
        data={[...unique, {id: 'a', name: 'Ann'}]}
        columns={columns}
        idKey="id"
        aria-label="People"
        accessibility={tableAccessibilityGrid}
      />,
    );
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.getByRole('table')).toBeTruthy();
  });

  it('checks keys privately: rows keep their released key status', () => {
    const statuses: string[] = [];
    const probe: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: (props, _item, _index, context) => {
        statuses.push(`${String(context?.key)}:${context?.identityStatus}`);
        return props;
      },
    };
    const twins = [
      {id: 'a', name: 'Alice', role: 'Engineer'},
      {id: 'a', name: 'Bob', role: 'Designer'},
    ];
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const view = render(
      <GridTable data={twins} plugins={{probe}} accessibility={null} />,
    );
    const without = [...statuses];
    view.unmount();
    statuses.length = 0;
    render(<GridTable data={twins} plugins={{probe}} />);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(statuses).toEqual(without);
    expect(without).toEqual(['a:valid', 'a:valid']);
  });
});

describe('tableAccessibilityGrid: costs (PR1, PR3)', () => {
  it('adds no row handlers or attributes while inert', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {container} = render(
      <GridTable role="table" columns={controlColumns} />,
    );
    for (const row of bodyRows(container)) {
      expect(row).not.toHaveAttribute('tabindex');
    }
    expect(
      screen.getByRole('button', {name: 'Edit Alice'}),
    ).not.toHaveAttribute('tabindex');
  });

  it('scans no row controls when the stop moves (PR3)', async () => {
    render(<GridTable columns={controlColumns} />);
    const alice = rowNamed('Alice');
    const bob = rowNamed('Bob');
    act(() => alice.focus());
    await act(async () => {});
    const matches = vi.spyOn(Element.prototype, 'matches');
    fireEvent.keyDown(alice, {key: 'ArrowDown'});
    await act(async () => {});
    // The document's input tracker reads the key's target too; count only
    // the grid's control scans.
    const scans = matches.mock.calls.filter(([selector]) =>
      selector.startsWith(FOCUSABLE_SELECTOR),
    ).length;
    matches.mockRestore();
    expect(bob).toHaveFocus();
    expect(bob).toHaveAttribute('tabindex', '0');
    expect(scans).toBe(0);
  });

  it('watches every grid body through one shared observer', () => {
    const Native = globalThis.MutationObserver;
    const watching = new Set<MutationObserver>();
    class Counting extends Native {
      observe(target: Node, options?: MutationObserverInit) {
        if (options?.attributeFilter?.includes('tabindex') === true) {
          watching.add(this);
        }
        super.observe(target, options);
      }
    }
    vi.stubGlobal('MutationObserver', Counting);
    try {
      render(
        <>
          <GridTable label="First" />
          <GridTable label="Second" />
        </>,
      );
      expect(screen.getAllByRole('grid')).toHaveLength(2);
      expect(watching.size).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('re-renders no row when the Table re-renders with the same props', () => {
    let renders = 0;
    const counting: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: props => {
        renders++;
        return props;
      },
    };
    const view = render(<GridTable plugins={{counting}} />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    const before = renders;
    view.rerender(<GridTable plugins={{counting}} />);
    expect(renders - before).toBe(0);
  });

  it('re-renders no row when focus moves', async () => {
    const user = userEvent.setup();
    let renders = 0;
    const counting: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: props => {
        renders++;
        return props;
      },
    };
    render(<GridTable plugins={{counting}} />);
    act(() => rowNamed('Alice').focus());
    const before = renders;
    await user.keyboard('{ArrowDown}{ArrowDown}{End}{Home}');
    expect(renders - before).toBeLessThanOrEqual(2);
  });
});
