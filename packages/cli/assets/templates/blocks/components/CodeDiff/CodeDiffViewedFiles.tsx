// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Two changed files, each passed to CodeDiff as before and after
 * @output One CodeDiff per file, each with a "Viewed" checkbox that folds it
 * @position CodeDiff example block: the file list of a review page
 */

import {useState} from 'react';
import {CodeDiff} from '@astryxdesign/core/CodeDiff';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {VStack} from '@astryxdesign/core/Stack';

interface ChangedFile {
  path: string;
  /** The original text; `null` for an added file. */
  before: string | null;
  after: string;
}

const FILES: ReadonlyArray<ChangedFile> = [
  {
    path: 'src/cart/total.ts',
    before: `import type {CartItem} from './types';

export function cartTotal(items: CartItem[], discount = 0) {
  return items.reduce((sum, item) => sum + item.price, 0) * (1 - discount);
}
`,
    after: `import type {CartItem} from './types';
import {roundCurrency} from '../money';

export function cartTotal(items: CartItem[], discount = 0) {
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  return roundCurrency(subtotal * (1 - discount));
}
`,
  },
  {
    path: 'src/money.ts',
    before: null,
    after: `/** Round to whole cents. */
export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
`,
  },
];

function ReviewFile({file}: {file: ChangedFile}) {
  const [isViewed, setIsViewed] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  return (
    <CodeDiff
      before={file.before}
      after={file.after}
      path={file.path}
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
        <ReviewFile key={file.path} file={file} />
      ))}
    </VStack>
  );
}
