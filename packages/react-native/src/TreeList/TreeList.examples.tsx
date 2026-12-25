// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {TreeList, type TreeListProps} from './TreeList';
import {TREE_LIST_CONTRACT, type TreeListItemData} from './TreeList.contract';
import {TreeFrame} from './internal/samples';

/** A branch `level` deep with every level expanded, down to level 8. */
function deep(level: number): TreeListItemData {
  return {
    id: `level-${level}`,
    label: level === 8 ? 'notes.md' : `level ${level}`,
    ...(level < 8 ? {isExpanded: true, children: [deep(level + 1)]} : null),
  };
}

const THIRTY: ReadonlyArray<TreeListItemData> = Array.from(
  {length: 30},
  (_, index) => ({
    id: `image-${index + 1}`,
    label: `image-${String(index + 1).padStart(2, '0')}.png`,
  }),
);

export const examples = defineExamples<TreeListProps>({
  name: 'TreeList',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'animatedLayout is web-only (no portable AnimatedLayout handle): expanding and collapsing replace the rows at once, without a glide',
    },
    {
      kind: 'platform',
      text: 'nesting level and position in the set are not announced: React Native has no aria-level or aria-posinset for rows',
    },
    {
      kind: 'missing',
      text: 'no hardware-keyboard tree navigation (arrow keys to move between rows, expand and collapse)',
    },
    {
      kind: 'missing',
      text: 'a row has no action beyond expanding or collapsing a parent: the doc names no row action and core’s source is not vendored',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['density', 'variant'],
  examples: [
    {
      id: 'default',
      title: 'Tree list',
      props: {...seed<TreeListProps>('TreeList', TREE_LIST_CONTRACT)},
      render: props => (
        <TreeFrame>
          <TreeList
            {...props}
            items={
              props.items ?? [
                {
                  id: '1',
                  label: 'Documents',
                  children: [{id: '1a', label: 'Report.pdf'}],
                },
                {id: '2', label: 'README.md'},
              ]
            }
          />
        </TreeFrame>
      ),
    },
    {
      id: 'expanded',
      title: 'Pre-expanded branches with guides',
      description:
        'isExpanded opens a branch at first render; guides connect each level.',
      props: {
        header: <Heading level={4}>Project</Heading>,
        items: [
          {
            id: 'src',
            label: 'src',
            isExpanded: true,
            children: [
              {
                id: 'components',
                label: 'components',
                isExpanded: true,
                children: [
                  {id: 'button', label: 'Button.tsx'},
                  {id: 'list', label: 'List.tsx'},
                ],
              },
              {id: 'index', label: 'index.ts'},
            ],
          },
          {
            id: 'docs',
            label: 'docs',
            children: [{id: 'guide', label: 'guide.md'}],
          },
          {id: 'readme', label: 'README.md'},
        ],
      },
      source: [
        '<TreeList',
        '  header={<Heading level={4}>Project</Heading>}',
        '  items={items}',
        '/>',
      ].join('\n'),
      render: props => (
        <TreeFrame>
          <TreeList {...props} items={props.items ?? []} />
        </TreeFrame>
      ),
    },
    {
      id: 'rich-rows',
      title: 'Descriptions, content and states',
      description:
        'Rows carry a description, start and end content; one is selected and one is disabled.',
      props: {
        items: [
          {
            id: 'inbox',
            label: 'Inbox',
            description: 'Team mail',
            isExpanded: true,
            startContent: <Icon icon="info" size="sm" color="secondary" />,
            endContent: <Badge label="4" variant="info" />,
            children: [
              {
                id: 'today',
                label: 'Today',
                isSelected: true,
                endContent: (
                  <Text type="supporting" color="secondary">
                    2
                  </Text>
                ),
              },
              {id: 'older', label: 'Older', isDisabled: true},
            ],
          },
          {
            id: 'archive',
            label: 'Archive',
            isDisabled: true,
            children: [{id: '2024', label: '2024'}],
          },
        ],
      },
      source: ['<TreeList', '  items={items}', '/>'].join('\n'),
      render: props => <TreeList {...props} items={props.items ?? []} />,
    },
  ],
  stories: [
    {id: 'empty', label: 'No rows', example: 'expanded', props: {items: []}},
    {
      id: 'single-row',
      label: 'A single row',
      example: 'expanded',
      props: {items: [{id: 'readme', label: 'README.md'}]},
    },
    {
      id: 'collapsed',
      label: 'Every branch collapsed',
      example: 'expanded',
      props: {
        items: [
          {
            id: 'src',
            label: 'src',
            children: [{id: 'index', label: 'index.ts'}],
          },
          {
            id: 'docs',
            label: 'docs',
            children: [{id: 'guide', label: 'guide.md'}],
          },
        ],
      },
    },
    {
      id: 'deep',
      label: 'Eight levels deep',
      example: 'expanded',
      props: {items: [deep(1)]},
    },
    {
      id: 'deep-no-guides',
      label: 'Eight levels deep, no guides',
      example: 'expanded',
      props: {items: [deep(1)], variant: 'noGuides'},
    },
    {
      id: 'many-rows',
      label: 'Thirty files in one folder',
      example: 'expanded',
      props: {
        items: [
          {id: 'assets', label: 'assets', isExpanded: true, children: THIRTY},
        ],
      },
    },
    {
      id: 'many-rows-compact',
      label: 'Thirty files, compact',
      example: 'expanded',
      props: {
        density: 'compact',
        items: [
          {id: 'assets', label: 'assets', isExpanded: true, children: THIRTY},
        ],
      },
    },
    {
      id: 'long-text',
      label: 'Long labels and descriptions',
      example: 'expanded',
      props: {
        items: [
          {
            id: 'quarterly',
            label:
              'Quarterly planning documents for the design systems and accessibility teams',
            description:
              'Shared with every member of the organization, including contractors and vendors',
            isExpanded: true,
            children: [
              {
                id: 'notes',
                label:
                  'Notes from the review meeting with the leadership team on accessibility priorities.md',
              },
            ],
          },
        ],
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken file name',
      example: 'expanded',
      props: {
        items: [
          {
            id: 'long',
            label:
              'very-long-generated-file-name-without-any-spaces-at-all-0123456789abcdef.tsx',
          },
        ],
      },
    },
    {
      id: 'long-header',
      label: 'Long header',
      props: {
        header: (
          <Heading level={4}>
            Files shared with the design systems team in the last thirty days
          </Heading>
        ),
      },
    },
    {
      id: 'chinese',
      label: 'Chinese',
      example: 'expanded',
      props: {
        header: <Heading level={4}>项目</Heading>,
        items: [
          {
            id: 'docs',
            label: '文档',
            isExpanded: true,
            children: [
              {id: 'guide', label: '使用指南.md'},
              {id: 'faq', label: '常见问题.md'},
            ],
          },
        ],
      },
    },
    {
      id: 'arabic',
      label: 'Arabic',
      example: 'expanded',
      props: {
        header: <Heading level={4}>المشروع</Heading>,
        items: [
          {
            id: 'docs',
            label: 'المستندات',
            isExpanded: true,
            children: [
              {id: 'guide', label: 'مرحبا بالعالم.md'},
              {id: 'faq', label: 'الأسئلة الشائعة.md'},
            ],
          },
        ],
      },
    },
    {
      id: 'all-disabled',
      label: 'Every row disabled',
      example: 'expanded',
      props: {
        items: [
          {
            id: 'src',
            label: 'src',
            isDisabled: true,
            isExpanded: true,
            children: [{id: 'index', label: 'index.ts', isDisabled: true}],
          },
          {id: 'readme', label: 'README.md', isDisabled: true},
        ],
      },
    },
    {
      id: 'selected-parent',
      label: 'Selected branch',
      example: 'expanded',
      props: {
        items: [
          {
            id: 'src',
            label: 'src',
            isSelected: true,
            isExpanded: true,
            children: [{id: 'index', label: 'index.ts'}],
          },
          {id: 'readme', label: 'README.md'},
        ],
      },
    },
    {
      id: 'rich-long',
      label: 'Start and end content with long text',
      example: 'rich-rows',
      props: {
        items: [
          {
            id: 'inbox',
            label:
              'Messages from customers waiting for a reply from the support team',
            description: 'Sorted by the time the customer last wrote',
            startContent: <Icon icon="info" size="sm" color="secondary" />,
            endContent: <Badge label="9,999+" variant="info" />,
          },
        ],
      },
    },
  ],
});
