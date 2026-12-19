// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableLoadingState.test.tsx
 * @input Uses vitest, @testing-library/react, Table, useTableLoadingState
 * @output Placeholder rows, busy state, announcement and row rendering tests
 * @position Testing; validates useTableLoadingState.ts and its Table fallback
 */

import {StrictMode, useEffect, useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {act, cleanup, render, screen} from '@testing-library/react';
import {renderToString} from 'react-dom/server';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {__resetLiveRegionsForTest} from '../../../hooks/useAnnounce';
import {Table} from '../../Table';
import type {TableColumn} from '../../types';
import {useTableInfiniteScroll} from '../infiniteScroll/useTableInfiniteScroll';
import {useTableLoadingState} from './useTableLoadingState';

interface Item extends Record<string, unknown> {
  id: string;
  name: string;
  status: string;
}
const columns: TableColumn<Item>[] = [
  {key: 'name', header: 'Name'},
  {key: 'status', header: 'Status', align: 'end'},
];
const rows: Item[] = [
  {id: 'a', name: 'Alpha', status: 'Ready'},
  {id: 'b', name: 'Beta', status: 'Ready'},
];

function Fixture({
  data,
  isLoading,
  placeholderRowCount,
  emptyState,
  tableColumns = columns,
  'aria-busy': ariaBusy,
}: {
  data?: Item[];
  isLoading: boolean;
  placeholderRowCount?: number;
  emptyState?: React.ReactNode;
  tableColumns?: TableColumn<Item>[];
  'aria-busy'?: React.AriaAttributes['aria-busy'];
}) {
  const loading = useTableLoadingState<Item>({isLoading, placeholderRowCount});
  return (
    <Table<Item>
      aria-label="Products"
      {...(ariaBusy !== undefined && {'aria-busy': ariaBusy})}
      data={data}
      columns={tableColumns}
      idKey="id"
      emptyState={emptyState}
      plugins={{loading}}
    />
  );
}

function bodyRows(container: HTMLElement): HTMLTableRowElement[] {
  return Array.from(container.querySelectorAll('tbody > tr'));
}

function politeText(): string {
  return (
    document.querySelector('[data-astryx-live-region="polite"]')?.textContent ??
    ''
  );
}

afterEach(() => {
  cleanup();
  __resetLiveRegionsForTest();
  vi.restoreAllMocks();
});

describe('useTableLoadingState placeholder rows', () => {
  it('shows five hidden placeholder rows under the header while the first rows load', () => {
    const {container} = render(<Fixture data={[]} isLoading />);
    const placeholders = bodyRows(container);
    expect(placeholders).toHaveLength(5);
    for (const row of placeholders) {
      expect(row.getAttribute('aria-hidden')).toBe('true');
      expect(row.querySelectorAll('td')).toHaveLength(2);
      expect(row.hasAttribute('aria-rowindex')).toBe(false);
    }
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.queryByText('No data')).toBeNull();
    // The line follows its column's alignment through its own style: in the
    // end-aligned column it moves to the end, and no cell carries an inline
    // style.
    const [startCell, endCell] = placeholders[0].querySelectorAll('td');
    const lineStyle = (cell: Element) =>
      getComputedStyle(cell.firstElementChild as HTMLElement);
    expect(lineStyle(endCell).marginInlineStart).toBe('auto');
    expect(lineStyle(startCell).marginInlineStart).not.toBe('auto');
    expect(startCell.getAttribute('style')).toBeNull();
    expect(endCell.getAttribute('style')).toBeNull();
  });

  it('owns aria-busy while placeholders fill the body and restores the caller value when idle', () => {
    const view = render(<Fixture data={[]} isLoading aria-busy={false} />);
    const table = screen.getByRole('table', {name: 'Products'});
    expect(bodyRows(view.container)).toHaveLength(5);
    expect(table.getAttribute('aria-busy')).toBe('true');

    view.rerender(<Fixture data={[]} isLoading={false} aria-busy={false} />);
    expect(table.getAttribute('aria-busy')).toBe('false');
    view.rerender(<Fixture data={[]} isLoading={false} aria-busy />);
    expect(table.getAttribute('aria-busy')).toBe('true');
  });

  it('shows placeholder rows when the data is absent', () => {
    const {container} = render(<Fixture isLoading />);
    expect(bodyRows(container)).toHaveLength(5);
  });

  it('takes the place of caller empty content while loading, and gives it back after', () => {
    const view = render(
      <Fixture data={[]} isLoading emptyState={<span>Nothing here</span>} />,
    );
    expect(screen.queryByText('Nothing here')).toBeNull();
    view.rerender(
      <Fixture
        data={[]}
        isLoading={false}
        emptyState={<span>Nothing here</span>}
      />,
    );
    expect(screen.getByText('Nothing here')).toBeTruthy();
    expect(bodyRows(view.container)).toHaveLength(1);
  });

  it('shows the default empty state when loading ends with no rows', () => {
    const view = render(<Fixture data={[]} isLoading />);
    view.rerender(<Fixture data={[]} isLoading={false} />);
    expect(screen.getByText('No data')).toBeTruthy();
  });

  it('keeps existing rows while loading again', () => {
    const {container} = render(<Fixture data={rows} isLoading />);
    const bodies = bodyRows(container);
    expect(bodies).toHaveLength(2);
    expect(bodies[0].textContent).toContain('Alpha');
    expect(bodies[0].hasAttribute('aria-hidden')).toBe(false);
  });

  it('shows placeholderRowCount placeholder rows, and five for a value outside 1 to 50', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const [placeholderRowCount, expected] of [
      [1, 1],
      [50, 50],
      [0, 5],
      [51, 5],
      [2.5, 5],
      [Number.NaN, 5],
    ] as const) {
      const {container} = render(
        <Fixture
          data={[]}
          isLoading
          placeholderRowCount={placeholderRowCount}
        />,
      );
      expect(bodyRows(container)).toHaveLength(expected);
      cleanup();
    }
    expect(
      warn.mock.calls.filter(call =>
        String(call[0]).includes('placeholderRowCount'),
      ),
    ).toHaveLength(4);
  });

  it('renders the same placeholder rows on the server', () => {
    const html = renderToString(<Fixture data={[]} isLoading />);
    const host = document.createElement('div');
    host.innerHTML = html;
    expect(
      host.querySelectorAll('tbody > tr[aria-hidden="true"]'),
    ).toHaveLength(5);
    expect(host.querySelector('table')?.getAttribute('aria-busy')).toBe('true');
  });

  it('does not warn that the plugin has no transforms', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = render(<Fixture data={[]} isLoading />);
    view.rerender(<Fixture data={rows} isLoading={false} />);
    expect(warn).not.toHaveBeenCalled();
  });

  it('does not show placeholder rows for the infinite-scroll loading state', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    function Both() {
      const loading = useTableLoadingState<Item>({isLoading: false});
      const more = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading: true,
        onLoadMore: async () => {},
      });
      return (
        <Table<Item>
          data={[]}
          columns={columns}
          idKey="id"
          plugins={{loading, more}}
        />
      );
    }
    const {container} = render(<Both />);
    expect(
      container.querySelectorAll('tbody > tr[aria-hidden="true"]'),
    ).toHaveLength(0);
    vi.unstubAllGlobals();
  });
});

