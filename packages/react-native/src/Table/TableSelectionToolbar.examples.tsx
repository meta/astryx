// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {VStack} from '../VStack/VStack';
import {SAMPLE_PEOPLE} from './internal/samples';
import {Table} from './Table';
import {
  TableSelectionToolbar,
  type TableSelectionToolbarProps,
} from './TableSelectionToolbar';
import {
  TABLE_SELECTION_TOOLBAR_CONTRACT,
  type TableSelectionState,
} from './TableSelectionToolbar.contract';

function selectionOf(
  keys: readonly string[],
  clear: () => void,
): TableSelectionState {
  return {
    selectedKeys: keys,
    selectedCount: keys.length,
    hasSelection: keys.length > 0,
    clearSelection: clear,
  };
}

/** App state: two rows start selected; the toolbar's clear empties the selection and a button selects again. */
function SelectionSample(
  props: Partial<TableSelectionToolbarProps>,
): React.JSX.Element {
  const [keys, setKeys] = React.useState<readonly string[]>(['alice', 'carol']);
  return (
    <VStack gap={2}>
      <TableSelectionToolbar
        {...props}
        selection={props.selection ?? selectionOf(keys, () => setKeys([]))}
        startContent={
          <>
            <Button
              label="Archive"
              variant="secondary"
              onClick={() => undefined}
            />
            <Button
              label="Delete"
              variant="destructive"
              onClick={() => setKeys([])}
            />
          </>
        }
      />
      {keys.length === 0 ? (
        <Button
          label="Select two rows"
          variant="ghost"
          size="sm"
          onClick={() => setKeys(['alice', 'carol'])}
        />
      ) : null}
      <Table
        data={SAMPLE_PEOPLE}
        idKey="id"
        columns={[
          {key: 'name', header: 'Name'},
          {key: 'role', header: 'Role'},
        ]}
      />
    </VStack>
  );
}

export const examples = defineExamples<TableSelectionToolbarProps>({
  name: 'TableSelectionToolbar',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'renderSelectionLabel is web-only (a render function): the count words come from the strings catalog’s selectedCount template',
    },
    {
      kind: 'missing',
      text: 'core’s useTableSelection plugin is web-only: the Table takes useTableSelectionState’s selectionConfig in its `selection` prop instead',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size', 'variant'],
  examples: [
    {
      id: 'default',
      title: 'Table selection toolbar',
      props: {
        ...seed<TableSelectionToolbarProps>(
          'TableSelectionToolbar',
          TABLE_SELECTION_TOOLBAR_CONTRACT,
        ),
      },
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <TableSelectionToolbar',
        '    selection={{',
        '      selectedKeys: ["alice", "carol"],',
        '      selectedCount: 2,',
        '      hasSelection: true,',
        '      clearSelection: () => …,',
        '    }}',
        '    startContent={',
        '      <>',
        '        <Button',
        '          label="Archive"',
        '          variant="secondary"',
        '          onClick={() => …}',
        '        />',
        '        <Button',
        '          label="Delete"',
        '          variant="destructive"',
        '          onClick={() => …}',
        '        />',
        '      </>',
        '    }',
        '  />',
        '  <Table',
        '    data={SAMPLE_PEOPLE}',
        '    idKey="id"',
        '    columns={[',
        '      {key: "name", header: "Name"},',
        '      {key: "role", header: "Role"},',
        '    ]}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => <SelectionSample {...props} />,
    },
    {
      id: 'custom-words',
      title: 'Own name and clear words',
      props: {
        label: 'Selected people',
        clearLabel: 'Clear selection',
        selection: selectionOf(['alice'], () => undefined),
      },
      render: props => (
        <TableSelectionToolbar
          {...props}
          selection={props.selection ?? selectionOf(['alice'], () => undefined)}
        />
      ),
    },
  ],
  stories: [
    {
      id: 'nothing-selected',
      label: 'Nothing selected',
      props: {selection: selectionOf([], () => undefined)},
    },
    {
      id: 'one-selected',
      label: 'One row selected',
      props: {selection: selectionOf(['alice'], () => undefined)},
    },
    {
      id: 'all-selected',
      label: 'Every row selected',
      props: {
        selection: selectionOf(
          ['alice', 'bob', 'carol', 'dan'],
          () => undefined,
        ),
      },
    },
    {
      id: 'thousands-selected',
      label: '12,500 rows selected',
      props: {
        selection: selectionOf(
          Array.from({length: 12500}, (_, index) => `row-${index}`),
          () => undefined,
        ),
      },
    },
    {
      id: 'long-label',
      label: 'Long name and clear words',
      example: 'custom-words',
      props: {
        label: 'Selected people across every page of this search',
        clearLabel: 'Clear every selected person from this list',
      },
    },
    {
      id: 'unbroken-label',
      label: 'One long unbroken name',
      example: 'custom-words',
      props: {label: 'Mitarbeiterauswahlübersicht'},
    },
    {
      id: 'arabic',
      label: 'Arabic words',
      example: 'custom-words',
      props: {label: 'الأشخاص المحددون', clearLabel: 'مسح التحديد'},
    },
    {
      id: 'chinese',
      label: 'Chinese words',
      example: 'custom-words',
      props: {label: '已选人员 · 李小龍', clearLabel: '清除'},
    },
    {
      id: 'large-section-long',
      label: 'Large, section surface, long name',
      example: 'custom-words',
      props: {
        size: 'lg',
        variant: 'section',
        label: 'Selected people across every page of this search',
      },
    },
    {
      id: 'six-actions',
      label: 'Six actions in the toolbar',
      render: props => (
        <TableSelectionToolbar
          {...props}
          selection={
            props.selection ?? selectionOf(['alice', 'carol'], () => undefined)
          }
          startContent={
            <>
              <Button
                label="Archive"
                variant="secondary"
                onClick={() => undefined}
              />
              <Button
                label="Move to folder"
                variant="secondary"
                onClick={() => undefined}
              />
              <Button
                label="Assign"
                variant="secondary"
                onClick={() => undefined}
              />
              <Button
                label="Export as spreadsheet"
                variant="secondary"
                onClick={() => undefined}
              />
              <Button
                label="Share"
                variant="secondary"
                onClick={() => undefined}
              />
              <Button
                label="Delete"
                variant="destructive"
                onClick={() => undefined}
              />
            </>
          }
        />
      ),
    },
  ],
});
