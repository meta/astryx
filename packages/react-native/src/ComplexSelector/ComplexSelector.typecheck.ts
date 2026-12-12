// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ComplexSelector (rn-library.md section 4). No runtime.
import type {ComplexSelectorProps} from './ComplexSelector';

export const accepted: ComplexSelectorProps[] = [
  {label: 'Range', value: '7d', children: null},
  {
    label: 'Range',
    value: '7d',
    onChange: (_value: string) => undefined,
    children: null,
    triggerLabel: 'Last 7 days',
    placeholder: 'Pick a range',
    isDisabled: false,
    isLoading: false,
    status: {type: 'error', message: 'x'},
    statusVariant: 'detached',
    size: 'sm',
    variant: 'secondary',
    startIcon: 'calendar',
    placement: 'above',
    alignment: 'end',
    onOpenChange: (_isOpen: boolean) => undefined,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: ComplexSelectorProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {value: 'x', children: null},
  // prettier-ignore
  // @ts-expect-error value is required (controlled only)
  {label: 'x', children: null},
  // prettier-ignore
  // @ts-expect-error children is plain content here; core's render function is web-only
  {label: 'x', value: 'x', children: (value: string) => value},
  // prettier-ignore
  // @ts-expect-error value is a string (core's generic Value is narrowed)
  {label: 'x', value: 3, children: null},
  // prettier-ignore
  // @ts-expect-error triggerLabel takes words
  {label: 'x', value: 'x', children: null, triggerLabel: {}},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', value: 'x', children: null, changeAction: () => undefined},
  // prettier-ignore
  // @ts-expect-error renderTrigger is web-only
  {label: 'x', value: 'x', children: null, renderTrigger: () => null},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only
  {label: 'x', value: 'x', children: null, handleRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value: 'x', children: null, width: 200},
  // prettier-ignore
  // @ts-expect-error onClick is web-only (DOM event)
  {label: 'x', value: 'x', children: null, onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onKeyDown is web-only (DOM event)
  {label: 'x', value: 'x', children: null, onKeyDown: () => undefined},
  // prettier-ignore
  // @ts-expect-error contentXstyle is web-only
  {label: 'x', value: 'x', children: null, contentXstyle: {}},
  // prettier-ignore
  // @ts-expect-error containerStyle is web-only
  {label: 'x', value: 'x', children: null, containerStyle: {}},
  // prettier-ignore
  // @ts-expect-error placement is a closed set
  {label: 'x', value: 'x', children: null, placement: 'left'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: 'x', children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop
  {label: 'x', value: 'x', children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {label: 'x', value: 'x', children: null, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: 'x', children: null, accessibilityLabel: 'x'},
];
