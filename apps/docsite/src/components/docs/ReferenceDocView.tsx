// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {VStack} from '@astryxdesign/core/Layout';
import {AnchorHeading} from './AnchorHeading';
import {AnchorRedirect} from './AnchorRedirect';
import {ContentBlockRenderer} from './ContentBlockRenderer';
import {
  BestPracticesBlock,
  guidanceRow,
  type BestPracticesItem,
} from './BestPracticesBlock';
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
  const items: BestPracticesItem[] = [];
  for (const block of section.content) {
    if (
      block.type === 'list' &&
      (block.style === 'do' || block.style === 'dont')
    ) {
      const isDo = block.style === 'do';
      for (const item of block.items ?? []) {
        items.push(guidanceRow(isDo, item));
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
      <BestPracticesBlock items={items} swatches />
    </VStack>
  );
}

export function ReferenceDocView({
  title,
  description,
  sections,
  sectionOverrides,
  movedAnchors,
  navigation,
  panel,
  hasTabs,
  panelIntro,
  richProse,
}: {
  title: string;
  description: string;
  sections: DocSection[];
  sectionOverrides?: SectionOverrides;
  /** Saved anchors whose sections moved to another page, each to its new URL. */
  movedAnchors?: Record<string, string>;
  navigation?: ReactNode;
  hasTabs?: boolean;
  panelIntro?: ReactNode;
  richProse?: boolean;
  panel?: {id: string; labelledBy: string};
}) {
  const {sectionIds, blockIds, outline} = buildOutline(sections);
  const headings = showsSectionHeadings(sections);

  const content = sections.map((section, i) => {
    const id = sectionIds[i];
    const override = sectionOverrides?.[section.title];
    return (
      <VStack gap={4} key={section.title}>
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
                const items: BestPracticesItem[] = [];
                for (let j = blockIndex; j < section.content.length; j++) {
                  const run = section.content[j];
                  if (!isGuidanceList(run)) {
                    break;
                  }
                  for (const item of run.items ?? []) {
                    items.push(guidanceRow(run.style === 'do', item));
                  }
                }
                return (
                  <BestPracticesBlock key={blockIndex} items={items} swatches />
                );
              }
              return (
                <ContentBlockRenderer
                  key={blockIndex}
                  block={block}
                  richProse={richProse}
                />
              );
            })}
          </>
        )}
      </VStack>
    );
  });
  return (
    <DocPageLayout
      title={title}
      description={description}
      hasTabs={hasTabs}
      navigation={navigation}
      outline={headings ? outline : []}>
      {movedAnchors ? <AnchorRedirect anchors={movedAnchors} /> : null}
      {panel ? (
        <VStack
          gap={10}
          role="tabpanel"
          id={panel.id}
          aria-labelledby={panel.labelledBy}>
          {panelIntro}
          {content}
        </VStack>
      ) : (
        content
      )}
    </DocPageLayout>
  );
}
