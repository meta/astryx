// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  DropdownMenuDivider,
  type DropdownMenuDividerProps,
} from './DropdownMenuDivider';
import {DROPDOWN_MENU_DIVIDER_CONTRACT} from './DropdownMenuDivider.contract';
import {DropdownMenuGroup} from './DropdownMenuGroup';
import {DropdownMenuItem} from './DropdownMenuItem';
import {MenuPreview} from './internal/MenuPreview';

export const examples = defineExamples<DropdownMenuDividerProps>({
  name: 'DropdownMenuDivider',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'Not announced as a separator: React Native has no separator role, so the rule is hidden from screen readers (core: role separator, never an arrow-key stop).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Between two groups of rows',
      props: {
        ...seed<DropdownMenuDividerProps>(
          'DropdownMenuDivider',
          DROPDOWN_MENU_DIVIDER_CONTRACT,
        ),
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="File"',
        '>',
        '  <DropdownMenuItem label="Rename" />',
        '  <DropdownMenuDivider />',
        '  <DropdownMenuItem label="Delete" variant="destructive" />',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <MenuPreview title="File">
          <DropdownMenuItem label="Rename" />
          <DropdownMenuDivider {...props} />
          <DropdownMenuItem label="Delete" variant="destructive" />
        </MenuPreview>
      ),
    },
  ],
  stories: [
    {
      id: 'between-sections',
      label: 'Between titled groups',
      render: props => (
        <MenuPreview title="Edit">
          <DropdownMenuGroup title="Clipboard">
            <DropdownMenuItem label="Cut" />
            <DropdownMenuItem label="Copy" />
          </DropdownMenuGroup>
          <DropdownMenuDivider {...props} />
          <DropdownMenuGroup title="Arrange">
            <DropdownMenuItem label="Bring to front" />
          </DropdownMenuGroup>
        </MenuPreview>
      ),
    },
    {
      id: 'consecutive',
      label: 'Two dividers in a row',
      render: props => (
        <MenuPreview title="File">
          <DropdownMenuItem label="Rename" />
          <DropdownMenuDivider {...props} />
          <DropdownMenuDivider {...props} />
          <DropdownMenuItem label="Delete" variant="destructive" />
        </MenuPreview>
      ),
    },
    {
      id: 'leading-trailing',
      label: 'First and last child',
      render: props => (
        <MenuPreview title="File">
          <DropdownMenuDivider {...props} />
          <DropdownMenuItem label="Rename" />
          <DropdownMenuDivider {...props} />
        </MenuPreview>
      ),
    },
    {
      id: 'alone',
      label: 'Only a divider',
      render: props => (
        <MenuPreview title="File">
          <DropdownMenuDivider {...props} />
        </MenuPreview>
      ),
    },
    {
      id: 'many',
      label: '10 rows split by dividers',
      render: props => (
        <MenuPreview title="Folders">
          {Array.from({length: 10}, (_, index) => (
            <React.Fragment key={index}>
              {index > 0 ? <DropdownMenuDivider {...props} /> : null}
              <DropdownMenuItem label={`Folder ${index + 1}`} />
            </React.Fragment>
          ))}
        </MenuPreview>
      ),
    },
  ],
});
