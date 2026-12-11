// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SearchField — an in-content search bar: magnifier, the query, clear, and a way out while editing.
 * @input label, value + onChange, placeholder, onEnter, onFocus, onBlur, onCancel, trailing, isDisabled, hasAutoFocus,
 *   hasPersistentCancel (Cancel/Back stay shown while unfocused), hasCancel (default true; false: no Cancel or Back at all,
 *   the capsule full width, for a screen with its own way out), autoCapitalize (the keyboard's capitalization; default
 *   sentences, as the system search bars), textContentType / autoComplete (default none / off: no AutoFill bar over a
 *   search), cancelLabel (the way out's words; default the translated Cancel), fill ("muted" | "surface" | "auto":
 *   the translucent fill on the surface under it; unset: "auto" on a sheet, dialog or popover, else "muted");
 *   id/isHidden on the control; ref → InputHandle
 * @output iOS (HIG › Search fields, UISearchBar's in-content form): a filled capsule with the magnifier, the query and a
 *   clear button; beside it the `trailing` slot, which an animated Cancel (iOS 26+: the system's 44 pt glass × circle;
 *   before, the word) replaces while the field is focused (it slides
 *   in from the trailing edge; a jump under Reduce Motion). At large text sizes Cancel's label stops growing at twice its
 *   type and the field keeps at least half the row, and while editing the magnifier goes, so the query stays visible
 *   (UISearchBar at AX5 keeps about 60 % and drops its magnifier). Android (Material 3 search bar): a 56 dp filled capsule whose
 *   leading magnifier becomes a Back button while editing and whose trailing slot sits inside it, the clear button in its
 *   place while there is a query.
 * @position a sheet's pinned header (Maps), a screen's top content; the Astryx router's stack draws it under the native bar
 *   for a screen's `headerSearchBarOptions` (navigation/stack/HeaderSearchField)
 * RN/system control: React Native `TextInput` (the platform field: keyboard, IME, selection) with the Search Return key;
 *   no native search bar is reachable in content (UISearchBar lives in the navigation item; Material's SearchBar is a
 *   Compose component). Editing state follows the field's own focus events (TextInput `onFocus`/`onBlur`), whatever
 *   focused it.
 * Accessibility: the input is a search field named by `label` (iOS search trait; Android also labels it with a hidden Text);
 *   Cancel, Back and Clear are library buttons (the press controller), named Cancel and "Clear <label>". Cancel is out of the
 *   tree and untouchable while hidden.
 * Composition: Cancel and Back clear the query (`onChange('')`), blur the field and call `onCancel`. No haptics.
 * Android hardware Back while editing (Material's search): the first press hides the keyboard (the back registry's
 *   keyboard rule; the field keeps focus), the next does what the drawn Back does (clears, blurs, `onCancel`), the one
 *   after goes back. Only while the enclosing screen is focused; never with `hasCancel` false (no drawn Back either).
 */
import React from 'react';
import type {InputHandle} from '../contract/base';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {SearchBox, type SearchFieldProps} from './internal/SearchBox';

export type {SearchFieldProps} from './internal/SearchBox';
/**
 * @deprecated Use `<TextInput type="search" …>`, web's own search input: on a phone it draws this filled capsule with the
 * magnifier and the clear button, its label hidden, and while it has focus the same way out (Cancel on iOS, Back on
 * Android), which clears the query through `onChange('')` and ends the edit (`onBlur`). Put an element such as an Avatar
 * beside the field yourself and hide it from `onFocus` to `onBlur`. Until 0.8.0 SearchField keeps working unchanged,
 * including `trailing` and `fill`. Removed in 0.8.0.
 */
export const SearchField = React.forwardRef<InputHandle, SearchFieldProps>(
  function SearchField(props, ref) {
    const {...base} = props;
    // The base props (tagged by the inspector) pass on to the search box, which draws on the same host.
    useInspectable('SearchField', base);
    return <SearchBox {...base} ref={ref} />;
  },
);
