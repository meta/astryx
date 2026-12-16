// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TextInput/TextInput.doc.mjs) with this library's additions (./TextInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   onKeyDown (callback argument: DOM event)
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
//   enterKeyHint (ios + android)
//   inputMode (ios + android)
//   autoCapitalize (ios + android)
//   hasAutoCorrect (ios + android)
//   hasSpellCheck (ios + android)
// diverges from upstream:
//   type (Every web type, where the Swift field applies only text, password and email: search keeps the look and adds the Search key and the search role, tel and url bring up the phone pad and the URL keyboard)
//   startIcon (icon slot declared ahead of upstream, DECISIONS A1)
//   onFocus (Core TextInput documents no focus callbacks (core TextArea's onFocus/onBlur take a DOM event); here they take no argument)
//   onBlur (With onFocus)
//   presentation (Core's TextInput has no presentation; the values are core's date-input presentation vocabulary (default, native, adaptive-native))
// library additions (core does not document them; offered on iOS and Android): onFocus, onBlur, presentation
// type overrides: none
// checkContract warnings: none
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** TextInput core contract: shared by iOS and Android. */
export interface TextInputCoreProps extends AstryxSharedBaseProps {
  /** The HTML input type. `email`, `tel` and `url` also bring up the matching touch keyboard (email, phone pad, URL); `search` makes the field a search box (pair it with `enterKeyHint="search"` for a Search key on iOS; Chrome on Android shows one for `type="search"` alone). Native values: `text` is the web's `"text"`, `password` is the web's `"password"`, `email` is the web's `"email"`, `search` is the web's `"search"`, `tel` is the web's `"tel"`, `url` is the web's `"url"`. */
  type?: 'text' | 'password' | 'email' | 'search' | 'tel' | 'url';
  /** Label text for the input: always rendered for accessibility. */
  label: string;
  /** Current value of the input. */
  value: string;
  /** Callback fired when the input value changes. */
  onChange?: (value: string) => void;
  /** Size variant of the input. */
  size?: 'sm' | 'md' | 'lg';
  /** Visually hides the label while keeping it accessible to screen readers. */
  isLabelHidden?: boolean;
  /** Description text displayed between the label and input. */
  description?: string;
  /** Displays an "Optional" indicator next to the label. Mutually exclusive with isRequired. */
  isOptional?: boolean;
  /** Displays a "Required" indicator next to the label and sets aria-required. Mutually exclusive with isOptional. */
  isRequired?: boolean;
  /** Callback fired when the user presses the Enter key. IME-safe: Enter used to commit a Japanese/Chinese/Korean conversion does not fire it. */
  onEnter?: () => void;
  /** Disables the input, preventing interaction and dimming the element. */
  isDisabled?: boolean;
  /** Makes the input read-only: the value is shown at full opacity and still submits with the form, but cannot be edited. Unlike isDisabled, a read-only input is not dimmed and keeps its form value. isDisabled takes precedence when both are set. */
  isReadOnly?: boolean;
  /** Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the input focusable via aria-disabled (the field becomes read-only). Use this instead of wrapping a disabled TextInput in Tooltip, so the reason is attached to the field itself. */
  disabledMessage?: string;
  /** Puts the input in a loading state, showing a spinner and setting aria-busy. */
  isLoading?: boolean;
  /** Placeholder text shown when the input is empty. */
  placeholder?: string;
  /** Tooltip text displayed in an info icon at the end of the label. */
  labelTooltip?: string;
  /** SVG icon component displayed at the start of the input. See `astryx docs icons` for valid semantic names. */
  startIcon?: IconName;
  /** Validation status: applies a colored border and status icon. If message is provided, displays a floating message below the input. Error type also sets aria-invalid. */
  status?: {type: 'error' | 'warning' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Shows a clear (×) button when the input has a value. Clicking it clears the value and returns focus to the input. */
  hasClear?: boolean;
  /** Automatically focuses the input on mount. */
  hasAutoFocus?: boolean;
  /** Called when the field gains focus, however it came: a touch, a screen reader's activation, a hardware keyboard, hasAutoFocus or the ref's focus(). */
  onFocus?: () => void;
  /** Called when the field loses focus. */
  onBlur?: () => void;
  /** Which control draws the text box. 'default': the Astryx field. 'native': the operating system's text field (UITextField in the rounded style on iOS, a Material 3 outlined text field on Android), falling back to the Astryx field with a development warning where no native host is available. 'adaptive-native': the system field where the platform host is present, else the Astryx field. Omitted: the provider's nativePresentation decides, else 'default'. The label stays above and the description and status message below in Astryx's type; the system box draws the value, placeholder, keyboard, clear button and status colour its own way. */
  presentation?: 'default' | 'native' | 'adaptive-native';
}

/** TextInput ios contract: offered only in the ios view. */
export interface TextInputIOSProps {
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

/** TextInput android contract: offered only in the android view. */
export interface TextInputAndroidProps {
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

export const TEXT_INPUT_CONTRACT: ContractData = {
  name: 'TextInput',
  baseTarget: 'control',
  core: {
    type: {
      kind: 'enum',
      required: false,
      values: ['text', 'password', 'email', 'search', 'tel', 'url'],
      default: 'text',
    },
    label: {kind: 'string', required: true},
    value: {kind: 'string', required: true},
    onChange: {kind: 'fn', required: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    onEnter: {kind: 'fn', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    placeholder: {kind: 'string', required: false},
    labelTooltip: {kind: 'string', required: false},
    startIcon: {kind: 'icon', required: false},
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
      default: 'attached',
    },
    hasClear: {kind: 'boolean', required: false, default: false},
    hasAutoFocus: {kind: 'boolean', required: false, default: false},
    onFocus: {kind: 'fn', required: false},
    onBlur: {kind: 'fn', required: false},
    presentation: {
      kind: 'enum',
      required: false,
      values: ['default', 'native', 'adaptive-native'],
    },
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
  projections: {
    type: {
      text: 'text',
      password: 'password',
      email: 'email',
      search: 'search',
      tel: 'tel',
      url: 'url',
    },
  },
  webOnly: [
    'changeAction',
    'onKeyDown',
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
  divergesFromUpstream: [
    'type',
    'startIcon',
    'onFocus',
    'onBlur',
    'presentation',
  ],
  typeOverrides: [],
};
