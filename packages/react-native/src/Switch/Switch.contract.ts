// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Switch/Switch.doc.mjs) with this library's additions (./Switch.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
//   changeAction (callback returns a value; only void callbacks are portable today)
//   htmlName (HTML attribute)
//   onFocus (callback argument: DOM event)
//   onBlur (callback argument: DOM event)
//   width (CSS length)
// diverges from upstream:
//   labelIcon (icon slot declared ahead of upstream, DECISIONS A1)
//   isBackSwipeAllowed (Core runs in a browser, where no system back swipe competes with a drag; on iOS and Android the drawn switch's track owns the drags that start on it, and this gives them back to the back gestures)
// library additions (core does not document them; offered on iOS and Android): isBackSwipeAllowed
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** Switch core contract: shared by iOS and Android. */
export interface SwitchCoreProps extends AstryxSharedBaseProps {
  /** Label text for the switch (always rendered for accessibility). */
  label: string;
  /** Whether the switch is on or off. */
  value: boolean;
  /** Callback fired when the switch state changes. */
  onChange?: (checked: boolean) => void;
  /** Whether the switch is in a loading state, showing a spinner inside the thumb. */
  isLoading?: boolean;
  /** Visually hides the label while keeping it accessible to screen readers. */
  isLabelHidden?: boolean;
  /** Description text displayed below the label. */
  description?: string;
  /** Whether the switch is disabled. */
  isDisabled?: boolean;
  /** Size variant controlling track and thumb dimensions. sm (32x20px) matches sm checkbox/radio vertical rhythm; md (40x24px, default) matches md checkbox/radio vertical rhythm. */
  size?: 'sm' | 'md';
  /** Explains why the switch is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the switch focusable via aria-disabled (toggling stays blocked). Use this instead of wrapping a disabled Switch in Tooltip. Disabled controls swallow the hover events an external Tooltip needs. */
  disabledMessage?: string;
  /** Whether the field is optional. Mutually exclusive with isRequired. */
  isOptional?: boolean;
  /** Whether the switch is required. Mutually exclusive with isOptional. */
  isRequired?: boolean;
  /** Status indicator with type and message. Displays a colored message box below the switch and sets aria-invalid when type is "error". */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** Icon displayed before the label text. See `astryx docs icons` for valid semantic names. */
  labelIcon?: IconName;
  /** Tooltip text shown in an info icon at the end of the label. */
  labelTooltip?: string;
  /** The drawn switch's track owns a drag that starts on it (the thumb follows the finger): iOS's content-wide back swipe and a navigator's horizontal gestures leave it alone. True gives them back: the back gestures win and the thumb only follows a drag they do not take. Default false. */
  isBackSwipeAllowed?: boolean;
}

/** Switch android contract: offered only in the android view. */
export interface SwitchAndroidProps {
  /** Which side of the switch the label appears on. "start" places the label before the switch. */
  labelPosition?: 'start' | 'end';
  /** Spacing behavior between label and switch. "hug" places them next to each other; "spread" pushes them to opposite ends of the container (full width). */
  labelSpacing?: 'hug' | 'spread';
}

export const SWITCH_CONTRACT: ContractData = {
  name: 'Switch',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'boolean', required: true},
    onChange: {kind: 'fn', required: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    disabledMessage: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    status: {kind: 'record', required: false},
    labelIcon: {kind: 'icon', required: false},
    labelTooltip: {kind: 'string', required: false},
    isBackSwipeAllowed: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: ['labelPosition', 'labelSpacing']},
  projections: {},
  webOnly: ['ref', 'changeAction', 'htmlName', 'onFocus', 'onBlur', 'width'],
  divergesFromUpstream: ['labelIcon', 'isBackSwipeAllowed'],
  typeOverrides: [],
};
