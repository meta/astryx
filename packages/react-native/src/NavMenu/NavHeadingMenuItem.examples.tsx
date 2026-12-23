// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {MenuPreview} from '../DropdownMenu/internal/MenuPreview';
import {defineExamples} from '../examples/defineExamples';
import {NavHeadingMenu} from './NavHeadingMenu';
import {
  NavHeadingMenuItem,
  type NavHeadingMenuItemProps,
} from './NavHeadingMenuItem';
import {useNavHeadingMenuItemStyles} from './NavHeadingMenuItem.styles';

function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useNavHeadingMenuItemStyles();
  return (
    <View style={s.sample.frame}>
      <MenuPreview title="Products">
        <NavHeadingMenu>{children}</NavHeadingMenu>
      </MenuPreview>
    </View>
  );
}

export const examples = defineExamples<NavHeadingMenuItemProps>({
  name: 'NavHeadingMenuItem',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'label and description are words: core also accepts other content (drawn as given); the hand-written contract narrows them.',
    },
    {
      kind: 'missing',
      text: 'icon takes a shared icon name, not a free-form node or icon component.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Destination row',
      props: {label: 'Dashboard', href: 'https://example.com/dashboard'},
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Products"',
        '>',
        '  <NavHeadingMenu>',
        '    <NavHeadingMenuItem',
        '      label="Dashboard"',
        '      href="https://example.com/dashboard"',
        '    />',
        '  </NavHeadingMenu>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <Frame>
          <NavHeadingMenuItem label="Dashboard" {...props} />
        </Frame>
      ),
    },
    {
      id: 'icon-description',
      title: 'With an icon and a description',
      props: {
        label: 'Acme Docs',
        description: 'Guides and references',
        icon: 'info',
        onClick: () => undefined,
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Products"',
        '>',
        '  <NavHeadingMenu>',
        '    <NavHeadingMenuItem',
        '      label="Acme Docs"',
        '      description="Guides and references"',
        '      icon="info"',
        '      onClick={() => …}',
        '    />',
        '  </NavHeadingMenu>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <Frame>
          <NavHeadingMenuItem label="Acme Docs" {...props} />
        </Frame>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Acme Regional Operations and Incident Management Console for the north-west team',
      },
    },
    {
      id: 'long-label-description',
      label: 'Long label and description',
      example: 'icon-description',
      props: {
        label: 'Acme Regional Operations and Incident Management Console',
        description:
          'Guides, references, runbooks and the archived post-incident reviews for every region',
      },
    },
    {
      id: 'unbroken-label',
      label: 'One long unbroken label',
      props: {
        label:
          'https://console.example.com/workspaces/regional-operations/archive',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and description',
      example: 'icon-description',
      props: {label: '李小龍', description: '工作區'},
    },
    {
      id: 'arabic',
      label: 'Arabic label and description',
      example: 'icon-description',
      props: {label: 'مرحبا بالعالم', description: 'مساحة العمل'},
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'icon-only-label',
      label: 'Icon, no description',
      props: {icon: 'check'},
    },
    {
      id: 'disabled-icon-description',
      label: 'Disabled, icon and description',
      example: 'icon-description',
      props: {isDisabled: true},
    },
  ],
});
