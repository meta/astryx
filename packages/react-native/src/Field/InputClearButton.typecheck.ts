// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for InputClearButton (rn-library.md section 4). No runtime.
import type {InputClearButtonProps} from './InputClearButton';

export const accepted: InputClearButtonProps[] = [
  {label: 'Clear, Search', onClick: () => undefined, id: 'c', isHidden: false},
];

export const rejected: InputClearButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error onClick is required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error label is required
  {onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onClick takes no event (a press)
  {label: 'x', onClick: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error iconClassName is web-only
  {label: 'x', onClick: () => undefined, iconClassName: 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', onClick: () => undefined, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', onClick: () => undefined, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', onClick: () => undefined, className: 'x'},
  // onPress is the same press as onClick: either one satisfies the required press
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', onClick: () => undefined, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', onClick: () => undefined, accessibilityLabel: 'x'},
];
