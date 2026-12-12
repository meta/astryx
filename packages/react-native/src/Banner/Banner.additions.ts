// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Banner (rn-library.md section 4; authored by A §1.2: upstream has no components/Banner.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Banner',
  /** The banner frame (status surface + content surface); `id`/`isHidden` land on it. */
  baseTarget: 'container',
  slots: {
    /** The main message, words (the default dismiss label is built from it). */
    title: 'text',
    /** Detail words under the title. */
    description: 'text',
    /** One glyph by shared icon name replacing the status icon. */
    icon: 'icon',
    /** End-aligned actions in the header: Buttons, an IconButton or a Badge, one or a few. */
    endContent: 'content',
    /** The content surface below the header: Text, lists or other parts, one or many. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  typeOverrides: {
    /** core's `boolean | CollapsibleConfig` mixes kinds; the boolean is the portable part (true: toggle, starting collapsed). */
    collapsible: 'boolean',
  },
};
