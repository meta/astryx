// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Badge (rn-library.md section 4). The upstream object, packages/native/src/components/Badge.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged
// and extended by an icon slot declared ahead of upstream (DECISIONS A1; upstream-gaps G1 lists Badge's).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Badge',
  baseTarget: 'root',
  // Upstream keeps `icon` web-only until the core has an icon slot; RN declares it now (divergesFromUpstream).
  slots: {label: 'text', icon: 'icon'},
  sameMeaning: {
    accessibilityLabel: "the spoken name, as React Native's accessibilityLabel",
  },
  divergesFromUpstream: {
    icon: 'icon slot declared ahead of upstream, DECISIONS A1 (upstream-gaps G1)',
    accessibilityLabel:
      'a count badge that reads more than "3": the web hides the words after the count (" unread") in a VisuallyHidden span; React Native has no hidden text inside a read-only element, so the badge takes its spoken name',
    appearance:
      "Core Badge only fills; an outline look (no fill, a stroke in the variant's border colour) is orthogonal to the colour, so it is its own prop rather than a fifteenth variant",
  },
  libraryProps: {
    accessibilityLabel: {
      type: {kind: 'string'},
      optional: true,
      doc: 'What screen readers say for the badge instead of its label, when the label alone is not enough ("3 unread" for a badge that shows 3).',
    },
    appearance: {
      type: {kind: 'enum', values: ['filled', 'outline']},
      optional: true,
      doc: "How the badge is drawn: 'filled' (the variant's fill, as core Badge) or 'outline' (no fill: a 1-point stroke and words in the variant's colours, for a muted tag such as Beta after a feature's name). Orthogonal to `variant`, so every colour has both. Default 'filled'.",
    },
  },
  libraryDefaults: {appearance: 'filled'},
};
