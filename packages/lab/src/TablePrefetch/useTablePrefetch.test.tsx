// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  Table,
  useTableGroupedRows,
  type BodyRowRenderProps,
  type TableColumn,
  type TablePlugin,
} from '@astryxdesign/core/Table';
import {
  useTablePrefetch,
  type TablePrefetchRequest,
  type UseTablePrefetchOptions,
} from './useTablePrefetch';

type Row = {id: string; name: string; status: string};

const rows: Row[] = [
  {id: 'a', name: 'Ana', status: 'Open'},
  {id: 'b', name: 'Bruno', status: 'Closed'},
];

const onOpen = vi.fn();

const columns: TableColumn<Row>[] = [
  {
    key: 'name',
    header: 'Name',
    renderCell: row => (
      <button type="button" onClick={() => onOpen(row.id)}>
        {row.name}
      </button>
    ),
  },
  {key: 'status', header: 'Status'},
];

function Fixture({
  hasIdKey = true,
  extraPlugins = {},
  data = rows,
  ...options
}: UseTablePrefetchOptions<Row> & {
  hasIdKey?: boolean;
  extraPlugins?: Record<string, TablePlugin<Row>>;
  data?: Row[];
}) {
  const prefetch = useTablePrefetch<Row>(options);
  return (
    <Table
      data={data}
      columns={columns}
      idKey={hasIdKey ? 'id' : undefined}
      plugins={{...extraPlugins, prefetch}}
    />
  );
}

function pointer(
  type:
    | 'pointerover'
    | 'pointerout'
    | 'pointerdown'
    | 'pointerup'
    | 'pointercancel',
  target: Element,
  {
    pointerType = 'mouse',
    pointerId = 1,
    relatedTarget = null,
    button = 0,
  }: {
    pointerType?: string;
    pointerId?: number;
    relatedTarget?: Element | null;
    button?: number;
  } = {},
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    relatedTarget,
    button,
  });
  Object.defineProperty(event, 'pointerType', {value: pointerType});
  Object.defineProperty(event, 'pointerId', {value: pointerId});
  act(() => {
    target.dispatchEvent(event);
  });
}

