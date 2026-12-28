// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState, type CSSProperties} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHeader,
  TableHeaderCell,
  TableRow,
  useTableColumnResize,
  useTableColumnsVirtualization,
  useTableHeaderGroups,
  useTableStickyColumns,
  useTableSticky,
  useTableRowsVirtualization,
  tableAccessibilityGrid,
  pixel,
} from '@astryxdesign/core/Table';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import type {
  TableColumn,
  TableColumnHeaderGroup,
} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Card} from '@astryxdesign/core/Card';
import {ScrollableArea} from '@astryxdesign/core/ScrollableArea';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Theme, defineTheme} from '@astryxdesign/core/theme';

interface Service extends Record<string, unknown> {
  id: string;
  name: string;
  owner: string;
  region: string;
  status: string;
  latency: string;
  errors: string;
  deploys: string;
  updated: string;
}

const REGIONS = ['us-east', 'us-west', 'eu-central', 'ap-south'];
const STATUS = ['Healthy', 'Degraded', 'Healthy', 'Healthy', 'Paused'];

const services: Service[] = Array.from({length: 40}, (_, i) => ({
  id: `svc-${i + 1}`,
  name: `Service ${String(i + 1).padStart(2, '0')}`,
  owner: `Team ${String.fromCharCode(65 + (i % 7))}`,
  region: REGIONS[i % REGIONS.length],
  status: STATUS[i % STATUS.length],
  latency: `${40 + ((i * 37) % 160)} ms`,
  errors: `${((i * 13) % 50) / 10}%`,
  deploys: String((i * 7) % 30),
  updated: `Dec ${1 + (i % 22)}`,
}));

const actionColumn: TableColumn<Service> = {
  key: 'id',
  header: 'Action',
  renderCell: item => (
    <Button label={`Open ${item.name}`} size="sm" variant="ghost" />
  ),
};

const narrowColumns: TableColumn<Service>[] = [
  {key: 'name', header: 'Service'},
  {key: 'owner', header: 'Owner'},
  {key: 'status', header: 'Status'},
  actionColumn,
];

const wideColumns: TableColumn<Service>[] = [
  {key: 'name', header: 'Service', width: pixel(160)},
  {key: 'owner', header: 'Owner', width: pixel(140)},
  {key: 'region', header: 'Region', width: pixel(140)},
  {key: 'status', header: 'Status', width: pixel(140)},
  {key: 'latency', header: 'Latency', width: pixel(140)},
  {key: 'errors', header: 'Errors', width: pixel(140)},
  {key: 'deploys', header: 'Deploys', width: pixel(140)},
  {key: 'updated', header: 'Updated', width: pixel(140)},
  {...actionColumn, width: pixel(160)},
];

const meta: Meta = {
  title: 'Core/TableScrollContainer',
  parameters: {layout: 'fullscreen'},
};
export default meta;

/**
 * A Stack with a set height squeezes the Table below its rows' height, so the
 * Table scrolls its rows and the toolbar above and the footer below stay in
 * view. With useTableSticky the header sticks to the top of the
 * Table; the first column is pinned.
 */
export const InPanel: StoryObj = {
  render: function InPanelStory() {
    const [columnWidths, setColumnWidths] = useState<Record<string, number>>(
      {},
    );
    const resize = useTableColumnResize<Service>({
      columnWidths,
      columns: wideColumns as TableColumn<Record<string, unknown>>[],
      onColumnResizeEnd: updates =>
        setColumnWidths(previous => ({...previous, ...updates})),
    });
    const sticky = useTableStickyColumns<Service>({startKeys: ['name']});
    const stickySections = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={420}>
          <Heading level={2}>Services</Heading>
          <Table
            aria-label="Services in a panel"
            data={services}
            columns={wideColumns}
            idKey="id"
            plugins={{columnResize: resize, sticky}}
            sticky={stickySections}
          />
          <Text>40 services</Text>
        </VStack>
      </div>
    );
  },
};

/**
 * A Table composed from parts scrolls the same way: with
 * useTableSticky its header and footer stick while its rows scroll.
 */
