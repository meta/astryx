// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useControlledEditableValue.ts
 * @input Uses React useEffect, the composer's contentEditable ref, the
 *   callbacks of its queue of pending echoes, its restore function, and its
 *   serializer
 * @output Exports useControlledEditableValue, which writes a controlled value
 *   into the contentEditable DOM
 * @position Private hook of ChatComposerInput; not exported from the package
 */

import {useEffect, type RefObject} from 'react';
import {placeCaretAtEnd} from './chatComposerSelection';

export interface ControlledEditableValueOptions {
  /** The controlled `value`; `undefined` for an uncontrolled input. */
  controlledValue: string | undefined;
  editableRef: RefObject<HTMLDivElement | null>;
  /**
   * Takes `value` off the queue of pending echoes when it is the oldest one,
   * and tells whether it did.
   */
  takeEcho: (value: string) => boolean;
  /** Empties the queue of pending echoes. */
  clearEchoes: () => void;
  /** Writes a value into the editable, tokens included. */
  restoreValueRef: {current: (value: string) => void};
  /** Reads the editable's value as the composer serializes it. */
  serialize: (node: Node) => string;
  setIsEmpty: (isEmpty: boolean) => void;
}

/**
 * Keeps the contentEditable DOM equal to the controlled `value`. A value equal
 * to the oldest pending echo is the parent's echo of a keystroke and changes
 * nothing; any other value replaces the editable's content.
 */
export function useControlledEditableValue({
  controlledValue,
  editableRef,
  takeEcho,
  clearEchoes,
  restoreValueRef,
  serialize,
  setIsEmpty,
}: ControlledEditableValueOptions): void {
  // Effect: synchronizes the contentEditable DOM with the controlled `value`. Not a callback, ref callback or CSS because the value arrives as a prop, and a ref callback writes before paint, which changes when the placeholder hides; this keeps the current timing.
  useEffect(() => {
    if (controlledValue === undefined || !editableRef.current) {
      return;
    }
    if (takeEcho(controlledValue)) {
      return;
    }
    const editable = editableRef.current;
    if (serialize(editable) !== controlledValue) {
      clearEchoes();
      const wasFocused = document.activeElement === editable;
      restoreValueRef.current(controlledValue);
      // Replacing the children moves any caret in the editable to offset 0.
      // If the editable had focus, put the caret at the end.
      // The next keystroke then appends.
      if (wasFocused) {
        placeCaretAtEnd(editable);
      }
      setIsEmpty(controlledValue.length === 0);
    } else {
      clearEchoes();
    }
  }, [
    controlledValue,
    editableRef,
    takeEcho,
    clearEchoes,
    restoreValueRef,
    serialize,
    setIsEmpty,
  ]);
}
