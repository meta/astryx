// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableErrorBoundary.test.tsx
 * @input Uses vitest, @testing-library/react, Table, useTableErrorBoundary
 * @output Row error isolation, content, reporting and retry tests
 * @position Testing; validates useTableErrorBoundary.ts and its Table fallback
 */

import {StrictMode, Suspense, use, useTransition} from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Table} from '../../Table';
import {pixel} from '../../columnUtils';
import type {TableColumn} from '../../types';
import {useTableCellPlaceholder} from '../cellPlaceholder/useTableCellPlaceholder';
import {useTableSelection} from '../selection/useTableSelection';
import {useTableColumnsVirtualization} from '../virtualization/useTableColumnsVirtualization';
import {useTableRowsVirtualization} from '../virtualization/useTableRowsVirtualization';
import {useTableErrorBoundary} from './useTableErrorBoundary';

interface Item extends Record<string, unknown> {
  id: string;
  name: string;
  isBroken?: boolean;
}
const rows: Item[] = [
  {id: 'a', name: 'Alpha'},
  {id: 'b', name: 'Beta', isBroken: true},
  {id: 'c', name: 'Gamma'},
];
const columns: TableColumn<Item>[] = [
  {
    key: 'name',
    header: 'Name',
    renderCell: item => {
      if (item.isBroken === true) {
        throw new Error(`cannot show ${item.id}`);
      }
      return item.name;
    },
  },
  {key: 'id', header: 'ID'},
];

function Fixture({
  data = rows,
  tableColumns = columns,
  renderError,
  onError,
}: {
  data?: Item[];
  tableColumns?: TableColumn<Item>[];
  renderError?: (error: unknown, item: Item) => React.ReactNode;
  onError?: (error: unknown, item: Item) => void;
}) {
  const errors = useTableErrorBoundary<Item>({renderError, onError});
  return (
    <Table<Item>
      data={data}
      columns={tableColumns}
      idKey="id"
      plugins={{errors}}
    />
  );
}

function bodyRows(container: HTMLElement): HTMLTableRowElement[] {
  return Array.from(container.querySelectorAll('tbody > tr'));
}