export const ComposedInPanel: StoryObj = {
  render: function ComposedInPanelStory() {
    const stickySections = useTableSticky({isFooterSticky: true});
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={360}>
          <Heading level={2}>Composed</Heading>
          <Table aria-label="Composed services" sticky={stickySections}>
            <TableHeader>
              <TableRow>
                <TableHeaderCell>Service</TableHeaderCell>
                <TableHeaderCell>Owner</TableHeaderCell>
                <TableHeaderCell>Action</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {services.map(service => (
                <TableRow key={service.id}>
                  <TableCell>{service.name}</TableCell>
                  <TableCell>{service.owner}</TableCell>
                  <TableCell>
                    <Button
                      label={`Edit ${service.name}`}
                      size="sm"
                      variant="ghost"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell>{services.length} services</TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        </VStack>
      </div>
    );
  },
};

/**
 * A Table that scrolls its rows inside a Dialog: focus under its stuck
 * header still scrolls clear of it.
 */
export const InDialog: StoryObj = {
  render: function InDialogStory() {
    const [isOpen, setIsOpen] = useState(false);
    const stickySections = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <Button label="Open services" onClick={() => setIsOpen(true)} />
        <Dialog isOpen={isOpen} onOpenChange={setIsOpen} width={560}>
          <DialogHeader title="Services" onOpenChange={setIsOpen} />
          <VStack height={360}>
            <Table
              aria-label="Services in a dialog"
              data={services}
              columns={narrowColumns}
              idKey="id"
              sticky={stickySections}
            />
          </VStack>
        </Dialog>
      </div>
    );
  },
};

const fortyRows = services;
const oneRow = services.slice(0, 1);
const noRows: Service[] = [];

/** 1. On a page, narrow columns: the header sticks to the top of the page. */
export const PageNarrow: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <Text>Scroll the page: the header sticks to its top.</Text>
      <Table
        aria-label="Services on the page"
        data={fortyRows}
        columns={narrowColumns}
        idKey="id"
      />
    </div>
  ),
};

/**
 * 1. On a page, wide columns: the columns scroll inside the Table, which makes
 * it the header's scroll container, so the header stays in flow.
 */
export const PageWide: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <Text>
        The columns scroll inside the Table; the rows scroll with the page.
      </Text>
      <Table
        aria-label="Wide services on the page"
        data={fortyRows}
        columns={wideColumns}
        idKey="id"
      />
    </div>
  ),
};

/**
 * 1. On a page, wide columns with `isScrollable={false}`: the page scrolls
 * both ways, and the header sticks to its top.
 */
export const PageWideUnscrolled: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <Text>The page scrolls both ways; the header sticks to its top.</Text>
      <Table
        aria-label="Wide services, page scrolls"
        data={fortyRows}
        columns={wideColumns}
        idKey="id"
        isScrollable={false}
      />
    </div>
  ),
};

function StackWithText({
  label,
  data,
  columns,
}: {
  label: string;
  data: Service[];
  columns: TableColumn<Service>[];
}) {
  return (
    <div style={{padding: 16}}>
      <VStack gap={3} height={400}>
        <Text>Text above the Table, in a Stack 400px tall.</Text>
        <Table aria-label={label} data={data} columns={columns} idKey="id" />
        <Text>Text below the Table.</Text>
      </VStack>
    </div>
  );
}

/** 2. In a Stack with a set height: the Table scrolls its rows. */
export const StackNarrow: StoryObj = {
  render: () => (
    <StackWithText
      label="Services in a Stack"
      data={fortyRows}
      columns={narrowColumns}
    />
  ),
};

/**
 * 2. In a Stack with a set height, wide columns: the Stack shrinks the Table,
 * whose region already scrolls the columns, so it also scrolls the rows and
 * none are cut off.
 */
export const StackWide: StoryObj = {
  render: () => (
    <StackWithText
      label="Wide services in a Stack"
      data={fortyRows}
      columns={wideColumns}
    />
  ),
};

/** 2. In a Stack with a set height, one row: the Table keeps its own height. */
export const StackOneRow: StoryObj = {
  render: () => (
    <StackWithText
      label="One service in a Stack"
      data={oneRow}
      columns={narrowColumns}
    />
  ),
};

/** 2. In a Stack with a set height, no rows: the empty state shows. */
export const StackNoRows: StoryObj = {
  render: () => (
    <StackWithText
      label="No services in a Stack"
      data={noRows}
      columns={narrowColumns}
    />
  ),
};

