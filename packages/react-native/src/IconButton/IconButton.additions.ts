// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for IconButton (rn-library.md section 4; authored by A §1.2: upstream has no
// components/IconButton.ts). Mirrors upstream Button.ts: a press is `onClick`, `width` projects to content/fill,
// the HTML form and link attributes stay web-only. The icon slot is declared ahead of upstream (DECISIONS A1).
// LIBRARY ADDITIONS (each with its reason below): the icon slot also takes a React element, as core's
// `ReactNode` slot does; a toggle state with core ToggleButton's names (`isPressed`, `onPressedChange`, `pressedIcon`);
// and an `xl` size after core's `sm | md | lg` for media transport rows; `surface`
// "glass", the platform's floating-control look (a 44 pt glass circle; `xl` 48 pt).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ACCESSIBILITY_HINT_DOC,
  ACCESSIBILITY_LABEL_DOC,
} from '../internal/accessibleNameOverride';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'IconButton',
  baseTarget: 'root',
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    accessibilityLabel: "the spoken name, as React Native's accessibilityLabel",
    accessibilityHint:
      "the spoken result of pressing, as React Native's accessibilityHint",
    onPress: ON_PRESS_SAME_MEANING,
  },
  projections: {width: {content: 'auto', fill: '100%'}},
  webOnly: {
    type: 'HTML form submission type',
    name: 'HTML form field name',
    form: 'HTML form owner',
    target: 'HTML link target',
    rel: 'HTML link relationship',
  },
  slots: {icon: 'icon'},
  divergesFromUpstream: {
    'aria-expanded':
      "core's own attribute name: the web IconButton takes aria-expanded as a standard HTML attribute (DropdownMenu's renderTrigger hands it), and core's doc does not list attributes. React Native takes aria-expanded as a boolean and aria-haspopup as 'menu' or 'dialog' (the web also takes true and false, as booleans or strings, and listbox, tree and grid, which no React Native control here opens)",
    'aria-haspopup':
      "core's own attribute name: the web IconButton takes aria-haspopup as a standard HTML attribute (DropdownMenu's renderTrigger hands it), and core's doc does not list attributes. React Native takes aria-expanded as a boolean and aria-haspopup as 'menu' or 'dialog' (the web also takes true and false, as booleans or strings, and listbox, tree and grid, which no React Native control here opens)",
    onPress: ON_PRESS_REASON,
    icon: 'icon slot declared ahead of upstream, DECISIONS A1; it also takes a React element (core types it ReactNode: an Astryx Icon element or an SVG component)',
    size: "library value `xl`: core's sizes stop at lg (an element-size square with a md glyph); media transport rows need a larger square and glyph",
    isPressed:
      'Core IconButton has no toggle state; the name, meaning and accessibility are core ToggleButton’s, for icon-only toggles such as Like and Save',
    onPressedChange:
      'Core ToggleButton’s callback, with the next state only (no event)',
    pressedIcon:
      'Core ToggleButton’s icon shown while pressed (a filled heart or bookmark)',
    count:
      'Core IconButton has no count; engagement rows (Like 12, Reply 3) draw a number beside the glyph inside the same press target and read it after the label',
    countLabel:
      'With count: the drawn and spoken words in place of the formatted number (a compact 1.2K)',
    surface:
      'Core IconButton draws only on its own fill; a control floating over content or media (a feed’s top bar, a photo viewer, a camera) needs the platform’s glass circle at the touch-target size; a sheet title bar’s close is a small muted circle (`muted`)',
    isCountVisible:
      'With count: false keeps the count spoken but not drawn (a glyph in a navigation bar)',
    hint: 'The spoken result of pressing (the accessibility hint), in place of the tooltip-derived one',
    accessibilityLabel:
      "React Native's name: the spoken name in place of `label` (core takes the web's aria-label)",
    accessibilityHint:
      "React Native's name for `hint` (it wins when both are given)",
  },
  libraryValues: {size: ['xl']},
  elementSlots: ['icon', 'pressedIcon'],
  libraryProps: {
    'aria-expanded': {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'The web\'s aria-expanded: whether the menu or popover this button opens is showing. Screen readers hear expanded or collapsed (on iOS the button also says collapsed while closed, which React Native\'s view does not say). DropdownMenu\'s renderTrigger hands it, so `renderTrigger={props => <IconButton icon="moreHorizontal" label="More" {...props} />}` says the menu\'s state; for a menu or popover the app opens itself, pass its open state. Leave it undefined for an ordinary button. Inside an AppHeader, the header decides how the button is drawn and what it says.',
    },
    'aria-haspopup': {
      type: {kind: 'enum', values: ['menu', 'dialog']},
      optional: true,
      doc: "The web's aria-haspopup: what pressing opens. 'menu' gives the hint \"Menu\" (React Native has no popup attribute, so the hint says it) unless the button has its own hint (the menu word comes before a tooltip's words); 'dialog' gives none. DropdownMenu's renderTrigger hands it. Inside an AppHeader, the header decides how the button is drawn and what it says.",
    },
    onPress: ON_PRESS_PROP,
    accessibilityLabel: {
      type: {kind: 'string'},
      optional: true,
      doc: ACCESSIBILITY_LABEL_DOC,
    },
    accessibilityHint: {
      type: {kind: 'string'},
      optional: true,
      doc: `${ACCESSIBILITY_HINT_DOC} Same as \`hint\`, which it overrides.`,
    },
    isPressed: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Makes the button a toggle and says whether it is pressed (core ToggleButton). Pressed draws ToggleButton’s pressed fill and the pressed icon; a ghost toggle with a pressed icon keeps no fill, so a bare glyph (Like, Save) carries the state. Leave it undefined for a plain action.',
    },
    onPressedChange: {
      type: {kind: 'fn', args: [{kind: 'boolean'}]},
      params: ['isPressed'],
      optional: true,
      doc: 'Called with the next pressed state when a toggle is activated (core ToggleButton), before onClick.',
    },
    pressedIcon: {
      type: {kind: 'icon'},
      optional: true,
      doc: 'Icon shown while pressed, typically the filled version of `icon` (core ToggleButton). An icon name or a React element.',
    },
    count: {
      type: {kind: 'number'},
      optional: true,
      doc: 'A number drawn beside the icon, inside the same press target, and read after the label ("Like, 12"); 0 or undefined draws none. Formatted for the locale.',
    },
    countLabel: {
      type: {kind: 'string'},
      optional: true,
      doc: 'The words drawn and read in place of the formatted count (a compact "1.2K"). Only with `count`.',
    },
    surface: {
      type: {kind: 'enum', values: ['default', 'glass', 'muted']},
      optional: true,
      doc: "What the button sits on. 'default': the variant's own fill (core). 'glass': a circle on the platform's glass material (iOS 26 Liquid Glass where the engine has it; a translucent fill otherwise; the opaque surface under Reduce Transparency), at least the touch target (44 pt; `xl` 48 pt) with a md glyph (`lg`: the 32 dp glyph frame, a sheet Close's xmark; `xl`: lg); on iOS one size at every text size, as the system's glass buttons, with the large content viewer — for controls that float over content or media. `primary` tints the glass with the accent. Place it with `useFloatingInsets()`. 'muted': a 30 pt filled circle for a sheet (the muted fill, or a light overlay where muted is faint on the sheet, as in Neutral dark; Increase Contrast adds a strong edge) with a 16 pt glyph in the secondary icon colour and a 44 pt touch target (keep its container unclipped so the target reaches) — a sheet title bar's close; on iOS one size at every text size.",
    },
    isCountVisible: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Whether the count is drawn beside the icon (default true). False keeps it in the spoken name ("Comments, 2") without drawing it: a glyph in a navigation bar whose count must not push the title. Only with `count`.',
    },
    hint: {
      type: {kind: 'string'},
      optional: true,
      doc: 'What pressing does, read after the name by a screen reader (the accessibility hint), when the label alone does not say it ("Opens the comments"). Unset: the tooltip, if it says more than the label.',
    },
  },
};
