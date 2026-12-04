// Copyright (c) Meta Platforms, Inc. and affiliates.

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {
  Table,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {
  useLoadingTablePlugin,
  type LoadingTablePluginConfig,
} from './useLoadingTablePlugin';

const {announce} = vi.hoisted(() => ({announce: vi.fn()}));
vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<object>()),
  useAnnounce: () => announce,
}));

type Row = {id: string; name: string};

const rows: Row[] = [
  {id: 'a', name: 'Ada'},
  {id: 'b', name: 'Ben'},
];

const columns: TableColumn<Row>[] = [{key: 'name', header: 'Name'}];

type FixtureProps = Partial<LoadingTablePluginConfig> & {
  data?: Row[];
  other?: TablePlugin<Row>;
};

function Fixture({data = rows, other, ...config}: FixtureProps) {
  const plugin = useLoadingTablePlugin<Row>({
    page: 2,
    onPageChange: () => {},
    pageSize: 2,
    totalPages: 4,
    isLoading: false,
    loadingPage: 3,
    hasRows: data.length > 0,
    formatLoadingLabel: page => `Loading page ${page}`,
    ...config,
  });
  return (
    <Table
      data={data}
      columns={columns}
      idKey="id"
      plugins={other ? {pagination: plugin, other} : {pagination: plugin}}
    />
  );
}

function bodyRows() {
  return screen.getAllByRole('row').filter(row => row.closest('tbody') != null);
}

function isShown(element: Element) {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (getComputedStyle(node).visibility === 'hidden') {
      return false;
    }
  }
  return true;
}

// The places beside the controls hold hidden small spinners; this finds the
// one that shows.
function spinner() {
  return (
    screen.queryAllByRole('progressbar', {hidden: true}).find(isShown) ?? null
  );
}

// The placeholder rows render right after the table, in its scroll wrapper.
function placeholderRows() {
  const after = screen.getByRole('table').nextElementSibling;
  return after == null ? [] : [...after.children];
}

beforeEach(() => {
  announce.mockClear();
});

