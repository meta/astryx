// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Kbd} from '../Kbd/Kbd';
import {DropdownMenuItem, type DropdownMenuItemProps} from './DropdownMenuItem';
import {DROPDOWN_MENU_ITEM_CONTRACT} from './DropdownMenuItem.contract';
import {MenuPreview} from './internal/MenuPreview';

// Rows render in MenuPreview: the open menu's box laid out in the page, with a live menu context.
export const examples = defineExamples<DropdownMenuItemProps>({
  name: 'DropdownMenuItem',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Action row',
      props: {
        ...seed<DropdownMenuItemProps>(
          'DropdownMenuItem',
          DROPDOWN_MENU_ITEM_CONTRACT,
        ),
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Actions"',
        '>',
        '  <DropdownMenuItem',
        '    label="Edit"',
        '    description="Modify this item"',
        '  />',
        '  <DropdownMenuItem label="Duplicate" icon="copy" />',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <MenuPreview title="Actions">
          <DropdownMenuItem label="Edit" {...props} />
          <DropdownMenuItem label="Duplicate" icon="copy" />
        </MenuPreview>
      ),
    },
    {
      id: 'icon-and-shortcut',
      title: 'Icon, description and a shortcut hint',
      props: {
        label: 'Copy',
        icon: 'copy',
        description: 'Copies the selection',
        endContent: <Kbd keys="mod+c" />,
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Edit"',
        '>',
        '  <DropdownMenuItem',
        '    label="Copy"',
        '    icon="copy"',
        '    description="Copies the selection"',
        '    endContent={<Kbd keys="mod+c" />}',
        '  />',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <MenuPreview title="Edit">
          <DropdownMenuItem label="Copy" {...props} />
        </MenuPreview>
      ),
    },
    {
      id: 'link',
      title: 'Destination row',
      description:
        'href opens through the app opener (LinkProvider) after onClick.',
      props: {
        label: 'Open documentation',
        icon: 'externalLink',
        href: 'https://example.com/docs',
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Help"',
        '>',
        '  <DropdownMenuItem',
        '    label="Open documentation"',
        '    icon="externalLink"',
        '    href="https://example.com/docs"',
        '  />',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <MenuPreview title="Help">
          <DropdownMenuItem label="Open documentation" {...props} />
        </MenuPreview>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'destructive',
      label: 'Destructive',
      props: {variant: 'destructive', icon: 'stop', label: 'Delete'},
    },
    {
      id: 'stays-open',
      label: 'Stays open on select',
      props: {hasCloseOnSelect: false},
    },
    {
      id: 'destructive-disabled',
      label: 'Destructive and disabled',
      props: {
        variant: 'destructive',
        icon: 'trash',
        label: 'Delete',
        isDisabled: true,
      },
    },
    {
      id: 'glyph',
      label: 'Glyph instead of an icon',
      props: {label: 'Like', glyph: '👍'},
    },
    {
      id: 'description-only',
      label: 'Description without an icon',
      props: {label: 'Duplicate', description: 'Copies settings, not members'},
    },
    {
      id: 'shortcut-disabled',
      label: 'Shortcut hint, disabled',
      example: 'icon-and-shortcut',
      props: {isDisabled: true},
    },
    {
      id: 'link-destructive',
      label: 'Destructive link',
      example: 'link',
      props: {
        label: 'Leave the workspace',
        variant: 'destructive',
        icon: 'externalLink',
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Duplicate this project into the shared design systems workspace with every automation',
        icon: 'copy',
      },
    },
    {
      id: 'long-label-description-shortcut',
      label: 'Long label, description and shortcut',
      example: 'icon-and-shortcut',
      props: {
        label:
          'Copy the selection with its formatting, comments and suggestions',
        description:
          'Pasting into another document keeps the original authors and timestamps on every comment',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label (a URL)',
      example: 'link',
      props: {
        label:
          'https://docs.example.com/projects/design-systems/guidelines/2026/final-approved',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and description',
      example: 'icon-and-shortcut',
      props: {label: '复制', description: '复制所选内容'},
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {label: 'تعديل', icon: 'create'},
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'many',
      label: '24 rows',
      render: props => (
        <MenuPreview title="Move to">
          {Array.from({length: 24}, (_, index) => (
            <DropdownMenuItem
              key={index}
              {...props}
              label={`Folder ${index + 1}`}
              icon="folder"
            />
          ))}
        </MenuPreview>
      ),
    },
  ],
});
