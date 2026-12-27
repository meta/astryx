// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Kbd (rn-library.md section 4). No runtime.
import type {KbdProps} from './Kbd';

export const accepted: KbdProps[] = [
  {keys: 'mod+k'},
  {keys: 'esc', id: 'k', isHidden: false},
];

export const rejected: KbdProps[] = [
  // prettier-ignore
  // @ts-expect-error keys is required
  {},
  // prettier-ignore
  // @ts-expect-error keys is a string
  {keys: ['mod', 'k']},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {keys: 'k', className: 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {keys: 'k', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is web-only and not a prop
  {keys: 'k', style: {}},
  // prettier-ignore
  // @ts-expect-error Kbd is display-only: no press handler
  {keys: 'k', onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {keys: 'k', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {keys: 'k', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {keys: 'k', accessibilityLabel: 'x'},
];