describe('useTableLoadingState busy state', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('marks the table busy only while loading', () => {
    const view = render(<Fixture data={rows} isLoading />);
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true');
    view.rerender(<Fixture data={rows} isLoading={false} />);
    expect(screen.getByRole('table').hasAttribute('aria-busy')).toBe(false);
  });

  it('stays quiet while the infinite-scroll command is busy', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    function Both({isLoading}: {isLoading: boolean}) {
      const loading = useTableLoadingState<Item>({isLoading});
      const more = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading,
        onLoadMore: async () => {},
      });
      return (
        <Table<Item>
          data={[]}
          columns={columns}
          idKey="id"
          plugins={{loading, more}}
        />
      );
    }
    render(<Both isLoading />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    // The Load more command's own region says it is loading; the shared
    // channel carries no second announcement.
    expect(politeText()).toBe('');
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true');
    vi.unstubAllGlobals();
  });

  it('announces a busy start once while an infinite-scroll load starts and settles during it', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    function Both({isMoreLoading}: {isMoreLoading: boolean}) {
      const loading = useTableLoadingState<Item>({isLoading: true});
      const more = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading: isMoreLoading,
        onLoadMore: async () => {},
      });
      return (
        <Table<Item>
          data={[]}
          columns={columns}
          idKey="id"
          plugins={{loading, more}}
        />
      );
    }
    const view = render(<Both isMoreLoading={false} />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(politeText()).toBe('Loading rows');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    view.rerender(<Both isMoreLoading />);
    view.rerender(<Both isMoreLoading={false} />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(politeText()).toBe('');
    vi.unstubAllGlobals();
  });

  it('stays quiet when one shared flag turns both loading states on after mount', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    function Shared({isLoading}: {isLoading: boolean}) {
      const loading = useTableLoadingState<Item>({isLoading});
      const more = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading,
        onLoadMore: async () => {},
      });
      return (
        <Table<Item>
          data={[]}
          columns={columns}
          idKey="id"
          plugins={{loading, more}}
        />
      );
    }
    const view = render(<Shared isLoading={false} />);
    // The empty state's own message goes out and clears first.
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(politeText()).toBe('');
    view.rerender(<Shared isLoading />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(politeText()).toBe('');
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true');
    vi.unstubAllGlobals();
  });

  it('stays quiet for a load that starts with Load more busy after a load started and settled within one task', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    function Reload({isLoading}: {isLoading: boolean}) {
      const loading = useTableLoadingState<Item>({isLoading});
      const more = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading: true,
        onLoadMore: async () => {},
      });
      return (
        <Table<Item>
          data={rows}
          columns={columns}
          idKey="id"
          plugins={{loading, more}}
        />
      );
    }
    const view = render(<Reload isLoading={false} />);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    // A load starts and settles within one task, while Load more is busy.
    view.rerender(<Reload isLoading />);
    view.rerender(<Reload isLoading={false} />);
    await act(async () => {
      await Promise.resolve();
    });
    view.rerender(<Reload isLoading />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    // Only the Load more command's own "Loading" is heard.
    expect(politeText()).not.toContain('Loading rows');
    vi.unstubAllGlobals();
  });

  it('still announces a load when a Load more turns busy after the load starts', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    function Later({isMoreLoading}: {isMoreLoading: boolean}) {
      const loading = useTableLoadingState<Item>({isLoading: true});
      const more = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading: isMoreLoading,
        onLoadMore: async () => {},
      });
      return (
        <Table<Item>
          data={[]}
          columns={columns}
          idKey="id"
          plugins={{loading, more}}
        />
      );
    }
    const view = render(<Later isMoreLoading={false} />);
    // The task that committed the load ends before Load more turns busy.
    await act(async () => {
      await Promise.resolve();
    });
    view.rerender(<Later isMoreLoading />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(politeText()).toContain('Loading rows');
    vi.unstubAllGlobals();
  });

  it('announces each busy start once, not on rerender or StrictMode replay', () => {
    const view = render(
      <StrictMode>
        <Fixture data={[]} isLoading />
      </StrictMode>,
    );
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(politeText()).toBe('Loading rows');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    view.rerender(
      <StrictMode>
        <Fixture data={[]} isLoading />
      </StrictMode>,
    );
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(politeText()).toBe('');
    view.rerender(
      <StrictMode>
        <Fixture data={rows} isLoading={false} />
      </StrictMode>,
    );
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(politeText()).toBe('');
    view.rerender(
      <StrictMode>
        <Fixture data={rows} isLoading />
      </StrictMode>,
    );
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(politeText()).toBe('Loading rows');
  });
});

