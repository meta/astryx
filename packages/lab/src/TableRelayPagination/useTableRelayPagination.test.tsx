// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {renderToString} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {
  useTableRelayPagination,
  type TableRelayConnection,
} from './useTableRelayPagination';

const {announce} = vi.hoisted(() => ({announce: vi.fn()}));
vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<object>()),
  useAnnounce: () => announce,
}));

type Row = {id: string; name: string};

const columns: TableColumn<Row>[] = [{key: 'name', header: 'Name'}];
const everyone = ['Ada', 'Ben', 'Cy', 'Di', 'Eve'];

function connection(
  count: number,
  hasNextPage = count < everyone.length,
): TableRelayConnection<Row> {
  return {
    edges: everyone.slice(0, count).map(name => ({node: {id: name, name}})),
    pageInfo: {hasNextPage},
  };
}

function createLoader() {
  const calls: Array<{
    count: number;
    resolve: () => void;
    reject: (reason: unknown) => void;
  }> = [];
  const loadNext = vi.fn(
    (count: number) =>
      new Promise<void>((resolve, reject) => {
        calls.push({count, resolve, reject});
      }),
  );
  return {loadNext, calls};
}

function Fixture({
  value,
  loadNext,
  resetKey,
  pageSize = 2,
  isLoadingNext,
  variant,
}: {
  value: TableRelayConnection<Row> | null;
  loadNext: (count: number) => Promise<void>;
  resetKey?: unknown;
  pageSize?: number;
  isLoadingNext?: boolean;
  variant?: 'pages' | 'compact' | 'dots' | 'count';
}) {
  const pagination = useTableRelayPagination<Row>({
    connection: value,
    loadNext,
    isLoadingNext,
    resetKey,
    pageSize,
    pagination: {label: 'Person pages', ...(variant ? {variant} : {})},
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
        aria-label="People"
        plugins={{pagination: pagination.plugin}}
      />
    </>
  );
}

function names() {
  const table = screen.getByRole('table', {name: 'People'});
  return within(table)
    .queryAllByRole('cell')
    .map(cell => cell.textContent);
}

function status() {
  return screen.getByTestId('status').textContent;
}

function navigation() {
  return screen.queryByRole('navigation', {name: 'Person pages'});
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

function table() {
  return screen.getByRole('table', {name: 'People'});
}

function bodyRows() {
  return within(table())
    .getAllByRole('row')
    .filter(row => row.closest('tbody') != null);
}

// The placeholder rows render right after the table, in its scroll wrapper.
function placeholderRows() {
  const after = table().nextElementSibling;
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

describe('useTableRelayPagination', () => {
  it('shows the first page of the loaded edges without a request', () => {
    const {loadNext} = createLoader();
    render(<Fixture value={connection(4)} loadNext={loadNext} />);

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1');
    expect(table()).not.toHaveAttribute('aria-busy');
    expect(loadNext).not.toHaveBeenCalled();
  });

  it('moves through edges that are already loaded without a request', async () => {
    const {loadNext} = createLoader();
    render(<Fixture value={connection(4)} loadNext={loadNext} />);

    await clickNext();

    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2');
    expect(loadNext).not.toHaveBeenCalled();
  });

  it('asks for the missing edges and shows the page when the connection grows', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();

    await clickNext();

    expect(calls.map(call => call.count)).toEqual([2]);
    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2, loading');
    expect(table()).toHaveAttribute('aria-busy', 'true');

    rerender(<Fixture value={connection(5)} loadNext={loadNext} />);
    expect(names()).toEqual(['Eve']);
    expect(status()).toBe('page 3');
    expect(table()).not.toHaveAttribute('aria-busy');
    await act(async () => {
      calls[0].resolve();
    });
    expect(status()).toBe('page 3');
    expect(loadNext).toHaveBeenCalledTimes(1);
  });

  it('dims the shown rows and disables the controls while edges load', async () => {
    const {loadNext} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    const next = screen.getByRole('button', {name: 'Go to next page'});

    await clickNext();

    expect(names()).toEqual(['Cy', 'Di']);
    expect(bodyRows().every(row => row.hasAttribute('inert'))).toBe(true);
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(shownSpinners()).toHaveLength(1);

    rerender(<Fixture value={connection(5)} loadNext={loadNext} />);

    expect(bodyRows().some(row => row.hasAttribute('inert'))).toBe(false);
    expect(shownSpinners()).toHaveLength(0);
  });

  it('announces the page that loads, once per load', async () => {
    const {loadNext} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    announce.mockClear();

    await clickNext();
    rerender(<Fixture value={connection(4)} loadNext={loadNext} />);

    expect(
      announce.mock.calls.filter(([message]) => message === 'Loading page 3'),
    ).toEqual([['Loading page 3', 'polite']]);
  });

  it('shows placeholder rows while the first edges load', () => {
    const {loadNext} = createLoader();
    const {rerender} = render(
      <Fixture
        value={{edges: [], pageInfo: {hasNextPage: true}}}
        loadNext={loadNext}
      />,
    );

    expect(placeholderRows()).toHaveLength(2);

    rerender(<Fixture value={connection(2)} loadNext={loadNext} />);

    expect(placeholderRows()).toHaveLength(0);
  });

  it('asks for the missing edges once, at the new size, when a person picks a page size', async () => {
    const user = userEvent.setup();
    const {loadNext, calls} = createLoader();
    function Sized() {
      const [pageSize, setPageSize] = useState(2);
      const pagination = useTableRelayPagination<Row>({
        connection: connection(1),
        loadNext,
        pageSize,
        pagination: {pageSizeOptions: [2, 4], onPageSizeChange: setPageSize},
        formatLoadingLabel: number => `Loading page ${number}`,
      });
      return (
        <Table
          data={pagination.data}
          columns={columns}
          idKey="id"
          aria-label="People"
          plugins={{pagination: pagination.plugin}}
        />
      );
    }
    render(<Sized />);
    expect(calls.map(call => call.count)).toEqual([1]);
    await act(async () => calls[0].resolve());

    await user.click(screen.getByRole('combobox', {name: 'Items per page'}));
    await user.click(
      await screen.findByRole('option', {name: '4', hidden: true}),
    );

    expect(calls.map(call => call.count)).toEqual([1, 3]);
  });

  it('asks for the next page inside the click, before the update commits', async () => {
    const {loadNext} = createLoader();
    render(<Fixture value={connection(3)} loadNext={loadNext} />);
    const next = screen.getByRole('button', {name: 'Go to next page'});

    await act(async () => {
      next.click();
      expect(loadNext).toHaveBeenCalledExactlyOnceWith(1);
      expect(status()).toBe('page 1');
    });
    expect(status()).toBe('page 1, loading');
    expect(names()).toEqual(['Ada', 'Ben']);
    expect(loadNext).toHaveBeenCalledTimes(1);
  });

  it('retries inside the click, before the update commits', async () => {
    const {loadNext, calls} = createLoader();
    render(<Fixture value={connection(3)} loadNext={loadNext} />);
    await clickNext();
    await act(async () => calls[0].reject(new Error('Network down')));
    expect(status()).toBe('page 1, Network down');
    const retry = screen.getByRole('button', {name: 'Retry'});

    await act(async () => {
      retry.click();
      expect(calls.map(call => call.count)).toEqual([1, 1]);
      expect(status()).toBe('page 1, Network down');
    });
    expect(status()).toBe('page 1, loading');
    expect(loadNext).toHaveBeenCalledTimes(2);
  });

  it('asks only for the edges that the next page still lacks', async () => {
    const {loadNext, calls} = createLoader();
    render(<Fixture value={connection(3)} loadNext={loadNext} />);

    await clickNext();

    expect(calls.map(call => call.count)).toEqual([1]);
    expect(names()).toEqual(['Ada', 'Ben']);
  });

  it('keeps the shown page until the edges arrive, even when the request settles first', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    await clickNext();

    await act(async () => {
      calls[0].resolve();
    });
    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2');
    expect(loadNext).toHaveBeenCalledTimes(1);

    rerender(<Fixture value={connection(5)} loadNext={loadNext} />);
    expect(names()).toEqual(['Eve']);
    expect(status()).toBe('page 3');
  });

  it('does not request again for a new loader until the edge count changes', async () => {
    const {loadNext, calls} = createLoader();
    const {loadNext: replacement} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(2)} loadNext={loadNext} />,
    );
    await clickNext();
    expect(loadNext).toHaveBeenCalledExactlyOnceWith(2);

    rerender(<Fixture value={connection(2)} loadNext={replacement} />);
    expect(replacement).not.toHaveBeenCalled();
    await act(async () => calls[0].resolve());
    expect(replacement).not.toHaveBeenCalled();
    expect(status()).toBe('page 1');

    rerender(<Fixture value={connection(3)} loadNext={replacement} />);
    expect(replacement).toHaveBeenCalledExactlyOnceWith(1);
    expect(status()).toBe('page 1, loading');
  });

  it('allows an explicit retry when a settled request publishes no new edges', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    await clickNext();
    await act(async () => {
      calls[0].resolve();
    });

    expect(status()).toBe('page 2');
    expect(names()).toEqual(['Cy', 'Di']);
    expect(loadNext).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    expect(calls.map(call => call.count)).toEqual([2, 2]);
    rerender(<Fixture value={connection(5)} loadNext={loadNext} />);
    await act(async () => {
      calls[1].resolve();
    });
    expect(status()).toBe('page 3');
    expect(names()).toEqual(['Eve']);
    expect(loadNext).toHaveBeenCalledTimes(2);
  });

  it('ignores Previous and Next while edges load', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    await clickNext();
    await act(async () => {});

    await clickPrevious();
    await clickNext();
    await clickNext();

    expect(loadNext).toHaveBeenCalledTimes(1);
    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2, loading');
    await act(async () => {
      calls[0].resolve();
    });
    expect(loadNext).toHaveBeenCalledTimes(1);
    expect(status()).toBe('page 2');

    rerender(<Fixture value={connection(5)} loadNext={loadNext} />);
    expect(names()).toEqual(['Eve']);
    expect(status()).toBe('page 3');
    expect(loadNext).toHaveBeenCalledTimes(1);
  });

  it('starts no second loadNext when retry is pressed during a load', async () => {
    const {loadNext, calls} = createLoader();
    render(<Fixture value={connection(4)} loadNext={loadNext} />);
    await clickNext();
    await clickNext();

    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    await act(async () => {
      calls[0].resolve();
    });

    expect(loadNext).toHaveBeenCalledTimes(1);
  });

  it('asks for the missing edges of a page that the loaded edges do not fill', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(3)} loadNext={loadNext} />,
    );
    expect(loadNext).not.toHaveBeenCalled();

    rerender(
      <Fixture value={connection(3)} loadNext={loadNext} pageSize={4} />,
    );

    expect(calls.map(call => call.count)).toEqual([1]);
    expect(names()).toEqual(['Ada', 'Ben', 'Cy']);
    expect(status()).toBe('page 1, loading');
    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} pageSize={4} />,
    );
    expect(names()).toEqual(['Ada', 'Ben', 'Cy', 'Di']);
  });

  it('asks for the missing edges when a refetch shortens the connection under the shown page', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();

    rerender(<Fixture value={connection(2, true)} loadNext={loadNext} />);

    expect(calls.map(call => call.count)).toEqual([2]);
    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1, loading');
    expect(table()).toHaveAttribute('aria-busy', 'true');
    rerender(<Fixture value={connection(4)} loadNext={loadNext} />);
    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2');
  });

  it('asks again when the edges that a call brings hold only null nodes', async () => {
    const {loadNext, calls} = createLoader();
    // Relay leaves an edge with a null node for a record it cannot read.
    const edges = (
      ...names: Array<string | null>
    ): TableRelayConnection<Row> => ({
      edges: names.map(name => ({
        node: name == null ? null : {id: name, name},
      })),
      pageInfo: {hasNextPage: true},
    });
    const {rerender} = render(
      <Fixture value={edges('Ada', 'Ben', 'Cy')} loadNext={loadNext} />,
    );

    await clickNext();
    expect(calls.map(call => call.count)).toEqual([1]);

    rerender(
      <Fixture value={edges('Ada', 'Ben', 'Cy', null)} loadNext={loadNext} />,
    );
    await act(async () => {
      calls[0].resolve();
    });

    // Page 2 still lacks a row, so the hook asks for it again.
    expect(calls.map(call => call.count)).toEqual([1, 1]);
    expect(status()).toBe('page 1, loading');

    rerender(
      <Fixture
        value={edges('Ada', 'Ben', 'Cy', null, 'Di')}
        loadNext={loadNext}
      />,
    );
    await act(async () => {
      calls[1].resolve();
    });

    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2');
  });

  it('counts edges, not nodes, for a call in flight when a null edge is already loaded', async () => {
    const {loadNext, calls} = createLoader();
    const value: TableRelayConnection<Row> = {
      edges: ['Ada', 'Ben', null, 'Cy'].map(name => ({
        node: name == null ? null : {id: name, name},
      })),
      pageInfo: {hasNextPage: true},
    };
    const {rerender} = render(<Fixture value={value} loadNext={loadNext} />);

    await clickNext();
    rerender(<Fixture value={{...value}} loadNext={loadNext} />);

    // The same four edges do not drop the call.
    expect(calls.map(call => call.count)).toEqual([1]);

    await act(async () => {
      calls[0].resolve();
    });

    // The call settled before its edge arrived: no second call, not busy.
    expect(calls.map(call => call.count)).toEqual([1]);
    expect(status()).toBe('page 1');

    rerender(
      <Fixture
        value={{
          ...value,
          edges: [...(value.edges ?? []), {node: {id: 'Di', name: 'Di'}}],
        }}
        loadNext={loadNext}
      />,
    );

    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2');
  });

  it('shows the item range in the count variant once the connection has no next page', () => {
    const {loadNext} = createLoader();
    render(
      <Fixture
        value={connection(5, false)}
        loadNext={loadNext}
        variant="count"
      />,
    );

    expect(navigation()).toHaveTextContent(/1\D2\D+5/);
  });

  it('lists every page once the connection has no next page', async () => {
    const {loadNext} = createLoader();
    render(<Fixture value={connection(5, false)} loadNext={loadNext} />);

    await act(async () => {
      fireEvent.click(
        within(navigation()!).getByRole('button', {name: 'Go to page 3'}),
      );
    });

    expect(names()).toEqual(['Eve']);
    expect(loadNext).not.toHaveBeenCalled();
  });

  it('shows no controls when every edge fits on one page', () => {
    const {loadNext} = createLoader();
    render(<Fixture value={connection(2, false)} loadNext={loadNext} />);

    expect(navigation()).not.toBeInTheDocument();
  });

  it('keeps the shown page when loading fails and retries the same count', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    await clickNext();

    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });
    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2, Network down');

    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    expect(calls.map(call => call.count)).toEqual([2, 2]);
    rerender(<Fixture value={connection(5)} loadNext={loadNext} />);
    await act(async () => {
      calls[1].resolve();
    });
    expect(names()).toEqual(['Eve']);
    expect(status()).toBe('page 3');
  });

  it('moves to the last page when the connection shrinks and has no next page', async () => {
    const {loadNext} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(5, false)} loadNext={loadNext} />,
    );
    await act(async () => {
      fireEvent.click(
        within(navigation()!).getByRole('button', {name: 'Go to page 3'}),
      );
    });

    rerender(<Fixture value={connection(3, false)} loadNext={loadNext} />);

    expect(names()).toEqual(['Cy']);
    expect(status()).toBe('page 2');
  });

  it('starts again from the first page and forgets the load in flight when resetKey changes', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="name" />,
    );
    await clickNext();
    await clickNext();

    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="age" />,
    );

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1');
    await act(async () => {});
    await clickNext();
    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });
    expect(status()).toBe('page 2');
  });

  it('returns to the first page when resetKey changes back to an earlier value', async () => {
    const {loadNext} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="name" />,
    );
    await clickNext();

    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="age" />,
    );
    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="name" />,
    );

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1');
  });

  it('shows no old error when resetKey returns to an earlier value after a failure', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="name" />,
    );
    await clickNext();
    await clickNext();
    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });

    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="age" />,
    );
    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="name" />,
    );

    expect(status()).toBe('page 1');
  });

  it('ignores the failure of a call from an earlier scope with the same resetKey', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="name" />,
    );
    await clickNext();
    await clickNext();
    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="age" />,
    );
    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="name" />,
    );

    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });

    expect(status()).toBe('page 1');
  });

  it('shows neither the busy state nor the error of the earlier query after a reset', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="name" />,
    );
    await clickNext();
    await clickNext();
    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });
    expect(status()).toBe('page 2, Network down');

    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} resetKey="age" />,
    );

    expect(status()).toBe('page 1');
    expect(table()).not.toHaveAttribute('aria-busy');
  });

  it('reports a rejection that is not an Error as the cause of one', async () => {
    const {loadNext, calls} = createLoader();
    render(<Fixture value={connection(4)} loadNext={loadNext} />);
    await clickNext();
    await clickNext();

    await act(async () => {
      calls[0].reject('offline');
    });

    expect(status()).toBe('page 2, The request failed.');
  });

  it('reports a loadNext that throws before it returns a promise', async () => {
    const loadNext = vi.fn((): Promise<void> => {
      throw new Error('Client gone');
    });
    render(<Fixture value={connection(4)} loadNext={loadNext} />);
    await clickNext();

    await clickNext();
    await act(async () => {});

    expect(names()).toEqual(['Cy', 'Di']);
    expect(status()).toBe('page 2, Client gone');
    expect(table()).not.toHaveAttribute('aria-busy');
  });

  it('clears the error when a person moves to a loaded page', async () => {
    const {loadNext, calls} = createLoader();
    render(<Fixture value={connection(4)} loadNext={loadNext} />);
    await clickNext();
    await clickNext();
    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });

    await clickPrevious();

    expect(names()).toEqual(['Ada', 'Ben']);
    expect(status()).toBe('page 1');
  });

  it('skips missing edges and renders an empty table before the connection exists', () => {
    const {loadNext} = createLoader();
    const {rerender} = render(<Fixture value={null} loadNext={loadNext} />);
    expect(names()).toEqual(['No data']);

    rerender(
      <Fixture
        value={{
          edges: [null, {node: null}, {}, {node: {id: 'Ada', name: 'Ada'}}],
          pageInfo: {hasNextPage: false},
        }}
        loadNext={loadNext}
      />,
    );
    expect(names()).toEqual(['Ada']);
  });

  it('renders a busy table without the empty state on the server while the first edges load', () => {
    const {loadNext} = createLoader();

    const html = renderToString(
      <Fixture value={connection(0, true)} loadNext={loadNext} />,
    );

    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('No data');
  });

  it('asks for no edges after a failure until a person retries, also when the connection changes', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(3)} loadNext={loadNext} />,
    );
    await clickNext();
    await clickNext();
    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });

    rerender(<Fixture value={connection(2, true)} loadNext={loadNext} />);

    expect(loadNext).toHaveBeenCalledTimes(1);
    expect(status()).toContain('Network down');
  });

  it('starts no call for a new scope while a call from the earlier scope runs', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    await clickNext();

    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} pageSize={5} />,
    );
    expect(loadNext).toHaveBeenCalledTimes(1);
    expect(status()).toBe('page 1, loading');

    rerender(
      <Fixture value={connection(5, false)} loadNext={loadNext} pageSize={5} />,
    );
    await act(async () => {
      calls[0].resolve();
    });
    expect(loadNext).toHaveBeenCalledTimes(1);
    expect(names()).toEqual(['Ada', 'Ben', 'Cy', 'Di', 'Eve']);
  });

  it('reloads the requested page when a refetch brings the edges back to the count of an earlier call', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(2, true)} loadNext={loadNext} />,
    );
    await clickNext();
    rerender(<Fixture value={connection(4)} loadNext={loadNext} />);
    await act(async () => {
      calls[0].resolve();
    });
    expect(status()).toBe('page 2');

    rerender(<Fixture value={connection(2, true)} loadNext={loadNext} />);

    expect(calls.map(call => call.count)).toEqual([2, 2]);
    expect(status()).toBe('page 1, loading');
  });

  it.each([
    {refetch: 'keeps its edge count', initialPageCount: 1},
    {refetch: 'shortens the connection', initialPageCount: 2},
  ])(
    'forgets a dropped call on a new resetKey when the refetch $refetch, and ignores it when it settles late',
    async ({initialPageCount}) => {
      const {loadNext, calls} = createLoader();
      const {rerender} = render(
        <Fixture
          value={connection(initialPageCount * 2, true)}
          loadNext={loadNext}
          resetKey="a"
        />,
      );
      for (let page = 0; page < initialPageCount; page++) {
        await clickNext();
      }
      expect(calls.map(call => call.count)).toEqual([2]);

      rerender(
        <Fixture
          value={connection(2, true)}
          loadNext={loadNext}
          resetKey="b"
        />,
      );
      await act(async () => {});
      expect(status()).toBe('page 1');
      expect(loadNext).toHaveBeenCalledTimes(1);

      await clickNext();
      expect(calls.map(call => call.count)).toEqual([2, 2]);

      await act(async () => {
        calls[0].resolve();
      });

      expect(loadNext).toHaveBeenCalledTimes(2);
      expect(status()).toBe('page 1, loading');
    },
  );

  it('keeps the failure of a call from an earlier page size out of the new scope', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    await clickNext();
    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} pageSize={5} />,
    );

    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });

    expect(calls.map(call => call.count)).toEqual([2, 1]);
    expect(status()).toBe('page 1, loading');
  });

  it('asks again when the client flag reports that a refresh dropped the first call', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture
        value={connection(2, true)}
        loadNext={loadNext}
        isLoadingNext={false}
      />,
    );
    await clickNext();
    rerender(
      <Fixture value={connection(2, true)} loadNext={loadNext} isLoadingNext />,
    );
    expect(status()).toBe('page 1, loading');

    rerender(
      <Fixture
        value={connection(2, true)}
        loadNext={loadNext}
        isLoadingNext={false}
      />,
    );

    expect(calls.map(call => call.count)).toEqual([2, 2]);
    expect(status()).toBe('page 1, loading');
  });

  it('with the client flag, starts no second call across a reset while the client still runs the first', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture
        value={connection(4)}
        loadNext={loadNext}
        resetKey="a"
        isLoadingNext={false}
      />,
    );
    await clickNext();
    await clickNext();
    rerender(
      <Fixture
        value={connection(4)}
        loadNext={loadNext}
        resetKey="a"
        isLoadingNext
      />,
    );

    rerender(
      <Fixture
        value={connection(2, true)}
        loadNext={loadNext}
        resetKey="b"
        isLoadingNext
      />,
    );
    await act(async () => {});
    await clickNext();
    expect(loadNext).toHaveBeenCalledTimes(1);

    rerender(
      <Fixture
        value={connection(2, true)}
        loadNext={loadNext}
        resetKey="b"
        isLoadingNext={false}
      />,
    );
    expect(calls.map(call => call.count)).toEqual([2, 2]);
  });

  it('with the client flag, keeps a call whose connection gets shorter while the client runs it', async () => {
    const {loadNext} = createLoader();
    const {rerender} = render(
      <Fixture
        value={connection(4)}
        loadNext={loadNext}
        isLoadingNext={false}
      />,
    );
    await clickNext();
    await clickNext();
    rerender(
      <Fixture value={connection(4)} loadNext={loadNext} isLoadingNext />,
    );

    rerender(
      <Fixture value={connection(3, true)} loadNext={loadNext} isLoadingNext />,
    );

    expect(loadNext).toHaveBeenCalledTimes(1);
  });

  it('ignores the late failure of a call that a shorter connection made the hook forget', async () => {
    const {loadNext, calls} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(4)} loadNext={loadNext} />,
    );
    await clickNext();
    await clickNext();
    rerender(<Fixture value={connection(2, true)} loadNext={loadNext} />);
    expect(calls.map(call => call.count)).toEqual([2, 4]);

    await act(async () => {
      calls[0].reject(new Error('Network down'));
    });

    expect(status()).toBe('page 1, loading');
    rerender(<Fixture value={connection(5, false)} loadNext={loadNext} />);
    await act(async () => {
      calls[1].resolve();
    });
    expect(status()).toBe('page 3');
  });

  it('with the client flag, starts no call while the client already runs one', () => {
    const {loadNext} = createLoader();
    const {rerender} = render(
      <Fixture value={connection(1, true)} loadNext={loadNext} isLoadingNext />,
    );

    expect(loadNext).not.toHaveBeenCalled();
    expect(status()).toBe('page 1, loading');
    rerender(
      <Fixture
        value={connection(1, true)}
        loadNext={loadNext}
        isLoadingNext={false}
      />,
    );
    expect(loadNext).toHaveBeenCalledTimes(1);
  });
});
