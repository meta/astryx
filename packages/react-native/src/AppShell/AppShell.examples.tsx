// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Banner} from '../Banner/Banner';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {MobileNavToggle} from '../MobileNav/MobileNavToggle';
import {SampleFrame} from '../Layout/internal/samples';
import {StackItem} from '../Stack/StackItem';
import {Text} from '../Text/Text';
import {TopNav} from '../TopNav/TopNav';
import {TopNavHeading} from '../TopNav/TopNavHeading';
import {VStack} from '../VStack/VStack';
import {AppShell, type AppShellProps} from './AppShell';
import {APP_SHELL_CONTRACT} from './AppShell.contract';
import {SideNavSample, TopNavSample} from './internal/samples';

// The manifest's slots hold TopNav and SideNav (B18, B17: later batches), so variant and contentPadding are seeded
// and the slots use stand-ins. The preview frame owns the safe area, so the app's insets are not applied twice.
const SEEDABLE = {
  ...APP_SHELL_CONTRACT,
  core: Object.fromEntries(
    Object.entries(APP_SHELL_CONTRACT.core).filter(
      ([prop]) => prop === 'variant' || prop === 'contentPadding',
    ),
  ),
};
const NAV = ['Dashboard', 'Settings', 'Help'];
const page = (
  <VStack gap={3}>
    <Heading level={2}>Dashboard</Heading>
    <Text color="secondary">
      Welcome back. Here is an overview of your workspace.
    </Text>
  </VStack>
);
/** The inline side nav takes its content's width beside the page, so both stay short enough to read at large text. */
const SHORT_NAV = ['Home', 'Files', 'Help'];
const shortPage = (
  <VStack gap={2}>
    <Heading level={3}>Home</Heading>
    <Text color="secondary">3 files changed.</Text>
  </VStack>
);

