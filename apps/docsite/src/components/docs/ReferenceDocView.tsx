// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {lazy, Suspense} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {VStack} from '@astryxdesign/core/Layout';
import {ComponentPreviewTheme} from '../component-detail/ComponentPreviewTheme';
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
    previewWidth: 'min(520px, calc(100vw - 80px))',
    description:
      'Tuesday recorded zero orders. Wednesday has no data, so the line breaks there and View counts says “No data”, not 0.',
    load: () => import('./foundations-examples/OrderValues'),
  },
  'Chart states': {
    section: 'guidelines-states',
    anchorId: 'preview-weekly-order-states',
    description:
      'Compare six states in the same card. Refreshing retains the last chart; partial data names what is missing. Clear filters and Retry demonstrate sample transitions without fetching data.',
    load: () => import('./foundations-examples/OrderStates'),
  },
  'Keep a selection as data updates': {
    section: 'guidelines-states',
    anchorId: 'live-order-updates',
    description:
      'Select Simulate update twice. The first update keeps 9:00 selected because it is still visible. The second moves the time window forward and explains why the selection clears.',
    load: () => import('./foundations-examples/LiveOrders'),
  },
  'Inspect orders': {
    section: 'guidelines-interactions',
    anchorId: 'inspect-orders-by-channel',
    previewWidth: 'min(540px, calc(100vw - 80px))',
    description:
      'Hover over or touch a day’s bars to see the Online and In-store counts without filtering the chart. The bars take no keyboard focus, so with a keyboard or a screen reader, open View counts to read the same counts as a table.',
    load: () => import('./foundations-examples/InspectOrders'),
  },
  'Explore orders': {
    section: 'guidelines-interactions',
    anchorId: 'explore-orders',
    description:
      'Use the dropdown in the card header to switch between four ways to explore the same orders. Hover over the chart for exact counts; the built-in data table provides those counts to screen readers.',
    load: () => import('./foundations-examples/ExploreOrders'),
  },
  'Zoom range': {
    section: 'guidelines-interactions',
    anchorId: 'zoom-range',
    previewWidth: 'min(520px, calc(100vw - 88px))',
    description:
      'Use Zoom in or Zoom out to change the dates shown without changing the full-week total. Select Reset to see the whole week again.',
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
              <ComponentPreviewTheme>
                <Card id="annotated-chart">
                  <VStack gap={3} hAlign="center" padding={4}>
                    <VStack width="min(540px, 100%)">
                      <Suspense fallback={null}>
                        <ChartAnatomy />
                      </Suspense>
                    </VStack>
                  </VStack>
                </Card>
              </ComponentPreviewTheme>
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
                    showTitle={false}
                    previewWidth="min(540px, calc(100vw - 88px))"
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
                if (block.label === 'Keep a selection as data updates') {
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
                    previewWidth={
                      'previewWidth' in example &&
                      typeof example.previewWidth === 'string'
                        ? example.previewWidth
                        : undefined
                    }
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
                    previewWidth="min(560px, calc(100vw - 88px))"
                    entry={{
                      anchorId: 'compare-related-charts',
                      name: block.label,
                      description:
                        'The West and East charts share a scale from 0 to 600 requests and the same weeks. Response time uses a separate scale from 0 to 200 milliseconds. The data is illustrative.',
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
                        'The chart shows the three top-selling products and groups the other seven into one line. The leading products keep their colors and the chart keeps the same scale.',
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
