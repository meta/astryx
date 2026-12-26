// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Four member columns and the state from useTableColumnSettingsState
 * @output A toolbar with TableColumnSettingsMenu above the Table it controls
 * @position Lab TableColumnSettingsMenu's docsite example and copyable CLI block
 */

import {useState} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {
  Table,
  useTableColumnSettings,
  useTableColumnSettingsState,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {Toolbar} from '@astryxdesign/core/Toolbar';
import {TableColumnSettingsMenu} from '@astryxdesign/lab';

interface Member extends Record<string, unknown> {
  id: string;
  name: string;
  email: string;
  role: string;
  team: string;
}

const members: Member[] = [
  {
    id: '1',
    name: 'Ana Costa',
    email: 'ana@example.com',
    role: 'Engineer',
    team: 'Platform',
  },
  {
    id: '2',
    name: 'Bruno Silva',
    email: 'bruno@example.com',
    role: 'Designer',
    team: 'Product',
  },
  {
    id: '3',
    name: 'Chen Wei',
    email: 'chen@example.com',
    role: 'Manager',
    team: 'Platform',
  },
];

const columns: TableColumn<Member>[] = [
  {key: 'name', header: 'Name'},
  {key: 'email', header: 'Email'},
  {key: 'role', header: 'Role'},
  {key: 'team', header: 'Team'},
];

const columnOptions = [
  {key: 'name', label: 'Name', isAlwaysVisible: true},
  {key: 'email', label: 'Email'},
  {key: 'role', label: 'Role'},
  {key: 'team', label: 'Team'},
];

export default function TableColumnSettingsMenuCompact() {
  const [activeKeys, setActiveKeys] = useState<ReadonlyArray<string>>([
    'name',
    'email',
    'role',
  ]);
  const state = useTableColumnSettingsState({
    columns: columnOptions,
    activeColumnKeys: activeKeys,
    onChangeActiveColumnKeys: setActiveKeys,
  });
  const columnSettings = useTableColumnSettings<Member>(
    state.columnSettingsConfig,
  );

  return (
    <VStack gap={3} width="100%">
      <Toolbar
        label="Team actions"
        startContent={<Text type="label">Team</Text>}
        endContent={<TableColumnSettingsMenu state={state} alignment="end" />}
      />
      <Table
        data={members}
        columns={columns}
        idKey="id"
        plugins={{columnSettings}}
      />
    </VStack>
  );
}
