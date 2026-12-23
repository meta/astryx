// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Suspense, useEffect} from 'react';
import {Text} from '@astryxdesign/core/Text';
import type {DocSection} from '../../generated/docsRegistry';
import {
  CHART_STYLING_TABS as tabs,
  presentTabs,
  sectionsByTab,
} from '../../lib/docTabs.mjs';
import {buildOutline} from './docOutline';
import {anchoredTabOf, DocTabList, docTabPanel, useDocTabs} from './DocTabs';
import {FoundationsColorSets} from './FoundationsColorSets';
import {ReferenceDocView, type SectionOverrides} from './ReferenceDocView';

const sectionOverrides: SectionOverrides = {
  'Chart styling': (section, id) => (
    <FoundationsColorSets section={section} id={id} />
  ),
  'Color sets': (section, id) => (
    <FoundationsColorSets section={section} id={id} />
  ),
};

type FoundationsDocViewProps = {
  title: string;
  description: string;
  sections: DocSection[];
  /** The Token reference summary, shown above the Tokens tab. */
  tokensIntro?: string;
};

function FoundationsTabs({
  title,
  description,
  sections,
  tokensIntro,
}: FoundationsDocViewProps) {
  const {
    hash: savedHash,
    requested,
    requestedTab,
    defaultTab,
    shownTabs,
    tabSections,
    selectTab,
  } = useDocTabs(tabs, sections);
  // A redirect from the old Token reference page keeps its fragment. Some of
  // those fragments now point to Chart styling in Guidelines.
  const legacyHash = [
    'reference',
    'color-sets-reference-color',
    'color-sets-compare-revenue-with-a-target',
  ].includes(savedHash)
    ? 'chart-styling-annotations'
    : savedHash === 'color-sets-spectrum'
      ? 'color-sets-multi-hue-ramp'
      : savedHash === 'color-sets-heatmap'
        ? 'color-sets-online-orders-by-day-and-time-of-day'
        : savedHash === 'chart-styling-daily-share-prices' ||
            savedHash === 'color-sets-compare-spending-with-budget'
          ? 'color-sets-daily-share-prices'
          : undefined;
  const stylingHash = legacyHash ?? `chart-styling-${savedHash}`;
  const hash =
    requested === 'tokens' &&
    buildOutline(tabSections.guidelines).outline.some(
      item => item.id === stylingHash,
    )
      ? stylingHash
      : (legacyHash ?? savedHash);
  const anchoredTab = anchoredTabOf(shownTabs, tabSections, hash);
  const tab =
    (requested === 'tokens' && anchoredTab === 'guidelines'
      ? anchoredTab
      : requestedTab) ??
    anchoredTab ??
    defaultTab;
  useEffect(() => {
    if (hash && anchoredTab === tab) {
      document.getElementById(hash)?.scrollIntoView();
    }
  }, [tab, anchoredTab, hash]);

  return (
    <ReferenceDocView
      title={title}
      description={description}
      sections={tabSections[tab]}
      sectionOverrides={sectionOverrides}
      hasTabs
      richProse={tab !== 'tokens'}
      navigation={
        <DocTabList
          tabs={shownTabs}
          value={tab}
          onChange={selectTab}
          label={title}
          idPrefix="foundations"
        />
      }
      panelIntro={
        tab === 'tokens' && tokensIntro ? (
          <Text color="secondary">{tokensIntro}</Text>
        ) : null
      }
      panel={docTabPanel('foundations', tab)}
    />
  );
}

export function FoundationsDocView(props: FoundationsDocViewProps) {
  const split = sectionsByTab(tabs, props.sections);
  const fallbackSections = split[presentTabs(tabs, split)[0].id];
  return (
    <Suspense
      fallback={
        <ReferenceDocView
          {...props}
          sections={fallbackSections}
          sectionOverrides={sectionOverrides}
          hasTabs
          richProse
        />
      }>
      <FoundationsTabs {...props} />
    </Suspense>
  );
}
