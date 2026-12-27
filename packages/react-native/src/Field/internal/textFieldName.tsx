// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Field/internal/textFieldName.tsx
 * @input The accessible name an editable text control composes (fieldAccessibility: label, required word, error
 *   message + "invalid"; or a search field's own name), and the field shell's visible label when there is one
 * @output useEditableTextName: on Android, the `accessibilityLabelledBy` that points the RN TextInput at the words that
 *   name it — the field shell's visible label (`shellProps.labelTarget`, which the control passes to its FieldShell)
 *   when the control has one, else a 1 × 1 Text placed beside the input; nothing on iOS
 * @position Shared by every library control drawn on a React Native TextInput (TextInput, TextArea, NumberInput,
 *   Tokenizer, the date and time segments, Typeahead, PowerSearch, the selector search field, CommandPaletteInput,
 *   ChatComposerInput), beside the input in its ControlBox; the control renders its FieldShell, so it hands the
 *   shell the label's nativeID and name rather than reading them from it.
 * Why: on Android an RN TextInput is an EditText, and TalkBack reads an editable field's text (or hint) before its
 *   content description: with the name only in `accessibilityLabel` it said "Ada Lovelace. Edit box" (A1), and with a
 *   label Text that was not important for accessibility it still did (A2). Android's label relation (`labelFor` /
 *   `setLabeledBy`, React Native's `accessibilityLabelledBy`) is the documented way to name an edit field, and the
 *   label view must stay in the accessibility tree for a service to read it, so the label is never hidden from
 *   accessibility on Android: the shell's visible label stays readable (its own stop, carrying the composed name), and
 *   the fallback Text is a 1 × 1 element of its own. The input keeps `accessibilityLabel` for iOS (VoiceOver reads it)
 *   and for other services. That TalkBack now says "Full name, …, Ada Lovelace, edit box" was not heard on a device.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import {useVisuallyHiddenStyles} from '../../VisuallyHidden/VisuallyHidden.styles';

/** The field shell's visible label as the input's Android label: the label Text's nativeID and the name it carries. */
export interface FieldLabelTarget {
  readonly labelID: string;
  readonly readerName: string;
}

export interface EditableTextName {
  /** Spread on the RN TextInput: `accessibilityLabelledBy` on Android, nothing on iOS. */
  readonly inputProps: {readonly accessibilityLabelledBy?: string};
  /** Render beside the RN TextInput (absolutely placed, 1 × 1, transparent); null on iOS, without a name or when the
   *  field shell's visible label names the input. */
  readonly element: React.ReactNode;
  /** Spread on the FieldShell around the control: the visible label it draws is the input's label (Android). */
  readonly shellProps: {readonly labelTarget?: FieldLabelTarget};
}

export interface EditableTextNameOptions {
  /** The control sits in a FieldShell that draws its label visibly (not hidden, not in an InputGroup). */
  readonly hasVisibleLabel?: boolean;
}

const NONE: EditableTextName = {inputProps: {}, element: null, shellProps: {}};

export function useEditableTextName(
  name: string | undefined,
  options: EditableTextNameOptions = {},
): EditableTextName {
  const id = React.useId();
  const styles = useVisuallyHiddenStyles();
  const isAndroid = Platform.select({ios: false, default: true});
  if (!isAndroid || name === undefined || name === '') {
    return NONE;
  }
  if (options.hasVisibleLabel === true) {
    const labelID = `astryx-field-label${id}`;
    return {
      inputProps: {accessibilityLabelledBy: labelID},
      element: null,
      shellProps: {labelTarget: {labelID, readerName: name}},
    };
  }
  const nativeID = `astryx-field-name${id}`;
  return {
    inputProps: {accessibilityLabelledBy: nativeID},
    element: (
      <Text nativeID={nativeID} style={styles.root.clip}>
        {name}
      </Text>
    ),
    shellProps: {},
  };
}
