// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode, useState} from 'react';
import {renderToString} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {
  useTableServerPagination,
  type TableServerPage,
  type TableServerPageRequest,
} from './useTableServerPagination';

const {announce} = vi.hoisted(() => ({announce: vi.fn()}));
vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<object>()),
  useAnnounce: () => announce,
}));

type Row = {id: string; name: string};
type Request = {
  request: TableServerPageRequest;
  resolve: (page: TableServerPage<Row>) => void;
  reject: (reason: unknown) => void;
};

const columns: TableColumn<Row>[] = [{key: 'name', header: 'Name'}];

function createLoader() {
  const requests: Request[] = [];
  const loadPage = vi.fn(
    (request: TableServerPageRequest) =>
      new Promise<TableServerPage<Row>>((resolve, reject) => {
        requests.push({request, resolve, reject});
      }),
  );
  return {loadPage, requests};
}

function page(names: string[], totalItems: number): TableServerPage<Row> {
  return {rows: names.map(name => ({id: name, name})), totalItems};
}

function Fixture({
  loadPage,
  resetKey,
  pageSize = 2,
}: {
  loadPage: (request: TableServerPageRequest) => Promise<TableServerPage<Row>>;
  resetKey?: unknown;
  pageSize?: number;
}) {
  const pagination = useTableServerPagination<Row>({
    loadPage,
    resetKey,
    pageSize,
    pagination: {label: 'Order pages'},
    formatLoadingLabel: number => `Loading page ${number}`,
  });
  return (
    <>
      <p data-testid="status">
        {`page ${pagination.page} of ${pagination.totalItems} rows`}
        {pagination.isLoading ? ', loading' : ''}
        {pagination.error ? `, ${pagination.error.message}` : ''}
      </p>
      <button onClick={pagination.retry}>Retry</button>
      <Table
        data={pagination.data}
        columns={columns}
        idKey="id"
        aria-label="Orders"
        plugins={{pagination: pagination.plugin}}
      />
    </>
  );
}

async function settle(request: Request, result: TableServerPage<Row>) {
  await act(async () => {
    request.resolve(result);
  });
}

function names() {
  const table = screen.getByRole('table', {name: 'Orders'});
  return within(table)
    .queryAllByRole('cell')
    .map(cell => cell.textContent);
}

function status() {
  return screen.getByTestId('status').textContent;
}

function goToPage(target: number) {
  const navigation = screen.getByRole('navigation', {name: 'Order pages'});
  fireEvent.click(
    within(navigation).getByRole('button', {name: `Go to page ${target}`}),
  );
}

function bodyRows() {
  return within(screen.getByRole('table', {name: 'Orders'}))
    .getAllByRole('row')
    .filter(row => row.closest('tbody') != null);
}

// The placeholder rows render right after the table, in its scroll wrapper.
function placeholderRows() {
  const after = screen.getByRole('table', {name: 'Orders'}).nextElementSibling;
  return after == null ? [] : [...after.children];
}

afterEach(() => {
  vi.restoreAllMocks();
  announce.mockClear();
});

// The loading plugin keeps hidden small spinners beside the controls; this
// lists the ones that show.
function shownSpinners() {
  return screen.queryAllByRole('progressbar', {hidden: true}).filter(ring => {
    for (let node: Element | null = ring; node; node = node.parentElement) {
      if (getComputedStyle(node).visibility === 'hidden') {
        return false;
      }
    }
    return true;
  });
}

