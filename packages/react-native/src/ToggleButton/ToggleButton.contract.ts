// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/ToggleButton/ToggleButton.doc.mjs) with this library's additions (./ToggleButton.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   pressedChangeAction (callback returns a value; only void callbacks are portable today)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream:
//   icon (icon slot declared ahead of upstream (core types it as free-form content), DECISIONS A1)
//   pressedIcon (icon slot declared ahead of upstream (core types it as free-form content), DECISIONS A1)
//   accessibilityLabel (React Native's name: the spoken name in place of `label` (core takes the web's aria-label))
//   accessibilityHint (React Native's name: the spoken result of pressing, in place of the tooltip-derived hint)
// library additions (core does not document them; offered on iOS and Android): accessibilityLabel, accessibilityHint
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** ToggleButton core contract: shared by iOS and Android. */
export interface ToggleButtonCoreProps extends AstryxSharedBaseProps {
  /** Accessible label for the button. Used as visible text, or as aria-label for icon-only buttons. */
  label: string;
  /** Whether the button is currently pressed. Ignored for a ToggleButtonGroup member with a value. */
  isPressed?: boolean;
  /** Called synchronously when pressed state should change. Receives the next state and the click event; call event.preventDefault() to skip pressedChangeAction. Without an Action, the callback produces no Action-pending feedback. Ignored for a ToggleButtonGroup member with a value. */
  onPressedChange?: (isPressed: boolean) => void;
  /** Button size. Defaults to group size when inside a group. */
  size?: 'sm' | 'md' | 'lg';
  /** Resting shadow depth for floating (FAB-style) toggle buttons, mirroring Button. `none` is the default flat button; `low`/`med`/`high` map to the shadow token scale. Applies inside a ToggleButtonGroup as well — grouped children retain their own elevation. */
  elevation?: 'none' | 'low' | 'med' | 'high';
  /** Whether the button is disabled. */
  isDisabled?: boolean;
  /** Whether the button shows a loading spinner. */
  isLoading?: boolean;
  /** Icon element. When provided without children, button becomes icon-only with tooltip from label. */
  icon?: IconName;
  /** When true, renders as a square icon-only button with `label` as the aria-label and an automatic tooltip from the label. */
  isIconOnly?: boolean;
  /** Icon shown when pressed. Falls back to icon if not provided. */
  pressedIcon?: IconName;
  /** Visible content. If omitted with icon, button becomes icon-only. */
  children?: string;
  /** Tooltip text shown on hover. */
  tooltip?: string;
  /** Value identifier when used inside ToggleButtonGroup. Required in groups. */
  value?: string;
  /** The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: "Approve Ana's request"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out. */
  accessibilityLabel?: string;
  /** What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control. */
  accessibilityHint?: string;
}

export const TOGGLE_BUTTON_CONTRACT: ContractData = {
  name: 'ToggleButton',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    isPressed: {kind: 'boolean', required: false},
    onPressedChange: {kind: 'fn', required: false},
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
    isDisabled: {kind: 'boolean', required: false, default: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    icon: {kind: 'icon', required: false},
    isIconOnly: {kind: 'boolean', required: false, default: false},
    pressedIcon: {kind: 'icon', required: false},
    children: {kind: 'string', required: false},
    tooltip: {kind: 'string', required: false},
    value: {kind: 'string', required: false},
    accessibilityLabel: {kind: 'string', required: false},
    accessibilityHint: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['pressedChangeAction', 'data-testid'],
  divergesFromUpstream: [
    'icon',
    'pressedIcon',
    'accessibilityLabel',
    'accessibilityHint',
  ],
  typeOverrides: [],
};