/**
 * 3. In a plain `overflow: auto` pane with a heading: the pane scrolls the
 * rows, and the header sticks to the pane's top.
 */
export const PlainPane: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <div style={{height: 400, overflow: 'auto'}}>
        <Heading level={2}>Services</Heading>
        <Table
          aria-label="Services in a pane"
          data={fortyRows}
          columns={narrowColumns}
          idKey="id"
        />
      </div>
    </div>
  ),
};

/**
 * 4. In `<ScrollableArea axis="both">`, wide columns with
 * `isScrollable={false}`: the area scrolls both ways. A default Table in
 * `axis="both"` has a known, separate width bug, which this story does not
 * cover.
 */
export const ScrollableAreaBothUnscrolled: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <ScrollableArea axis="both" height={400} label="Wide services">
        <Table
          aria-label="Wide services in a scrollable area"
          data={fortyRows}
          columns={wideColumns}
          idKey="id"
          isScrollable={false}
        />
      </ScrollableArea>
    </div>
  ),
};

/**
 * 4b. The same with columns that fit: with `isScrollable={false}` the Table
 * still fills the area.
 */
export const ScrollableAreaBothUnscrolledNarrow: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <ScrollableArea axis="both" height={400} width={640} label="Services">
        <Table
          aria-label="Services in a scrollable area"
          data={fortyRows}
          columns={narrowColumns}
          idKey="id"
          isScrollable={false}
        />
      </ScrollableArea>
    </div>
  ),
};

/**
 * 5. In a Card with a set height: the Card scrolls, and the header sticks at
 * the Card's padding edge, so row 1 is never covered. While the rows scroll,
 * a band as tall as the Card's padding shows rows above the stuck header: a
 * sticky part stays inside its scroller's padding.
 */
export const InCard: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <Card height={400}>
        <Table
          aria-label="Services in a card"
          data={fortyRows}
          columns={narrowColumns}
          idKey="id"
        />
      </Card>
    </div>
  ),
};

/**
 * 6. In a Stack with a set height, beside tall content that can't shrink: the
 * Table keeps a minimum height and scrolls its rows.
 */
export const StackBesideTallContent: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <VStack gap={3} height={400}>
        <div style={{height: 340, flexShrink: 0}}>
          <Text>Content 340px tall that can't shrink.</Text>
        </div>
        <Table
          aria-label="Services beside tall content"
          data={fortyRows}
          columns={narrowColumns}
          idKey="id"
        />
      </VStack>
    </div>
  ),
};

function AppBar() {
  return (
    <TopNav
      label="Main navigation"
      heading={<TopNavHeading heading="Acme Ops" />}
      startContent={<TopNavItem label="Services" href="#" isSelected />}
    />
  );
}

/** 7. In an AppShell with `height="fill"`: its content area scrolls. */
export const AppShellFill: StoryObj = {
  render: () => (
    <AppShell height="fill" topNav={<AppBar />} contentPadding={4}>
      <Heading level={2}>Services</Heading>
      <Table
        aria-label="Services in a fill shell"
        data={fortyRows}
        columns={narrowColumns}
        idKey="id"
      />
    </AppShell>
  ),
};

/**
 * 7. In an AppShell with `height="auto"`: the page scrolls, and the app bar
 * paints above the stuck header.
 */
export const AppShellAuto: StoryObj = {
  render: () => (
    <AppShell height="auto" topNav={<AppBar />} contentPadding={4}>
      <Heading level={2}>Services</Heading>
      <Table
        aria-label="Services in an auto shell"
        data={fortyRows}
        columns={narrowColumns}
        idKey="id"
      />
    </AppShell>
  ),
};

// =============================================================================
// useTableSticky
// =============================================================================

const manyRows: Service[] = Array.from({length: 400}, (_, i) => ({
  ...services[i % services.length],
  id: `svc-many-${i + 1}`,
  name: `Service ${String(i + 1).padStart(3, '0')}`,
}));

