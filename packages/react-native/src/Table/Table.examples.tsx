// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {Button} from '../Button/Button';
import {EmptyState} from '../EmptyState/EmptyState';
import {HStack} from '../HStack/HStack';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {StatusDot} from '../StatusDot/StatusDot';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {
  ComposedSample,
  ComposedWidthsSample,
  SAMPLE_PEOPLE,
} from './internal/samples';
import {
  pixel,
  proportional,
  Table,
  type TableProps,
  type TableSelection,
  type TableSortState,
} from './Table';

const NO_SORT: TableSortState = [];
import {TABLE_CONTRACT} from './Table.contract';
import {TableSelectionToolbar} from './TableSelectionToolbar';
import {useTableSelectionState} from './useTableSelectionState';

/** The invoice-style columns AstryxKit's InvoiceTable draws: a wide description, a secondary category, three figures. */
const LINE_COLUMNS = [
  {
    key: 'description',
    header: 'Description',
    width: proportional(1, {minWidth: 150}),
    sortable: true,
    isStackedTitle: true,
  },
  {key: 'category', header: 'Category', width: pixel(104), sortable: true},
  {
    key: 'quantity',
    header: 'Qty',
    width: pixel(64),
    align: 'end' as const,
    sortable: true,
  },
  {
    key: 'unitPrice',
    header: 'Rate',
    width: pixel(96),
    align: 'end' as const,
    sortable: true,
    compare: (
      a: Readonly<Record<string, unknown>>,
      b: Readonly<Record<string, unknown>>,
    ) => Number(a.rate) - Number(b.rate),
  },
  {
    key: 'amount',
    header: 'Amount',
    width: pixel(112),
    align: 'end' as const,
    sortable: true,
    compare: (
      a: Readonly<Record<string, unknown>>,
      b: Readonly<Record<string, unknown>>,
    ) => Number(a.total) - Number(b.total),
  },
];
const LINE_ROWS = [
  {
    id: 'l1',
    description: 'Design review and wireframes',
    category: 'Design',
    quantity: 12,
    unitPrice: '$140.00',
    rate: 140,
    amount: '$1,680.00',
    total: 1680,
  },
  {
    id: 'l2',
    description: 'Component library build-out',
    category: 'Engineering',
    quantity: 40,
    unitPrice: '$160.00',
    rate: 160,
    amount: '$6,400.00',
    total: 6400,
  },
  {
    id: 'l3',
    description: 'Accessibility audit',
    category: 'Research',
    quantity: 6,
    unitPrice: '$120.00',
    rate: 120,
    amount: '$720.00',
    total: 720,
  },
  {
    id: 'l4',
    description: 'Launch support',
    category: 'Engineering',
    quantity: 8,
    unitPrice: '$160.00',
    rate: 160,
    amount: '$1,280.00',
    total: 1280,
  },
];
/** The people columns with the selection checkbox column added by `selection`. */
const PEOPLE_COLUMNS = [
  {key: 'name', header: 'Name', sortable: true},
  {key: 'role', header: 'Role', sortable: true},
  {key: 'status', header: 'Status'},
  {key: 'tickets', header: 'Open', align: 'end' as const, sortable: true},
];

function RowPressSample(props: TableProps): React.JSX.Element {
  const [pressed, setPressed] = React.useState('');
  return (
    <VStack gap={2}>
      <Table
        {...props}
        onRowClick={row => setPressed(String(row.description))}
        rowAccessibility={() => ({hint: 'Opens the line’s details'})}
      />
      <Text type="supporting" color="secondary">
        {pressed === '' ? 'Press a row.' : `Pressed: ${pressed}`}
      </Text>
    </VStack>
  );
}

function SelectionSample(props: TableProps): React.JSX.Element {
  const [selectedKeys, setSelectedKeys] = React.useState<ReadonlySet<string>>(
    () => new Set(['bob']),
  );
  const {selectionConfig, selectionState} = useTableSelectionState({
    data: SAMPLE_PEOPLE,
    idKey: 'id',
    selectedKeys,
    setSelectedKeys,
  });
  return (
    <VStack gap={2}>
      <TableSelectionToolbar
        selection={selectionState}
        startContent={
          <Button
            label="Archive"
            size="sm"
            variant="secondary"
            onClick={selectionState.clearSelection}
          />
        }
      />
      <Table
        {...props}
        data={SAMPLE_PEOPLE}
        idKey="id"
        columns={PEOPLE_COLUMNS}
        selection={selectionConfig}
      />
    </VStack>
  );
}

