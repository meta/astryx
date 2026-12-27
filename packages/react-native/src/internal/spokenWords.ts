// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/spokenWords.ts
 * @input A slot's content (strings, numbers, elements, arrays)
 * @output `spokenWords`: the words the content would be read as when an owner composes one element's name from its
 *   slots (A §4.3), or null when the content holds a control (it must stay an element of its own)
 * @position Shared by owners that merge slots into one element: Table rows (Table/internal/rowA11y) and Item's end
 *   content (accessibility fixes). It reads props the library's parts use for their words (`label`, `children`); it
 *   cannot read words an arbitrary component draws from other props.
 */
import React from 'react';

const INTERACTIVE_PROPS = [
  'onClick',
  'onPress',
  'onChange',
  'onValueChange',
  'onPressedChange',
  'onCheckedChange',
  'href',
] as const;

/**
 * The words `node` would be read as: strings and numbers as written, an element's `label` prop (Badge, StatusDot, an
 * Icon with a label) or else its children; '' for nothing to read. Null when it holds a control (an element with a
 * press, change or href prop) — such a cell must stay an element of its own.
 */
export function spokenWords(node: React.ReactNode): string | null {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }
  if (
    typeof node === 'string' ||
    typeof node === 'number' ||
    typeof node === 'bigint'
  ) {
    return String(node);
  }
  if (Array.isArray(node)) {
    const parts: string[] = [];
    for (const child of node as React.ReactNode[]) {
      const words = spokenWords(child);
      if (words === null) {
        return null;
      }
      if (words.trim() !== '') {
        parts.push(words.trim());
      }
    }
    return parts.join(' ');
  }
  if (React.isValidElement<Record<string, unknown>>(node)) {
    const props = node.props;
    if (INTERACTIVE_PROPS.some(name => props[name] !== undefined)) {
      return null;
    }
    if (typeof props.label === 'string') {
      return props.label;
    }
    return spokenWords(props.children as React.ReactNode);
  }
  return null;
}
