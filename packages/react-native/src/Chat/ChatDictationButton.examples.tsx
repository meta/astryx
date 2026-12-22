// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {
  ChatDictationButton,
  type ChatDictationButtonProps,
} from './ChatDictationButton';
import {CHAT_DICTATION_BUTTON_CONTRACT} from './ChatDictationButton.contract';

export const examples = defineExamples<ChatDictationButtonProps>({
  name: 'ChatDictationButton',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'No speech runtime is bound: React Native core has no speech recognition and the library adds no dependency, so the dictation state (useChatDictation / useSpeechRecognition) is web-only and the button always renders core’s unsupported form (hidden by default, or disabled).',
    },
    {
      kind: 'missing',
      text: 'No listening state, volume bars, interim transcript or start/stop sounds.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Unavailable, kept visible',
      description:
        'isHiddenWhenUnsupported={false} keeps the microphone visible but disabled, saying dictation is not available.',
      props: {
        ...seed<ChatDictationButtonProps>(
          'ChatDictationButton',
          CHAT_DICTATION_BUTTON_CONTRACT,
        ),
        isHiddenWhenUnsupported: false,
      },
      render: props => <ChatDictationButton {...props} />,
    },
    {
      id: 'hidden',
      title: 'Hidden when unsupported (the default)',
      description:
        'With the default the button renders nothing; the composer works without it.',
      props: {},
      source: [
        '<>',
        '  <ChatDictationButton />',
        '  <Text',
        '    type="supporting"',
        '    color="secondary"',
        '  >',
        '    No dictation button is shown: no speech runtime is available.',
        '  </Text>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          <ChatDictationButton {...props} />
          <Text type="supporting" color="secondary">
            No dictation button is shown: no speech runtime is available.
          </Text>
        </View>
      ),
    },
  ],
  stories: [
    {
      id: 'custom-label',
      label: 'Custom label',
      props: {label: 'Dictate a reply'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Dictate a reply to the release planning thread instead of typing it',
      },
    },
    {
      id: 'non-latin-label',
      label: 'Chinese and Arabic label',
      props: {label: '语音输入 · إملاء'},
    },
    {
      id: 'small-labelled',
      label: 'Small with a custom label',
      props: {size: 'sm', label: 'Dictate'},
    },
  ],
});
