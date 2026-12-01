// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {Activity, StrictMode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  Table,
  useTableTreeData,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {useTableTreeDataSource} from './useTableTreeDataSource';

const {announce} = vi.hoisted(() => ({announce: vi.fn()}));
vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<object>()),
  useAnnounce: () => announce,
}));

type Row = {id: string; name: string; isFolder?: boolean; children?: Row[]};
type Load = {
  item: Row;
  signal: AbortSignal;
  resolve: (rows: Row[]) => void;
  reject: (reason: unknown) => void;
};

const roots: Row[] = [
  {id: 'docs', name: 'Docs', isFolder: true},
  {id: 'readme', name: 'Readme'},
];
const columns: TableColumn<Row>[] = [{key: 'name', header: 'Name'}];

function createLoader() {
  const loads: Load[] = [];
  const loadChildren = vi.fn(
    (item: Row, {signal}: {signal: AbortSignal}) =>
      new Promise<Row[]>((resolve, reject) => {
        loads.push({item, signal, resolve, reject});
      }),
  );
  return {loadChildren, loads};
}

function Fixture({
  loadChildren,
  data = roots,
  resetKey,
  tableColumns = columns,
  treeColumnKey,
  before = {},
  after = {},
}: {
  loadChildren: (item: Row, options: {signal: AbortSignal}) => Promise<Row[]>;
  data?: Row[];
  resetKey?: unknown;
  tableColumns?: TableColumn<Row>[];
  treeColumnKey?: string;
  before?: Record<string, TablePlugin<Row>>;
  after?: Record<string, TablePlugin<Row>>;
}) {
  const tree = useTableTreeDataSource<Row>({
    data,
    idKey: 'id',
    isItemExpandable: row => row.isFolder === true,
    loadChildren,
    resetKey,
    treeColumnKey,
    loadingLabel: 'Loading files',
    errorLabel: 'Files did not load',
    retryLabel: 'Try again',
  });
  const treePlugin = useTableTreeData<Row>({
    ...tree.treeConfig,
    getRowLabel: row => row.name,
  });
  return (
    <Table
      data={tree.visibleData}
      columns={tableColumns}
      idKey="id"
      aria-label="Files"
      plugins={{
        tree: treePlugin,
        ...before,
        treeStatus: tree.plugin,
        ...after,
      }}
    />
  );
}

function toggle(name: string) {
  const button =
    screen.queryByRole('button', {name: `Expand ${name}`}) ??
    screen.getByRole('button', {name: `Collapse ${name}`});
  fireEvent.click(button);
}

function rowOf(text: string) {
  return screen.getByText(text).closest('tr');
}

function names() {
  const table = screen.getByRole('table', {name: 'Files'});
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map(row => row.textContent);
}

async function settle(load: Load, rows: Row[]) {
  await act(async () => {
    load.resolve(rows);
  });
}

