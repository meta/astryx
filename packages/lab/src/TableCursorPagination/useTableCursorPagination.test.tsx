// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode, useState} from 'react';
import {renderToString} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {
  useTableCursorPagination,
  type TableCursorPage,
  type TableCursorPageRequest,
} from './useTableCursorPagination';

const {announce} = vi.hoisted(() => ({announce: vi.fn()}));
vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<object>()),
  useAnnounce: () => announce,
}));

type Row = {id: string; name: string};
type Request = {
  request: TableCursorPageRequest<string>;
  resolve: (page: TableCursorPage<Row, string>) => void;
  reject: (reason: unknown) => void;
};

const columns: TableColumn<Row>[] = [{key: 'name', header: 'Name'}];

function createLoader() {
  const requests: Request[] = [];
  const loadPage = vi.fn(
    (request: TableCursorPageRequest<string>) =>
      new Promise<TableCursorPage<Row, string>>((resolve, reject) => {
        requests.push({request, resolve, reject});
      }),
  );
  return {loadPage, requests};
}

function page(
  names: string[],
  nextCursor: string | null,
): TableCursorPage<Row, string> {
  return {rows: names.map(name => ({id: name, name})), nextCursor};
}

function Fixture({
  loadPage,
  resetKey,
  pageSize = 2,
}: {
  loadPage: (
    request: TableCursorPageRequest<string>,
  ) => Promise<TableCursorPage<Row, string>>;
  resetKey?: unknown;
  pageSize?: number;
}) {
  const pagination = useTableCursorPagination<Row, string>({
    loadPage,
    resetKey,
    pageSize,
    pagination: {label: 'Order pages'},
    formatLoadingLabel: number => `Loading page ${number}`,
  });
  return (
    <>
      <p data-testid="status">
        {`page ${pagination.page}`}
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

async function settle(request: Request, result: TableCursorPage<Row, string>) {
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

function navigation() {
  return screen.queryByRole('navigation', {name: 'Order pages'});
}

// Pagination finishes its page change after the click, so the click runs in
// an async act.
async function clickNext() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', {name: 'Go to next page'}));
  });
}

async function clickPrevious() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', {name: 'Go to previous page'}));
  });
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