beforeEach(() => {
  // React reports each caught error to the console.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useTableErrorBoundary', () => {
  it('keeps one plugin while renderError is unchanged', () => {
    const renderError = () => 'failed';
    const {result, rerender} = renderHook(
      ({fn, report}) =>
        useTableErrorBoundary<Item>({renderError: fn, onError: report}),
      {initialProps: {fn: renderError, report: () => {}}},
    );
    const first = result.current;
    rerender({fn: renderError, report: () => {}});
    expect(result.current).toBe(first);
    rerender({fn: () => 'other', report: () => {}});
    expect(result.current).not.toBe(first);
  });

  it('replaces only the failing row with one error cell across its columns', () => {
    const {container} = render(<Fixture />);
    const [first, failed, third] = bodyRows(container);
    expect(first.textContent).toBe('Alphaa');
    expect(third.textContent).toBe('Gammac');
    const cells = failed.querySelectorAll('td');
    expect(cells).toHaveLength(1);
    expect(cells[0].colSpan).toBe(2);
    expect(cells[0].hasAttribute('aria-colindex')).toBe(false);
    expect(failed.textContent).toBe("This row couldn't be shown");
    // The icon is decorative; the row is not announced.
    expect(
      failed.querySelector('svg')?.closest('[aria-hidden="true"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[aria-live], [role="status"], [role="alert"]'),
    ).toBeNull();
  });

  it('keeps the failed row element, with its row state, under selection', () => {
    function Selectable() {
      const errors = useTableErrorBoundary<Item>();
      const selection = useTableSelection<Item>({
        getIsItemSelected: item => item.id === 'b',
        onSelectItem: () => {},
        onSelectAll: () => {},
        getIsAllSelected: () => false,
        getRowLabel: item => item.name,
      });
      return (
        <Table<Item>
          data={rows}
          columns={columns}
          idKey="id"
          plugins={{selection, errors}}
        />
      );
    }
    const {container} = render(<Selectable />);
    const failed = bodyRows(container)[1];
    expect(failed.querySelectorAll('td')).toHaveLength(1);
    expect(failed.querySelector('td')?.colSpan).toBe(3);
    expect(failed.getAttribute('aria-selected')).toBe('true');
  });

  it('shows caller error content, and the default when that content throws', () => {
    const view = render(
      <Fixture
        renderError={(error, item) =>
          `${item.name}: ${(error as Error).message}`
        }
      />,
    );
    expect(bodyRows(view.container)[1].textContent).toBe('Beta: cannot show b');
    cleanup();
    const second = render(
      <Fixture
        renderError={() => {
          throw new Error('bad content');
        }}
      />,
    );
    expect(bodyRows(second.container)[1].textContent).toBe(
      "This row couldn't be shown",
    );
    expect(bodyRows(second.container)).toHaveLength(3);
  });

  it('shows a new renderError after an earlier one threw', () => {
    const view = render(
      <Fixture
        renderError={() => {
          throw new Error('bad content');
        }}
      />,
    );
    expect(bodyRows(view.container)[1].textContent).toBe(
      "This row couldn't be shown",
    );
    view.rerender(
      <Fixture renderError={(_error, item) => `Fix ${item.name}`} />,
    );
    expect(bodyRows(view.container)[1].textContent).toBe('Fix Beta');
  });

  it('keeps the error cell and healthy rows when the app reporter throws', () => {
    const reporterFailure = new Error('reporter unavailable');
    const onError = vi.fn(() => {
      throw reporterFailure;
    });
    render(<Fixture onError={onError} />);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('onError threw'),
      reporterFailure,
    );

    expect(onError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({message: 'cannot show b'}),
      rows[1],
    );
    expect(
      screen.getByRole('cell', {name: "This row couldn't be shown"}),
    ).toBeTruthy();
    expect(screen.getByRole('cell', {name: 'Alpha'})).toBeTruthy();
    expect(screen.getByRole('cell', {name: 'Gamma'})).toBeTruthy();
  });

  it('reports each failure once, and not again on rerender', () => {
    const onError = vi.fn();
    const view = render(
      <StrictMode>
        <Fixture onError={onError} />
      </StrictMode>,
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect((onError.mock.calls[0][0] as Error).message).toBe('cannot show b');
    expect(onError.mock.calls[0][1]).toBe(rows[1]);
    view.rerender(
      <StrictMode>
        <Fixture onError={onError} />
      </StrictMode>,
    );
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('leaves the error cell empty when renderError returns null', () => {
    const {container} = render(<Fixture renderError={() => null} />);
    const failed = bodyRows(container)[1];
    expect(failed.querySelectorAll('td')).toHaveLength(1);
    expect(failed.textContent).toBe('');
  });

  it('reports to the current onError, including one passed in the render that fails', () => {
    const first = vi.fn();
    const second = vi.fn();
    const third = vi.fn();
    const view = render(<Fixture data={[rows[0]]} onError={first} />);
    view.rerender(<Fixture data={[rows[0]]} onError={second} />);
    view.rerender(<Fixture data={rows} onError={third} />);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    expect(third).toHaveBeenCalledTimes(1);
  });

  it('keeps row windowing with a failed row whose selection label throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const many: Item[] = Array.from({length: 200}, (_, index) => ({
      id: String(index),
      name: `Item ${index}`,
    }));
    function Windowed() {
      const errors = useTableErrorBoundary<Item>();
      const selection = useTableSelection<Item>({
        getIsItemSelected: () => false,
        onSelectItem: () => {},
        onSelectAll: () => {},
        getIsAllSelected: () => false,
        getRowLabel: item => {
          if (item.id === '2') {
            throw new Error('no label');
          }
          return item.name;
        },
      });
      const virtualization = useTableRowsVirtualization({
        rowHeight: 40,
        initialViewportHeight: 200,
      });
      return (
        <Table<Item>
          data={many}
          columns={[
            {key: 'name', header: 'Name'},
            {key: 'id', header: 'ID'},
          ]}
          idKey="id"
          virtualization={virtualization}
          plugins={{selection, errors}}
        />
      );
    }
    const {container} = render(<Windowed />);
    const mounted = container.querySelectorAll(
      'tbody > tr[data-table-logical-index]',
    );
    expect(mounted.length).toBeLessThan(many.length);
    const failed = container.querySelector(
      'tbody > tr[data-table-logical-index="2"]',
    );
    expect(failed?.textContent).toBe("This row couldn't be shown");
    expect(failed?.getAttribute('aria-rowindex')).toBe('4');
    expect(
      warn.mock.calls.filter(call => String(call[0]).includes('Windowing')),
    ).toHaveLength(0);
  });

  it('keeps column windowing with a failed row', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    type Wide = Record<string, unknown> & {id: string};
    const wideColumns: TableColumn<Wide>[] = Array.from(
      {length: 40},
      (_, index) => ({
        key: `c${index}`,
        header: `Column ${index}`,
        width: pixel(100),
      }),
    );
    const wide: Wide[] = Array.from({length: 10}, (_, row) => {
      const item: Wide = {id: `row-${row}`};
      for (let index = 0; index < 40; index++) {
        item[`c${index}`] = `${row}:${index}`;
      }
      return item;
    });
    function Columns() {
      const errors = useTableErrorBoundary<Wide>();
      // The selection column stays windowed and reads its label as it
      // renders; a label that throws fails the row.
      const selection = useTableSelection<Wide>({
        getIsItemSelected: () => false,
        onSelectItem: () => {},
        onSelectAll: () => {},
        getIsAllSelected: () => false,
        getRowLabel: item => {
          if (item.id === 'row-3') {
            throw new Error('no label');
          }
          return item.id;
        },
      });
      const virtualization = useTableColumnsVirtualization({
        initialViewportWidth: 500,
      });
      return (
        <Table<Wide>
          aria-label="Wide"
          data={wide}
          columns={wideColumns}
          idKey="id"
          virtualization={virtualization}
          plugins={{selection, errors}}
        />
      );
    }
    const {container} = render(<Columns />);
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    const header = container.querySelectorAll('thead > tr > *');
    expect(header.length).toBeLessThan(40);
    const failed = bodyRows(container)[3];
    expect(failed.querySelectorAll('td')).toHaveLength(1);
    expect(failed.querySelector('td')?.colSpan).toBe(header.length);
    expect(failed.querySelector('td')?.getAttribute('aria-colindex')).toBe('1');
    expect(
      warn.mock.calls.filter(call => String(call[0]).includes('spans columns')),
    ).toHaveLength(0);
  });

  it('fails the row of a cell whose Action throws, and reports it', async () => {
    const onError = vi.fn();
    function Save({item}: {item: Item}) {
      const [, startTransition] = useTransition();
      return (
        <button
          type="button"
          onClick={() => {
            startTransition(async () => {
              await Promise.resolve();
              throw new Error(`cannot save ${item.id}`);
            });
          }}>
          Save {item.name}
        </button>
      );
    }
    const {container} = render(
      <Fixture
        tableColumns={[
          {
            key: 'name',
            header: 'Name',
            renderCell: item => <Save item={item} />,
          },
          {key: 'id', header: 'ID'},
        ]}
        onError={onError}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', {name: 'Save Beta'}));
    });
    const [first, failed, third] = bodyRows(container);
    expect(failed.textContent).toBe("This row couldn't be shown");
    expect(first.textContent).toContain('Save Alpha');
    expect(third.textContent).toContain('Save Gamma');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][1]).toBe(rows[1]);
  });

  it('renders a failed row again when its item or the columns change', () => {
    const view = render(<Fixture />);
    expect(bodyRows(view.container)[1].querySelectorAll('td')).toHaveLength(1);
    const fixed = [rows[0], {id: 'b', name: 'Beta'}, rows[2]];
    view.rerender(<Fixture data={fixed} />);
    expect(bodyRows(view.container)[1].textContent).toBe('Betab');
    // A failed row stays failed across a rerender with the same inputs.
    const broken = [rows[0], {id: 'b', name: 'Beta', isBroken: true}, rows[2]];
    view.rerender(<Fixture data={broken} />);
    view.rerender(<Fixture data={broken} />);
    expect(bodyRows(view.container)[1].querySelectorAll('td')).toHaveLength(1);
    const safeColumns: TableColumn<Item>[] = [
      {key: 'name', header: 'Name'},
      {key: 'id', header: 'ID'},
    ];
    view.rerender(<Fixture data={broken} tableColumns={safeColumns} />);
    expect(bodyRows(view.container)[1].textContent).toBe('Betab');
  });

  it('shows a placeholder for a suspending cell and fails the row of a cell that throws after it', async () => {
    let reject: (error: Error) => void = () => {};
    const pending = new Promise<string>((_, fail) => {
      reject = fail;
    });
    // React records the rejection on the promise.
    pending.catch(() => {});
    function AsyncName() {
      return use(pending);
    }
    const asyncColumns: TableColumn<Item>[] = [
      {
        key: 'name',
        header: 'Name',
        renderCell: item => (item.id === 'b' ? <AsyncName /> : item.name),
      },
      {key: 'id', header: 'ID'},
    ];
    function Both() {
      const placeholder = useTableCellPlaceholder<Item>();
      const errors = useTableErrorBoundary<Item>();
      return (
        <Table<Item>
          data={rows}
          columns={asyncColumns}
          idKey="id"
          plugins={{placeholder, errors}}
        />
      );
    }
    let container = document.body;
    await act(async () => {
      container = render(
        <Suspense fallback={<span>Whole table</span>}>
          <Both />
        </Suspense>,
      ).container;
    });
    expect(bodyRows(container)[1].textContent).toBe('Loadingb');
    await act(async () => {
      reject(new Error('late failure'));
      await new Promise(done => setTimeout(done, 400));
    });
    expect(bodyRows(container)[1].textContent).toBe(
      "This row couldn't be shown",
    );
    expect(screen.queryByText('Whole table')).toBeNull();
    expect(bodyRows(container)[2].textContent).toBe('Gammac');
  });
});
