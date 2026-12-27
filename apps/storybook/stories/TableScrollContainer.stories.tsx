// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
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
  useTableStickyColumns,
  pixel,
} from '@astryxdesign/core/Table';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import type {TableColumn} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Card} from '@astryxdesign/core/Card';
import {ScrollableArea} from '@astryxdesign/core/ScrollableArea';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';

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
 * view. The header sticks to the top of the Table; the first column is
 * pinned.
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
          />
          <Text>40 services</Text>
        </VStack>
      </div>
    );
  },
};

/**
 * A Table composed from parts scrolls the same way: its header and footer
 * stick to the Table while its rows scroll.
 */
export const ComposedInPanel: StoryObj = {
  render: function ComposedInPanelStory() {
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={360}>
          <Heading level={2}>Composed</Heading>
          <Table aria-label="Composed services">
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

/** 2. In a Stack with a set height, wide columns: both axes scroll. */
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
 * `isScrollable={false}`: the area scrolls both ways, and the header sticks to
 * its top.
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

/** 5. In a Card with a set height: the Card scrolls, and the header sticks. */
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
