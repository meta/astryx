// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ComponentExample} from '../examples/types';
import {Heading} from '../Heading/Heading';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {SegmentedControl, type SegmentedControlProps} from './SegmentedControl';
import {SEGMENTED_CONTROL_CONTRACT} from './SegmentedControl.contract';
import {SegmentedControlItem} from './SegmentedControlItem';

const SUMMARY: Readonly<Record<string, string>> = {
  overview: '4 projects, 2 due this week.',
  activity: '18 updates since Monday.',
  invites: '3 invites waiting for a reply.',
};

/** core's "In a narrow card": equal segments, so only the label too long for its segment ends in an ellipsis. */
function WorkspaceCard(
  props: Partial<SegmentedControlProps>,
): React.JSX.Element {
  const [view, setView] = React.useState('overview');
  return (
    <VStack gap={3}>
      <Heading level={3}>Team workspace</Heading>
      <SegmentedControl
        layout="fill"
        {...props}
        label="Workspace view"
        value={view}
        onChange={setView}>
        <SegmentedControlItem value="overview" label="Overview" />
        <SegmentedControlItem value="activity" label="Activity" />
        <SegmentedControlItem value="invites" label="Pending invites" />
      </SegmentedControl>
      <Text color="secondary">{SUMMARY[view] ?? ''}</Text>
    </VStack>
  );
}

function ViewSwitch(props: Partial<SegmentedControlProps>): React.JSX.Element {
  const [view, setView] = React.useState('list');
  return (
    <SegmentedControl {...props} label="Layout" value={view} onChange={setView}>
      <SegmentedControlItem
        value="list"
        label="List view"
        icon="menu"
        isLabelHidden
      />
      <SegmentedControlItem
        value="grid"
        label="Grid view"
        icon="grid"
        isLabelHidden
      />
      <SegmentedControlItem
        value="calendar"
        label="Calendar view"
        icon="calendar"
        isLabelHidden
      />
    </SegmentedControl>
  );
}

type Segment = {value: string; label: string; isDisabled?: boolean};

/** A control over the given segments, its value kept in the example's state (Storybook stories). */
const withSegments =
  (
    segments: ReadonlyArray<Segment>,
  ): ComponentExample<SegmentedControlProps>['render'] =>
  (props, state) => {
    const [value, setValue] = state.useValue(
      'value',
      props.value ?? segments[0]?.value ?? '',
    );
    return (
      <SegmentedControl
        {...props}
        label={props.label ?? 'Workspace view'}
        value={value ?? ''}
        onChange={setValue}>
        {segments.map(segment => (
          <SegmentedControlItem
            key={segment.value}
            value={segment.value}
            label={segment.label}
            {...(segment.isDisabled ? {isDisabled: true} : null)}
          />
        ))}
      </SegmentedControl>
    );
  };

