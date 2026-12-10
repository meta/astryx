// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {ChatSendButton, type ChatSendButtonProps} from './ChatSendButton';
import {CHAT_SEND_BUTTON_CONTRACT} from './ChatSendButton.contract';

function Toggle(props: Partial<ChatSendButtonProps>): React.JSX.Element {
  const [isStopShown, setStop] = React.useState(props.isStopShown ?? false);
  return (
    <ChatSendButton
      {...props}
      isStopShown={isStopShown}
      onSend={() => setStop(true)}
      onStop={() => setStop(false)}
    />
  );
}

export const examples = defineExamples<ChatSendButtonProps>({
  name: 'ChatSendButton',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Send, then stop',
      description:
        'Standalone: send switches to stop (as streaming starts), stop switches back.',
      props: {
        ...seed<ChatSendButtonProps>(
          'ChatSendButton',
          CHAT_SEND_BUTTON_CONTRACT,
        ),
      },
      source: [
        '<ChatSendButton',
        '  isStopShown={false}',
        '  onSend={() => …}',
        '  onStop={() => …}',
        '/>',
      ].join('\n'),
      render: props => <Toggle {...props} />,
    },
    {
      id: 'custom-icons',
      title: 'Custom glyphs',
      description: 'The glyphs are decorative; the Send / Stop names stay.',
      props: {sendIcon: 'check', stopIcon: 'close'},
      source: [
        '<HStack',
        '  gap={2}',
        '>',
        '  <ChatSendButton',
        '    sendIcon="check"',
        '    stopIcon="close"',
        '    onSend={() => …}',
        '  />',
        '  <ChatSendButton',
        '    sendIcon="check"',
        '    stopIcon="close"',
        '    isStopShown',
        '    onStop={() => …}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2}>
          <ChatSendButton {...props} onSend={() => undefined} />
          <View>
            <ChatSendButton {...props} isStopShown onStop={() => undefined} />
          </View>
        </HStack>
      ),
    },
  ],
  stories: [
    {id: 'stop', label: 'Stop', props: {isStopShown: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-stop',
      label: 'Disabled flag on stop (stop stays enabled)',
      props: {isDisabled: true, isStopShown: true},
    },
    {
      id: 'small-stop',
      label: 'Small stop',
      props: {size: 'sm', isStopShown: true},
    },
    {
      id: 'small-disabled',
      label: 'Small, disabled',
      props: {size: 'sm', isDisabled: true},
    },
    {
      id: 'no-send-handler',
      label: 'No send handler (disabled)',
      render: props => <ChatSendButton {...props} />,
    },
    {
      id: 'no-stop-handler',
      label: 'Stop with no stop handler (disabled)',
      render: props => <ChatSendButton {...props} isStopShown />,
    },
    {
      id: 'custom-icons-disabled',
      label: 'Custom glyphs, disabled',
      example: 'custom-icons',
      props: {isDisabled: true},
    },
    {
      id: 'custom-icons-small',
      label: 'Custom glyphs, small',
      example: 'custom-icons',
      props: {size: 'sm'},
    },
  ],
});
