// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Citation (rn-library.md section 4). No runtime.
import type {CitationProps} from './Citation';

export const accepted: CitationProps[] = [
  {source: {title: 'Astryx'}, number: 1},
  {
    source: {
      title: 'Astryx',
      url: 'https://example.com',
      src: 'https://example.com/icon.png',
    },
    number: 2,
    variant: 'number',
    id: 'c',
    isHidden: false,
  },
];

export const rejected: CitationProps[] = [
  // prettier-ignore
  // @ts-expect-error source is required
  {number: 1},
  // prettier-ignore
  // @ts-expect-error number is required
  {source: {title: 'Astryx'}},
  // prettier-ignore
  // @ts-expect-error the source needs a title
  {source: {url: 'https://example.com'}, number: 1},
  // prettier-ignore
  // @ts-expect-error the source icon node is web-only (free-form content)
  {source: {title: 'Astryx', icon: null}, number: 1},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {source: {title: 'Astryx'}, number: 1, variant: 'chip'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {source: {title: 'Astryx'}, number: 1, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {source: {title: 'Astryx'}, number: 1, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {source: {title: 'Astryx'}, number: 1, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {source: {title: 'Astryx'}, number: 1, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {source: {title: 'Astryx'}, number: 1, className: 'x'},
];
