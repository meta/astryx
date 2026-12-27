// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatToolCalls (rn-library.md section 4). No runtime.
import type {ChatToolCallsProps} from './ChatToolCalls';

export const accepted: ChatToolCallsProps[] = [
  {calls: []},
  {
    calls: [{name: 'a', status: 'running', additions: 1}],
    label: 'x',
    isExpanded: true,
    onExpandedChange: () => undefined,
    id: 't',
    isHidden: false,
  },
  {calls: [{name: 'a'}], defaultIsExpanded: true},
];

export const rejected: ChatToolCallsProps[] = [
  // prettier-ignore
  // @ts-expect-error calls is required
  {},
  // prettier-ignore
  // @ts-expect-error status is a closed union
  {calls: [{name: 'a', status: 'done'}]},
  // prettier-ignore
  // @ts-expect-error node is not portable
  {calls: [{name: 'a', node: {}}]},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {calls: [], xstyle: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {calls: [], onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {calls: [], testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {calls: [], accessibilityLabel: 'x'},
];
