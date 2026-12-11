// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Fragment, type ComponentType} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import type {DocSection} from '../../generated/docsRegistry';
import {ExampleBlock} from '../component-detail/ExampleBlock';
import {AnchorHeading} from './AnchorHeading';
import {ContentBlockRenderer} from './ContentBlockRenderer';
import {buildOutline, normalizeHeadingLevel} from './docOutline';

const exampleLoaders: Record<string, () => Promise<{default: ComponentType}>> =
  {
    'Compare revenue and costs': () => import('./FoundationsRevenueExample'),
    'Performance table': () =>
      import('./foundations-examples/PerformanceTable'),
    'Share of U.S. retail sales online': () =>
      import('./foundations-examples/UsageTiers'),
    'Compare revenue with a target': () =>
      import('./foundations-examples/RevenueTarget'),
    'Global temperature above and below average': () =>
      import('./foundations-examples/DivergingTarget'),
    'Hourly electricity use by building': () =>
      import('./foundations-examples/Electricity'),
    'Online orders by day and time of day': () =>
      import('./foundations-examples/Heatmap'),
  };

function isExampleCode(
  block: DocSection['content'][number] | undefined,
  title?: string,
) {
  return (
    block?.type === 'code' &&
    block.label === title &&
    title !== undefined &&
    Object.hasOwn(exampleLoaders, title)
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

  return (
    <VStack gap={10}>
      <VStack gap={4}>
        <AnchorHeading id={id} level={2} type="display-3">
          {section.title}
        </AnchorHeading>
        {groups[0].map(index => (
          <ContentBlockRenderer
            key={index}
            block={section.content[index]}
            rich
          />
        ))}
      </VStack>
      {groups.slice(1).map(indices => (
        <VStack
          key={indices[0]}
          as="section"
          aria-labelledby={blockIds.get(`0:${indices[0]}`)}
          gap={4}>
          {indices.map(index => {
            const block = section.content[index];
            const anchor = blockIds.get(`0:${index}`);
            const previous = section.content[index - 1];
            const next = section.content[index + 1];
            if (block.type === 'heading' && anchor) {
              if (block.text && isExampleCode(next, block.text)) {
                return (
                  <ExampleBlock
                    key={index}
                    componentName="Chart"
                    entry={{
                      anchorId: anchor,
                      name: block.text,
                      description: section.content[index + 2]?.text ?? '',
                      source: next?.code ?? '',
                      registryItemPath: null,
                      load: exampleLoaders[block.text],
                    }}
                  />
                );
              }
              return (
                <AnchorHeading
                  key={index}
                  id={anchor}
                  level={normalizeHeadingLevel(block.level)}
                  type={block.level === 3 ? 'display-3' : undefined}>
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
                <ContentBlockRenderer block={block} rich />
              </Fragment>
            );
          })}
        </VStack>
      ))}
    </VStack>
  );
}