beforeEach(() => {
  announce.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useTableTreeDataSource', () => {
  it('loads the children of a row when it expands, with a busy loading row meanwhile', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    expect(loadChildren).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', {name: 'Expand Readme'}),
    ).not.toBeInTheDocument();

    toggle('Docs');

    expect(loads).toHaveLength(1);
    expect(loads[0].item.id).toBe('docs');
    expect(rowOf('Docs')).toHaveAttribute('aria-busy', 'true');
    expect(names()).toEqual(['Docs', 'Loading files', 'Readme']);
    expect(screen.getByText('Loading files').closest('td')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(announce).toHaveBeenCalledWith('Loading files', 'polite');

    await settle(loads[0], [
      {id: 'guide', name: 'Guide'},
      {id: 'notes', name: 'Notes'},
    ]);

    expect(names()).toEqual(['Docs', 'Guide', 'Notes', 'Readme']);
    expect(rowOf('Docs')).not.toHaveAttribute('aria-busy');
  });

  it('shows loaded children again without a request when the row expands again', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');
    await settle(loads[0], [{id: 'guide', name: 'Guide'}]);

    toggle('Docs');
    expect(names()).toEqual(['Docs', 'Readme']);
    toggle('Docs');

    expect(loadChildren).toHaveBeenCalledTimes(1);
    expect(names()).toEqual(['Docs', 'Guide', 'Readme']);
  });

  it('aborts the load when the row collapses, and loads again when it expands again', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');

    toggle('Docs');

    expect(loads[0].signal.aborted).toBe(true);
    expect(names()).toEqual(['Docs', 'Readme']);
    await settle(loads[0], [{id: 'stale', name: 'Stale'}]);
    toggle('Docs');
    expect(loads).toHaveLength(2);
    await settle(loads[1], [{id: 'guide', name: 'Guide'}]);
    expect(names()).toEqual(['Docs', 'Guide', 'Readme']);
  });

  it('shows an error row with a retry action, and returns focus to the expander when it retries', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    expect(screen.getByText('Files did not load')).toBeInTheDocument();
    expect(rowOf('Docs')).not.toHaveAttribute('aria-busy');
    expect(announce).toHaveBeenCalledWith('Files did not load', 'assertive');
    const retry = screen.getByRole('button', {name: 'Try again'});
    retry.focus();
    fireEvent.click(retry);

    expect(loads).toHaveLength(2);
    expect(loads[1].item.id).toBe('docs');
    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Collapse Docs'}),
    );
    expect(screen.getByText('Loading files')).toBeInTheDocument();
    await settle(loads[1], [{id: 'guide', name: 'Guide'}]);
    expect(names()).toEqual(['Docs', 'Guide', 'Readme']);
  });

  it('hides the error row when the row collapses, and loads again when it expands again', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    toggle('Docs');

    expect(names()).toEqual(['Docs', 'Readme']);
    toggle('Docs');
    expect(loads).toHaveLength(2);
  });

  it('moves focus to the tree expander of the parent row, past other expand buttons and rows', async () => {
    const {loadChildren, loads} = createLoader();
    const note: TablePlugin<Row> = {
      transformBodyRow: (props, item) =>
        item.id === 'docs'
          ? {
              ...props,
              afterRow: (
                <>
                  {props.afterRow}
                  <tr>
                    <td>Note</td>
                  </tr>
                </>
              ),
            }
          : props,
    };
    render(
      <Fixture
        loadChildren={loadChildren}
        tableColumns={[
          {
            key: 'menu',
            header: 'Menu',
            renderCell: () => <button aria-expanded={false}>Menu</button>,
          },
          {key: 'name', header: 'Name'},
        ]}
        treeColumnKey="name"
        before={{note}}
      />,
    );
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Collapse Docs'}),
    );
  });

  it('moves focus to the tree expander when a later plugin reorders the columns', async () => {
    const {loadChildren, loads} = createLoader();
    const reverse: TablePlugin<Row> = {
      transformColumns: tableColumns => [...tableColumns].reverse(),
    };
    render(
      <Fixture
        loadChildren={loadChildren}
        tableColumns={[...columns, {key: 'id', header: 'Id'}]}
        after={{reverse}}
      />,
    );
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Collapse Docs'}),
    );
  });

  it('renders tree data whose edges point back at an ancestor', async () => {
    const {loadChildren, loads} = createLoader();
    const docs: Row = {id: 'docs', name: 'Docs', isFolder: true};
    const guide: Row = {id: 'guide', name: 'Guide', isFolder: true};
    guide.children = [docs];
    const self: Row = {id: 'self', name: 'Self', isFolder: true};
    self.children = [self];
    render(
      <Fixture
        loadChildren={loadChildren}
        data={[
          {...docs, children: [guide]},
          self,
          {id: 'src', name: 'Src', isFolder: true},
        ]}
      />,
    );

    toggle('Docs');
    toggle('Guide');
    toggle('Src');
    await settle(loads[0], [
      {id: 'src', name: 'Src again'},
      {id: 'lib', name: 'Lib'},
    ]);

    expect(names()).toEqual(['Docs', 'Guide', 'Self', 'Src', 'Lib']);
  });

  it('with treeColumnKey, moves focus to the tree expander past a disclosure that a later plugin moves first', async () => {
    const {loadChildren, loads} = createLoader();
    const detailsFirst: TablePlugin<Row> = {
      transformColumns: tableColumns => [
        ...tableColumns.filter(column => column.key === 'details'),
        ...tableColumns.filter(column => column.key !== 'details'),
      ],
    };
    render(
      <Fixture
        loadChildren={loadChildren}
        tableColumns={[
          {key: 'name', header: 'Name'},
          {
            key: 'details',
            header: 'Details',
            renderCell: row => (
              <button aria-expanded={false}>{`Details for ${row.name}`}</button>
            ),
          },
        ]}
        treeColumnKey="name"
        after={{detailsFirst}}
      />,
    );
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Collapse Docs'}),
    );
  });

  it('with treeColumnKey, moves focus to the tree expander when the reordering plugin is listed before the status plugin', async () => {
    const {loadChildren, loads} = createLoader();
    const detailsFirst: TablePlugin<Row> = {
      transformColumns: tableColumns => [
        ...tableColumns.filter(column => column.key === 'details'),
        ...tableColumns.filter(column => column.key !== 'details'),
      ],
    };
    render(
      <Fixture
        loadChildren={loadChildren}
        tableColumns={[
          {key: 'name', header: 'Name'},
          {
            key: 'details',
            header: 'Details',
            renderCell: row => (
              <button aria-expanded={false}>{`Details for ${row.name}`}</button>
            ),
          },
        ]}
        treeColumnKey="name"
        before={{detailsFirst}}
      />,
    );
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Collapse Docs'}),
    );
  });

  it('spans the status row over every column, also the columns that a later plugin adds', () => {
    const {loadChildren} = createLoader();
    const rowNumber: TablePlugin<Row> = {
      transformColumns: tableColumns => [
        {key: '__number', header: 'Number'},
        ...tableColumns,
      ],
    };
    render(
      <Fixture
        loadChildren={loadChildren}
        tableColumns={[...columns, {key: 'id', header: 'Id'}]}
        after={{rowNumber}}
      />,
    );

    toggle('Docs');

    const cell = screen.getByText('Loading files').closest('td');
    expect(cell?.colSpan).toBeGreaterThanOrEqual(3);
  });

  it('announces the load start and the failure of each row, also while another row shows an error', async () => {
    const {loadChildren, loads} = createLoader();
    render(
      <Fixture
        loadChildren={loadChildren}
        data={[...roots, {id: 'src', name: 'Src', isFolder: true}]}
      />,
    );
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });
    announce.mockClear();

    toggle('Src');
    expect(announce).toHaveBeenCalledWith('Loading files', 'polite');
    await act(async () => {
      loads[1].reject(new Error('Network down'));
    });
    expect(announce).toHaveBeenCalledWith('Files did not load', 'assertive');
    announce.mockClear();
    fireEvent.click(screen.getAllByRole('button', {name: 'Try again'})[0]);

    expect(announce).toHaveBeenCalledWith('Loading files', 'polite');
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('moves focus past a menu button that a later plugin moves into the first column', async () => {
    const {loadChildren, loads} = createLoader();
    const menuFirst: TablePlugin<Row> = {
      transformColumns: tableColumns => [
        ...tableColumns.filter(column => column.key === 'menu'),
        ...tableColumns.filter(column => column.key !== 'menu'),
      ],
    };
    render(
      <Fixture
        loadChildren={loadChildren}
        tableColumns={[
          {key: 'name', header: 'Name'},
          {
            key: 'menu',
            header: 'Menu',
            renderCell: () => (
              <button aria-expanded={false} aria-haspopup="menu">
                Menu
              </button>
            ),
          },
        ]}
        after={{menuFirst}}
      />,
    );
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Collapse Docs'}),
    );
  });

  it('does not announce the status of a row under a collapsed parent', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');
    await settle(loads[0], [{id: 'guide', name: 'Guide', isFolder: true}]);
    toggle('Guide');
    toggle('Docs');
    announce.mockClear();

    await act(async () => {
      loads[1].reject(new Error('Network down'));
    });

    expect(announce).not.toHaveBeenCalledWith(
      'Files did not load',
      'assertive',
    );
    toggle('Docs');
    expect(screen.getByText('Files did not load')).toBeInTheDocument();
    expect(announce).toHaveBeenCalledWith('Files did not load', 'assertive');
  });

  it('loads an expanded row again when a hidden Activity aborted its load', async () => {
    const {loadChildren, loads} = createLoader();
    const {rerender} = render(
      <Activity mode="visible">
        <Fixture loadChildren={loadChildren} />
      </Activity>,
    );
    toggle('Docs');

    rerender(
      <Activity mode="hidden">
        <Fixture loadChildren={loadChildren} />
      </Activity>,
    );
    expect(loads[0].signal.aborted).toBe(true);
    announce.mockClear();
    rerender(
      <Activity mode="visible">
        <Fixture loadChildren={loadChildren} />
      </Activity>,
    );

    expect(loads).toHaveLength(2);
    expect(announce).toHaveBeenCalledWith('Loading files', 'polite');
    await settle(loads[1], [{id: 'guide', name: 'Guide'}]);
    expect(names()).toEqual(['Docs', 'Guide', 'Readme']);
  });

  it('loads the children of a loaded row when it expands in turn', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');
    await settle(loads[0], [{id: 'guide', name: 'Guide', isFolder: true}]);

    toggle('Guide');

    expect(loads[1].item.id).toBe('guide');
    await settle(loads[1], [{id: 'intro', name: 'Intro'}]);
    expect(names()).toEqual(['Docs', 'Guide', 'Intro', 'Readme']);
  });

  it('removes the expander of a row whose children turn out to be empty', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');

    await settle(loads[0], []);

    expect(
      screen.queryByRole('button', {name: /Docs/}),
    ).not.toBeInTheDocument();
    expect(names()).toEqual(['Docs', 'Readme']);
  });

  it('keeps focus in the row when an empty answer removes the expander that holds it', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    const expander = screen.getByRole('button', {name: 'Expand Docs'});
    expander.focus();
    fireEvent.click(expander);

    await settle(loads[0], []);

    expect(document.activeElement?.tagName).toBe('TD');
    expect(rowOf('Docs')?.contains(document.activeElement)).toBe(true);
  });

  it('keeps focus in the row when a retry gets an empty answer', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

    await settle(loads[1], []);

    expect(rowOf('Docs')?.contains(document.activeElement)).toBe(true);
  });

  it('keeps focus in the cell that held the expander when a later plugin reorders the columns', async () => {
    const {loadChildren, loads} = createLoader();
    const reverse: TablePlugin<Row> = {
      transformColumns: tableColumns => [...tableColumns].reverse(),
    };
    render(
      <Fixture
        loadChildren={loadChildren}
        tableColumns={[...columns, {key: 'id', header: 'Id'}]}
        after={{reverse}}
      />,
    );
    const expander = screen.getByRole('button', {name: 'Expand Docs'});
    expander.focus();
    fireEvent.click(expander);

    await settle(loads[0], []);

    expect(document.activeElement?.tagName).toBe('TD');
    expect(document.activeElement?.textContent).toBe('Docs');
  });

  it('leaves focus in another row when an empty answer arrives', async () => {
    const {loadChildren, loads} = createLoader();
    render(
      <Fixture
        loadChildren={loadChildren}
        data={[...roots, {id: 'src', name: 'Src', isFolder: true}]}
      />,
    );
    toggle('Docs');
    const other = screen.getByRole('button', {name: 'Expand Src'});
    other.focus();

    await settle(loads[0], []);

    expect(document.activeElement).toBe(other);
  });

  it('leaves focus on another control of the same row when an empty answer arrives', async () => {
    const {loadChildren, loads} = createLoader();
    render(
      <Fixture
        loadChildren={loadChildren}
        tableColumns={[
          {key: 'name', header: 'Name'},
          {
            key: 'menu',
            header: 'Menu',
            renderCell: row => <button>{`Menu for ${row.name}`}</button>,
          },
        ]}
      />,
    );
    toggle('Docs');
    const menu = screen.getByRole('button', {name: 'Menu for Docs'});
    menu.focus();

    await settle(loads[0], []);

    expect(document.activeElement).toBe(menu);
  });

  it('ignores the empty answer of a released load when it moves focus', async () => {
    const {loadChildren, loads} = createLoader();
    render(
      <Fixture
        loadChildren={loadChildren}
        data={[...roots, {id: 'src', name: 'Src', isFolder: true}]}
      />,
    );
    toggle('Docs');
    toggle('Docs');
    toggle('Docs');
    screen.getByRole('button', {name: 'Collapse Docs'}).focus();

    await settle(loads[0], []);
    const other = screen.getByRole('button', {name: 'Expand Src'});
    other.focus();
    await settle(loads[1], []);

    expect(document.activeElement).toBe(other);
  });

  it('leaves focus alone when an empty answer arrives while focus is elsewhere', async () => {
    const {loadChildren, loads} = createLoader();
    render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');

    await settle(loads[0], []);

    expect(document.activeElement).toBe(document.body);
  });

  it('does not load rows whose children are already in the data', () => {
    const {loadChildren} = createLoader();
    render(
      <Fixture
        loadChildren={loadChildren}
        data={[
          {
            id: 'docs',
            name: 'Docs',
            isFolder: true,
            children: [{id: 'guide', name: 'Guide'}],
          },
        ]}
      />,
    );

    toggle('Docs');

    expect(loadChildren).not.toHaveBeenCalled();
    expect(names()).toEqual(['Docs', 'Guide']);
  });

  it('forgets loaded children, collapses rows and aborts loads when resetKey changes', async () => {
    const {loadChildren, loads} = createLoader();
    const data: Row[] = [...roots, {id: 'src', name: 'Src', isFolder: true}];
    const {rerender} = render(
      <Fixture loadChildren={loadChildren} data={data} resetKey="v1" />,
    );
    toggle('Docs');
    await settle(loads[0], [{id: 'guide', name: 'Guide'}]);
    toggle('Src');

    rerender(<Fixture loadChildren={loadChildren} data={data} resetKey="v2" />);

    expect(loads[1].signal.aborted).toBe(true);
    expect(names()).toEqual(['Docs', 'Readme', 'Src']);
    toggle('Docs');
    expect(loads).toHaveLength(3);
  });

  it('aborts loads in flight on unmount and ignores their results', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const {loadChildren, loads} = createLoader();
    const {unmount} = render(<Fixture loadChildren={loadChildren} />);
    toggle('Docs');

    unmount();

    expect(loads[0].signal.aborted).toBe(true);
    await settle(loads[0], [{id: 'guide', name: 'Guide'}]);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('starts one load for one expansion under StrictMode', async () => {
    const {loadChildren, loads} = createLoader();
    render(
      <StrictMode>
        <Fixture loadChildren={loadChildren} />
      </StrictMode>,
    );

    toggle('Docs');

    expect(loads).toHaveLength(1);
    await settle(loads[0], [{id: 'guide', name: 'Guide'}]);
    expect(names()).toEqual(['Docs', 'Guide', 'Readme']);
  });

  it('loads with the latest loadChildren', () => {
    const first = createLoader();
    const second = createLoader();
    const {rerender} = render(<Fixture loadChildren={first.loadChildren} />);

    rerender(<Fixture loadChildren={second.loadChildren} />);
    toggle('Docs');

    expect(first.loadChildren).not.toHaveBeenCalled();
    expect(second.loads).toHaveLength(1);
  });

  it('keeps a failed row as it is when a hidden Activity shows again', async () => {
    const {loadChildren, loads} = createLoader();
    const {rerender} = render(
      <Activity mode="visible">
        <Fixture loadChildren={loadChildren} />
      </Activity>,
    );
    toggle('Docs');
    await act(async () => {
      loads[0].reject(new Error('Network down'));
    });

    rerender(
      <Activity mode="hidden">
        <Fixture loadChildren={loadChildren} />
      </Activity>,
    );
    rerender(
      <Activity mode="visible">
        <Fixture loadChildren={loadChildren} />
      </Activity>,
    );

    expect(loads).toHaveLength(1);
    expect(screen.getByText('Files did not load')).toBeInTheDocument();
  });
});
