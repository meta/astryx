// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for RadioListItem (rn-library.md section 4; authored by A §1.2: upstream has no
// components/RadioListItem.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'RadioListItem',
  /** The pressable row (role radio); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Words: a plain-text label names the radio (core's rich ReactNode label, and aria-label with it, stay on the web). */
    label: 'text',
    /** Secondary words below the label; the radio's hint. */
    description: 'text',
    /** A leading part before the radio circle: an Icon or an Avatar (one). */
    startContent: 'content',
    /** Trailing parts after the label: a Badge, a price, a Token (one or two). */
    endContent: 'content',
  },
};
