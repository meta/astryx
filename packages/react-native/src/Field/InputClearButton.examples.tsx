// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {InputClearButton, type InputClearButtonProps} from './InputClearButton';

/** A query that the clear action empties (the action every library input with `hasClear` draws). */
function ClearSample({
  initial = 'invoices 2026',
  ...props
}: Partial<InputClearButtonProps> & {initial?: string}): React.JSX.Element {
  const [query, setQuery] = React.useState(initial);
  return (
    <HStack gap={2} vAlign="center">
      <Text color={query ? 'primary' : 'secondary'}>
        {query || 'No search'}
      </Text>
      {query ? (
        <InputClearButton
          {...props}
          label={props.label ?? 'Clear, Search'}
          onClick={() => setQuery('')}
        />
      ) : null}
    </HStack>
  );
}

export const examples = defineExamples<InputClearButtonProps>({
  name: 'InputClearButton',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Clear action with a contextual name',
      description:
        'A long press shows the generic “Clear” tooltip; screen readers hear the contextual label.',
      props: {label: 'Clear, Search'},
      source: [
        '<HStack',
        '  gap={2}',
        '  vAlign="center"',
        '>',
        '  <Text color="primary">invoices 2026</Text>',
        '  <InputClearButton label="Clear, Search" onClick={() => …} />',
        '</HStack>',
      ].join('\n'),
      render: props => <ClearSample {...props} />,
    },
  ],
  stories: [
    {
      id: 'long-label',
      label: 'Long accessibility label',
      props: {
        label:
          'Clear, Search orders by order number, customer name or email address',
      },
    },
    {id: 'chinese-label', label: 'Chinese label', props: {label: '清除，搜索'}},
    {id: 'arabic-label', label: 'Arabic label', props: {label: 'مسح، بحث'}},
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'long-query',
      label: 'Beside a long value',
      render: props => (
        <ClearSample
          {...props}
          initial="invoices from every customer in the northern region between January and March 2026"
        />
      ),
    },
    {
      id: 'unbroken-query',
      label: 'Beside an unbroken value',
      render: props => (
        <ClearSample
          {...props}
          initial="https://billing.example.com/invoices/2026/northern-region/INV-000184-ABCDEFGHIJKLMNOP"
        />
      ),
    },
    {
      id: 'alone',
      label: 'On its own',
      render: props => (
        <InputClearButton
          {...props}
          label={props.label ?? 'Clear, Search'}
          onClick={() => undefined}
        />
      ),
    },
  ],
});
