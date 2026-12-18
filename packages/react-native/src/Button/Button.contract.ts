// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Button/Button.doc.mjs) with this library's additions (./Button.additions.ts).
// Written against core 0.7.17.
// web-only, not offered here:
//   type (HTML form submission type)
//   name (HTML form field name)
//   value (a union of different kinds has no Swift or Kotlin form)
//   form (HTML form owner)
//   isIconOnly (needs an icon, which has no core slot yet)
//   children (free-form content; use a typed slot in the core)
//   endContent (a union of different kinds has no Swift or Kotlin form)
//   clickAction (callback returns a value; only void callbacks are portable today)
//   as (web component reference)
//   target (HTML link target)
//   rel (HTML link relationship)
// diverges from upstream:
//   aria-expanded (core's own attribute name: the web Button takes aria-expanded as a standard HTML attribute (DropdownMenu's renderTrigger hands it), and core's doc does not list attributes. React Native takes aria-expanded as a boolean and aria-haspopup as 'menu' or 'dialog' (the web also takes true and false, as booleans or strings, and listbox, tree and grid, which no React Native control here opens))
//   aria-haspopup (core's own attribute name: the web Button takes aria-haspopup as a standard HTML attribute (DropdownMenu's renderTrigger hands it), and core's doc does not list attributes. React Native takes aria-expanded as a boolean and aria-haspopup as 'menu' or 'dialog' (the web also takes true and false, as booleans or strings, and listbox, tree and grid, which no React Native control here opens))
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   icon (icon slot declared ahead of upstream, DECISIONS A1)
//   presentation (Core's Button has no presentation; the values are core's date-input presentation vocabulary (default, native, adaptive-native))
//   accessibilityLabel (React Native's name: core's Button takes the web's aria-label; distinct spoken names for buttons with the same words)
//   accessibilityHint (React Native's name: the spoken result of pressing, in place of the tooltip-derived hint)
//   isPressed (for a Like toggle with words: core's Button has no pressed state (the web passes aria-pressed); the name, meaning and accessibility are core ToggleButton's, as IconButton's)
//   onPressedChange (Core ToggleButton's change callback beside isPressed)
//   surface (Core Button draws only on its own fill; a labelled control over media (a price or an action on a photo) needs the platform's glass capsule, with IconButton surface's name and meaning)
// library additions (core does not document them; offered on iOS and Android): aria-expanded, aria-haspopup, onPress, presentation, accessibilityLabel, accessibilityHint, isPressed, surface, onPressedChange
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** Button core contract: shared by iOS and Android. */
export interface ButtonCoreProps extends AstryxSharedBaseProps {
  /** Accessible label. Rendered as visible text by default; used as aria-label when isIconOnly is true. */
  label: string;
  /** Visual style variant. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  /** Size variant. */
  size?: 'sm' | 'md' | 'lg';
  /** Resting shadow depth for floating buttons (e.g. a FAB). `none` is the default flat button; `low`/`med`/`high` map to the shadow token scale. Ignored inside a ButtonGroup, where elevation is owned by the group. */
  elevation?: 'none' | 'low' | 'med' | 'high';
  /** Shows a loading spinner and blocks re-activation while staying focusable (aria-busy + aria-disabled, not native disabled, so keyboard focus is never dropped mid-action). Announces "Loading" via a live region. */
  isLoading?: boolean;
  /** Keep the button clickable while a clickAction is pending: the spinner and aria-busy still show, but the button is not disabled and the action is not deduped, so a re-click lands and interrupts the in-flight action with a fresh one. */
  isInterruptible?: boolean;
  /** Disables the button. Uses aria-disabled instead of native disabled so the button stays focusable. */
  isDisabled?: boolean;
  /** Icon element rendered before the label text. An Astryx Icon with no explicit size defaults to sm for sm/md buttons and md for lg buttons. */
  icon?: IconName;
  /** Width of the button. Numbers are treated as pixels, strings are used as-is (e.g., '100%' for a full-width button). By default the button sizes to its content, never grows past its container, and truncates its label with an ellipsis when a row is too narrow, showing the full label in a tooltip on keyboard focus; icon-only buttons stay square. Native values: `content` is the web's `"auto"`, `fill` is the web's `"100%"`. */
  width?: 'content' | 'fill';
  /** Tooltip text shown on hover. */
  tooltip?: string;
  /** Standard click handler (passed through from ButtonHTMLAttributes). */
  onClick?: () => void;
  /** When provided, renders the button as a link element (<a> or custom link component). The destination follows the shared navigation rule described on the Link `href` prop. */
  href?: string;
  /** The web's aria-expanded: whether the menu or popover this button opens is showing. Screen readers hear expanded or collapsed (on iOS the button also says collapsed while closed, which React Native's view does not say). DropdownMenu's renderTrigger hands it, so `renderTrigger={props => <IconButton icon="moreHorizontal" label="More" {...props} />}` says the menu's state; for a menu or popover the app opens itself, pass its open state. Leave it undefined for an ordinary button. Inside an AppHeader, the header decides how the button is drawn and what it says. A trigger with aria-expanded or aria-haspopup always draws the Astryx button (presentation native carries no expanded state or popup hint). */
  'aria-expanded'?: boolean;
  /** The web's aria-haspopup: what pressing opens. 'menu' gives the hint "Menu" (React Native has no popup attribute, so the hint says it) unless the button has its own hint (the menu word comes before a tooltip's words); 'dialog' gives none. DropdownMenu's renderTrigger hands it. Inside an AppHeader, the header decides how the button is drawn and what it says. */
  'aria-haspopup'?: 'menu' | 'dialog';
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Which control draws the button. 'default': the Astryx button. 'native': the operating system's button (UIButton with a system configuration on iOS, a Material 3 button on Android), falling back to the Astryx button with a development warning where no native host is available. 'adaptive-native': the system button where the platform host is present, else the Astryx button. Omitted: the provider's nativePresentation decides, else 'default'. The props keep their meaning; the system button draws them its own way, without tooltips, theme component overrides or group seams. */
  presentation?: 'default' | 'native' | 'adaptive-native';
  /** The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: "Approve Ana's request"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out. */
  accessibilityLabel?: string;
  /** What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control. */
  accessibilityHint?: string;
  /** Makes the button a toggle and says whether it is pressed (core ToggleButton): pressed draws ToggleButton’s pressed fill, and screen readers hear a toggle that is on or off. Leave it undefined for an ordinary button. A toggle always draws the Astryx button (presentation native has no pressed state). */
  isPressed?: boolean;
  /** What the button sits on, as IconButton's surface. 'default': the variant's own fill (core). 'glass': a capsule on the platform's glass material (iOS 26 Liquid Glass where the engine has it, the same glass as IconButton surface='glass'; a translucent fill with a rim otherwise; the opaque surface under Reduce Transparency), at least the touch target tall, its words (and optional leading icon) never cut: it grows with the text. `primary` tints the glass with the accent. For a labelled control that floats over content or media. */
  surface?: 'default' | 'glass';
  /** Called with the next pressed state when a toggle is activated (core ToggleButton), before onClick. */
  onPressedChange?: (isPressed: boolean) => void;
}

