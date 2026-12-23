// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {Table, useTableStickyColumns, pixel} from '@astryxdesign/core/Table';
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

const narrowColumns: TableColumn<Service>[] = [
  {key: 'name', header: 'Service'},
  {key: 'owner', header: 'Owner'},
  {key: 'status', header: 'Status'},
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
            plugins={{sticky}}
          />
          <Text>40 services</Text>
        </VStack>
      </div>
    );
  },
};
