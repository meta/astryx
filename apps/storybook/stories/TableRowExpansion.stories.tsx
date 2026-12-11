// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback, useMemo, useRef, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {
  Table,
  useTableRowExpansion,
  useTableStickyColumns,
  pixel,
  proportional,
} from '@astryxdesign/core/Table';
import {useAnimatedLayout} from '@astryxdesign/core/hooks';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Theme, defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';
import {VStack, HStack} from '@astryxdesign/core/Stack';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';

// =============================================================================
// Sample Data: orders with expandable detail panels
// =============================================================================

interface Order extends Record<string, unknown> {
  id: string;
  customer: string;
  status: string;
  total: string;
  placed: string;
  items: {name: string; qty: number; price: string}[];
}

const orders: Order[] = [
  {
    id: 'ord-1001',
    customer: 'Ada Lovelace',
    status: 'Shipped',
    total: '$248.00',
    placed: '2026-06-20',
    items: [
      {name: 'Mechanical keyboard', qty: 1, price: '$180.00'},
      {name: 'Wrist rest', qty: 2, price: '$34.00'},
    ],
  },
  {
    id: 'ord-1002',
    customer: 'Alan Turing',
    status: 'Processing',
    total: '$52.00',
    placed: '2026-06-21',
    items: [{name: 'USB-C cable', qty: 4, price: '$13.00'}],
  },
  {
    id: 'ord-1003',
    customer: 'Grace Hopper',
    status: 'Delivered',
    total: '$1,200.00',
    placed: '2026-06-18',
    items: [{name: 'Standing desk', qty: 1, price: '$1,200.00'}],
  },
];

const columns: TableColumn<Order>[] = [
  {key: 'customer', header: 'Customer', width: proportional(2)},
  {key: 'status', header: 'Status', width: pixel(130)},
  {key: 'total', header: 'Total', width: pixel(110)},
  {key: 'placed', header: 'Placed', width: pixel(120)},
];

function OrderItems({order}: {order: Order}) {
  return (
    <VStack gap={2}>
      <Heading level={4}>Line items</Heading>
      {order.items.map(line => (
        <HStack key={line.name} gap={3}>
          <Badge label={`x${line.qty}`} variant="info" />
          <Text type="body">{line.name}</Text>
          <Text type="body" color="secondary">
            {line.price}
          </Text>
        </HStack>
      ))}
    </VStack>
  );
}

function toggleKey(keys: Set<string>, key: string): Set<string> {
  const next = new Set(keys);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  return next;
}

// =============================================================================
// Stories
// =============================================================================

