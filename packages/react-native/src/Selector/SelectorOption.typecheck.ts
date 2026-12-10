// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SelectorOption (rn-library.md section 4). No runtime.
import type {SelectorOptionProps} from './SelectorOption';

export const accepted: SelectorOptionProps[] = [
  {label: 'Apple'},
  {
    label: 'Apple',
    icon: 'check',
    description: 'Crisp',
    layout: 'inline',
    endContent: null,
    id: 'o',
    isHidden: false,
  },
];

export const rejected: SelectorOptionProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {description: 'x'},
  // prettier-ignore
  // @ts-expect-error label is a text slot (words), not an element
  {label: {}},
  // prettier-ignore
  // @ts-expect-error icon takes an icon name
  {label: 'x', icon: {}},
  // prettier-ignore
  // @ts-expect-error layout is a closed set
  {label: 'x', layout: 'grid'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {label: 'x', testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', xstyle: {}},
];
