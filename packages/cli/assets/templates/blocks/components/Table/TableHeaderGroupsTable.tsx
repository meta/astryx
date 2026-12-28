// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Table, useTableHeaderGroups, pixel} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';

interface RegionSales extends Record<string, unknown> {
  id: string;
  region: string;
  jan: number;
  feb: number;
  mar: number;
  apr: number;
  may: number;
  jun: number;
  total: number;
}

const sales: RegionSales[] = [
  {
    id: 'west',
    region: 'West',
    jan: 80,
    feb: 86,
    mar: 91,
    apr: 95,
    may: 90,
    jun: 99,
    total: 541,
  },
  {
    id: 'east',
    region: 'East',
    jan: 63,
    feb: 70,
    mar: 58,
    apr: 61,
    may: 66,
    jun: 72,
    total: 390,
  },
  {
    id: 'south',
    region: 'South',
    jan: 41,
    feb: 38,
    mar: 44,
    apr: 52,
    may: 49,
    jun: 55,
    total: 279,
  },
];

const q1 = {key: 'q1', header: 'Q1'};
const q2 = {key: 'q2', header: 'Q2'};

function month(
  key: string,
  header: string,
  quarter: typeof q1,
): TableColumn<RegionSales> {
  return {key, header, width: pixel(72), align: 'end', headerGroups: [quarter]};
}

const columns: TableColumn<RegionSales>[] = [
  {key: 'region', header: 'Region', width: pixel(120)},
  month('jan', 'Jan', q1),
  month('feb', 'Feb', q1),
  month('mar', 'Mar', q1),
  month('apr', 'Apr', q2),
  month('may', 'May', q2),
  month('jun', 'Jun', q2),
  {key: 'total', header: 'Total', width: pixel(88), align: 'end'},
];

export default function TableHeaderGroupsTable() {
  // Each month lists its quarter, and the plugin draws the quarter row.
  const groups = useTableHeaderGroups<RegionSales>();

  return (
    <Table
      data={sales}
      columns={columns}
      idKey="id"
      dividers="grid"
      plugins={{groups}}
    />
  );
}
