// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FloatingHeader/internal/field.ts
 * @input The app's search field element (`<SearchInput>` or `<TextInput type="search">`) given to a floating AppHeader's
 *   `search`, and the handle the header focuses it through
 * @output What FloatingHeader draws in its controls row instead of the search starter: the app's own field, editable
 *   in place (FloatingHeader.tsx, "The search field")
 * @position AppHeader's floating variant → FloatingHeader (internal: FloatingHeader's own `search` stays the starter)
 */
import React from 'react';
import type {InputHandle} from '../../contract/base';

export interface FloatingSearchField {
  /** The app's field element, drawn as given (its label, value, Cancel, end content and presentation are its own). */
  readonly element: React.ReactElement;
  /** Filled with the drawn field's handle, so the header's collapsed Search circle can focus it. */
  readonly input: React.RefObject<InputHandle | null>;
}

/** The floating header's editable search field; null: the controls row's search is the starter (`search.onPress`). */
export const FloatingSearchFieldContext =
  React.createContext<FloatingSearchField | null>(null);

/** The field's own props the header reads to lay out its row (the rest pass through untouched). */
export interface FloatingSearchFieldProps {
  readonly value?: string;
  readonly hasCancel?: boolean;
  readonly hasPersistentCancel?: boolean;
  readonly onFocus?: () => void;
  readonly onBlur?: () => void;
  readonly onCancel?: () => void;
  readonly ref?: React.Ref<InputHandle>;
}

/** Whether the field shows its way out (Cancel on iOS, Back on Android): SearchInput's own rule. */
export function fieldShowsCancel(
  props: FloatingSearchFieldProps,
  isEditing: boolean,
): boolean {
  return (
    props.hasCancel !== false &&
    (isEditing || props.hasPersistentCancel === true)
  );
}

/** Sets every ref in `refs` (objects and callbacks) to `value`. */
export function setRefs<T>(
  value: T | null,
  ...refs: ReadonlyArray<React.Ref<T> | undefined>
): void {
  for (const ref of refs) {
    if (typeof ref === 'function') {
      ref(value);
    } else if (ref !== null && ref !== undefined) {
      (ref as React.RefObject<T | null>).current = value;
    }
  }
}