export const BUTTON_CONTRACT: ContractData = {
  name: 'Button',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['primary', 'secondary', 'ghost', 'destructive'],
      default: 'secondary',
    },
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    elevation: {
      kind: 'enum',
      required: false,
      values: ['none', 'low', 'med', 'high'],
      default: 'none',
    },
    isLoading: {kind: 'boolean', required: false, default: false},
    isInterruptible: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    icon: {kind: 'icon', required: false},
    width: {kind: 'enum', required: false, values: ['content', 'fill']},
    tooltip: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    href: {kind: 'string', required: false},
    'aria-expanded': {kind: 'boolean', required: false},
    'aria-haspopup': {
      kind: 'enum',
      required: false,
      values: ['menu', 'dialog'],
    },
    onPress: {kind: 'fn', required: false},
    presentation: {
      kind: 'enum',
      required: false,
      values: ['default', 'native', 'adaptive-native'],
    },
    accessibilityLabel: {kind: 'string', required: false},
    accessibilityHint: {kind: 'string', required: false},
    isPressed: {kind: 'boolean', required: false},
    surface: {kind: 'enum', required: false, values: ['default', 'glass']},
    onPressedChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {width: {content: 'auto', fill: '100%'}},
  webOnly: [
    'type',
    'name',
    'value',
    'form',
    'isIconOnly',
    'children',
    'endContent',
    'clickAction',
    'as',
    'target',
    'rel',
  ],
  divergesFromUpstream: [
    'aria-expanded',
    'aria-haspopup',
    'onPress',
    'icon',
    'presentation',
    'accessibilityLabel',
    'accessibilityHint',
    'isPressed',
    'onPressedChange',
    'surface',
  ],
  typeOverrides: [],
};
