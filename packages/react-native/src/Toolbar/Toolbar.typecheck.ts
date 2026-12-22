// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Toolbar (rn-library.md section 4). No runtime.

import type {ToolbarProps} from './Toolbar';

export const accepted: ToolbarProps[] = [
  {label: 'Actions'},
  {
    label: 'Actions',
    startContent: null,
    centerContent: null,
    endContent: null,
    size: 'lg',
    gap: 0.5,
    variant: 'muted',
    dividers: ['top', 'start'],
    id: 't',
    isHidden: false,
  },
];

export const rejected: ToolbarProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {size: 'sm'},
  // prettier-ignore
  // @ts-expect-error orientation is web-only (arrow-key roving focus)
  {label: 'x', orientation: 'vertical'},
  // prettier-ignore
  // @ts-expect-error gap is a spacing step
  {label: 'x', gap: 7},
  // prettier-ignore
  // @ts-expect-error dividers are logical edges
  {label: 'x', dividers: ['left']},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];
