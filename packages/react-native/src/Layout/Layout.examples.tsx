// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {AppShell} from '../AppShell/AppShell';
import {Button} from '../Button/Button';
import {SideNavSample} from '../AppShell/internal/samples';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {SampleFrame} from './internal/samples';
import {Layout, type LayoutProps} from './Layout';
import {LAYOUT_CONTRACT} from './Layout.contract';
import {LayoutContent} from './LayoutContent';
import {LayoutFooter} from './LayoutFooter';
import {LayoutHeader} from './LayoutHeader';
import {LayoutPanel} from './LayoutPanel';

const MANY_MESSAGES = Array.from(
  {length: 40},
  (_, index) => `Message ${index + 1} from the release channel`,
);

export const examples = defineExamples<LayoutProps>({
  name: 'Layout',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['height'],
  examples: [
    {
      id: 'default',
      title: 'Header, content and footer',
      props: {
        ...seed<LayoutProps>('Layout', LAYOUT_CONTRACT),
        header: (
          <LayoutHeader>
            <Heading level={3}>Inbox</Heading>
          </LayoutHeader>
        ),
        content: (
          <LayoutContent>
            <VStack gap={2}>
              <Text>Trip photos</Text>
              <Text>Invoice 1042</Text>
              <Text>Team lunch</Text>
            </VStack>
          </LayoutContent>
        ),
        footer: (
          <LayoutFooter>
            <Button label="New message" />
          </LayoutFooter>
        ),
      },
      render: props => (
        <SampleFrame height="tall">
          <Layout {...props} />
        </SampleFrame>
      ),
    },
    {
      id: 'details-panel-in-app-shell',
      title: 'Page with a details panel inside AppShell',
      description: 'On a phone the side navigation moves into a drawer.',
      props: {},
      source: [
        '<AppShell',
        '  sideNav={',
        '    <VStack padding={3} gap={2}>',
        '      <Text type="label" weight="semibold" color="primary">',
        '        Orders',
        '      </Text>',
        '      <Text type="label" weight="normal" color="secondary">',
        '        Customers',
        '      </Text>',
        '      <Text type="label" weight="normal" color="secondary">',
        '        Settings',
        '      </Text>',
        '    </VStack>',
        '  }',
        '>',
        '  <Layout',
        '    header={',
        '      <LayoutHeader hasDivider>',
        '        <Heading level={1}>Orders</Heading>',
        '      </LayoutHeader>',
        '    }',
        '    end={',
        '      <LayoutPanel',
        '        hasDivider',
        '        width={96}',
        '        label="Order details"',
        '      >',
        '        <VStack gap={1}>',
        '          <Heading level={3}>Order 1042</Heading>',
        '          <Text type="supporting" color="secondary">Shipped</Text>',
        '          <Text type="supporting" color="secondary">3 items</Text>',
        '          <Text type="supporting" color="secondary">$184</Text>',
        '        </VStack>',
        '      </LayoutPanel>',
        '    }',
        '    content={',
        '      <LayoutContent>',
        '        <VStack gap={2}>',
        '          <Text color="secondary">1041</Text>',
        '          <Text weight="semibold">1042</Text>',
        '          <Text color="secondary">1043</Text>',
        '        </VStack>',
        '      </LayoutContent>',
        '    }',
        '  />',
        '</AppShell>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="tall">
          <AppShell
            sideNav={
              <SideNavSample items={['Orders', 'Customers', 'Settings']} />
            }>
            <Layout
              {...props}
              header={
                <LayoutHeader hasDivider>
                  <Heading level={1}>Orders</Heading>
                </LayoutHeader>
              }
              end={
                <LayoutPanel hasDivider width={96} label="Order details">
                  <VStack gap={1}>
                    <Heading level={3}>Order 1042</Heading>
                    <Text type="supporting" color="secondary">
                      Shipped
                    </Text>
                    <Text type="supporting" color="secondary">
                      3 items
                    </Text>
                    <Text type="supporting" color="secondary">
                      $184
                    </Text>
                  </VStack>
                </LayoutPanel>
              }
              content={
                <LayoutContent>
                  <VStack gap={2}>
                    <Text color="secondary">1041</Text>
                    <Text weight="semibold">1042</Text>
                    <Text color="secondary">1043</Text>
                  </VStack>
                </LayoutContent>
              }
            />
          </AppShell>
        </SampleFrame>
      ),
    },
    {
      id: 'start-panel',
      title: 'Navigation panel at the start',
      props: {defaultHasDividers: true},
      source: [
        '<Layout',
        '  defaultHasDividers',
        '  header={',
        '    <LayoutHeader>',
        '      <Heading level={3}>Inbox</Heading>',
        '    </LayoutHeader>',
        '  }',
        '  start={',
        '    <LayoutPanel hasDivider width={112}>',
        '      <VStack padding={3} gap={2}>',
        '        <Text type="label" weight="semibold" color="primary">',
        '          All',
        '        </Text>',
        '        <Text type="label" weight="normal" color="secondary">',
        '          Unread',
        '        </Text>',
        '        <Text type="label" weight="normal" color="secondary">',
        '          Flagged',
        '        </Text>',
        '      </VStack>',
        '    </LayoutPanel>',
        '  }',
        '  content={',
        '    <LayoutContent>',
        '      <VStack gap={2}>',
        '        <Text weight="semibold">Ada</Text>',
        '        <Text>Sam</Text>',
        '        <Text>Lee</Text>',
        '      </VStack>',
        '    </LayoutContent>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="tall">
          <Layout
            {...props}
            header={
              <LayoutHeader>
                <Heading level={3}>Inbox</Heading>
              </LayoutHeader>
            }
            start={
              <LayoutPanel hasDivider width={112}>
                <SideNavSample items={['All', 'Unread', 'Flagged']} />
              </LayoutPanel>
            }
            content={
              <LayoutContent>
                <VStack gap={2}>
                  <Text weight="semibold">Ada</Text>
                  <Text>Sam</Text>
                  <Text>Lee</Text>
                </VStack>
              </LayoutContent>
            }
          />
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'dividers',
      label: 'Dividers between regions',
      props: {defaultHasDividers: true},
    },
    {id: 'padding-2', label: 'Small padding', props: {padding: 2}},
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {
      id: 'dividers-padding-0',
      label: 'Dividers, no padding',
      props: {defaultHasDividers: true, padding: 0},
    },
    {
      id: 'content-only',
      label: 'Content only',
      render: ({header: _header, footer: _footer, ...props}) => (
        <SampleFrame height="tall">
          <Layout {...props} />
        </SampleFrame>
      ),
    },
    {
      id: 'header-only',
      label: 'Header only',
      render: ({content: _content, footer: _footer, ...props}) => (
        <SampleFrame height="tall">
          <Layout {...props} />
        </SampleFrame>
      ),
    },
    {
      id: 'empty',
      label: 'No regions',
      render: () => (
        <SampleFrame height="tall">
          <Layout />
        </SampleFrame>
      ),
    },
    {
      id: 'every-region',
      label: 'Every region: header, both panels, content, footer',
      props: {defaultHasDividers: true},
      render: props => (
        <SampleFrame height="tall">
          <Layout
            {...props}
            start={
              <LayoutPanel width={96}>
                <SideNavSample items={['All', 'Unread']} />
              </LayoutPanel>
            }
            end={
              <LayoutPanel width={96}>
                <Text type="supporting">Details</Text>
              </LayoutPanel>
            }
          />
        </SampleFrame>
      ),
    },
    {
      id: 'wide-panels',
      label: 'Panels wider than the screen',
      render: props => (
        <SampleFrame height="tall">
          <Layout
            {...props}
            start={
              <LayoutPanel width={280}>
                <Text>Folders</Text>
              </LayoutPanel>
            }
            end={
              <LayoutPanel width={280}>
                <Text>Details</Text>
              </LayoutPanel>
            }
          />
        </SampleFrame>
      ),
    },
    {
      id: 'long-content',
      label: 'Forty rows, scrolling content',
      props: {
        content: (
          <LayoutContent isScrollable>
            <VStack gap={2}>
              {MANY_MESSAGES.map(message => (
                <Text key={message}>{message}</Text>
              ))}
            </VStack>
          </LayoutContent>
        ),
      },
    },
    {
      id: 'long-header',
      label: 'Header that wraps',
      props: {
        header: (
          <LayoutHeader>
            <Heading level={3}>
              Messages from the design systems team and everyone in the weekly
              review channel
            </Heading>
          </LayoutHeader>
        ),
      },
    },
    {
      id: 'non-latin',
      label: 'Non-Latin header and content',
      props: {
        header: (
          <LayoutHeader>
            <Heading level={3}>صندوق الوارد</Heading>
          </LayoutHeader>
        ),
        content: (
          <LayoutContent>
            <Text>李小龍 · Привет · こんにちは</Text>
          </LayoutContent>
        ),
      },
    },
  ],
});
