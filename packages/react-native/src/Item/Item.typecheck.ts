// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Item (rn-library.md section 4). No runtime.
import type {ItemProps} from './Item';

export const accepted: ItemProps[] = [
  {label: 'Row'},
  {label: 'Row', density: 'table'},
  // Library addition: content right after the label (an inline badge).
  {label: 'Row', labelEndContent: null},
  // Library additions (gap wave 2): a hold handler and spoken-only state.
  {
    label: 'Row',
    onClick: () => undefined,
    onLongPress: () => undefined,
    stateLabel: 'Now playing',
  },
  {
    label: 'Row',
    description: 'More',
    marker: null,
    startContent: null,
    endContent: null,
    align: 'first-line',
    density: 'compact',
    labelLines: 1,
    descriptionLines: 2,
    layout: 'inline',
    onClick: () => undefined,
    href: '/x',
    isHighlighted: true,
    isSelected: true,
    isDisabled: false,
    id: 'i',
    isHidden: false,
  },
  {
    label: 'Row',
    swipeActions: {
      leading: [
        {
          label: 'Unread',
          onActivate: async () => undefined,
          icon: null,
          id: 'u',
        },
      ],
      trailing: [
        {
          label: 'Delete',
          onActivate: () => undefined,
          variant: 'destructive',
          isDisabled: true,
        },
      ],
    },
    swipeBehavior: 'reveal',
  },
];

export const rejected: ItemProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {description: 'x'},
  // prettier-ignore
  // @ts-expect-error the label is words (a text slot)
  {label: {}},
  // prettier-ignore
  // @ts-expect-error density is a closed set
  {label: 'x', density: 'dense'},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {label: 'x', as: 'li'},
  // prettier-ignore
  // @ts-expect-error interactiveRef is web-only
  {label: 'x', interactiveRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error target is web-only
  {label: 'x', target: '_blank'},
  // prettier-ignore
  // @ts-expect-error a swipe action needs onActivate
  {label: 'x', swipeActions: {trailing: [{label: 'Archive'}]}},
  // prettier-ignore
  // @ts-expect-error a swipe action variant is a closed set
  {label: 'x', swipeActions: {leading: [{label: 'Flag', onActivate: () => undefined, variant: 'warning'}]}},
  // prettier-ignore
  // @ts-expect-error onClick receives no event
  {label: 'x', onClick: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error onLongPress receives no event
  {label: 'x', onLongPress: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error stateLabel is words
  {label: 'x', stateLabel: true},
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
