// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  ChatComposerInput,
  type ChatComposerInputProps,
} from './ChatComposerInput';
import {CHAT_COMPOSER_INPUT_CONTRACT} from './ChatComposerInput.contract';

export const examples = defineExamples<ChatComposerInputProps>({
  name: 'ChatComposerInput',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Text size: the field grows to maxRows lines at the current text size (the lines grow with it), then scrolls, as Messages’ field does; the system accessibility audit reports that scrolling cap as partial Dynamic Type support.',
    },
    {
      kind: 'missing',
      text: 'No trigger menus (@ / typeahead) and no inline token badges: the React Native TextInput holds plain text only, so tokens stay as their serialized text (triggers, debounceMs, pasteAsToken web-only).',
    },
    {
      kind: 'missing',
      text: 'No history recall: ArrowUp/ArrowDown are not reported by the RN TextInput from a touch keyboard (hasHistory web-only).',
    },
    {
      kind: 'missing',
      text: 'No paste handling or file intake (onPaste, onFiles web-only; React Native core has no paste event or drop target).',
    },
    {
      kind: 'missing',
      text: 'No imperative ChatComposerInputHandle (insertToken, expandToken, insertText, getValue; handleRef web-only): the forwarded ref is InputHandle (focus, blur, isFocused), the only ref the library forwards.',
    },
    {
      kind: 'missing',
      text: 'onKeyDown is web-only: Return submits (Send key) or, with enterKeyHint="enter", inserts a line break; a hardware keyboard’s Shift+Enter newline is not distinguished.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Message field',
      props: {
        ...seed<ChatComposerInputProps>(
          'ChatComposerInput',
          CHAT_COMPOSER_INPUT_CONTRACT,
        ),
      },
      source: [
        '<ChatComposerInput',
        '  value=""',
        '  onChange={setValue}',
        '  onSubmit={() => …}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '');
        return (
          <ChatComposerInput
            {...props}
            value={value ?? ''}
            onChange={setValue}
            onSubmit={() => setValue('')}
          />
        );
      },
    },
    {
      id: 'max-rows',
      title: 'Grows to three rows, then scrolls',
      props: {maxRows: 3, placeholder: 'Describe the bug…'},
      source: [
        '<ChatComposerInput',
        '  maxRows={3}',
        '  placeholder="Describe the bug…"',
        '  value={"Line one\\nLine two\\nLine three\\nLine four"}',
        '  onChange={setValue}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          'Line one\nLine two\nLine three\nLine four',
        );
        return (
          <ChatComposerInput
            {...props}
            value={value ?? ''}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'return-inserts-newline',
      title: 'Return inserts a line break',
      description:
        'enterKeyHint="enter" shows the Return key and keeps line breaks; send with a button instead.',
      props: {enterKeyHint: 'enter', label: 'Notes'},
      render: props => <ChatComposerInput {...props} />,
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'filled',
      label: 'Filled, two lines',
      props: {
        value:
          'A draft that is long enough to wrap onto a second line inside the composer field.',
      },
    },
    {
      id: 'disabled-filled',
      label: 'Disabled with a draft',
      props: {
        isDisabled: true,
        value: 'A draft that cannot be edited right now.',
      },
    },
    {
      id: 'very-long',
      label: 'Very long draft',
      props: {
        value:
          'Can you compare the two design specs I attached, list every component that changed between them, and suggest which changes need an accessibility review before we ship? Also flag any new colours that are missing a dark-mode value, and any icons that are not in the shared registry yet.',
      },
    },
    {
      id: 'unbroken',
      label: 'Unbroken URL',
      props: {
        value:
          'https://docs.example.com/guides/accessibility/screen-readers/announcing-asynchronous-results-without-moving-focus',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {value: '请总结附件 · مرحبا بالعالم', placeholder: '输入消息…'},
    },
    {
      id: 'one-row',
      label: 'At most one row',
      example: 'max-rows',
      props: {maxRows: 1},
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'Ask anything about the files in this project, the open pull requests or the last release notes…',
      },
    },
    {
      id: 'empty-placeholder',
      label: 'No placeholder',
      props: {placeholder: ''},
    },
    {
      id: 'send-key',
      label: 'Send key',
      props: {enterKeyHint: 'send', label: 'Message'},
    },
  ],
});