/** The plugin on a page: the header sticks to the top of the page. */
export const StickyOnPage: StoryObj = {
  render: function StickyOnPageStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <Text>Scroll the page: the header sticks to its top.</Text>
        <Table
          aria-label="Sticky services on the page"
          data={fortyRows}
          columns={narrowColumns}
          idKey="id"
          sticky={sticky}
        />
      </div>
    );
  },
};

/**
 * The plugin with wide columns on a page: in Chromium the header sticks to the
 * page while the columns scroll inside the Table. In Safari and Firefox the
 * header scrolls away with the rows; see StickyWideUnscrolledInPane for a
 * wide Table whose header sticks in every browser.
 */
export const StickyWideOnPage: StoryObj = {
  render: function StickyWideOnPageStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <Text>
          Wide columns scroll inside the Table; the page scrolls rows.
        </Text>
        <Table
          aria-label="Sticky wide services on the page"
          data={fortyRows}
          columns={wideColumns}
          idKey="id"
          sticky={sticky}
        />
      </div>
    );
  },
};

/** The plugin with wide columns in a ScrollableArea. */
export const StickyWideInScrollableArea: StoryObj = {
  render: function StickyWideInScrollableAreaStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <ScrollableArea height={400} label="Services">
          <Table
            aria-label="Sticky wide services in a scrollable area"
            data={fortyRows}
            columns={wideColumns}
            idKey="id"
            sticky={sticky}
          />
        </ScrollableArea>
      </div>
    );
  },
};

/** The plugin in a Stack with a set height: the header sticks in the Table. */
export const StickyInStack: StoryObj = {
  render: function StickyInStackStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={400}>
          <Text>Text above the Table.</Text>
          <Table
            aria-label="Sticky services in a Stack"
            data={fortyRows}
            columns={wideColumns}
            idKey="id"
            sticky={sticky}
          />
          <Text>Text below the Table.</Text>
        </VStack>
      </div>
    );
  },
};

/**
 * The plugin under an app's own sticky toolbar: the toolbar takes a z-index,
 * and headerOffset keeps the header below it.
 */
export const StickyUnderAppToolbar: StoryObj = {
  render: function StickyUnderAppToolbarStory() {
    const sticky = useTableSticky({headerOffset: 48});
    return (
      <div style={{padding: 16}}>
        <div
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 1,
            height: 48,
            display: 'flex',
            alignItems: 'center',
            background: 'var(--color-background-body)',
          }}>
          <Button label="Add service" size="sm" />
        </div>
        <Table
          aria-label="Sticky services under a toolbar"
          data={fortyRows}
          columns={narrowColumns}
          idKey="id"
          sticky={sticky}
        />
      </div>
    );
  },
};

/**
 * The plugin in an AppShell with `height="auto"`: the app bar stays above,
 * and `headerOffset` keeps the header below it.
 */
export const StickyInAppShellAuto: StoryObj = {
  render: function StickyInAppShellAutoStory() {
    const sticky = useTableSticky({headerOffset: 48});
    return (
      <AppShell height="auto" topNav={<AppBar />} contentPadding={4}>
        <Heading level={2}>Services</Heading>
        <Table
          aria-label="Sticky services in an auto shell"
          data={fortyRows}
          columns={narrowColumns}
          idKey="id"
          sticky={sticky}
        />
      </AppShell>
    );
  },
};

/**
 * The plugin in a muted Card with a set height: the header sticks to the
 * Card's top edge. `--table-sticky-background` set to the Card's color makes
 * the stuck header match it.
 */
export const StickyInMutedCard: StoryObj = {
  render: function StickyInMutedCardStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <Card
          height={400}
          variant="muted"
          style={
            {
              '--table-sticky-background': 'var(--color-background-muted)',
            } as CSSProperties
          }>
          <Table
            aria-label="Sticky services in a muted card"
            data={fortyRows}
            columns={narrowColumns}
            idKey="id"
            sticky={sticky}
          />
        </Card>
      </div>
    );
  },
};

/**
 * The plugin on a translucent surface over a pattern: `--table-sticky-background`
 * takes a solid color close to the surface, so the stuck header hides the rows
 * under it.
 */
