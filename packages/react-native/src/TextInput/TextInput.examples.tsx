// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {VStack} from '../VStack/VStack';
import {TextInput, type TextInputProps} from './TextInput';
import {TEXT_INPUT_CONTRACT} from './TextInput.contract';

/** Two fields with their own values (each example keeps its state; this one holds two). */
function SignIn(props: Partial<TextInputProps>): React.JSX.Element {
  const [email, setEmail] = React.useState('');
  // Filled, so the hidden characters show.
  const [password, setPassword] = React.useState('correct horse');
  return (
    <VStack gap={3}>
      <TextInput
        {...props}
        type="email"
        label="Email"
        placeholder="you@example.com"
        value={email}
        onChange={setEmail}
      />
      <TextInput
        {...props}
        type="password"
        label="Password"
        value={password}
        onChange={setPassword}
        isRequired
      />
    </VStack>
  );
}

export const examples = defineExamples<TextInputProps>({
  name: 'TextInput',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'platform',
      text: 'The label tooltip and a `statusVariant="tooltip"` message open on a tap of their icon (the library’s Tooltip); screen readers get the tooltip words as a separate element after the trigger.',
    },
    {
      kind: 'missing',
      text: 'Tapping the label does not focus the field (React Native has no label-for tap relation); a tap anywhere on the box does.',
    },
    {
      kind: 'platform',
      text: 'React Native 0.88 has no error state for a text field (Android’s content-invalid / setError, iOS has none either), so an error is its message and the word “invalid” in the field’s name. On Android the field is labelled (accessibilityLabelledBy) by its visible label, which stays in the accessibility tree and carries the whole name, because TalkBack reads an edit field’s text before its content description; that it now speaks the name was not heard on a device.',
    },
    {
      kind: 'platform',
      text: 'The visible placeholder is a library Text over the empty input (one line, ending in an ellipsis when it does not fit), so it grows with the text size; typed text is the RN TextInput’s own and grows by React Native’s text-size multiplier, because RN 0.88 TextInput takes no dynamicTypeRamp (iOS follows the content-size multiplier, not the body ramp library Text uses). Not measured on a device.',
    },
    {
      kind: 'missing',
      text: 'The focus ring shows only when focus did not follow a touch in the box (a hardware keyboard, a screen reader, hasAutoFocus); a touch that starts on the box but turns into a scroll leaves the next focus of that field without the ring. Any focus draws the accent border.',
    },
  ],
  nativeAdditions: ['native presentation'],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Text field',
      props: {
        ...seed<TextInputProps>('TextInput', TEXT_INPUT_CONTRACT),
        label: 'Full name',
        placeholder: 'First and last name',
      },
      source: [
        '<TextInput',
        '  label="Full name"',
        '  placeholder="First and last name"',
        '  value=""',
        '  onChange={setValue}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '');
        return (
          <TextInput
            {...props}
            label={props.label ?? 'Full name'}
            value={value ?? ''}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'search-with-clear',
      title: 'Search with a clear button',
      description:
        'A start icon and a clear (×) button that empties the field and keeps focus in it.',
      props: {
        label: 'Search orders',
        isLabelHidden: true,
        placeholder: 'Search by order or customer',
        startIcon: 'search',
        hasClear: true,
        value: 'invoices',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '');
        return (
          <TextInput
            {...props}
            label={props.label ?? 'Search orders'}
            value={value ?? ''}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'focus-callbacks',
      title: 'Focus and blur',
      description:
        'onFocus and onBlur follow the field’s own focus, however it came (a touch, a screen reader, a hardware keyboard), so a search sheet can rise when its field is focused. Here they rewrite the description.',
      props: {
        label: 'Search Maps',
        isLabelHidden: true,
        placeholder: 'Search Maps',
        startIcon: 'search',
        value: '',
        description: 'Not focused',
      },
      source: [
        '<TextInput',
        '  label="Search Maps"',
        '  isLabelHidden',
        '  placeholder="Search Maps"',
        '  startIcon="search"',
        '  value=""',
        '  description="Not focused"',
        '  onChange={setValue}',
        '  onFocus={() => …}',
        '  onBlur={() => …}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '');
        const [description, setDescription] = state.useValue(
          'description',
          props.description ?? 'Not focused',
        );
        return (
          <TextInput
            {...props}
            label={props.label ?? 'Search Maps'}
            value={value ?? ''}
            onChange={setValue}
            description={description ?? 'Not focused'}
            onFocus={() => setDescription('Focused: the sheet would rise')}
            onBlur={() => setDescription('Not focused')}
          />
        );
      },
    },
    {
      id: 'sign-in',
      title: 'Email and password',
      description:
        'type="email" brings up the email keyboard; type="password" hides the characters.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <TextInput',
        '    type="email"',
        '    label="Email"',
        '    placeholder="you@example.com"',
        '    value=""',
        '    onChange={setValue}',
        '  />',
        '  <TextInput',
        '    type="password"',
        '    label="Password"',
        '    value="correct horse"',
        '    onChange={setValue}',
        '    isRequired',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => <SignIn {...props} />,
    },
    {
      id: 'sizes',
      title: 'Sizes',
      description:
        'Match the size to the expected content: small for codes, large for URLs.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <TextInput',
        '    size="sm"',
        '    label="Postal code"',
        '    value=""',
        '    onChange={setValue}',
        '  />',
        '  <TextInput',
        '    size="md"',
        '    label="City"',
        '    value=""',
        '    onChange={setValue}',
        '  />',
        '  <TextInput',
        '    size="lg"',
        '    label="Website"',
        '    value=""',
        '    onChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '');
        return (
          <VStack gap={3}>
            <TextInput
              {...props}
              size="sm"
              label="Postal code"
              value={value ?? ''}
              onChange={setValue}
            />
            <TextInput
              {...props}
              size="md"
              label="City"
              value={value ?? ''}
              onChange={setValue}
            />
            <TextInput
              {...props}
              size="lg"
              label="Website"
              value={value ?? ''}
              onChange={setValue}
            />
          </VStack>
        );
      },
    },
  ],
  stories: [
    {id: 'filled', label: 'Filled', props: {value: 'Ada Lovelace'}},
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'As it appears on your ID'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'We use it on invoices'},
    },
    {
      id: 'disabled',
      label: 'Disabled',
      props: {
        isDisabled: true,
        value: 'Ada Lovelace',
        disabledMessage: 'Managed by your organization',
      },
    },
    {
      id: 'read-only',
      label: 'Read-only',
      props: {isReadOnly: true, value: 'Ada Lovelace'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true, value: 'Ada'}},
    {
      id: 'error',
      label: 'Error message',
      props: {
        value: 'A',
        status: {type: 'error', message: 'Enter your full name'},
      },
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        value: 'Ada',
        status: {type: 'warning', message: 'Add a family name'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'success-tooltip',
      label: 'Success, tooltip message',
      props: {
        value: 'Ada Lovelace',
        status: {type: 'success', message: 'Looks good'},
        statusVariant: 'tooltip',
      },
    },
    {id: 'auto-focus', label: 'Auto focus', props: {hasAutoFocus: true}},
    {
      id: 'search-with-clear-empty',
      label: 'Search with a clear button, empty',
      example: 'search-with-clear',
      props: {value: ''},
    },
    {
      id: 'warning',
      label: 'Warning message',
      props: {
        value: 'Ada',
        status: {type: 'warning', message: 'Add a family name'},
      },
    },
    {
      id: 'success',
      label: 'Success message',
      props: {
        value: 'Ada Lovelace',
        status: {type: 'success', message: 'Looks good'},
      },
    },
    {
      id: 'error-no-message',
      label: 'Error without a message',
      props: {value: 'A', status: {type: 'error'}},
    },
    {
      id: 'error-tooltip',
      label: 'Error, tooltip message',
      props: {
        value: 'A',
        status: {type: 'error', message: 'Enter your full name'},
        statusVariant: 'tooltip',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        value: 'A',
        status: {
          type: 'error',
          message:
            'Enter your first and last name exactly as they appear on your passport or national identity card',
        },
      },
    },
    {id: 'start-icon', label: 'Start icon', props: {startIcon: 'person'}},
    {
      id: 'clear-button',
      label: 'Clear button with a value',
      props: {hasClear: true, value: 'Ada Lovelace'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Full legal name exactly as it appears on your passport or national identity card',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Use the name on your passport or national identity card; we print it on invoices and share it with the delivery company.',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'First, middle and last name exactly as they appear on your identity document',
      },
    },
    {
      id: 'long-value',
      label: 'Long value',
      props: {
        value:
          'Augusta Ada King, Countess of Lovelace, née Byron, mathematician and writer',
      },
    },
    {
      id: 'unbroken-value',
      label: 'One long unbroken value',
      props: {
        value:
          'https://example.com/people/augusta-ada-king-countess-of-lovelace/profile',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label and value',
      props: {label: 'الاسم الكامل', value: 'مرحبا بالعالم'},
    },
    {
      id: 'chinese',
      label: 'Chinese label and value',
      props: {label: '全名', value: '李小龍'},
    },
    {
      id: 'password-filled',
      label: 'Password, filled',
      props: {
        type: 'password',
        label: 'Password',
        value: 'correct horse battery staple',
      },
    },
    {
      id: 'email-error',
      label: 'Email with an error',
      props: {
        type: 'email',
        label: 'Email',
        value: 'ada@',
        status: {type: 'error', message: 'Enter a complete email address'},
      },
    },
    {
      id: 'disabled-empty',
      label: 'Disabled and empty',
      props: {isDisabled: true},
    },
    {
      id: 'read-only-empty',
      label: 'Read-only and empty',
      props: {isReadOnly: true},
    },
    {
      id: 'loading-clear',
      label: 'Loading with a clear button',
      example: 'search-with-clear',
      props: {isLoading: true},
    },
    {
      id: 'disabled-error',
      label: 'Disabled with an error',
      props: {
        isDisabled: true,
        value: 'A',
        status: {type: 'error', message: 'Enter your full name'},
      },
    },
    {
      id: 'search-long-value',
      label: 'Search with a long value',
      example: 'search-with-clear',
      props: {
        value:
          'invoices from the second quarter for every customer in the northern region',
      },
    },
    {
      id: 'small-icon-clear',
      label: 'Small with an icon and a clear button',
      example: 'search-with-clear',
      props: {size: 'sm'},
    },
    {
      id: 'large-icon-clear',
      label: 'Large with an icon and a clear button',
      example: 'search-with-clear',
      props: {size: 'lg'},
    },
    {
      id: 'everything',
      label: 'Description, required, tooltip, icon, clear and error together',
      props: {
        description: 'As it appears on your ID',
        isRequired: true,
        labelTooltip: 'We use it on invoices',
        startIcon: 'person',
        hasClear: true,
        value: 'A',
        status: {type: 'error', message: 'Enter your full name'},
      },
    },
  ],
});