/** A story's fixed selection (no state): the given keys are selected, presses change nothing. */
function fixedSelection(
  keys: ReadonlyArray<string>,
  mode: 'single' | 'multiple',
): TableSelection {
  const selected = new Set(keys);
  return {
    mode,
    getIsItemSelected: row => selected.has(String(row.id)),
    onSelectItem: () => undefined,
    onSelectAll: () => undefined,
    getIsAllSelected: () => false,
    getIsIndeterminate: () => selected.size > 0,
  };
}

/** Each column's floor fits its words (it grows with the text size), so eight of them run past a phone and scroll. */
const WIDE_FLOORS: Readonly<Record<string, number>> = {
  name: 132,
  role: 120,
  status: 96,
  tickets: 88,
  team: 104,
  location: 108,
  manager: 120,
  started: 92,
};
const WIDE_COLUMNS = Object.entries(WIDE_FLOORS).map(([key, minWidth]) => ({
  key,
  header: key[0]!.toUpperCase() + key.slice(1),
  width: proportional(1, {minWidth}),
}));
const WIDE_DATA = SAMPLE_PEOPLE.map(person => ({
  ...person,
  team: 'Platform',
  location: 'Remote',
  manager: 'Erin Park',
  started: '2021',
}));

const FIFTY_ROWS = Array.from({length: 50}, (_, index) => ({
  name: `Person ${index + 1}`,
  role: ['Engineer', 'Designer', 'PM'][index % 3]!,
  status: index % 4 === 0 ? 'Away' : 'Active',
}));
const LONG_ROWS = [
  {
    name: 'Alice Chen',
    role: 'Staff engineer on the platform infrastructure team, leading the storage migration',
    status: 'Active',
  },
  {
    name: 'Bartholomew Montgomery-Fitzgerald',
    role: 'Designer',
    status: 'Away until the second week of January',
  },
  {name: 'Carol Wu', role: 'PM', status: 'Active'},
];