export const examples = defineExamples<SegmentedControlProps>({
  name: 'SegmentedControl',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The selection moves at once: core’s sliding selection (and its cross-fade under Reduce Motion) is not animated.',
    },
    {
      kind: 'missing',
      text: 'Dragging the selected segment to another one does not carry the selection; a tap selects.',
    },
    {
      kind: 'missing',
      text: 'No arrow-key roving between segments (a single Tab stop): each segment is its own screen-reader and keyboard stop.',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of a segment and is each segment’s accessibility hint; core shows it on hover and keyboard focus.',
    },
    {
      kind: 'platform',
      text: 'At the largest text sizes segments that do not fit move to a new row and fill it; core keeps one row and cuts every label.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size', 'layout'],
  examples: [
    {
      id: 'default',
      title: 'Workspace view',
      props: {
        ...seed<SegmentedControlProps>(
          'SegmentedControl',
          SEGMENTED_CONTROL_CONTRACT,
        ),
        label: 'Workspace view',
        value: 'overview',
      },
      source: [
        '<SegmentedControl',
        '  value="overview"',
        '  label="Workspace view"',
        '  onChange={setValue}',
        '>',
        '  <SegmentedControlItem value="overview" label="Overview" />',
        '  <SegmentedControlItem value="activity" label="Activity" />',
        '  <SegmentedControlItem value="members" label="Members" />',
        '</SegmentedControl>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? 'overview',
        );
        return (
          <SegmentedControl
            {...props}
            label={props.label ?? 'Workspace view'}
            value={value ?? 'overview'}
            onChange={setValue}>
            <SegmentedControlItem value="overview" label="Overview" />
            <SegmentedControlItem value="activity" label="Activity" />
            <SegmentedControlItem value="members" label="Members" />
          </SegmentedControl>
        );
      },
    },
    {
      id: 'narrow-card',
      title: 'In a narrow card',
      description:
        'A label too long for its segment ends in an ellipsis; at large text sizes the segments wrap instead.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Heading level={3}>Team workspace</Heading>',
        '  <SegmentedControl',
        '    layout="fill"',
        '    label="Workspace view"',
        '    value="overview"',
        '    onChange={setValue}',
        '  >',
        '    <SegmentedControlItem value="overview" label="Overview" />',
        '    <SegmentedControlItem value="activity" label="Activity" />',
        '    <SegmentedControlItem value="invites" label="Pending invites" />',
        '  </SegmentedControl>',
        '  <Text color="secondary">',
        '    4 projects, 2 due this week.',
        '  </Text>',
        '</VStack>',
      ].join('\n'),
      render: props => <WorkspaceCard {...props} />,
    },
    {
      id: 'icon-only',
      title: 'Icon-only segments',
      description: 'The label names each segment for screen readers.',
      props: {},
      source: [
        '<SegmentedControl',
        '  label="Layout"',
        '  value="list"',
        '  onChange={setValue}',
        '>',
        '  <SegmentedControlItem',
        '    value="list"',
        '    label="List view"',
        '    icon="menu"',
        '    isLabelHidden',
        '  />',
        '  <SegmentedControlItem',
        '    value="grid"',
        '    label="Grid view"',
        '    icon="grid"',
        '    isLabelHidden',
        '  />',
        '  <SegmentedControlItem',
        '    value="calendar"',
        '    label="Calendar view"',
        '    icon="calendar"',
        '    isLabelHidden',
        '  />',
        '</SegmentedControl>',
      ].join('\n'),
      render: props => <ViewSwitch {...props} />,
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-with-reason',
      label: 'Disabled with a reason',
      props: {isDisabled: true, disabledMessage: 'Available after setup'},
    },
    // Edge cases.
    {id: 'nothing-selected', label: 'Nothing selected', props: {value: ''}},
    {id: 'fill', label: 'Fill the width', props: {layout: 'fill'}},
    {
      id: 'two-segments',
      label: 'Two segments',
      props: {value: 'on'},
      render: withSegments([
        {value: 'on', label: 'On'},
        {value: 'off', label: 'Off'},
      ]),
    },
    {
      id: 'one-segment',
      label: 'One segment',
      props: {value: 'only'},
      render: withSegments([{value: 'only', label: 'Overview'}]),
    },
    {
      id: 'many-segments',
      label: 'Eight segments',
      props: {label: 'Day', value: 'mon'},
      render: withSegments(
        ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'All'].map(day => ({
          value: day.toLowerCase(),
          label: day,
        })),
      ),
    },
    {
      id: 'long-labels',
      label: 'Long labels',
      props: {value: 'overview', layout: 'fill'},
      render: withSegments([
        {value: 'overview', label: 'Overview of every project'},
        {value: 'activity', label: 'Recent activity from your team'},
        {value: 'members', label: 'Members and pending invitations'},
      ]),
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {value: 'a'},
      render: withSegments([
        {value: 'a', label: 'quarterly-report-final-reviewed'},
        {value: 'b', label: 'Draft'},
      ]),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic labels',
      props: {label: '视图', value: 'overview'},
      render: withSegments([
        {value: 'overview', label: '概览'},
        {value: 'activity', label: 'النشاط'},
        {value: 'members', label: '成员'},
      ]),
    },
    {
      id: 'one-disabled-segment',
      label: 'One segment disabled',
      props: {value: 'overview'},
      render: withSegments([
        {value: 'overview', label: 'Overview'},
        {value: 'activity', label: 'Activity', isDisabled: true},
        {value: 'members', label: 'Members'},
      ]),
    },
    {
      id: 'selected-segment-disabled',
      label: 'Selected segment disabled',
      props: {value: 'activity'},
      render: withSegments([
        {value: 'overview', label: 'Overview'},
        {value: 'activity', label: 'Activity', isDisabled: true},
        {value: 'members', label: 'Members'},
      ]),
    },
    {
      id: 'small-fill-disabled',
      label: 'Small, fill, disabled',
      props: {size: 'sm', layout: 'fill', isDisabled: true},
    },
    {
      id: 'large-fill',
      label: 'Large, fill',
      props: {size: 'lg', layout: 'fill'},
    },
    {
      id: 'icon-only-fill',
      label: 'Icon-only, fill',
      example: 'icon-only',
      props: {layout: 'fill'},
    },
    {
      id: 'icon-only-disabled',
      label: 'Icon-only, disabled',
      example: 'icon-only',
      props: {isDisabled: true},
    },
  ],
});
