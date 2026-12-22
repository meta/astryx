// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {DropdownMenuItem} from './DropdownMenuItem';
import {
  DropdownMenuSubMenu,
  type DropdownMenuSubMenuProps,
} from './DropdownMenuSubMenu';
import {DROPDOWN_MENU_SUB_MENU_CONTRACT} from './DropdownMenuSubMenu.contract';
import {MenuPreview} from './internal/MenuPreview';

const FOLDERS = [
  <DropdownMenuItem key="design" label="Design" />,
  <DropdownMenuItem key="engineering" label="Engineering" />,
  <DropdownMenuItem key="archive" label="Archive" />,
];

export const examples = defineExamples<DropdownMenuSubMenuProps>({
  name: 'DropdownMenuSubMenu',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'menuWidth is web-only (a number or CSS-length union): a flyout is at least 160 dp wide and grows with its rows.',
    },
    {
      kind: 'missing',
      text: 'presentation="adaptive" always drills in: a React Native menu is opened by touch, and a mouse or trackpad pointer is not told apart.',
    },
    {
      kind: 'missing',
      text: 'presentation="flyout" flies out only from an anchored menu inside a LayerProvider; inside a bottom sheet (as core) or without a LayerProvider it drills in. A flyout is not re-placed when an ancestor scrolls.',
    },
    {
      kind: 'platform',
      text: 'menuDataTestId is web-only: the sub-menu’s own role="menu" view takes `<id>-menu` from the base id instead.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Drill into a sub-menu',
      description: 'A press shows its rows in the same box, led by a Back row.',
      props: {
        ...seed<DropdownMenuSubMenuProps>(
          'DropdownMenuSubMenu',
          DROPDOWN_MENU_SUB_MENU_CONTRACT,
        ),
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Actions"',
        '>',
        '  <DropdownMenuItem label="Rename" />',
        '  <DropdownMenuSubMenu label="Move to">',
        '    <DropdownMenuItem label="Design" />',
        '    <DropdownMenuItem label="Engineering" />',
        '    <DropdownMenuItem label="Archive" />',
        '  </DropdownMenuSubMenu>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <MenuPreview title="Actions">
          <DropdownMenuItem label="Rename" />
          <DropdownMenuSubMenu label="Move to" {...props}>
            {props.children ?? FOLDERS}
          </DropdownMenuSubMenu>
        </MenuPreview>
      ),
    },
    {
      id: 'described',
      title: 'Icon and description on the row',
      props: {
        label: 'Export',
        icon: 'upload',
        description: 'PDF or CSV',
        presentation: 'drill-in',
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="File"',
        '>',
        '  <DropdownMenuSubMenu',
        '    label="Export"',
        '    icon="upload"',
        '    description="PDF or CSV"',
        '    presentation="drill-in"',
        '  >',
        '    <DropdownMenuItem label="PDF" />',
        '    <DropdownMenuItem label="CSV" />',
        '  </DropdownMenuSubMenu>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <MenuPreview title="File">
          <DropdownMenuSubMenu label="Export" {...props}>
            <DropdownMenuItem label="PDF" />
            <DropdownMenuItem label="CSV" />
          </DropdownMenuSubMenu>
        </MenuPreview>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'loading', label: 'Loading', props: {hasSpinner: true}},
    {
      id: 'flyout',
      label: 'Flyout presentation',
      props: {presentation: 'flyout'},
    },
    {
      id: 'adaptive',
      label: 'Adaptive presentation',
      props: {presentation: 'adaptive'},
    },
    {
      id: 'loading-described',
      label: 'Loading with an icon and description',
      example: 'described',
      props: {hasSpinner: true},
    },
    {
      id: 'disabled-described',
      label: 'Disabled with an icon and description',
      example: 'described',
      props: {isDisabled: true},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label: 'Move to another folder in the shared design systems workspace',
      },
    },
    {
      id: 'long-description',
      label: 'Long label and description',
      example: 'described',
      props: {
        label: 'Export the whole report with comments',
        description:
          'PDF keeps the layout and comments; CSV keeps only the table data, one file per sheet',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {label: 'move_to_shared_design_systems_workspace_folder'},
    },
    {
      id: 'chinese',
      label: 'Chinese label',
      props: {
        label: '移动到',
        children: [
          <DropdownMenuItem key="design" label="设计" />,
          <DropdownMenuItem key="eng" label="工程" />,
        ],
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {
        label: 'نقل إلى',
        children: [
          <DropdownMenuItem key="design" label="التصميم" />,
          <DropdownMenuItem key="eng" label="الهندسة" />,
        ],
      },
    },
    {
      id: 'empty',
      label: 'No rows inside',
      props: {children: <React.Fragment />},
    },
    {
      id: 'many',
      label: '30 rows inside',
      props: {
        children: Array.from({length: 30}, (_, index) => (
          <DropdownMenuItem key={index} label={`Folder ${index + 1}`} />
        )),
      },
    },
    {
      id: 'header-footer',
      label: 'Header and footer',
      props: {
        header: (
          <Text type="supporting" color="secondary">
            3 folders
          </Text>
        ),
        footer: <Button label="New folder" variant="ghost" width="fill" />,
      },
    },
    {
      id: 'nested',
      label: 'Sub-menu inside a sub-menu',
      props: {
        children: [
          <DropdownMenuItem key="design" label="Design" />,
          <DropdownMenuSubMenu key="archive" label="Archive">
            <DropdownMenuSubMenu label="2026">
              <DropdownMenuItem label="January" />
              <DropdownMenuItem label="February" />
            </DropdownMenuSubMenu>
            <DropdownMenuItem label="2025" />
          </DropdownMenuSubMenu>,
        ],
      },
    },
  ],
});
