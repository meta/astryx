// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ToggleButton (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ToggleButton.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ACCESSIBILITY_HINT_DOC,
  ACCESSIBILITY_LABEL_DOC,
} from '../internal/accessibleNameOverride';

export const additions: RNAdditions = {
  name: 'ToggleButton',
  baseTarget: 'root',
  slots: {
    /** Leading glyph by name. */
    icon: 'icon',
    /** Glyph shown while pressed; falls back to `icon`. */
    pressedIcon: 'icon',
    /** Visible words beside the icon. Omitted with an icon, the button is icon-only and `label` is its name. */
    children: 'text',
  },
  sameMeaning: {
    children: "the component's content, as on the web",
    accessibilityLabel: "the spoken name, as React Native's accessibilityLabel",
    accessibilityHint:
      "the spoken result of pressing, as React Native's accessibilityHint",
  },
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
  divergesFromUpstream: {
    icon: 'icon slot declared ahead of upstream (core types it as free-form content), DECISIONS A1',
    pressedIcon:
      'icon slot declared ahead of upstream (core types it as free-form content), DECISIONS A1',
    accessibilityLabel:
      "React Native's name: the spoken name in place of `label` (core takes the web's aria-label)",
    accessibilityHint:
      "React Native's name: the spoken result of pressing, in place of the tooltip-derived hint",
  },
  libraryProps: {
    accessibilityLabel: {
      type: {kind: 'string'},
      optional: true,
      doc: ACCESSIBILITY_LABEL_DOC,
    },
    accessibilityHint: {
      type: {kind: 'string'},
      optional: true,
      doc: ACCESSIBILITY_HINT_DOC,
    },
  },
};
