// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableAccessibility.test.tsx
 * @input Table, the accessibility slot, test modules, React testing utilities
 * @output Functional tests for the accessibility slot: resolution, activity,
 *   the pipeline join, remounts and development diagnostics
 * @position Test file; validates the Table accessibility slot through Table,
 *   with modules written for the test
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, render, screen} from '@testing-library/react';
import {Table} from './Table';
import type {
  BodyRowRenderProps,
  TableAccessibilityMode,
  TableAccessibilityModule,
  TableColumn,
  TablePlugin,
} from './types';
import {TableBody} from './TableBody';
import {TableRow} from './TableRow';
import {TableCell} from './TableCell';
import {useTableColumnsVirtualization} from './plugins/virtualization/useTableColumnsVirtualization';

interface Person extends Record<string, unknown> {
  id: string;
  name: string;
}

const people: Person[] = [
  {id: 'a', name: 'Alice'},
  {id: 'b', name: 'Bob'},
  {id: 'c', name: 'Carol'},
];

const columns: TableColumn<Person>[] = [{key: 'name', header: 'Name'}];

/** A grid-mode runtime that marks the table and its rows. */
function testGridPlugin<T extends Record<string, unknown>>(): TablePlugin<T> {
  return {
    rowModel: 'flat',
    transformTable: props => ({
      ...props,
      htmlProps: {...props.htmlProps, role: 'grid'},
    }),
    transformBodyRow: props => ({
      ...props,
      htmlProps: {...props.htmlProps, 'data-test-module': 'grid'},
    }),
  };
}

const testGrid: TableAccessibilityModule = Object.freeze({
  mode: 'grid',
  plugin: testGridPlugin,
});

const treeGridLike: TableAccessibilityModule = {
  mode: 'treeGrid',
  plugin: () => ({}),
};

function warnings(warn: {mock: {calls: unknown[][]}}, text: string) {
  return warn.mock.calls.filter(call => call.join(' ').includes(text));
}

function rowNamed(name: string): HTMLTableRowElement {
  const row = screen.getByText(name).closest('tr');
  if (row == null) {
    throw new Error(`No row for ${name}`);
  }
  return row;
}

