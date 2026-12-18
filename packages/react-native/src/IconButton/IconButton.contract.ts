// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/IconButton/IconButton.doc.mjs) with this library's additions (./IconButton.additions.ts).
// Written against core 0.7.17.
// web-only, not offered here:
//   clickAction (callback returns a value; only void callbacks are portable today)
//   type (HTML form submission type)
//   name (HTML form field name)
//   value (a union of different kinds has no Swift or Kotlin form)
//   form (HTML form owner)
//   as (web component reference)
//   target (HTML link target)
//   rel (HTML link relationship)
// diverges from upstream:
//   aria-expanded (core's own attribute name: the web IconButton takes aria-expanded as a standard HTML attribute (DropdownMenu's renderTrigger hands it), and core's doc does not list attributes. React Native takes aria-expanded as a boolean and aria-haspopup as 'menu' or 'dialog' (the web also takes true and false, as booleans or strings, and listbox, tree and grid, which no React Native control here opens))
//   aria-haspopup (core's own attribute name: the web IconButton takes aria-haspopup as a standard HTML attribute (DropdownMenu's renderTrigger hands it), and core's doc does not list attributes. React Native takes aria-expanded as a boolean and aria-haspopup as 'menu' or 'dialog' (the web also takes true and false, as booleans or strings, and listbox, tree and grid, which no React Native control here opens))
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   icon (icon slot declared ahead of upstream, DECISIONS A1; it also takes a React element (core types it ReactNode: an Astryx Icon element or an SVG component))
//   size (library value `xl`: core's sizes stop at lg (an element-size square with a md glyph); media transport rows need a larger square and glyph)
//   isPressed (Core IconButton has no toggle state; the name, meaning and accessibility are core ToggleButton’s, for icon-only toggles such as Like and Save)
//   onPressedChange (Core ToggleButton’s callback, with the next state only (no event))
//   pressedIcon (Core ToggleButton’s icon shown while pressed (a filled heart or bookmark))
//   count (Core IconButton has no count; engagement rows (Like 12, Reply 3) draw a number beside the glyph inside the same press target and read it after the label)
//   countLabel (With count: the drawn and spoken words in place of the formatted number (a compact 1.2K))
//   surface (Core IconButton draws only on its own fill; a control floating over content or media (a feed’s top bar, a photo viewer, a camera) needs the platform’s glass circle at the touch-target size; a sheet title bar’s close is a small muted circle (`muted`))
//   isCountVisible (With count: false keeps the count spoken but not drawn (a glyph in a navigation bar))
//   hint (The spoken result of pressing (the accessibility hint), in place of the tooltip-derived one)
//   accessibilityLabel (React Native's name: the spoken name in place of `label` (core takes the web's aria-label))
//   accessibilityHint (React Native's name for `hint` (it wins when both are given))
// library values added after core’s:
//   size (xl)
// icon slots that also take a React element (core's slot is ReactNode): icon, pressedIcon
// library additions (core does not document them; offered on iOS and Android): aria-expanded, aria-haspopup, onPress, accessibilityLabel, accessibilityHint, isPressed, onPressedChange, pressedIcon, count, countLabel, surface, isCountVisible, hint
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** IconButton core contract: shared by iOS and Android. */
export interface IconButtonCoreProps extends AstryxSharedBaseProps {
  /** Accessible label. Used as aria-label (not rendered as visible text). */
  label: string;
  /** Icon element rendered inside the button. An Astryx Icon with no explicit size defaults to sm for sm/md buttons and md for lg buttons. */
  icon: IconName | React.ReactElement;
  /** Visual style variant. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  /** Size variant. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Resting shadow depth. The most common FAB shape is an icon-only button, so raise it with `low`/`med`/`high` for a floating action button. `none` is the default flat button. */
  elevation?: 'none' | 'low' | 'med' | 'high';
  /** Shows a loading spinner and blocks re-activation while staying focusable (aria-busy + aria-disabled, not native disabled). */
  isLoading?: boolean;
  /** Disables the button. Uses aria-disabled instead of native disabled so the button stays focusable. */
  isDisabled?: boolean;
  /** Tooltip text shown on hover and keyboard focus. It also describes the button, unless it repeats the button's accessible name. */
  tooltip?: string;
  /** Standard click handler. */
  onClick?: () => void;
  /** Keep the button clickable while a clickAction is pending: the spinner and aria-busy still show, but the button is not disabled and the action is not deduped, so a re-click lands and interrupts the in-flight action with a fresh one. Use it for interruptible actions, not fire-once actions (submit, save, pay). */
  isInterruptible?: boolean;
  /** Width of the button. Numbers are treated as pixels, strings are used as-is. Without it the button keeps its icon-only aspect, square by default; with it the button takes that width. Native values: `content` is the web's `"auto"`, `fill` is the web's `"100%"`. */
  width?: 'content' | 'fill';
  /** When provided, renders the button as a link element (<a> or custom link component). A disabled IconButton still renders a <button>. */
  href?: string;
  /** The web's aria-expanded: whether the menu or popover this button opens is showing. Screen readers hear expanded or collapsed (on iOS the button also says collapsed while closed, which React Native's view does not say). DropdownMenu's renderTrigger hands it, so `renderTrigger={props => <IconButton icon="moreHorizontal" label="More" {...props} />}` says the menu's state; for a menu or popover the app opens itself, pass its open state. Leave it undefined for an ordinary button. Inside an AppHeader, the header decides how the button is drawn and what it says. */
  'aria-expanded'?: boolean;
  /** The web's aria-haspopup: what pressing opens. 'menu' gives the hint "Menu" (React Native has no popup attribute, so the hint says it) unless the button has its own hint (the menu word comes before a tooltip's words); 'dialog' gives none. DropdownMenu's renderTrigger hands it. Inside an AppHeader, the header decides how the button is drawn and what it says. */
  'aria-haspopup'?: 'menu' | 'dialog';
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: "Approve Ana's request"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out. */
  accessibilityLabel?: string;
  /** What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control. Same as `hint`, which it overrides. */
  accessibilityHint?: string;
  /** Makes the button a toggle and says whether it is pressed (core ToggleButton). Pressed draws ToggleButton’s pressed fill and the pressed icon; a ghost toggle with a pressed icon keeps no fill, so a bare glyph (Like, Save) carries the state. Leave it undefined for a plain action. */
  isPressed?: boolean;
  /** Called with the next pressed state when a toggle is activated (core ToggleButton), before onClick. */
  onPressedChange?: (isPressed: boolean) => void;
  /** Icon shown while pressed, typically the filled version of `icon` (core ToggleButton). An icon name or a React element. */
  pressedIcon?: IconName | React.ReactElement;
  /** A number drawn beside the icon, inside the same press target, and read after the label ("Like, 12"); 0 or undefined draws none. Formatted for the locale. */
  count?: number;
  /** The words drawn and read in place of the formatted count (a compact "1.2K"). Only with `count`. */
  countLabel?: string;
  /** What the button sits on. 'default': the variant's own fill (core). 'glass': a circle on the platform's glass material (iOS 26 Liquid Glass where the engine has it; a translucent fill otherwise; the opaque surface under Reduce Transparency), at least the touch target (44 pt; `xl` 48 pt) with a md glyph (`lg`: the 32 dp glyph frame, a sheet Close's xmark; `xl`: lg); on iOS one size at every text size, as the system's glass buttons, with the large content viewer — for controls that float over content or media. `primary` tints the glass with the accent. Place it with `useFloatingInsets()`. 'muted': a 30 pt filled circle for a sheet (the muted fill, or a light overlay where muted is faint on the sheet, as in Neutral dark; Increase Contrast adds a strong edge) with a 16 pt glyph in the secondary icon colour and a 44 pt touch target (keep its container unclipped so the target reaches) — a sheet title bar's close; on iOS one size at every text size. */
  surface?: 'default' | 'glass' | 'muted';
  /** Whether the count is drawn beside the icon (default true). False keeps it in the spoken name ("Comments, 2") without drawing it: a glyph in a navigation bar whose count must not push the title. Only with `count`. */
  isCountVisible?: boolean;
  /** What pressing does, read after the name by a screen reader (the accessibility hint), when the label alone does not say it ("Opens the comments"). Unset: the tooltip, if it says more than the label. */
  hint?: string;
}

