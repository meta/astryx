// Copyright (c) Meta Platforms, Inc. and affiliates.
/** Development fallback diagnostics through the public Table windowing surface. */
import {useMemo} from 'react';
import {render, cleanup, act, screen} from '@testing-library/react';
import {registerFixedHeightColumn as registerLabColumn} from '../internal/table';
import {pixel} from './columnUtils';
import {useTableColumnsVirtualization} from './plugins/virtualization/useTableColumnsVirtualization';
import {useTableSelection} from './plugins/selection/useTableSelection';
import {useTableRowStatus} from './plugins/rowStatus/useTableRowStatus';
import {useTableRowIndex} from './plugins/rowIndex/useTableRowIndex';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import {useTableRowsVirtualization} from './plugins/virtualization/useTableRowsVirtualization';
import type {TableColumn, TablePlugin, BaseTableProps} from './types';
import {registerFixedHeightColumn} from './tableColumnAdmission';
interface Item extends Record<string, unknown> {
  id: string;
  name: string;
}
const data: Item[] = Array.from({length: 50}, (_, i) => ({
  id: String(i),
  name: `Item ${i}`,
}));
const columns: TableColumn<Item>[] = [{key: 'name', header: 'Name'}];
const bodyModifier: TablePlugin<Item> = {transformBodyRow: props => props};
const customColumns: TableColumn<Item>[] = [
  {key: 'name', header: 'Name', renderCell: item => item.name},
];
const incompatibleColumn: TableColumn<Item> = {
  key: 'name',
  header: 'Name',
  renderCell: item => item.name,
};
registerFixedHeightColumn(incompatibleColumn, false);
function Fixture({reason}: {reason: string}) {
  const virtualization = useTableRowsVirtualization({
    rowHeight: reason === 'geometry' ? 0 : 56,
    initialViewportHeight: 240,
  });
  return (
    <Table
      data={data}
      columns={
        reason === 'incompatible'
          ? [incompatibleColumn]
          : reason === 'custom'
            ? customColumns
            : columns
      }
      idKey="id"
      virtualization={virtualization}
      textOverflow={reason === 'wrap' ? 'wrap' : undefined}
      rowIndexStart={reason === 'offset' ? 2 : undefined}
      rowCount={reason === 'count' ? 500 : undefined}
      plugins={reason === 'model' ? {modifier: bodyModifier} : undefined}
    />
  );
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe('Table windowing admission diagnostics', () => {
  it('keeps row-status composition windowed, with its accessible markers on the mounted rows', () => {
    function StatusFixture() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 56,
        initialViewportHeight: 240,
      });
      const rowStatus = useTableRowStatus<Item>({
        getStatus: () => ({status: 'success', label: 'Ready'}),
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
          plugins={{rowStatus}}
        />
      );
    }
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = render(<StatusFixture />);
    const mounted = view.container.querySelectorAll(
      'tbody > tr:not([aria-hidden])',
    );
    expect(mounted.length).toBeLessThan(data.length);
    expect(screen.getAllByRole('img', {name: 'Ready'})).toHaveLength(
      mounted.length,
    );
    expect(warning).not.toHaveBeenCalled();
  });
  it('names a virtualization value the hook did not make', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const foreign = Object.freeze({rowHeight: 56, viewportHeight: 240});
    const view = render(
      <Table
        data={data}
        columns={columns}
        idKey="id"
        virtualization={
          foreign as unknown as BaseTableProps<Item>['virtualization']
        }
      />,
    );
    expect(view.container.querySelectorAll('tbody > tr')).toHaveLength(
      data.length,
    );
    expect(warning).toHaveBeenCalledTimes(1);
    expect(warning.mock.calls[0].join(' ')).toContain(
      'not a value from useTableRowsVirtualization',
    );
  });

  it('renders fully with one diagnostic when a caller replaces the owned scroll wrapper', () => {
    const CallerWrapper: NonNullable<BaseTableProps<Item>['scrollWrapper']> = ({
      children,
      htmlProps,
    }) => (
      <div
        {...htmlProps}
        data-caller-wrapper
        style={{height: 240, overflow: 'auto'}}>
        {children}
      </div>
    );
    function CallerFixture() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 56,
        initialViewportHeight: 240,
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
          scrollWrapper={CallerWrapper}
        />
      );
    }
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = render(<CallerFixture />);
    expect(view.container.querySelectorAll('tbody > tr')).toHaveLength(
      data.length,
    );
    expect(
      view.container.querySelector('[data-table-logical-index]'),
    ).toBeNull();
    expect(view.container.querySelector('[data-caller-wrapper]')).toHaveStyle({
      height: '240px',
      overflow: 'auto',
    });
    expect(warning).toHaveBeenCalledTimes(1);
    expect(warning.mock.calls[0].join(' ')).toContain(
      'Table-owned scroll wrapper',
    );
    view.rerender(<CallerFixture />);
    expect(warning).toHaveBeenCalledTimes(1);
  });

  it('keeps a caller scroll wrapper unchanged without virtualization', () => {
    const CallerWrapper: NonNullable<BaseTableProps<Item>['scrollWrapper']> = ({
      children,
      htmlProps,
    }) => (
      <div
        {...htmlProps}
        data-caller-wrapper
        style={{height: 240, overflow: 'auto'}}>
        {children}
      </div>
    );
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = render(
      <Table
        data={data}
        columns={columns}
        idKey="id"
        scrollWrapper={CallerWrapper}
      />,
    );
    expect(view.container.querySelectorAll('tbody > tr')).toHaveLength(
      data.length,
    );
    expect(view.container.querySelector('[data-caller-wrapper]')).toHaveStyle({
      height: '240px',
      overflow: 'auto',
    });
    expect(warning).not.toHaveBeenCalled();
  });
  it('preserves the focused selection control when the same keyed row falls back', () => {
    function FocusFixture({fallback}: {fallback: boolean}) {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 56,
        initialViewportHeight: 240,
      });
      const selection = useTableSelection({
        getIsItemSelected: () => false,
        onSelectItem() {},
        onSelectAll() {},
        getIsAllSelected: () => false,
        getRowLabel: (item: Item) => item.name,
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
          textOverflow={fallback ? 'wrap' : undefined}
          plugins={{selection}}
        />
      );
    }
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = render(<FocusFixture fallback={false} />);
    const control = screen.getByRole('checkbox', {name: 'Select Item 0'});
    act(() => control.focus());
    expect(document.activeElement).toBe(control);
    view.rerender(<FocusFixture fallback />);
    expect(control.isConnected).toBe(true);
    expect(screen.getByRole('checkbox', {name: 'Select Item 0'})).toBe(control);
    expect(document.activeElement).toBe(control);
  });
  it.each(['incompatible', 'offset', 'count', 'model', 'geometry'])(
    'explains %s full-render fallback once across rerenders',
    reason => {
      const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const view = render(<Fixture reason={reason} />);
      expect(view.container.querySelectorAll('tbody>tr')).toHaveLength(50);
      expect(warning).toHaveBeenCalledTimes(1);
      expect(warning.mock.calls[0].join(' ')).toContain('Windowing disabled:');
      view.rerender(<Fixture reason={reason} />);
      expect(warning).toHaveBeenCalledTimes(1);
    },
  );
  it.each(['custom', 'wrap'])(
    'keeps a Table with %s cells windowed, without a warning',
    reason => {
      const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const view = render(<Fixture reason={reason} />);
      expect(
        view.container.querySelectorAll('tbody > tr:not([aria-hidden])').length,
      ).toBeLessThan(data.length);
      expect(warning).not.toHaveBeenCalled();
    },
  );
  it('names a column registered as incompatible', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Fixture reason="incompatible" />);
    const message = warning.mock.calls[0].join(' ');
    expect(message).toContain(
      'column "name" is registered as incompatible with windowing',
    );
    expect(message).toContain('Rendering all rows.');
  });
  it("names a plugin's own incompatible column", () => {
    function PluginFixture() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 56,
        initialViewportHeight: 240,
      });
      const rowIndex = useTableRowIndex<Item>({startFrom: 0});
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
          plugins={{rowIndex}}
        />
      );
    }
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<PluginFixture />);
    const index = warning.mock.calls.at(-1)!.join(' ');
    expect(index).toContain(
      'the useTableRowIndex column counts from 0, and only a row-number column that counts from 1 stays windowed',
    );
    expect(index).not.toContain('renderCell');
  });
  it('reports invalid identity once without a duplicate error for the same fallback', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const duplicateData = [
      {id: 'a', name: 'A'},
      {id: 'a', name: 'B'},
    ];
    function DuplicateFixture() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 56,
        initialViewportHeight: 240,
      });
      return (
        <Table
          data={duplicateData}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
        />
      );
    }
    const view = render(<DuplicateFixture />);
    view.rerender(<DuplicateFixture />);
    expect(warning).toHaveBeenCalledTimes(1);
    expect(warning.mock.calls[0].join(' ')).toContain(
      'explicit unique valid row identity',
    );
    expect(error).not.toHaveBeenCalled();
    expect(view.container.querySelectorAll('tbody > tr')).toHaveLength(2);
  });
  it('keeps each fallback reason observable once across reason changes', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = render(<Fixture reason="offset" />);
    view.rerender(<Fixture reason="incompatible" />);
    view.rerender(<Fixture reason="offset" />);
    expect(warning).toHaveBeenCalledTimes(2);
  });
  it('preserves truncation and column windowing for a Lab column registered by another Table copy', async () => {
    vi.resetModules();
    const {registerFixedHeightColumn: registerFromPackage} =
      await import('../internal/table');
    expect(registerFromPackage).not.toBe(registerLabColumn);

    function PluginFixture({
      isRegistered,
      hasColumnWindow,
    }: {
      isRegistered: boolean;
      hasColumnWindow?: boolean;
    }) {
      const rows = useTableRowsVirtualization({
        rowHeight: 56,
        initialViewportHeight: 240,
      });
      const cols = useTableColumnsVirtualization({initialViewportWidth: 240});
      const plugin = useMemo((): TablePlugin<Item> => {
        const column: TableColumn<Item> = {
          key: 'mark',
          header: 'Mark',
          width: pixel(100),
          renderCell: item => <span>{item.id}</span>,
        };
        if (isRegistered) {
          registerFromPackage(column);
        }
        return {rowModel: 'flat', transformColumns: next => [column, ...next]};
      }, [isRegistered]);
      return (
        <Table
          data={data}
          columns={[
            {key: 'name', header: 'Name', width: pixel(100)},
            ...Array.from({length: 10}, (_, index) => ({
              key: `extra${index}`,
              header: `Extra ${index}`,
              width: pixel(100),
            })),
          ]}
          idKey="id"
          virtualization={hasColumnWindow ? [rows, cols] : rows}
          plugins={{plugin}}
        />
      );
    }
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const isRegistered of [true, false]) {
      const rowView = render(<PluginFixture isRegistered={isRegistered} />);
      const mounted = rowView.container.querySelectorAll(
        'tbody > tr[aria-rowindex]',
      );
      expect(mounted.length).toBeGreaterThan(0);
      expect(mounted.length).toBeLessThan(data.length);
      const name = screen.getByRole('cell', {name: 'Item 0'});
      // Default text is wrapped in single-line Text only when Table truncates.
      if (isRegistered) {
        expect(name.firstElementChild).toHaveTextContent('Item 0');
      } else {
        expect(name.firstElementChild).toBeNull();
      }
      rowView.unmount();

      const combined = render(
        <PluginFixture isRegistered={isRegistered} hasColumnWindow />,
      );
      const table = screen.getByRole('table');
      const headers = screen.getAllByRole('columnheader');
      if (isRegistered) {
        expect(table).toHaveAttribute('aria-colcount', '12');
        expect(headers.length).toBeLessThan(12);
      } else {
        expect(table).not.toHaveAttribute('aria-colcount');
        expect(headers).toHaveLength(12);
      }
      combined.unmount();
    }
  });
  it('does not warn for valid bounded windowing', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Fixture reason="none" />);
    expect(warning).not.toHaveBeenCalled();
  });
});
