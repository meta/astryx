// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {VStack} from '@astryxdesign/core/Layout';
import {AnchorHeading} from './AnchorHeading';
import {AnchorRedirect} from './AnchorRedirect';
import {ContentBlockRenderer} from './ContentBlockRenderer';
import {BestPracticesBlock} from './BestPracticesBlock';
import {DocPageLayout} from './DocPageLayout';
import {
  buildOutline,
  isBestPracticesSection,
  isGuidanceList,
  normalizeHeadingLevel,
  showsSectionHeadings,
} from './docOutline';
import type {DocSection} from '../../generated/docsRegistry';
import type {ReactNode} from 'react';

export type SectionOverrides = Record<
  string,
  (section: DocSection, id: string) => ReactNode
>;

function BestPracticesSection({
  section,
  id,
  showHeading,
}: {
  section: DocSection;
  id: string;
  showHeading: boolean;
}) {
  const items: {guidance: boolean; description: string}[] = [];
  for (const block of section.content) {
    if (
      block.type === 'list' &&
      (block.style === 'do' || block.style === 'dont')
    ) {
      const isDo = block.style === 'do';
      for (const item of block.items ?? []) {
        items.push({guidance: isDo, description: item});
      }
    }
  }
  return (
    <VStack gap={4}>
      {showHeading ? (
        <AnchorHeading id={id} level={2} type="display-3">
          {section.title}
        </AnchorHeading>
      ) : (
        <span id={id} />
      )}
      <BestPracticesBlock items={items} />
    </VStack>
  );
}

export function ReferenceDocView({
  title,
  description,
  sections,
  sectionOverrides,
  movedAnchors,
  showColorSwatches,
}: {
  title: string;
  description: ReactNode;
  sections: DocSection[];
  sectionOverrides?: SectionOverrides;
  /** Saved anchors whose sections moved to another page, each to its new URL. */
  movedAnchors?: Record<string, string>;
  showColorSwatches?: boolean;
}) {
  const {sectionIds, blockIds, outline} = buildOutline(sections);
  const headings = showsSectionHeadings(sections);

  return (
    <DocPageLayout
      title={title}
      description={description}
      outline={headings ? outline : []}>
      {movedAnchors ? <AnchorRedirect anchors={movedAnchors} /> : null}
      {sections.map((section, i) => {
        const id = sectionIds[i];
        const override = sectionOverrides?.[section.title];
        return (
          <VStack gap={4} key={section.title}>
            {showColorSwatches && id === 'chart-surface' ? (
              <Banner
                status="warning"
                title="For review: Chart surface and the sections below"
                description="Should any of the guidance below live in Chart types & anatomy instead?"
                endContent={
                  <Button
                    variant="secondary"
                    size="sm"
                    label="Chart types & anatomy"
                    href="/docs/visualization-chart-types-and-anatomy"
                  />
                }
              />
            ) : null}
            {override ? (
              override(section, id)
            ) : isBestPracticesSection(section) ? (
              <BestPracticesSection
                section={section}
                id={id}
                showHeading={headings}
              />
            ) : (
              <>
                {headings ? (
                  <AnchorHeading id={id} level={2} type="display-3">
                    {section.title}
                  </AnchorHeading>
                ) : (
                  <span id={id} />
                )}
                {section.content.map((block, blockIndex) => {
                  if (block.type === 'heading') {
                    const blockId = blockIds.get(`${i}:${blockIndex}`);
                    if (blockId != null) {
                      return (
                        <AnchorHeading
                          key={blockIndex}
                          id={blockId}
                          level={normalizeHeadingLevel(block.level)}>
                          {block.text ?? ''}
                        </AnchorHeading>
                      );
                    }
                  }
                  // A run of do/dont lists is one badge table, so guidance
                  // keeps its Do/Don't label outside all-guidance sections.
                  if (isGuidanceList(block)) {
                    if (isGuidanceList(section.content[blockIndex - 1])) {
                      return null;
                    }
                    const items: {guidance: boolean; description: string}[] =
                      [];
                    for (let j = blockIndex; j < section.content.length; j++) {
                      const run = section.content[j];
                      if (!isGuidanceList(run)) {
                        break;
                      }
                      for (const item of run.items ?? []) {
                        items.push({
                          guidance: run.style === 'do',
                          description: item,
                        });
                      }
                    }
                    return (
                      <BestPracticesBlock key={blockIndex} items={items} />
                    );
                  }
                  return (
                    <ContentBlockRenderer
                      key={blockIndex}
                      block={block}
                      showColorSwatches={
                        showColorSwatches && id !== 'typography'
                      }
                    />
                  );
                })}
              </>
            )}
          </VStack>
        );
      })}
    </DocPageLayout>
  );
}
