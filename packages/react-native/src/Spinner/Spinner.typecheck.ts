// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Spinner (rn-library.md section 4). No runtime.
import type {SpinnerProps} from './Spinner';

export const accepted: SpinnerProps[] = [
  {},
  {
    size: 'xl',
    shade: 'onMedia',
    label: 'Uploading',
    id: 'spin',
    isHidden: false,
  },
];

export const rejected: SpinnerProps[] = [
  // prettier-ignore
  // @ts-expect-error size is a closed set
  {size: 'xs'},
  // prettier-ignore
  // @ts-expect-error shade is a closed set
  {shade: 'dark'},
  // prettier-ignore
  // @ts-expect-error the label is words (a text slot)
  {label: {}},
  // prettier-ignore
  // @ts-expect-error aria-label is web-only; a label names the spinner
  {'aria-label': 'Loading'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
