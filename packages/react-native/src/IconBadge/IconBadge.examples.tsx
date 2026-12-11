// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {IconBadge, type IconBadgeProps} from './IconBadge';

export const examples = defineExamples<IconBadgeProps>({
  name: 'IconBadge',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core and lab have no anchored badge; the contract is this library’s own (core Badge’s variants and icon slot kept), not a core contract.',
    },
    {
      kind: 'missing',
      text: 'Without `label`, an anchor that is its own control (an IconButton) keeps its own name, and the badge words are a separate element after it rather than part of its name.',
    },
    {
      kind: 'missing',
      text: 'A count change is not announced; screen readers hear the new count when they reach the element.',
    },
    {
      kind: 'missing',
      text: 'The badge does not animate in, out or between counts.',
    },
    {
      kind: 'missing',
      text: 'Not the platform’s tab-bar badge: a native tab bar draws its own (the navigation tier’s tabs set it).',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant', 'placement'],
  examples: [
    {
      id: 'default',
      title: 'Count on an icon, read with its anchor',
      description:
        'With `label`, anchor and badge read as one: “Messages, 3 new”.',
      props: {count: 3, label: 'Messages'},
      source:
        '<IconBadge count={3} label="Messages">\n  <Icon icon="comment" size="lg" />\n</IconBadge>',
      render: props => (
        <IconBadge count={3} label="Messages" {...props}>
          <Icon icon="comment" size="lg" />
        </IconBadge>
      ),
    },
    {
      id: 'button',
      title: 'One button: anchor and badge',
      props: {count: 5, label: 'Notifications'},
      source:
        '<IconBadge count={5} label="Notifications" onClick={() => …}>\n  <Icon icon="bell" size="lg" />\n</IconBadge>',
      render: props => (
        <IconBadge
          count={5}
          label="Notifications"
          onClick={() => undefined}
          {...props}>
          <Icon icon="bell" size="lg" />
        </IconBadge>
      ),
    },
    {
      id: 'anchors',
      title: 'On an avatar and on an IconButton',
      description:
        'The IconButton keeps its own name; the badge words follow it.',
      props: {},
      source:
        '<HStack gap={4}>\n  <IconBadge isDot variant="success" label="Ada Park" badgeLabel="Online">\n    <Avatar name="Ada Park" />\n  </IconBadge>\n  <IconBadge count={2}>\n    <IconButton label="Inbox" icon="archive" variant="ghost" />\n  </IconBadge>\n</HStack>',
      render: props => (
        <HStack gap={4} vAlign="center">
          <IconBadge
            isDot
            variant="success"
            label="Ada Park"
            badgeLabel="Online"
            {...props}>
            <Avatar name="Ada Park" />
          </IconBadge>
          <IconBadge count={2} {...props}>
            <IconButton
              label="Inbox"
              icon="archive"
              variant="ghost"
              onClick={() => undefined}
            />
          </IconBadge>
        </HStack>
      ),
    },
  ],
  stories: [
    {id: 'over-cap', label: 'Over the cap', props: {count: 120}},
    {id: 'custom-cap', label: 'Custom cap of 9', props: {count: 12, max: 9}},
    {id: 'dot', label: 'Dot', props: {isDot: true}},
    {
      id: 'glyph',
      label: 'Check glyph',
      props: {glyph: 'check', variant: 'success', badgeLabel: 'Downloaded'},
    },
    {id: 'zero', label: 'Zero count', props: {count: 0}},
    {
      id: 'no-count',
      label: 'No count, no dot',
      render: ({count: _count, ...props}) => (
        <IconBadge label="Messages" {...props}>
          <Icon icon="comment" size="lg" />
        </IconBadge>
      ),
    },
    {id: 'one', label: 'Count of one', props: {count: 1}},
    {
      id: 'huge-count',
      label: 'Six-digit count under a high cap',
      props: {count: 123456, max: 999999},
    },
    {
      id: 'dot-and-count',
      label: 'Dot and count together',
      props: {isDot: true, count: 5},
    },
    {
      id: 'glyph-and-count',
      label: 'Glyph and count together',
      props: {glyph: 'check', count: 5, variant: 'success'},
    },
    {
      id: 'error-dot',
      label: 'Error dot',
      props: {isDot: true, variant: 'error', badgeLabel: 'Sync failed'},
    },
    {
      id: 'long-label',
      label: 'Long anchor label',
      props: {
        label:
          'Messages from the design systems team and the weekly review channel',
      },
    },
    {
      id: 'long-badge-label',
      label: 'Long badge words',
      props: {
        badgeLabel:
          'Three new messages since you last opened this conversation',
      },
    },
    {
      id: 'non-latin-label',
      label: 'Non-Latin label',
      props: {label: 'الرسائل', badgeLabel: '3 جديدة'},
    },
    {
      id: 'button-over-cap',
      label: 'Button, over the cap',
      example: 'button',
      props: {count: 1000},
    },
    {
      id: 'bottom-start',
      label: 'Bottom start',
      props: {placement: 'bottom-start'},
    },
    {
      id: 'tiny-anchor',
      label: 'Large count on a tiny icon',
      props: {count: 99},
      render: props => (
        <IconBadge {...props}>
          <Icon icon="comment" size="xsm" />
        </IconBadge>
      ),
    },
    {
      id: 'large-avatar',
      label: 'On a large avatar',
      props: {count: 8, label: 'Ada Park'},
      render: props => (
        <IconBadge {...props}>
          <Avatar name="Ada Park" size="xl" />
        </IconBadge>
      ),
    },
    {
      id: 'many-in-a-row',
      label: 'Ten badges in a row',
      render: props => (
        <HStack gap={3} wrap="wrap">
          {Array.from({length: 10}, (_, index) => (
            <IconBadge
              key={index}
              {...props}
              count={index * 11}
              label={`Folder ${index + 1}`}>
              <Icon icon="comment" size="lg" />
            </IconBadge>
          ))}
        </HStack>
      ),
    },
  ],
});
