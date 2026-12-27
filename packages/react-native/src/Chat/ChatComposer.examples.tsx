// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {IconButton} from '../IconButton/IconButton';
import {ProgressBar} from '../ProgressBar/ProgressBar';
import {Button} from '../Button/Button';
import type {InputHandle} from '../contract/base';
import type {ExampleState} from '../examples/types';
import {Token} from '../Token/Token';
import {VStack} from '../VStack/VStack';
import {ChatComposer, type ChatComposerProps} from './ChatComposer';
import {CHAT_COMPOSER_CONTRACT} from './ChatComposer.contract';
import {ChatComposerDrawer} from './ChatComposerDrawer';
import {ChatComposerInput} from './ChatComposerInput';
import {ChatDictationButton} from './ChatDictationButton';

/** The + outside the body (Messages): a glass circle, named, with a hint; it stays at least the 44 pt touch target. */
const ADD_BUTTON = (
  <IconButton
    icon="plus"
    label="Add attachment"
    accessibilityHint="Opens photos and files to attach"
    surface="glass"
    variant="secondary"
    onClick={() => undefined}
  />
);

/** A Reply button focuses the composer from code (its ref), as a sheet that opens with the keyboard up would. */
function FocusFromCode(props: Partial<ChatComposerProps>): React.JSX.Element {
  const composer = React.useRef<InputHandle>(null);
  return (
    <VStack gap={2}>
      <Button
        label="Reply"
        variant="secondary"
        onClick={() => composer.current?.focus()}
      />
      <ChatComposer {...props} ref={composer} onSubmit={() => undefined} />
    </VStack>
  );
}

function Streaming(props: Partial<ChatComposerProps>): React.JSX.Element {
  const [isStopShown, setStop] = React.useState(props.isStopShown ?? false);
  return (
    <ChatComposer
      {...props}
      isStopShown={isStopShown}
      onSubmit={() => setStop(true)}
      onStop={() => setStop(false)}
    />
  );
}

/** The streaming composer with its draft in the example state, for stories that start from a draft. */
const drafting = (
  props: Partial<ChatComposerProps>,
  state: ExampleState<ChatComposerProps>,
): React.JSX.Element => {
  const [value, setValue] = state.useValue('value', '');
  return <Streaming {...props} value={value ?? ''} onChange={setValue} />;
};

