// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {useState} from 'react';
import {
  CodeDiff,
  splitUnifiedDiff,
  type CodeDiffLineRef,
} from '@astryxdesign/core/CodeDiff';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';

const TOTAL_TAIL = `
export function isEmpty(items: CartItem[]) {
  return items.length === 0;
}

export function itemCount(items: CartItem[]) {
  return items.reduce((count, item) => count + item.quantity, 0);
}

export function hasItem(items: CartItem[], sku: string) {
  return items.some(item => item.sku === sku);
}

export function withoutItem(items: CartItem[], sku: string) {
  return items.filter(item => item.sku !== sku);
}

export function withQuantity(
  items: CartItem[],
  sku: string,
  quantity: number,
) {
  return items.map(item => (item.sku === sku ? {...item, quantity} : item));
}

/** Format a cart total for display. */
export function formatTotal(total: number, currency: string) {
  const formatter = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: DIGITS,
  });
  return formatter.format(total);
}
`;

const TOTAL = {
  path: 'src/cart/total.ts',
  before: `import type {CartItem} from './types';

/**
 * Sum the price of every item in the cart.
 */
export function cartTotal(items: CartItem[], discount = 0) {
  let total = 0;
  for (const item of items) {
    total += item.price * item.quantity * (1 - discount);
  }
  return total;
}
${TOTAL_TAIL.replace('DIGITS', '3')}`,
  after: `import type {CartItem} from './types';
import {roundCurrency} from '../money';

/**
 * Sum the price of every item in the cart, applying the discount once
 * after the subtotal so rounding errors do not compound per item.
 */
export function cartTotal(items: CartItem[], discount = 0): number {
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  return roundCurrency(subtotal * (1 - discount));
}
${TOTAL_TAIL.replace('DIGITS', '2')}`,
};

/** A change set as `git diff` prints it: an edit, an added file, a rename, and a binary file. */
const CHANGE_SET = `diff --git a/src/cart/total.ts b/src/cart/total.ts
index 3b18e51..a9c2f7d 100644
--- a/src/cart/total.ts
+++ b/src/cart/total.ts
@@ -1,3 +1,4 @@
 import type {CartItem} from './types';
+import {roundCurrency} from '../money';
 /**
- * Sum the price of every item in the cart.
+ * Sum the price of every item in the cart, rounded to whole cents.
diff --git a/src/money.ts b/src/money.ts
new file mode 100644
index 0000000..e69de29
--- /dev/null
+++ b/src/money.ts
@@ -0,0 +1,4 @@
+/** Round to whole cents. */
+export function roundCurrency(value: number): number {
+  return Math.round(value * 100) / 100;
+}
diff --git a/src/cart/legacy.ts b/src/cart/legacyTotals.ts
similarity index 100%
rename from src/cart/legacy.ts
rename to src/cart/legacyTotals.ts
diff --git a/public/receipt.png b/public/receipt.png
index 1111111..2222222 100644
Binary files a/public/receipt.png and b/public/receipt.png differ
`;

