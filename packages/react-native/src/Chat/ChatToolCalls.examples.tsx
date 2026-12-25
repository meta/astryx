// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {CodeBlock} from '../CodeBlock/CodeBlock';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ChatToolCalls, type ChatToolCallsProps} from './ChatToolCalls';
import {CHAT_TOOL_CALLS_CONTRACT} from './ChatToolCalls.contract';

export const examples = defineExamples<ChatToolCallsProps>({
  name: 'ChatToolCalls',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Call items carry only their portable fields: node (a node descriptor), stats (a free-form record) and data (caller data) are not offered.',
    },
    {
      kind: 'missing',
      text: 'No enter/exit animation for rows added while streaming; rows keep their identity (key or index) so finished calls are not re-mounted.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Two calls, grouped',
      props: {
        ...seed<ChatToolCallsProps>('ChatToolCalls', CHAT_TOOL_CALLS_CONTRACT),
      },
      render: (props, state) => {
        const [isExpanded, setExpanded] = state.useValue('isExpanded', false);
        return (
          <ChatToolCalls
            calls={props.calls ?? []}
            {...props}
            isExpanded={isExpanded ?? false}
            onExpandedChange={setExpanded}
          />
        );
      },
    },
    {
      id: 'single',
      title: 'A single call renders inline',
      props: {
        calls: [
          {
            name: 'read_file',
            status: 'complete',
            target: 'src/Button.tsx',
            duration: '120ms',
          },
        ],
      },
      render: props => <ChatToolCalls calls={props.calls ?? []} />,
    },
    {
      id: 'statuses',
      title: 'Every status, with a result and an error',
      description:
        'Running draws a spinner; an error shows its message; resultDetail opens behind a Details disclosure.',
      props: {defaultIsExpanded: true, label: 'Checked the build'},
      render: props => (
        <ChatToolCalls
          {...props}
          calls={[
            {
              key: 'a',
              name: 'edit_file',
              status: 'complete',
              target: 'src/theme.ts',
              duration: '80ms',
              additions: 12,
              deletions: 3,
              resultDetail: (
                <CodeBlock
                  isDiff
                  code={'- const radius = 4;\n+ const radius = 8;'}
                />
              ),
            },
            {
              key: 'b',
              name: 'run_tests',
              status: 'error',
              target: 'npm test',
              duration: '4.2s',
              errorMessage: '2 tests failed',
            },
            {key: 'c', name: 'search', status: 'running', target: 'useTheme'},
            {key: 'd', name: 'deploy', status: 'pending'},
          ]}
        />
      ),
    },
  ],
  stories: [
    {id: 'expanded', label: 'Expanded', props: {isExpanded: true}},
    {
      id: 'single-running',
      label: 'One call, running',
      example: 'single',
      props: {calls: [{name: 'search', status: 'running', target: 'useTheme'}]},
    },
    {
      id: 'single-pending',
      label: 'One call, pending',
      example: 'single',
      props: {calls: [{name: 'deploy', status: 'pending'}]},
    },
    {
      id: 'single-error',
      label: 'One call, error',
      example: 'single',
      props: {
        calls: [
          {
            name: 'run_tests',
            status: 'error',
            target: 'npm test',
            duration: '4.2s',
            errorMessage: '2 tests failed',
          },
        ],
      },
    },
    {
      id: 'single-name-only',
      label: 'One call, name only',
      example: 'single',
      props: {calls: [{name: 'think'}]},
    },
    {
      id: 'long-target',
      label: 'Long target path',
      example: 'single',
      props: {
        calls: [
          {
            name: 'read_file',
            status: 'complete',
            target:
              'packages/react-native/src/Chat/internal/ChatMessageListVirtualizedScrollContainerWithInvertedFlatList.tsx',
            duration: '120ms',
          },
        ],
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      example: 'single',
      props: {
        calls: [
          {
            name: 'run_tests',
            status: 'error',
            target: 'npm test -- --runInBand',
            duration: '1m 12s',
            errorMessage:
              '14 tests failed in 3 suites: ChatMessageList renders the newest row, ChatComposer keeps focus after send, and Markdown fades in new blocks.',
          },
        ],
      },
    },
    {
      id: 'long-name',
      label: 'Long tool name',
      example: 'single',
      props: {
        calls: [
          {
            name: 'search_the_entire_workspace_for_matching_symbols_and_references',
            status: 'complete',
            duration: '2.4s',
          },
        ],
      },
    },
    {
      id: 'zero-changes',
      label: 'Zero additions and deletions',
      example: 'single',
      props: {
        calls: [
          {
            name: 'edit_file',
            status: 'complete',
            target: 'src/theme.ts',
            additions: 0,
            deletions: 0,
          },
        ],
      },
    },
    {
      id: 'large-changes',
      label: 'Large change counts',
      example: 'single',
      props: {
        calls: [
          {
            name: 'apply_patch',
            status: 'complete',
            target: 'src/',
            duration: '9.8s',
            additions: 128450,
            deletions: 97311,
          },
        ],
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic targets',
      example: 'single',
      props: {
        calls: [
          {
            name: 'read_file',
            status: 'complete',
            target: '文档/季度报告.md',
            duration: '80ms',
          },
          {name: 'search', status: 'complete', target: 'تقرير الإيرادات'},
        ],
      },
    },
    {
      id: 'many-calls',
      label: 'Twenty-five calls, expanded',
      props: {
        isExpanded: true,
        calls: Array.from({length: 25}, (_, i) => ({
          key: `c${i}`,
          name:
            i % 3 === 0 ? 'read_file' : i % 3 === 1 ? 'search' : 'edit_file',
          status: i === 24 ? ('running' as const) : ('complete' as const),
          target: `src/module-${i + 1}.ts`,
          duration: `${(i + 1) * 40}ms`,
        })),
      },
    },
    {
      id: 'long-label',
      label: 'Long group label, expanded',
      props: {
        isExpanded: true,
        label:
          'Read the failing tests, searched the theme lookup and checked every caller before changing anything',
      },
    },
    {
      id: 'empty-label',
      label: 'Empty label (count shown)',
      props: {isExpanded: true, label: ''},
    },
    {
      id: 'statuses-collapsed',
      label: 'Every status, collapsed',
      example: 'statuses',
      props: {defaultIsExpanded: false},
    },
  ],
});
