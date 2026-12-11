// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {BreadcrumbItem} from './BreadcrumbItem';
import {Breadcrumbs, type BreadcrumbsProps} from './Breadcrumbs';
import {BREADCRUMBS_CONTRACT} from './Breadcrumbs.contract';

const STEPS = [
  'Home',
  'Workspaces',
  'Design systems',
  'Astryx',
  'Components',
  'Navigation',
];

export const examples = defineExamples<BreadcrumbsProps>({
  name: 'Breadcrumbs',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Menus on BreadcrumbItem are not offered in this exploration; the BreadcrumbMenu* names exist for import parity only.',
    },
    {
      kind: 'platform',
      text: 'No nav landmark or list semantics: the trail’s name is a leading screen-reader-only element, and the current step says “current page” in its name (React Native has no aria-current).',
    },
    {
      kind: 'platform',
      text: 'A trail wider than its row folds middle steps into a “<n> more” menu (measured from onLayout); core keeps one line and has no fold. A folded step’s row shows its words, icon and link only.',
    },
    {
      kind: 'platform',
      text: 'Everything shows until the first layout; the fold was not checked on a device or under right-to-left.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  covers: ['BreadcrumbItem'],
  examples: [
    {
      id: 'default',
      title: 'A trail to the current page',
      description:
        'The last step is the current page unless another step says isCurrent.',
      props: {...seed<BreadcrumbsProps>('Breadcrumbs', BREADCRUMBS_CONTRACT)},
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
        <Breadcrumbs {...props}>
          <BreadcrumbItem href="https://example.com/">Home</BreadcrumbItem>
          <BreadcrumbItem href="https://example.com/projects">
            Projects
          </BreadcrumbItem>
          <BreadcrumbItem>Astryx</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'chevron-separator',
      title: 'An icon separator',
      description:
        'Any node can separate the steps; a chevron icon mirrors under right-to-left.',
      props: {separator: <Icon icon="chevronRight" />},
      source: [
        '<Breadcrumbs',
        '  separator={<Icon icon="chevronRight" />}',
        '>',
        '  <BreadcrumbItem',
        '    href="https://example.com/"',
        '    startIcon="viewColumns"',
        '  >',
        '    Dashboard',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem href="https://example.com/settings">',
        '    Settings',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem>Members</BreadcrumbItem>',
        '</Breadcrumbs>',
      ].join('\n'),
      render: props => (
        <Breadcrumbs {...props}>
          <BreadcrumbItem href="https://example.com/" startIcon="viewColumns">
            Dashboard
          </BreadcrumbItem>
          <BreadcrumbItem href="https://example.com/settings">
            Settings
          </BreadcrumbItem>
          <BreadcrumbItem>Members</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'long-trail',
      title: 'A long trail on a narrow screen',
      description:
        'Middle steps that do not fit fold into a menu after the first step.',
      props: {variant: 'supporting'},
      source: [
        '<Breadcrumbs',
        '  variant="supporting"',
        '>',
        '  <BreadcrumbItem href="https://example.com/home">',
        '    Home',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem href="https://example.com/workspaces">',
        '    Workspaces',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem href="https://example.com/design-systems">',
        '    Design systems',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem href="https://example.com/astryx">',
        '    Astryx',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem href="https://example.com/components">',
        '    Components',
        '  </BreadcrumbItem>',
        '  <BreadcrumbItem href="https://example.com/navigation">',
        '    Navigation',
        '  </BreadcrumbItem>',
        '</Breadcrumbs>',
      ].join('\n'),
      render: props => (
        <Breadcrumbs {...props}>
          {STEPS.map(step => (
            <BreadcrumbItem
              key={step}
              href={`https://example.com/${step.toLowerCase().replace(/ /g, '-')}`}>
              {step}
            </BreadcrumbItem>
          ))}
        </Breadcrumbs>
      ),
    },
  ],
  stories: [
    {id: 'labelled', label: 'Labelled', props: {label: 'Project path'}},
    {
      id: 'single-step',
      label: 'One step',
      render: props => (
        <Breadcrumbs {...props}>
          <BreadcrumbItem>Home</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'twenty-steps',
      label: 'Twenty steps',
      render: props => (
        <Breadcrumbs {...props}>
          {Array.from({length: 20}, (_, index) => (
            <BreadcrumbItem
              key={index}
              href={`https://example.com/level-${index + 1}`}>
              {`Level ${index + 1}`}
            </BreadcrumbItem>
          ))}
        </Breadcrumbs>
      ),
    },
    {
      id: 'long-labels',
      label: 'Long step labels',
      render: props => (
        <Breadcrumbs {...props}>
          <BreadcrumbItem href="https://example.com/">
            North America regional operations workspace
          </BreadcrumbItem>
          <BreadcrumbItem href="https://example.com/planning">
            Quarterly planning and forecasting documents
          </BreadcrumbItem>
          <BreadcrumbItem>
            Draft budget proposal for the logistics team, revision twelve
          </BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken long step',
      render: props => (
        <Breadcrumbs {...props}>
          <BreadcrumbItem href="https://example.com/">Files</BreadcrumbItem>
          <BreadcrumbItem>
            quarterly-financial-report-final-v12-reviewed-approved-signed-backup.xlsx
          </BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      render: props => (
        <Breadcrumbs {...props}>
          <BreadcrumbItem href="https://example.com/">首页</BreadcrumbItem>
          <BreadcrumbItem href="https://example.com/files">
            الملفات
          </BreadcrumbItem>
          <BreadcrumbItem>李小龍</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {id: 'text-separator', label: 'Text separator', props: {separator: '›'}},
    {
      id: 'current-in-middle',
      label: 'Current step in the middle',
      render: props => (
        <Breadcrumbs {...props}>
          <BreadcrumbItem href="https://example.com/">Home</BreadcrumbItem>
          <BreadcrumbItem href="https://example.com/projects" isCurrent>
            Projects
          </BreadcrumbItem>
          <BreadcrumbItem href="https://example.com/projects/astryx">
            Astryx
          </BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'icons-everywhere',
      label: 'An icon on every step',
      example: 'chevron-separator',
      render: props => (
        <Breadcrumbs {...props}>
          <BreadcrumbItem href="https://example.com/" startIcon="viewColumns">
            Dashboard
          </BreadcrumbItem>
          <BreadcrumbItem
            href="https://example.com/settings"
            startIcon="settings">
            Settings
          </BreadcrumbItem>
          <BreadcrumbItem startIcon="users">Members</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
    {
      id: 'actions',
      label: 'Action steps',
      render: props => (
        <Breadcrumbs {...props}>
          <BreadcrumbItem onClick={() => undefined}>Recent</BreadcrumbItem>
          <BreadcrumbItem onClick={() => undefined}>Shared</BreadcrumbItem>
          <BreadcrumbItem>Report</BreadcrumbItem>
        </Breadcrumbs>
      ),
    },
  ],
});
