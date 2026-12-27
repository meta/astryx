// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Carousel (rn-library.md section 4). No runtime.
import type {CarouselProps} from './Carousel';

export const accepted: CarouselProps[] = [
  {children: null},
  {
    children: null,
    gap: 4,
    hasButtons: false,
    hasEdgeFade: false,
    hasLoop: true,
    hasSnap: true,
    padding: 10,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: CarouselProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error gap stops at step 4
  {children: null, gap: 5},
  // prettier-ignore
  // @ts-expect-error aria-label is web-only
  {children: null, 'aria-label': 'Products'},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only (DECISIONS A6)
  {children: null, handleRef: null},
  // prettier-ignore
  // @ts-expect-error ref is not a prop
  {children: null, ref: null},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only
  {children: null, 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, accessibilityLabel: 'x'},
];
