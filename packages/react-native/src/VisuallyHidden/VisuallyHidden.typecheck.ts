// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for VisuallyHidden (rn-library.md section 4). No runtime.
import type {VisuallyHiddenProps} from './VisuallyHidden';

export const accepted: VisuallyHiddenProps[] = [
  {children: 'Filters'},
  {},
  {children: 'Filters', id: 'group-name', isHidden: false},
];

export const rejected: VisuallyHiddenProps[] = [
  // prettier-ignore
  // @ts-expect-error as is web-only
  {children: 'x', as: 'div'},
  // prettier-ignore
  // @ts-expect-error style is not a prop (it must stay invisible)
  {children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {children: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a platform override; the words are the name
  {children: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error aria-live is web-only (announcements use useAnnounceOnChange)
  {children: 'x', 'aria-live': 'polite'},
];
