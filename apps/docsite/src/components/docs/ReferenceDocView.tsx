// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {lazy, Suspense} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {VStack} from '@astryxdesign/core/Layout';
import {ExampleBlock} from '../component-detail/ExampleBlock';
import {chartTypeExamples} from './chart-types-examples/examples';
import {AnchorRedirect} from './AnchorRedirect';
import {AnchorHeading} from './AnchorHeading';
import {ContentBlockRenderer} from './ContentBlockRenderer';
import {
  BestPracticesBlock,
  guidanceRow,
  type BestPracticesItem,
} from './BestPracticesBlock';
import {DocPageLayout} from './DocPageLayout';
import {
  LayoutDemoBlock,
  LegendDemoBlock,
  LegendDirectionDemoBlock,
  LiveOrdersDemoBlock,
  OrderStatesDemoBlock,
  ProductSeriesDemoBlock,
} from './LayoutDemoBlock';
import {
  buildOutline,
  isBestPracticesSection,
  isGuidanceList,
  normalizeHeadingLevel,
  showsSectionHeadings,
} from './docOutline';
import type {DocSection} from '../../generated/docsRegistry';
import type {ReactNode} from 'react';

const ChartAnatomy = lazy(() => import('./foundations-examples/ChartAnatomy'));

const loadRelatedCharts = () => import('./foundations-examples/RelatedCharts');

const loadProductSeries = () => import('./foundations-examples/ProductSeries');

const layoutExamples = {
  'Legend placement': {
    section: 'guidelines-layout-responsiveness',
    anchorId: 'legend-placement',
    description:
      'Choose Start or End, then select Narrow preview. In the narrow preview, the legend moves below the chart and wraps without separating keys from their labels.',
    load: () => import('./foundations-examples/LegendLayout'),
  },
  'Zero vs. missing': {
    section: 'guidelines-data-content',
    anchorId: 'zero-and-missing-orders',
    description:
      'Tuesday recorded zero orders. Wednesday has no report, so it is shown as missing, not zero. The table makes the distinction explicit.',
    load: () => import('./foundations-examples/OrderValues'),
  },
  'Chart states': {
    section: 'guidelines-states',
    anchorId: 'preview-weekly-order-states',
    description:
      'Compare six states in the same card. Refreshing retains the last chart; partial data names what is missing. Clear filters and Retry demonstrate sample transitions without fetching data.',
    load: () => import('./foundations-examples/OrderStates'),
  },
  'Live updates': {
    section: 'guidelines-states',
    anchorId: 'live-order-updates',
    description:
      'With 9:00 selected, refresh once to update a count in the same window. Refresh again to see 9:00 leave the window and read why its selection was cleared. The region filter and scale stay fixed. Replay to try it again.',
    load: () => import('./foundations-examples/LiveOrders'),
  },
  'Inspect orders': {
    section: 'guidelines-interactions',
    anchorId: 'inspect-orders-by-channel',
    description:
      'Hover to see both sales channels together, or use the day selector to read the same counts without hovering. The selector does not filter the chart.',
    load: () => import('./foundations-examples/InspectOrders'),
  },
  'Explore orders': {
    section: 'guidelines-interactions',
    anchorId: 'explore-orders',
    description:
      'Use the Example dropdown in the card header to switch between four ways to explore the same orders. Only the controls used in the chart appear in the preview.',
    load: () => import('./foundations-examples/ExploreOrders'),
  },
  'Zoom range': {
    section: 'guidelines-interactions',
    anchorId: 'zoom-range',
    description:
      'Choose a region, then narrow the visible range with Start and End. The full-week total stays the same. Reset zoom restores the full week without clearing the region filter.',
    load: () => import('./foundations-examples/OrderRange'),
  },
  'Legend direction': {
    section: 'guidelines-rtl',
    anchorId: 'legend-reading-direction',
    description:
      'Switch reading direction or move the legend to the end. The legend changes sides, but the weeks and data stay in order.',
    load: () => import('./foundations-examples/LegendDirection'),
  },
};

