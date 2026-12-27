// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {
  SideNavCollapseButton,
  type SideNavCollapseButtonProps,
} from './SideNavCollapseButton';
import {SIDE_NAV_COLLAPSE_BUTTON_CONTRACT} from './SideNavCollapseButton.contract';

type Config = NonNullable<SideNavCollapseButtonProps['collapsible']>;

export const examples = defineExamples<SideNavCollapseButtonProps>({
  name: 'SideNavCollapseButton',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The icon-only and labelled forms (the library’s IconButton and Button) carry no expanded state; their name says which way they go.',
    },
    {
      kind: 'platform',
      text: 'handleRef is web-only (deprecated; pass collapsible).',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Outside its side nav',
      description:
        'Given the same controlled config as its SideNav, the toggle can sit anywhere.',
      props: {
        ...seed<SideNavCollapseButtonProps>(
          'SideNavCollapseButton',
          SIDE_NAV_COLLAPSE_BUTTON_CONTRACT,
        ),
      },
      source: [
        '<SideNavCollapseButton',
        '  collapsible={{isCollapsed: false, onCollapsedChange: () => …}}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [config, setConfig] = state.useValue('collapsible', undefined);
        const isCollapsed = config?.isCollapsed ?? false;
        const collapsible: Config = {
          isCollapsed,
          onCollapsedChange: next =>
            setConfig({isCollapsed: next, onCollapsedChange: () => undefined}),
        };
        return <SideNavCollapseButton {...props} collapsible={collapsible} />;
      },
    },
    {
      id: 'custom-content',
      title: 'Custom content',
      description: 'children replace the chevron and words.',
      props: {children: <Text>Hide menu</Text>},
      source: [
        '<SideNavCollapseButton',
        '  collapsible={{isCollapsed: false, onCollapsedChange: () => …}}',
        '>',
        '  <Text>Hide menu</Text>',
        '</SideNavCollapseButton>',
      ].join('\n'),
      render: (props, state) => {
        const [config, setConfig] = state.useValue('collapsible', undefined);
        const isCollapsed = config?.isCollapsed ?? false;
        const collapsible: Config = {
          isCollapsed,
          onCollapsedChange: next =>
            setConfig({isCollapsed: next, onCollapsedChange: () => undefined}),
        };
        return (
          <SideNavCollapseButton {...props} collapsible={collapsible}>
            {props.children ?? <Icon icon="menu" />}
          </SideNavCollapseButton>
        );
      },
    },
  ],
  stories: [
    {
      id: 'collapsed',
      label: 'Collapsed',
      props: {
        collapsible: {isCollapsed: true, onCollapsedChange: () => undefined},
      },
    },
    {id: 'labelled', label: 'With words', props: {label: 'Collapse'}},
    // Edge cases.
    {
      id: 'labelled-collapsed',
      label: 'With words, collapsed',
      props: {
        label: 'Expand',
        collapsible: {isCollapsed: true, onCollapsedChange: () => undefined},
      },
    },
    {
      id: 'long-label',
      label: 'Long words',
      props: {label: 'Collapse the navigation menu to icons only'},
    },
    {id: 'non-latin', label: 'Chinese words', props: {label: '收起菜单'}},
    {id: 'arabic', label: 'Arabic words', props: {label: 'طي القائمة'}},
    {
      id: 'small-labelled',
      label: 'Small with words',
      props: {size: 'sm', label: 'Collapse'},
    },
    {
      id: 'large-labelled',
      label: 'Large with words',
      props: {size: 'lg', label: 'Collapse'},
    },
    {
      id: 'no-config',
      label: 'Without a collapsible config',
      render: props => <SideNavCollapseButton {...props} />,
    },
    {
      id: 'custom-long',
      label: 'Custom content, long words',
      example: 'custom-content',
      props: {
        children: (
          <Text>Hide the navigation menu and show the page full width</Text>
        ),
      },
    },
  ],
});
