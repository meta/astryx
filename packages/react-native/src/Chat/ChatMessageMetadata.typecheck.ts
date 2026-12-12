// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatMessageMetadata (rn-library.md section 4). No runtime.
import type {ChatMessageMetadataProps} from './ChatMessageMetadata';

export const accepted: ChatMessageMetadataProps[] = [
  {},
  {timestamp: 'now', footer: 0, status: 'error', id: 'm', isHidden: false},
];

export const rejected: ChatMessageMetadataProps[] = [
  // prettier-ignore
  // @ts-expect-error status is a closed union
  {status: 'seen'},
  // prettier-ignore
  // @ts-expect-error style is web-only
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
