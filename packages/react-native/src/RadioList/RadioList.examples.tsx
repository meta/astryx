// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Text} from '../Text/Text';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ComponentExample} from '../examples/types';
import {RadioList, type RadioListProps} from './RadioList';
import {RADIO_LIST_CONTRACT} from './RadioList.contract';
import {RadioListItem} from './RadioListItem';

const SHIPPING = [
  {value: 'standard', label: 'Standard', description: '5–7 business days'},
  {value: 'express', label: 'Express', description: '2 business days'},
  {value: 'pickup', label: 'Pick up in store'},
] as const;

function Plans(props: Partial<RadioListProps>): React.JSX.Element {
  const [plan, setPlan] = React.useState('team');
  return (
    <RadioList {...props} label="Plan" value={plan} onChange={setPlan}>
      <RadioListItem
        value="personal"
        label="Personal"
        description="One member"
        endContent={<Text color="secondary">Free</Text>}
      />
      <RadioListItem
        value="team"
        label="Team"
        description="Up to 20 members"
        endContent={<Text color="secondary">$8</Text>}
      />
      <RadioListItem
        value="business"
        label="Business"
        description="Unlimited members"
        endContent={<Text color="secondary">$15</Text>}
      />
    </RadioList>
  );
}

type Option = {value: string; label: string; description?: string};

/** A list over the given options, its value kept in the example's state (Storybook stories). */
const withOptions =
  (
    options: ReadonlyArray<Option>,
  ): ComponentExample<RadioListProps>['render'] =>
  (props, state) => {
    const [value, setValue] = state.useValue(
      'value',
      props.value ?? options[0]?.value ?? '',
    );
    return (
      <RadioList
        {...props}
        label={props.label ?? 'Shipping'}
        value={value ?? ''}
        onChange={setValue}>
        {options.map(option => (
          <RadioListItem
            key={option.value}
            value={option.value}
            label={option.label}
            {...(option.description ? {description: option.description} : null)}
          />
        ))}
      </RadioList>
    );
  };

const LONG_OPTIONS: ReadonlyArray<Option> = [
  {
    value: 'standard',
    label: 'Standard ground shipping with tracking and signature on delivery',
    description:
      'Arrives in 5–7 business days; delivery times start when the order leaves the warehouse',
  },
  {
    value: 'express',
    label:
      'Express overnight air freight for orders placed before 2 PM local time',
    description: 'Arrives the next business day, except on public holidays',
  },
];
const COUNTRIES: ReadonlyArray<Option> = [
  'Argentina',
  'Australia',
  'Austria',
  'Belgium',
  'Brazil',
  'Canada',
  'Chile',
  'Denmark',
  'Finland',
  'France',
  'Germany',
  'India',
  'Ireland',
  'Italy',
  'Japan',
  'Mexico',
  'Netherlands',
  'New Zealand',
  'Norway',
  'Portugal',
  'Singapore',
  'Spain',
  'Sweden',
  'United Kingdom',
].map(name => ({value: name.toLowerCase().replace(/ /g, '-'), label: name}));