describe('useTableCursorPagination', () => {
  it('loads the first page from a null cursor and marks the table busy', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);

    expect(requests).toHaveLength(1);
    expect(requests[0].request.cursor).toBeNull();
    expect(requests[0].request.pageSize).toBe(2);
    expect(requests[0].request.signal.aborted).toBe(false);
    const table = screen.getByRole('table', {name: 'Orders'});
    expect(table).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('No data')).not.toBeInTheDocument();
    expect(status()).toBe('page 1, loading');

    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(table).not.toHaveAttribute('aria-busy');
    expect(status()).toBe('page 1');
  });

  it('renders a busy table without the empty state on the server', () => {
    const {loadPage} = createLoader();
    const html = renderToString(<Fixture loadPage={loadPage} />);

    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('No data');
    expect(loadPage).not.toHaveBeenCalled();
  });

  it('moves forward with the next cursor and back with the stored cursor', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));

    await clickNext();
    expect(requests[1].request.cursor).toBe('c2');
    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1, loading');
    await settle(requests[1], page(['Cy', 'Di'], 'c3'));
    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2');

    await clickPrevious();
    expect(requests[2].request.cursor).toBeNull();
    await settle(requests[2], page(['Ada', 'Ben'], 'c2'));
    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1');
  });

  it('shows no controls when the first page is the last page', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada'], null));

    expect(names()).toEqual(['Ada']);
    expect(navigation()).not.toBeInTheDocument();
  });

  it('offers no page past page 1 while a reset reloads a known page list', async () => {
    const {loadPage, requests} = createLoader();
    const {rerender} = render(<Fixture loadPage={loadPage} resetKey="name" />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));
    await clickNext();
    await settle(requests[1], page(['Cy'], null));
    expect(
      within(navigation()!).getByRole('button', {name: 'Go to page 2'}),
    ).toBeInTheDocument();

    rerender(<Fixture loadPage={loadPage} resetKey="age" />);
    await act(async () => {});

    expect(
      within(navigation()!).queryByRole('button', {name: 'Go to page 2'}),
    ).not.toBeInTheDocument();
  });

  it('shows no controls while a one-page result loads again after a reset', async () => {
    const {loadPage, requests} = createLoader();
    const {rerender} = render(<Fixture loadPage={loadPage} resetKey="name" />);
    await settle(requests[0], page(['Ada'], null));

    rerender(<Fixture loadPage={loadPage} resetKey="age" />);

    expect(status()).toBe('page 1, loading');
    expect(navigation()).not.toBeInTheDocument();
    await settle(requests[1], page(['Zoe', 'Yan'], 'z2'));
    expect(navigation()).toBeInTheDocument();
  });

  it('offers every visited page after the last page loads', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));
    expect(
      within(navigation()!).queryByRole('button', {name: 'Go to page 2'}),
    ).not.toBeInTheDocument();
    await clickNext();
    await settle(requests[1], page(['Cy', 'Di'], 'c3'));
    await clickNext();
    await settle(requests[2], page(['Eve'], null));
    expect(status()).toBe('page 3');

    fireEvent.click(
      within(navigation()!).getByRole('button', {name: 'Go to page 2'}),
    );
    expect(requests[3].request.cursor).toBe('c2');
    await settle(requests[3], page(['Cy', 'Di'], 'c3'));
    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2');
  });

  it('forgets later pages when a page returns a different next cursor', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));
    await clickNext();
    await settle(requests[1], page(['Cy'], null));
    expect(
      within(navigation()!).getByRole('button', {name: 'Go to page 2'}),
    ).toBeInTheDocument();

    await clickPrevious();
    await settle(requests[2], page(['Ada', 'Bo'], 'c2b'));

    expect(
      within(navigation()!).queryByRole('button', {name: 'Go to page 2'}),
    ).not.toBeInTheDocument();
    await clickNext();
    expect(requests[3].request.cursor).toBe('c2b');
  });

  it('ignores page changes while a page loads', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));
    await clickNext();
    await settle(requests[1], page(['Cy', 'Di'], 'c3'));

    await clickNext();
    await clickPrevious();
    await clickNext();

    expect(requests).toHaveLength(3);
    expect(requests[2].request.cursor).toBe('c3');
    await settle(requests[2], page(['Eve'], null));
    expect(names()).toEqual(['Eve']);
    expect(status()).toBe('page 3');
  });

  it('dims the shown rows and disables the controls while the next page loads', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));
    const next = screen.getByRole('button', {name: 'Go to next page'});
    expect(next).not.toHaveAttribute('aria-disabled', 'true');

    await clickNext();

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(bodyRows().every(row => row.hasAttribute('inert'))).toBe(true);
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(shownSpinners()).toHaveLength(1);

    await settle(requests[1], page(['Cy', 'Di'], 'c3'));

    expect(bodyRows().some(row => row.hasAttribute('inert'))).toBe(false);
    expect(next).not.toHaveAttribute('aria-disabled', 'true');
    expect(shownSpinners()).toHaveLength(0);
  });

  it('announces the page that loads, once per load', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    expect(announce).toHaveBeenCalledWith('Loading page 1', 'polite');
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));
    announce.mockClear();

    await clickNext();

    expect(
      announce.mock.calls.filter(([message]) => message === 'Loading page 2'),
    ).toEqual([['Loading page 2', 'polite']]);
    await settle(requests[1], page(['Cy', 'Di'], 'c3'));
  });

  it('shows placeholder rows while the first page loads', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);

    expect(placeholderRows()).toHaveLength(2);

    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));

    expect(placeholderRows()).toHaveLength(0);
  });

  it('keeps the current page when a request fails and retries the same cursor', async () => {
    const {loadPage, requests} = createLoader();
    render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));

    await clickNext();
    await act(async () => {
      requests[1].reject(new Error('Network down'));
    });
    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1, Network down');
    expect(screen.getByRole('table', {name: 'Orders'})).not.toHaveAttribute(
      'aria-busy',
    );

    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    expect(requests[2].request.cursor).toBe('c2');
    expect(status()).toBe('page 1, loading');
    await settle(requests[2], page(['Cy', 'Di'], null));
    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2');
  });

  it('keeps the current page when the loader throws before it returns a promise', async () => {
    const {loadPage, requests} = createLoader();
    let isBroken = false;
    const load = (request: TableCursorPageRequest<string>) => {
      if (isBroken) {
        throw new Error('Bad cursor');
      }
      return loadPage(request);
    };
    render(<Fixture loadPage={load} />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));

    isBroken = true;
    await clickNext();
    await act(async () => {});

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1, Bad cursor');
    expect(screen.getByRole('table', {name: 'Orders'})).not.toHaveAttribute(
      'aria-busy',
    );
  });

  it('reports a rejection that is not an Error as the cause of one', async () => {
    let failure: Error | null = null;
    function Probe({
      loadPage,
    }: {
      loadPage: () => Promise<TableCursorPage<Row, string>>;
    }) {
      const pagination = useTableCursorPagination<Row, string>({
        loadPage,
        formatLoadingLabel: number => `Loading page ${number}`,
      });
      failure = pagination.error;
      return null;
    }
    render(<Probe loadPage={() => Promise.reject('offline')} />);
    await act(async () => {});

    expect(failure).toBeInstanceOf(Error);
    expect(failure!.cause).toBe('offline');
  });

  it('starts again from the first page when resetKey changes', async () => {
    const {loadPage, requests} = createLoader();
    const {rerender} = render(<Fixture loadPage={loadPage} resetKey="name" />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));
    await clickNext();
    await settle(requests[1], page(['Cy', 'Di'], 'c3'));
    await clickNext();

    rerender(<Fixture loadPage={loadPage} resetKey="age" />);

    expect(
      screen.getByRole('button', {name: 'Go to next page'}),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(requests[2].request.signal.aborted).toBe(true);
    expect(requests[3].request.cursor).toBeNull();
    await act(async () => {
      requests[2].reject(new DOMException('Aborted', 'AbortError'));
    });
    expect(status()).toBe('page 2, loading');
    expect(
      screen.getByRole('button', {name: 'Go to previous page'}),
    ).toHaveAttribute('aria-disabled', 'true');
    await settle(requests[3], page(['Zoe', 'Yan'], 'z2'));
    expect(names()).toEqual(['Zoe', 'Yan']);
    expect(status()).toBe('page 1');
    await clickNext();
    expect(requests[4].request.cursor).toBe('z2');
  });

  it('keeps the displayed page through a failed reset until page 1 succeeds', async () => {
    const {loadPage, requests} = createLoader();
    const {rerender} = render(<Fixture loadPage={loadPage} resetKey="name" />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));
    await clickNext();
    await settle(requests[1], page(['Cy', 'Di'], null));

    rerender(<Fixture loadPage={loadPage} resetKey="age" />);
    expect(requests[2].request.cursor).toBeNull();
    await act(async () => {
      requests[2].reject(new Error('Reset failed'));
    });

    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2, Reset failed');
    expect(
      screen.getByRole('button', {name: 'Go to previous page'}),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('button', {name: 'Go to next page'}),
    ).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    expect(requests[3].request.cursor).toBeNull();
    await settle(requests[3], page(['Zoe', 'Yan'], 'z2'));
    expect(names()).toEqual(['Zoe', 'Yan']);
    expect(status()).toBe('page 1');
    expect(
      screen.getByRole('button', {name: 'Go to next page'}),
    ).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('loads page 1 once, at the new size, when a person picks a page size', async () => {
    const user = userEvent.setup();
    const {loadPage, requests} = createLoader();
    function Sized() {
      const [pageSize, setPageSize] = useState(2);
      const pagination = useTableCursorPagination<Row, string>({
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
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));

    await user.click(screen.getByRole('combobox', {name: 'Items per page'}));
    await user.click(
      await screen.findByRole('option', {name: '4', hidden: true}),
    );

    expect(requests).toHaveLength(2);
    expect(requests[1].request.pageSize).toBe(4);
    expect(requests[1].request.cursor).toBeNull();
    await settle(requests[1], page(['Ada', 'Ben', 'Cy', 'Di'], 'c5'));
    expect(names()).toEqual(['Ada', 'Ben', 'Cy', 'Di']);
  });

  it('starts again from the first page when the page size changes', async () => {
    const {loadPage, requests} = createLoader();
    const {rerender} = render(<Fixture loadPage={loadPage} />);
    await settle(requests[0], page(['Ada', 'Ben'], 'c2'));

    rerender(<Fixture loadPage={loadPage} pageSize={3} />);

    expect(requests[1].request.cursor).toBeNull();
    expect(requests[1].request.pageSize).toBe(3);
  });

  it('uses the latest loader without loading again when only its identity changes', async () => {
    const first = createLoader();
    const second = createLoader();
    const {rerender} = render(<Fixture loadPage={first.loadPage} />);
    await settle(first.requests[0], page(['Ada', 'Ben'], 'c2'));

    rerender(<Fixture loadPage={second.loadPage} />);
    expect(first.loadPage).toHaveBeenCalledTimes(1);
    expect(second.loadPage).not.toHaveBeenCalled();

    await clickNext();
    expect(first.loadPage).toHaveBeenCalledTimes(1);
    expect(second.requests[0].request.cursor).toBe('c2');
  });

  it('aborts the request in flight on unmount and ignores its result', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const {loadPage, requests} = createLoader();
    const {unmount} = render(<Fixture loadPage={loadPage} />);

    unmount();

    expect(requests[0].request.signal.aborted).toBe(true);
    await act(async () => {
      requests[0].resolve(page(['Ada'], null));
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
    await settle(live[0], page(['Ada', 'Ben'], 'c2'));
    expect(names()).toEqual(['Ada', 'Ben']);
  });
});