const meta: Meta = {
  title: 'Core/TableRowExpansion',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

/**
 * Each row expands a full-width detail panel below it, rendered by
 * `renderExpanded(item)`. Click the chevron (or right-click, then
 * "Expand/Collapse row") to toggle the panel. `getRowLabel` gives each control
 * a row-specific accessible name. The consumer owns the `expandedKeys` set.
 *
 * For hierarchical data (child rows that reuse the parent columns), use
 * `useTableTreeData` + `useTableTreeState` instead.
 */
export const DetailPanel: Story = {
  render: () => {
    const [expandedKeys, setExpandedKeys] = useState<Set<string>>(
      new Set(['ord-1001']),
    );

    const expansion = useTableRowExpansion<Order>({
      expandedKeys,
      onToggle: key => setExpandedKeys(prev => toggleKey(prev, key)),
      getRowKey: item => item.id,
      getRowLabel: item => item.customer,
      renderExpanded: item => <OrderItems order={item} />,
    });

    return (
      <Table
        data={orders}
        columns={columns}
        idKey="id"
        hasHover
        plugins={{expansion}}
      />
    );
  },
};

/**
 * An open panel's divider is the one its row hands down, in the theme's
 * colour, and follows a switch between light and dark: the table sits in a
 * `system`-mode Theme, which follows the operating system. With `override`,
 * an app draws the row's cells dashed in a token colour, which the panel
 * carries and follows across the switch too.
 */
export const PanelDividerFollowsScheme: StoryObj<{override?: boolean}> = {
  args: {override: false},
  render: ({override}) => {
    const [expandedKeys, setExpandedKeys] = useState<Set<string>>(
      () => new Set(['ord-1001']),
    );
    const expansion = useTableRowExpansion<Order>({
      expandedKeys,
      onToggle: key => setExpandedKeys(prev => toggleKey(prev, key)),
      getRowKey: item => item.id,
      renderExpanded: item => <OrderItems order={item} />,
    });
    return (
      <Theme theme={neutralTheme} mode="system">
        <div
          data-testid="panel-divider-scheme"
          style={{backgroundColor: 'var(--color-background-surface)'}}>
          {override && (
            <style>{`[data-testid="panel-divider-scheme"] tbody tr:not([data-expansion-panel]) > td { border-bottom-color: var(--color-text-secondary); border-bottom-style: dashed; }`}</style>
          )}
          <Table
            data={orders}
            columns={columns}
            idKey="id"
            plugins={{expansion}}
          />
        </div>
      </Theme>
    );
  },
};

/**
 * `getIsItemExpandable` restricts which rows can expand. Here only orders with
 * more than one line item are expandable; the rest show no chevron and no
 * context-menu action.
 */
export const NotAllRowsExpandable: Story = {
  render: () => {
    const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

    const expansion = useTableRowExpansion<Order>({
      expandedKeys,
      onToggle: key => setExpandedKeys(prev => toggleKey(prev, key)),
      getRowKey: item => item.id,
      getIsItemExpandable: item => item.items.length > 1,
      renderExpanded: item => <OrderItems order={item} />,
    });

    return (
      <Table
        data={orders}
        columns={columns}
        idKey="id"
        hasHover
        plugins={{expansion}}
      />
    );
  },
};

const getOrderKey = (order: Order) => order.id;
const renderOrderItems = (order: Order) => <OrderItems order={order} />;

const manyOrders: Order[] = Array.from({length: 2000}, (_, index) => ({
  ...orders[index % orders.length],
  id: `ord-${String(index + 1).padStart(4, '0')}`,
}));
const sevenOrders = manyOrders.slice(0, 7);

/**
 * With an `animatedLayout` handle, opening or closing a row's panel glides the
 * rows after it instead of jumping them, the panel plays in on the same
 * motion, and each row's divider moves with its row. The Customer column is
 * pinned and the table scrolls horizontally, so the pinned cells' own
 * dividers move too. Under Reduce Motion, and with column lines (the
 * `dividers` control at "columns" or "grid"), the rows change at once. The
 * `themed` control sets a blue theme border and an app's red border on the
 * tbody's third row; `rowBorder` sets an app's 3 px green border on the
 * fourth order's row itself (`tr`), which glides with the row too; `edgeBorder`
 * sets one on the tbody's bottom (`tbody`) or as the top of the fifth order's
 * cells (`top`), each of which wins the collapse and glides with its row;
 * `wideBorder` sets a theme's 2 px green divider on every row; `muted` sets
 * `panelVariant="muted"`, whose wash slides in with the panel's content.
 */
export const GlidingRows: StoryObj<{
  themed?: boolean;
  rowBorder?: boolean;
  wideBorder?: boolean;
  edgeBorder?: 'none' | 'tbody' | 'top';
  dividers?: 'rows' | 'columns' | 'grid';
  muted?: boolean;
}> = {
  args: {
    themed: false,
    rowBorder: false,
    wideBorder: false,
    edgeBorder: 'none',
    dividers: 'rows',
    muted: false,
  },
  render: ({themed, rowBorder, wideBorder, edgeBorder, dividers, muted}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const animatedLayout = useAnimatedLayout({containerRef});
    const [expandedKeys, setExpandedKeys] = useState<Set<string>>(
      () => new Set(),
    );
    const expansion = useTableRowExpansion<Order>({
      expandedKeys,
      onToggle: key => setExpandedKeys(prev => toggleKey(prev, key)),
      getRowKey: item => item.id,
      renderExpanded: item => <OrderItems order={item} />,
      animatedLayout,
      panelVariant: muted === true ? 'muted' : 'transparent',
    });
    const sticky = useTableStickyColumns<Order>({startKeys: ['customer']});
    const wideColumns = useMemo(
      () => columns.map(column => ({...column, width: pixel(220)})),
      [],
    );
    const style: React.CSSProperties & Record<string, string | number> = {
      maxWidth: 640,
      ...(themed === true ? {'--color-border': 'rgb(37, 99, 235)'} : {}),
      ...(wideBorder === true
        ? {'--color-border': 'rgb(22, 163, 74)', '--border-width': '2px'}
        : {}),
    };
    return (
      <div ref={containerRef} data-testid="gliding-rows" style={style}>
        {themed && (
          <style>{`[data-testid="gliding-rows"] tbody tr:nth-child(3) td { border-bottom-color: rgb(220, 38, 38); }`}</style>
        )}
        {rowBorder && (
          <style>{`[data-testid="gliding-rows"] tr[data-expansion-key="${sevenOrders[3].id}"] { border-bottom: 3px solid rgb(22, 163, 74); }`}</style>
        )}
        {edgeBorder === 'tbody' && (
          <style>{`[data-testid="gliding-rows"] tbody { border-bottom: 3px solid rgb(22, 163, 74); }`}</style>
        )}
        {edgeBorder === 'top' && (
          <style>{`[data-testid="gliding-rows"] tr[data-expansion-key="${sevenOrders[4].id}"] td { border-top: 3px solid rgb(22, 163, 74); }`}</style>
        )}
        <Table
          data={sevenOrders}
          columns={wideColumns}
          dividers={dividers}
          idKey="id"
          hasHover
          plugins={{expansion, sticky}}
        />
        <p>Content after the table glides too.</p>
      </div>
    );
  },
};

type LongTableArgs = {
  glide?: boolean;
  rows?: number;
  /** SCRATCH (do not merge): a diagnostic variant of the glide. */
  glideVariant?:
    | 'default'
    | 'noHold'
    | 'pauseHold'
    | 'willChange'
    | 'noDividerSwap'
    | 'dividersNone'
    | 'separateBorders'
    | 'cvAuto';
  /**
   * SCRATCH (do not merge): comma-separated parts of the divider swap to
   * skip: rowVars, rowAttr, borders, zIndex, cellAttr. Also lineShadow (the
   * line as each cell's inset shadow) and lineInCell (each cell draws its
   * own line segment), lineRowSpan (each cell's segment, positioned against
   * the row, so no cell clips it).
   */
  swapSkip?: string;
  /** SCRATCH (do not merge): the Table's textOverflow. */
  textOverflow?: 'wrap' | 'truncate';
};

/**
 * A long table (2,000 rows by default, not virtualized) with an
 * `animatedLayout` handle: a glide moves only the rows near the visible part,
 * so opening a panel costs the same as in a short table. The `rows` control
 * renders fewer rows, to measure how a cost grows with the table's size.
 */
export const GlidingRowsLongTable: StoryObj<LongTableArgs> = {
  args: {glide: true, rows: 2000, glideVariant: 'default', swapSkip: ''},
  argTypes: {
    swapSkip: {control: 'text'},
    textOverflow: {control: 'select', options: ['truncate', 'wrap']},
    rows: {control: 'select', options: [250, 500, 1000, 2000]},
    glideVariant: {
      control: 'select',
      options: [
        'default',
        'noHold',
        'pauseHold',
        'willChange',
        'noDividerSwap',
        'dividersNone',
        'separateBorders',
        'cvAuto',
      ],
    },
  },
  render: ({
    glide,
    rows = 2000,
    glideVariant = 'default',
    swapSkip = '',
    textOverflow,
  }) => {
    (globalThis as {__astryxGlideVariant?: string}).__astryxGlideVariant =
      glideVariant;
    (globalThis as {__astryxSwapSkip?: string}).__astryxSwapSkip = swapSkip;
    const containerRef = useRef<HTMLDivElement>(null);
    const animatedLayout = useAnimatedLayout({containerRef});
    const [expandedKeys, setExpandedKeys] = useState<Set<string>>(
      () => new Set(),
    );
    // Stable callbacks, so the story's own renders do not re-render every row
    // and a measurement shows only Table's work.
    const toggleOrder = useCallback(
      (key: string) => setExpandedKeys(prev => toggleKey(prev, key)),
      [],
    );
    const data = useMemo(() => manyOrders.slice(0, rows), [rows]);
    const expansion = useTableRowExpansion<Order>({
      expandedKeys,
      onToggle: toggleOrder,
      getRowKey: getOrderKey,
      renderExpanded: renderOrderItems,
      animatedLayout: glide === false ? undefined : animatedLayout,
    });
    return (
      <div
        ref={containerRef}
        data-testid="gliding-rows-long"
        style={{maxWidth: 720, height: 520, overflow: 'auto'}}>
        {glideVariant === 'separateBorders' ? (
          <style>{`[data-testid="gliding-rows-long"] table { border-collapse: separate !important; border-spacing: 0 !important; }`}</style>
        ) : null}
        {glideVariant === 'cvAuto' ? (
          <style>{`[data-testid="gliding-rows-long"] tbody > tr { content-visibility: auto; contain-intrinsic-size: auto 41px; }`}</style>
        ) : null}
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={{expansion}}
          dividers={glideVariant === 'dividersNone' ? 'none' : undefined}
          textOverflow={textOverflow}
        />
      </div>
    );
  },
};

const rowExpandSlotThemes = [
  {label: 'default', theme: null},
  ...(['sm', 'md', 'lg'] as const).map(size => ({
    label: size,
    theme: defineTheme({
      name: `story-row-expand-${size}`,
      componentIcons: {'table-row-expand': {size}},
    }),
  })),
  {
    label: 'hidden',
    theme: defineTheme({
      name: 'story-row-expand-hidden',
      componentIcons: {'table-row-expand': null},
    }),
  },
];

function SlotTable() {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const expansion = useTableRowExpansion<Order>({
    expandedKeys,
    onToggle: key => setExpandedKeys(prev => toggleKey(prev, key)),
    getRowKey: item => item.id,
    getRowLabel: item => item.customer,
    renderExpanded: item => <OrderItems order={item} />,
  });
  return (
    <Table data={orders} columns={columns} idKey="id" plugins={{expansion}} />
  );
}

/**
 * The same table with the default expansion glyph, with a theme that asks the
 * `table-row-expand` slot for each glyph size, and with a theme that hides it.
 * The glyph changes; the rows keep their height.
 */
export const IconSlotRowHeight: Story = {
  render: () => (
    <VStack gap={4}>
      {rowExpandSlotThemes.map(({label, theme}) => (
        <div key={label} data-testid={`row-expand-${label}`}>
          {theme ? (
            <Theme theme={theme}>
              <SlotTable />
            </Theme>
          ) : (
            <SlotTable />
          )}
        </div>
      ))}
    </VStack>
  ),
};