describe('useLoadingTablePlugin', () => {
  it('dims the shown rows and makes them inert while a page loads', () => {
    const {rerender} = render(<Fixture />);
    expect(bodyRows().some(row => row.hasAttribute('inert'))).toBe(false);

    rerender(<Fixture isLoading />);

    expect(bodyRows()).toHaveLength(2);
    expect(bodyRows().every(row => row.hasAttribute('inert'))).toBe(true);
    expect(
      bodyRows().every(row => getComputedStyle(row).opacity === '0.5'),
    ).toBe(true);

    rerender(<Fixture />);

    expect(bodyRows().some(row => row.hasAttribute('inert'))).toBe(false);
    expect(
      bodyRows().some(row => getComputedStyle(row).opacity === '0.5'),
    ).toBe(false);
  });

  it('disables the pagination controls and shows a spinner until the load settles', () => {
    const {rerender} = render(<Fixture />);
    const next = screen.getByRole('button', {name: 'Go to next page'});
    expect(next).not.toHaveAttribute('aria-disabled', 'true');
    expect(spinner()).toBeNull();

    rerender(<Fixture isLoading />);

    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('button', {name: 'Go to previous page'}),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(spinner()).not.toBeNull();
    expect(spinner()?.closest('nav')).toBeNull();

    rerender(<Fixture />);

    expect(next).not.toHaveAttribute('aria-disabled', 'true');
    expect(spinner()).toBeNull();
  });

  it('sizes each place beside the controls from a hidden small spinner, so they do not move', () => {
    const {rerender} = render(<Fixture />);

    const anchor = screen.getByRole('navigation').parentElement!;
    expect(anchor.tagName).toBe('DIV');
    // Centred controls get a place on each side, so they stay centred.
    expect(anchor.children).toHaveLength(3);
    const [before, , after] = [...anchor.children];
    const rings = [before, after].map(place =>
      within(place as HTMLElement).getByRole('progressbar', {hidden: true}),
    );
    for (const ring of rings) {
      expect(ring).toHaveAttribute('aria-hidden', 'true');
      expect(isShown(ring)).toBe(false);
    }
    expect(getComputedStyle(after).position).not.toBe('absolute');

    rerender(<Fixture isLoading />);

    // The spinner that sized the place is the one that shows.
    expect(spinner()).toBe(rings[1]);
    expect(isShown(rings[0])).toBe(false);
  });

  it('shows the spinner before end-aligned controls', () => {
    render(<Fixture isLoading pagination={{align: 'end'}} />);

    const anchor = screen.getByRole('navigation').parentElement!;
    expect(anchor.children).toHaveLength(2);
    expect(anchor.firstElementChild?.contains(spinner())).toBe(true);
  });

  it('reports a page-size pick as the new size only, without a page change', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();
    render(
      <Fixture
        onPageChange={onPageChange}
        pagination={{pageSizeOptions: [2, 4], onPageSizeChange}}
      />,
    );

    await user.click(screen.getByRole('combobox', {name: 'Items per page'}));
    await user.click(
      await screen.findByRole('option', {name: '4', hidden: true}),
    );

    expect(onPageSizeChange.mock.calls).toEqual([[4]]);
    expect(onPageChange).not.toHaveBeenCalled();
    // Pagination shows page 1 until its page change settles, so Previous
    // stays disabled until the table is back on page 2.
    const previous = screen.getByRole('button', {name: 'Go to previous page'});
    await waitFor(() => {
      expect(previous).not.toBeDisabled();
      expect(previous).not.toHaveAttribute('aria-disabled', 'true');
    });
    await act(async () => {
      fireEvent.click(previous);
    });
    expect(onPageChange.mock.calls).toEqual([[1]]);
  });

  it('ignores a page change while a page loads', () => {
    const onPageChange = vi.fn();
    render(<Fixture isLoading onPageChange={onPageChange} />);

    fireEvent.click(screen.getByRole('button', {name: 'Go to next page'}));

    expect(onPageChange).not.toHaveBeenCalled();
  });

  it('keeps focus on the control that started the load', () => {
    const {rerender} = render(<Fixture />);
    const next = screen.getByRole('button', {name: 'Go to next page'});
    act(() => next.focus());

    rerender(<Fixture isLoading />);

    expect(document.activeElement).toBe(next);
  });

  it('announces the page that starts to load, politely, and does not repeat it', () => {
    const {rerender} = render(<Fixture isLoading />);
    rerender(<Fixture isLoading />);

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Loading page 3', 'polite');

    rerender(<Fixture />);
    rerender(<Fixture isLoading loadingPage={4} />);

    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenLastCalledWith('Loading page 4', 'polite');
  });

  it('shows placeholder rows on the first load, and none once rows show', () => {
    const {rerender} = render(<Fixture data={[]} isLoading />);

    expect(placeholderRows()).toHaveLength(2);
    expect(
      placeholderRows().every(
        row => row.closest('[aria-hidden="true"]') != null,
      ),
    ).toBe(true);

    rerender(<Fixture isLoading />);

    expect(placeholderRows()).toHaveLength(0);

    rerender(<Fixture data={[]} />);

    expect(placeholderRows()).toHaveLength(0);
  });

  it('shows no placeholder rows where Table does not admit its loading state', () => {
    render(
      <Fixture
        data={[]}
        isLoading
        other={{rowModel: 'detail', transformTable: props => props}}
      />,
    );

    expect(placeholderRows()).toHaveLength(0);
  });

  it('caps the placeholder rows at five', () => {
    render(<Fixture data={[]} isLoading pageSize={10} />);

    expect(placeholderRows()).toHaveLength(5);
  });

  it('hides the default empty state while the first page loads', () => {
    const {rerender} = render(<Fixture data={[]} isLoading />);
    expect(screen.queryByText('No data')).toBeNull();

    rerender(<Fixture data={[]} />);

    expect(screen.getByText('No data')).toBeInTheDocument();
  });

  it('marks the table busy only while a page loads', () => {
    const {rerender} = render(<Fixture isLoading />);
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');

    rerender(<Fixture />);

    expect(screen.getByRole('table')).not.toHaveAttribute('aria-busy');
  });

  it('names each set of controls when they show above and below', () => {
    render(<Fixture pagination={{position: 'both'}} />);

    expect(
      screen.getByRole('navigation', {name: 'Table pagination (top)'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', {name: 'Table pagination (bottom)'}),
    ).toBeInTheDocument();
  });

  it('passes the display options to the controls', () => {
    render(
      <Fixture
        totalPages={undefined}
        totalItems={8}
        pagination={{label: 'People pages', position: 'above'}}
      />,
    );

    const nav = screen.getByRole('navigation', {name: 'People pages'});
    expect(within(nav).getByRole('button', {name: /4/})).toBeInTheDocument();
    expect(
      nav.compareDocumentPosition(screen.getByRole('table')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows no controls for a single page, and none with position none', () => {
    const {rerender} = render(<Fixture totalPages={1} />);
    expect(screen.queryByRole('navigation')).toBeNull();

    rerender(<Fixture pagination={{position: 'none'}} />);

    expect(screen.queryByRole('navigation')).toBeNull();
  });
});
