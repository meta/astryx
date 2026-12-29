// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState, type CSSProperties, type ReactNode} from 'react';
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
  TableProps,
  UseTableStickyConfig,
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

type ServicesTableProps = Omit<TableProps<Service>, 'data' | 'columns'> &
  Partial<Pick<TableProps<Service>, 'data' | 'columns'>>;

function ServicesTable(props: ServicesTableProps) {
  return (
    <Table data={services} columns={narrowColumns} idKey="id" {...props} />
  );
}

/** A ServicesTable with `sticky`, set up by `config`. */
function StickyServicesTable({
  config,
  ...props
}: Omit<ServicesTableProps, 'sticky'> & {config?: UseTableStickyConfig}) {
  return <ServicesTable sticky={useTableSticky(config)} {...props} />;
}

function Pad({children}: {children: ReactNode}) {
  return <div style={{padding: 16}}>{children}</div>;
}

/** A Stack with a set height, which squeezes the Table in it. */
function PaddedStack({
  height,
  children,
}: {
  height: number;
  children: ReactNode;
}) {
  return (
    <Pad>
      <VStack gap={3} height={height}>
        {children}
      </VStack>
    </Pad>
  );
}

/** A Card with a set height, which scrolls its own content. */
function PaddedCard({children}: {children: ReactNode}) {
  return (
    <Pad>
      <Card height={400}>{children}</Card>
    </Pad>
  );
}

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
    const pinned = useTableStickyColumns<Service>({startKeys: ['name']});
    return (
      <PaddedStack height={420}>
        <Heading level={2}>Services</Heading>
        <StickyServicesTable
          aria-label="Services in a panel"
          columns={wideColumns}
          plugins={{columnResize: resize, sticky: pinned}}
        />
        <Text>40 services</Text>
      </PaddedStack>
    );
  },
};

/**
 * A Table composed from parts scrolls the same way: with
 * useTableSticky its header and footer stick while its rows scroll.
 */
