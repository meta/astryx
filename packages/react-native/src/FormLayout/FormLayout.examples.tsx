// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {SampleFrame} from '../Layout/internal/samples';
import {VStack} from '../VStack/VStack';
import {FormLayout, type FormLayoutProps} from './FormLayout';
import {FORM_LAYOUT_CONTRACT} from './FormLayout.contract';
import {FieldSample} from './internal/FieldSample';

// FormLayout (B05) may not import Field/TextInput (B07); the fields here are stand-ins that read FormLayoutContext
// as the library fields do (src/internal/formLayout.ts, read by src/Field/internal/FieldShell.tsx).
const MANY_FIELDS = [
  'First name',
  'Last name',
  'Email',
  'Phone',
  'Company',
  'Job title',
  'Street',
  'Unit',
  'City',
  'State',
  'ZIP',
  'Country',
  'Website',
  'Department',
  'Manager',
  'Start date',
  'Badge number',
  'Desk',
  'Team',
  'Notes',
];

/** The stories' frame: the example's padded column around a FormLayout with the story's fields. */
function Form({
  props,
  children,
}: {
  props: Partial<FormLayoutProps>;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <SampleFrame>
      <VStack padding={4}>
        <FormLayout {...props}>{children}</FormLayout>
      </VStack>
    </SampleFrame>
  );
}

export const examples = defineExamples<FormLayoutProps>({
  name: 'FormLayout',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'horizontal-labels: each library field draws its label in a column a third of its row wide beside the control (core aligns every label in one CSS grid column sized to the longest label); it collapses to labels on top under the large-text setting and on windows 480 dp wide or narrower. Switch keeps its own label beside the switch.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['direction'],
  examples: [
    {
      id: 'default',
      title: 'Stacked fields',
      props: seed<FormLayoutProps>('FormLayout', FORM_LAYOUT_CONTRACT),
      source: [
        '// FieldSample is the doc site’s stand-in field that reads FormLayout’s settings the way a Field does, not a library component.',
        '<VStack',
        '  padding={4}',
        '  gap={4}',
        '>',
        '  <Heading level={3}>Shipping address</Heading>',
        '  <FormLayout>',
        '    <FieldSample label="Name" isRequired />',
        '    <FieldSample label="Street" />',
        '    <FieldSample label="Unit" isOptional />',
        '  </FormLayout>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <VStack padding={4} gap={4}>
            <Heading level={3}>Shipping address</Heading>
            <FormLayout {...props}>
              <FieldSample label="Name" isRequired />
              <FieldSample label="Street" />
              <FieldSample label="Unit" isOptional />
            </FormLayout>
          </VStack>
        </SampleFrame>
      ),
    },
    {
      id: 'nested-pairs',
      title: 'Paired fields in a nested horizontal layout',
      props: {direction: 'vertical'},
      source: [
        '// FieldSample is the doc site’s stand-in field that reads FormLayout’s settings the way a Field does, not a library component.',
        '<VStack',
        '  padding={4}',
        '>',
        '  <FormLayout direction="vertical">',
        '    <FieldSample label="Street" />',
        '    <FormLayout direction="horizontal">',
        '      <FieldSample label="City" />',
        '      <FieldSample label="State" />',
        '      <FieldSample label="ZIP" />',
        '    </FormLayout>',
        '  </FormLayout>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <VStack padding={4}>
            <FormLayout {...props}>
              <FieldSample label="Street" />
              <FormLayout direction="horizontal">
                <FieldSample label="City" />
                <FieldSample label="State" />
                <FieldSample label="ZIP" />
              </FormLayout>
            </FormLayout>
          </VStack>
        </SampleFrame>
      ),
    },
    {
      id: 'settings',
      title: 'Labels beside inputs on wide windows',
      description: 'On phones and at large text sizes the labels sit on top.',
      props: {direction: 'horizontal-labels', defaultOptionality: 'optional'},
      source: [
        '// FieldSample is the doc site’s stand-in field that reads FormLayout’s settings the way a Field does, not a library component.',
        '<VStack',
        '  padding={4}',
        '>',
        '  <FormLayout',
        '    direction="horizontal-labels"',
        '    defaultOptionality="optional"',
        '  >',
        '    <FieldSample label="Display name" isRequired />',
        '    <FieldSample label="Website" />',
        '    <FieldSample label="Location" />',
        '  </FormLayout>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <VStack padding={4}>
            <FormLayout {...props}>
              <FieldSample label="Display name" isRequired />
              <FieldSample label="Website" />
              <FieldSample label="Location" />
            </FormLayout>
          </VStack>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'default-required',
      label: 'Default required',
      props: {defaultOptionality: 'required'},
    },
    {
      id: 'default-optional',
      label: 'Default optional',
      props: {defaultOptionality: 'optional'},
    },
    {
      id: 'horizontal',
      label: 'Fields in a row',
      props: {direction: 'horizontal'},
    },
    {
      id: 'horizontal-labels',
      label: 'Labels beside inputs, required marked',
      props: {direction: 'horizontal-labels', defaultOptionality: 'optional'},
    },
    {
      id: 'long-labels',
      label: 'Long labels, wrap to several lines',
      render: props => (
        <Form props={props}>
          <FieldSample
            label="Name of the person who will sign for the delivery at the front desk"
            isRequired
          />
          <FieldSample
            label="Delivery instructions for the courier, such as a gate code or a floor number"
            isOptional
          />
        </Form>
      ),
    },
    {
      id: 'long-labels-beside',
      label: 'Long labels beside inputs',
      props: {direction: 'horizontal-labels'},
      render: props => (
        <Form props={props}>
          <FieldSample label="Name of the person who will sign for the delivery at the front desk" />
          <FieldSample label="Notes" />
        </Form>
      ),
    },
    {
      id: 'unbroken-label',
      label: 'One long unbroken word',
      render: props => (
        <Form props={props}>
          <FieldSample label="Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen" />
        </Form>
      ),
    },
    {
      id: 'non-latin-labels',
      label: 'Non-Latin labels',
      props: {defaultOptionality: 'required'},
      render: props => (
        <Form props={props}>
          <FieldSample label="姓名" />
          <FieldSample label="العنوان" isOptional />
          <FieldSample label="Город" />
        </Form>
      ),
    },
    {
      id: 'single-field',
      label: 'One field',
      render: props => (
        <Form props={props}>
          <FieldSample label="Email" />
        </Form>
      ),
    },
    {
      id: 'empty',
      label: 'No fields',
      render: props => <Form props={props}>{null}</Form>,
    },
    {
      id: 'many-fields',
      label: 'Twenty fields',
      render: props => (
        <Form props={props}>
          {MANY_FIELDS.map(label => (
            <FieldSample key={label} label={label} />
          ))}
        </Form>
      ),
    },
    {
      id: 'crowded-row',
      label: 'Six fields in one row',
      props: {direction: 'horizontal'},
      render: props => (
        <Form props={props}>
          {MANY_FIELDS.slice(0, 6).map(label => (
            <FieldSample key={label} label={label} />
          ))}
        </Form>
      ),
    },
    {
      id: 'deep-nesting',
      label: 'Three levels of nesting',
      props: {direction: 'vertical', defaultOptionality: 'optional'},
      render: props => (
        <Form props={props}>
          <FieldSample label="Street" isRequired />
          <FormLayout direction="horizontal">
            <FieldSample label="City" />
            <FormLayout direction="vertical">
              <FieldSample label="State" />
              <FieldSample label="ZIP" isRequired />
            </FormLayout>
          </FormLayout>
        </Form>
      ),
    },
  ],
});
