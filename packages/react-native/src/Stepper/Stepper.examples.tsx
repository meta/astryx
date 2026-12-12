// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {SampleFrame} from '../Layout/internal/samples';
import {Text} from '../Text/Text';
import {Step} from './Step';
import {Stepper, type StepperProps} from './Stepper';
import {STEPPER_CONTRACT} from './Stepper.contract';

const checkout = [
  <Step key="cart" step={0} label="Cart" />,
  <Step key="shipping" step={1} label="Shipping" />,
  <Step key="payment" step={2} label="Payment" />,
];

const onboarding = [
  <Step
    key="account"
    step={0}
    label="Create account"
    description="Email and password"
  />,
  <Step
    key="profile"
    step={1}
    label="Profile"
    description="Name and photo"
    isOptional
  />,
  <Step
    key="team"
    step={2}
    label="Invite your team"
    description="Add people now or later"
  />,
  <Step key="done" step={3} label="Done" status="success" />,
];

/** The non-linear example's steps: the last is disabled (focusable, does not activate). */
const navigable = [
  ...onboarding.slice(0, 3),
  <Step key="done" step={3} label="Done" isDisabled />,
];

export const examples = defineExamples<StepperProps>({
  name: 'Stepper',
  status: 'partial',
  covers: ['Step'],
  gaps: [
    {
      kind: 'missing',
      text: 'advancing one step does not grow the track fill along the covered span: every change applies at once',
    },
    {
      kind: 'platform',
      text: 'the list is not an ordered list to VoiceOver (React Native has no list semantics on iOS); each step speaks its position, and the list name is leading words',
    },
    {
      kind: 'missing',
      text: 'the step-connector gap (core --step-connector-gap) is not offered: theme component variables are phase 2',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['orientation', 'indicatorPosition'],
  examples: [
    {
      id: 'default',
      title: 'Checkout steps',
      props: {
        ...seed<StepperProps>('Stepper', STEPPER_CONTRACT),
        horizontalOptions: {
          minimumStepWidth: 88,
          collapsedVariant: 'withLabelAndControls',
        },
      },
      render: props => (
        <SampleFrame>
          <Stepper activeStep={1} {...props}>
            {props.children ?? checkout}
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'vertical',
      title: 'Vertical onboarding with content',
      props: {orientation: 'vertical'},
      source: [
        '<Stepper',
        '  orientation="vertical"',
        '  activeStep={1}',
        '  onStepClick={setActiveStep}',
        '>',
        '  <Step',
        '    step={0}',
        '    label="Create account"',
        '    description="Email and password"',
        '  />',
        '  <Step',
        '    step={1}',
        '    label="Profile"',
        '    description="Name and photo"',
        '    isOptional',
        '    endContent={',
        '      <Button',
        '        label="Skip"',
        '        variant="ghost"',
        '        size="sm"',
        '        onClick={() => …}',
        '      />',
        '    }',
        '  >',
        '    <Text>',
        '      Add a display name so teammates recognise you.',
        '    </Text>',
        '  </Step>',
        '  <Step step={2} label="Invite your team" isDisabled />',
        '  <Step step={3} label="Done" />',
        '</Stepper>',
      ].join('\n'),
      render: (props, state) => {
        const [active = 1, setActive] = state.useValue('activeStep', 1);
        return (
          <SampleFrame>
            <Stepper {...props} activeStep={active} onStepClick={setActive}>
              <Step
                step={0}
                label="Create account"
                description="Email and password"
              />
              <Step
                step={1}
                label="Profile"
                description="Name and photo"
                isOptional
                endContent={
                  <Button
                    label="Skip"
                    variant="ghost"
                    size="sm"
                    onClick={() => setActive(2)}
                  />
                }>
                <Text>Add a display name so teammates recognise you.</Text>
              </Step>
              <Step step={2} label="Invite your team" isDisabled />
              <Step step={3} label="Done" />
            </Stepper>
          </SampleFrame>
        );
      },
    },
    {
      id: 'navigable',
      title: 'Non-linear navigation',
      description:
        'With onStepClick every step is a button; disabled steps stay focusable and do not activate.',
      props: {orientation: 'vertical'},
      source: [
        '<Stepper',
        '  orientation="vertical"',
        '  activeStep={2}',
        '  onStepClick={setActiveStep}',
        '>',
        '  <Step',
        '    step={0}',
        '    label="Create account"',
        '    description="Email and password"',
        '  />',
        '  <Step',
        '    step={1}',
        '    label="Profile"',
        '    description="Name and photo"',
        '    isOptional',
        '  />',
        '  <Step',
        '    step={2}',
        '    label="Invite your team"',
        '    description="Add people now or later"',
        '  />',
        '  <Step step={3} label="Done" isDisabled />',
        '</Stepper>',
      ].join('\n'),
      render: (props, state) => {
        const [active = 2, setActive] = state.useValue('activeStep', 2);
        return (
          <SampleFrame>
            <Stepper {...props} activeStep={active} onStepClick={setActive}>
              {navigable}
            </Stepper>
          </SampleFrame>
        );
      },
    },
    {
      id: 'collapsed',
      title: 'Narrow horizontal stepper',
      description:
        'Too narrow to label every step (minimumStepWidth per step): the track stays and a summary row names the active step.',
      props: {
        horizontalOptions: {
          minimumStepWidth: 400,
          collapsedVariant: 'withLabelAndControls',
        },
      },
      source: [
        '<Stepper',
        '  horizontalOptions={{',
        '    minimumStepWidth: 400,',
        '    collapsedVariant: "withLabelAndControls",',
        '  }}',
        '  activeStep={1}',
        '  onStepClick={setActiveStep}',
        '>',
        '  <Step',
        '    step={0}',
        '    label="Create account"',
        '    description="Email and password"',
        '  />',
        '  <Step',
        '    step={1}',
        '    label="Profile"',
        '    description="Name and photo"',
        '    isOptional',
        '  />',
        '  <Step',
        '    step={2}',
        '    label="Invite your team"',
        '    description="Add people now or later"',
        '  />',
        '  <Step step={3} label="Done" status="success" />',
        '</Stepper>',
      ].join('\n'),
      render: (props, state) => {
        const [active = 1, setActive] = state.useValue('activeStep', 1);
        return (
          <SampleFrame>
            <Stepper {...props} activeStep={active} onStepClick={setActive}>
              {onboarding}
            </Stepper>
          </SampleFrame>
        );
      },
    },
  ],
  stories: [
    {id: 'first', label: 'First step active', props: {activeStep: 0}},
    {id: 'done', label: 'Every step done', props: {activeStep: 3}},
    {
      id: 'collapsed-label-only',
      label: 'Narrow, label only',
      example: 'collapsed',
      props: {
        horizontalOptions: {
          minimumStepWidth: 400,
          collapsedVariant: 'withLabel',
        },
      },
    },
    {
      id: 'collapsed-track-only',
      label: 'Narrow, track only',
      example: 'collapsed',
      props: {
        horizontalOptions: {
          minimumStepWidth: 400,
          collapsedVariant: 'hiddenLabel',
        },
      },
    },
    {
      id: 'collapsed-first',
      label: 'Narrow, first step active',
      example: 'collapsed',
      props: {activeStep: 0},
    },
    {
      id: 'collapsed-last',
      label: 'Narrow, last step active',
      example: 'collapsed',
      props: {activeStep: 3},
    },
    {
      id: 'vertical-compact',
      label: 'Vertical, compact',
      example: 'vertical',
      props: {density: 'compact'},
    },
    {
      id: 'vertical-spacious',
      label: 'Vertical, spacious',
      example: 'vertical',
      props: {density: 'spacious'},
    },
    {
      id: 'vertical-on-track',
      label: 'Vertical, indicators on the track',
      example: 'vertical',
      props: {indicatorPosition: 'on-track'},
    },
    {
      id: 'labelled',
      label: 'With an accessible name',
      props: {label: 'Checkout progress'},
    },
    {
      id: 'single-step',
      label: 'One step',
      render: props => (
        <SampleFrame>
          <Stepper {...props} activeStep={0}>
            <Step step={0} label="Confirm your email" />
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'long-labels',
      label: 'Long step labels',
      render: props => (
        <SampleFrame>
          <Stepper activeStep={1} {...props}>
            <Step
              step={0}
              label="Choose a delivery address and a time window"
            />
            <Step
              step={1}
              label="Pay by card, bank transfer or gift card balance"
            />
            <Step
              step={2}
              label="Review the order and accept the terms of sale"
            />
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'unbroken-labels',
      label: 'Long unbroken words',
      render: props => (
        <SampleFrame>
          <Stepper activeStep={1} {...props}>
            <Step step={0} label="Warenkorbübersicht" />
            <Step step={1} label="Lieferadressenbestätigung" />
            <Step step={2} label="Zahlungsmethodenauswahl" />
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'mixed-scripts',
      label: 'Arabic and Chinese labels',
      render: props => (
        <SampleFrame>
          <Stepper activeStep={1} {...props}>
            <Step step={0} label="السلة" />
            <Step step={1} label="الشحن" description="اختر العنوان" />
            <Step step={2} label="付款 · 李小龍" />
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'statuses',
      label: 'Steps with error, warning and success',
      render: props => (
        <SampleFrame>
          <Stepper {...props} activeStep={2}>
            <Step step={0} label="Cart" status="success" />
            <Step
              step={1}
              label="Shipping"
              status="warning"
              description="Address not verified"
            />
            <Step
              step={2}
              label="Payment"
              status="error"
              description="Card declined"
            />
            <Step step={3} label="Review" />
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'twenty-horizontal',
      label: 'Twenty steps, horizontal',
      render: props => (
        <SampleFrame>
          <Stepper {...props} activeStep={9}>
            {Array.from({length: 20}, (_, index) => (
              <Step key={index} step={index} label={`Step ${index + 1}`} />
            ))}
          </Stepper>
        </SampleFrame>
      ),
    },
    {
      id: 'twenty-vertical',
      label: 'Twenty steps, vertical',
      render: props => (
        <SampleFrame>
          <Stepper {...props} activeStep={9} orientation="vertical">
            {Array.from({length: 20}, (_, index) => (
              <Step
                key={index}
                step={index}
                label={`Step ${index + 1}`}
                isOptional={index % 5 === 4}
              />
            ))}
          </Stepper>
        </SampleFrame>
      ),
    },
  ],
});