const styles = stylex.create({
  anchoredSection: {position: 'relative'},
  hiddenSectionAnchor: {
    position: 'absolute',
    insetBlockStart: 0,
    scrollMarginTop:
      'calc(var(--appshell-header-height, 0px) + var(--docs-anchor-offset, 0px) + 16px)',
  },
  sectionSpacing: {
    rowGap: `calc(${spacingVars['--spacing-10']} + ${spacingVars['--spacing-4']})`,
  },
});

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
  hiddenHeadingId,
  emphasizeSubheadings,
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
  hiddenHeadingId?: string;
  emphasizeSubheadings?: boolean;
  movedAnchors?: Record<string, string>;
  navigation?: ReactNode;
  hasTabs?: boolean;
  panelIntro?: ReactNode;
  richProse?: boolean;
  panel?: {id: string; labelledBy: string; anchor?: string};
}) {
  const {sectionIds, blockIds, outline} = buildOutline(sections);
  const headings = showsSectionHeadings(sections);

  const content = sections.map((section, i) => {
    const id = sectionIds[i];
    const override = sectionOverrides?.[section.title];
    const hideHeading =
      hiddenHeadingId != null && section.id === hiddenHeadingId;
    return (
      <VStack
        gap={4}
        key={section.title}
        xstyle={hideHeading && styles.anchoredSection}>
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
            {headings && !hideHeading ? (
              <AnchorHeading id={id} level={2} type="display-3">
                {section.title}
              </AnchorHeading>
            ) : (
              <span
                id={id}
                {...stylex.props(hideHeading && styles.hiddenSectionAnchor)}
              />
            )}
            {section.id === 'anatomy' && (
              <Card id="annotated-chart">
                <VStack gap={3} hAlign="center" padding={4}>
                  <Suspense fallback={null}>
                    <ChartAnatomy />
                  </Suspense>
                </VStack>
              </Card>
            )}
            {section.content.map((block, blockIndex) => {
              const chartType =
                block.type === 'code' && block.label
                  ? chartTypeExamples[block.label]
                  : undefined;
              if (chartType && chartType.section === section.id) {
                return (
                  <ExampleBlock
                    key={blockIndex}
                    componentName="Chart"
                    showDescription={Boolean(chartType.description)}
                    entry={{
                      anchorId: chartType.anchorId,
                      name: block.label ?? '',
                      description: chartType.description ?? '',
                      source: block.code ?? '',
                      registryItemPath: null,
                      load: chartType.load,
                    }}
                  />
                );
              }
              const example =
                block.type === 'code' && block.label
                  ? layoutExamples[block.label as keyof typeof layoutExamples]
                  : undefined;
              if (example && example.section === section.id) {
                const entry = {
                  anchorId: example.anchorId,
                  name: block.label ?? '',
                  description: example.description,
                  source: block.code ?? '',
                  registryItemPath: null,
                  load: example.load,
                };
                if (block.label === 'Legend placement') {
                  return <LegendDemoBlock key={blockIndex} entry={entry} />;
                }
                if (block.label === 'Chart states') {
                  return (
                    <OrderStatesDemoBlock key={blockIndex} entry={entry} />
                  );
                }
                if (block.label === 'Live updates') {
                  return <LiveOrdersDemoBlock key={blockIndex} entry={entry} />;
                }
                if (block.label === 'Legend direction') {
                  return (
                    <LegendDirectionDemoBlock key={blockIndex} entry={entry} />
                  );
                }
                return block.label === 'Explore orders' ? (
                  <LayoutDemoBlock key={blockIndex} entry={entry} />
                ) : (
                  <ExampleBlock
                    key={blockIndex}
                    componentName="Chart"
                    entry={entry}
                  />
                );
              }
              if (
                section.id === 'guidelines-layout-responsiveness' &&
                block.type === 'code' &&
                block.label === 'Compare related charts'
              ) {
                return (
                  <ExampleBlock
                    key={blockIndex}
                    componentName="Chart"
                    entry={{
                      anchorId: 'compare-related-charts',
                      name: block.label,
                      description:
                        'The West and East charts share a 0–600 request scale and the same weeks. Response time uses a separate 0–200 millisecond scale. The data is illustrative.',
                      source: block.code ?? '',
                      registryItemPath: null,
                      load: loadRelatedCharts,
                    }}
                  />
                );
              }
              if (
                (section.id === 'guidelines-data-content' ||
                  section.id === 'how-many-series') &&
                block.type === 'code' &&
                block.label === 'Keep product series consistent'
              ) {
                return (
                  <ProductSeriesDemoBlock
                    key={blockIndex}
                    entry={{
                      anchorId: 'keep-product-series-consistent',
                      name: block.label,
                      description:
                        'Compare all 10 products with the grouped view. Grouping seven smaller products into Other leaves four lines, without changing the scale or the colors of the three leading products.',
                      source: block.code ?? '',
                      registryItemPath: null,
                      load: loadProductSeries,
                    }}
                  />
                );
              }
              if (block.type === 'heading') {
                const blockId = blockIds.get(`${i}:${blockIndex}`);
                if (blockId != null) {
                  return (
                    <AnchorHeading
                      key={blockIndex}
                      id={blockId}
                      level={normalizeHeadingLevel(block.level)}
                      emphasizeSubheading={emphasizeSubheadings}
                      omitTopSpacing={hideHeading && blockIndex === 0}>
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
                  richProse={
                    richProse ||
                    (block.type === 'list' &&
                      (section.id === 'anatomy' || section.id === 'tooltips'))
                  }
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
      outline={
        headings
          ? outline.filter(
              item =>
                item.id !==
                (hiddenHeadingId
                  ? sectionIds[
                      sections.findIndex(
                        section => section.id === hiddenHeadingId,
                      )
                    ]
                  : undefined),
            )
          : []
      }>
      {movedAnchors ? <AnchorRedirect anchors={movedAnchors} /> : null}
      {panel ? (
        <div
          id={panel.id}
          role="tabpanel"
          aria-labelledby={panel.labelledBy}
          tabIndex={0}
          ref={element => {
            if (element && panel.anchor) {
              const target = document.getElementById(panel.anchor);
              if (target && element.contains(target)) {
                target.scrollIntoView({block: 'start'});
              }
            }
          }}>
          <VStack
            gap={10}
            xstyle={emphasizeSubheadings && styles.sectionSpacing}>
            {panelIntro}
            {content}
          </VStack>
        </div>
      ) : (
        content
      )}
    </DocPageLayout>
  );
}