describe('useTableLoadingState rendering cost', () => {
  it('does not re-render product rows when loading starts or ends', () => {
    const renderCell = vi.fn((item: Item) => item.name);
    const counted: TableColumn<Item>[] = [
      {key: 'name', header: 'Name', renderCell},
    ];
    const view = render(
      <Fixture data={rows} isLoading={false} tableColumns={counted} />,
    );
    renderCell.mockClear();
    view.rerender(<Fixture data={rows} isLoading tableColumns={counted} />);
    view.rerender(
      <Fixture data={rows} isLoading={false} tableColumns={counted} />,
    );
    expect(renderCell).not.toHaveBeenCalled();
  });
});

describe('useTableLoadingState with React scheduling its passive Effects', () => {
  type ActGlobal = {IS_REACT_ACT_ENVIRONMENT?: boolean};
  let actEnvironment: boolean | undefined;
  beforeEach(() => {
    // Without act, React runs a default update's passive Effects in a later
    // task, as it does in a browser.
    actEnvironment = (globalThis as ActGlobal).IS_REACT_ACT_ENVIRONMENT;
    (globalThis as ActGlobal).IS_REACT_ACT_ENVIRONMENT = false;
    vi.stubGlobal('IntersectionObserver', undefined);
  });
  afterEach(() => {
    (globalThis as ActGlobal).IS_REACT_ACT_ENVIRONMENT = actEnvironment;
    vi.unstubAllGlobals();
  });

  it('announces a load when Load more is pressed while the load commit’s passive Effects are pending', async () => {
    const wait = async (ms: number) =>
      new Promise(resolve => setTimeout(resolve, ms));
    const log: string[] = [];
    function Reload({isLoading}: {isLoading: boolean}) {
      const loading = useTableLoadingState<Item>({isLoading});
      const more = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading: false,
        onLoadMore: async () => new Promise<void>(() => {}),
      });
      useLayoutEffect(() => {
        if (isLoading) {
          // Press Load more in the next task, before React's task that runs
          // this commit's passive Effects.
          setImmediate(() => {
            log.push('press');
            document.querySelector<HTMLButtonElement>('button')?.click();
          });
        }
      }, [isLoading]);
      useEffect(() => {
        if (isLoading) {
          log.push('passive');
        }
      }, [isLoading]);
      return (
        <Table<Item>
          data={rows}
          columns={columns}
          idKey="id"
          plugins={{loading, more}}
        />
      );
    }
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    root.render(<Reload isLoading={false} />);
    await wait(50);
    root.render(<Reload isLoading />);
    await wait(250);
    expect(log.slice(0, 2)).toEqual(['press', 'passive']);
    expect(politeText()).toContain('Loading rows');
    root.unmount();
    container.remove();
  });

  it('stays quiet when one shared flag turns both loading states on in one default update', async () => {
    const wait = async (ms: number) =>
      new Promise(resolve => setTimeout(resolve, ms));
    function Shared({isLoading}: {isLoading: boolean}) {
      const loading = useTableLoadingState<Item>({isLoading});
      const more = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading,
        onLoadMore: async () => {},
      });
      return (
        <Table<Item>
          data={rows}
          columns={columns}
          idKey="id"
          plugins={{loading, more}}
        />
      );
    }
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    root.render(<Shared isLoading={false} />);
    await wait(50);
    root.render(<Shared isLoading />);
    await wait(250);
    expect(politeText()).not.toContain('Loading rows');
    root.unmount();
    container.remove();
  });
});
