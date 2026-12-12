// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatDictationButton (rn-library.md section 4). No runtime.
import type {ChatDictationButtonProps} from './ChatDictationButton';

export const accepted: ChatDictationButtonProps[] = [
  {},
  {
    size: 'sm',
    isHiddenWhenUnsupported: false,
    label: 'Dictate',
    id: 'd',
    isHidden: false,
  },
];

export const rejected: ChatDictationButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error dictation (the Web Speech state) is web-only
  {dictation: {}},
  // prettier-ignore
  // @ts-expect-error size is a closed union
  {size: 'lg'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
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
