// Copyright (c) Meta Platforms, Inc. and affiliates.

// TextInput styles (rn-library.md section 4; proposal B §2.2). The control box (border, opaque fill, element height
// per size, focus ring, status border, disabled fill), the words and the label block are the field family's shared
// table (`useFieldStyles` in Field/Field.styles.ts), so every text-entry field draws the same box. TextInput adds the
// mapping from core `type` to the RN keyboard and secure entry , and the placeholder it draws itself (below).
import type {KeyboardTypeOptions} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';
import type {TextInputCoreProps} from './TextInput.contract';

type TextInputType = NonNullable<TextInputCoreProps['type']>;

/** Core `type` → the touch keyboard and secure entry RN applies (email brings up the email keyboard). */
export const TEXT_INPUT_TYPES: Readonly<
  Record<
    TextInputType,
    {
      keyboardType: KeyboardTypeOptions;
      secureTextEntry: boolean;
      isWords: boolean;
    }
  >
> = {
  text: {keyboardType: 'default', secureTextEntry: false, isWords: true},
  password: {keyboardType: 'default', secureTextEntry: true, isWords: false},
  email: {
    keyboardType: 'email-address',
    secureTextEntry: false,
    isWords: false,
  },
  // A search field keeps the text field's look; it adds the Search key and the search role (TextInput.shared.tsx).
  search: {keyboardType: 'default', secureTextEntry: false, isWords: true},
  tel: {keyboardType: 'phone-pad', secureTextEntry: false, isWords: false},
  url: {keyboardType: 'url', secureTextEntry: false, isWords: false},
};

export const useTextInputStyles = createStyles(a => ({
  /** A grouped input takes the group's free space. */
  grouped: {flexGrow: 1, flexShrink: 1, minWidth: 0, alignSelf: 'stretch'},
  /** The OS text box (native presentation) spans the field column; its height is the platform's. */
  nativeBox: {alignSelf: 'stretch'},
  /** The input's place in the box: the RN TextInput fills it; with a placeholder, the line block below sizes it. */
  slot: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  /**
   * With a placeholder: the drawn placeholder (while it shows) and the first-line box holding the input. The block is
   * centred in the slot, so at one line it sits where the input's line always sat (the default size is unchanged).
   */
  lineBlock: {alignSelf: 'stretch'},
  /**
   * The input's line box: exactly one placeholder line high (sized by `lineSizer`), with the input centred in it. In the
   * flow once there is a value, so the box holds one line and a hidden placeholder never sizes it (no growth when the
   * row narrows the field; typing at a size where the placeholder wrapped changes the height once, to one line).
   */
  firstLine: {alignSelf: 'stretch', justifyContent: 'center'},
  /** While the placeholder shows, the line box lies on its first line: the caret starts where its text starts. */
  firstLineOverPlaceholder: {position: 'absolute', top: 0, start: 0, end: 0},
  /** An invisible one-line copy of the placeholder: the line box's height at the current text size, never drawn. */
  lineSizer: {...textStyle(a, 'body'), opacity: 0},
  /**
   * The placeholder is a library Text, so it grows with the text size like every other Text (round-1 review: the
   * native single-line field drew a long placeholder far smaller than the row at the largest size). It is never cut
   * (labels are never cut; at AX5 a placeholder beside an Avatar drew "Search M…"): no line limit, it wraps, and while it
   * shows it lies in the flow so the box grows to hold every line. It leaves once there is a value. The native
   * placeholder stays, transparent, so screen readers still read it as the field's placeholder.
   */
  placeholderLayer: {alignSelf: 'stretch', pointerEvents: 'none'},
  /** Core TextInput's `::placeholder` colour, `--color-text-secondary`. */
  placeholderText: {
    ...textStyle(a, 'body'),
    color: a.tokens.color.textSecondary,
  },
  /**
   * With a placeholder, the single-line input fills its line box and centres its line in it (UITextField's vertical
   * centring; Android's centre gravity), so typed text sits on the placeholder's first line.
   */
  inputOverPlaceholder: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    textAlignVertical: 'center',
  },
  nativePlaceholder: {color: 'transparent'},
}));
