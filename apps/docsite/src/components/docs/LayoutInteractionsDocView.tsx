// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Suspense, useSyncExternalStore} from 'react';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import type {DocSection} from '../../generated/docsRegistry';
import {buildOutline} from './docOutline';
import {ReferenceDocView} from './ReferenceDocView';

const tabs = [
  {id: 'guidelines', label: 'Guidelines'},
  {id: 'implementation', label: 'Implementation'},
] as const;

type TabId = (typeof tabs)[number]['id'];
const hiddenHeadings: Record<TabId, string> = {
  guidelines: 'guidelines-layout-responsiveness',
  implementation: 'implementation-overview',
};
type LayoutInteractionsDocViewProps = {
  title: string;
  description: string;
  sections: DocSection[];
};

function sectionsByTab(sections: DocSection[]): Record<TabId, DocSection[]> {
  const result: Record<TabId, DocSection[]> = {
    guidelines: [],
    implementation: [],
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

function LayoutInteractionsTabs({
  title,
  description,
  sections,
}: LayoutInteractionsDocViewProps) {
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

      hiddenHeadingId={hiddenHeadings[tab]}
      emphasizeSubheadings
      richProse
      hasTabs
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
                id={`layout-interactions-tab-${id}`}
                value={id}
                label={label}
                panelId={`layout-interactions-panel-${id}`}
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
                id={`layout-interactions-panel-${id}`}
                aria-labelledby={`layout-interactions-tab-${id}`}
              />
            ))}
        </>
      }
      panel={{
        id: `layout-interactions-panel-${tab}`,
        labelledBy: `layout-interactions-tab-${tab}`,
        anchor: hash,
      }}
    />
  );
}

export function LayoutInteractionsDocView(
  props: LayoutInteractionsDocViewProps,
) {
  const fallbackSections = sectionsByTab(props.sections).guidelines;
  return (
    <Suspense
      fallback={
        <ReferenceDocView
          {...props}
          sections={fallbackSections}

          hiddenHeadingId={hiddenHeadings.guidelines}
          emphasizeSubheadings
          richProse
        />
      }>
      <LayoutInteractionsTabs {...props} />
    </Suspense>
  );
}