export const ComposedInPanel: StoryObj = {
  render: function ComposedInPanelStory() {
    const sticky = useTableSticky({isFooterSticky: true});
    return (
      <PaddedStack height={360}>
        <Heading level={2}>Composed</Heading>
        <Table aria-label="Composed services" sticky={sticky}>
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
      </PaddedStack>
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
    return (
      <Pad>
        <Button label="Open services" onClick={() => setIsOpen(true)} />
        <Dialog isOpen={isOpen} onOpenChange={setIsOpen} width={560}>
          <DialogHeader title="Services" onOpenChange={setIsOpen} />
          <VStack height={360}>
            <StickyServicesTable aria-label="Services in a dialog" />
          </VStack>
        </Dialog>
      </Pad>
    );
  },
};

/** On a page, wide columns scroll inside the Table, and the page its rows. */
export const PageWide: StoryObj = {
  render: () => (
    <Pad>
      <Text>
        The columns scroll inside the Table; the rows scroll with the page.
      </Text>
      <ServicesTable
        aria-label="Wide services on the page"
        columns={wideColumns}
      />
    </Pad>
  ),
};

/** On a page with `isScrollable={false}`: the page scrolls both ways. */
export const PageWideUnscrolled: StoryObj = {
  render: () => (
    <Pad>
      <Text>The page scrolls both ways.</Text>
      <ServicesTable
        aria-label="Wide services, page scrolls"
        columns={wideColumns}
        isScrollable={false}
      />
    </Pad>
  ),
};

/**
 * In a Stack with a set height, wide columns: the Stack shrinks the Table,
 * whose region already scrolls the columns, so it also scrolls the rows and
 * none are cut off.
 */
export const StackWide: StoryObj = {
  render: () => (
    <PaddedStack height={400}>
      <Text>Text above the Table, in a Stack 400px tall.</Text>
      <ServicesTable
        aria-label="Wide services in a Stack"
        columns={wideColumns}
      />
      <Text>Text below the Table.</Text>
    </PaddedStack>
  ),
};

/**
 * In `<ScrollableArea axis="both">`, wide columns with
 * `isScrollable={false}`: the area scrolls both ways. A default Table in
 * `axis="both"` has a known, separate width bug, which this story does not
 * cover.
 */
export const ScrollableAreaBothUnscrolled: StoryObj = {
  render: () => (
    <Pad>
      <ScrollableArea axis="both" height={400} label="Wide services">
        <ServicesTable
          aria-label="Wide services in a scrollable area"
          columns={wideColumns}
          isScrollable={false}
        />
      </ScrollableArea>
    </Pad>
  ),
};

/** The same with columns that fit: the Table still fills the area. */
export const ScrollableAreaBothUnscrolledNarrow: StoryObj = {
  render: () => (
    <Pad>
      <ScrollableArea axis="both" height={400} width={640} label="Services">
        <ServicesTable
          aria-label="Services in a scrollable area"
          isScrollable={false}
        />
      </ScrollableArea>
    </Pad>
  ),
};

/** In a Card with a set height: the Card scrolls the rows and the header. */
export const InCard: StoryObj = {
  render: () => (
    <PaddedCard>
      <ServicesTable aria-label="Services in a card" />
    </PaddedCard>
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

/** On a page: the header sticks to the top of the page. */
export const StickyOnPage: StoryObj = {
  render: () => (
    <Pad>
      <Text>Scroll the page: the header sticks to its top.</Text>
      <StickyServicesTable aria-label="Sticky services on the page" />
    </Pad>
  ),
};

/**
 * Wide columns on a page: in Chrome 156 and later the header sticks to the
 * page while the columns scroll inside the Table. In older Chrome, Safari and
 * Firefox the header scrolls away with the rows; see
 * StickyWideUnscrolledInPane for a wide Table whose header sticks in every
 * browser.
 */
export const StickyWideOnPage: StoryObj = {
  render: () => (
    <Pad>
      <Text>Wide columns scroll inside the Table; the page scrolls rows.</Text>
      <StickyServicesTable
        aria-label="Sticky wide services on the page"
        columns={wideColumns}
      />
    </Pad>
  ),
};

/** Wide columns in a ScrollableArea. */
export const StickyWideInScrollableArea: StoryObj = {
  render: () => (
    <Pad>
      <ScrollableArea height={400} label="Services">
        <StickyServicesTable
          aria-label="Sticky wide services in a scrollable area"
          columns={wideColumns}
        />
      </ScrollableArea>
    </Pad>
  ),
};

/** In a Stack with a set height: the header sticks in the Table. */
export const StickyInStack: StoryObj = {
  render: () => (
    <PaddedStack height={400}>
      <Text>Text above the Table.</Text>
      <StickyServicesTable
        aria-label="Sticky services in a Stack"
        columns={wideColumns}
      />
      <Text>Text below the Table.</Text>
    </PaddedStack>
  ),
};

const appBarStyle: CSSProperties = {
  position: 'sticky',
  zIndex: 1,
  display: 'flex',
  alignItems: 'center',
  background: 'var(--color-background-body)',
};

/**
 * Under an app's own sticky toolbar: the toolbar takes a z-index,
 * and headerOffset keeps the header below it.
 */
export const StickyUnderAppToolbar: StoryObj = {
  render: () => (
    <Pad>
      <div style={{...appBarStyle, top: 0, height: 48}}>
        <Button label="Add service" size="sm" />
      </div>
      <StickyServicesTable
        aria-label="Sticky services under a toolbar"
        config={{headerOffset: 48}}
      />
    </Pad>
  ),
};

/**
 * In an AppShell with `height="auto"`: the app bar stays above,
 * and `headerOffset` keeps the header below it.
 */
export const StickyInAppShellAuto: StoryObj = {
  render: () => (
    <AppShell
      height="auto"
      topNav={
        <TopNav
          label="Main navigation"
          heading={<TopNavHeading heading="Acme Ops" />}
          startContent={<TopNavItem label="Services" href="#" isSelected />}
        />
      }
      contentPadding={4}>
      <Heading level={2}>Services</Heading>
      <StickyServicesTable
        aria-label="Sticky services in an auto shell"
        config={{headerOffset: 48}}
      />
    </AppShell>
  ),
};

/**
 * In a muted Card with a set height: the header sticks to the
 * Card's top edge. `--table-sticky-background` set to the Card's color makes
 * the stuck header match it.
 */
export const StickyInMutedCard: StoryObj = {
  render: () => (
    <Pad>
      <Card
        height={400}
        variant="muted"
        style={
          {
            '--table-sticky-background': 'var(--color-background-muted)',
          } as CSSProperties
        }>
        <StickyServicesTable aria-label="Sticky services in a muted card" />
      </Card>
    </Pad>
  ),
};

/**
 * On a translucent surface over a pattern: `--table-sticky-background`
 * takes a solid color close to the surface, so the stuck header hides the rows
 * under it.
 */
export const StickyOnTranslucentSurface: StoryObj = {
  render: () => (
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
        <StickyServicesTable aria-label="Sticky services on a translucent surface" />
      </div>
    </div>
  ),
};

/** A Table built from parts, whose footer sticks too. */
function StickyTotalsTable({
  config,
  getRowId,
  ...props
}: {
  'aria-label': string;
  config?: UseTableStickyConfig;
  getRowId?: (service: Service) => string;
}) {
  const sticky = useTableSticky({isFooterSticky: true, ...config});
  return (
    <Table sticky={sticky} {...props}>
      <TableHeader>
        <TableRow isHeaderRow>
          <TableHeaderCell>Service</TableHeaderCell>
          <TableHeaderCell>Owner</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {services.map(service => (
          <TableRow key={service.id} id={getRowId?.(service)}>
            <TableCell>{service.name}</TableCell>
            <TableCell>{service.owner}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          <TableCell>{services.length} services</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

/** With a footer: the composed Table's footer sticks too. */
export const StickyWithFooter: StoryObj = {
  render: () => (
    <Pad>
      <StickyTotalsTable aria-label="Sticky services with a footer" />
    </Pad>
  ),
};

/** With pinned columns in a Stack. */
export const StickyWithPinnedColumns: StoryObj = {
  render: function StickyWithPinnedColumnsStory() {
    const pinned = useTableStickyColumns<Service>({
      startKeys: ['name'],
      endKeys: ['id'],
    });
    return (
      <PaddedStack height={400}>
        <StickyServicesTable
          aria-label="Sticky services with pinned columns"
          columns={wideColumns}
          plugins={{pinned}}
        />
      </PaddedStack>
    );
  },
};

/** In a Card with a set height, the Table wrapped in a div. */
export const StickyInCardWrapped: StoryObj = {
  render: () => (
    <PaddedCard>
      <div>
        <StickyServicesTable aria-label="Sticky services wrapped in a card" />
      </div>
    </PaddedCard>
  ),
};

/** With windowed rows in a Card with a set height. */
export const StickyVirtualizedInCard: StoryObj = {
  render: function StickyVirtualizedInCardStory() {
    const virtualization = useTableRowsVirtualization({
      rowHeight: 48,
      initialViewportHeight: 360,
    });
    return (
      <PaddedCard>
        <StickyServicesTable
          aria-label="Sticky windowed services in a card"
          data={manyRows}
          virtualization={virtualization}
        />
      </PaddedCard>
    );
  },
};

/** In a Card with a set height whose Stack squeezes the Table. */
export const StickySqueezedInCard: StoryObj = {
  render: () => (
    <PaddedCard>
      <VStack gap={3} height="100%">
        <Text>Text above the Table.</Text>
        <StickyServicesTable aria-label="Sticky squeezed services in a card" />
      </VStack>
    </PaddedCard>
  ),
};

/**
 * Wide columns and `isScrollable={false}` in a scrolling pane:
 * the pane scrolls both ways, and the header sticks to its top in every
 * browser.
 */
export const StickyWideUnscrolledInPane: StoryObj = {
  render: () => (
    <Pad>
      <div style={{height: 400, overflow: 'auto'}}>
        <StickyServicesTable
          aria-label="Sticky wide services in a pane"
          columns={wideColumns}
          isScrollable={false}
        />
      </div>
    </Pad>
  ),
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
    const pinned = useTableStickyColumns<Service>({startKeys: ['name']});
    return (
      <Theme theme={themedHeaderTheme}>
        <PaddedStack height={400}>
          <StickyServicesTable
            aria-label="Sticky services with a themed header"
            columns={wideColumns}
            plugins={{pinned}}
          />
        </PaddedStack>
      </Theme>
    );
  },
};

/**
 * With grid keyboard access in a Stack: Page Up and Page Down move
 * by the rows the stuck header and footer leave visible.
 */
export const StickyGridInStack: StoryObj = {
  render: () => (
    <PaddedStack height={380}>
      <StickyServicesTable
        aria-label="Sticky services in a grid"
        accessibility={tableAccessibilityGrid}
      />
    </PaddedStack>
  ),
};

function TwoHeaderRowsTable({label}: {label: string}) {
  const sticky = useTableSticky();
  return (
    // The rows hold nothing focusable, so the Card is the tab stop that scrolls.
    <Card
      height={300}
      role="group"
      aria-label={`${label}, scrolls`}
      tabIndex={0}>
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
          {services.map(row => (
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
 * and above a bottom bar (footerOffset 24). "Go to row 20" brings that row
 * into view, and it stops clear of the stuck header, as it does for a #link.
 */
export const StickyScrollToRow: StoryObj = {
  render: () => (
    <Pad>
      <div style={{...appBarStyle, top: 0, height: 48}}>
        <Button
          label="Go to row 20"
          size="sm"
          onClick={() =>
            document.getElementById('service-svc-20')?.scrollIntoView()
          }
        />
      </div>
      <StickyTotalsTable
        aria-label="Sticky services, scroll to a row"
        config={{headerOffset: 48, footerOffset: 24}}
        getRowId={service => `service-${service.id}`}
      />
      <div style={{...appBarStyle, bottom: 0, height: 24}} />
    </Pad>
  ),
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
  const groups = useTableHeaderGroups<Service>();
  const pinned = useTableStickyColumns<Service>({
    startKeys: ['name'],
    endKeys: ['id'],
  });
  return (
    <VStack height={360} width={800}>
      <StickyServicesTable
        aria-label={label}
        columns={columns}
        plugins={{pinned, groups}}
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
    const groups = useTableHeaderGroups<Service>();
    const pinned = useTableStickyColumns<Service>({startKeys: ['name']});
    const rows = useTableRowsVirtualization({
      rowHeight: 48,
      initialViewportHeight: 400,
    });
    const columns = useTableColumnsVirtualization({initialViewportWidth: 800});
    return (
      <Pad>
        <VStack height={400} width={800}>
          <StickyServicesTable
            aria-label="Sticky windowed services in header groups"
            data={manyRows}
            columns={metricColumns}
            plugins={{pinned, groups}}
            virtualization={[rows, columns]}
          />
        </VStack>
      </Pad>
    );
  },
};
