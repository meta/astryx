// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableFiltering.test.tsx
 * @input useTableFiltering, Table, React testing utilities
 * @output Functional tests for the filtering plugin
 * @position Test file; validates filter rendering, interaction, and accessibility
 */

import {describe, it, expect, vi} from 'vitest';
import {useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {FormLayout} from '../../../FormLayout/FormLayout';
import {Table} from '../../Table';
import {useTableFiltering, toSearchFilters} from './useTableFiltering';
import {useTableSortable} from '../sortable/useTableSortable';
import type {TableSortState} from '../sortable/useTableSortable';
import type {
  TableFilterState,
  TableFilterVariant,
  TableFilterValue,
} from './useTableFiltering';
import type {PowerSearchConfig} from '../../../PowerSearch/types';
import type {TableColumn} from '../../types';

// =============================================================================
// Test Data
// =============================================================================

interface TestRow extends Record<string, unknown> {
  id: string;
  name: string;
  status: string;
  age: number;
  tags: string;
}

const testData: TestRow[] = [
  {id: '1', name: 'Alice', status: 'active', age: 30, tags: 'admin'},
  {id: '2', name: 'Bob', status: 'inactive', age: 25, tags: 'user'},
  {id: '3', name: 'Charlie', status: 'active', age: 35, tags: 'user'},
];

// =============================================================================
// Shared PowerSearch Config
// =============================================================================

const statusOptions = [
  {value: 'active', label: 'Active'},
  {value: 'inactive', label: 'Inactive'},
];

const tagOptions = [
  {value: 'admin', label: 'Admin'},
  {value: 'user', label: 'User'},
];

const searchConfig: PowerSearchConfig = {
  name: 'test',
  fields: [
    {
      key: 'name',
      label: 'Name',
      defaultOperator: 'contains',
      operators: [
        {key: 'contains', label: 'contains', value: {type: 'string'}},
      ],
    },
    {
      key: 'status',
      label: 'Status',
      defaultOperator: 'is',
      operators: [
        {key: 'is', label: 'is', value: {type: 'enum', values: statusOptions}},
      ],
    },
    {
      key: 'age',
      label: 'Age',
      defaultOperator: 'equals',
      operators: [
        {
          key: 'equals',
          label: 'equals',
          value: {type: 'integer', minValue: 0, maxValue: 120},
        },
      ],
    },
    {
      key: 'tags',
      label: 'Tags',
      defaultOperator: 'includes',
      operators: [
        {
          key: 'includes',
          label: 'includes',
          value: {type: 'enum_list', values: tagOptions},
        },
      ],
    },
  ],
};

// =============================================================================
// Test Columns
// =============================================================================

const defaultColumns: TableColumn<TestRow>[] = [
  {key: 'name', header: 'Name', filter: 'name'},
  {key: 'status', header: 'Status', filter: 'status'},
  {key: 'age', header: 'Age', filter: 'age'},
];

const allFilterColumns: TableColumn<TestRow>[] = [
  {key: 'name', header: 'Name', filter: 'name'},
  {key: 'status', header: 'Status', filter: 'status'},
  {key: 'age', header: 'Age', filter: 'age'},
  {key: 'tags', header: 'Tags', filter: 'tags'},
];

// =============================================================================
// Test Helper Component
// =============================================================================

function FilterTable({
  columns = defaultColumns,
  variant = 'popover' as TableFilterVariant,
  config = searchConfig,
}) {
  const [filters, setFilters] = useState<TableFilterState>({});

  const filterPlugin = useTableFiltering<TestRow>({
    filters,
    onFilterChange: (key: string, value: TableFilterValue | null) => {
      setFilters(prev => {
        if (value == null) {
          const {[key]: _removed, ...next} = prev;
          return next;
        }
        return {...prev, [key]: value};
      });
    },
    variant,
    searchConfig: config,
  });

  return (
    <>
      <Table
        data={testData}
        columns={columns}
        idKey="id"
        plugins={{filter: filterPlugin}}
      />
      <output data-testid="filters">{JSON.stringify(filters)}</output>
    </>
  );
}

// =============================================================================
// Tests
// =============================================================================

describe('useTableFiltering', () => {
  describe('popover variant — rendering', () => {
    it('renders filter icon for filterable columns', () => {
      render(<FilterTable />);
      const filterButtons = screen.getAllByRole('button', {name: /Filter /});
      expect(filterButtons).toHaveLength(3);
    });

    it('renders no filter icon for columns without filter config', () => {
      const noFilterColumns: TableColumn<TestRow>[] = [
        {key: 'name', header: 'Name'},
        {key: 'status', header: 'Status'},
      ];
      render(<FilterTable columns={noFilterColumns} />);
      expect(screen.queryAllByLabelText(/Filter /)).toHaveLength(0);
    });

    it('filter trigger button is clickable', async () => {
      const user = userEvent.setup();
      render(<FilterTable />);
      const filterButton = screen.getByRole('button', {name: 'Filter Name'});
      await user.click(filterButton);
      // Button exists and is interactive
      expect(filterButton).toBeInTheDocument();
    });
  });

  describe('inline variant — rendering', () => {
    it('renders inline filter controls', () => {
      render(<FilterTable variant="inline" />);
      const textInputs = screen.getAllByRole('textbox');
      expect(textInputs.length).toBeGreaterThanOrEqual(1);
    });

    it('renders text input for string field', () => {
      render(<FilterTable variant="inline" />);
      const textInputs = screen.getAllByPlaceholderText(/^Filter /);
      expect(textInputs.length).toBeGreaterThanOrEqual(1);
    });

    it('renders number input for integer field', () => {
      render(<FilterTable variant="inline" />);
      const numberInputs = screen.getAllByRole('spinbutton');
      expect(numberInputs.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('inline variant — interaction', () => {
    it('updates text filter on type', async () => {
      const user = userEvent.setup();
      render(<FilterTable variant="inline" />);
      const textInputs = screen.getAllByPlaceholderText(/^Filter /);
      await user.type(textInputs[0], 'Alice');
      expect(textInputs[0]).toHaveValue('Alice');
    });

    it('updates a number filter while typing', async () => {
      const user = userEvent.setup();
      render(<FilterTable variant="inline" />);
      const input = screen.getByRole('spinbutton', {name: 'Filter Age'});

      await user.type(input, '30');

      expect(screen.getByTestId('filters')).toHaveTextContent('{"age":30}');
    });

    it('restores the pre-edit number filter when an invalid draft blurs', async () => {
      const user = userEvent.setup();
      render(<FilterTable variant="inline" />);
      const input = screen.getByRole('spinbutton', {name: 'Filter Age'});

      await user.type(input, '3·');
      expect(screen.getByTestId('filters')).toHaveTextContent('{"age":3}');
      await user.tab();

      expect(screen.getByTestId('filters')).toHaveTextContent('{}');
    });

    it('restores the pre-edit number filter when Enter rejects a draft', async () => {
      const user = userEvent.setup();
      render(<FilterTable variant="inline" />);
      const input = screen.getByRole('spinbutton', {name: 'Filter Age'});

      await user.type(input, '3·');
      await user.keyboard('{Enter}');

      expect(input).toHaveValue('3·');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByTestId('filters')).toHaveTextContent('{}');
    });
  });

  describe('field reference forms', () => {
    it('supports object form { field, operator }', () => {
      const columns: TableColumn<TestRow>[] = [
        {
          key: 'name',
          header: 'Name',
          filter: {field: 'name', operator: 'contains'},
        },
      ];
      render(<FilterTable columns={columns} variant="inline" />);
      const textInputs = screen.getAllByPlaceholderText(/^Filter /);
      expect(textInputs.length).toBeGreaterThanOrEqual(1);
    });

    it('ignores unresolvable field references', () => {
      const columns: TableColumn<TestRow>[] = [
        {key: 'name', header: 'Name', filter: 'nonexistent_field'},
      ];
      expect(() => render(<FilterTable columns={columns} />)).not.toThrow();
    });
  });

  describe('toSearchFilters', () => {
    it('converts table filter state to PowerSearchFilter[]', () => {
      const filters: TableFilterState = {name: 'alice', status: 'active'};
      const result = toSearchFilters(filters, defaultColumns, searchConfig);
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        field: 'name',
        operator: 'contains',
        value: {type: 'string', value: 'alice'},
      });
      expect(result[1]).toEqual({
        field: 'status',
        operator: 'is',
        value: {type: 'enum', value: 'active'},
      });
    });

    it('skips columns with no filter value', () => {
      const filters: TableFilterState = {name: 'alice'};
      const result = toSearchFilters(filters, defaultColumns, searchConfig);
      expect(result).toHaveLength(1);
    });

    it('skips columns with no filter config', () => {
      const filters: TableFilterState = {name: 'alice'};
      const noFilterColumns = [{key: 'name', header: 'Name'}];
      const result = toSearchFilters(filters, noFilterColumns, searchConfig);
      expect(result).toHaveLength(0);
    });

    it('handles integer values', () => {
      const filters: TableFilterState = {age: 30};
      const result = toSearchFilters(filters, defaultColumns, searchConfig);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        field: 'age',
        operator: 'equals',
        value: {type: 'integer', value: 30},
      });
    });

    it('handles enum_list values', () => {
      const filters: TableFilterState = {tags: ['admin', 'user']};
      const result = toSearchFilters(filters, allFilterColumns, searchConfig);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        field: 'tags',
        operator: 'includes',
        value: {type: 'enum_list', value: ['admin', 'user']},
      });
    });
  });

  describe('plugin stability', () => {
    it('returns a referentially stable plugin object', () => {
      const plugins: ReturnType<typeof useTableFiltering>[] = [];

      function Capture() {
        const plugin = useTableFiltering({
          filters: {},
          onFilterChange: () => {},
          searchConfig,
        });
        plugins.push(plugin);
        return null;
      }

      const {rerender} = render(<Capture />);
      rerender(<Capture />);
      expect(plugins[0]).toBe(plugins[1]);
    });

    it('works with no filterable columns', () => {
      const noFilterColumns: TableColumn<TestRow>[] = [
        {key: 'name', header: 'Name'},
        {key: 'status', header: 'Status'},
      ];
      expect(() =>
        render(<FilterTable columns={noFilterColumns} />),
      ).not.toThrow();
    });
  });
});

