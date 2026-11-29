// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Twelve grouped employee columns and the state from
 *   useTableColumnSettingsState
 * @output A TableColumnSettingsMenu with grouped columns and a bounded height
 *   above a wide Table
 * @position Lab TableColumnSettingsMenu's docsite example and copyable CLI block
 */

import {useState} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {
  Table,
  useTableColumnSettings,
  useTableColumnSettingsState,
  type ColumnSettingsOption,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {Toolbar} from '@astryxdesign/core/Toolbar';
import {TableColumnSettingsMenu} from '@astryxdesign/lab';

interface Employee extends Record<string, unknown> {
  id: string;
  name: string;
  email: string;
  phone: string;
  office: string;
  team: string;
  manager: string;
  role: string;
  level: string;
  startDate: string;
  location: string;
  timeZone: string;
  status: string;
}

const employees: Employee[] = [
  {
    id: '1',
    name: 'Ana Costa',
    email: 'ana@example.com',
    phone: '+1 555 0100',
    office: 'North 4',
    team: 'Platform',
    manager: 'Dana Levi',
    role: 'Engineer',
    level: 'Senior',
    startDate: '2021-04-12',
    location: 'Lisbon',
    timeZone: 'UTC+0',
    status: 'Active',
  },
  {
    id: '2',
    name: 'Bruno Silva',
    email: 'bruno@example.com',
    phone: '+1 555 0101',
    office: 'South 2',
    team: 'Product',
    manager: 'Dana Levi',
    role: 'Designer',
    level: 'Staff',
    startDate: '2019-09-02',
    location: 'Sao Paulo',
    timeZone: 'UTC-3',
    status: 'Away',
  },
];

const columnOptions: ColumnSettingsOption[] = [
  {key: 'name', label: 'Name', isAlwaysVisible: true},
  {key: 'email', label: 'Email', group: 'Contact'},
  {key: 'phone', label: 'Phone', group: 'Contact'},
  {key: 'office', label: 'Office', group: 'Contact'},
  {key: 'team', label: 'Team', group: 'Organization'},
  {key: 'manager', label: 'Manager', group: 'Organization'},
  {key: 'role', label: 'Role', group: 'Organization'},
  {key: 'level', label: 'Level', group: 'Organization'},
  {key: 'startDate', label: 'Start date', group: 'Employment'},
  {key: 'location', label: 'Location', group: 'Employment'},
  {key: 'timeZone', label: 'Time zone', group: 'Employment'},
  {key: 'status', label: 'Status', group: 'Employment'},
];

const columns: TableColumn<Employee>[] = columnOptions.map(option => ({
  key: option.key,
  header: option.label,
}));

export default function TableColumnSettingsMenuManyColumns() {
  const [activeKeys, setActiveKeys] = useState<ReadonlyArray<string>>([
    'name',
    'email',
    'team',
    'role',
    'status',
  ]);
  const state = useTableColumnSettingsState({
    columns: columnOptions,
    activeColumnKeys: activeKeys,
    onChangeActiveColumnKeys: setActiveKeys,
  });
  const columnSettings = useTableColumnSettings<Employee>(
    state.columnSettingsConfig,
  );

  return (
    <VStack gap={3} width="100%">
      <Toolbar
        label="Directory actions"
        startContent={<Text type="label">Directory</Text>}
        endContent={
          <TableColumnSettingsMenu
            state={state}
            alignment="end"
            menuMaxHeight={320}
          />
        }
      />
      <Table
        data={employees}
        columns={columns}
        idKey="id"
        plugins={{columnSettings}}
      />
    </VStack>
  );
}
