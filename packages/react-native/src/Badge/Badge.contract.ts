// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Badge/Badge.doc.mjs) with this library's additions (./Badge.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   icon (icon slot declared ahead of upstream, DECISIONS A1 (upstream-gaps G1))
//   accessibilityLabel (a count badge that reads more than "3": the web hides the words after the count (" unread") in a VisuallyHidden span; React Native has no hidden text inside a read-only element, so the badge takes its spoken name)
//   appearance (Core Badge only fills; an outline look (no fill, a stroke in the variant's border colour) is orthogonal to the colour, so it is its own prop rather than a fifteenth variant)
// library additions (core does not document them; offered on iOS and Android): accessibilityLabel, appearance
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** Badge core contract: shared by iOS and Android. */
export interface BadgeCoreProps extends AstryxSharedBaseProps {
  /** Visual style variant. Semantic variants (neutral, info, success, warning, error) use solid backgrounds. Non-semantic color variants use tinted backgrounds with colored text for categorization and tagging. */
  variant?:
    | 'neutral'
    | 'info'
    | 'success'
    | 'warning'
    | 'error'
    | 'blue'
    | 'cyan'
    | 'green'
    | 'orange'
    | 'pink'
    | 'purple'
    | 'red'
    | 'teal'
    | 'yellow';
  /** Badge text content. A badge is one line and at least as tall as that line of its label, so it grows with its text (a larger text size); it is as wide as its label, so it does not stretch to fill a grid cell or a stack; a label wider than the space available is cut with an ellipsis rather than escaping its container; a string or number label is also set as the badge's title so the full text stays reachable on hover. */
  label: string;
  /** Optional leading icon. */
  icon?: IconName;
  /** What screen readers say for the badge instead of its label, when the label alone is not enough ("3 unread" for a badge that shows 3). */
  accessibilityLabel?: string;
  /** How the badge is drawn: 'filled' (the variant's fill, as core Badge) or 'outline' (no fill: a 1-point stroke and words in the variant's colours, for a muted tag such as Beta after a feature's name). Orthogonal to `variant`, so every colour has both. Default 'filled'. */
  appearance?: 'filled' | 'outline';
}

export const BADGE_CONTRACT: ContractData = {
  name: 'Badge',
  baseTarget: 'root',
  core: {
    variant: {
      kind: 'enum',
      required: false,
      values: [
        'neutral',
        'info',
        'success',
        'warning',
        'error',
        'blue',
        'cyan',
        'green',
        'orange',
        'pink',
        'purple',
        'red',
        'teal',
        'yellow',
      ],
      default: 'neutral',
    },
    label: {kind: 'string', required: true},
    icon: {kind: 'icon', required: false},
    accessibilityLabel: {kind: 'string', required: false},
    appearance: {
      kind: 'enum',
      required: false,
      values: ['filled', 'outline'],
      default: 'filled',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['icon', 'accessibilityLabel', 'appearance'],
  typeOverrides: [],
};
