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
  useTableStickyColumns,
  pixel,
} from '@astryxdesign/core/Table';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Button} from '@astryxdesign/core/Button';
import {ScrollableArea} from '@astryxdesign/core/ScrollableArea';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import type {TableColumn} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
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
 * `isScrollable`: the Table scrolls its rows inside the space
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
            isScrollable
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
 * `isScrollable` its header and footer stick to the panel.
 */
export const ComposedInPanel: StoryObj = {
  render: function ComposedInPanelStory() {
    return (
      <div style={{padding: 16}}>
        <VStack gap={3} height={360}>
          <Heading level={2}>Composed</Heading>
          <Table aria-label="Composed services" isScrollable>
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
              isScrollable
            />
          </VStack>
        </Dialog>
      </div>
    );
  },
};

const intro = (
  <Text>
    The header sticks to whatever scrolls around the Table, with no prop.
  </Text>
);

/** On a scrolling page, the header sticks to the top of the page. */
export const StickyOnPage: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      {intro}
      <Table
        aria-label="Services on the page"
        data={services}
        columns={narrowColumns}
        idKey="id"
      />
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

/** In an AppShell with `height="auto"`, the header sticks below the app bar. */
export const StickyInAppShell: StoryObj = {
  render: () => (
    <AppShell height="auto" topNav={<AppBar />} contentPadding={4}>
      {intro}
      <Table
        aria-label="Services in the shell"
        data={services}
        columns={narrowColumns}
        idKey="id"
      />
    </AppShell>
  ),
};

/** In a ScrollableArea inside the shell, the header sticks to the area's top. */
export const StickyInScrollableArea: StoryObj = {
  render: () => (
    <AppShell height="auto" topNav={<AppBar />} contentPadding={4}>
      {intro}
      <ScrollableArea height={320}>
        <Table
          aria-label="Services in a scrollable area"
          data={services}
          columns={narrowColumns}
          idKey="id"
        />
      </ScrollableArea>
    </AppShell>
  ),
};

/**
 * In the app's own scrolling element inside the shell, the app resets the
 * offset on that element, so the header sticks to its top.
 */
export const StickyInOwnScroller: StoryObj = {
  render: () => (
    <AppShell height="auto" topNav={<AppBar />} contentPadding={4}>
      {intro}
      <div
        style={
          {
            height: 320,
            overflow: 'auto',
            '--astryx-sticky-offset': '0px',
          } as CSSProperties
        }>
        <Table
          aria-label="Services in the app's scroller"
          data={services}
          columns={narrowColumns}
          idKey="id"
        />
      </div>
    </AppShell>
  ),
};

/**
 * An app with its own sticky toolbar sets `--astryx-sticky-offset` to the
 * toolbar's height, so the header sticks below the toolbar.
 */
export const StickyBelowToolbar: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      {intro}
      <div style={{'--astryx-sticky-offset': '48px'} as CSSProperties}>
        <div
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 4,
            height: 48,
            display: 'flex',
            alignItems: 'center',
            background: 'var(--color-background-body)',
          }}>
          <Button label="Add service" size="sm" />
        </div>
        <Table
          aria-label="Services below a toolbar"
          data={services}
          columns={narrowColumns}
          idKey="id"
        />
      </div>
    </div>
  ),
};

/**
 * An app's own sticky toolbar directly under the AppShell header sticks at
 * the header's height, and sets the offset once to the header's height plus
 * its own, so the Table header sticks below both.
 */
export const StickyBelowToolbarInAppShell: StoryObj = {
  render: () => (
    <AppShell height="auto" topNav={<AppBar />} contentPadding={4}>
      {intro}
      <div
        style={
          {
            '--astryx-sticky-offset':
              'calc(var(--astryx-app-shell-header-height, 0px) + 48px)',
          } as CSSProperties
        }>
        <div
          style={{
            position: 'sticky',
            top: 'var(--astryx-app-shell-header-height, 0px)',
            zIndex: 4,
            height: 48,
            display: 'flex',
            alignItems: 'center',
            background: 'var(--color-background-body)',
          }}>
          <Button label="Add service" size="sm" />
        </div>
        <Table
          aria-label="Services below a toolbar in the shell"
          data={services}
          columns={narrowColumns}
          idKey="id"
        />
      </div>
    </AppShell>
  ),
};
