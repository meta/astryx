// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useMemo, useRef, useState} from 'react';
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
  useTableStickyColumns,
  pixel,
} from '@astryxdesign/core/Table';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import type {TableColumn} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
import {ScrollableArea} from '@astryxdesign/core/ScrollableArea';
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
 * `scrollContainer="page"`: the page scrolls the rows and the header sticks
 * to the top of the window. The first column is pinned.
 */
export const Page: StoryObj = {
  render: function PageStory() {
    const sticky = useTableStickyColumns<Service>({startKeys: ['name']});
    return (
      <VStack gap={4}>
        <div style={{padding: 16}}>
          <Heading level={2}>Services</Heading>
          <Text>Scroll the page: the header stays at the top.</Text>
        </div>
        <Table
          aria-label="Services"
          data={services}
          columns={narrowColumns}
          idKey="id"
          scrollContainer="page"
          plugins={{sticky}}
        />
        <div style={{height: 1200, padding: 16}}>
          <Text>After the table, the header scrolls away with it.</Text>
        </div>
      </VStack>
    );
  },
};

/**
 * `scrollContainer="page"` with columns wider than the window. While the
 * columns scroll sideways, the header stays in flow.
 */
export const PageWideColumns: StoryObj = {
  render: function PageWideStory() {
    const sticky = useTableStickyColumns<Service>({startKeys: ['name']});
    return (
      <VStack gap={4}>
        <div style={{padding: 16}}>
          <Heading level={2}>Services, every column</Heading>
          <Text>
            These columns scroll sideways, so the header stays in flow.
          </Text>
        </div>
        <Table
          aria-label="Services, every column"
          data={services}
          columns={wideColumns}
          idKey="id"
          scrollContainer="page"
          plugins={{sticky}}
        />
      </VStack>
    );
  },
};

/**
 * `scrollContainer="table"`: the Table scrolls its rows inside the space
 * its parent leaves it, so the toolbar above and the footer below stay in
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
            scrollContainer="table"
            plugins={{columnResize: resize, sticky}}
          />
          <Text>40 services</Text>
        </VStack>
      </div>
    );
  },
};

/**
 * A Table composed from parts scrolls the same way: with
 * `scrollContainer="table"` its header and footer stick to the panel.
 */
export const ComposedInPanel: StoryObj = {
  render: function ComposedInPanelStory() {
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={360}>
          <Heading level={2}>Composed</Heading>
          <Table aria-label="Composed services" scrollContainer="table">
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
              scrollContainer="table"
            />
          </VStack>
        </Dialog>
      </div>
    );
  },
};

/**
 * A ref: the app's own scroller, a ScrollableArea viewport, scrolls the rows,
 * and the header sticks to its top.
 */
export const InScrollableArea: StoryObj = {
  render: function InScrollableAreaStory() {
    const scrollerRef = useRef<HTMLDivElement>(null);
    return (
      <div style={{padding: 16}}>
        <Heading level={2}>Services</Heading>
        <ScrollableArea
          ref={scrollerRef}
          axis="block"
          height={360}
          label="Services pane">
          <Text>Each service and who owns it.</Text>
          <Table
            aria-label="Services in a pane"
            data={services}
            columns={narrowColumns}
            idKey="id"
            scrollContainer={scrollerRef}
          />
        </ScrollableArea>
      </div>
    );
  },
};

/**
 * A ref to an element that scrolls both ways: it scrolls the columns too, the
 * header sticks to its top, and the pinned first column sticks to its start
 * edge, with its shadow while the columns are scrolled.
 */
export const InScrollableAreaBothAxes: StoryObj = {
  render: function InScrollableAreaBothAxesStory() {
    const scrollerRef = useRef<HTMLDivElement>(null);
    const sticky = useTableStickyColumns<Service>({startKeys: ['name']});
    return (
      <div style={{padding: 16}}>
        <ScrollableArea
          ref={scrollerRef}
          axis="both"
          stickyContainment="always"
          height={360}
          width={560}
          label="Services, every column">
          <Table
            aria-label="Services in a two-way pane"
            data={services}
            columns={wideColumns}
            idKey="id"
            scrollContainer={scrollerRef}
            plugins={{sticky}}
          />
        </ScrollableArea>
      </div>
    );
  },
};

/**
 * The same two-way pane with column windowing on: the element scrolls the
 * columns, so every column renders.
 */
// Twenty-four columns of plain values, enough that a columns capability
// would window them.
const manyColumns: TableColumn<Record<string, unknown>>[] = Array.from(
  {length: 24},
  (_, i) => ({
    key: `field${i}`,
    header: i === 0 ? 'Service' : `Field ${i}`,
    width: pixel(i === 0 ? 160 : 120),
  }),
);
const manyRows = services.map(service => {
  const row: Record<string, unknown> = {id: service.id};
  for (let i = 0; i < 24; i++) {
    row[`field${i}`] = i === 0 ? service.name : `${service.name} ${i}`;
  }
  return row;
});

export const InScrollableAreaBothAxesWindowed: StoryObj = {
  render: function InScrollableAreaBothAxesWindowedStory() {
    const scrollerRef = useRef<HTMLDivElement>(null);
    const sticky = useTableStickyColumns<Record<string, unknown>>({
      startKeys: ['field0'],
    });
    const columnsWindow = useTableColumnsVirtualization({
      initialViewportWidth: 560,
    });
    return (
      <div style={{padding: 16}}>
        <ScrollableArea
          ref={scrollerRef}
          axis="both"
          stickyContainment="always"
          height={360}
          width={560}
          label="Services, windowed columns">
          <Table
            aria-label="Services with windowed columns"
            data={manyRows}
            columns={manyColumns}
            idKey="id"
            scrollContainer={scrollerRef}
            plugins={{sticky}}
            virtualization={columnsWindow}
          />
        </ScrollableArea>
      </div>
    );
  },
};

/**
 * A ref to an element beside the Table, not around it: the Table scrolls as
 * without the prop, and its header stays in flow.
 */
export const RefOutsideTable: StoryObj = {
  render: function RefOutsideTableStory() {
    const asideRef = useRef<HTMLDivElement>(null);
    return (
      <div style={{padding: 16}}>
        <div ref={asideRef}>
          <Text>A note beside the table.</Text>
        </div>
        <Table
          aria-label="Services beside a note"
          data={services}
          columns={narrowColumns}
          idKey="id"
          scrollContainer={asideRef}
        />
      </div>
    );
  },
};

/**
 * A ref to the page root is the page: the header sticks to the window, also
 * when the root always shows its scrollbar (`overflow-y: scroll`).
 */
export const RefToPageRoot: StoryObj = {
  render: function RefToPageRootStory() {
    const rootRef = useMemo(
      () => ({
        current:
          typeof document === 'undefined'
            ? null
            : (document.scrollingElement as HTMLElement | null),
      }),
      [],
    );
    return (
      <div style={{padding: 16}}>
        <style>{'html { overflow-y: scroll; }'}</style>
        <Table
          aria-label="Services under the page root"
          data={services}
          columns={narrowColumns}
          idKey="id"
          scrollContainer={rootRef}
        />
      </div>
    );
  },
};