export const examples = defineExamples<ChatComposerProps>({
  name: 'ChatComposer',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'No keyboard-only focus ring: React Native does not tell keyboard focus from touch focus, so the body raises (shadow.med) on any focus of the field and draws no ring.',
    },
    {
      kind: 'missing',
      text: 'The default input is ChatComposerInput and carries its gaps (no trigger menus, inline tokens, history recall or file intake).',
    },
    {
      kind: 'missing',
      text: 'The ref is a focus, blur and isFocused on the composer’s input (core’s ref is the body element). No hasAutoFocus of its own and no keyboard-avoiding region: a sheet still moves its own content above the keyboard.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['density', 'elevation'],
  examples: [
    {
      id: 'default',
      title: 'Composer with send and stop',
      description:
        'Type and send: the send button switches to stop until stopped (a stand-in for a streaming reply).',
      props: {
        ...seed<ChatComposerProps>('ChatComposer', CHAT_COMPOSER_CONTRACT),
      },
      source: [
        '<ChatComposer',
        '  isStopShown={false}',
        '  onSubmit={() => …}',
        '  onStop={() => …}',
        '/>',
      ].join('\n'),
      render: props => <Streaming {...props} />,
    },
    {
      id: 'full',
      title: 'Drawer, header, footer and send actions',
      description:
        'Attachments in a collapsible drawer, header actions and context usage, a model choice in the footer and the dictation button beside send.',
      props: {placeholder: 'Ask about the attached files…'},
      source: [
        '<ChatComposer',
        '  placeholder="Ask about the attached files…"',
        '  value=""',
        '  onChange={setValue}',
        '  onSubmit={() => …}',
        '  drawer={',
        '    <ChatComposerDrawer count={2} label="Attachments">',
        '      <Token label="design-spec.pdf" onRemove={() => …} />',
        '      <Token label="screenshot.png" onRemove={() => …} />',
        '    </ChatComposerDrawer>',
        '  }',
        '  headerActions={',
        '    <IconButton',
        '      label="Attach a file"',
        '      icon="upload"',
        '      variant="ghost"',
        '    />',
        '  }',
        '  headerContext={<ProgressBar label="Context used" value={40} isLabelHidden />}',
        '  footerActions={<Button label="Model: Balanced" variant="ghost" />}',
        '  sendActions={',
        '    <ChatDictationButton',
        '      isHiddenWhenUnsupported={false}',
        '      size="sm"',
        '    />',
        '  }',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '');
        return (
          <ChatComposer
            {...props}
            value={value ?? ''}
            onChange={setValue}
            onSubmit={() => setValue('')}
            drawer={
              <ChatComposerDrawer count={2} label="Attachments">
                <Token label="design-spec.pdf" onRemove={() => undefined} />
                <Token label="screenshot.png" onRemove={() => undefined} />
              </ChatComposerDrawer>
            }
            headerActions={
              <IconButton label="Attach a file" icon="upload" variant="ghost" />
            }
            headerContext={
              <ProgressBar label="Context used" value={40} isLabelHidden />
            }
            footerActions={<Button label="Model: Balanced" variant="ghost" />}
            sendActions={
              <ChatDictationButton isHiddenWhenUnsupported={false} size="sm" />
            }
          />
        );
      },
    },
    {
      id: 'custom-input',
      title: 'A customised input in the input slot',
      description:
        'ChatComposerInput with its own props joins the composer’s draft and submit through context.',
      props: {},
      source: [
        '<ChatComposer',
        '  onSubmit={() => …}',
        '  input={<ChatComposerInput maxRows={3} label="Reply" />}',
        '/>',
      ].join('\n'),
      render: props => (
        <ChatComposer
          onSubmit={() => undefined}
          {...props}
          input={<ChatComposerInput maxRows={3} label="Reply" />}
        />
      ),
    },
    {
      id: 'focus-from-code',
      title: 'Focus from code',
      description:
        'The ref is the input’s handle: the Reply button calls composer.current?.focus() (as a sheet that just opened would) and the keyboard comes up.',
      props: {placeholder: 'Write a comment…'},
      source: [
        '<VStack gap={2}>',
        '  <Button',
        '    label="Reply"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <ChatComposer',
        '    placeholder="Write a comment…"',
        '    ref={composer}',
        '    onSubmit={() => …}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => <FocusFromCode {...props} />,
    },
  ],
  stories: [
    {id: 'stop', label: 'Stop button shown', props: {isStopShown: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'status',
      label: 'Error message',
      props: {
        status: {
          type: 'error',
          message: 'The message could not be sent. Try again.',
        },
      },
    },
    {
      id: 'status-top',
      label: 'Warning above the field',
      props: {
        status: {type: 'warning', message: 'You are near the context limit.'},
        statusPosition: 'top',
      },
    },
    {
      id: 'status-no-message',
      label: 'Error with no message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'long-status',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'The message could not be sent because the connection dropped while the attachments were uploading. Check your network and try again.',
        },
      },
    },
    {
      id: 'disabled-with-status',
      label: 'Disabled with a warning',
      props: {
        isDisabled: true,
        value: 'Can you summarize the attached files?',
        status: {type: 'warning', message: 'You have reached the daily limit.'},
      },
      render: drafting,
    },
    {
      id: 'long-draft',
      label: 'Long draft',
      props: {
        value:
          'Can you compare the two design specs I attached, list every component that changed between them, and suggest which changes need an accessibility review before we ship the next release to everyone?',
      },
      render: drafting,
    },
    {
      id: 'multi-line-draft',
      label: 'Draft of many lines',
      props: {
        value:
          'Agenda:\n1. Launch date\n2. Open bugs\n3. Accessibility review\n4. Docs\n5. Rollout plan\n6. Questions',
      },
      render: drafting,
    },
    {
      id: 'unbroken-draft',
      label: 'Unbroken URL in the draft',
      props: {
        value:
          'https://docs.example.com/guides/accessibility/screen-readers/announcing-asynchronous-results-without-moving-focus',
      },
      render: drafting,
    },
    {
      id: 'non-latin-draft',
      label: 'Chinese and Arabic draft',
      props: {value: '请总结附件 · مرحبا بالعالم', placeholder: '输入消息…'},
      render: drafting,
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        value: '',
        placeholder:
          'Ask anything about the files in this project, the open pull requests or the last release notes…',
      },
      render: drafting,
    },
    {
      id: 'stop-with-draft',
      label: 'Stop button with a draft',
      props: {isStopShown: true, value: 'And then add the tests'},
      render: drafting,
    },
    {
      id: 'full-disabled',
      label: 'Everything, disabled',
      example: 'full',
      props: {isDisabled: true},
    },
    {
      id: 'full-error',
      label: 'Everything, with an error',
      example: 'full',
      props: {
        status: {type: 'error', message: 'Upload failed for screenshot.png.'},
        statusPosition: 'top',
      },
    },
    {
      id: 'leading-stacked',
      label: 'Leading accessory beside the stacked body',
      render: props => (
        <ChatComposer
          {...props}
          leadingAccessory={ADD_BUTTON}
          onSubmit={() => undefined}
        />
      ),
    },
    {
      id: 'many-attachments',
      label: 'Twenty attachments',
      render: props => (
        <ChatComposer
          {...props}
          onSubmit={() => undefined}
          drawer={
            <ChatComposerDrawer count={20} label="Attachments">
              {Array.from({length: 20}, (_, index) => (
                <Token
                  key={index}
                  label={`screenshot-${index + 1}.png`}
                  onRemove={() => undefined}
                />
              ))}
            </ChatComposerDrawer>
          }
        />
      ),
    },
  ],
});
