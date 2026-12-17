// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Fragment, type ComponentType} from 'react';
import dynamic from 'next/dynamic';
import {VStack} from '@astryxdesign/core/Layout';
import type {DocSection} from '../../generated/docsRegistry';
import {ExampleBlock} from '../component-detail/ExampleBlock';
import {AnchorHeading} from './AnchorHeading';
import {ContentBlockRenderer} from './ContentBlockRenderer';
import {buildOutline, normalizeHeadingLevel} from './docOutline';

const examples = {
  'Chart styling in practice': {
    load: () => import('./foundations-examples/ChartStyling'),
    Preview: dynamic(() => import('./foundations-examples/ChartStyling')),
  },
  'Compare revenue and costs': {
    load: () => import('./FoundationsRevenueExample'),
    Preview: dynamic(() => import('./FoundationsRevenueExample')),
  },
  'Median response time by hour and weekday': {
    load: () => import('./foundations-examples/ResponseTimeHeatmap'),
    Preview: dynamic(
      () => import('./foundations-examples/ResponseTimeHeatmap'),
    ),
  },
  'Daily share prices': {
    load: () => import('./foundations-examples/SharePriceCandlestick'),
    Preview: dynamic(
      () => import('./foundations-examples/SharePriceCandlestick'),
    ),
  },
  'Change in online orders from last week': {
    load: () => import('./foundations-examples/OrderChangeHeatmap'),
    Preview: dynamic(() => import('./foundations-examples/OrderChangeHeatmap')),
  },
  'Online orders by day and time of day': {
    load: () => import('./foundations-examples/Heatmap'),
    Preview: dynamic(() => import('./foundations-examples/Heatmap')),
  },
} satisfies Record<
  string,
  {load: () => Promise<{default: ComponentType}>; Preview: ComponentType}
>;

// The guide owns preview sizing; copied examples fit their own containers.
const previewWidths: Record<string, string> = {
  'Chart styling in practice': 'min(560px, calc(100vw - 72px))',
  'Compare revenue and costs': 'min(400px, calc(100vw - 64px))',
  'Median response time by hour and weekday': 'min(560px, calc(100vw - 72px))',
  'Daily share prices': 'min(640px, calc(100vw - 72px))',
  'Online orders by day and time of day': 'min(560px, calc(100vw - 72px))',
  'Change in online orders from last week': 'min(560px, calc(100vw - 72px))',
};

function isExampleTitle(
  title: string | undefined,
): title is keyof typeof examples {
  return title !== undefined && Object.hasOwn(examples, title);
}

function isExampleCode(
  block: DocSection['content'][number] | undefined,
  title?: string,
) {
  return (
    block?.type === 'code' && block.label === title && isExampleTitle(title)
  );
}

export function FoundationsColorSets({
  section,
  id,
}: {
  section: DocSection;
  id: string;
}) {
  const {blockIds} = buildOutline([section]);
  const groups: number[][] = [[]];
  for (const [index, block] of section.content.entries()) {
    if (block.type === 'heading' && block.level === 3) {
      groups.push([]);
    }
    groups[groups.length - 1].push(index);
  }

  const renderBlock = (index: number) => {
    const block = section.content[index];
    const anchor = blockIds.get(`0:${index}`);
    const previous = section.content[index - 1];
    const next = section.content[index + 1];
    if (block.type === 'heading' && anchor) {
      if (isExampleTitle(block.text) && isExampleCode(next, block.text)) {
        const {load, Preview} = examples[block.text];
        return (
          <ExampleBlock
            key={index}
            componentName="Chart"
            preview={<Preview />}
            previewWidth={previewWidths[block.text]}
            entry={{
              anchorId: anchor,
              name: block.text,
              description: section.content[index + 2]?.text ?? '',
              source: next?.code ?? '',
              registryItemPath: null,
              load,
            }}
          />
        );
      }
      return (
        <AnchorHeading
          key={index}
          id={anchor}
          level={normalizeHeadingLevel(block.level)}
          type={
            section.title === 'Color sets' && block.level === 3
              ? 'display-3'
              : undefined
          }>
          {block.text}
        </AnchorHeading>
      );
    }
    if (
      isExampleCode(
        block,
        previous?.type === 'heading' ? previous.text : undefined,
      ) ||
      (block.type === 'prose' &&
        section.content[index - 2]?.type === 'heading' &&
        isExampleCode(previous, section.content[index - 2]?.text))
    ) {
      return null;
    }
    return (
      <Fragment key={index}>
        <ContentBlockRenderer block={block} richProse />
      </Fragment>
    );
  };

  return (
    <VStack gap={10}>
      <VStack gap={4}>
        <AnchorHeading id={id} level={2} type="display-3">
          {section.title}
        </AnchorHeading>
        {groups[0].map(renderBlock)}
      </VStack>
      {groups.slice(1).map(indices => (
        <VStack
          key={indices[0]}
          as="section"
          aria-labelledby={blockIds.get(`0:${indices[0]}`)}
          gap={4}>
          {indices.map(renderBlock)}
        </VStack>
      ))}
    </VStack>
  );
}
