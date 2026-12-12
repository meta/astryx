// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {
  ISSUE_CONFIG,
  PRIORITY_NOT_LOW,
  STATUS_OPEN,
  TITLE_CRASH,
} from './internal/samples';
import {PowerSearchToken, type PowerSearchTokenProps} from './PowerSearchToken';
import type {PowerSearchFilter} from './PowerSearch.contract';

const status = ISSUE_CONFIG.fields[0]!;
const title = ISSUE_CONFIG.fields[1]!;
const priority = ISSUE_CONFIG.fields[2]!;

const LONG_TITLE =
  'App crashes on launch after updating to the latest release when the device language is set to Portuguese (Brazil)';
const LONG_URL =
  'https://issues.example.com/projects/mobile/crash-reports/2026-11-07/ios-launch-regression-after-update';
const titleIs = (value: string): PowerSearchFilter => ({
  field: 'title',
  operator: 'contains',
  value: {type: 'string', value},
});

export const examples = defineExamples<PowerSearchTokenProps>({
  name: 'PowerSearchToken',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Values format only the portable types (a string as typed, an enum value by its label); core’s number, date, entity and list formatting is not offered.',
    },
    {
      kind: 'platform',
      text: 'The token is named by all its words joined with the list separator ("Status: is, Open"); core reads the drawn text.',
    },
    {
      kind: 'platform',
      text: 'At the largest text sizes the words wrap onto more lines and the pill grows; core keeps one line with an ellipsis.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Filter token',
      props: {
        config: ISSUE_CONFIG,
        filter: STATUS_OPEN,
        field: status,
        operator: status.operators[0]!,
        maxLength: 40,
      },
      source: [
        '<PowerSearchToken',
        '  config={ISSUE_CONFIG}',
        '  filter={{',
        '    field: "status",',
        '    operator: "is",',
        '    value: {type: "enum", value: "open"},',
        '  }}',
        '  field={{',
        '    key: "status",',
        '    label: "Status",',
        '    defaultOperator: "is",',
        '    operators: [',
        '      {',
        '        key: "is",',
        '        label: "is",',
        '        value: {',
        '          type: "enum",',
        '          values: [',
        '            {value: "open", label: "Open"},',
        '            {value: "closed", label: "Closed"},',
        '          ],',
        '        },',
        '      },',
        '    ],',
        '  }}',
        '  operator={{',
        '    key: "is",',
        '    label: "is",',
        '    value: {',
        '      type: "enum",',
        '      values: [',
        '        {value: "open", label: "Open"},',
        '        {value: "closed", label: "Closed"},',
        '      ],',
        '    },',
        '  }}',
        '  maxLength={40}',
        '  onClick={() => …}',
        '  onRemove={() => …}',
        '/>',
      ].join('\n'),
      render: props => (
        <PowerSearchToken
          {...props}
          config={props.config ?? ISSUE_CONFIG}
          filter={props.filter ?? STATUS_OPEN}
          field={props.field ?? status}
          operator={props.operator ?? status.operators[0]!}
          maxLength={props.maxLength ?? 40}
          onClick={() => undefined}
          onRemove={() => undefined}
        />
      ),
    },
    {
      id: 'read-only',
      title: 'Read-only tokens',
      description:
        'Without onClick and onRemove a token only shows the filter.',
      props: {},
      source: [
        '<HStack',
        '  gap={1}',
        '  wrap="wrap"',
        '>',
        '  <PowerSearchToken',
        '    config={ISSUE_CONFIG}',
        '    filter={{',
        '      field: "status",',
        '      operator: "is",',
        '      value: {type: "enum", value: "open"},',
        '    }}',
        '    field={{',
        '      key: "status",',
        '      label: "Status",',
        '      defaultOperator: "is",',
        '      operators: [',
        '        {',
        '          key: "is",',
        '          label: "is",',
        '          value: {',
        '            type: "enum",',
        '            values: [',
        '              {value: "open", label: "Open"},',
        '              {value: "closed", label: "Closed"},',
        '            ],',
        '          },',
        '        },',
        '      ],',
        '    }}',
        '    operator={{',
        '      key: "is",',
        '      label: "is",',
        '      value: {',
        '        type: "enum",',
        '        values: [',
        '          {value: "open", label: "Open"},',
        '          {value: "closed", label: "Closed"},',
        '        ],',
        '      },',
        '    }}',
        '    maxLength={40}',
        '  />',
        '  <PowerSearchToken',
        '    config={ISSUE_CONFIG}',
        '    filter={{',
        '      field: "priority",',
        '      operator: "is_not",',
        '      value: {type: "enum", value: "low"},',
        '    }}',
        '    field={status}',
        '    operator={{',
        '      key: "is_not",',
        '      label: "is not",',
        '      value: {',
        '        type: "enum",',
        '        values: [',
        '          {value: "high", label: "High"},',
        '          {value: "medium", label: "Medium"},',
        '          {value: "low", label: "Low"},',
        '        ],',
        '      },',
        '    }}',
        '    maxLength={40}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={1} wrap="wrap">
          <PowerSearchToken
            {...props}
            config={ISSUE_CONFIG}
            filter={STATUS_OPEN}
            field={status}
            operator={status.operators[0]!}
            maxLength={40}
          />
          <PowerSearchToken
            {...props}
            config={ISSUE_CONFIG}
            filter={PRIORITY_NOT_LOW}
            field={priority}
            operator={priority.operators[1]!}
            maxLength={40}
          />
        </HStack>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'long-value-cut',
      label: 'Long value, cut at 24 characters',
      props: {
        filter: TITLE_CRASH,
        field: title,
        operator: title.operators[0]!,
        maxLength: 24,
      },
    },
    // Edge cases.
    {
      id: 'long-value',
      label: 'Long value, shown in full',
      props: {
        filter: titleIs(LONG_TITLE),
        field: title,
        operator: title.operators[0]!,
        maxLength: 200,
      },
    },
    {
      id: 'unbroken-url',
      label: 'Unbroken URL value',
      props: {
        filter: titleIs(LONG_URL),
        field: title,
        operator: title.operators[0]!,
        maxLength: 200,
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese value',
      props: {
        filter: titleIs('启动后立即崩溃'),
        field: title,
        operator: title.operators[0]!,
      },
    },
    {
      id: 'arabic',
      label: 'Arabic value',
      props: {
        filter: titleIs('تعطل التطبيق عند التشغيل'),
        field: title,
        operator: title.operators[0]!,
      },
    },
    {
      id: 'tiny-max-length',
      label: 'Cut at 5 characters',
      props: {
        filter: TITLE_CRASH,
        field: title,
        operator: title.operators[0]!,
        maxLength: 5,
      },
    },
    {
      id: 'empty-value',
      label: 'Empty text value',
      props: {filter: titleIs(''), field: title, operator: title.operators[0]!},
    },
    {
      id: 'two-word-operator',
      label: 'Two-word operator',
      props: {
        filter: PRIORITY_NOT_LOW,
        field: priority,
        operator: priority.operators[1]!,
      },
    },
    {
      id: 'disabled-long',
      label: 'Disabled, long value',
      props: {
        isDisabled: true,
        filter: titleIs(LONG_TITLE),
        field: title,
        operator: title.operators[0]!,
        maxLength: 200,
      },
    },
    {
      id: 'many-tokens',
      label: '24 tokens wrapping',
      render: () => (
        <HStack gap={1} wrap="wrap">
          {Array.from({length: 24}, (_, index) => (
            <PowerSearchToken
              key={index}
              config={ISSUE_CONFIG}
              filter={titleIs(`build ${index + 1}`)}
              field={title}
              operator={title.operators[0]!}
              maxLength={40}
              onClick={() => undefined}
              onRemove={() => undefined}
            />
          ))}
        </HStack>
      ),
    },
  ],
});