export const StickyOnTranslucentSurface: StoryObj = {
  render: function StickyOnTranslucentSurfaceStory() {
    const sticky = useTableSticky();
    return (
      <div
        style={{
          padding: 32,
          backgroundImage:
            'repeating-linear-gradient(45deg, var(--color-background-blue) 0 24px, var(--color-background-pink) 24px 48px)',
        }}>
        <div
          style={{
            height: 400,
            overflow: 'auto',
            background:
              'color-mix(in srgb, var(--color-background-card) 60%, transparent)',
            ['--table-sticky-background' as string]:
              'var(--color-background-card)',
          }}>
          <Table
            aria-label="Sticky services on a translucent surface"
            data={fortyRows}
            columns={narrowColumns}
            idKey="id"
            sticky={sticky}
          />
        </div>
      </div>
    );
  },
};

/** The plugin with a footer: the composed Table's footer sticks too. */
export const StickyWithFooter: StoryObj = {
  render: function StickyWithFooterStory() {
    const sticky = useTableSticky({isFooterSticky: true});
    return (
      <div style={{padding: 16}}>
        <Table aria-label="Sticky services with a footer" sticky={sticky}>
          <TableHeader>
            <TableRow>
              <TableHeaderCell>Service</TableHeaderCell>
              <TableHeaderCell>Owner</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fortyRows.map(service => (
              <TableRow key={service.id}>
                <TableCell>{service.name}</TableCell>
                <TableCell>{service.owner}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell>{fortyRows.length} services</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    );
  },
};

/** The plugin with pinned columns in a Stack. */
export const StickyWithPinnedColumns: StoryObj = {
  render: function StickyWithPinnedColumnsStory() {
    const sticky = useTableSticky();
    const pinned = useTableStickyColumns<Service>({
      startKeys: ['name'],
      endKeys: ['id'],
    });
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={400}>
          <Table
            aria-label="Sticky services with pinned columns"
            data={fortyRows}
            columns={wideColumns}
            idKey="id"
            plugins={{pinned}}
            sticky={sticky}
          />
        </VStack>
      </div>
    );
  },
};

/** The plugin with row virtualization in a Stack. */
export const StickyVirtualizedInStack: StoryObj = {
  render: function StickyVirtualizedInStackStory() {
    const sticky = useTableSticky();
    const virtualization = useTableRowsVirtualization({
      rowHeight: 48,
      initialViewportHeight: 360,
    });
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={400}>
          <Text>400 rows, windowed.</Text>
          <Table
            aria-label="Sticky windowed services"
            data={manyRows}
            columns={narrowColumns}
            idKey="id"
            virtualization={virtualization}
            sticky={sticky}
          />
        </VStack>
      </div>
    );
  },
};

/** The plugin in a Card with a set height, the Table wrapped in a div. */
export const StickyInCardWrapped: StoryObj = {
  render: function StickyInCardWrappedStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <Card height={400}>
          <div>
            <Table
              aria-label="Sticky services wrapped in a card"
              data={fortyRows}
              columns={narrowColumns}
              idKey="id"
              sticky={sticky}
            />
          </div>
        </Card>
      </div>
    );
  },
};

/** The plugin with windowed rows in a Card with a set height. */
export const StickyVirtualizedInCard: StoryObj = {
  render: function StickyVirtualizedInCardStory() {
    const sticky = useTableSticky();
    const virtualization = useTableRowsVirtualization({
      rowHeight: 48,
      initialViewportHeight: 360,
    });
    return (
      <div style={{padding: 16}}>
        <Card height={400}>
          <Table
            aria-label="Sticky windowed services in a card"
            data={manyRows}
            columns={narrowColumns}
            idKey="id"
            virtualization={virtualization}
            sticky={sticky}
          />
        </Card>
      </div>
    );
  },
};

/** The plugin in a Card with a set height whose Stack squeezes the Table. */
export const StickySqueezedInCard: StoryObj = {
  render: function StickySqueezedInCardStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <Card height={400}>
          <VStack gap={3} height="100%">
            <Text>Text above the Table.</Text>
            <Table
              aria-label="Sticky squeezed services in a card"
              data={fortyRows}
              columns={narrowColumns}
              idKey="id"
              sticky={sticky}
            />
          </VStack>
        </Card>
      </div>
    );
  },
};

/**
 * The plugin with wide columns and `isScrollable={false}` in a scrolling pane:
 * the pane scrolls both ways, and the header sticks to its top in every
 * browser.
 */