export const examples = defineExamples<AppShellProps>({
  name: 'AppShell',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "mobileNav's configuration object is the component's own type (the portable contract keeps the content form): isOpen/onOpenChange and content work; hasToggle, breakpoint and defaultIsMobile are accepted and have no effect.",
    },
    {
      kind: 'missing',
      text: 'The mobile breakpoint is a fixed 768 dp: core resolves md through the Theme’s widthBreakpoints, which the React Native tokens do not carry.',
    },
    {
      kind: 'missing',
      text: 'Below the breakpoint the generated drawer opens through AppShellContext, which MobileNavToggle reads (the default example puts one in its top nav), or through mobileNav’s isOpen.',
    },
    {
      kind: 'platform',
      text: 'No skip link and no banner/navigation/main landmarks: React Native has no landmark roles; screen-reader users move by headings and elements.',
    },
    {
      kind: 'missing',
      text: "height='auto' keeps the banner and top nav sticky together and lets the side nav scroll with the page (core keeps each nav sticky on its own).",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Top nav, side nav and content',
      description: 'On a phone the side nav moves into the mobile drawer.',
      props: {...seed<AppShellProps>('AppShell', SEEDABLE), height: 'auto'},
      source: [
        '<AppShell',
        '  topNav={',
        '    <TopNav',
        '      heading={',
        '        <HStack gap={2} vAlign="center">',
        '          <MobileNavToggle />',
        '          <StackItem size="static">',
        '            <TopNavHeading heading="Acme" />',
        '          </StackItem>',
        '        </HStack>',
        '      }',
        '    />',
        '  }',
        '  sideNav={',
        '    <VStack padding={3} gap={2}>',
        '      <Text type="label" weight="semibold" color="primary">',
        '        Dashboard',
        '      </Text>',
        '      <Text type="label" weight="normal" color="secondary">',
        '        Settings',
        '      </Text>',
        '      <Text type="label" weight="normal" color="secondary">',
        '        Help',
        '      </Text>',
        '    </VStack>',
        '  }',
        '  variant="surface"',
        '  contentPadding={4}',
        '  height="auto"',
        '>',
        '  <VStack gap={3}>',
        '    <Heading level={2}>Dashboard</Heading>',
        '    <Text color="secondary">',
        '      Welcome back. Here is an overview of your workspace.',
        '    </Text>',
        '  </VStack>',
        '</AppShell>',
      ].join('\n'),
      render: props => (
        <SampleFrame
          {...(props.height === 'fill' ? {height: 'short' as const} : null)}>
          <AppShell
            topNav={
              <TopNav
                heading={
                  <HStack gap={2} vAlign="center">
                    <MobileNavToggle />
                    <StackItem size="static">
                      <TopNavHeading heading="Acme" />
                    </StackItem>
                  </HStack>
                }
              />
            }
            sideNav={<SideNavSample items={NAV} />}
            {...props}>
            {page}
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'inline-side-nav',
      title: 'Side nav kept inline (mobile drawer disabled)',
      props: {
        mobileNav: false,
        variant: 'section',
        contentPadding: 4,
        height: 'auto',
      },
      source: [
        '<AppShell',
        '  sideNav={',
        '    <VStack padding={3} gap={2}>',
        '      <Text type="label" weight="semibold" color="primary">',
        '        Home',
        '      </Text>',
        '      <Text type="label" weight="normal" color="secondary">',
        '        Files',
        '      </Text>',
        '      <Text type="label" weight="normal" color="secondary">',
        '        Help',
        '      </Text>',
        '    </VStack>',
        '  }',
        '  mobileNav={false}',
        '  variant="section"',
        '  contentPadding={4}',
        '  height="auto"',
        '>',
        '  <VStack gap={2}>',
        '    <Heading level={3}>Home</Heading>',
        '    <Text color="secondary">3 files changed.</Text>',
        '  </VStack>',
        '</AppShell>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <AppShell sideNav={<SideNavSample items={SHORT_NAV} />} {...props}>
            {shortPage}
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'banner',
      title: 'System banner above the top nav',
      props: {contentPadding: 4, variant: 'surface', height: 'auto'},
      source: [
        '<AppShell',
        '  banner={',
        '    <Banner',
        '      status="info"',
        '      title="Scheduled maintenance tonight"',
        '      container="section"',
        '    />',
        '  }',
        '  topNav={',
        '    <HStack',
        '      paddingInline={4}',
        '      paddingBlock={3}',
        '      vAlign="center"',
        '    >',
        '      <Heading level={4}>My App</Heading>',
        '    </HStack>',
        '  }',
        '  contentPadding={4}',
        '  variant="surface"',
        '  height="auto"',
        '>',
        '  <VStack gap={3}>',
        '    <Heading level={2}>Dashboard</Heading>',
        '    <Text color="secondary">',
        '      Welcome back. Here is an overview of your workspace.',
        '    </Text>',
        '  </VStack>',
        '</AppShell>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <AppShell
            banner={
              <Banner
                status="info"
                title="Scheduled maintenance tonight"
                container="section"
              />
            }
            topNav={<TopNavSample title="My App" />}
            {...props}>
            {page}
          </AppShell>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'no-padding', label: 'No content padding', props: {contentPadding: 0}},
    {
      id: 'fill-height',
      label: 'Fills a fixed-height frame',
      props: {height: 'fill'},
    },
    {
      id: 'largest-padding',
      label: 'Largest content padding',
      props: {contentPadding: 10},
    },
    {
      id: 'top-nav-only',
      label: 'Top nav only',
      props: {variant: 'surface', contentPadding: 4, height: 'auto'},
      render: props => (
        <SampleFrame>
          <AppShell topNav={<TopNavSample title="Acme" />} {...props}>
            {page}
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'side-nav-only',
      label: 'Side nav only',
      example: 'inline-side-nav',
      props: {variant: 'surface'},
    },
    {
      id: 'content-only',
      label: 'No navs, content only',
      props: {variant: 'wash', contentPadding: 4, height: 'auto'},
      render: props => (
        <SampleFrame>
          <AppShell {...props}>{page}</AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'empty-content',
      label: 'Empty content',
      example: 'inline-side-nav',
      render: props => (
        <SampleFrame>
          <AppShell
            topNav={<TopNavSample title="Acme" />}
            sideNav={<SideNavSample items={SHORT_NAV} />}
            {...props}>
            {null}
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'long-titles',
      label: 'Long app title and nav labels',
      example: 'inline-side-nav',
      render: props => (
        <SampleFrame>
          <AppShell
            topNav={
              <TopNavSample title="Acme Corporation Regional Operations and Logistics Planning Workspace for North America" />
            }
            sideNav={
              <SideNavSample
                items={[
                  'Quarterly planning overview and forecasts',
                  'Shared files',
                  'Help',
                ]}
              />
            }
            {...props}>
            {shortPage}
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'many-nav-items',
      label: 'Twenty-four nav items',
      example: 'inline-side-nav',
      render: props => (
        <SampleFrame>
          <AppShell
            sideNav={
              <SideNavSample
                items={Array.from(
                  {length: 24},
                  (_, index) => `Project ${index + 1}`,
                )}
              />
            }
            {...props}>
            {shortPage}
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'long-content',
      label: 'Long scrolling content',
      props: {variant: 'surface', contentPadding: 4, height: 'fill'},
      render: props => (
        <SampleFrame height="short">
          <AppShell topNav={<TopNavSample title="Acme" />} {...props}>
            <VStack gap={3}>
              {Array.from({length: 12}, (_, index) => (
                <Text
                  key={
                    index
                  }>{`Update ${index + 1}: the nightly import finished and 3 files changed in the shared workspace.`}</Text>
              ))}
            </VStack>
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      example: 'inline-side-nav',
      render: props => (
        <SampleFrame>
          <AppShell
            topNav={<TopNavSample title="李小龍的工作区" />}
            sideNav={<SideNavSample items={['首页', 'الملفات', 'مساعدة']} />}
            {...props}>
            <VStack gap={2}>
              <Heading level={3}>مرحبا بالعالم</Heading>
              <Text color="secondary">已更改 3 个文件。</Text>
            </VStack>
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'long-banner',
      label: 'Banner with a long title',
      example: 'banner',
      render: props => (
        <SampleFrame>
          <AppShell
            banner={
              <Banner
                status="warning"
                title="Scheduled maintenance tonight from 11 PM to 2 AM Pacific: saving and sharing may be unavailable for up to fifteen minutes"
                container="section"
              />
            }
            topNav={<TopNavSample title="My App" />}
            {...props}>
            {page}
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'custom-mobile-nav',
      label: 'Custom mobile drawer content',
      props: {
        mobileNav: (
          <SideNavSample items={['Inbox', 'Starred', 'Sent', 'Trash']} />
        ),
      },
    },
  ],
});