function SlotTable({
  data = people,
  plugins,
  accessibility = testGrid,
  idKey = 'id',
  label = 'People',
  role,
}: {
  data?: Person[];
  plugins?: Record<string, TablePlugin<Person>>;
  /** `'absent'` passes no module, so plugin defaults apply. */
  accessibility?: TableAccessibilityModule | null | 'absent';
  idKey?: 'id' | null;
  label?: string | null;
  role?: string;
}) {
  return (
    <Table
      data={data}
      columns={columns}
      idKey={idKey ?? undefined}
      aria-label={label ?? undefined}
      plugins={plugins}
      accessibility={accessibility === 'absent' ? undefined : accessibility}
      role={role}
    />
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Table accessibility slot: resolution (FR1, FR2)', () => {
  it('resolves the prop, then null, then the first plugin default', () => {
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: testGrid},
    };
    const view = render(
      <SlotTable plugins={{offersGrid}} accessibility="absent" />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
    view.rerender(<SlotTable plugins={{offersGrid}} accessibility={null} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    view.rerender(
      <SlotTable plugins={{offersGrid}} accessibility={testGrid} />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('accepts a module written by hand', () => {
    const handWritten = {mode: 'grid', plugin: testGridPlugin};
    render(
      <SlotTable accessibility={handWritten as TableAccessibilityModule} />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('treats a malformed object as no module, with one diagnostic', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <SlotTable accessibility={{mode: 'list', plugin: () => ({})} as never} />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(warnings(warn, 'not a module')).toHaveLength(1);
  });

  it('keeps the first of two disagreeing plugin defaults and warns once, naming both', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: testGrid},
    };
    const offersTree: TablePlugin<Person> = {
      accessibility: {defaultModule: treeGridLike},
    };
    render(
      <SlotTable plugins={{offersGrid, offersTree}} accessibility="absent" />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
    const calls = warnings(warn, 'different modes');
    expect(calls).toHaveLength(1);
    expect(calls[0].join(' ')).toContain('"offersGrid"');
    expect(calls[0].join(' ')).toContain('"offersTree"');
  });

  it('gives no warning for two plugin defaults of the same mode', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const first: TablePlugin<Person> = {
      accessibility: {defaultModule: testGrid},
    };
    const second: TablePlugin<Person> = {
      accessibility: {defaultModule: {...testGrid}},
    };
    render(<SlotTable plugins={{first, second}} accessibility="absent" />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(warnings(warn, 'different modes')).toHaveLength(0);
  });
});

describe('Table accessibility slot: activity (FR5)', () => {
  it('keeps a caller module inert without unique keys, with a diagnostic', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<SlotTable idKey={null} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(rowNamed('Alice')).not.toHaveAttribute('data-test-module');
    expect(warnings(warn, 'no explicit idKey')).toHaveLength(1);
  });

  it('keeps a caller module inert with a caller role, and keeps that role', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {container} = render(<SlotTable role="presentation" />);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(container.querySelector('table')).toHaveAttribute(
      'role',
      'presentation',
    );
    expect(warnings(warn, 'caller role')).toHaveLength(1);
  });

  it('keeps a caller tree grid module inert without tree facts, with a diagnostic', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<SlotTable accessibility={treeGridLike} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(warnings(warn, 'tree facts')).toHaveLength(1);
  });

  it('keeps an inert plugin default silent', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: testGrid},
    };
    render(
      <SlotTable idKey={null} plugins={{offersGrid}} accessibility="absent" />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(warnings(warn, 'accessibility module')).toHaveLength(0);
  });

  it('turns inert in place when the keys stop being unique', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const view = render(<SlotTable />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    const alice = rowNamed('Alice');
    view.rerender(<SlotTable data={[...people, {id: 'a', name: 'Ann'}]} />);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(rowNamed('Alice')).toBe(alice);
    expect(alice).not.toHaveAttribute('data-test-module');
  });

  it('counts keys as the Table renders them: 0 and "0" are one key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <Table
        data={[
          {id: 0, name: 'Alice'},
          {id: '0', name: 'Bob'},
        ]}
        columns={[{key: 'name', header: 'Name'}]}
        idKey="id"
        aria-label="People"
        accessibility={testGrid}
      />,
    );
    expect(screen.queryByRole('grid')).toBeNull();
    expect(warnings(warn, 'a row has no unique valid key')).toHaveLength(1);
  });

  it('counts function keys as the Table renders them: 0 and "0" are one key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <Table
        data={[
          {id: 0, name: 'Alice'},
          {id: '0', name: 'Bob'},
        ]}
        columns={[{key: 'name', header: 'Name'}]}
        idKey={item => item.id}
        aria-label="People"
        accessibility={testGrid}
      />,
    );
    expect(screen.queryByRole('grid')).toBeNull();
    expect(warnings(warn, 'a row has no unique valid key')).toHaveLength(1);
  });

  it('turns a module on for function keys 0 and "0" under virtualization, which renders them as two keys', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    function VirtualizedTable() {
      const virtualization = useTableColumnsVirtualization({
        initialViewportWidth: 400,
      });
      return (
        <Table
          data={[
            {id: 0, name: 'Alice'},
            {id: '0', name: 'Bob'},
          ]}
          columns={[{key: 'name', header: 'Name'}]}
          idKey={item => item.id}
          aria-label="People"
          accessibility={testGrid}
          virtualization={virtualization}
        />
      );
    }
    render(<VirtualizedTable />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(warnings(warn, 'a row has no unique valid key')).toHaveLength(0);
    expect(warnings(error, 'same key')).toHaveLength(0);
  });

  it('turns a module on for unique number keys from a function idKey', () => {
    render(
      <Table
        data={[
          {id: 0, name: 'Alice'},
          {id: 1, name: 'Bob'},
        ]}
        columns={[{key: 'name', header: 'Name'}]}
        idKey={item => item.id}
        aria-label="People"
        accessibility={testGrid}
      />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('keeps a module inert in children mode, without a diagnostic', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Table aria-label="People" accessibility={testGrid}>
        <TableBody>
          <TableRow>
            <TableCell>Alice</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(warnings(warn, 'accessibility module')).toHaveLength(0);
  });

  it('gives no empty-plugin warning to a plugin that only offers a module', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: testGrid},
    };
    render(<SlotTable plugins={{offersGrid}} accessibility="absent" />);
    expect(warnings(warn, "won't do anything")).toHaveLength(0);
  });

  it('checks keys privately: rows keep their released key status', () => {
    const statuses: string[] = [];
    const probe: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: (props, _item, _index, context) => {
        statuses.push(`${String(context?.key)}:${context?.identityStatus}`);
        return props;
      },
    };
    const twins = [
      {id: 'a', name: 'Alice'},
      {id: 'a', name: 'Bob'},
    ];
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const view = render(
      <SlotTable data={twins} plugins={{probe}} accessibility={null} />,
    );
    const without = [...statuses];
    view.unmount();
    statuses.length = 0;
    render(<SlotTable data={twins} plugins={{probe}} />);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(statuses).toEqual(without);
  });

  it('warns once for an active module without an accessible name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<SlotTable label={null} />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(warnings(warn, 'accessible name')).toHaveLength(1);
  });

  it('warns about a missing name beside a warning about disagreeing plugin defaults', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: testGrid},
    };
    const offersTree: TablePlugin<Person> = {
      accessibility: {defaultModule: treeGridLike},
    };
    render(
      <SlotTable
        plugins={{offersGrid, offersTree}}
        accessibility="absent"
        label={null}
      />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(warnings(warn, 'different modes')).toHaveLength(1);
    expect(warnings(warn, 'accessible name')).toHaveLength(1);
  });

  it('warns about a missing name beside a warning about a malformed prop', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const offersGrid: TablePlugin<Person> = {
      accessibility: {defaultModule: testGrid},
    };
    render(
      <Table
        data={people}
        columns={columns}
        idKey="id"
        plugins={{offersGrid}}
        accessibility={{mode: 'list', plugin: () => ({})} as never}
      />,
    );
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(warnings(warn, 'not a module')).toHaveLength(1);
    expect(warnings(warn, 'accessible name')).toHaveLength(1);
  });
});

