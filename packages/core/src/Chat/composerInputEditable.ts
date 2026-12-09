// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file composerInputEditable.ts
 * @input A ChatComposerInput handle and its editable element
 * @output Links a handle to its editable; finds the editable for a handle
 * @position Internal; ChatComposerInput writes the link, useChatDictation reads it
 *
 * The public handle does not expose a DOM node. Dictation still must write
 * its partial transcript into the editor that the handle controls, so the
 * link stays private to the package.
 */

import type {ChatComposerInputHandle} from './ChatComposerInput';
import {sharedWeakMap} from '../utils/sharedRealm';

const editableByHandle = sharedWeakMap<
  ChatComposerInputHandle,
  () => HTMLDivElement | null
>('chat/composer-input-editable/editable-by-handle', 1);

export function linkComposerInputEditable(
  handle: ChatComposerInputHandle,
  getEditable: () => HTMLDivElement | null,
): void {
  editableByHandle.set(handle, getEditable);
}

/**
 * Returns the editable of a handle that ChatComposerInput made, `null` when
 * that input has no editable mounted, or `undefined` for a handle that
 * ChatComposerInput did not make.
 */
export function getComposerInputEditable(
  handle: ChatComposerInputHandle,
): HTMLDivElement | null | undefined {
  return editableByHandle.get(handle)?.();
}
