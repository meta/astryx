// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen} from '@testing-library/react';
import {StrictMode, useState} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  Table,
  useTableRowExpansion,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {useTableRowExpansionDataSource} from './useTableRowExpansionDataSource';

const {announce} = vi.hoisted(() => ({announce: vi.fn()}));
vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<object>()),
  useAnnounce: () => announce,
}));

type Row = {id: string; name: string};
type Load = {
  item: Row;
  signal: AbortSignal;
  resolve: (content: string) => void;
  reject: (reason: unknown) => void;
};

const people: Row[] = [
  {id: 'a', name: 'Ada'},
  {id: 'b', name: 'Ben'},
];
const columns: TableColumn<Row>[] = [{key: 'name', header: 'Name'}];

function createLoader() {
  const loads: Load[] = [];
  const loadContent = vi.fn(
    (item: Row, {signal}: {signal: AbortSignal}) =>
      new Promise<string>((resolve, reject) => {
        loads.push({item, signal, resolve, reject});
      }),
  );
  return {loadContent, loads};
}

function Fixture({
  loadContent,
  resetKey,
  data = people,
}: {
  loadContent: (item: Row, options: {signal: AbortSignal}) => Promise<string>;
  resetKey?: unknown;
  data?: Row[];
}) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const details = useTableRowExpansionDataSource<Row, string>({
    getRowKey: row => row.id,
    loadContent,
    renderContent: (text, row) => <p>{`${row.name}: ${text}`}</p>,
    resetKey,
    loadingLabel: 'Loading details',
    errorLabel: 'Details did not load',
    retryLabel: 'Try again',
  });
  const expansion = useTableRowExpansion<Row>({
    expandedKeys,
    onToggle: key =>
      setExpandedKeys(previous => {
        const next = new Set(previous);
        if (!next.delete(key)) {
          next.add(key);
        }
        return next;
      }),
    getRowKey: row => row.id,
    getRowLabel: row => row.name,
    renderExpanded: details.renderExpanded,
  });
  return (
    <Table
      data={data}
      columns={columns}
      idKey="id"
      aria-label="People"
      plugins={{expansion}}
    />
  );
}

function toggle(name: string) {
  const button =
    screen.queryByRole('button', {name: `Expand ${name}`}) ??
    screen.getByRole('button', {name: `Collapse ${name}`});
  fireEvent.click(button);
}

function panelOf(text: string) {
  return screen.getByText(text).closest('[tabindex="-1"]');
}

async function settle(load: Load, content: string) {
  await act(async () => {
    load.resolve(content);
  });
}

