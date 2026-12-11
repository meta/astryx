// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {NumberInput} from '../NumberInput/NumberInput';
import {TextInput} from '../TextInput/TextInput';
import {InputGroup, type InputGroupProps} from './InputGroup';
import {INPUT_GROUP_CONTRACT} from './InputGroup.contract';
import {InputGroupText} from './InputGroupText';

function UrlField(props: Partial<InputGroupProps>): React.JSX.Element {
  const [value, setValue] = React.useState('example.com');
  return (
    <InputGroup {...props} label={props.label ?? 'Website'}>
      <InputGroupText>https://</InputGroupText>
      <TextInput label="Address" value={value} onChange={setValue} />
    </InputGroup>
  );
}

function PriceField(props: Partial<InputGroupProps>): React.JSX.Element {
  const [value, setValue] = React.useState(25);
  return (
    <InputGroup {...props} label={props.label ?? 'Price'}>
      <InputGroupText>$</InputGroupText>
      <NumberInput
        label="Amount"
        value={value}
        onChange={setValue}
        min={0}
        step={0.5}
      />
      <InputGroupText>USD</InputGroupText>
    </InputGroup>
  );
}

function SearchWithAction(props: Partial<InputGroupProps>): React.JSX.Element {
  const [value, setValue] = React.useState('');
  return (
    <InputGroup {...props} label={props.label ?? 'Search'}>
      <TextInput
        label="Query"
        value={value}
        onChange={setValue}
        placeholder="Find a project"
        startIcon="search"
      />
      <Button label="Go" variant="primary" onClick={() => setValue('')} />
    </InputGroup>
  );
}

/** A story's group: the story's props around a long prefix, a field, and any number of suffixes. */
function AddonField({
  props,
  prefix,
  suffixes = [],
}: {
  props: Partial<InputGroupProps>;
  prefix: string;
  suffixes?: readonly string[];
}): React.JSX.Element {
  const [value, setValue] = React.useState('');
  return (
    <InputGroup {...props} label={props.label ?? 'Website'}>
      <InputGroupText>{prefix}</InputGroupText>
      <TextInput label="Value" value={value} onChange={setValue} />
      {suffixes.map(suffix => (
        <InputGroupText key={suffix}>{suffix}</InputGroupText>
      ))}
    </InputGroup>
  );
}

export const examples = defineExamples<InputGroupProps>({
  name: 'InputGroup',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'TextInput, NumberInput, TimeInput, DateInput, DateRangeInput, Typeahead, Selector, MultiSelector and ComplexSelector join the group. The selectors and DateRangeInput report focus while their picker is open (their trigger takes no keyboard focus of its own), so the ring follows the open picker, not a keyboard focus on the trigger.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'URL with a prefix',
      props: {
        ...seed<InputGroupProps>('InputGroup', INPUT_GROUP_CONTRACT),
        label: 'Website',
      },
      source: [
        '<InputGroup',
        '  label="Website"',
        '>',
        '  <InputGroupText>https://</InputGroupText>',
        '  <TextInput',
        '    label="Address"',
        '    value="example.com"',
        '    onChange={setValue}',
        '  />',
        '</InputGroup>',
      ].join('\n'),
      render: props => <UrlField {...props} />,
    },
    {
      id: 'currency',
      title: 'Currency with prefix and suffix',
      props: {label: 'Price'},
      source: [
        '<InputGroup',
        '  label="Price"',
        '>',
        '  <InputGroupText>$</InputGroupText>',
        '  <NumberInput',
        '    label="Amount"',
        '    value={25}',
        '    onChange={setValue}',
        '    min={0}',
        '    step={0.5}',
        '  />',
        '  <InputGroupText>USD</InputGroupText>',
        '</InputGroup>',
      ].join('\n'),
      render: props => <PriceField {...props} />,
    },
    {
      id: 'action',
      title: 'Search with an action button',
      props: {label: 'Search projects', isLabelHidden: true},
      source: [
        '<InputGroup',
        '  label="Search projects"',
        '  isLabelHidden',
        '>',
        '  <TextInput',
        '    label="Query"',
        '    value=""',
        '    onChange={setValue}',
        '    placeholder="Find a project"',
        '    startIcon="search"',
        '  />',
        '  <Button label="Go" variant="primary" onClick={() => …} />',
        '</InputGroup>',
      ].join('\n'),
      render: props => <SearchWithAction {...props} />,
    },
  ],
  stories: [
    {
      id: 'description',
      label: 'Description',
      props: {description: 'Your public profile page'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Label hidden', props: {isLabelHidden: true}},
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Shown on your profile'},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Enter a valid domain'}},
    },
    {
      id: 'currency-warning',
      label: 'Currency, warning',
      example: 'currency',
      props: {status: {type: 'warning', message: 'Above the suggested price'}},
    },
    {
      id: 'success',
      label: 'Success',
      props: {status: {type: 'success', message: 'Domain verified'}},
    },
    {
      id: 'error-no-message',
      label: 'Error without a message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'error-disabled',
      label: 'Error while disabled',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Enter a valid domain'},
      },
    },
    {
      id: 'everything',
      label: 'Required, description, tooltip and error',
      props: {
        isRequired: true,
        description: 'Your public profile page',
        labelTooltip: 'Shown on your profile',
        status: {type: 'error', message: 'Enter a valid domain'},
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'The website where customers can find your opening hours, menu and booking page for private events',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Shown on your public profile, in search results and on every receipt you send, so use the address customers already know',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'This domain is already connected to another workspace; remove it there first or ask that workspace’s owner to transfer it to you',
        },
      },
    },
    {
      id: 'non-latin',
      label: 'Non-Latin label and description',
      props: {label: 'الموقع الإلكتروني', description: '您的公开主页'},
    },
    {
      id: 'action-disabled',
      label: 'Search with an action, disabled',
      example: 'action',
      props: {isDisabled: true},
    },
    {
      id: 'currency-error',
      label: 'Currency, error',
      example: 'currency',
      props: {status: {type: 'error', message: 'Enter a price above zero'}},
    },
    {
      id: 'long-prefix',
      label: 'Long prefix',
      render: props => (
        <AddonField
          props={props}
          prefix="https://storefront.example-company-name.com/"
        />
      ),
    },
    {
      id: 'many-addons',
      label: 'A prefix and three suffixes',
      props: {label: 'Shipping weight'},
      render: props => (
        <AddonField
          props={props}
          prefix="≈"
          suffixes={['kg', 'per box', 'net']}
        />
      ),
    },
  ],
});