describe('useTableServerPagination', () => {
  it('loads the first page and marks the table busy until it arrives', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);

    expect(requests).toHaveLength(1);
    expect(requests[0].request.page).toBe(1);
    expect(requests[0].request.pageSize).toBe(2);
    expect(requests[0].request.signal.aborted).toBe(false);
    const table = screen.getByRole('table', {name: 'Orders'});
    expect(table).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('No data')).not.toBeInTheDocument();

    await settle(requests[0], page(['Ada', 'Ben'], 5));

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(table).not.toHaveAttribute('aria-busy');
    expect(status()).toBe('page 1 of 5 rows');
    const navigation = screen.getByRole('navigation', {name: 'Order pages'});
    expect(
      within(navigation).getByRole('button', {name: 'Go to page 3'}),
    ).toBeInTheDocument();
  });

  it('renders a busy table without the empty state on the server', () => {
    const {loadPage} = createLoader();
    const html = renderToString(<Fixture loadPage={loadPage} />);

    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('No data');
    expect(loadPage).not.toHaveBeenCalled();
  });

  it('requests the page a person picks and keeps the shown rows meanwhile', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 5));

    goToPage(3);

    expect(requests[1].request.page).toBe(3);
    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1 of 5 rows, loading');
    await settle(requests[1], page(['Eve'], 5));
    expect(names()).toEqual(['Eve']);
    expect(status()).toBe('page 3 of 5 rows');
  });

  it('ignores page changes while a page loads', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 5));

    goToPage(3);
    goToPage(2);

    expect(requests).toHaveLength(2);
    expect(requests[1].request.page).toBe(3);
    await settle(requests[1], page(['Eve'], 5));
    expect(names()).toEqual(['Eve']);
    expect(status()).toBe('page 3 of 5 rows');
  });

  it('dims the shown rows and disables the controls while a page loads', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 5));
    const next = screen.getByRole('button', {name: 'Go to next page'});

    goToPage(2);

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(bodyRows().every(row => row.hasAttribute('inert'))).toBe(true);
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(shownSpinners()).toHaveLength(1);

    await settle(requests[1], page(['Cy', 'Di'], 5));

    expect(bodyRows().some(row => row.hasAttribute('inert'))).toBe(false);
    expect(next).not.toHaveAttribute('aria-disabled', 'true');
    expect(shownSpinners()).toHaveLength(0);
  });

  it('announces the page that loads, once per load', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    expect(announce).toHaveBeenCalledWith('Loading page 1', 'polite');
    await settle(requests[0], page(['Ada', 'Ben'], 5));
    announce.mockClear();

    goToPage(3);

    expect(
      announce.mock.calls.filter(([message]) => message === 'Loading page 3'),
    ).toEqual([['Loading page 3', 'polite']]);
    await settle(requests[1], page(['Eve'], 5));
  });

  it('shows placeholder rows while the first page loads', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);

    expect(placeholderRows()).toHaveLength(2);

    await settle(requests[0], page(['Ada', 'Ben'], 5));

    expect(placeholderRows()).toHaveLength(0);
  });

  it('moves to the new last page when the total shrinks past the requested page', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 5));

    goToPage(3);
    await settle(requests[1], page([], 3));

    expect(requests[2].request.page).toBe(2);
    expect(requests[2].request.signal).toBe(requests[1].request.signal);
    expect(status()).toBe('page 1 of 5 rows, loading');
    await settle(requests[2], page(['Cy'], 3));
    expect(names()).toEqual(['Cy']);
    expect(status()).toBe('page 2 of 3 rows');
  });

  it('keeps the shown page when a request fails and retries the same page', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 5));

    goToPage(2);
    await act(async () => {
      requests[1].reject(new Error('Network down'));
    });
    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1 of 5 rows, Network down');
    expect(screen.getByRole('table', {name: 'Orders'})).not.toHaveAttribute(
      'aria-busy',
    );

    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    expect(requests[2].request.page).toBe(2);
    await settle(requests[2], page(['Cy', 'Di'], 5));
    expect(status()).toBe('page 2 of 5 rows');
  });

  it('fails a page without a finite row count instead of requesting again', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);

    await settle(requests[0], {
      rows: [{id: 'Ada', name: 'Ada'}],
      totalItems: Number.NaN,
    });

    expect(requests).toHaveLength(1);
    expect(status()).toContain('loadPage returned no row count in totalItems.');
    expect(screen.getByRole('table', {name: 'Orders'})).not.toHaveAttribute(
      'aria-busy',
    );
  });

  it('starts again from the first page when resetKey changes', async () => {
    const {loadPage, requests} = createLoader();
    const {rerender} = render(<Fixture loadPage={loadPage} resetKey="name" />);
    await settle(requests[0], page(['Ada', 'Ben'], 5));
    goToPage(3);

    rerender(<Fixture loadPage={loadPage} resetKey="age" />);

    expect(requests[1].request.signal.aborted).toBe(true);
    expect(requests[2].request.page).toBe(1);
    await act(async () => {
      requests[1].reject(new DOMException('Aborted', 'AbortError'));
    });
    expect(status()).toBe('page 1 of 5 rows, loading');
    await settle(requests[2], page(['Zoe', 'Yan'], 4));
    expect(names()).toEqual(['Zoe', 'Yan']);
    expect(status()).toBe('page 1 of 4 rows');
  });

  it('loads page 1 once, at the new size, when a person picks a page size', async () => {
    const user = userEvent.setup();
    const {loadPage, requests} = createLoader();
    function Sized() {
      const [pageSize, setPageSize] = useState(2);
      const pagination = useTableServerPagination<Row>({
        loadPage,
        pageSize,
        pagination: {pageSizeOptions: [2, 4], onPageSizeChange: setPageSize},
        formatLoadingLabel: number => `Loading page ${number}`,
      });
      return (
        <Table
          data={pagination.data}
          columns={columns}
          idKey="id"
          aria-label="Orders"
          plugins={{pagination: pagination.plugin}}
        />
      );
    }
    render(<Sized />);
    await settle(requests[0], page(['Ada', 'Ben'], 5));

    await user.click(screen.getByRole('combobox', {name: 'Items per page'}));
    await user.click(
      await screen.findByRole('option', {name: '4', hidden: true}),
    );

    expect(requests).toHaveLength(2);
    expect(requests[1].request.pageSize).toBe(4);
    expect(requests[1].request.page).toBe(1);
    await settle(requests[1], page(['Ada', 'Ben', 'Cy', 'Di'], 5));
    expect(names()).toEqual(['Ada', 'Ben', 'Cy', 'Di']);
  });

  it('starts again from the first page when the page size changes', async () => {
    const {loadPage, requests} = createLoader();
    const {rerender} = render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 5));
    goToPage(2);
    await settle(requests[1], page(['Cy', 'Di'], 5));

    rerender(<Fixture loadPage={loadPage} pageSize={3} />);

    expect(requests[2].request.page).toBe(1);
    expect(requests[2].request.pageSize).toBe(3);
  });

  it('uses the latest loader without loading again when only its identity changes', async () => {
    const first = createLoader();
    const second = createLoader();
    const {rerender} = render(<Fixture loadPage={first.loadPage} />);
    await settle(first.requests[0], page(['Ada', 'Ben'], 5));

    rerender(<Fixture loadPage={second.loadPage} />);
    expect(first.loadPage).toHaveBeenCalledTimes(1);
    expect(second.loadPage).not.toHaveBeenCalled();

    goToPage(2);
    expect(first.loadPage).toHaveBeenCalledTimes(1);
    expect(second.requests[0].request.page).toBe(2);
    await settle(second.requests[0], page(['Cy', 'Di'], 5));
    expect(names()).toEqual(['Cy', 'Di']);
  });

  it('aborts the request in flight on unmount and ignores its result', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const {loadPage, requests} = createLoader();
    const {unmount} = render(<Fixture loadPage={loadPage} />);

    unmount();

    expect(requests[0].request.signal.aborted).toBe(true);
    await act(async () => {
      requests[0].resolve(page(['Ada'], 1));
    });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('keeps one live request when StrictMode runs effects twice', async () => {
    const {loadPage, requests} = createLoader();
    render(
      <StrictMode>
        <Fixture loadPage={loadPage} />
      </StrictMode>,
    );

    const live = requests.filter(({request}) => !request.signal.aborted);
    expect(live).toHaveLength(1);
    await settle(live[0], page(['Ada', 'Ben'], 2));
    expect(names()).toEqual(['Ada', 'Ben']);
  });
});
