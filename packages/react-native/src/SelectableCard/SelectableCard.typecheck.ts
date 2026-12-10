// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SelectableCard (rn-library.md section 4). No runtime.
import type {SelectableCardProps} from './SelectableCard';

const onChange = (isSelected: boolean): boolean => isSelected;

export const accepted: SelectableCardProps[] = [
  {label: 'Pro', isSelected: false, onChange},
  {
    label: 'Pro',
    isSelected: true,
    onChange,
    isDisabled: true,
    children: null,
    padding: 2,
    variant: 'red',
    elevation: 'med',
    id: 's',
    isHidden: true,
  },
];

export const rejected: SelectableCardProps[] = [
  // prettier-ignore
  // @ts-expect-error isSelected and onChange are required (controlled only)
  {label: 'Pro'},
  // prettier-ignore
  // @ts-expect-error onChange is required
  {label: 'Pro', isSelected: true},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', isSelected: true, onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', isSelected: true, onChange, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', isSelected: true, onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', isSelected: true, onChange, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', isSelected: true, onChange, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', isSelected: true, onChange, width: 100},
  // prettier-ignore
  // @ts-expect-error defaultIsSelected does not exist (controlled only)
  {label: 'x', isSelected: true, onChange, defaultIsSelected: true},
];
