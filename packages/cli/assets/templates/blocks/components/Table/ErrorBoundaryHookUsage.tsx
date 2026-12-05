// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Table, useTableErrorBoundary} from '@astryxdesign/core/Table';

interface Shipment extends Record<string, unknown> {
  id: string;
  destination: string;
  weightKg: number | null;
}

const shipments: Shipment[] = [
  {id: 'SH-1', destination: 'Lisbon', weightKg: 12.5},
  {id: 'SH-2', destination: 'Osaka', weightKg: null},
  {id: 'SH-3', destination: 'Toronto', weightKg: 4.2},
];

function formatWeight(shipment: Shipment): string {
  if (shipment.weightKg == null) {
    throw new Error(`Shipment ${shipment.id} has no weight`);
  }
  return `${shipment.weightKg.toFixed(1)} kg`;
}

const columns = [
  {key: 'id', header: 'Shipment'},
  {key: 'destination', header: 'Destination'},
  {
    key: 'weightKg',
    header: 'Weight',
    align: 'end' as const,
    renderCell: formatWeight,
  },
];

export default function ErrorBoundaryHookUsage() {
  const errors = useTableErrorBoundary<Shipment>({
    // Send each failure to your error reporting.
    onError: (error, shipment) => console.warn(shipment.id, error),
  });
  return (
    <Table<Shipment>
      aria-label="Shipments"
      data={shipments}
      columns={columns}
      idKey="id"
      plugins={{errors}}
    />
  );
}