export const examples = defineExamples<TableProps>({
  name: 'Table',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'plugins are web-only (their type is not portable): sorting, selection, filtering and row press are library props in core’s shapes instead (sort/onSortChange with TableSortState, selection with the useTableSelection config, columns[].filter + useTableFilters, onRowClick); the first sort entry sorts (no multi-sort); pagination, column settings and tree data are not offered',
    },
    {
      kind: 'missing',
      text: 'rows are not virtualized; the header sticks only when the table owns its vertical scroll (maxHeight + hasStickyHeader), not while the page scrolls',
    },
    {
      kind: 'missing',
      text: 'columns cannot be resized by a drag (a wide-screen affordance AstryxKit gets from the Mac system Table); widths are the columns’ pixel()/proportional() values',
    },
    {
      kind: 'missing',
      text: 'idKey takes a property name only; the function arm is not offered (it has no portable form)',
    },
    {
      kind: 'missing',
      text: 'an empty data array draws the catalog’s "No rows" line unless the caller passes `emptyState` (the table does not compose EmptyState itself)',
    },
    {
      kind: 'missing',
      text: 'truncated default cells show no tooltip with the full words',
    },
    {
      kind: 'missing',
      text: 'children-mode columns are sized from the header cells’ `width` (equal shares without one): no content-based column sizing',
    },
    {
      kind: 'platform',
      text: 'rowIndexStart and rowCount are web-only: React Native has no row-position accessibility properties',
    },
    {
      kind: 'platform',
      text: 'React Native 0.88 has no table, row, cell or column-header semantics on either platform: header-row cells are heading elements, and a body or footer row whose cells are all words (or a Badge/StatusDot label) is one element read with each cell’s column name (“Name: Alice Chen, Role: Engineer”). A row with a control in a cell keeps its cells separate (one element would swallow the control), each word cell named with its column. Other non-word content adds nothing to the row’s name, and no row or column position (“row 2 of 5”) is read.',
    },
  ],
  nativeAdditions: ['stacked rows'],
  platforms: ['ios', 'android'],
  covers: [
    'TableHeader',
    'TableBody',
    'TableFooter',
    'TableRow',
    'TableCell',
    'TableHeaderCell',
  ],
  grid: ['density', 'dividers', 'verticalAlign', 'textOverflow'],
  examples: [
    {
      id: 'default',
      title: 'Table',
      props: {...seed<TableProps>('Table', TABLE_CONTRACT)},
      render: props => <Table {...props} />,
    },
    {
      id: 'rich-cells',
      title: 'Widths, alignment and rich cells',
      description:
        'pixel() and proportional() size the columns; renderCell draws a status dot and a badge.',
      props: {
        data: SAMPLE_PEOPLE,
        idKey: 'id',
        isStriped: true,
        columns: [
          {
            key: 'name',
            header: 'Name',
            width: proportional(2, {minWidth: 104}),
          },
          {
            key: 'status',
            header: 'Status',
            width: proportional(1, {minWidth: 96}),
            renderCell: row => (
              <HStack gap={1} vAlign="center">
                <StatusDot
                  variant={row.status === 'Active' ? 'success' : 'warning'}
                  label={String(row.status)}
                />
                <Text>{String(row.status)}</Text>
              </HStack>
            ),
          },
          {
            key: 'tickets',
            header: 'Open',
            width: pixel(88),
            align: 'end',
            renderCell: row => (
              <Badge label={String(row.tickets)} variant="info" />
            ),
          },
        ],
      },
      source: [
        '<Table',
        '  data={SAMPLE_PEOPLE}',
        '  idKey="id"',
        '  isStriped',
        '  columns={[',
        '    {',
        '      key: "name",',
        '      header: "Name",',
        '      width: {kind: "proportional", weight: 2, minWidth: 104},',
        '    },',
        '    {',
        '      key: "status",',
        '      header: "Status",',
        '      width: {kind: "proportional", weight: 1, minWidth: 96},',
        '      renderCell: () => …,',
        '    },',
        '    {',
        '      key: "tickets",',
        '      header: "Open",',
        '      width: {kind: "pixel", width: 88},',
        '      align: "end",',
        '      renderCell: () => …,',
        '    },',
        '  ]}',
        '/>',
      ].join('\n'),
      render: props => <Table {...props} />,
    },
    {
      id: 'wide',
      title: 'Wider than the screen',
      description:
        'When the column floors no longer fit, the table scrolls sideways.',
      props: {
        data: WIDE_DATA,
        columns: WIDE_COLUMNS,
        idKey: 'id',
        textOverflow: 'truncate',
      },
      source: [
        '<Table',
        '  data={WIDE_DATA}',
        '  columns={WIDE_COLUMNS}',
        '  idKey="id"',
        '  textOverflow="truncate"',
        '/>',
      ].join('\n'),
      render: props => <Table {...props} />,
    },
    {
      id: 'sortable',
      title: 'Sortable headings',
      description:
        'A heading sorts its column: ascending, then descending, then off. The rows sort here; a controlled `sort` with `isSortedExternally` leaves them to the caller.',
      props: {
        data: LINE_ROWS,
        idKey: 'id',
        columns: LINE_COLUMNS,
        defaultSort: [{sortKey: 'amount', direction: 'descending'}],
        textOverflow: 'truncate',
      },
      source: [
        '<Table',
        '  data={LINE_ROWS}',
        '  idKey="id"',
        '  columns={LINE_COLUMNS}',
        '  textOverflow="truncate"',
        '  sort={[{sortKey: "amount", direction: "descending"}]}',
        '  onSortChange={setSort}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [sort = NO_SORT, setSort] = state.useValue(
          'sort',
          props.defaultSort ?? NO_SORT,
        );
        const rest: TableProps = {...props};
        delete rest.defaultSort;
        return <Table {...rest} sort={sort} onSortChange={setSort} />;
      },
    },
    {
      id: 'row-press',
      title: 'Pressable rows',
      description:
        'onRowClick makes each row one button (AstryxKit’s InvoiceLineRow): named by the description, its other cells as the value, the hint from rowAccessibility.',
      props: {
        data: LINE_ROWS,
        idKey: 'id',
        columns: LINE_COLUMNS,
        textOverflow: 'truncate',
      },
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <Table',
        '    data={LINE_ROWS}',
        '    idKey="id"',
        '    columns={LINE_COLUMNS}',
        '    textOverflow="truncate"',
        '    onRowClick={() => …}',
        '    rowAccessibility={() => …}',
        '  />',
        '  <Text type="supporting" color="secondary">',
        '    Press a row.',
        '  </Text>',
        '</VStack>',
      ].join('\n'),
      render: props => <RowPressSample {...props} />,
    },
    {
      id: 'selection',
      title: 'Selection with a toolbar',
      description:
        'useTableSelectionState feeds the Table’s `selection` (a checkbox column with select-all) and the TableSelectionToolbar.',
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <TableSelectionToolbar',
        '    selection={{',
        '      selectedKeys: ["bob"],',
        '      selectedCount: 1,',
        '      hasSelection: true,',
        '      clearSelection: () => …,',
        '    }}',
        '    startContent={',
        '      <Button',
        '        label="Archive"',
        '        size="sm"',
        '        variant="secondary"',
        '        onClick={() => …}',
        '      />',
        '    }',
        '  />',
        '  <Table',
        '    data={LINE_ROWS}',
        '    idKey="id"',
        '    columns={[',
        '      {key: "name", header: "Name", sortable: true},',
        '      {key: "role", header: "Role", sortable: true},',
        '      {key: "status", header: "Status"},',
        '      {',
        '        key: "tickets",',
        '        header: "Open",',
        '        align: "end",',
        '        sortable: true,',
        '      },',
        '    ]}',
        '    selection={{',
        '      getIsItemSelected: () => …,',
        '      onSelectItem: () => …,',
        '      onSelectAll: () => …,',
        '      getIsAllSelected: () => …,',
        '      getIsIndeterminate: () => …,',
        '      getIsItemSelectable: () => …,',
        '      getIsItemEnabled: () => …,',
        '      mode: "multiple",',
        '    }}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => <SelectionSample {...props} />,
    },
    {
      id: 'stacked',
      title: 'Stacked rows on a narrow table',
      description:
        'Below `stackBelow` the rows are cards (title, then label: value lines) with a Sort menu, as AstryxKit’s DashTable and InvoiceCards on a phone.',
      props: {
        data: LINE_ROWS,
        idKey: 'id',
        columns: LINE_COLUMNS,
        stackBelow: 10000,
        defaultSort: [{sortKey: 'amount', direction: 'descending'}],
      },
      source: [
        '<Table',
        '  data={LINE_ROWS}',
        '  idKey="id"',
        '  columns={LINE_COLUMNS}',
        '  stackBelow={10000}',
        '  defaultSort={[{sortKey: "amount", direction: "descending"}]}',
        '  onRowClick={() => …}',
        '/>',
      ].join('\n'),
      render: props => <Table {...props} onRowClick={() => undefined} />,
    },
    {
      id: 'sticky-header',
      title: 'Sticky header in a bounded table',
      description:
        'With maxHeight the rows scroll inside the table and the header stays.',
      props: {
        data: FIFTY_ROWS,
        isStriped: true,
        maxHeight: 240,
        hasStickyHeader: true,
      },
      source: [
        '<Table data={FIFTY_ROWS} isStriped maxHeight={240} hasStickyHeader />',
      ].join('\n'),
      render: props => <Table {...props} />,
    },
    {
      id: 'states',
      title: 'Loading and empty',
      description:
        'isLoading draws skeleton rows; an empty data array shows `emptyState`.',
      props: {
        data: [],
        columns: PEOPLE_COLUMNS,
        emptyState: (
          <EmptyState
            title="No people yet"
            description="Invite someone to see them here."
            icon="users"
            isCompact
          />
        ),
      },
      source: [
        '<Table',
        '  data={[]}',
        '  columns={[',
        '    {key: "name", header: "Name", sortable: true},',
        '    {key: "role", header: "Role", sortable: true},',
        '    {key: "status", header: "Status"},',
        '    {key: "tickets", header: "Open", align: "end", sortable: true},',
        '  ]}',
        '  emptyState={<EmptyState title="No people yet" description="Invite someone to see them here." icon="users" isCompact />}',
        '/>',
      ].join('\n'),
      render: props => <Table {...props} />,
    },
    {
      id: 'children-widths',
      title: 'Composed with column widths and sorting',
      description:
        'In children mode the header cells carry `width`, `align` and `sortKey`; the body cells follow.',
      props: {},
      source: [
        '<Table',
        '  sort={[]}',
        '  onSortChange={setSort}',
        '  isSortedExternally',
        '>',
        '  <TableHeader>',
        '    <TableRow>',
        '      <TableHeaderCell',
        '        width={{kind: "proportional", weight: 1, minWidth: 150}}',
        '        sortKey="item"',
        '      >',
        '        Item',
        '      </TableHeaderCell>',
        '      <TableHeaderCell',
        '        width={{kind: "pixel", width: 72}}',
        '        align="end"',
        '        sortKey="qty"',
        '      >',
        '        Qty',
        '      </TableHeaderCell>',
        '      <TableHeaderCell',
        '        width={{kind: "pixel", width: 104}}',
        '        align="end"',
        '      >',
        '        Price',
        '      </TableHeaderCell>',
        '    </TableRow>',
        '  </TableHeader>',
        '  <TableBody>',
        '    <TableRow>',
        '      <TableCell>Notebook</TableCell>',
        '      <TableCell>{2}</TableCell>',
        '      <TableCell>$8.00</TableCell>',
        '    </TableRow>',
        '    <TableRow>',
        '      <TableCell>Pens</TableCell>',
        '      <TableCell>{10}</TableCell>',
        '      <TableCell>$4.50</TableCell>',
        '    </TableRow>',
        '    <TableRow>',
        '      <TableCell>Stapler</TableCell>',
        '      <TableCell>{1}</TableCell>',
        '      <TableCell>$12.00</TableCell>',
        '    </TableRow>',
        '  </TableBody>',
        '</Table>',
      ].join('\n'),
      render: (props, state) => {
        const [sort = NO_SORT, setSort] = state.useValue(
          'sort',
          props.sort ?? NO_SORT,
        );
        return <ComposedWidthsSample sort={sort} onSortChange={setSort} />;
      },
    },
    {
      id: 'children-mode',
      title: 'Composed from parts',
      description:
        'TableHeader, TableBody and TableFooter hold TableRow and TableCell; the footer sums the body.',
      props: {},
      source: [
        '<Table>',
        '  <TableHeader>',
        '    <TableRow>',
        '      <TableHeaderCell>Item</TableHeaderCell>',
        '      <TableHeaderCell>Qty</TableHeaderCell>',
        '      <TableHeaderCell>Price</TableHeaderCell>',
        '    </TableRow>',
        '  </TableHeader>',
        '  <TableBody>',
        '    <TableRow>',
        '      <TableCell>Notebook</TableCell>',
        '      <TableCell>2</TableCell>',
        '      <TableCell>$8.00</TableCell>',
        '    </TableRow>',
        '    <TableRow>',
        '      <TableCell>Pens</TableCell>',
        '      <TableCell>10</TableCell>',
        '      <TableCell>$4.50</TableCell>',
        '    </TableRow>',
        '  </TableBody>',
        '  <TableFooter>',
        '    <TableRow>',
        '      <TableCell>Total</TableCell>',
        '      <TableCell>12</TableCell>',
        '      <TableCell>$12.50</TableCell>',
        '    </TableRow>',
        '  </TableFooter>',
        '</Table>',
      ].join('\n'),
      render: () => <ComposedSample />,
    },
  ],
  stories: [
    {id: 'striped', label: 'Striped rows', props: {isStriped: true}},
    {
      id: 'sortable-unsorted',
      label: 'Sortable, nothing sorted',
      example: 'sortable',
      props: {defaultSort: []},
    },
    {
      id: 'sortable-ascending',
      label: 'Sorted ascending by description',
      example: 'sortable',
      props: {defaultSort: [{sortKey: 'description', direction: 'ascending'}]},
    },
    {
      id: 'sortable-filter',
      label: 'A column with an active filter',
      example: 'sortable',
      props: {
        columns: LINE_COLUMNS.map(column =>
          column.key === 'category'
            ? {
                ...column,
                filter: {
                  isActive: true,
                  content: <Text>Category filter editor</Text>,
                },
              }
            : column,
        ),
      },
    },
    {
      id: 'single-selection',
      label: 'Single selection on press',
      props: {
        data: SAMPLE_PEOPLE,
        idKey: 'id',
        columns: PEOPLE_COLUMNS,
        selection: fixedSelection(['carol'], 'single'),
      },
    },
    {
      id: 'stacked-selection',
      label: 'Stacked with a multiple selection',
      example: 'stacked',
      props: {selection: fixedSelection(['l2'], 'multiple')},
    },
    {
      id: 'stacked-custom',
      label: 'Stacked with a custom card',
      example: 'stacked',
      props: {
        renderStackedRow: row => (
          <Text weight="semibold">{`${String(row.description)} — ${String(row.amount)}`}</Text>
        ),
      },
    },
    {
      id: 'loading',
      label: 'Loading rows',
      example: 'states',
      props: {isLoading: true},
    },
    {
      id: 'empty-default',
      label: 'Empty with the default line',
      example: 'states',
      props: {emptyState: undefined},
    },
    {
      id: 'stacked-narrow-width',
      label: 'Stacked below 640 (stacks on a phone, a grid on a tablet)',
      example: 'stacked',
      props: {stackBelow: 640},
    },
    {
      id: 'scaled-pixel',
      label: 'Fixed widths that grow with the text size',
      props: {
        data: LINE_ROWS,
        idKey: 'id',
        columns: LINE_COLUMNS.map(column =>
          column.key === 'category'
            ? {...column, width: pixel(104, {maxTextScale: 1.3})}
            : column,
        ),
      },
    },
    {id: 'hover', label: 'Hover highlight', props: {hasHover: true}},
    {id: 'empty', label: 'No rows', props: {data: []}},
    {
      id: 'one-row',
      label: 'One row',
      props: {data: [{name: 'Alice Chen', role: 'Engineer', status: 'Active'}]},
    },
    {
      id: 'fifty-rows',
      label: 'Fifty rows',
      props: {data: FIFTY_ROWS, isStriped: true},
    },
    {
      id: 'long-text',
      label: 'Long cell text, wrapping',
      props: {data: LONG_ROWS},
    },
    {
      id: 'long-text-truncated',
      label: 'Long cell text, truncated',
      props: {data: LONG_ROWS, textOverflow: 'truncate'},
    },
    {
      id: 'long-text-top',
      label: 'Long cell text, top aligned',
      props: {data: LONG_ROWS, verticalAlign: 'top', dividers: 'grid'},
    },
    {
      id: 'long-text-bottom',
      label: 'Long cell text, bottom aligned',
      props: {data: LONG_ROWS, verticalAlign: 'bottom', dividers: 'grid'},
    },
    {
      id: 'unbroken',
      label: 'One long unbroken value',
      props: {
        data: [
          {
            name: 'Alice Chen',
            role: 'https://example.com/people/alice-chen/roles/engineering-platform-infrastructure',
            status: 'Active',
          },
          {name: 'Bob Smith', role: 'Designer', status: 'Active'},
        ],
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Arabic and Chinese values',
      props: {
        data: [
          {name: '李小龍', role: '工程师', status: '在线'},
          {name: 'مرحبا بالعالم', role: 'مصممة', status: 'نشط'},
          {name: 'Carol Wu', role: 'PM', status: 'Away'},
        ],
      },
    },
    {
      id: 'missing-values',
      label: 'Missing and empty values',
      props: {
        data: [
          {name: 'Alice Chen', role: '', status: 'Active'},
          {name: 'Bob Smith', status: 'Active'},
          {name: '', role: 'PM', status: ''},
        ],
      },
    },
    {
      id: 'striped-compact-grid',
      label: 'Striped, compact, grid dividers',
      props: {isStriped: true, density: 'compact', dividers: 'grid'},
    },
    {
      id: 'spacious-no-dividers',
      label: 'Spacious without dividers',
      props: {density: 'spacious', dividers: 'none'},
    },
    {
      id: 'wide-striped',
      label: 'Wider than the screen, striped',
      example: 'wide',
      props: {isStriped: true},
    },
    {
      id: 'wide-wrapping',
      label: 'Wider than the screen, wrapping',
      example: 'wide',
      props: {textOverflow: 'wrap'},
    },
    {
      id: 'rich-cells-truncated',
      label: 'Rich cells, truncated',
      example: 'rich-cells',
      props: {textOverflow: 'truncate', density: 'compact'},
    },
    {
      id: 'single-column',
      label: 'One column',
      props: {columns: [{key: 'name', header: 'Name'}]},
    },
    {
      id: 'zero-counts',
      label: 'Zero and large counts',
      props: {
        data: [
          {id: 'a', name: 'Alice Chen', tickets: 0},
          {id: 'b', name: 'Bob Smith', tickets: 1234567},
          {id: 'c', name: 'Carol Wu', tickets: -3},
        ],
        idKey: 'id',
        columns: [
          {key: 'name', header: 'Name'},
          {key: 'tickets', header: 'Open tickets', align: 'end'},
        ],
      },
    },
  ],
});
