// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Suspense, useEffect, useSyncExternalStore} from 'react';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {Text} from '@astryxdesign/core/Text';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import type {DocSection} from '../../generated/docsRegistry';
import {buildOutline} from './docOutline';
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

const tabs = [
  {id: 'guidelines', label: 'Guidelines'},
  {id: 'implementation', label: 'Implementation'},
  {id: 'tokens', label: 'Tokens'},
] as const;

type TabId = (typeof tabs)[number]['id'];
type FoundationsDocViewProps = {
  title: string;
  description: string;
  sections: DocSection[];
};

function sectionsByTab(sections: DocSection[]): Record<TabId, DocSection[]> {
  const result: Record<TabId, DocSection[]> = {
    guidelines: [],
    implementation: [],
    tokens: [],
  };
  for (const section of sections) {
    const tab = tabs.find(({id}) => section.id?.startsWith(`${id}-`));
    result[tab?.id ?? 'implementation'].push(section);
  }
  return result;
}

function subscribeToHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  window.addEventListener('popstate', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener('popstate', onChange);
  };
}

function readHash() {
  return window.location.hash.slice(1);
}

function FoundationsTabs({
  title,
  description,
  sections,
}: FoundationsDocViewProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const savedHash = useSyncExternalStore(subscribeToHash, readHash, () => '');
  const requested = searchParams.get('tab');
  const tabSections = sectionsByTab(sections);
  // A redirect from the old Token reference page keeps its fragment. Some of
  // those fragments now point to Chart styling in Guidelines.
  const legacyHash = [
    'reference',
    'color-sets-reference-color',
    'color-sets-compare-revenue-with-a-target',
  ].includes(savedHash)
    ? 'chart-styling-chart-marks'
    : savedHash === 'color-sets-spectrum'
      ? 'color-sets-multi-hue-ramps'
      : savedHash === 'color-sets-sequential-colors-by-response-time'
        ? 'color-sets-single-hue-heatmap'
        : savedHash === 'color-sets-heatmap' ||
            savedHash === 'color-sets-online-orders-by-day-and-time-of-day'
          ? 'color-sets-multi-hue-heatmap'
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
  const anchoredTab = tabs.find(({id}) =>
    buildOutline(tabSections[id]).outline.some(item => item.id === hash),
  )?.id;
  const tab =
    (requested === 'tokens' && anchoredTab === 'guidelines'
      ? anchoredTab
      : tabs.find(item => item.id === requested)?.id) ??
    anchoredTab ??
    'guidelines';
  useEffect(() => {
    if (hash && anchoredTab === tab) {
      document.getElementById(hash)?.scrollIntoView();
    }
  }, [tab, anchoredTab, hash]);
  const selectTab = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', value);
    router.replace(`${pathname}?${params.toString()}`, {scroll: false});
  };

  return (
    <ReferenceDocView
      title={title}
      description={description}
      sections={tabSections[tab]}
      sectionOverrides={sectionOverrides}
      hasTabs
      richProse={tab !== 'tokens'}
      navigation={
        <>
          <TabList
            value={tab}
            onChange={selectTab}
            role="tablist"
            aria-label={title}
            hasDivider>
            {tabs.map(({id, label}) => (
              <Tab
                key={id}
                id={`foundations-tab-${id}`}
                value={id}
                label={label}
                panelId={`foundations-panel-${id}`}
              />
            ))}
          </TabList>
          {tabs
            .filter(item => item.id !== tab)
            .map(({id}) => (
              <div
                key={id}
                hidden
                role="tabpanel"
                id={`foundations-panel-${id}`}
                aria-labelledby={`foundations-tab-${id}`}
              />
            ))}
        </>
      }
      panelIntro={
        tab === 'tokens' ? (
          <Text color="secondary">
            Colors are shown in the Astryx Neutral theme.
          </Text>
        ) : null
      }
      panel={{
        id: `foundations-panel-${tab}`,
        labelledBy: `foundations-tab-${tab}`,
      }}
    />
  );
}

export function FoundationsDocView(props: FoundationsDocViewProps) {
  const fallbackSections = sectionsByTab(props.sections).guidelines;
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