export const StickyWideUnscrolledInPane: StoryObj = {
  render: function StickyWideUnscrolledInPaneStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <div style={{height: 400, overflow: 'auto'}}>
          <Table
            aria-label="Sticky wide services in a pane"
            data={fortyRows}
            columns={wideColumns}
            idKey="id"
            isScrollable={false}
            sticky={sticky}
          />
        </div>
      </div>
    );
  },
};

const themedHeaderTheme = defineTheme({
  name: 'table-themed-sticky-header',
  components: {
    'table-header': {
      base: {
        backgroundColor: 'var(--color-background-blue)',
      },
    },
  },
});

/**
 * A theme colors the stuck header with one `backgroundColor` rule on
 * `table-header`; the pinned header cells take the same color.
 */
export const StickyThemedHeaderWithPinnedColumn: StoryObj = {
  render: function StickyThemedHeaderWithPinnedColumnStory() {
    const sticky = useTableSticky();
    const pinned = useTableStickyColumns<Service>({startKeys: ['name']});
    return (
      <Theme theme={themedHeaderTheme}>
        <div style={{padding: 16}}>
          <VStack gap={3} height={400}>
            <Table
              aria-label="Sticky services with a themed header"
              data={fortyRows}
              columns={wideColumns}
              idKey="id"
              plugins={{pinned}}
              sticky={sticky}
            />
          </VStack>
        </div>
      </Theme>
    );
  },
};

/**
 * The plugin with grid keyboard access in a Stack: Page Up and Page Down move
 * by the rows the stuck header and footer leave visible.
 */
export const StickyGridInStack: StoryObj = {
  render: function StickyGridInStackStory() {
    const sticky = useTableSticky();
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={380}>
          <Table
            aria-label="Sticky services in a grid"
            data={fortyRows}
            columns={narrowColumns}
            idKey="id"
            accessibility={tableAccessibilityGrid}
            sticky={sticky}
          />
        </VStack>
      </div>
    );
  },
};

