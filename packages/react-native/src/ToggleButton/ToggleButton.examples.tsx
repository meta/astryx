// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {ToggleButton, type ToggleButtonProps} from './ToggleButton';
import {TOGGLE_BUTTON_CONTRACT} from './ToggleButton.contract';

const TOPICS = [
  'Design',
  'Engineering',
  'Research',
  'Marketing',
  'Sales',
  'Support',
  'Finance',
  'Legal',
  'Security',
  'Privacy',
  'Accessibility',
  'Performance',
  'Reliability',
  'Data',
  'Infrastructure',
  'Mobile',
  'Web',
  'Localization',
  'Documentation',
  'Hiring',
];

/** Twenty independent toggles in a wrapping row (a story: overflow and wrapping). */
function ManyToggles(props: Partial<ToggleButtonProps>): React.JSX.Element {
  const [pressed, setPressed] = React.useState<ReadonlySet<string>>(
    () => new Set(['Design', 'Security', 'Mobile']),
  );
  return (
    <HStack gap={2} wrap="wrap">
      {TOPICS.map(topic => (
        <ToggleButton
          key={topic}
          {...props}
          label={topic}
          isPressed={pressed.has(topic)}
          onPressedChange={isPressed =>
            setPressed(current => {
              const next = new Set(current);
              if (isPressed) {
                next.add(topic);
              } else {
                next.delete(topic);
              }
              return next;
            })
          }
        />
      ))}
    </HStack>
  );
}

export const examples = defineExamples<ToggleButtonProps>({
  name: 'ToggleButton',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Toggle button',
      description:
        'Press to toggle; the label stays the same and the fill and weight show the state.',
      props: {
        ...seed<ToggleButtonProps>('ToggleButton', TOGGLE_BUTTON_CONTRACT),
        label: 'Mute',
        isPressed: false,
      },
      render: (props, state) => {
        const [isPressed, setPressed] = state.useValue('isPressed', false);
        return (
          <ToggleButton
            {...props}
            label={props.label ?? 'Mute'}
            isPressed={isPressed ?? false}
            onPressedChange={setPressed}
          />
        );
      },
    },
    {
      id: 'icon-only',
      title: 'Icon-only with a pressed icon',
      description:
        'An icon and no words: square, named by its label, which is also its long-press tooltip.',
      props: {
        label: 'Mark as done',
        icon: 'check',
        pressedIcon: 'checkDouble',
        isPressed: false,
      },
      render: (props, state) => {
        const [isPressed, setPressed] = state.useValue('isPressed', false);
        return (
          <ToggleButton
            {...props}
            label={props.label ?? 'Mark as done'}
            isPressed={isPressed ?? false}
            onPressedChange={setPressed}
          />
        );
      },
    },
    {
      id: 'icon-and-words',
      title: 'Icon with visible words',
      props: {
        label: 'Filter',
        icon: 'funnel',
        children: 'Filter',
        isPressed: false,
      },
      source: [
        '<HStack',
        '  gap={2}',
        '  wrap="wrap"',
        '>',
        '  <ToggleButton',
        '    label="Filter"',
        '    icon="funnel"',
        '    isPressed={false}',
        '    onPressedChange={setIsPressed}',
        '  >',
        '    Filter',
        '  </ToggleButton>',
        '  <ToggleButton',
        '    label="Saved"',
        '    icon="bookmark"',
        '    pressedIcon="bookmarkFill"',
        '    isPressed',
        '  >',
        '    Saved',
        '  </ToggleButton>',
        '</HStack>',
      ].join('\n'),
      render: (props, state) => {
        const [isPressed, setPressed] = state.useValue('isPressed', false);
        return (
          <HStack gap={2} wrap="wrap">
            <ToggleButton
              {...props}
              label={props.label ?? 'Filter'}
              isPressed={isPressed ?? false}
              onPressedChange={setPressed}
            />
            <ToggleButton
              label="Saved"
              icon="bookmark"
              pressedIcon="bookmarkFill"
              isPressed>
              Saved
            </ToggleButton>
          </HStack>
        );
      },
    },
  ],
  stories: [
    {id: 'pressed', label: 'Pressed', props: {isPressed: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {id: 'elevated', label: 'Elevated', props: {elevation: 'med'}},
    {
      id: 'icon-only-pressed',
      label: 'Icon-only, pressed',
      example: 'icon-only',
      props: {isPressed: true},
    },
    {
      id: 'pressed-disabled',
      label: 'Pressed and disabled',
      props: {isPressed: true, isDisabled: true},
    },
    {
      id: 'pressed-loading',
      label: 'Pressed and loading',
      props: {isPressed: true, isLoading: true},
    },
    {
      id: 'elevated-high-pressed',
      label: 'High elevation, pressed',
      props: {elevation: 'high', isPressed: true},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Mute notifications from this conversation until tomorrow morning at nine',
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken word',
      props: {label: 'notifications.conversations.mute-until-tomorrow-morning'},
    },
    {id: 'chinese-label', label: 'Chinese label', props: {label: '静音通知'}},
    {id: 'arabic-label', label: 'Arabic label', props: {label: 'كتم الصوت'}},
    {id: 'single-character', label: 'Single character', props: {label: 'B'}},
    {
      id: 'icon-long-words',
      label: 'Icon with long words',
      example: 'icon-and-words',
      props: {
        label: 'Filter by people who reviewed this change recently',
        children: 'Filter by people who reviewed this change recently',
      },
    },
    {
      id: 'icon-only-tooltip',
      label: 'Icon-only with its own tooltip',
      example: 'icon-only',
      props: {tooltip: 'Mark this task as done for everyone on the team'},
    },
    {
      id: 'icon-only-disabled',
      label: 'Icon-only, disabled',
      example: 'icon-only',
      props: {isDisabled: true},
    },
    {
      id: 'icon-only-loading',
      label: 'Icon-only, loading',
      example: 'icon-only',
      props: {isLoading: true},
    },
    {
      id: 'forced-icon-only',
      label: 'Icon and words, drawn icon-only',
      props: {label: 'Filter', icon: 'funnel', isIconOnly: true},
    },
    {
      id: 'many',
      label: 'Twenty toggles in a wrapping row',
      render: props => <ManyToggles {...props} />,
    },
  ],
});
