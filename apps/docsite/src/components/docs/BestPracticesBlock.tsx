// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {Table, pixel} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
import {MarkdownText} from '../MarkdownText';
import {DocImage} from './DocImage';
import type {DocImageSource} from '../../generated/docsRegistry';

interface BestPracticesItem {
  guidance: boolean;
  description: string;
  /** The item's own picture, shown below its text in its row. */
  image?: DocImageSource;
}

export function BestPracticesBlock({items}: {items: BestPracticesItem[]}) {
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
            renderCell: (item: Record<string, unknown>) =>
              item.image == null ? (
                <MarkdownText type="body">
                  {item.description as string}
                </MarkdownText>
              ) : (
                <VStack gap={3}>
                  <MarkdownText type="body">
                    {item.description as string}
                  </MarkdownText>
                  <DocImage image={item.image as DocImageSource} />
                </VStack>
              ),
          },
        ]}
        density="spacious"
        dividers="rows"
      />
    </Card>
  );
}
