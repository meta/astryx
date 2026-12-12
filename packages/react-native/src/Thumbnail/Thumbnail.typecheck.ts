// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Thumbnail (rn-library.md section 4). No runtime.
import type {ThumbnailProps} from './Thumbnail';

export const accepted: ThumbnailProps[] = [
  {},
  {
    src: 'https://example.com/a.jpg',
    alt: 'A beach',
    label: 'beach.jpg',
    onRemove: () => undefined,
    onClick: () => undefined,
  },
  {
    isLoading: true,
    isDisabled: false,
    showRemoveOn: 'always',
    id: 't',
    isHidden: false,
  },
];

export const rejected: ThumbnailProps[] = [
  // prettier-ignore
  // @ts-expect-error showRemoveOn is a closed set
  {showRemoveOn: 'never'},
  // prettier-ignore
  // @ts-expect-error onRemove takes no event
  {onRemove: (event: string) => event},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only
  {'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {xstyle: {}},
  // onPress is the same press as onClick: either name type-checks
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
