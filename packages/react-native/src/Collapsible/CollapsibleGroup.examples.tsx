// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {SampleFrame} from '../Layout/internal/samples';
import {Text} from '../Text/Text';
import {Collapsible} from './Collapsible';
import {CollapsibleGroup, type CollapsibleGroupProps} from './CollapsibleGroup';

const FAQ = [
  {
    value: 'shipping',
    question: 'How long does shipping take?',
    answer: 'Orders ship within two business days.',
  },
  {
    value: 'returns',
    question: 'Can I return an item?',
    answer: 'Returns are free for 30 days from delivery.',
  },
  {
    value: 'warranty',
    question: 'Is there a warranty?',
    answer: 'Every product carries a one-year warranty.',
  },
];

const items = FAQ.map(entry => (
  <Collapsible key={entry.value} value={entry.value} trigger={entry.question}>
    <Text>{entry.answer}</Text>
  </Collapsible>
));

export const examples = defineExamples<CollapsibleGroupProps>({
  name: 'CollapsibleGroup',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'value, defaultValue and onChange are lists in both modes (core’s string-or-list union has no portable form): single mode reads and reports a list of at most one value instead of a string',
    },
    {
      kind: 'platform',
      text: 'the group always draws its column View (base props land on it), also without hasDividers, where core renders no wrapper',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['density'],
  examples: [
    {
      id: 'default',
      title: 'Accordion: one answer open at a time',
      props: {children: items},
      source: [
        '<CollapsibleGroup',
        '  value={["shipping"]}',
        '  onChange={setValue}',
        '>',
        '  <Collapsible',
        '    value="shipping"',
        '    trigger="How long does shipping take?"',
        '  >',
        '    <Text>Orders ship within two business days.</Text>',
        '  </Collapsible>',
        '  <Collapsible',
        '    value="returns"',
        '    trigger="Can I return an item?"',
        '  >',
        '    <Text>Returns are free for 30 days from delivery.</Text>',
        '  </Collapsible>',
        '  <Collapsible',
        '    value="warranty"',
        '    trigger="Is there a warranty?"',
        '  >',
        '    <Text>Every product carries a one-year warranty.</Text>',
        '  </Collapsible>',
        '</CollapsibleGroup>',
      ].join('\n'),
      render: (props, state) => {
        const [value = [], setValue] = state.useValue(
          'value',
          props.value ?? ['shipping'],
        );
        return (
          <SampleFrame>
            <CollapsibleGroup {...props} value={value} onChange={setValue}>
              {items}
            </CollapsibleGroup>
          </SampleFrame>
        );
      },
    },
    {
      id: 'multiple',
      title: 'Several open at once, uncontrolled',
      props: {
        type: 'multiple',
        defaultValue: ['shipping', 'warranty'],
        hasDividers: true,
        children: items,
      },
      render: props => (
        <SampleFrame>
          <CollapsibleGroup {...props}>{items}</CollapsibleGroup>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'dividers', label: 'Dividers', props: {hasDividers: true}},
    {id: 'all-closed', label: 'All closed', props: {value: []}},
    {
      id: 'chevron-start',
      label: 'Chevrons at the start',
      props: {chevronPosition: 'start'},
    },
    {
      id: 'compact-dividers',
      label: 'Compact with dividers',
      props: {density: 'compact', hasDividers: true},
    },
    {
      id: 'spacious-dividers',
      label: 'Spacious with dividers',
      props: {density: 'spacious', hasDividers: true},
    },
    {
      id: 'multiple-all-open',
      label: 'Several open, all of them',
      example: 'multiple',
      props: {defaultValue: ['shipping', 'returns', 'warranty']},
    },
    {
      id: 'multiple-none-open',
      label: 'Several allowed, none open',
      example: 'multiple',
      props: {defaultValue: []},
    },
    {
      id: 'multiple-start',
      label: 'Several open, chevrons at the start',
      example: 'multiple',
      props: {chevronPosition: 'start'},
    },
    {
      id: 'many',
      label: 'Twenty items',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', ['q-1']);
        return (
          <SampleFrame>
            <CollapsibleGroup
              {...props}
              value={value}
              onChange={setValue}
              hasDividers>
              {Array.from({length: 20}, (_, i) => (
                <Collapsible
                  key={i}
                  value={`q-${i + 1}`}
                  trigger={`Question ${i + 1}`}>
                  <Text>{`Answer ${i + 1}.`}</Text>
                </Collapsible>
              ))}
            </CollapsibleGroup>
          </SampleFrame>
        );
      },
    },
    {
      id: 'long-text',
      label: 'Long questions and answers',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', ['long']);
        return (
          <SampleFrame>
            <CollapsibleGroup
              {...props}
              value={value}
              onChange={setValue}
              hasDividers>
              <Collapsible
                value="long"
                trigger="What happens to an order that ships in two parts when one part is delayed at customs?">
                <Text>
                  Each part is tracked on its own. The delayed part keeps its
                  delivery window once customs releases it, and you are not
                  charged shipping a second time.
                </Text>
              </Collapsible>
              <Collapsible
                value="url"
                trigger="https://example.com/help/orders/split-shipments-and-customs-delays">
                <Text>The full policy.</Text>
              </Collapsible>
            </CollapsibleGroup>
          </SampleFrame>
        );
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', ['zh']);
        return (
          <SampleFrame>
            <CollapsibleGroup {...props} value={value} onChange={setValue}>
              <Collapsible value="zh" trigger="发货需要多长时间？">
                <Text>订单在两个工作日内发货。</Text>
              </Collapsible>
              <Collapsible value="ar" trigger="هل يمكنني إرجاع منتج؟">
                <Text>الإرجاع مجاني لمدة ٣٠ يومًا.</Text>
              </Collapsible>
            </CollapsibleGroup>
          </SampleFrame>
        );
      },
    },
    {
      id: 'disabled-item',
      label: 'One item disabled',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', ['shipping']);
        return (
          <SampleFrame>
            <CollapsibleGroup {...props} value={value} onChange={setValue}>
              <Collapsible
                value="shipping"
                trigger="How long does shipping take?">
                <Text>Orders ship within two business days.</Text>
              </Collapsible>
              <Collapsible
                value="returns"
                trigger="Can I return an item?"
                isDisabled>
                <Text>Returns are free for 30 days from delivery.</Text>
              </Collapsible>
            </CollapsibleGroup>
          </SampleFrame>
        );
      },
    },
    {
      id: 'one-item',
      label: 'One item',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', []);
        return (
          <SampleFrame>
            <CollapsibleGroup {...props} value={value} onChange={setValue}>
              <Collapsible
                value="shipping"
                trigger="How long does shipping take?">
                <Text>Orders ship within two business days.</Text>
              </Collapsible>
            </CollapsibleGroup>
          </SampleFrame>
        );
      },
    },
  ],
});
