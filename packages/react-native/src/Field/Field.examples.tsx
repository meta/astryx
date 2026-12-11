// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {StackItem} from '../Stack/StackItem';
import {TextInput} from '../TextInput/TextInput';
import {Field, type FieldProps} from './Field';
import {FIELD_CONTRACT} from './Field.contract';
import {ChoiceRow} from './internal/samples';

const STRICTNESS = ['Lenient', 'Balanced', 'Strict'] as const;

function Strictness({
  isDisabled = false,
}: {
  isDisabled?: boolean;
}): React.JSX.Element {
  const [value, setValue] = React.useState<string>('Balanced');
  return (
    <ChoiceRow
      choices={STRICTNESS}
      value={value}
      onChange={setValue}
      isDisabled={isDisabled}
    />
  );
}

/** Core's filter bar: a search field that takes the free space and wraps above the other filters on a phone. */
function OrdersFilterBar(): React.JSX.Element {
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState<string>('Awaiting fulfillment');
  return (
    <HStack gap={2} wrap="wrap" vAlign="center">
      <StackItem size="fill">
        <TextInput
          label="Search orders"
          isLabelHidden
          placeholder="Search by order or customer"
          startIcon="search"
          value={query}
          onChange={setQuery}
        />
      </StackItem>
      <ChoiceRow
        choices={['Awaiting fulfillment', 'Shipped']}
        value={status}
        onChange={setStatus}
      />
    </HStack>
  );
}

/** Twelve choices: the row wraps under its label. */
function ManyChoices(): React.JSX.Element {
  const [value, setValue] = React.useState<string>('Level 3');
  return (
    <ChoiceRow
      choices={Array.from({length: 12}, (_, index) => `Level ${index + 1}`)}
      value={value}
      onChange={setValue}
    />
  );
}

/** The props without the seeded description, for the story that has none. */
function withoutDescription(props: Partial<FieldProps>): Partial<FieldProps> {
  const rest = {...props};
  delete rest.description;
  delete rest.descriptionID;
  return rest;
}

export const examples = defineExamples<FieldProps>({
  name: 'Field',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Tapping the label does not focus or activate the control: React Native has no label-for relation (`inputID` is web-only); the caller wires accessibilityLabelledBy={labelID} on its own control.',
    },
    {
      kind: 'platform',
      text: "An attached status sits directly under the control instead of sliding behind its lower half: the control is the caller's, so Field cannot tell whether it is opaque, bordered and fixed-height (the library inputs do slide it under).",
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Field around a custom control',
      props: {
        ...seed<FieldProps>('Field', FIELD_CONTRACT),
        label: 'Review strictness',
        description: 'Applies to new pull requests',
        descriptionID: 'strictness-help',
      },
      source: [
        '<Field',
        '  label="Review strictness"',
        '  description="Applies to new pull requests"',
        '  descriptionID="strictness-help"',
        '>',
        '  <HStack gap={2} wrap="wrap">',
        '    <Button',
        '      label="Lenient"',
        '      size="sm"',
        '      variant="secondary"',
        '      isDisabled={false}',
        '      onClick={() => …}',
        '    />',
        '    <Button',
        '      label="Balanced"',
        '      size="sm"',
        '      variant="primary"',
        '      isDisabled={false}',
        '      onClick={() => …}',
        '    />',
        '    <Button',
        '      label="Strict"',
        '      size="sm"',
        '      variant="secondary"',
        '      isDisabled={false}',
        '      onClick={() => …}',
        '    />',
        '  </HStack>',
        '</Field>',
      ].join('\n'),
      render: props => (
        <Field {...props} label={props.label ?? 'Review strictness'}>
          <Strictness isDisabled={props.isDisabled ?? false} />
        </Field>
      ),
    },
    {
      id: 'filter-bar',
      title: 'Filter bar',
      description: 'Field-based inputs shrink to fit their row.',
      props: {},
      source: [
        '<HStack',
        '  gap={2}',
        '  wrap="wrap"',
        '  vAlign="center"',
        '>',
        '  <StackItem size="fill">',
        '    <TextInput',
        '      label="Search orders"',
        '      isLabelHidden',
        '      placeholder="Search by order or customer"',
        '      startIcon="search"',
        '      value=""',
        '      onChange={setValue}',
        '    />',
        '  </StackItem>',
        '  <HStack gap={2} wrap="wrap">',
        '    <Button',
        '      label="Awaiting fulfillment"',
        '      size="sm"',
        '      variant="primary"',
        '      isDisabled={false}',
        '      onClick={() => …}',
        '    />',
        '    <Button',
        '      label="Shipped"',
        '      size="sm"',
        '      variant="secondary"',
        '      isDisabled={false}',
        '      onClick={() => …}',
        '    />',
        '  </HStack>',
        '</HStack>',
      ].join('\n'),
      render: () => <OrdersFilterBar />,
    },
  ],
  stories: [
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'with-icon-and-tooltip',
      label: 'Label icon and tooltip',
      props: {labelIcon: 'info', labelTooltip: 'Used for receipts only'},
    },
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Choose a level'}},
    },
    {
      id: 'detached',
      label: 'Warning, detached message',
      props: {
        status: {type: 'warning', message: 'Strict reviews take longer'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'tooltip-status',
      label: 'Error, tooltip message',
      props: {
        status: {type: 'error', message: 'Choose a level'},
        statusVariant: 'tooltip',
      },
    },
    {
      id: 'success',
      label: 'Success',
      props: {status: {type: 'success', message: 'Saved for this repository'}},
    },
    {
      id: 'error-no-message',
      label: 'Error with no message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'error-disabled',
      label: 'Error and disabled',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Choose a level'},
      },
    },
    {
      id: 'tooltip-only',
      label: 'Label tooltip without an icon',
      props: {labelTooltip: 'Applies to every reviewer'},
    },
    {
      id: 'everything',
      label: 'Required, icon, tooltip and warning',
      props: {
        isRequired: true,
        labelIcon: 'info',
        labelTooltip: 'Applies to every reviewer',
        status: {type: 'warning', message: 'Strict reviews take longer'},
      },
    },
    {
      id: 'no-description',
      label: 'No description',
      render: props => (
        <Field
          {...withoutDescription(props)}
          label={props.label ?? 'Review strictness'}>
          <Strictness isDisabled={props.isDisabled ?? false} />
        </Field>
      ),
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'How strictly the automated reviewer checks every pull request opened against the main branch',
        isRequired: true,
        labelTooltip: 'Applies to every reviewer',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Applies to new pull requests only. Lenient flags only likely bugs, Balanced adds style and test coverage notes, and Strict also blocks merging until every comment is resolved by the author.',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'Strict reviews need at least two maintainers on the repository, and this repository has one. Add a maintainer or pick another level.',
        },
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {
        label: 'automated_review_strictness_for_main_branch_pull_requests',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and description',
      props: {label: '审查严格程度', description: '适用于新的拉取请求'},
    },
    {
      id: 'arabic',
      label: 'Arabic label and description',
      props: {
        label: 'صرامة المراجعة',
        description: 'ينطبق على طلبات الدمج الجديدة',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        label: 'Strictness 严格 الصرامة',
        status: {type: 'error', message: 'Choose 选择 اختر'},
      },
    },
    {
      id: 'many-choices',
      label: 'Twelve choices that wrap',
      render: props => (
        <Field {...props} label={props.label ?? 'Review strictness'}>
          <ManyChoices />
        </Field>
      ),
    },
  ],
});
