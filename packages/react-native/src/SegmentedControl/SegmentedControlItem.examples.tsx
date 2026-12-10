// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {SegmentedControl} from './SegmentedControl';
import {
  SegmentedControlItem,
  type SegmentedControlItemProps,
} from './SegmentedControlItem';
import {SEGMENTED_CONTROL_ITEM_CONTRACT} from './SegmentedControlItem.contract';

/** The playground wrapper (core: a SegmentedControl with value "item-1" and label "Segmented control"), plus a neighbour. */
function InControl(
  props: Partial<SegmentedControlItemProps>,
): React.JSX.Element {
  const [value, setValue] = React.useState('item-1');
  return (
    <SegmentedControl
      label="Segmented control"
      value={value}
      onChange={setValue}>
      <SegmentedControlItem
        {...props}
        value={props.value ?? 'item-1'}
        label={props.label ?? 'Item'}
      />
      <SegmentedControlItem value="item-2" label="Other" />
    </SegmentedControl>
  );
}

export const examples = defineExamples<SegmentedControlItemProps>({
  name: 'SegmentedControlItem',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Segment in a control',
      props: {
        ...seed<SegmentedControlItemProps>(
          'SegmentedControlItem',
          SEGMENTED_CONTROL_ITEM_CONTRACT,
        ),
      },
      source: [
        '<SegmentedControl',
        '  label="Segmented control"',
        '  value="item-1"',
        '  onChange={setValue}',
        '>',
        '  <SegmentedControlItem value="item-1" label="Item" />',
        '  <SegmentedControlItem value="item-2" label="Other" />',
        '</SegmentedControl>',
      ].join('\n'),
      render: props => <InControl {...props} />,
    },
  ],
  stories: [
    {id: 'unselected', label: 'Not selected', props: {value: 'item-3'}},
    {id: 'icon', label: 'Icon', props: {icon: 'calendar'}},
    {
      id: 'icon-only',
      label: 'Icon only',
      props: {icon: 'calendar', isLabelHidden: true, label: 'Calendar'},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    // Edge cases.
    {
      id: 'long-label',
      label: 'Long label',
      props: {label: 'Everything shared with the whole organization'},
    },
    {
      id: 'icon-long-label',
      label: 'Icon and long label',
      props: {icon: 'calendar', label: 'Upcoming events this month'},
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {label: 'quarterly-financial-report-final'},
    },
    {id: 'non-latin', label: 'Chinese label', props: {label: '日历'}},
    {id: 'arabic', label: 'Arabic label', props: {label: 'التقويم'}},
    {
      id: 'disabled-unselected',
      label: 'Disabled, not selected',
      props: {isDisabled: true, value: 'item-3'},
    },
    {
      id: 'disabled-icon',
      label: 'Disabled with an icon',
      props: {isDisabled: true, icon: 'calendar'},
    },
    {
      id: 'icon-only-unselected',
      label: 'Icon only, not selected',
      props: {
        icon: 'calendar',
        isLabelHidden: true,
        label: 'Calendar',
        value: 'item-3',
      },
    },
    {
      id: 'single-character',
      label: 'Single-character label',
      props: {label: 'A'},
    },
  ],
});