beforeEach(() => {
  announce.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useTableRowExpansionDataSource', () => {
  it('loads the content when a row expands and shows a busy loading state meanwhile', async () => {
    const {loadContent, loads} = createLoader();
    render(<Fixture loadContent={loadContent} />);
    expect(loadContent).not.toHaveBeenCalled();

    toggle('Ada');

    expect(loads).toHaveLength(1);
    expect(loads[0].item).toBe(people[0]);
    expect(loads[0].signal.aborted).toBe(false);
    expect(panelOf('Loading details')).toHaveAttribute('aria-busy', 'true');
    expect(announce).toHaveBeenCalledWith('Loading details', 'polite');

    await settle(loads[0], 'born 1815');

    expect(screen.getByText('Ada: born 1815')).toBeInTheDocument();
    expect(screen.queryByText('Loading details')).not.toBeInTheDocument();
    expect(panelOf('Ada: born 1815')).not.toHaveAttribute('aria-busy');
  });

  it('shows loaded content again without a request when the row expands again', async () => {
    const {loadContent, loads} = createLoader();
    render(<Fixture loadContent={loadContent} />);
    toggle('Ada');
    await settle(loads[0], 'born 1815');

    toggle('Ada');
    toggle('Ada');

    expect(loadContent).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ada: born 1815')).toBeInTheDocument();
  });

  it('aborts the load when the row collapses, and loads again when it expands again', async () => {
    const {loadContent, loads} = createLoader();
    render(<Fixture loadContent={loadContent} />);
    toggle('Ada');

    toggle('Ada');

    expect(loads[0].signal.aborted).toBe(true);
    await settle(loads[0], 'stale');
    toggle('Ada');
    expect(loads).toHaveLength(2);
    expect(screen.getByText('Loading details')).toBeInTheDocument();
    await settle(loads[1], 'born 1815');
    expect(screen.getByText('Ada: born 1815')).toBeInTheDocument();
    expect(screen.queryByText('Ada: stale')).not.toBeInTheDocument();
  });

  it('shows the error with a retry action, and keeps focus in the panel when it retries', async () => {
    const {loadContent, loads} = createLoader();
    render(<Fixture loadContent={loadContent} />);
    toggle('Ada');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    expect(screen.getByText('Details did not load')).toBeInTheDocument();
    expect(announce).toHaveBeenCalledWith('Details did not load', 'assertive');
    const retry = screen.getByRole('button', {name: 'Try again'});
    retry.focus();
    fireEvent.click(retry);

    expect(loads).toHaveLength(2);
    expect(loads[1].item).toBe(people[0]);
    const panel = panelOf('Loading details');
    expect(document.activeElement).toBe(panel);
    expect(panel).toHaveAttribute('aria-busy', 'true');
    await settle(loads[1], 'born 1815');
    expect(screen.getByText('Ada: born 1815')).toBeInTheDocument();
  });

  it('starts one load per row, however often the table renders', async () => {
    const {loadContent, loads} = createLoader();
    const {rerender} = render(<Fixture loadContent={loadContent} />);
    toggle('Ada');
    toggle('Ben');

    rerender(
      <Fixture loadContent={loadContent} data={people.map(p => ({...p}))} />,
    );

    expect(loads.map(load => load.item.name)).toEqual(['Ada', 'Ben']);
    await settle(loads[1], 'born 1990');
    await settle(loads[0], 'born 1815');
    expect(screen.getByText('Ada: born 1815')).toBeInTheDocument();
    expect(screen.getByText('Ben: born 1990')).toBeInTheDocument();
  });

  it('loads open rows again when resetKey changes', async () => {
    const {loadContent, loads} = createLoader();
    const {rerender} = render(
      <Fixture loadContent={loadContent} resetKey="v1" />,
    );
    toggle('Ada');
    await settle(loads[0], 'born 1815');

    rerender(<Fixture loadContent={loadContent} resetKey="v2" />);

    expect(loads).toHaveLength(2);
    expect(screen.getByText('Loading details')).toBeInTheDocument();
    await settle(loads[1], 'born 10 December 1815');
    expect(screen.getByText('Ada: born 10 December 1815')).toBeInTheDocument();
  });

  it('aborts loads in flight on unmount and ignores their results', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const {loadContent, loads} = createLoader();
    const {unmount} = render(<Fixture loadContent={loadContent} />);
    toggle('Ada');

    unmount();

    expect(loads[0].signal.aborted).toBe(true);
    await settle(loads[0], 'born 1815');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('keeps one live load when StrictMode runs effects twice', async () => {
    const {loadContent, loads} = createLoader();
    render(
      <StrictMode>
        <Fixture loadContent={loadContent} />
      </StrictMode>,
    );

    toggle('Ada');

    const live = loads.filter(load => !load.signal.aborted);
    expect(live).toHaveLength(1);
    await settle(live[0], 'born 1815');
    expect(screen.getByText('Ada: born 1815')).toBeInTheDocument();
  });

  it('shows a reopened row whose load failed as loading, without the old failure', async () => {
    const {loadContent, loads} = createLoader();
    render(<Fixture loadContent={loadContent} />);
    toggle('Ada');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });
    toggle('Ada');
    announce.mockClear();

    toggle('Ada');

    expect(loads).toHaveLength(2);
    expect(screen.queryByText('Details did not load')).not.toBeInTheDocument();
    expect(
      screen.getByText('Loading details').closest('[tabindex]'),
    ).toHaveAttribute('aria-busy', 'true');
    expect(announce).not.toHaveBeenCalledWith(
      'Details did not load',
      'assertive',
    );
  });

  it('renders no other row again when one row toggles', () => {
    const rows: Row[] = Array.from({length: 40}, (_, index) => ({
      id: `r${index}`,
      name: `Row ${index}`,
    }));
    let cellRenders = 0;
    const countedColumns: TableColumn<Row>[] = [
      {
        key: 'name',
        header: 'Name',
        renderCell: row => {
          cellRenders++;
          return row.name;
        },
      },
    ];
    const getRowKey = (row: Row) => row.id;
    const renderContent = (text: string) => <p>{text}</p>;
    const {loadContent} = createLoader();
    function Harness() {
      const [expandedKeys, setExpandedKeys] = useState<Set<string>>(
        () => new Set(),
      );
      const [onToggle] = useState(() => (key: string) => {
        setExpandedKeys(previous => {
          const next = new Set(previous);
          if (!next.delete(key)) {
            next.add(key);
          }
          return next;
        });
      });
      const details = useTableRowExpansionDataSource<Row, string>({
        getRowKey,
        loadContent,
        renderContent,
        loadingLabel: 'Loading details',
        errorLabel: 'Details did not load',
        retryLabel: 'Try again',
      });
      const expansion = useTableRowExpansion<Row>({
        expandedKeys,
        onToggle,
        getRowKey,
        renderExpanded: details.renderExpanded,
      });
      return (
        <Table
          data={rows}
          columns={countedColumns}
          idKey="id"
          plugins={{expansion}}
        />
      );
    }
    render(<Harness />);
    const chevrons = screen.getAllByRole('button', {name: 'Expand row'});
    cellRenders = 0;

    fireEvent.click(chevrons[3]);

    expect(screen.getByText('Loading details')).toBeInTheDocument();
    expect(cellRenders).toBe(0);
  });

  it('loads with the latest loadContent', () => {
    const first = createLoader();
    const second = createLoader();
    const {rerender} = render(<Fixture loadContent={first.loadContent} />);

    rerender(<Fixture loadContent={second.loadContent} />);
    toggle('Ada');

    expect(first.loadContent).not.toHaveBeenCalled();
    expect(second.loads).toHaveLength(1);
  });
});
