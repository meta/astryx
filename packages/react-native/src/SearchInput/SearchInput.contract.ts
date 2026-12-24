// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/TextInput/TextInput.doc.mjs by A §1.2
// Added here: core 0.7.17 has no search component — its search input is TextInput with `type="search"`, which keeps
// the text field's look. SearchInput is the phone's search field: a filled capsule with the magnifier and the clear
// button, the way out while editing (iOS Cancel, Android Back) and an end slot. It keeps TextInput's names (`label`,
// `value`, `onChange`, `placeholder`, `onEnter`, `isDisabled`, `hasAutoFocus`, the library's `onFocus`/`onBlur` and
// `presentation`); `onCancel`, `cancelLabel`, `hasCancel`, `hasPersistentCancel` and `endContent` are its own.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: InputHandle on the control
// Base props attach to the control.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** SearchInput core contract: shared by iOS and Android. */
export interface SearchInputCoreProps extends AstryxSharedBaseProps {
  /** The field's name for screen readers (core TextInput `label`); never drawn: the placeholder and the magnifier say what it is. */
  label: string;
  /** The query (core TextInput, controlled). */
  value: string;
  /** Called with the new query as the person types or clears it, and with '' when Cancel or Back ends the search (core TextInput). */
  onChange?: (value: string) => void;
  /** Words shown while the field is empty (core TextInput). Default: the translated "Search". */
  placeholder?: string;
  /** Called when the person presses the keyboard's Search key (core TextInput `onEnter`). */
  onEnter?: () => void;
  /** Called when the field gains focus, however it came (the library's TextInput `onFocus`). */
  onFocus?: () => void;
  /** Called when the field loses focus (the library's TextInput `onBlur`). */
  onBlur?: () => void;
  /**
   * Called after Cancel (iOS) or Back (Android) cleared the query and dismissed the keyboard: the search is over. Never
   * called for the clear button, which only empties the query and keeps the field focused.
   */
  onCancel?: () => void;
  /**
   * The words on the way out: Cancel's label on iOS (iOS 26+: the glass × circle's name, default the translated "Close"),
   * Back's spoken name on Android. Default: the translated "Cancel".
   */
  cancelLabel?: string;
  /**
   * Whether the field offers its way out at all: iOS's Cancel beside the field, Android's Back in place of the
   * magnifier, shown while the field is being edited. Default true. False: neither, ever (`hasPersistentCancel` is then
   * ignored), and the capsule keeps the full width while editing, for a screen that offers its own way out.
   */
  hasCancel?: boolean;
  /**
   * Keeps the way out shown while the field is not focused (UISearchBar `showsCancelButton`): Cancel stays beside the
   * field on iOS (in place of `endContent`), Back stays at the leading edge on Android, so a search stays open after
   * the keyboard is put away. Default: shown only while editing.
   */
  hasPersistentCancel?: boolean;
  /**
   * Shown at the end while the field is not being edited (an Avatar): on iOS beside the capsule, which Cancel replaces
   * while editing; on Android inside the bar, which the clear button replaces while there is a query.
   */
  endContent?: React.ReactNode;
  /** Disables the field (core TextInput). */
  isDisabled?: boolean;
  /** Focuses the field when it mounts (core TextInput). */
  hasAutoFocus?: boolean;
  /**
   * Which control draws the field. 'default': the Astryx search field (the filled capsule). 'native': the operating
   * system's search field (UISearchTextField on iOS, Material 3's filled search box on Android), with the same way out
   * and end slot beside it, falling back to the Astryx field with a development warning where no native host is
   * available. Default 'default'.
   */
  presentation?: 'default' | 'native';
}

export const SEARCH_INPUT_CONTRACT: ContractData = {
  name: 'SearchInput',
  baseTarget: 'control',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'string', required: true},
    onChange: {kind: 'fn', required: false},
    placeholder: {kind: 'string', required: false},
    onEnter: {kind: 'fn', required: false},
    onFocus: {kind: 'fn', required: false},
    onBlur: {kind: 'fn', required: false},
    onCancel: {kind: 'fn', required: false},
    cancelLabel: {kind: 'string', required: false},
    hasCancel: {kind: 'boolean', required: false, default: true},
    hasPersistentCancel: {kind: 'boolean', required: false, default: false},
    endContent: {kind: 'content', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    hasAutoFocus: {kind: 'boolean', required: false, default: false},
    presentation: {
      kind: 'enum',
      required: false,
      default: 'default',
      values: ['default', 'native'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
