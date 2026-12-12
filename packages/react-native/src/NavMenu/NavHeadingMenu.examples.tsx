// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {MenuPreview} from '../DropdownMenu/internal/MenuPreview';
import {defineExamples} from '../examples/defineExamples';
import {NavHeadingMenu, type NavHeadingMenuProps} from './NavHeadingMenu';
import {useNavHeadingMenuStyles} from './NavHeadingMenu.styles';
import {NavHeadingMenuItem} from './NavHeadingMenuItem';

function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useNavHeadingMenuStyles();
  return (
    <View style={s.sample.frame}>
      <MenuPreview title="Products">{children}</MenuPreview>
    </View>
  );
}

const ROWS = (
  <>
    <NavHeadingMenuItem
      label="Dashboard"
      href="https://example.com/dashboard"
    />
    <NavHeadingMenuItem
      label="Analytics"
      href="https://example.com/analytics"
    />
    <NavHeadingMenuItem label="Settings" href="https://example.com/settings" />
  </>
);

const MANY_ROWS = (
  <>
    {Array.from({length: 24}, (_, index) => (
      <NavHeadingMenuItem key={index} label={`Workspace ${index + 1}`} />
    ))}
  </>
);
const LONG_ROWS = (
  <>
    <NavHeadingMenuItem
      label="Acme Regional Operations and Incident Management Console"
      description="Current workspace for the north-west coastal distribution team"
      icon="check"
    />
    <NavHeadingMenuItem
      label="https://console.example.com/workspaces/regional-operations/archive"
      icon="info"
    />
    <NavHeadingMenuItem label="Docs" />
  </>
);

export const examples = defineExamples<NavHeadingMenuProps>({
  name: 'NavHeadingMenu',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'No arrow-key, Home/End or first-character typeahead navigation, and no press-drag-release across rows: there is no hardware-keyboard focus model here, and touch rows act on release.',
    },
    {
      kind: 'missing',
      text: 'minWidth takes dp only: core’s CSS-length arm (a string) is not offered (type override).',
    },
    {
      kind: 'platform',
      text: 'Rows use the library’s menu row metrics per size (element-height rows, block padding s0_5/s1/s1_5), not core’s item padding (s1/s2/s3).',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Heading menu',
      description:
        'Shown in the menu surface’s look, as TopNavHeading presents it.',
      props: {children: ROWS},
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
        '    <NavHeadingMenuItem',
        '      label="Analytics"',
        '      href="https://example.com/analytics"',
        '    />',
        '    <NavHeadingMenuItem',
        '      label="Settings"',
        '      href="https://example.com/settings"',
        '    />',
        '  </NavHeadingMenu>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <Frame>
          <NavHeadingMenu {...props}>{props.children ?? ROWS}</NavHeadingMenu>
        </Frame>
      ),
    },
    {
      id: 'rich-rows',
      title: 'Rows with icons and descriptions',
      props: {
        size: 'lg',
        children: (
          <>
            <NavHeadingMenuItem
              label="Acme Console"
              description="Current workspace"
              icon="check"
            />
            <NavHeadingMenuItem
              label="Acme Docs"
              description="Guides and references"
              icon="info"
              href="https://example.com/docs"
            />
            <NavHeadingMenuItem
              label="Archived"
              description="Read only"
              icon="clock"
              isDisabled
            />
          </>
        ),
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Products"',
        '>',
        '  <NavHeadingMenu size="lg">',
        '    <NavHeadingMenuItem',
        '      label="Acme Console"',
        '      description="Current workspace"',
        '      icon="check"',
        '    />',
        '    <NavHeadingMenuItem',
        '      label="Acme Docs"',
        '      description="Guides and references"',
        '      icon="info"',
        '      href="https://example.com/docs"',
        '    />',
        '    <NavHeadingMenuItem',
        '      label="Archived"',
        '      description="Read only"',
        '      icon="clock"',
        '      isDisabled',
        '    />',
        '  </NavHeadingMenu>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <Frame>
          <NavHeadingMenu {...props}>{props.children ?? ROWS}</NavHeadingMenu>
        </Frame>
      ),
    },
    {
      id: 'min-width',
      title: 'Wider than its size',
      props: {size: 'sm', minWidth: 280, children: ROWS},
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Products"',
        '>',
        '  <NavHeadingMenu size="sm" minWidth={280}>',
        '    <NavHeadingMenuItem',
        '      label="Dashboard"',
        '      href="https://example.com/dashboard"',
        '    />',
        '    <NavHeadingMenuItem',
        '      label="Analytics"',
        '      href="https://example.com/analytics"',
        '    />',
        '    <NavHeadingMenuItem',
        '      label="Settings"',
        '      href="https://example.com/settings"',
        '    />',
        '  </NavHeadingMenu>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => (
        <Frame>
          <NavHeadingMenu {...props}>{props.children ?? ROWS}</NavHeadingMenu>
        </Frame>
      ),
    },
  ],
  stories: [
    {
      id: 'small',
      label: 'Small rows with icons and descriptions',
      example: 'rich-rows',
      props: {size: 'sm'},
    },
    {
      id: 'long-rows',
      label: 'Long labels and descriptions',
      props: {children: LONG_ROWS},
    },
    {
      id: 'long-rows-narrow',
      label: 'Long labels, very narrow minimum width',
      props: {children: LONG_ROWS, minWidth: 40},
    },
    {
      id: 'very-wide',
      label: 'Minimum width wider than the screen',
      props: {minWidth: 600},
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic rows',
      props: {
        children: (
          <>
            <NavHeadingMenuItem
              label="李小龍"
              description="工作區"
              icon="check"
            />
            <NavHeadingMenuItem
              label="مرحبا بالعالم"
              description="مساحة العمل"
            />
            <NavHeadingMenuItem label="Mixed 李小龍 · مرحبا" />
          </>
        ),
      },
    },
    {id: 'many-rows', label: '24 rows', props: {children: MANY_ROWS}},
    {
      id: 'single-row',
      label: 'One row',
      props: {
        children: <NavHeadingMenuItem label="Acme Console" icon="check" />,
      },
    },
    {id: 'empty', label: 'No rows', props: {children: null}},
    {
      id: 'all-disabled',
      label: 'Every row disabled',
      props: {
        children: (
          <>
            <NavHeadingMenuItem label="Acme Console" isDisabled />
            <NavHeadingMenuItem
              label="Acme Docs"
              description="Guides and references"
              isDisabled
            />
          </>
        ),
      },
    },
  ],
});