export const ICON_BUTTON_CONTRACT: ContractData = {
  name: 'IconButton',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    icon: {kind: 'icon', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['primary', 'secondary', 'ghost', 'destructive'],
      default: 'secondary',
    },
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg', 'xl'],
      default: 'md',
    },
    elevation: {
      kind: 'enum',
      required: false,
      values: ['none', 'low', 'med', 'high'],
      default: 'none',
    },
    isLoading: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    tooltip: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    isInterruptible: {kind: 'boolean', required: false, default: false},
    width: {kind: 'enum', required: false, values: ['content', 'fill']},
    href: {kind: 'string', required: false},
    'aria-expanded': {kind: 'boolean', required: false},
    'aria-haspopup': {
      kind: 'enum',
      required: false,
      values: ['menu', 'dialog'],
    },
    onPress: {kind: 'fn', required: false},
    accessibilityLabel: {kind: 'string', required: false},
    accessibilityHint: {kind: 'string', required: false},
    isPressed: {kind: 'boolean', required: false},
    onPressedChange: {kind: 'fn', required: false},
    pressedIcon: {kind: 'icon', required: false},
    count: {kind: 'number', required: false},
    countLabel: {kind: 'string', required: false},
    surface: {
      kind: 'enum',
      required: false,
      values: ['default', 'glass', 'muted'],
    },
    isCountVisible: {kind: 'boolean', required: false},
    hint: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {width: {content: 'auto', fill: '100%'}},
  webOnly: [
    'clickAction',
    'type',
    'name',
    'value',
    'form',
    'as',
    'target',
    'rel',
  ],
  divergesFromUpstream: [
    'aria-expanded',
    'aria-haspopup',
    'onPress',
    'icon',
    'size',
    'isPressed',
    'onPressedChange',
    'pressedIcon',
    'count',
    'countLabel',
    'surface',
    'isCountVisible',
    'hint',
    'accessibilityLabel',
    'accessibilityHint',
  ],
  typeOverrides: [],
};