export const examples = defineExamples<RadioListProps>({
  name: 'RadioList',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'disabledMessage shows on a long press of an option and is each option’s accessibility hint; core shows it on hover and keyboard focus.',
    },
    {
      kind: 'missing',
      text: 'No arrow-key roving between options (a single Tab stop): each option is its own screen-reader and keyboard stop.',
    },
    {
      kind: 'platform',
      text: 'isRequired is shown by the label’s word; React Native 0.88 has no required state for a group, so a field made required only by FormLayout `defaultOptionality` is not announced as required.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['orientation', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Shipping speed',
      props: {
        ...seed<RadioListProps>('RadioList', RADIO_LIST_CONTRACT),
        label: 'Shipping',
        value: 'standard',
      },
      source: [
        '<RadioList',
        '  label="Shipping"',
        '  value="standard"',
        '  onChange={setValue}',
        '>',
        '  <RadioListItem',
        '    value="standard"',
        '    label="Standard"',
        '    description="5–7 business days"',
        '  />',
        '  <RadioListItem',
        '    value="express"',
        '    label="Express"',
        '    description="2 business days"',
        '  />',
        '  <RadioListItem value="pickup" label="Pick up in store" />',
        '</RadioList>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? 'standard',
        );
        return (
          <RadioList
            {...props}
            label={props.label ?? 'Shipping'}
            value={value ?? 'standard'}
            onChange={setValue}>
            {SHIPPING.map(option => (
              <RadioListItem
                key={option.value}
                value={option.value}
                label={option.label}
                {...('description' in option
                  ? {description: option.description}
                  : null)}
              />
            ))}
          </RadioList>
        );
      },
    },
    {
      id: 'plans',
      title: 'Options with prices',
      description:
        'Descriptions under each label and the price as end content.',
      props: {},
      source: [
        '<RadioList',
        '  label="Plan"',
        '  value="team"',
        '  onChange={setValue}',
        '>',
        '  <RadioListItem',
        '    value="personal"',
        '    label="Personal"',
        '    description="One member"',
        '    endContent={<Text color="secondary">Free</Text>}',
        '  />',
        '  <RadioListItem',
        '    value="team"',
        '    label="Team"',
        '    description="Up to 20 members"',
        '    endContent={<Text color="secondary">$8</Text>}',
        '  />',
        '  <RadioListItem',
        '    value="business"',
        '    label="Business"',
        '    description="Unlimited members"',
        '    endContent={<Text color="secondary">$15</Text>}',
        '  />',
        '</RadioList>',
      ].join('\n'),
      render: props => <Plans {...props} />,
    },
  ],
  stories: [
    {
      id: 'description',
      label: 'Description',
      props: {description: 'Delivery times start when the order ships'},
    },
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Express is not offered on weekends'},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-with-reason',
      label: 'Disabled with a reason',
      props: {isDisabled: true, disabledMessage: 'The order has shipped'},
    },
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Choose a shipping speed'}},
    },
    // Edge cases.
    {id: 'nothing-chosen', label: 'Nothing chosen', props: {value: ''}},
    {
      id: 'warning',
      label: 'Warning',
      props: {
        status: {type: 'warning', message: 'Express may be late this week'},
      },
    },
    {
      id: 'success',
      label: 'Success',
      props: {status: {type: 'success', message: 'Shipping speed saved'}},
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'Choose a shipping speed before you continue; express shipping is only available for addresses inside the continental United States.',
        },
      },
    },
    {
      id: 'disabled-error',
      label: 'Disabled with an error',
      props: {
        isDisabled: true,
        disabledMessage: 'The order has shipped',
        status: {type: 'error', message: 'Choose a shipping speed'},
      },
    },
    {
      id: 'hidden-label-error',
      label: 'Hidden label with an error',
      props: {
        isLabelHidden: true,
        status: {type: 'error', message: 'Choose a shipping speed'},
      },
    },
    {
      id: 'everything',
      label: 'Required, tooltip, description and error',
      props: {
        isRequired: true,
        labelTooltip: 'Express is not offered on weekends',
        description: 'Delivery times start when the order ships',
        status: {type: 'error', message: 'Choose a shipping speed'},
      },
    },
    {
      id: 'long-label',
      label: 'Long group label',
      props: {
        label:
          'How quickly should we ship the items in this order to the address you entered above?',
      },
    },
    {
      id: 'small-description',
      label: 'Small with a description',
      props: {
        size: 'sm',
        description: 'Delivery times start when the order ships',
      },
    },
    {id: 'horizontal', label: 'Horizontal', props: {orientation: 'horizontal'}},
    {
      id: 'long-options',
      label: 'Long option labels and descriptions',
      props: {value: 'standard'},
      render: withOptions(LONG_OPTIONS),
    },
    {
      id: 'horizontal-long-options',
      label: 'Horizontal, long option labels',
      props: {orientation: 'horizontal', value: 'standard'},
      render: withOptions(LONG_OPTIONS),
    },
    {
      id: 'unbroken-option',
      label: 'Unbroken option label',
      props: {label: 'Download link', value: 'a'},
      render: withOptions([
        {
          value: 'a',
          label:
            'https://downloads.example.com/releases/2026/11/astryx-mobile-installer-universal.dmg',
        },
        {value: 'b', label: 'Email me the link'},
      ]),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic options',
      props: {label: '配送方式 · طريقة الشحن', value: 'standard'},
      render: withOptions([
        {value: 'standard', label: '标准配送', description: '5–7 个工作日'},
        {value: 'express', label: 'شحن سريع', description: 'يومي عمل'},
        {value: 'mixed', label: 'Pick up · 门店自提 · استلام من المتجر'},
      ]),
    },
    {
      id: 'many-options',
      label: '24 options',
      props: {label: 'Country', value: 'canada'},
      render: withOptions(COUNTRIES),
    },
    {
      id: 'horizontal-many-options',
      label: 'Horizontal, 8 options',
      props: {label: 'Country', value: 'canada', orientation: 'horizontal'},
      render: withOptions(COUNTRIES.slice(0, 8)),
    },
    {
      id: 'single-option',
      label: 'One option',
      props: {value: 'standard'},
      render: withOptions([
        {
          value: 'standard',
          label: 'Standard',
          description: '5–7 business days',
        },
      ]),
    },
    {
      id: 'no-options',
      label: 'No options',
      props: {value: ''},
      render: withOptions([]),
    },
  ],
});
