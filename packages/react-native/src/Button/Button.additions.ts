// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Button (rn-library.md section 4). The upstream object, packages/native/src/components/Button.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged
// and extended by the icon slot DECISIONS A1 declares ahead of upstream. Its contract is the `.contract.ts` beside it.
import type {LibraryPropSpec, RNAdditions} from '../contract/additions';
import {
  ACCESSIBILITY_HINT_DOC,
  ACCESSIBILITY_LABEL_DOC,
} from '../internal/accessibleNameOverride';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

// Native presentation (library addition; core's Button has no `presentation`): core's date-input vocabulary narrowed to
// the values that apply (src/platform/presentation). Offered on iOS and Android alike.
const presentation: LibraryPropSpec = {
  type: {kind: 'enum', values: ['default', 'native', 'adaptive-native']},
  optional: true,
  doc: "Which control draws the button. 'default': the Astryx button. 'native': the operating system's button (UIButton with a system configuration on iOS, a Material 3 button on Android), falling back to the Astryx button with a development warning where no native host is available. 'adaptive-native': the system button where the platform host is present, else the Astryx button. Omitted: the provider's nativePresentation decides, else 'default'. The props keep their meaning; the system button draws them its own way, without tooltips, theme component overrides or group seams.",
};

export const additions: RNAdditions = {
  name: 'Button',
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
    isIconOnly: 'needs an icon, which has no core slot yet',
  },
  slots: {icon: 'icon'},
  divergesFromUpstream: {
    'aria-expanded':
      "core's own attribute name: the web Button takes aria-expanded as a standard HTML attribute (DropdownMenu's renderTrigger hands it), and core's doc does not list attributes. React Native takes aria-expanded as a boolean and aria-haspopup as 'menu' or 'dialog' (the web also takes true and false, as booleans or strings, and listbox, tree and grid, which no React Native control here opens)",
    'aria-haspopup':
      "core's own attribute name: the web Button takes aria-haspopup as a standard HTML attribute (DropdownMenu's renderTrigger hands it), and core's doc does not list attributes. React Native takes aria-expanded as a boolean and aria-haspopup as 'menu' or 'dialog' (the web also takes true and false, as booleans or strings, and listbox, tree and grid, which no React Native control here opens)",
    onPress: ON_PRESS_REASON,
    icon: 'icon slot declared ahead of upstream, DECISIONS A1',
    presentation:
      "Core's Button has no presentation; the values are core's date-input presentation vocabulary (default, native, adaptive-native)",
    accessibilityLabel:
      "React Native's name: core's Button takes the web's aria-label; distinct spoken names for buttons with the same words",
    accessibilityHint:
      "React Native's name: the spoken result of pressing, in place of the tooltip-derived hint",
    isPressed:
      "for a Like toggle with words: core's Button has no pressed state (the web passes aria-pressed); the name, meaning and accessibility are core ToggleButton's, as IconButton's",
    onPressedChange: "Core ToggleButton's change callback beside isPressed",
    surface:
      "Core Button draws only on its own fill; a labelled control over media (a price or an action on a photo) needs the platform's glass capsule, with IconButton surface's name and meaning",
  },
  libraryProps: {
    'aria-expanded': {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'The web\'s aria-expanded: whether the menu or popover this button opens is showing. Screen readers hear expanded or collapsed (on iOS the button also says collapsed while closed, which React Native\'s view does not say). DropdownMenu\'s renderTrigger hands it, so `renderTrigger={props => <IconButton icon="moreHorizontal" label="More" {...props} />}` says the menu\'s state; for a menu or popover the app opens itself, pass its open state. Leave it undefined for an ordinary button. Inside an AppHeader, the header decides how the button is drawn and what it says. A trigger with aria-expanded or aria-haspopup always draws the Astryx button (presentation native carries no expanded state or popup hint).',
    },
    'aria-haspopup': {
      type: {kind: 'enum', values: ['menu', 'dialog']},
      optional: true,
      doc: "The web's aria-haspopup: what pressing opens. 'menu' gives the hint \"Menu\" (React Native has no popup attribute, so the hint says it) unless the button has its own hint (the menu word comes before a tooltip's words); 'dialog' gives none. DropdownMenu's renderTrigger hands it. Inside an AppHeader, the header decides how the button is drawn and what it says.",
    },
    onPress: ON_PRESS_PROP,
    presentation,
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
    isPressed: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Makes the button a toggle and says whether it is pressed (core ToggleButton): pressed draws ToggleButton’s pressed fill, and screen readers hear a toggle that is on or off. Leave it undefined for an ordinary button. A toggle always draws the Astryx button (presentation native has no pressed state).',
    },
    surface: {
      type: {kind: 'enum', values: ['default', 'glass']},
      optional: true,
      doc: "What the button sits on, as IconButton's surface. 'default': the variant's own fill (core). 'glass': a capsule on the platform's glass material (iOS 26 Liquid Glass where the engine has it, the same glass as IconButton surface='glass'; a translucent fill with a rim otherwise; the opaque surface under Reduce Transparency), at least the touch target tall, its words (and optional leading icon) never cut: it grows with the text. `primary` tints the glass with the accent. For a labelled control that floats over content or media.",
    },
    onPressedChange: {
      type: {kind: 'fn', args: [{kind: 'boolean'}]},
      params: ['isPressed'],
      optional: true,
      doc: 'Called with the next pressed state when a toggle is activated (core ToggleButton), before onClick.',
    },
  },
};
