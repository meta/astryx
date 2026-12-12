// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  DropdownMenuRadioGroup,
  type DropdownMenuRadioGroupProps,
} from './DropdownMenuRadioGroup';
import {DROPDOWN_MENU_RADIO_GROUP_CONTRACT} from './DropdownMenuRadioGroup.contract';
import {DropdownMenuRadioItem} from './DropdownMenuRadioItem';
import {MenuPreview} from './internal/MenuPreview';

export const examples = defineExamples<DropdownMenuRadioGroupProps>({
  name: 'DropdownMenuRadioGroup',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'value cannot be undefined (the portable contract keeps string): pass "" (or a value no row has) for nothing selected yet.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Single choice',
      description: 'Controlled: a press on another option reports its value.',
      props: {
        ...seed<DropdownMenuRadioGroupProps>(
          'DropdownMenuRadioGroup',
          DROPDOWN_MENU_RADIO_GROUP_CONTRACT,
        ),
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Sort"',
        '>',
        '  <DropdownMenuRadioGroup',
        '    label="Sort by"',
        '    value="newest"',
        '    onChange={setValue}',
        '  >',
        '    <DropdownMenuRadioItem value="newest" label="Newest" />',
        '    <DropdownMenuRadioItem value="oldest" label="Oldest" />',
        '  </DropdownMenuRadioGroup>',
        '</MenuPreview>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? 'newest',
        );
        return (
          <MenuPreview title="Sort">
            <DropdownMenuRadioGroup
              label="Sort by"
              {...props}
              value={value ?? ''}
              onChange={setValue}>
              {props.children ?? [
                <DropdownMenuRadioItem
                  key="newest"
                  value="newest"
                  label="Newest"
                />,
                <DropdownMenuRadioItem
                  key="oldest"
                  value="oldest"
                  label="Oldest"
                />,
              ]}
            </DropdownMenuRadioGroup>
          </MenuPreview>
        );
      },
    },
  ],
  stories: [
    {id: 'nothing-selected', label: 'Nothing selected', props: {value: ''}},
    {
      id: 'unknown-value',
      label: 'Value no row has',
      props: {value: 'priority'},
    },
    {
      id: 'closes-on-select',
      label: 'Closes the menu on select',
      props: {hasCloseOnSelect: true},
    },
    {
      id: 'long-label',
      label: 'Long group label',
      props: {
        label:
          'Sort every conversation in the inbox by the date of its most recent message',
      },
    },
    {
      id: 'non-latin-label',
      label: 'Chinese and Arabic options',
      props: {
        label: '排序 · ترتيب',
        value: 'new',
        children: [
          <DropdownMenuRadioItem key="new" value="new" label="最新" />,
          <DropdownMenuRadioItem key="old" value="old" label="الأقدم" />,
        ],
      },
    },
    {
      id: 'long-options',
      label: 'Long options with descriptions',
      props: {
        value: 'activity',
        children: [
          <DropdownMenuRadioItem
            key="activity"
            value="activity"
            label="Most recent activity, including comments and reactions"
            description="Conversations with new replies move to the top"
          />,
          <DropdownMenuRadioItem
            key="created"
            value="created"
            label="Date the conversation was created"
            description="The oldest conversations stay at the bottom, even when someone replies"
          />,
        ],
      },
    },
    {
      id: 'disabled-option',
      label: 'A disabled option',
      props: {
        value: 'newest',
        children: [
          <DropdownMenuRadioItem key="newest" value="newest" label="Newest" />,
          <DropdownMenuRadioItem key="oldest" value="oldest" label="Oldest" />,
          <DropdownMenuRadioItem
            key="priority"
            value="priority"
            label="Priority"
            isDisabled
          />,
        ],
      },
    },
    {
      id: 'single-option',
      label: 'One option',
      props: {
        value: 'newest',
        children: <DropdownMenuRadioItem value="newest" label="Newest" />,
      },
    },
    {
      id: 'many-options',
      label: '20 options',
      props: {
        value: 'zone-5',
        children: Array.from({length: 20}, (_, index) => (
          <DropdownMenuRadioItem
            key={index}
            value={`zone-${index + 1}`}
            label={`Time zone ${index + 1}`}
          />
        )),
      },
    },
  ],
});
