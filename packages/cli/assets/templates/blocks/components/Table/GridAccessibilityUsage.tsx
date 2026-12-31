// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Button} from '@astryxdesign/core/Button';
import {Table, tableAccessibilityGrid} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';

interface Person extends Record<string, unknown> {
  id: string;
  name: string;
  team: string;
  location: string;
}

const people: Person[] = [
  {id: '1', name: 'Alice Johnson', team: 'Design Systems', location: 'Lisbon'},
  {id: '2', name: 'Bob Smith', team: 'Platform', location: 'Toronto'},
  {id: '3', name: 'Charlie Brown', team: 'Growth', location: 'Remote'},
  {id: '4', name: 'Diana Prince', team: 'Platform', location: 'Nairobi'},
];

const columns: TableColumn<Person>[] = [
  {key: 'name', header: 'Name'},
  {key: 'team', header: 'Team'},
  {key: 'location', header: 'Location'},
  {
    key: 'contact',
    header: 'Contact',
    renderCell: person => (
      <Button label={`Email ${person.name.split(' ')[0]}`} size="sm" />
    ),
  },
];

export default function GridAccessibilityUsage() {
  return (
    <Table
      aria-label="Team members"
      data={people}
      columns={columns}
      idKey="id"
      accessibility={tableAccessibilityGrid}
    />
  );
}
