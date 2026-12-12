// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {TextInput} from '../TextInput/TextInput';
import {InputGroup} from './InputGroup';
import {InputGroupText, type InputGroupTextProps} from './InputGroupText';

function Weight(props: Partial<InputGroupTextProps>): React.JSX.Element {
  const [value, setValue] = React.useState('12');
  return (
    <InputGroup label="Weight">
      <TextInput label="Weight" value={value} onChange={setValue} />
      <InputGroupText {...props}>{props.children ?? 'kg'}</InputGroupText>
    </InputGroup>
  );
}

function PrefixAndSuffix(
  props: Partial<InputGroupTextProps>,
): React.JSX.Element {
  const [value, setValue] = React.useState('12');
  return (
    <InputGroup label="Weight">
      <InputGroupText {...props}>≈</InputGroupText>
      <TextInput label="Weight" value={value} onChange={setValue} />
      <InputGroupText {...props}>{props.children ?? 'kg'}</InputGroupText>
    </InputGroup>
  );
}

export const examples = defineExamples<InputGroupTextProps>({
  name: 'InputGroupText',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Suffix inside a group',
      props: {children: 'kg'},
      source: [
        '<InputGroup',
        '  label="Weight"',
        '>',
        '  <TextInput',
        '    label="Weight"',
        '    value="12"',
        '    onChange={setValue}',
        '  />',
        '  <InputGroupText>kg</InputGroupText>',
        '</InputGroup>',
      ].join('\n'),
      render: props => <Weight {...props} />,
    },
    {
      id: 'icon-and-standalone',
      title: 'Icon addon and a standalone box',
      description:
        'An Icon takes the addon colour; outside a group the addon draws its own rounded box.',
      props: {},
      source: [
        '<HStack',
        '  gap={2}',
        '  vAlign="center"',
        '>',
        '  <InputGroupText>',
        '    <Icon icon="search" size="sm" color="inherit" />',
        '  </InputGroupText>',
        '  <InputGroupText>@</InputGroupText>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} vAlign="center">
          <InputGroupText {...props}>
            <Icon icon="search" size="sm" color="inherit" />
          </InputGroupText>
          <InputGroupText {...props}>@</InputGroupText>
        </HStack>
      ),
    },
  ],
  stories: [
    {id: 'single-character', label: 'One character', props: {children: '%'}},
    {
      id: 'long-text',
      label: 'Long text',
      props: {children: 'per kilogram, before tax and delivery'},
    },
    {
      id: 'unbroken',
      label: 'One long unbroken word',
      props: {children: 'https://storefront.example-company-name.com/'},
    },
    {id: 'non-latin', label: 'Non-Latin text', props: {children: '公斤'}},
    {id: 'arabic', label: 'Arabic text', props: {children: 'كغ'}},
    {
      id: 'standalone-long',
      label: 'Standalone, long text',
      example: 'icon-and-standalone',
      render: props => (
        <InputGroupText {...props}>
          Billed every month in US dollars
        </InputGroupText>
      ),
    },
    {
      id: 'prefix-and-suffix',
      label: 'Prefix and suffix in one group',
      render: props => <PrefixAndSuffix {...props} />,
    },
  ],
});
