// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Two changed files, each compared with createCodeDiffFile
 * @output One CodeDiff per file, each with a "Viewed" checkbox that folds it
 * @position CodeDiff example block: the file list of a review page
 */

import {useState} from 'react';
import {
  CodeDiff,
  createCodeDiffFile,
  type CodeDiffFile,
} from '@astryxdesign/core/CodeDiff';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {VStack} from '@astryxdesign/core/Stack';

const FILES: ReadonlyArray<CodeDiffFile> = [
  createCodeDiffFile({
    path: 'src/cart/total.ts',
    oldValue: `import type {CartItem} from './types';

export function cartTotal(items: CartItem[], discount = 0) {
  return items.reduce((sum, item) => sum + item.price, 0) * (1 - discount);
}
`,
    newValue: `import type {CartItem} from './types';
import {roundCurrency} from '../money';

export function cartTotal(items: CartItem[], discount = 0) {
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  return roundCurrency(subtotal * (1 - discount));
}
`,
  }),
  createCodeDiffFile({
    oldPath: null,
    newPath: 'src/money.ts',
    oldValue: '',
    newValue: `/** Round to whole cents. */
export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
`,
  }),
];

function ReviewFile({file}: {file: CodeDiffFile}) {
  const [isViewed, setIsViewed] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  return (
    <CodeDiff
      file={file}
      collapsible={{isOpen, onOpenChange: setIsOpen}}
      endContent={
        <CheckboxInput
          label="Viewed"
          value={isViewed}
          onChange={checked => {
            setIsViewed(checked);
            setIsOpen(!checked);
          }}
        />
      }
    />
  );
}

export default function CodeDiffViewedFiles() {
  return (
    <VStack gap={3}>
      {FILES.map(file => (
        <ReviewFile key={file.newPath ?? file.oldPath} file={file} />
      ))}
    </VStack>
  );
}
