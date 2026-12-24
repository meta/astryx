// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file The tab plumbing that the tabbed doc pages share.
 * @input A page's tabs (from docTabs.mjs) and its sections.
 * @output The URL's tab and fragment, each tab's sections, the tabs that hold
 *   a section, a tab change that writes `?tab=` to the URL, and the tab list
 *   with a hidden panel for each inactive tab.
 * @position Used by FoundationsDocView and GuidelinesImplementationDocView.
 */

import {useSyncExternalStore} from 'react';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import type {DocSection} from '../../generated/docsRegistry';
import {presentTabs, sectionsByTab} from '../../lib/docTabs.mjs';
import {buildOutline} from './docOutline';

type DocTab<T extends string> = {readonly id: T; readonly label: string};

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

/** The ids of the tab and the panel for one tab of a page. */
export function docTabPanel(idPrefix: string, tab: string) {
  return {id: `${idPrefix}-panel-${tab}`, labelledBy: `${idPrefix}-tab-${tab}`};
}

/** The tab whose outline holds the anchor, if any. */
export function anchoredTabOf<T extends string>(
  tabs: readonly DocTab<T>[],
  tabSections: Record<T, DocSection[]>,
  anchor: string,
): T | undefined {
  return tabs.find(({id}) =>
    buildOutline(tabSections[id]).outline.some(item => item.id === anchor),
  )?.id;
}

/**
 * Reads the tab and fragment from the URL. Must render inside Suspense,
 * because it reads the search params.
 */
export function useDocTabs<T extends string>(
  tabs: readonly DocTab<T>[],
  sections: DocSection[],
) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const hash = useSyncExternalStore(subscribeToHash, readHash, () => '');
  const requested = searchParams.get('tab');
  const selectTab = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', value);
    router.replace(`${pathname}?${params.toString()}`, {scroll: false});
  };
  const tabSections = sectionsByTab(tabs, sections);
  const shownTabs = presentTabs(tabs, tabSections);
  return {
    hash,
    requested,
    /** The URL's tab, when the page shows it. */
    requestedTab: shownTabs.find(item => item.id === requested)?.id,
    /** The first tab the page shows: the tab when the URL names none it shows. */
    defaultTab: shownTabs[0].id,
    shownTabs,
    tabSections,
    selectTab,
  };
}

/**
 * The page's tab list. Each tab controls a panel in the page: the view
 * renders the active one, and this renders an empty hidden panel for each
 * inactive tab.
 */
export function DocTabList<T extends string>({
  tabs,
  value,
  onChange,
  label,
  idPrefix,
}: {
  tabs: readonly DocTab<T>[];
  value: T;
  onChange: (value: string) => void;
  label: string;
  idPrefix: string;
}) {
  return (
    <>
      <TabList
        value={value}
        onChange={onChange}
        role="tablist"
        aria-label={label}
        hasDivider>
        {tabs.map(({id, label: tabLabel}) => (
          <Tab
            key={id}
            id={docTabPanel(idPrefix, id).labelledBy}
            value={id}
            label={tabLabel}
            panelId={docTabPanel(idPrefix, id).id}
          />
        ))}
      </TabList>
      {tabs
        .filter(item => item.id !== value)
        .map(({id}) => (
          <div
            key={id}
            hidden
            role="tabpanel"
            id={docTabPanel(idPrefix, id).id}
            aria-labelledby={docTabPanel(idPrefix, id).labelledBy}
          />
        ))}
    </>
  );
}
