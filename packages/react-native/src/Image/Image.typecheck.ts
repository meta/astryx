// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Image (rn-library.md section 4). No runtime.
import type {ImageProps} from './Image';

export const accepted: ImageProps[] = [
  {src: 'https://example.com/a.jpg', alt: 'Harbour'},
  {
    src: '',
    alt: '',
    fit: 'contain',
    ratio: 4 / 5,
    radius: 'container',
    placeholder: null,
    fallback: null,
    onLoad: () => undefined,
    onError: () => undefined,
  },
  {src: 'x', alt: 'x', fit: 'fill', radius: 'full', id: 'i', isHidden: false},
  {
    src: 'x',
    alt: 'x',
    fit: 'scale-down',
    position: 'top left',
    transition: 0,
    priority: 'high',
    cachePolicy: 'disk',
    autoplay: false,
  },
  {
    src: 'x',
    alt: 'x',
    fit: 'none',
    position: {x: 0.2, y: 1},
    onLoad: info => void info.cacheType,
    onError: info => void info.reason,
  },
  {src: 'x', alt: 'x', placeholder: {blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj'}},
  {
    src: 'x',
    alt: 'x',
    placeholder: {thumbhash: '1QcSHQRnh493V4dIh4eXh1h4kJUI'},
  },
];

export const rejected: ImageProps[] = [
  // prettier-ignore
  // @ts-expect-error alt is required (pass '' for a decorative image)
  {src: 'x'},
  // prettier-ignore
  // @ts-expect-error src is required
  {alt: 'x'},
  // prettier-ignore
  // @ts-expect-error fit is a closed set (AspectRatio's center is not offered)
  {src: 'x', alt: 'x', fit: 'center'},
  // prettier-ignore
  // @ts-expect-error radius names a theme token
  {src: 'x', alt: 'x', radius: 12},
  // prettier-ignore
  // @ts-expect-error source is the RN prop; the contract uses src
  {src: 'x', alt: 'x', source: {uri: 'x'}},
  // prettier-ignore
  // @ts-expect-error onLoad receives the load info, not a string
  {src: 'x', alt: 'x', onLoad: (event: string) => event},
  // prettier-ignore
  // @ts-expect-error position keywords follow CSS object-position
  {src: 'x', alt: 'x', position: 'middle'},
  // prettier-ignore
  // @ts-expect-error a hash placeholder names one hash
  {src: 'x', alt: 'x', placeholder: {blurhash: 'a', thumbhash: 'b'}},
  // prettier-ignore
  // @ts-expect-error cachePolicy is a closed set
  {src: 'x', alt: 'x', cachePolicy: 'forever'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {src: 'x', alt: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {src: 'x', alt: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (alt names the image)
  {src: 'x', alt: 'x', accessibilityLabel: 'x'},
];
