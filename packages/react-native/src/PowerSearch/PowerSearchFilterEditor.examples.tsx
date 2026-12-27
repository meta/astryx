// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {ISSUE_CONFIG, PRIORITY_NOT_LOW, STATUS_OPEN} from './internal/samples';
import {
  PowerSearchFilterEditor,
  type PowerSearchFilterEditorProps,
} from './PowerSearchFilterEditor';
import type {
  PowerSearchConfig,
  PowerSearchFilter,
} from './PowerSearch.contract';

/** The editor beside a read-out of the last saved filter. */
function Editing(
  props: Partial<PowerSearchFilterEditorProps>,
): React.JSX.Element {
  const [saved, setSaved] = React.useState<string>('Nothing saved yet');
  const describe = (filter: PowerSearchFilter) =>
    `${filter.field} ${filter.operator} ${filter.value.value}`;
  return (
    <VStack gap={2}>
      <PowerSearchFilterEditor
        config={ISSUE_CONFIG}
        filter={STATUS_OPEN}
        mode="edit"
        {...props}
        onSave={filter => setSaved(describe(filter))}
        onCancel={() => setSaved('Cancelled')}
      />
      <Text type="supporting" color="secondary">
        {saved}
      </Text>
    </VStack>
  );
}

const titleIs = (value: string): PowerSearchFilter => ({
  field: 'title',
  operator: 'contains',
  value: {type: 'string', value},
});

/** One field with a long label and 24 long-labelled choices. */
const LONG_CONFIG: PowerSearchConfig = {
  name: 'ComponentSearch',
  fields: [
    {
      key: 'component',
      label: 'Component or subsystem that owns the reported regression',
      defaultOperator: 'is',
      operators: [
        {
          key: 'is',
          label: 'is exactly',
          value: {
            type: 'enum',
            values: Array.from({length: 24}, (_, index) => ({
              value: `c${index + 1}`,
              label: `Mobile platform component ${index + 1}, including its background services`,
            })),
          },
        },
      ],
    },
  ],
};

export const examples = defineExamples<PowerSearchFilterEditorProps>({
  name: 'PowerSearchFilterEditor',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Value editors exist for the portable value types only: free text (string) and a single choice (enum); core’s number, date, entity and list editors are not offered.',
    },
    {
      kind: 'platform',
      text: 'Operators and enum values are rows drawn in place, not core’s nested selectors.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Edit a filter',
      props: {config: ISSUE_CONFIG, filter: STATUS_OPEN, mode: 'edit'},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <PowerSearchFilterEditor',
        '    config={ISSUE_CONFIG}',
        '    filter={{',
        '      field: "status",',
        '      operator: "is",',
        '      value: {type: "enum", value: "open"},',
        '    }}',
        '    mode="edit"',
        '    onSave={() => …}',
        '    onCancel={() => …}',
        '  />',
        '  <Text type="supporting" color="secondary">',
        '    Nothing saved yet',
        '  </Text>',
        '</VStack>',
      ].join('\n'),
      render: props => <Editing {...props} />,
    },
  ],
  stories: [
    {id: 'read-only', label: 'Read-only', props: {isReadOnly: true}},
    {
      id: 'save-label',
      label: 'Custom save label',
      props: {saveButtonLabel: 'Update'},
    },
    {
      id: 'operators',
      label: 'Two operators',
      props: {filter: PRIORITY_NOT_LOW},
    },
    {
      id: 'add-text',
      label: 'Add a text filter',
      props: {
        mode: 'add',
        filter: {
          field: 'title',
          operator: 'contains',
          value: {type: 'string', value: ''},
        },
      },
    },
    // Edge cases.
    {
      id: 'long-text-value',
      label: 'Long text value',
      props: {
        filter: titleIs(
          'App crashes on launch after updating to the latest release when the device language is set to Portuguese (Brazil)',
        ),
      },
    },
    {
      id: 'unbroken-url',
      label: 'Unbroken URL value',
      props: {
        filter: titleIs(
          'https://issues.example.com/projects/mobile/crash-reports/2026-11-07/ios-launch-regression-after-update',
        ),
      },
    },
    {
      id: 'non-latin-value',
      label: 'Chinese and Arabic value',
      props: {filter: titleIs('启动后立即崩溃 · تعطل التطبيق عند التشغيل')},
    },
    {
      id: 'long-save-label',
      label: 'Long save label',
      props: {saveButtonLabel: 'Save and apply to every saved view'},
    },
    {
      id: 'many-values',
      label: '24 choices with long labels',
      props: {
        config: LONG_CONFIG,
        filter: {
          field: 'component',
          operator: 'is',
          value: {type: 'enum', value: 'c3'},
        },
      },
    },
    {
      id: 'add-enum',
      label: 'Add a choice filter, nothing chosen',
      props: {
        mode: 'add',
        filter: {
          field: 'priority',
          operator: 'is',
          value: {type: 'enum', value: ''},
        },
      },
    },
    {
      id: 'read-only-text',
      label: 'Read-only text filter',
      props: {isReadOnly: true, filter: titleIs('crash on launch')},
    },
  ],
});
