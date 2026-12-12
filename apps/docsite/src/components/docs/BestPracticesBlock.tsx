// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {Table, pixel} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
import {MarkdownText} from '../MarkdownText';
import {DocImage} from './DocImage';
import {docsSwatchPlugins} from './docsSwatchPlugins';
import type {
  ContentBlock,
  DocImageSource,
  DocListItem,
} from '../../generated/docsRegistry';

export interface BestPracticesItem {
  guidance: boolean;
  description: string;
  /** The item's own picture, shown below its text in its row. */
  image?: DocImageSource;
}

/** Whether a block is a do or dont list, which the guidance table shows. */
export function isGuidanceList(block: ContentBlock | undefined) {
  return (
    block?.type === 'list' && (block.style === 'do' || block.style === 'dont')
  );
}

/** A do/don't item as the guidance table shows it: its text, and its picture. */
export function guidanceRow(
  guidance: boolean,
  item: DocListItem,
): BestPracticesItem {
  return typeof item === 'string'
    ? {guidance, description: item}
    : {guidance, description: item.text, image: item.image};
}

export function BestPracticesBlock({
  items,
  swatches = false,
}: {
  items: BestPracticesItem[];
  /** Draws each swatch tag: a doc page's guidance, read with tags kept. */
  swatches?: boolean;
}) {
  const data = items.map(item => ({
    guidance: item.guidance as unknown,
    description: item.description as unknown,
    image: item.image as unknown,
  })) as Record<string, unknown>[];

  return (
    <Card variant="default">
      <Table
        data={data}
        columns={[
          {
            key: 'guidance',
            header: 'Guidance',
            width: pixel(100),
            renderCell: (item: Record<string, unknown>) => (
              <Badge
                label={item.guidance ? 'Do' : "Don't"}
                variant={item.guidance ? 'success' : 'error'}
              />
            ),
          },
          {
            key: 'description',
            header: 'Practices',
            renderCell: (item: Record<string, unknown>) => {
              const description = (
                <MarkdownText
                  type="body"
                  inlinePlugins={swatches ? docsSwatchPlugins : undefined}>
                  {item.description as string}
                </MarkdownText>
              );
              return item.image == null ? (
                description
              ) : (
                <VStack gap={3}>
                  {description}
                  <DocImage image={item.image as DocImageSource} />
                </VStack>
              );
            },
          },
        ]}
        density="spacious"
        dividers="rows"
      />
    </Card>
  );
}
