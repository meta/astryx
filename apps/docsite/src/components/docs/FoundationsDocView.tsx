// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Suspense, useSyncExternalStore} from 'react';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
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
  {id: 'accessibility', label: 'Accessibility'},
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
    accessibility: [],
  };
  for (const section of sections) {
    const tab = tabs.find(({id}) => section.id?.startsWith(`${id}-`));
    result[tab?.id ?? 'implementation'].push(section);
  }
  const introduction = result.implementation.findIndex(
    section =>
      section.id === 'implementation-use-astryx-data-colors-in-chart-renderers',
  );
  if (introduction > 0) {
    result.implementation.unshift(
      ...result.implementation.splice(introduction, 1),
    );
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
  const hash = useSyncExternalStore(subscribeToHash, readHash, () => '');
  const requested = searchParams.get('tab');
  const tabSections = sectionsByTab(sections);
  const anchoredTab = tabs.find(({id}) =>
    buildOutline(tabSections[id]).outline.some(item => item.id === hash),
  )?.id;
  const tab =
    tabs.find(item => item.id === requested)?.id ?? anchoredTab ?? 'guidelines';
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
      rich
      navigation={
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
              panelId={id === tab ? `foundations-panel-${id}` : undefined}
            />
          ))}
        </TabList>
      }
      panel={{
        id: `foundations-panel-${tab}`,
        labelledBy: `foundations-tab-${tab}`,
        anchor: hash,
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
          rich
        />
      }>
      <FoundationsTabs {...props} />
    </Suspense>
  );
}
