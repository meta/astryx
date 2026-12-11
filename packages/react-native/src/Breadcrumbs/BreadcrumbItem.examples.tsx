// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {BreadcrumbItem, type BreadcrumbItemProps} from './BreadcrumbItem';
import {Breadcrumbs} from './Breadcrumbs';

export const examples = defineExamples<BreadcrumbItemProps>({
  name: 'BreadcrumbItem',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'menu and menuSize are not offered in this exploration: a step cannot open a sibling menu.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'A link step',
      description:
        'The manifest has no demo defaults for BreadcrumbItem; the step sits in its trail.',
      props: {children: 'Projects', href: 'https://example.com/projects'},
      source: [
        '<Breadcrumbs>',
        '  <BreadcrumbItem href="https://example.com/">',
        '    Home',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem href="https://example.com/projects">',
        '    Projects',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem>Astryx</BreadcrumbItem>',
        '</Breadcrumbs>',
      ].join('\n'),
      render: props => (
        <Breadcrumbs>
          <BreadcrumbItem href="https://example.com/">Home</BreadcrumbItem>
          <BreadcrumbItem {...props}>
            {props.children ?? 'Projects'}
          </BreadcrumbItem>
          <BreadcrumbItem>Astryx</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'action',
      title: 'An action step',
      description: 'With onClick and no href the step is a button.',
      props: {children: 'Recent', onClick: () => undefined},
      source: [
        '<Breadcrumbs>',
        '  <BreadcrumbItem onClick={() => …}>Recent</BreadcrumbItem>',
        '  <BreadcrumbItem>Report</BreadcrumbItem>',
        '</Breadcrumbs>',
      ].join('\n'),
      render: props => (
        <Breadcrumbs>
          <BreadcrumbItem {...props}>
            {props.children ?? 'Recent'}
          </BreadcrumbItem>
          <BreadcrumbItem>Report</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'last-not-current',
      title: 'The last step opted out of being current',
      description:
        'isCurrent={false} on the last step leaves the trail with no current page.',
      props: {
        children: 'Archive',
        href: 'https://example.com/archive',
        isCurrent: false,
      },
      source: [
        '<Breadcrumbs>',
        '  <BreadcrumbItem href="https://example.com/">',
        '    Home',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem',
        '    href="https://example.com/archive"',
        '    isCurrent={false}',
        '  >',
        '    Archive',
        '  </BreadcrumbItem>',
        '</Breadcrumbs>',
      ].join('\n'),
      render: props => (
        <Breadcrumbs>
          <BreadcrumbItem href="https://example.com/">Home</BreadcrumbItem>
          <BreadcrumbItem {...props}>
            {props.children ?? 'Archive'}
          </BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
  ],
  stories: [
    {id: 'current', label: 'Current', props: {isCurrent: true}},
    {id: 'with-icon', label: 'With icon', props: {startIcon: 'viewColumns'}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        children:
          'Quarterly planning for the North America regional operations and logistics team',
      },
    },
    {
      id: 'icon-long-label',
      label: 'Icon and long label',
      props: {
        startIcon: 'viewColumns',
        children:
          'Quarterly planning for the North America regional operations team',
      },
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken long word',
      props: {
        children: 'storybook-edge-cases-long-unbroken-segment-2026-11-07',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {children: '李小龍 · مرحبا بالعالم'},
    },
    {id: 'empty-label', label: 'Empty label', props: {children: ''}},
    {
      id: 'action-current',
      label: 'Action step marked current',
      example: 'action',
      props: {isCurrent: true},
    },
    {
      id: 'plain-middle',
      label: 'Middle step with no link or action',
      render: () => (
        <Breadcrumbs>
          <BreadcrumbItem href="https://example.com/">Home</BreadcrumbItem>
          <BreadcrumbItem>Shared with me</BreadcrumbItem>
          <BreadcrumbItem>Astryx</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'only-step',
      label: 'The only step',
      render: props => (
        <Breadcrumbs>
          <BreadcrumbItem {...props}>
            {props.children ?? 'Projects'}
          </BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
  ],
});