function TwoHeaderRowsTable({label}: {label: string}) {
  const sticky = useTableSticky();
  return (
    <Card height={300}>
      <Table aria-label={label} sticky={sticky}>
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell>Service</TableHeaderCell>
            <TableHeaderCell>Traffic</TableHeaderCell>
            <TableHeaderCell>Health</TableHeaderCell>
          </TableRow>
          <TableRow isHeaderRow>
            <TableHeaderCell>Name</TableHeaderCell>
            <TableHeaderCell>Latency</TableHeaderCell>
            <TableHeaderCell>Errors</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fortyRows.map(row => (
            <TableRow key={row.id}>
              <TableCell>
                {row.name} in {row.region}
              </TableCell>
              <TableCell>{row.latency} at p50</TableCell>
              <TableCell>{row.errors} of requests</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

/**
 * A stuck header with two rows (a group row over a column row), on the card
 * surface and with a themed header color: no row shows between the rows.
 */
export const StickyTwoHeaderRows: StoryObj = {
  render: () => (
    <div style={{padding: 16, display: 'grid', gap: 16}}>
      <TwoHeaderRowsTable label="Sticky two header rows" />
      <Theme theme={themedHeaderTheme}>
        <TwoHeaderRowsTable label="Sticky two themed header rows" />
      </Theme>
    </div>
  ),
};

/**
 * Scrolling to a row: the page scrolls under an app toolbar (headerOffset 48)
 * and above a bottom bar (footerOffset 24). A row brought into view, by
 * scrollIntoView or a #link, stops clear of the stuck header and footer.
 */
export const StickyScrollToRow: StoryObj = {
  render: function StickyScrollToRowStory() {
    const sticky = useTableSticky({
      isFooterSticky: true,
      headerOffset: 48,
      footerOffset: 24,
    });
    const bar: CSSProperties = {
      position: 'sticky',
      zIndex: 1,
      display: 'flex',
      alignItems: 'center',
      background: 'var(--color-background-body)',
    };
    return (
      <div style={{padding: 16}}>
        <div style={{...bar, top: 0, height: 48}}>
          <Button label="Add service" size="sm" />
        </div>
        <Table aria-label="Sticky services, scroll to a row" sticky={sticky}>
          <TableHeader>
            <TableRow isHeaderRow>
              <TableHeaderCell>Service</TableHeaderCell>
              <TableHeaderCell>Owner</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fortyRows.map(row => (
              <TableRow key={row.id} id={`service-${row.id}`}>
                <TableCell>{row.name}</TableCell>
                <TableCell>{row.owner}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell>{fortyRows.length} services</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
        <div style={{...bar, bottom: 0, height: 24}} />
      </div>
    );
  },
};

const IDENTITY = {key: 'identity', header: 'Identity'};
const HEALTH = {key: 'health', header: 'Health'};
const TRAFFIC = {key: 'traffic', header: 'Traffic'};
const RELEASES = {key: 'releases', header: 'Releases'};
const groupsByColumn: Record<string, TableColumnHeaderGroup[]> = {
  name: [IDENTITY],
  owner: [IDENTITY],
  region: [IDENTITY],
  latency: [HEALTH, TRAFFIC],
  errors: [HEALTH, TRAFFIC],
  deploys: [HEALTH, RELEASES],
  updated: [HEALTH, RELEASES],
};
const threeRowColumns = wideColumns.map(column => ({
  ...column,
  headerGroups: groupsByColumn[column.key],
}));
const twoRowColumns = wideColumns.map(column => ({
  ...column,
  headerGroups: groupsByColumn[column.key]?.slice(-1),
}));

function HeaderGroupsTable({
  label,
  columns,
}: {
  label: string;
  columns: TableColumn<Service>[];
}) {
  const sticky = useTableSticky();
  const groups = useTableHeaderGroups<Service>();
  const pinned = useTableStickyColumns<Service>({
    startKeys: ['name'],
    endKeys: ['id'],
  });
  return (
    <VStack height={360} width={800}>
      <Table
        aria-label={label}
        data={fortyRows}
        columns={columns}
        idKey="id"
        plugins={{pinned, groups}}
        sticky={sticky}
        dividers="grid"
      />
    </VStack>
  );
}

/**
 * `sticky` with column header groups: every header row sticks as one block.
 * The pinned Service column splits the Identity group, and columns without a
 * group have an empty cell above them. The second table has a themed header.
 */
export const StickyHeaderGroups: StoryObj = {
  render: () => (
    <div style={{padding: 16, display: 'grid', gap: 16}}>
      <HeaderGroupsTable
        label="Sticky services in three header rows"
        columns={threeRowColumns}
      />
      <Theme theme={themedHeaderTheme}>
        <HeaderGroupsTable
          label="Sticky services in two themed header rows"
          columns={twoRowColumns}
        />
      </Theme>
    </div>
  ),
};

const metricColumns: TableColumn<Service>[] = [
  {key: 'name', header: 'Service', width: pixel(160)},
  ...Array.from({length: 60}, (_, index): TableColumn<Service> => {
    const block = Math.floor(index / 6) + 1;
    return {
      key: `metric-${index + 1}`,
      header: `Metric ${index + 1}`,
      width: pixel(120),
      headerGroups:
        block % 4 === 0
          ? undefined
          : [{key: `block-${block}`, header: `Block ${block}`}],
      renderCell: item => `${item.latency} / ${index + 1}`,
    };
  }),
];

/** `sticky` with column header groups, and rows and columns windowed. */
export const StickyHeaderGroupsWindowed: StoryObj = {
  render: function StickyHeaderGroupsWindowedStory() {
    const sticky = useTableSticky();
    const groups = useTableHeaderGroups<Service>();
    const pinned = useTableStickyColumns<Service>({startKeys: ['name']});
    const rows = useTableRowsVirtualization({
      rowHeight: 48,
      initialViewportHeight: 400,
    });
    const columns = useTableColumnsVirtualization({initialViewportWidth: 800});
    return (
      <div style={{padding: 16}}>
        <VStack height={400} width={800}>
          <Table
            aria-label="Sticky windowed services in header groups"
            data={manyRows}
            columns={metricColumns}
            idKey="id"
            plugins={{pinned, groups}}
            virtualization={[rows, columns]}
            sticky={sticky}
          />
        </VStack>
      </div>
    );
  },
};
