// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {AppShell} from '../AppShell/AppShell';
import {defineExamples} from '../examples/defineExamples';
import {Text} from '../Text/Text';
import {TopNav} from '../TopNav/TopNav';
import {TopNavHeading} from '../TopNav/TopNavHeading';
import {TopNavItem} from '../TopNav/TopNavItem';
import {MobileNav} from './MobileNav';
import {MobileNavToggle, type MobileNavToggleProps} from './MobileNavToggle';
import {useMobileNavToggleStyles} from './MobileNavToggle.styles';

const ITEMS = (
  <>
    <TopNavItem
      label="Dashboard"
      href="https://example.com/dashboard"
      isSelected
    />
    <TopNavItem label="Projects" href="https://example.com/projects" />
  </>
);

/** An AppShell whose drawer the toggle opens: on a window narrower than the shell's 768 dp breakpoint (a phone). */
function Shell({toggle}: {toggle: React.ReactNode}): React.JSX.Element {
  const s = useMobileNavToggleStyles();
  return (
    <View style={s.sample.frame}>
      <AppShell
        height="auto"
        topNav={
          <TopNav
            heading={
              <View style={s.sample.bar}>
                {toggle}
                <TopNavHeading heading="Acme" />
              </View>
            }
          />
        }
        sideNav={<View>{ITEMS}</View>}
        mobileNav={<MobileNav header="Acme">{ITEMS}</MobileNav>}>
        <Text>Page content</Text>
      </AppShell>
    </View>
  );
}

export const examples = defineExamples<MobileNavToggleProps>({
  name: 'MobileNavToggle',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Opens the shell’s drawer',
      description:
        'Renders only inside an AppShell below its mobile breakpoint with a drawer; on a wider window it draws nothing.',
      props: {},
      source: [
        '<AppShell',
        '  height="auto"',
        '  topNav={',
        '    <TopNav',
        '      heading={',
        '        <>',
        '          <MobileNavToggle />',
        '          <TopNavHeading heading="Acme" />',
        '        </>',
        '      }',
        '    />',
        '  }',
        '  sideNav={',
        '    <>',
        '      <TopNavItem',
        '        label="Dashboard"',
        '        href="https://example.com/dashboard"',
        '        isSelected',
        '      />',
        '      <TopNavItem',
        '        label="Projects"',
        '        href="https://example.com/projects"',
        '      />',
        '    </>',
        '  }',
        '  mobileNav={',
        '    <MobileNav header="Acme">',
        '      <TopNavItem',
        '        label="Dashboard"',
        '        href="https://example.com/dashboard"',
        '        isSelected',
        '      />',
        '      <TopNavItem',
        '        label="Projects"',
        '        href="https://example.com/projects"',
        '      />',
        '    </MobileNav>',
        '  }',
        '>',
        '  <Text>Page content</Text>',
        '</AppShell>',
      ].join('\n'),
      render: props => <Shell toggle={<MobileNavToggle {...props} />} />,
    },
    {
      id: 'custom-content',
      title: 'Custom content and label',
      props: {label: 'Menu', children: <Text type="label">Menu</Text>},
      source: [
        '<AppShell',
        '  height="auto"',
        '  topNav={',
        '    <TopNav',
        '      heading={',
        '        <>',
        '          <MobileNavToggle label="Menu">',
        '            <Text type="label">Menu</Text>',
        '          </MobileNavToggle>',
        '          <TopNavHeading heading="Acme" />',
        '        </>',
        '      }',
        '    />',
        '  }',
        '  sideNav={',
        '    <>',
        '      <TopNavItem',
        '        label="Dashboard"',
        '        href="https://example.com/dashboard"',
        '        isSelected',
        '      />',
        '      <TopNavItem',
        '        label="Projects"',
        '        href="https://example.com/projects"',
        '      />',
        '    </>',
        '  }',
        '  mobileNav={',
        '    <MobileNav header="Acme">',
        '      <TopNavItem',
        '        label="Dashboard"',
        '        href="https://example.com/dashboard"',
        '        isSelected',
        '      />',
        '      <TopNavItem',
        '        label="Projects"',
        '        href="https://example.com/projects"',
        '      />',
        '    </MobileNav>',
        '  }',
        '>',
        '  <Text>Page content</Text>',
        '</AppShell>',
      ].join('\n'),
      render: props => <Shell toggle={<MobileNavToggle {...props} />} />,
    },
  ],
  stories: [
    {
      id: 'long-label',
      label: 'Long spoken label',
      props: {
        label:
          'Open the navigation drawer with every workspace, project and setting',
      },
    },
    {id: 'empty-label', label: 'Empty spoken label', props: {label: ''}},
    {
      id: 'long-content',
      label: 'Long custom content',
      example: 'custom-content',
      props: {
        label: 'Browse',
        children: <Text type="label">Browse all workspaces and projects</Text>,
      },
    },
    {
      id: 'chinese-content',
      label: 'Chinese content',
      example: 'custom-content',
      props: {label: '導航', children: <Text type="label">導航</Text>},
    },
    {
      id: 'arabic-content',
      label: 'Arabic content',
      example: 'custom-content',
      props: {label: 'التنقل', children: <Text type="label">التنقل</Text>},
    },
    {
      id: 'single-character',
      label: 'One-character content',
      example: 'custom-content',
      props: {label: 'Menu', children: <Text type="label">≡</Text>},
    },
  ],
});
