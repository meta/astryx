// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Kbd} from '../Kbd/Kbd';
import {
  DropdownMenuCheckboxItem,
  type DropdownMenuCheckboxItemProps,
} from './DropdownMenuCheckboxItem';
import {DROPDOWN_MENU_CHECKBOX_ITEM_CONTRACT} from './DropdownMenuCheckboxItem.contract';
import {MenuPreview} from './internal/MenuPreview';

export const examples = defineExamples<DropdownMenuCheckboxItemProps>({
  name: 'DropdownMenuCheckboxItem',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Toggle an option',
      description:
        'Controlled: a press reports the next state; the menu stays open.',
      props: {
        ...seed<DropdownMenuCheckboxItemProps>(
          'DropdownMenuCheckboxItem',
          DROPDOWN_MENU_CHECKBOX_ITEM_CONTRACT,
        ),
        label: 'Show grid lines',
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="View"',
        '>',
        '  <DropdownMenuCheckboxItem',
        '    label="Show grid lines"',
        '    value={false}',
        '    onChange={setValue}',
        '  />',
        '</MenuPreview>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', false);
        return (
          <MenuPreview title="View">
            <DropdownMenuCheckboxItem
              {...props}
              value={value ?? false}
              onChange={setValue}
            />
          </MenuPreview>
        );
      },
    },
    {
      id: 'with-description',
      title: 'Icon and description',
      props: {
        label: 'Hidden files',
        icon: 'eyeSlash',
        description: 'Includes dot files',
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="View"',
        '>',
        '  <DropdownMenuCheckboxItem',
        '    label="Hidden files"',
        '    icon="eyeSlash"',
        '    description="Includes dot files"',
        '    value',
        '    onChange={setValue}',
        '  />',
        '</MenuPreview>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', true);
        return (
          <MenuPreview title="View">
            <DropdownMenuCheckboxItem
              {...props}
              value={value ?? false}
              onChange={setValue}
            />
          </MenuPreview>
        );
      },
    },
  ],
  stories: [
    {id: 'checked', label: 'Checked', props: {value: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-checked',
      label: 'Disabled and checked',
      props: {isDisabled: true, value: true},
    },
    {id: 'icon', label: 'With an icon', props: {icon: 'grid'}},
    {
      id: 'description-checked',
      label: 'Description, checked',
      example: 'with-description',
      props: {value: true},
    },
    {
      id: 'description-disabled',
      label: 'Description, disabled',
      example: 'with-description',
      props: {isDisabled: true},
    },
    {
      id: 'end-content',
      label: 'End content',
      props: {endContent: <Kbd keys="mod+g" />},
    },
    {
      id: 'closes-on-select',
      label: 'Closes the menu on select',
      props: {hasCloseOnSelect: true},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Show hidden files and folders, including system files that start with a dot',
      },
    },
    {
      id: 'long-label-description',
      label: 'Long label and description, checked',
      example: 'with-description',
      props: {
        value: true,
        label:
          'Show hidden files and folders, including system files that start with a dot',
        description:
          'Dot files hold settings for apps and tools; changing them can break how those apps start',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {label: 'show_hidden_system_files_and_folders_in_every_directory'},
    },
    {id: 'chinese', label: 'Chinese label', props: {label: '显示网格线'}},
    {
      id: 'arabic',
      label: 'Arabic label and description',
      example: 'with-description',
      props: {label: 'الملفات المخفية', description: 'يشمل ملفات النظام'},
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'many',
      label: '20 checkbox rows',
      render: props => (
        <MenuPreview title="Columns">
          {Array.from({length: 20}, (_, index) => (
            <DropdownMenuCheckboxItem
              key={index}
              {...props}
              label={`Column ${index + 1}`}
              value={index % 3 === 0}
              onChange={() => undefined}
            />
          ))}
        </MenuPreview>
      ),
    },
  ],
});
