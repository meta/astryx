// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Blockquote (rn-library.md section 4). No runtime.
import type {BlockquoteProps} from './Blockquote';

export const accepted: BlockquoteProps[] = [
  {children: 'Quote'},
  {children: 'Quote', cite: 'Someone', id: 'q', isHidden: false},
];

export const rejected: BlockquoteProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {cite: 'Someone'},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {children: 'Quote', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: 'Quote', style: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {children: 'Quote', className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'Quote', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: 'Quote', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: 'Quote', onPress: () => undefined},
];
