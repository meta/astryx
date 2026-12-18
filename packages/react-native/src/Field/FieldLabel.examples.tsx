// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {VStack} from '../VStack/VStack';
import {FieldLabel, type FieldLabelProps} from './FieldLabel';
import {FIELD_LABEL_CONTRACT} from './FieldLabel.contract';
import {ChoiceRow} from './internal/samples';

function Notifications(): React.JSX.Element {
  const [value, setValue] = React.useState<string>('Mentions');
  return (
    <ChoiceRow
      choices={['All', 'Mentions', 'None']}
      value={value}
      onChange={setValue}
    />
  );
}

export const examples = defineExamples<FieldLabelProps>({
  name: 'FieldLabel',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Tapping the label does not focus or activate the control: React Native has no label-for relation (`inputID`/`isGroupLabel` are web-only); a control names the label with accessibilityLabelledBy={labelID}.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Label with supporting text',
      props: {
        ...seed<FieldLabelProps>('FieldLabel', FIELD_LABEL_CONTRACT),
        label: 'Notifications',
        description: 'Pick what reaches your phone.',
        labelID: 'notifications-label',
      },
      render: props => (
        <FieldLabel {...props} label={props.label ?? 'Notifications'} />
      ),
    },
    {
      id: 'group-label',
      title: 'Naming a group of controls',
      description:
        'The label sits above a caller-laid-out group; each choice stays its own element.',
      props: {label: 'Notify me about', isOptional: true},
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <FieldLabel label="Notify me about" isOptional />',
        '  <HStack gap={2} wrap="wrap">',
        '    <Button',
        '      label="All"',
        '      size="sm"',
        '      variant="secondary"',
        '      isDisabled={false}',
        '      onClick={() => …}',
        '    />',
        '    <Button',
        '      label="Mentions"',
        '      size="sm"',
        '      variant="primary"',
        '      isDisabled={false}',
        '      onClick={() => …}',
        '    />',
        '    <Button',
        '      label="None"',
        '      size="sm"',
        '      variant="secondary"',
        '      isDisabled={false}',
        '      onClick={() => …}',
        '    />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={1}>
          <FieldLabel {...props} label={props.label ?? 'Notify me about'} />
          <Notifications />
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'icon-and-tooltip',
      label: 'Icon and tooltip',
      props: {labelIcon: 'info', labelTooltip: 'You can change this later'},
    },
    {
      id: 'icon-only',
      label: 'Icon without a tooltip',
      props: {labelIcon: 'bell'},
    },
    {
      id: 'tooltip-only',
      label: 'Tooltip without an icon',
      props: {labelTooltip: 'You can change this later'},
    },
    {
      id: 'disabled-required',
      label: 'Disabled and required',
      props: {isDisabled: true, isRequired: true},
    },
    {
      id: 'everything',
      label: 'Required, icon, tooltip and description',
      props: {
        isRequired: true,
        labelIcon: 'info',
        labelTooltip: 'You can change this later',
      },
    },
    {
      id: 'no-description',
      label: 'No description',
      render: props => {
        const rest = {...props};
        delete rest.description;
        return <FieldLabel {...rest} label={props.label ?? 'Notifications'} />;
      },
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Notifications about mentions, replies and reactions in every channel you follow',
        isRequired: true,
        labelTooltip: 'You can change this later',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Pick what reaches your phone. Mentions include direct messages and replies to your threads; everything else stays in the app until you open it, even when the app is closed.',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {label: 'push_notifications_for_mentions_replies_and_reactions'},
    },
    {
      id: 'chinese',
      label: 'Chinese label and description',
      props: {label: '通知', description: '选择推送到手机的内容'},
    },
    {
      id: 'arabic',
      label: 'Arabic label and description',
      props: {label: 'الإشعارات', description: 'اختر ما يصل إلى هاتفك'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {label: 'Notifications 通知 الإشعارات', isOptional: true},
    },
    {
      id: 'group-label-required',
      label: 'Group label, required',
      example: 'group-label',
      props: {isOptional: false, isRequired: true},
    },
  ],
});
