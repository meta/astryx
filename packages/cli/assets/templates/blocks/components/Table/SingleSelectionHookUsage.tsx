// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {
  Table,
  useTableSelectionState,
  useTableSingleSelection,
} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

interface Plan extends Record<string, unknown> {
  id: string;
  name: string;
  seats: string;
  price: string;
  isLegacy: boolean;
}

const plans: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    seats: 'Up to 5',
    price: '$0',
    isLegacy: false,
  },
  {
    id: 'team',
    name: 'Team',
    seats: 'Up to 50',
    price: '$8 per seat',
    isLegacy: false,
  },
  {
    id: 'business',
    name: 'Business',
    seats: 'Unlimited',
    price: '$15 per seat',
    isLegacy: false,
  },
  {
    id: 'classic',
    name: 'Classic',
    seats: 'Up to 20',
    price: '$5 per seat',
    isLegacy: true,
  },
];

const columns: TableColumn<Plan>[] = [
  {key: 'name', header: 'Plan'},
  {key: 'seats', header: 'Seats'},
  {key: 'price', header: 'Price'},
];

export default function SingleSelectionHookUsage() {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
    () => new Set(['team']),
  );
  const {selectionConfig} = useTableSelectionState<Plan>({
    data: plans,
    idKey: 'id',
    selectedKeys,
    setSelectedKeys,
    getIsItemEnabled: plan => !plan.isLegacy,
    selectionMode: 'single',
  });
  const selection = useTableSingleSelection<Plan>({
    ...selectionConfig,
    getRowLabel: plan => plan.name,
  });
  const chosen = plans.find(plan => selectedKeys.has(plan.id));

  return (
    <VStack gap={3}>
      <Table
        aria-label="Plans"
        data={plans}
        columns={columns}
        idKey="id"
        plugins={{selection}}
      />
      <Text type="supporting">Chosen plan: {chosen?.name ?? 'none'}</Text>
    </VStack>
  );
}
