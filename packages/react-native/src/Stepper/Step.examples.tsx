// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {SampleFrame} from '../Layout/internal/samples';
import {Text} from '../Text/Text';
import {Step, type StepProps} from './Step';
import {STEP_CONTRACT} from './Step.contract';
import {Stepper} from './Stepper';
import {Button} from '../Button/Button';

export const examples = defineExamples<StepProps>({
  name: 'Step',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "indicator takes 'auto' | 'number' | 'none' only: a custom indicator node is not offered",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['status', 'indicator'],
  examples: [
    {
      id: 'default',
      title: 'Step in a vertical Stepper',
      description:
        'The playground wraps the step in a vertical Stepper at step 1.',
      props: seed<StepProps>('Step', STEP_CONTRACT),
      source: [
        '<Stepper',
        '  activeStep={1}',
        '  orientation="vertical"',
        '>',
        '  <Step step={0} label="Account" />',
        '  <Step',
        '    step={1}',
        '    label="Billing address"',
        '    description="Used for invoices and tax"',
        '  />',
        '  <Step step={2} label="Review" />',
        '</Stepper>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Stepper activeStep={1} orientation="vertical">
            <Step step={0} label="Account" />
            <Step step={1} label="Billing address" {...props} />
            <Step step={2} label="Review" />
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'with-content',
      title: 'Step with content below the label',
      props: {
        step: 1,
        label: 'Shipping',
        description: 'Where should we send it?',
      },
      source: [
        '<Stepper',
        '  activeStep={1}',
        '  orientation="vertical"',
        '>',
        '  <Step step={0} label="Cart" />',
        '  <Step',
        '    step={1}',
        '    label="Shipping"',
        '    description="Where should we send it?"',
        '  >',
        '    <Text>',
        '      Standard delivery arrives in three to five days.',
        '    </Text>',
        '  </Step>',
        '</Stepper>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Stepper activeStep={1} orientation="vertical">
            <Step step={0} label="Cart" />
            <Step step={1} label="Shipping" {...props}>
              <Text>Standard delivery arrives in three to five days.</Text>
            </Step>
          </Stepper>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'completed', label: 'Completed', props: {step: 0}},
    {id: 'not-started', label: 'Not started', props: {step: 2}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'compact', label: 'Compact', props: {density: 'compact'}},
    {id: 'spacious', label: 'Spacious', props: {density: 'spacious'}},
    {
      id: 'no-description',
      label: 'No description',
      render: ({description: _description, ...props}) => (
        <SampleFrame>
          <Stepper activeStep={1} orientation="vertical">
            <Step step={0} label="Account" />
            <Step step={1} label="Billing address" {...props} />
            <Step step={2} label="Review" />
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'long-label',
      label: 'Long label and description',
      props: {
        label:
          'Billing address and tax registration details for the European entity',
        description:
          'Used for invoices, tax calculation and the legal name printed on every receipt sent to your finance team',
      },
    },
    {
      id: 'unbroken-label',
      label: 'One long unbroken word',
      props: {label: 'Rechnungsadressenverwaltungseinstellungen'},
    },
    {
      id: 'arabic',
      label: 'Arabic label and description',
      props: {label: 'عنوان الفوترة', description: 'يُستخدم للفواتير والضرائب'},
    },
    {
      id: 'chinese',
      label: 'Chinese label and description',
      props: {label: '账单地址', description: '用于发票和税务'},
    },
    {
      id: 'disabled-optional',
      label: 'Disabled and optional',
      props: {isDisabled: true, isOptional: true},
    },
    {
      id: 'error-description',
      label: 'Error with a description',
      props: {
        status: 'error',
        description: 'The postcode does not match the city',
      },
    },
    {
      id: 'completed-warning',
      label: 'Completed with a warning',
      props: {
        step: 0,
        status: 'warning',
        description: 'Saved without a tax number',
      },
    },
    {
      id: 'end-content',
      label: 'End content',
      props: {
        endContent: (
          <Button
            label="Edit"
            variant="ghost"
            size="sm"
            onClick={() => undefined}
          />
        ),
      },
    },
    {
      id: 'compact-long-label',
      label: 'Compact with a long label',
      props: {
        density: 'compact',
        label:
          'Billing address and tax registration details for the European entity',
      },
    },
    {
      id: 'many-steps',
      label: 'Twelve steps, the active one in the middle',
      render: props => (
        <SampleFrame>
          <Stepper activeStep={5} orientation="vertical">
            {Array.from({length: 12}, (_, index) =>
              index === 5 ? (
                <Step
                  key={index}
                  {...props}
                  step={5}
                  label={props.label ?? 'Billing address'}
                />
              ) : (
                <Step key={index} step={index} label={`Step ${index + 1}`} />
              ),
            )}
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'long-content',
      label: 'Long content below the label',
      example: 'with-content',
      render: props => (
        <SampleFrame>
          <Stepper activeStep={1} orientation="vertical">
            <Step step={0} label="Cart" />
            <Step step={1} label="Shipping" {...props}>
              <Text>
                Standard delivery arrives in three to five working days. Express
                delivery arrives the next working day when ordered before 2 pm,
                and parcels over 20 kg travel by freight with a two-hour
                delivery window you choose at checkout.
              </Text>
            </Step>
          </Stepper>
        </SampleFrame>
      ),
    },
  ],
});
