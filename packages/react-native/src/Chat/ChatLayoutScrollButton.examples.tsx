// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  ChatLayoutScrollButton,
  type ChatLayoutScrollButtonProps,
} from './ChatLayoutScrollButton';
import {CHAT_LAYOUT_SCROLL_BUTTON_CONTRACT} from './ChatLayoutScrollButton.contract';

export const examples = defineExamples<ChatLayoutScrollButtonProps>({
  name: 'ChatLayoutScrollButton',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The button keeps the library Button/IconButton’s element radius instead of core’s fully rounded pill.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Compact arrow button',
      props: {
        ...seed<ChatLayoutScrollButtonProps>(
          'ChatLayoutScrollButton',
          CHAT_LAYOUT_SCROLL_BUTTON_CONTRACT,
        ),
        isVisible: true,
      },
      render: props => (
        <ChatLayoutScrollButton
          isVisible={props.isVisible ?? true}
          onClick={props.onClick ?? (() => undefined)}
          {...props}
        />
      ),
    },
    {
      id: 'with-label',
      title: 'Expanded with a label',
      description: 'A label signals unread content below the fold.',
      props: {isVisible: true, label: 'New messages'},
      render: props => (
        <ChatLayoutScrollButton
          isVisible
          onClick={() => undefined}
          {...props}
        />
      ),
    },
  ],
  stories: [
    {id: 'new-messages', label: 'New messages', props: {label: 'New messages'}},
    {id: 'hidden', label: 'Not visible', props: {isVisible: false}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          '12 new messages from the release planning thread since you scrolled up',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken long label',
      props: {
        label: 'NewMessagesFromTheReleasePlanningThreadSinceYouScrolledUp',
      },
    },
    {
      id: 'non-latin-label',
      label: 'Chinese and Arabic label',
      props: {label: '新消息 · رسائل جديدة'},
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
  ],
});
