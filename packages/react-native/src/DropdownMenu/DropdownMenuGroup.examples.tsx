// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  DropdownMenuGroup,
  type DropdownMenuGroupProps,
} from './DropdownMenuGroup';
import {DROPDOWN_MENU_GROUP_CONTRACT} from './DropdownMenuGroup.contract';
import {DropdownMenuItem} from './DropdownMenuItem';
import {MenuPreview} from './internal/MenuPreview';

export const examples = defineExamples<DropdownMenuGroupProps>({
  name: 'DropdownMenuGroup',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Titled group',
      props: {
        ...seed<DropdownMenuGroupProps>(
          'DropdownMenuGroup',
          DROPDOWN_MENU_GROUP_CONTRACT,
        ),
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="History"',
        '>',
        '  <DropdownMenuGroup title="Version history">',
        '    <DropdownMenuItem label="Restore this version" />',
        '    <DropdownMenuItem label="Compare with current" />',
        '  </DropdownMenuGroup>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <MenuPreview title="History">
          <DropdownMenuGroup {...props}>
            {props.children ?? [
              <DropdownMenuItem key="restore" label="Restore this version" />,
              <DropdownMenuItem key="compare" label="Compare with current" />,
            ]}
          </DropdownMenuGroup>
        </MenuPreview>
      ),
    },
  ],
  stories: [
    {id: 'untitled', label: 'Untitled', props: {title: ''}},
    {
      id: 'long-title',
      label: 'Long title',
      props: {
        title:
          'Versions saved automatically in the last thirty days, newest first',
      },
    },
    {
      id: 'unbroken-title',
      label: 'Unbroken title',
      props: {title: 'automatically_saved_versions_last_thirty_days'},
    },
    {id: 'chinese-title', label: 'Chinese title', props: {title: '历史版本'}},
    {id: 'arabic-title', label: 'Arabic title', props: {title: 'السجل'}},
    {
      id: 'single-row',
      label: 'One row',
      props: {children: <DropdownMenuItem label="Restore this version" />},
    },
    {id: 'empty', label: 'No rows', props: {children: <React.Fragment />}},
    {
      id: 'reaction-row',
      label: 'Row layout with glyphs',
      props: {
        title: 'React',
        layout: 'row',
        children: [
          <DropdownMenuItem key="like" label="Like" glyph="👍" />,
          <DropdownMenuItem key="love" label="Love" glyph="❤️" />,
          <DropdownMenuItem key="laugh" label="Laugh" glyph="😆" />,
          <DropdownMenuItem key="wow" label="Wow" glyph="😮" />,
        ],
      },
    },
    {
      id: 'icon-row',
      label: 'Row layout with icons',
      props: {
        title: '',
        layout: 'row',
        children: [
          <DropdownMenuItem key="copy" label="Copy" icon="copy" />,
          <DropdownMenuItem key="share" label="Share" icon="share" />,
          <DropdownMenuItem key="pin" label="Pin" icon="pin" />,
          <DropdownMenuItem
            key="delete"
            label="Delete"
            icon="trash"
            variant="destructive"
          />,
        ],
      },
    },
    {
      id: 'crowded-row',
      label: 'Row layout with 10 items',
      props: {
        title: 'React',
        layout: 'row',
        children: [
          '👍',
          '❤️',
          '😆',
          '😮',
          '😢',
          '😡',
          '🎉',
          '🙏',
          '🔥',
          '👀',
        ].map(glyph => (
          <DropdownMenuItem
            key={glyph}
            label={`React with ${glyph}`}
            glyph={glyph}
          />
        )),
      },
    },
    {
      id: 'many-rows',
      label: '20 rows',
      props: {
        children: Array.from({length: 20}, (_, index) => (
          <DropdownMenuItem key={index} label={`Version ${20 - index}`} />
        )),
      },
    },
    {
      id: 'mixed-rows',
      label: 'Disabled and destructive rows',
      props: {
        children: [
          <DropdownMenuItem
            key="restore"
            label="Restore this version"
            icon="arrowUp"
          />,
          <DropdownMenuItem
            key="compare"
            label="Compare with current"
            isDisabled
          />,
          <DropdownMenuItem
            key="delete"
            label="Delete this version"
            variant="destructive"
            icon="trash"
          />,
        ],
      },
    },
  ],
});
