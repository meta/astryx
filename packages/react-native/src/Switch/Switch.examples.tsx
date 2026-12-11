// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {VStack} from '../VStack/VStack';
import {Switch, type SwitchProps} from './Switch';
import {SWITCH_CONTRACT} from './Switch.contract';

function Settings(props: Partial<SwitchProps>): React.JSX.Element {
  const [wifi, setWifi] = React.useState(true);
  const [bluetooth, setBluetooth] = React.useState(false);
  const [airdrop, setAirdrop] = React.useState(false);
  return (
    <VStack gap={1}>
      <Switch {...props} label="Wi-Fi" value={wifi} onChange={setWifi} />
      <Switch
        {...props}
        label="Bluetooth"
        value={bluetooth}
        onChange={setBluetooth}
        description="Nearby devices can find this phone"
      />
      <Switch
        {...props}
        label="AirDrop"
        value={airdrop}
        onChange={setAirdrop}
        isDisabled
        disabledMessage="Turned off by your organization"
      />
    </VStack>
  );
}

export const examples = defineExamples<SwitchProps>({
  name: 'Switch',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'The switch is drawn from tokens by default (core’s track and thumb boxes, radius.full corners: a pill, or square under Y2K); the thumb slides at the theme’s fast duration (none under Reduce Motion) and a tap plays the `toggle` haptic. The thumb can be dragged across the track as UISwitch’s and the Material switch’s can (it follows the finger; a release past the midpoint or a flick commits, with one onChange and the haptic; short of it the thumb slides back and nothing is reported; disabled and loading ignore it); core has no drag. A tap on the row and a screen reader’s activate toggle as before.',
    },
    {
      kind: 'platform',
      text: "The system switch (UISwitch / Material switch) draws only under a native opt-in: a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider’s `nativePresentation` (`'all'`, `{Switch: 'adaptive-native'}`), and only where radius.full is a pill (Y2K keeps the drawn square). It keeps its platform size and shape: `size` (core 32 × 20 / 40 × 24 px tracks) sets only the row rhythm.",
    },
    {
      kind: 'platform',
      text: 'isLoading draws a spinner beside the switch, not inside the thumb (the system switch cannot hold one; the drawn switch matches it).',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of the row and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'platform',
      text: "On iOS the row follows the system toggle layout (label leading, switch trailing, spread), as upstream rules (labelPosition/labelSpacing are Android-only); core's web default is the label after the switch.",
    },
  ],
  nativeAdditions: ['native presentation'],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Setting that applies at once',
      props: {
        ...seed<SwitchProps>('Switch', SWITCH_CONTRACT),
        label: 'Dark mode',
        value: false,
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? false);
        return (
          <Switch
            {...props}
            label={props.label ?? 'Dark mode'}
            value={value ?? false}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'settings-list',
      title: 'A list of settings',
      props: {},
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <Switch label="Wi-Fi" value onChange={setValue} />',
        '  <Switch',
        '    label="Bluetooth"',
        '    value={false}',
        '    onChange={setValue}',
        '    description="Nearby devices can find this phone"',
        '  />',
        '  <Switch',
        '    label="AirDrop"',
        '    value={false}',
        '    onChange={setValue}',
        '    isDisabled',
        '    disabledMessage="Turned off by your organization"',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => <Settings {...props} />,
    },
  ],
  stories: [
    {id: 'on', label: 'On', props: {value: true}},
    {
      id: 'native-opt-in',
      label: 'System switch under a native opt-in',
      props: {value: true},
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? true);
        return (
          <AstryxCapabilitiesProvider
            nativePresentation={{Switch: 'adaptive-native'}}>
            <Switch
              {...props}
              label={props.label ?? 'Dark mode'}
              value={value ?? true}
              onChange={setValue}
            />
          </AstryxCapabilitiesProvider>
        );
      },
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Follows the system at night'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'label-icon-and-tooltip',
      label: 'Label icon and tooltip',
      props: {labelIcon: 'info', labelTooltip: 'Changes every screen'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true, value: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-with-reason',
      label: 'Disabled with a reason',
      props: {isDisabled: true, disabledMessage: 'Set by your organization'},
    },
    {
      id: 'error',
      label: 'Error message',
      props: {status: {type: 'error', message: 'Accept the terms to continue'}},
    },
    {
      id: 'error-no-message',
      label: 'Error without a message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'warning',
      label: 'Warning message',
      props: {
        value: true,
        status: {type: 'warning', message: 'Uses more battery'},
      },
    },
    {
      id: 'success',
      label: 'Success message',
      props: {value: true, status: {type: 'success', message: 'Saved'}},
    },
    {
      id: 'on-disabled',
      label: 'On and disabled',
      props: {value: true, isDisabled: true},
    },
    {
      id: 'loading-disabled',
      label: 'Loading and disabled',
      props: {value: true, isLoading: true, isDisabled: true},
    },
    {
      id: 'error-disabled',
      label: 'Error and disabled',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Accept the terms to continue'},
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Allow notifications for mentions, replies and direct messages from people outside your organization',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'When this is on, every screen switches to the dark palette at sunset and back at sunrise, following your location and the system schedule',
      },
    },
    {
      id: 'unbroken-label',
      label: 'One long unbroken word',
      props: {label: 'Benachrichtigungseinstellungenverwaltung'},
    },
    {
      id: 'arabic',
      label: 'Arabic label and description',
      props: {label: 'الوضع الداكن', description: 'يتبع النظام ليلاً'},
    },
    {
      id: 'chinese',
      label: 'Chinese label',
      props: {label: '深色模式 · 李小龍'},
    },
    {
      id: 'everything',
      label: 'Description, required, label icon and error together',
      props: {
        value: true,
        description: 'Follows the system at night',
        isRequired: true,
        labelIcon: 'info',
        labelTooltip: 'Changes every screen',
        status: {type: 'error', message: 'Accept the terms to continue'},
      },
    },
    {
      id: 'twenty',
      label: 'Twenty settings in a list',
      render: props => (
        <VStack gap={1}>
          {Array.from({length: 20}, (_, index) => (
            <Switch
              key={index}
              {...props}
              label={`Notification channel ${index + 1}`}
              value={index % 3 === 0}
              onChange={() => undefined}
            />
          ))}
        </VStack>
      ),
    },
  ],
});