function cell(text: string): HTMLElement {
  const element = screen.getByText(text).closest('td');
  if (element == null) {
    throw new Error(`no cell holds "${text}"`);
  }
  return element;
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function request(
  id: string,
  trigger: TablePrefetchRequest<Row>['trigger'],
  columnKey?: string,
) {
  return {
    item: rows.find(row => row.id === id),
    rowKey: id,
    trigger,
    ...(columnKey == null ? null : {columnKey}),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  onOpen.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useTablePrefetch', () => {
  it('reports a row after the pointer rests on it for the delay', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Open'));
    advance(149);
    expect(onPrefetch).not.toHaveBeenCalled();
    advance(1);
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    expect(onPrefetch).toHaveBeenCalledWith(request('a', 'hover'));
  });

  it('cancels the report when the pointer leaves the row first', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} delay={100} />);

    pointer('pointerover', cell('Open'));
    advance(50);
    pointer('pointerout', cell('Open'), {relatedTarget: document.body});
    advance(500);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('keeps one wait while the pointer moves between cells of a row', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} delay={100} />);

    pointer('pointerover', cell('Open'));
    advance(60);
    pointer('pointerout', cell('Open'), {
      relatedTarget: screen.getByText('Ana'),
    });
    pointer('pointerover', screen.getByText('Ana'));
    advance(40);
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    expect(onPrefetch).toHaveBeenCalledWith(request('a', 'hover'));
  });

  it('reports only the row the pointer rests on', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} delay={100} />);

    pointer('pointerover', cell('Open'));
    advance(60);
    pointer('pointerout', cell('Open'), {relatedTarget: cell('Closed')});
    pointer('pointerover', cell('Closed'));
    advance(60);
    expect(onPrefetch).not.toHaveBeenCalled();
    advance(40);
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    expect(onPrefetch).toHaveBeenCalledWith(request('b', 'hover'));
  });

  it('reports a press at once and does not report the same row again', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Open'));
    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    expect(onPrefetch).toHaveBeenCalledWith(request('a', 'press'));
    advance(1000);
    expect(onPrefetch).toHaveBeenCalledTimes(1);
  });

  it('does not treat a touch or a secondary button as hover or press intent', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Open'), {pointerType: 'touch'});
    advance(1000);
    pointer('pointerdown', cell('Open'), {button: 2});
    expect(onPrefetch).not.toHaveBeenCalled();

    pointer('pointerdown', cell('Open'), {pointerType: 'touch'});
    expect(onPrefetch).not.toHaveBeenCalled();
    pointer('pointerup', cell('Open'), {pointerType: 'touch'});
    expect(onPrefetch).toHaveBeenCalledWith(request('a', 'press'));
  });

  it('does not report a touch that turns into a scroll', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerdown', cell('Open'), {pointerType: 'touch'});
    pointer('pointercancel', cell('Open'), {pointerType: 'touch'});
    pointer('pointerup', cell('Open'), {pointerType: 'touch'});
    pointer('pointerdown', cell('Closed'), {
      pointerType: 'touch',
      pointerId: 2,
    });
    pointer('pointerup', cell('Open'), {pointerType: 'touch', pointerId: 2});
    pointer('pointerdown', cell('Open'), {pointerType: 'touch', pointerId: 3});
    pointer('pointerup', cell('Open'), {pointerType: 'touch', pointerId: 4});
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('reports each finger that lifts on the row it landed on', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerdown', cell('Open'), {pointerType: 'touch', pointerId: 1});
    pointer('pointerdown', cell('Closed'), {
      pointerType: 'touch',
      pointerId: 2,
    });
    pointer('pointerup', cell('Open'), {pointerType: 'touch', pointerId: 1});
    expect(onPrefetch).toHaveBeenCalledWith(request('a', 'press'));
    pointer('pointerup', cell('Closed'), {pointerType: 'touch', pointerId: 2});
    expect(onPrefetch).toHaveBeenCalledWith(request('b', 'press'));
    expect(onPrefetch).toHaveBeenCalledTimes(2);
  });

  it('reports a touch only for the row under the finger when it lifts', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);
    // A touch stays captured by the element it landed on, so the lift fires
    // on the first cell wherever the finger is.
    const under = vi.fn((): Element => cell('Closed'));
    Object.defineProperty(document, 'elementFromPoint', {
      value: under,
      configurable: true,
    });
    try {
      pointer('pointerdown', cell('Open'), {pointerType: 'touch'});
      pointer('pointerup', cell('Open'), {pointerType: 'touch'});
      expect(onPrefetch).not.toHaveBeenCalled();

      under.mockReturnValue(cell('Open'));
      pointer('pointerdown', cell('Open'), {pointerType: 'touch'});
      pointer('pointerup', cell('Open'), {pointerType: 'touch'});
      expect(onPrefetch).toHaveBeenCalledWith(request('a', 'press'));
    } finally {
      Reflect.deleteProperty(document, 'elementFromPoint');
    }
  });

  it('reports no touch that lifts off every element', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);
    Object.defineProperty(document, 'elementFromPoint', {
      value: () => null,
      configurable: true,
    });
    try {
      pointer('pointerdown', cell('Open'), {pointerType: 'touch'});
      pointer('pointerup', cell('Open'), {pointerType: 'touch'});
      expect(onPrefetch).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(document, 'elementFromPoint');
    }
  });

  it('hit-tests a touch lift inside the shadow root that holds the table', () => {
    const onPrefetch = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'open'});
    const container = document.createElement('div');
    shadow.append(container);
    const {unmount} = render(<Fixture onPrefetch={onPrefetch} />, {
      container,
    });
    const open = within(container).getByText('Open').closest('td');
    if (open == null) {
      throw new Error('no cell holds "Open"');
    }
    Object.defineProperty(document, 'elementFromPoint', {
      value: () => host,
      configurable: true,
    });
    Object.defineProperty(shadow, 'elementFromPoint', {
      value: () => open,
      configurable: true,
    });
    try {
      pointer('pointerdown', open, {pointerType: 'touch'});
      pointer('pointerup', open, {pointerType: 'touch'});
      expect(onPrefetch).toHaveBeenCalledWith(request('a', 'press'));
    } finally {
      Reflect.deleteProperty(document, 'elementFromPoint');
      unmount();
      host.remove();
    }
  });

  it('reports no row beside a body plugin that does not declare a flat row model', () => {
    const onPrefetch = vi.fn();
    const undeclared: TablePlugin<Row> = {
      transformBodyCell: props => props,
    };
    render(<Fixture onPrefetch={onPrefetch} extraPlugins={{undeclared}} />);

    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('reports no row when Table cannot tell data rows from its own rows', () => {
    const onPrefetch = vi.fn();
    function Grouped() {
      const prefetch = useTablePrefetch<Row>({onPrefetch});
      const grouped = useTableGroupedRows<Row>({
        data: rows,
        groupBy: row => row.status,
        collapsedGroups: new Set(),
        onToggleGroup: () => {},
        renderGroupHeader: groupKey => `Group ${groupKey}`,
      });
      return (
        <Table
          data={grouped.data}
          columns={columns}
          idKey={grouped.idKey}
          plugins={{grouped: grouped.plugin, prefetch}}
        />
      );
    }
    render(<Grouped />);

    const header = screen.getByText('Group Open').closest('td');
    if (header == null) {
      throw new Error('the group header has no cell');
    }
    pointer('pointerdown', header);
    pointer('pointerover', header);
    pointer('pointerdown', screen.getByRole('button', {name: 'Ana'}));
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('reports a row when keyboard focus rests in it, and cancels on blur', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} delay={100} />);

    act(() => screen.getByRole('button', {name: 'Ana'}).focus());
    advance(50);
    act(() => screen.getByRole('button', {name: 'Ana'}).blur());
    advance(500);
    expect(onPrefetch).not.toHaveBeenCalled();

    act(() => screen.getByRole('button', {name: 'Bruno'}).focus());
    advance(100);
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    expect(onPrefetch).toHaveBeenCalledWith(request('b', 'focus'));
  });

  it('reports each data item once', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} hasIdKey={false} />);

    for (let i = 0; i < 3; i++) {
      pointer('pointerover', cell('Open'));
      advance(200);
      pointer('pointerout', cell('Open'), {relatedTarget: document.body});
    }
    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    expect(onPrefetch).toHaveBeenCalledWith({
      item: rows[0],
      rowKey: 0,
      trigger: 'hover',
    });
  });

  it('keeps each item reported once when the scope changes and comes back', () => {
    const onPrefetch = vi.fn();
    const {rerender} = render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    rerender(<Fixture onPrefetch={onPrefetch} scope="cell" />);
    rerender(<Fixture onPrefetch={onPrefetch} />);
    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).toHaveBeenCalledTimes(1);
  });

  it('reports a row again when the app replaces its data item', () => {
    const onPrefetch = vi.fn();
    const {rerender} = render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerdown', cell('Open'));
    const updated = rows.map(row => ({...row, status: `${row.status} now`}));
    rerender(<Fixture onPrefetch={onPrefetch} data={updated} />);
    pointer('pointerdown', cell('Open now'));
    expect(onPrefetch).toHaveBeenCalledTimes(2);
    expect(onPrefetch).toHaveBeenLastCalledWith({
      item: updated[0],
      rowKey: 'a',
      trigger: 'press',
    });
  });

  it('reports a row again after its prefetch rejects or throws', async () => {
    const onPrefetch = vi
      .fn<(request: TablePrefetchRequest<Row>) => unknown>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementationOnce(() => {
        throw new Error('no cache');
      })
      .mockResolvedValue(undefined);
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerdown', cell('Open'));
    await act(async () => {});
    pointer('pointerdown', cell('Open'));
    pointer('pointerdown', cell('Open'));
    await act(async () => {});
    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).toHaveBeenCalledTimes(3);
  });

  it('keeps activation and other handlers working', () => {
    const onPrefetch = vi.fn(() => {
      throw new Error('cache down');
    });
    const onTablePointerDown = vi.fn();
    const other: TablePlugin<Row> = {
      transformTable: props => ({
        ...props,
        htmlProps: {...props.htmlProps, onPointerDown: onTablePointerDown},
      }),
    };
    render(<Fixture onPrefetch={onPrefetch} extraPlugins={{other}} />);

    const button = screen.getByRole('button', {name: 'Ana'});
    pointer('pointerdown', button);
    act(() => button.click());
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    expect(onTablePointerDown).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith('a');
  });

  it('skips the report when an earlier handler prevents the default', () => {
    const onPrefetch = vi.fn();
    const other: TablePlugin<Row> = {
      transformTable: props => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          onPointerDown: (event: {preventDefault: () => void}) =>
            event.preventDefault(),
        },
      }),
    };
    render(<Fixture onPrefetch={onPrefetch} extraPlugins={{other}} />);

    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('cancels when the person leaves, even when an earlier handler prevents the default', () => {
    const onPrefetch = vi.fn();
    const prevent = (event: {preventDefault: () => void}) =>
      event.preventDefault();
    const other: TablePlugin<Row> = {
      transformTable: props => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          onPointerOut: prevent,
          onBlur: prevent,
          onPointerCancel: prevent,
        },
      }),
    };
    render(
      <Fixture onPrefetch={onPrefetch} delay={100} extraPlugins={{other}} />,
    );

    pointer('pointerover', cell('Open'));
    advance(50);
    pointer('pointerout', cell('Open'), {relatedTarget: document.body});
    advance(500);
    act(() => screen.getByRole('button', {name: 'Bruno'}).focus());
    advance(50);
    act(() => screen.getByRole('button', {name: 'Bruno'}).blur());
    advance(500);
    pointer('pointerdown', cell('Open'), {pointerType: 'touch'});
    pointer('pointercancel', cell('Open'), {pointerType: 'touch'});
    pointer('pointerup', cell('Open'), {pointerType: 'touch'});
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('reports each cell with its column key when the scope is cell', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} scope="cell" />);

    pointer('pointerdown', screen.getByText('Ana'));
    pointer('pointerdown', cell('Open'));
    pointer('pointerdown', cell('Open'));
    expect(onPrefetch.mock.calls).toEqual([
      [request('a', 'press', 'name')],
      [request('a', 'press', 'status')],
    ]);
  });

  it('finds the column by aria-colindex when the header has other cells', () => {
    const onPrefetch = vi.fn();
    const positions: TablePlugin<Row> = {
      rowModel: 'flat',
      transformHeaderRow: props => ({
        ...props,
        children: (
          <>
            <th aria-hidden="true" />
            {props.children}
          </>
        ),
      }),
      transformHeaderCell: props => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          'aria-colindex': (props.columnIndex ?? 0) + 1,
        },
      }),
      transformBodyCell: (props, column, _item, _index, all) => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          'aria-colindex': all.findIndex(c => c.key === column.key) + 1,
        },
      }),
    };
    render(
      <Fixture
        onPrefetch={onPrefetch}
        scope="cell"
        extraPlugins={{positions}}
      />,
    );

    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).toHaveBeenCalledWith(request('a', 'press', 'status'));
  });

  it('reports nothing for the row element itself when the scope is cell', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} scope="cell" />);

    const row = cell('Open').closest('tr');
    if (row == null) {
      throw new Error('the Open cell has no row');
    }
    pointer('pointerdown', row);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('drops a pending hover when a press reports the same row', async () => {
    const onPrefetch = vi
      .fn<(request: TablePrefetchRequest<Row>) => unknown>()
      .mockRejectedValue(new Error('offline'));
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Open'));
    pointer('pointerdown', cell('Open'));
    await act(async () => {});
    advance(1000);
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    expect(onPrefetch).toHaveBeenCalledWith(request('a', 'press'));
  });

  it('reports only a press when the person asks for reduced data', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-data: reduce)',
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Open'));
    act(() => screen.getByRole('button', {name: 'Bruno'}).focus());
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).toHaveBeenCalledWith(request('a', 'press'));
  });

  it('reports only a press when the browser asks to save data', () => {
    vi.stubGlobal('navigator', {...navigator, connection: {saveData: true}});
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Open'));
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    pointer('pointerdown', cell('Closed'), {pointerType: 'touch'});
    pointer('pointercancel', cell('Closed'), {pointerType: 'touch'});
    expect(onPrefetch).toHaveBeenCalledTimes(1);
    pointer('pointerdown', cell('Closed'), {pointerType: 'touch'});
    pointer('pointerup', cell('Closed'), {pointerType: 'touch'});
    expect(onPrefetch).toHaveBeenLastCalledWith(request('b', 'press'));
  });

  it('ignores the header and stops a pending report on unmount', () => {
    const onPrefetch = vi.fn();
    const {unmount} = render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerdown', screen.getByText('Status'));
    pointer('pointerover', cell('Open'));
    unmount();
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('clears a pending report when it is disabled', () => {
    const onPrefetch = vi.fn();
    const {rerender} = render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Open'));
    advance(100);
    rerender(<Fixture onPrefetch={onPrefetch} isEnabled={false} />);
    rerender(<Fixture onPrefetch={onPrefetch} />);
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('releases the timer of a pending wait when the table unmounts', async () => {
    const onPrefetch = vi.fn();
    const {unmount} = render(<Fixture onPrefetch={onPrefetch} />);
    const set = vi.spyOn(globalThis, 'setTimeout');
    const clear = vi.spyOn(globalThis, 'clearTimeout');

    pointer('pointerover', cell('Open'));
    const timer = set.mock.results.at(-1)?.value;
    expect(timer).toBeDefined();
    unmount();
    await act(async () => {});
    expect(clear).toHaveBeenCalledWith(timer);
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('releases the timer of a pending wait when it is disabled', async () => {
    const onPrefetch = vi.fn();
    const {rerender} = render(<Fixture onPrefetch={onPrefetch} />);
    const set = vi.spyOn(globalThis, 'setTimeout');
    const clear = vi.spyOn(globalThis, 'clearTimeout');

    pointer('pointerover', cell('Open'));
    const timer = set.mock.results.at(-1)?.value;
    rerender(<Fixture onPrefetch={onPrefetch} isEnabled={false} />);
    await act(async () => {});
    expect(clear).toHaveBeenCalledWith(timer);
    rerender(<Fixture onPrefetch={onPrefetch} />);
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('keeps a pending wait while its row renders again with a new ref', async () => {
    const onPrefetch = vi.fn();
    // A new plugin object each render makes Table render the rows again,
    // and this plugin gives each row a new ref every time.
    const churn = (): TablePlugin<Row> => ({
      rowModel: 'flat',
      transformBodyRow: props => ({...props, ref: () => {}}),
    });
    const {rerender} = render(
      <Fixture onPrefetch={onPrefetch} extraPlugins={{churn: churn()}} />,
    );

    pointer('pointerover', cell('Open'));
    advance(50);
    rerender(
      <Fixture onPrefetch={onPrefetch} extraPlugins={{churn: churn()}} />,
    );
    await act(async () => {});
    rerender(
      <Fixture onPrefetch={onPrefetch} extraPlugins={{churn: churn()}} />,
    );
    await act(async () => {});
    advance(1000);
    expect(onPrefetch.mock.calls).toEqual([[request('a', 'hover')]]);
  });

  it('drops a pending wait when its row leaves the table', () => {
    const onPrefetch = vi.fn();
    const {rerender} = render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Closed'));
    rerender(<Fixture onPrefetch={onPrefetch} data={[rows[0]]} />);
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('drops a pending wait when the scope changes', () => {
    const onPrefetch = vi.fn();
    const {rerender} = render(<Fixture onPrefetch={onPrefetch} />);

    pointer('pointerover', cell('Open'));
    rerender(<Fixture onPrefetch={onPrefetch} scope="cell" />);
    advance(1000);
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('reports nothing while it is disabled', () => {
    const onPrefetch = vi.fn();
    render(<Fixture onPrefetch={onPrefetch} isEnabled={false} />);

    pointer('pointerover', cell('Open'));
    advance(1000);
    pointer('pointerdown', cell('Open'));
    expect(onPrefetch).not.toHaveBeenCalled();
  });

  it('adds nothing to the table while it is disabled', () => {
    let plugin: TablePlugin<Row> | undefined;
    function Probe() {
      plugin = useTablePrefetch<Row>({onPrefetch: () => {}, isEnabled: false});
      return null;
    }
    render(<Probe />);
    const props = {htmlProps: {className: 'table'}, xstyle: []};
    expect(plugin?.transformTable?.(props)).toBe(props);
    expect(plugin?.transformBodyRow).toBeUndefined();
  });

  it('does not make Table warn while it is disabled', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const {rerender} = render(
        <Fixture onPrefetch={vi.fn()} isEnabled={false} />,
      );
      rerender(<Fixture onPrefetch={vi.fn()} />);
      rerender(<Fixture onPrefetch={vi.fn()} isEnabled={false} />);
      expect(
        warn.mock.calls.some(call =>
          String(call[0]).includes('has no transform methods'),
        ),
      ).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });

  it('adds no handler to a row', () => {
    let plugin: TablePlugin<Row> | undefined;
    function Probe() {
      plugin = useTablePrefetch<Row>({onPrefetch: () => {}});
      return null;
    }
    render(<Probe />);
    const props: BodyRowRenderProps = {
      htmlProps: {className: 'row'},
      xstyle: [],
      children: null,
    };
    const result = plugin?.transformBodyRow?.(props, rows[0], 0);
    expect(result?.htmlProps).toBe(props.htmlProps);
    expect(plugin?.transformBodyCell).toBeUndefined();
  });
});