describe('Table accessibility slot: pipeline and remounts (FR4)', () => {
  it('runs the module plugin after every named plugin', () => {
    const order: string[] = [];
    const named: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: props => {
        order.push('named');
        return props;
      },
    };
    const ordered = {
      mode: 'grid',
      plugin: () => ({
        ...testGridPlugin(),
        transformBodyRow: (props: BodyRowRenderProps) => {
          order.push('module');
          return props;
        },
      }),
    } as TableAccessibilityModule;
    render(
      <SlotTable
        data={[people[0]]}
        plugins={{named}}
        accessibility={ordered}
      />,
    );
    expect(order).toEqual(['named', 'module']);
  });

  it('tells plugins the mode in effect through the render context', () => {
    const seen: (TableAccessibilityMode | undefined)[] = [];
    const probe: TablePlugin<Person> = {
      rowModel: 'flat',
      transformBodyRow: (props, _item, _index, context) => {
        seen.push(context?.render.accessibility);
        return props;
      },
    };
    const view = render(<SlotTable data={[people[0]]} plugins={{probe}} />);
    expect(seen.at(-1)).toBe('grid');
    view.rerender(
      <SlotTable data={[people[0]]} plugins={{probe}} accessibility={null} />,
    );
    expect(seen.at(-1)).toBe('default');
  });

  it('keeps the mount for a new value with the same runtime, and remounts for another runtime', () => {
    const wrapped = {
      mode: 'grid',
      plugin: () => testGridPlugin(),
    } as TableAccessibilityModule;
    const view = render(<SlotTable accessibility={testGrid} />);
    const bob = rowNamed('Bob');
    view.rerender(<SlotTable accessibility={{...testGrid}} />);
    expect(rowNamed('Bob')).toBe(bob);
    view.rerender(<SlotTable accessibility={wrapped} />);
    expect(rowNamed('Bob')).not.toBe(bob);
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('remounts when the module changes mode with the same runtime', () => {
    const view = render(
      <SlotTable accessibility={{mode: 'grid', plugin: testGridPlugin}} />,
    );
    const bob = rowNamed('Bob');
    view.rerender(
      <SlotTable accessibility={{mode: 'treeGrid', plugin: testGridPlugin}} />,
    );
    expect(rowNamed('Bob')).not.toBe(bob);
  });

  it("applies an active module's column transform after the named plugins", () => {
    const named: TablePlugin<Person> = {
      transformColumns: cols => [...cols, {key: 'named', header: 'Named'}],
    };
    const withColumn = {
      mode: 'grid',
      plugin: () => ({
        ...testGridPlugin(),
        transformColumns: (cols: TableColumn<Person>[]) => [
          ...cols,
          {key: 'module', header: 'Module'},
        ],
      }),
    } as TableAccessibilityModule;
    const view = render(
      <SlotTable plugins={{named}} accessibility={withColumn} />,
    );
    const headers = () =>
      screen.getAllByRole('columnheader').map(cell => cell.textContent);
    expect(headers()).toEqual(['Name', 'Named', 'Module']);
    view.rerender(
      <SlotTable plugins={{named}} accessibility={withColumn} idKey={null} />,
    );
    expect(headers()).toEqual(['Name', 'Named']);
  });

  it('remounts when the module goes away', () => {
    const view = render(<SlotTable />);
    const bob = rowNamed('Bob');
    view.rerender(<SlotTable accessibility={null} />);
    expect(rowNamed('Bob')).not.toBe(bob);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('keeps an active module role when the caller passes role={undefined}', () => {
    render(<SlotTable role={undefined} />);
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('keeps the released role precedence for a plugin without a module', () => {
    const roleSetter: TablePlugin<Person> = {
      transformTable: props => ({
        ...props,
        htmlProps: {...props.htmlProps, role: 'grid'},
      }),
    };
    const {container} = render(
      <SlotTable
        plugins={{roleSetter}}
        accessibility={null}
        role={undefined}
      />,
    );
    expect(container.querySelector('table')).not.toHaveAttribute('role');
  });
});
