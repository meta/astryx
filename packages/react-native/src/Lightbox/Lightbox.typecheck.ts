// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Lightbox (rn-library.md section 4). No runtime.
import type {LightboxProps} from './Lightbox';

const base = {
  isOpen: true,
  onOpenChange: (isOpen: boolean) => isOpen,
  media: [{src: 'a.png', alt: 'A'}],
};

export const accepted: LightboxProps[] = [
  base,
  {
    ...base,
    media: [{src: 'a.png', alt: 'A', caption: null, type: 'video'}],
    index: 0,
    onIndexChange: (index: number) => index,
    hasZoom: true,
    defaultIndex: 0,
    hasAutoPlay: true,
    id: 'l',
    isHidden: false,
  },
];

export const rejected: LightboxProps[] = [
  // prettier-ignore
  // @ts-expect-error media is required
  {isOpen: true, onOpenChange: base.onOpenChange},
  // prettier-ignore
  // @ts-expect-error a single media object is core's other form; the RN contract takes an array (typeOverrides)
  {...base, media: {src: 'a.png', alt: 'A'}},
  // prettier-ignore
  // @ts-expect-error alt is required on every item
  {...base, media: [{src: 'a.png'}]},
  // prettier-ignore
  // @ts-expect-error type is image | video
  {...base, media: [{src: 'a.png', alt: 'A', type: 'audio'}]},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {...base, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {...base, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {...base, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {...base, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {...base, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a platform override
  {...base, accessibilityLabel: 'x'},
];
