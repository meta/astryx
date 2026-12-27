// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {VStack} from '../VStack/VStack';
import {CheckboxInput, type CheckboxInputProps} from './CheckboxInput';
import {CHECKBOX_INPUT_CONTRACT} from './CheckboxInput.contract';
import type {CheckboxValue} from './internal/checkboxValue';

const TOPPINGS = ['Basil', 'Olives', 'Peppers'] as const;

/** core's best practice: an indeterminate "select all" over a few checkboxes. */
function SelectAll(props: Partial<CheckboxInputProps>): React.JSX.Element {
  const [chosen, setChosen] = React.useState<readonly string[]>(['Basil']);
  const all: CheckboxValue =
    chosen.length === TOPPINGS.length
      ? true
      : chosen.length === 0
        ? false
        : 'indeterminate';
  return (
    <VStack gap={2}>
      <CheckboxInput
        {...props}
        label="All toppings"
        value={all}
        onChange={checked => setChosen(checked ? [...TOPPINGS] : [])}
      />
      <VStack gap={2} paddingInlineStart={6}>
        {TOPPINGS.map(topping => (
          <CheckboxInput
            key={topping}
            {...props}
            label={topping}
            value={chosen.includes(topping)}
            onChange={checked =>
              setChosen(current =>
                checked
                  ? [...current, topping]
                  : current.filter(item => item !== topping),
              )
            }
          />
        ))}
      </VStack>
    </VStack>
  );
}

function Terms(props: Partial<CheckboxInputProps>): React.JSX.Element {
  const [accepted, setAccepted] = React.useState(false);
  return (
    <CheckboxInput
      {...props}
      label="I agree to the terms"
      description="You can read them in Settings at any time"
      isRequired
      value={accepted}
      onChange={setAccepted}
      {...(accepted
        ? null
        : {
            status: {
              type: 'error' as const,
              message: 'Accept the terms to continue',
            },
          })}
    />
  );
}

export const examples = defineExamples<CheckboxInputProps>({
  name: 'CheckboxInput',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'disabledMessage shows on a long press of the row and is the accessibility hint; core shows it on hover and keyboard focus.',
    },
    {
      kind: 'platform',
      text: 'isReadOnly blocks presses and keeps full colour, but React Native has no read-only accessibility state, so screen readers are not told the box is read-only.',
    },
    {
      kind: 'platform',
      text: "The row's press feedback is the platform's own (iOS overlay, Android ripple) over the whole row; core's indicator-only press image (`--_indicator-press-image`) is not drawn.",
    },
    {
      kind: 'platform',
      text: 'Disabled is drawn with token colours (the library’s CheckboxIndicator), not core’s 50 % opacity.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Opt-in choice',
      props: {
        ...seed<CheckboxInputProps>('CheckboxInput', CHECKBOX_INPUT_CONTRACT),
        label: 'Email me product updates',
        value: false,
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? false);
        return (
          <CheckboxInput
            {...props}
            label={props.label ?? 'Email me product updates'}
            value={value ?? false}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'terms',
      title: 'Terms acceptance',
      description:
        'A required checkbox with a description and an error until it is checked.',
      props: {},
      source: [
        '<CheckboxInput',
        '  label="I agree to the terms"',
        '  description="You can read them in Settings at any time"',
        '  isRequired',
        '  value={false}',
        '  onChange={setValue}',
        '  status={{type: "error", message: "Accept the terms to continue"}}',
        '/>',
      ].join('\n'),
      render: props => <Terms {...props} />,
    },
    {
      id: 'select-all',
      title: 'Select all (indeterminate)',
      description:
        'The first box is indeterminate while only some toppings are chosen.',
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <CheckboxInput',
        '    label="All toppings"',
        '    value="indeterminate"',
        '    onChange={() => …}',
        '  />',
        '  <VStack gap={2} paddingInlineStart={6}>',
        '    <CheckboxInput label="Basil" value onChange={() => …} />',
        '    <CheckboxInput',
        '      label="Olives"',
        '      value={false}',
        '      onChange={() => …}',
        '    />',
        '    <CheckboxInput',
        '      label="Peppers"',
        '      value={false}',
        '      onChange={() => …}',
        '    />',
        '  </VStack>',
        '</VStack>',
      ].join('\n'),
      render: props => <SelectAll {...props} />,
    },
  ],
  stories: [
    {id: 'checked', label: 'Checked', props: {value: true}},
    {
      id: 'indeterminate',
      label: 'Indeterminate',
      props: {value: 'indeterminate'},
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'About one email a month'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Label hidden', props: {isLabelHidden: true}},
    {
      id: 'label-icon',
      label: 'Icon after the label',
      props: {labelIcon: 'info'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true, value: true}},
    {
      id: 'read-only',
      label: 'Read-only',
      props: {isReadOnly: true, value: true},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-with-reason',
      label: 'Disabled with a reason',
      props: {
        isDisabled: true,
        disabledMessage: 'Your organization manages this setting',
      },
    },
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Accept to continue'}},
    },
    {
      id: 'success',
      label: 'Success',
      props: {status: {type: 'success', message: 'Saved'}},
    },
    {
      id: 'warning',
      label: 'Warning',
      props: {
        status: {
          type: 'warning',
          message: 'You will also get marketing emails',
        },
      },
    },
    {
      id: 'disabled-checked',
      label: 'Disabled, checked',
      props: {isDisabled: true, value: true},
    },
    {
      id: 'disabled-indeterminate',
      label: 'Disabled, indeterminate',
      props: {isDisabled: true, value: 'indeterminate'},
    },
    {
      id: 'read-only-unchecked',
      label: 'Read-only, unchecked',
      props: {isReadOnly: true, value: false},
    },
    {
      id: 'loading-unchecked',
      label: 'Loading, unchecked',
      props: {isLoading: true, value: false},
    },
    {id: 'small', label: 'Small', props: {size: 'sm'}},
    {
      id: 'small-with-description',
      label: 'Small with a description and error',
      props: {
        size: 'sm',
        description: 'About one email a month',
        status: {type: 'error', message: 'Accept to continue'},
      },
    },
    {
      id: 'long-label',
      label: 'Long label, wraps',
      props: {
        label:
          'Email me product updates, release notes, early-access invitations and the quarterly customer newsletter',
      },
    },
    {
      id: 'long-label-everything',
      label: 'Long label with icon, required, description and error',
      props: {
        label:
          'Email me product updates, release notes, early-access invitations and the quarterly customer newsletter',
        labelIcon: 'info',
        isRequired: true,
        description:
          'We send at most one email a week and never share your address with partners or advertisers.',
        status: {
          type: 'error',
          message:
            'Choose whether you want product updates before you continue to the next step',
        },
      },
    },
    {
      id: 'long-word',
      label: 'A very long word',
      props: {
        label:
          'Donaudampfschifffahrtsgesellschaftskapitänswitwenrentenauszahlungsstelle',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        label: '通过电子邮件接收产品更新',
        description: 'أرسل لي التحديثات عبر البريد',
      },
    },
    {
      id: 'empty-label-hidden',
      label: 'Label hidden, checked, error',
      props: {
        isLabelHidden: true,
        value: true,
        status: {type: 'error', message: 'Accept to continue'},
      },
    },
    {
      id: 'optional-and-icon',
      label: 'Optional with an icon',
      props: {isOptional: true, labelIcon: 'info'},
    },
    {
      id: 'success-long',
      label: 'Long success message',
      props: {
        value: true,
        status: {
          type: 'success',
          message:
            'Saved. You will get the next product update on the first Monday of December.',
        },
      },
    },
  ],
});