const meta: Meta<typeof CodeDiff> = {
  title: 'Core/CodeDiff',
  component: CodeDiff,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
  },
  args: {source: TOTAL},
  decorators: [
    Story => (
      <div style={{maxWidth: 1080, padding: 16}}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof CodeDiff>;

/** One file, unified view (the default). */
export const Default: Story = {};

/** Old file on the left, new file on the right. */
export const Split: Story = {
  args: {viewMode: 'split'},
};

const LONG_LINES = {
  path: 'src/cart/discounts.ts',
  before: `import type {CartItem} from './types';
export const discountFor = (item: CartItem, rules: ReadonlyArray<{sku: string; percent: number}>) => rules.find(rule => rule.sku === item.sku)?.percent ?? 0;

export const NO_DISCOUNT = 0;
`,
  after: `import type {CartItem} from './types';
export const discountFor = (item: CartItem, rules: ReadonlyArray<{sku: string; percent: number; expiresAt?: number}>) => rules.find(rule => rule.sku === item.sku && (rule.expiresAt == null || rule.expiresAt > Date.now()))?.percent ?? 0;

export const NO_DISCOUNT = 0;
`,
};

/**
 * Unwrapped split view with lines wider than their side: the split stays
 * fixed, both sides scroll sideways together, and line numbers and change
 * bars stay pinned.
 */
export const SplitIndependentScroll: Story = {
  args: {
    source: LONG_LINES,
    viewMode: 'split',
    changeIndicator: 'bars',
  },
  decorators: [
    Story => (
      <div style={{maxWidth: 960}}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Every display option, as on diffs.com: how changes are marked, whether rows
 * are tinted, how finely changed text is highlighted, wrapping, and line
 * numbers.
 */
export const DisplayOptions: Story = {
  args: {
    viewMode: 'split',
    changeIndicator: 'bars',
    inlineHighlight: 'word',
    hasChangeBackground: true,
    isWrapped: false,
    hasLineNumbers: true,
  },
  argTypes: {
    viewMode: {control: 'inline-radio', options: ['unified', 'split']},
    changeIndicator: {
      control: 'inline-radio',
      options: ['classic', 'bars', 'none'],
    },
    inlineHighlight: {
      control: 'inline-radio',
      options: ['word', 'char', 'none'],
    },
  },
};

/** Bars and word highlighting on plain rows: no change tint. */
export const NoBackground: Story = {
  args: {changeIndicator: 'bars', hasChangeBackground: false},
};

/** Character-level highlighting with classic +/− glyphs. */
export const CharacterHighlight: Story = {
  args: {inlineHighlight: 'char'},
};

/** Long lines wrap instead of scrolling. */
export const Wrapped: Story = {
  args: {viewMode: 'split', isWrapped: true},
  decorators: [
    Story => (
      <div style={{maxWidth: 720}}>
        <Story />
      </div>
    ),
  ],
};

/**
 * A right-to-left page with lines wider than the viewer. The hunk area stays
 * left-to-right like a code editor, so every line opens at its start. The file
 * header and comment text follow the page. Comment rows belong to the code
 * layout: each comment reads from its side's right edge and, like the code
 * beside it, may need a horizontal scroll to bring into view.
 */
export const RightToLeft: Story = {
  args: {
    source: LONG_LINES,
    viewMode: 'split',
    renderLineAnnotation: (ref: CodeDiffLineRef) => {
      if (ref.side === 'old' && ref.lineNumber === 2) {
        return <Text type="body">كان الخصم لا يتحقق من تاريخ الانتهاء.</Text>;
      }
      if (ref.side === 'new' && ref.lineNumber === 2) {
        return <Text type="body">تحقق من تاريخ انتهاء الخصم قبل الدمج.</Text>;
      }
      return null;
    },
  },
  decorators: [
    Story => (
      <div dir="rtl" style={{maxWidth: 960}}>
        <Story />
      </div>
    ),
  ],
};

/**
 * A whole `git diff`: `splitUnifiedDiff` returns one patch per file, and each
 * file gets its own CodeDiff, incl. added, renamed, and binary files.
 */
export const MultiFilePatch: Story = {
  render: ({viewMode, changeIndicator, inlineHighlight}) => (
    <VStack gap={3}>
      {splitUnifiedDiff(CHANGE_SET).map(file => (
        <CodeDiff
          key={file.path ?? file.oldPath}
          source={file}
          viewMode={viewMode}
          changeIndicator={changeIndicator}
          inlineHighlight={inlineHighlight}
        />
      ))}
    </VStack>
  ),
};

/** Two versions of a text, passed as `source={{before, after}}`. */
export const FromTwoTexts: Story = {
  args: {
    source: {
      path: 'config/flags.yaml',
      before: [
        'flags:',
        '  checkout_v2: false',
        '  dark_mode: true',
        '  search_suggestions: false',
        '  # owner: payments',
        '  retries: 3',
      ].join('\n'),
      after: [
        'flags:',
        '  checkout_v2: true',
        '  dark_mode: true',
        '  search_suggestions: false',
        '  # owner: payments',
        '  retries: 5',
        '  timeout_ms: 2000',
      ].join('\n'),
    },
  },
};

/**
 * A rewrite too large to compare line by line: the changed lines fold behind a
 * labeled control until the reader shows them.
 */
export const LargeChange: Story = {
  args: {
    source: {
      path: 'src/generated/schema.ts',
      before: [
        '// Generated file. Do not edit.',
        ...Array.from(
          {length: 6000},
          (_, i) => `export const field${i} = 'v1-${i}';`,
        ),
        'export default {};',
      ].join('\n'),
      after: [
        '// Generated file. Do not edit.',
        ...Array.from(
          {length: 6000},
          (_, i) => `export const field${i} = 'v2-${i}';`,
        ),
        'export default {};',
      ].join('\n'),
    },
  },
};

/** File header actions: a "Viewed" checkbox that also folds the file away. */
export const ViewedToggle: Story = {
  render: args => {
    const [isViewed, setIsViewed] = useState(false);
    const [isOpen, setIsOpen] = useState(true);
    return (
      <CodeDiff
        {...args}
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
  },
};

interface Comment {
  id: number;
  side: CodeDiffLineRef['side'];
  lineNumber: number;
}

/**
 * Review comments: click a line number to open a comment under that line.
 * Anchors (side + lineNumber) stay put when switching view modes.
 */
export const ReviewComments: Story = {
  render: args => {
    const [viewMode, setViewMode] = useState<'unified' | 'split'>('unified');
    const [comments, setComments] = useState<Comment[]>([
      {id: 1, side: 'new', lineNumber: 13},
    ]);
    return (
      <VStack gap={3}>
        <HStack gap={2} vAlign="center">
          <StackItem size="fill">
            <Text type="supporting" color="secondary">
              Click a line number to add a comment.
            </Text>
          </StackItem>
          <Button
            label={viewMode === 'unified' ? 'Split view' : 'Unified view'}
            variant="secondary"
            onClick={() =>
              setViewMode(mode => (mode === 'unified' ? 'split' : 'unified'))
            }
          />
        </HStack>
        <CodeDiff
          {...args}
          viewMode={viewMode}
          onLineNumberClick={ref =>
            setComments(current => [
              ...current,
              {id: Date.now(), side: ref.side, lineNumber: ref.lineNumber},
            ])
          }
          renderLineAnnotation={ref => {
            const here = comments.filter(
              comment =>
                comment.side === ref.side &&
                comment.lineNumber === ref.lineNumber,
            );
            if (here.length === 0) {
              return null;
            }
            return (
              <VStack gap={2}>
                {here.map(comment => (
                  <Card key={comment.id}>
                    <HStack gap={2} vAlign="center">
                      <StackItem size="fill">
                        <Text>
                          {`Comment on ${comment.side} line ${comment.lineNumber}`}
                        </Text>
                      </StackItem>
                      <Button
                        label="Resolve"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setComments(current =>
                            current.filter(c => c.id !== comment.id),
                          )
                        }
                      />
                    </HStack>
                  </Card>
                ))}
              </VStack>
            );
          }}
        />
      </VStack>
    );
  },
};

/**
 * A multi-sentence comment wraps within the width the code sets; it never
 * widens the table.
 */
export const LongComment: Story = {
  args: {
    renderLineAnnotation: (ref: CodeDiffLineRef) =>
      ref.side === 'new' && ref.lineNumber === 13 ? (
        <Text type="body">
          Rounding once after the subtotal fixes the drift we saw on large
          carts, but it changes totals for carts that relied on per-item
          rounding. Before this lands, check the receipt snapshots, confirm the
          discount still applies to gift cards, and add a test with a 33%
          discount on three items so the rounding rule is pinned. If any partner
          integrations read the per-item totals, they need a heads-up as well.
        </Text>
      ) : null,
  },
};

/** Without line numbers, capped height. */
export const Compact: Story = {
  args: {hasLineNumbers: false, maxHeight: 240},
};
