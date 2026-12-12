// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ListItem (rn-library.md section 4). No runtime.
import type {ListItemProps} from './ListItem';

export const accepted: ListItemProps[] = [
  {label: 'Row'},
  {label: 'Row', onLongPress: () => undefined, stateLabel: 'Now playing'},
  {
    label: 'Row',
    labelEndContent: null,
    toggle: {isOn: true, onChange: () => undefined},
  },
  {
    label: 'Row',
    description: 'More',
    startContent: null,
    endContent: null,
    onClick: () => undefined,
    href: '/x',
    align: 'first-line',
    isDisabled: false,
    isSelected: true,
    id: 'i',
    isHidden: false,
  },
  {
    label: 'Row',
    swipeActions: {
      trailing: [
        {
          label: 'Archive',
          onActivate: () => undefined,
          variant: 'destructive',
          hasRemoval: true,
        },
      ],
    },
    swipeBehavior: 'commit',
  },
];

export const rejected: ListItemProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {description: 'x'},
  // prettier-ignore
  // @ts-expect-error the label is words (a text slot)
  {label: {}},
  // prettier-ignore
  // @ts-expect-error align is a closed set
  {label: 'x', align: 'baseline'},
  // prettier-ignore
  // @ts-expect-error interactiveRef is web-only
  {label: 'x', interactiveRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error target is web-only
  {label: 'x', target: '_blank'},
  // prettier-ignore
  // @ts-expect-error rel is web-only
  {label: 'x', rel: 'noopener'},
  // prettier-ignore
  // @ts-expect-error a swipe action needs onActivate
  {label: 'x', swipeActions: {trailing: [{label: 'Archive'}]}},
  // prettier-ignore
  // @ts-expect-error a swipe action variant is a closed set
  {label: 'x', swipeActions: {leading: [{label: 'Flag', onActivate: () => undefined, variant: 'warning'}]}},
  // prettier-ignore
  // @ts-expect-error swipeBehavior is a closed set
  {label: 'x', swipeBehavior: 'dismiss'},
  // prettier-ignore
  // @ts-expect-error onClick receives no event
  {label: 'x', onClick: (event: {nativeEvent: unknown}) => event},
  // onPress is the same press as onClick: either name type-checks
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];
