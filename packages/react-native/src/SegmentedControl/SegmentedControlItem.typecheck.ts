// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SegmentedControlItem (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {SegmentedControlItemProps} from './SegmentedControlItem';

export const accepted: SegmentedControlItemProps[] = [
  {value: 'a', label: 'All'},
  {
    value: 'x',
    label: 'x',
    isLabelHidden: true,
    icon: 'calendar',
    isDisabled: true,
    id: 'i',
    isHidden: false,
  },
];

export const rejected: SegmentedControlItemProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required (the segment's name)
  {value: 'a'},
  // prettier-ignore
  // @ts-expect-error icon is a shared icon name, not free-form content
  {value: 'a', label: 'x', icon: {node: true}},
  // prettier-ignore
  // @ts-expect-error icon names come from the icon registry
  {value: 'a', label: 'x', icon: 'not-an-icon'},
  // prettier-ignore
  // @ts-expect-error a segment has no onChange of its own: the control owns the selection
  {value: 'a', label: 'x', onChange: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {value: 'a', label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {value: 'a', label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {value: 'a', label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {value: 'a', label: 'x', accessibilityLabel: 'x'},
];
