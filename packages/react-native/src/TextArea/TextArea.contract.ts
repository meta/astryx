// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TextArea/TextArea.doc.mjs) with this library's additions (./TextArea.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
//   changeAction (callback returns a value; only void callbacks are portable today)
//   htmlMaxLength (HTML attribute)
//   onPaste (callback argument: DOM event)
//   htmlName (HTML attribute)
//   width (CSS length)
//   autoComplete (HTML autocomplete attribute)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// web-only in the core contract, offered as RN platform props:
//   hasSpellCheck (ios + android)
//   enterKeyHint (ios + android)
//   inputMode (ios + android)
//   autoCapitalize (ios + android)
//   hasAutoCorrect (ios + android)
// diverges from upstream:
//   startIcon (icon slot declared ahead of upstream, DECISIONS A1)
// type overrides:
//   onFocus (doc type replaced by `() => void`, DECISIONS A5)
//   onBlur (doc type replaced by `() => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** TextArea core contract: shared by iOS and Android. */
export interface TextAreaCoreProps extends AstryxSharedBaseProps {
  /** Label text for the textarea. Always rendered for accessibility. */
  label: string;
  /** Current value of the textarea. */
  value: string;
  /** Callback fired when the textarea value changes. */
  onChange?: (value: string) => void;
  /** Visually hides the label while keeping it accessible to screen readers. */
  isLabelHidden?: boolean;
  /** Helper text displayed between the label and textarea. */
  description?: string;
  /** Displays an "Optional" indicator next to the label. Mutually exclusive with isRequired. */
  isOptional?: boolean;
  /** Displays a "Required" indicator next to the label and sets aria-required. Mutually exclusive with isOptional. */
  isRequired?: boolean;
  /** Disables the textarea, preventing interaction. */
  isDisabled?: boolean;
  /** Makes the textarea read-only: the value is shown at full opacity and still submits with the form, but cannot be edited. Unlike isDisabled, a read-only textarea is not dimmed and keeps its form value. isDisabled takes precedence when both are set. */
  isReadOnly?: boolean;
  /** Explains why the textarea is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the textarea focusable via aria-disabled (the field becomes read-only). Use this instead of wrapping a disabled TextArea in Tooltip, so the reason is attached to the field itself. */
  disabledMessage?: string;
  /** Puts the textarea in a loading state, showing a spinner inside the input. */
  isLoading?: boolean;
  /** Placeholder text shown when the textarea is empty. */
  placeholder?: string;
  /** Number of visible text rows. */
  rows?: number;
  /** Maximum number of characters allowed, counted as user-perceived characters: an emoji or flag sequence counts as one. When set, a character counter (current/max) is displayed inside the input container, anchored to the bottom-right beneath the text. Does not enforce the limit natively; when exceeded the counter turns red and shows a warning icon (a non-color cue), and screen-reader users hear the remaining/over-limit count announced. Consumers validating the limit should count with characterCount (exported from the package) so enforcement matches the displayed count. */
  maxLength?: number;
  /** Status indicator that applies a colored border and icon. An optional message is displayed in a floating box below the textarea. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Tooltip text displayed in an info icon at the end of the label. */
  labelTooltip?: string;
  /** Icon component rendered inside the leading edge of the textarea wrapper. See `astryx docs icons` for valid semantic names. */
  startIcon?: IconName;
  /** Automatically focuses the textarea on mount. */
  hasAutoFocus?: boolean;
  /** Size of the textarea, affecting internal padding. Height is controlled by rows, not size. */
  size?: 'sm' | 'md' | 'lg';
  /** Callback fired when the textarea receives focus. */
  onFocus?: () => void;
  /** Callback fired when the textarea loses focus. */
  onBlur?: () => void;
}

/** TextArea ios contract: offered only in the ios view. */
export interface TextAreaIOSProps {
  /** What the Return key of the touch keyboard says. */
  enterKeyHint?:
    'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
  /** Which touch keyboard the field asks for, without changing what it accepts. */
  inputMode?:
    | 'none'
    | 'text'
    | 'tel'
    | 'url'
    | 'email'
    | 'numeric'
    | 'decimal'
    | 'search';
  /** When the touch keyboard capitalizes. The web's 'off' and 'on' stay web-only. */
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Whether the touch keyboard autocorrects. */
  hasAutoCorrect?: boolean;
  /** Whether misspellings are marked. */
  hasSpellCheck?: boolean;
}

/** TextArea android contract: offered only in the android view. */
export interface TextAreaAndroidProps {
  /** What the Return key of the touch keyboard says. */
  enterKeyHint?:
    'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
  /** Which touch keyboard the field asks for, without changing what it accepts. */
  inputMode?:
    | 'none'
    | 'text'
    | 'tel'
    | 'url'
    | 'email'
    | 'numeric'
    | 'decimal'
    | 'search';
  /** When the touch keyboard capitalizes. The web's 'off' and 'on' stay web-only. */
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Whether the touch keyboard autocorrects. */
  hasAutoCorrect?: boolean;
  /** Whether misspellings are marked. */
  hasSpellCheck?: boolean;
}

export const TEXT_AREA_CONTRACT: ContractData = {
  name: 'TextArea',
  baseTarget: 'control',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'string', required: true},
    onChange: {kind: 'fn', required: false},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    placeholder: {kind: 'string', required: false},
    rows: {kind: 'number', required: false, default: 3},
    maxLength: {kind: 'number', required: false},
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
      default: 'attached',
    },
    labelTooltip: {kind: 'string', required: false},
    startIcon: {kind: 'icon', required: false},
    hasAutoFocus: {kind: 'boolean', required: false, default: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    onFocus: {kind: 'fn', required: false},
    onBlur: {kind: 'fn', required: false},
  },
  platforms: {
    ios: [
      'enterKeyHint',
      'inputMode',
      'autoCapitalize',
      'hasAutoCorrect',
      'hasSpellCheck',
    ],
    android: [
      'enterKeyHint',
      'inputMode',
      'autoCapitalize',
      'hasAutoCorrect',
      'hasSpellCheck',
    ],
  },
  projections: {},
  webOnly: [
    'ref',
    'changeAction',
    'htmlMaxLength',
    'onPaste',
    'htmlName',
    'width',
    'autoComplete',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: ['startIcon'],
  typeOverrides: ['onFocus', 'onBlur'],
};
