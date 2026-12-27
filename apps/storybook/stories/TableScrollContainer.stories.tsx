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
  useTableStickyColumns,
  pixel,
} from '@astryxdesign/core/Table';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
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
 * A ref to an element that scrolls both ways, with columns wider than it:
 * the element scrolls the rows, and the Table keeps scrolling its own
 * columns.
 */
export const InScrollingPaneWideColumns: StoryObj = {
  render: function InScrollingPaneWideColumnsStory() {
    const paneRef = useRef<HTMLDivElement>(null);
    const sticky = useTableStickyColumns<Service>({startKeys: ['name']});
    return (
      <div style={{padding: 16}}>
        <div
          ref={paneRef}
          role="group"
          aria-label="Services pane, both ways"
          style={{height: 360, width: 560, overflow: 'auto'}}>
          <Table
            aria-label="Wide services in a pane"
            data={services}
            columns={wideColumns}
            idKey="id"
            scrollContainer={paneRef}
            plugins={{sticky}}
          />
        </div>
      </div>
    );
  },
};

/**
 * A ref to boxes that do not scroll, a plain wrapper and a Card: the header
 * stays in flow as the page scrolls. A ScrollableArea the rows fit passes
 * sticky through to the page, as it does for every sticky element in it, so
 * there the header sticks to the window.
 */
export const RefToBoxThatDoesNotScroll: StoryObj = {
  render: function RefToBoxThatDoesNotScrollStory() {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const fitsRef = useRef<HTMLDivElement>(null);
    return (
      <div style={{padding: 16}}>
        <div ref={wrapperRef}>
          <Table
            aria-label="Services in a wrapper"
            data={services}
            columns={narrowColumns}
            idKey="id"
            scrollContainer={wrapperRef}
          />
        </div>
        <ScrollableArea
          ref={fitsRef}
          axis="block"
          height={360}
          label="A pane the rows fit">
          <div
            data-testid="sticky-in-fitting-pane"
            style={{position: 'sticky', top: 0, height: 1}}
          />
          <Table
            aria-label="Services in a pane they fit"
            data={services.slice(0, 3)}
            columns={narrowColumns}
            idKey="id"
            scrollContainer={fitsRef}
          />
        </ScrollableArea>
        <Card ref={cardRef}>
          <Table
            aria-label="Services in a card"
            data={services}
            columns={narrowColumns}
            idKey="id"
            scrollContainer={cardRef}
          />
        </Card>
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
