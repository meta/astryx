// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Overlay (rn-library.md section 4). No runtime.
import type {OverlayProps} from './Overlay';

export const accepted: OverlayProps[] = [
  {content: null},
  {
    content: null,
    children: null,
    showOn: 'hover-or-focus',
    isOpen: true,
    scrim: 'none',
    position: 'bottom',
    align: 'center',
  },
  {content: null, id: 'overlay', isHidden: false},
];

export const rejected: OverlayProps[] = [
  // prettier-ignore
  // @ts-expect-error content is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error scrim false is the web form; RN uses 'none'
  {content: null, scrim: false},
  // prettier-ignore
  // @ts-expect-error showOn is a closed set
  {content: null, showOn: 'press'},
  // prettier-ignore
  // @ts-expect-error position is a closed set
  {content: null, position: 'start'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {content: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {content: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {content: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {content: null, ref: null},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {content: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {content: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a platform override
  {content: null, accessibilityLabel: 'x'},
];