describe('date filter editor inside a FormLayout', () => {
  it('keeps its own entry error timing under a blur-or-enter form default', () => {
    const config: PowerSearchConfig = {
      name: 'dates',
      fields: [
        {
          key: 'due',
          label: 'Due',
          defaultOperator: 'on',
          operators: [{key: 'on', label: 'on', value: {type: 'date_absolute'}}],
        },
      ],
    };
    render(
      <FormLayout defaultEntryErrorBehavior="blur-or-enter">
        <FilterTable
          columns={[{key: 'name', header: 'Due', filter: 'due'}]}
          variant="inline"
          config={config}
        />
      </FormLayout>,
    );
    const input = screen.getByRole('combobox', {name: /Due/});
    fireEvent.change(input, {target: {value: '02/31/2026'}});
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('inline filter fields inside a form', () => {
  const config: PowerSearchConfig = {
    name: 'entries',
    fields: [
      {
        key: 'at',
        label: 'At',
        defaultOperator: 'at',
        operators: [{key: 'at', label: 'at', value: {type: 'time'}}],
      },
      {
        key: 'due',
        label: 'Due',
        defaultOperator: 'on',
        operators: [{key: 'on', label: 'on', value: {type: 'date_absolute'}}],
      },
    ],
  };

  it.each([
    ['time', 'At', 'at', 'textbox', '25:99'],
    ['date', 'Due', 'due', 'combobox', 'tomorrowish'],
  ] as const)(
    'a rejected %s filter entry stops the submission of the form around the table, and the filter field takes focus',
    async (_kind, header, filter, role, rejected) => {
      const user = userEvent.setup();
      const onSubmit = vi.fn((event: {preventDefault(): void}) =>
        event.preventDefault(),
      );
      render(
        <form onSubmit={onSubmit}>
          <FilterTable
            columns={[{key: 'name', header, filter}]}
            variant="inline"
            config={config}
          />
          <button type="submit">Save</button>
        </form>,
      );
      const input = screen.getByRole(role, {name: `Filter ${header}`});
      await user.type(input, rejected);
      await user.click(screen.getByRole('button', {name: 'Save'}));
      expect(onSubmit).not.toHaveBeenCalled();
      expect(input).toHaveFocus();

      await user.clear(input);
      await user.click(screen.getByRole('button', {name: 'Save'}));
      expect(onSubmit).toHaveBeenCalledTimes(1);
    },
  );
});

/**
 * The CSS declarations that apply to an element's own classes. StyleX runs
 * with runtime injection under vitest, so the rules are in the document's
 * style sheets.
 */
function cssDeclarationsOf(el: Element): string[] {
  const classes = new Set(
    (el as HTMLElement).className.split(/\s+/).filter(Boolean),
  );
  const declarations: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      const text = rule.cssText;
      const brace = text.indexOf('{');
      if (brace === -1) {
        continue;
      }
      const selector = text.slice(0, brace).replaceAll(':not(#\\#)', '').trim();
      const match = /^\.([\w-]+)$/.exec(selector);
      if (!match || !classes.has(match[1])) {
        continue;
      }
      declarations.push(
        ...text
          .slice(brace + 1, text.lastIndexOf('}'))
          .split(';')
          .map(part => part.trim())
          .filter(Boolean),
      );
    }
  }
  return declarations;
}

function SortFilterTable({
  variant = 'popover',
  columns = [{key: 'name', header: 'Name', filter: 'name', sortable: true}],
}: {
  variant?: 'popover' | 'inline';
  columns?: TableColumn<TestRow>[];
} = {}) {
  const [sort, setSort] = useState<TableSortState>([]);
  const [filters, setFilters] = useState<TableFilterState>({});
  const sortPlugin = useTableSortable<TestRow>({sort, onSortChange: setSort});
  const filterPlugin = useTableFiltering<TestRow>({
    filters,
    onFilterChange: (key, value) =>
      setFilters(prev => ({...prev, [key]: value ?? undefined})),
    variant,
    searchConfig,
  });
  return (
    <Table
      data={testData}
      columns={columns}
      idKey="id"
      plugins={{sort: sortPlugin, filter: filterPlugin}}
    />
  );
}

describe('a sortable header with inline filter fields', () => {
  it('does not sort on a press on a filter field or the frame around its text box', async () => {
    const user = userEvent.setup();
    render(
      <SortFilterTable
        variant="inline"
        columns={[
          {key: 'name', header: 'Name', filter: 'name', sortable: true},
          {key: 'age', header: 'Age', filter: 'age', sortable: true},
        ]}
      />,
    );
    for (const name of ['Name', 'Age']) {
      const header = screen.getByRole('columnheader', {name});
      const field = header.querySelector('input') as HTMLInputElement;
      // The field's frame: the box around its text box that focuses it.
      const frame = field.closest('[data-pressable-container]');
      expect(frame).not.toBeNull();
      expect(frame).not.toBe(header);
      await user.click(field);
      await user.click(frame as HTMLElement);
      expect(header).not.toHaveAttribute('aria-sort');
    }
  });
});

describe('header with a filter button in a narrow column', () => {
  it('truncates the label only past the cell end padding, so the filter button stays inside its cell', () => {
    render(<SortFilterTable />);
    const filterButton = screen.getByRole('button', {name: /filter name/i});
    const sortButton = screen
      .getAllByRole('button')
      .find(b => b !== filterButton && b.closest('th') != null)!;
    // The Sort button follows the column label in the sort plugin's row.
    const sortRow = sortButton.parentElement!;
    const label = sortRow.parentElement!;
    const labelRow = label.parentElement!;

    expect(labelRow.contains(filterButton)).toBe(true);
    // The row may grow into the cell's end padding, never past the cell.
    expect(
      cssDeclarationsOf(labelRow).some(
        d =>
          d.startsWith('max-width: calc(100% +') &&
          d.includes('--_table-header-end-room'),
      ),
    ).toBe(true);
    expect(
      cssDeclarationsOf(filterButton.closest('th')!).some(d =>
        d.startsWith('--_table-header-end-room:'),
      ),
    ).toBe(true);
    expect(cssDeclarationsOf(label)).toEqual(
      expect.arrayContaining([
        '--_table-header-end-room: 0px',
        'min-width: 0',
        'overflow: hidden',
        'text-overflow: ellipsis',
      ]),
    );

    const sortLabel = sortRow.querySelector(':scope > span:not([hidden])')!;
    expect(cssDeclarationsOf(sortLabel)).toEqual(
      expect.arrayContaining(['overflow: hidden', 'text-overflow: ellipsis']),
    );
    expect(cssDeclarationsOf(sortButton)).toContain('flex-shrink: 0');
  });

  it('gives a Table nested in a last-column cell its own end room, not the outer cell end room', () => {
    render(
      <Table
        data={[{id: 'outer', label: 'Outer'}]}
        columns={[
          {key: 'label', header: 'Label'},
          {
            key: 'nested',
            header: 'Nested',
            renderCell: () => <SortFilterTable />,
          },
        ]}
        idKey="id"
      />,
    );
    const innerCell = screen
      .getByRole('button', {name: /filter name/i})
      .closest('th')!;
    // Every cell resets the edge inset; only a last-column cell sets it.
    expect(cssDeclarationsOf(innerCell)).toContain(
      '--_table-edge-inline-end: initial',
    );
  });
});
