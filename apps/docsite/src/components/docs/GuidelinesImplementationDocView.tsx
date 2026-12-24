// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file A reference page whose sections sit on a Guidelines tab and an
 *   Implementation tab.
 * @input The page's tabs (from docTabs.mjs), sections, the section whose
 *   heading each tab hides, and the page's moved anchors.
 * @output The tab list and the active tab's sections. Before the URL is
 *   read, the first tab's sections without the tab list.
 * @position Used by the docs topic page for Chart types and Layout &
 *   interactions.
 */

import {Suspense} from 'react';
import type {DocSection} from '../../generated/docsRegistry';
import {presentTabs, sectionsByTab} from '../../lib/docTabs.mjs';
import {anchoredTabOf, DocTabList, docTabPanel, useDocTabs} from './DocTabs';
import {ReferenceDocView} from './ReferenceDocView';

type Tabs = readonly [
  {readonly id: 'guidelines'; readonly label: string},
  {readonly id: 'implementation'; readonly label: string},
];
type TabId = Tabs[number]['id'];

type GuidelinesImplementationDocViewProps = {
  title: string;
  description: string;
  sections: DocSection[];
  tabs: Tabs;
  /** Prefix of the tab and panel ids. */
  idPrefix: string;
  /** The section, by id, whose heading a tab hides. */
  hiddenHeadings?: Partial<Record<TabId, string>>;
  /** The Layout & interactions page's text and subheading style. */
  emphasized?: boolean;
  movedAnchors?: Record<string, string>;
};

function Tabbed({
  title,
  description,
  sections,
  tabs,
  idPrefix,
  hiddenHeadings,
  emphasized,
  movedAnchors,
}: GuidelinesImplementationDocViewProps) {
  const {hash, requestedTab, defaultTab, shownTabs, tabSections, selectTab} =
    useDocTabs(tabs, sections);
  const tab =
    requestedTab ?? anchoredTabOf(shownTabs, tabSections, hash) ?? defaultTab;

  return (
    <ReferenceDocView
      title={title}
      description={description}
      sections={tabSections[tab]}
      hiddenHeadingId={hiddenHeadings?.[tab]}
      emphasizeSubheadings={emphasized}
      richProse={emphasized}
      movedAnchors={movedAnchors}
      hasTabs
      navigation={
        <DocTabList
          tabs={shownTabs}
          value={tab}
          onChange={selectTab}
          label={title}
          idPrefix={idPrefix}
        />
      }
      panel={{...docTabPanel(idPrefix, tab), anchor: hash}}
    />
  );
}

export function GuidelinesImplementationDocView(
  props: GuidelinesImplementationDocViewProps,
) {
  const split = sectionsByTab(props.tabs, props.sections);
  const fallbackTab = presentTabs(props.tabs, split)[0].id;
  return (
    <Suspense
      fallback={
        <ReferenceDocView
          title={props.title}
          description={props.description}
          sections={split[fallbackTab]}
          hiddenHeadingId={props.hiddenHeadings?.[fallbackTab]}
          emphasizeSubheadings={props.emphasized}
          richProse={props.emphasized}
          movedAnchors={props.movedAnchors}
        />
      }>
      <Tabbed {...props} />
    </Suspense>
  );
}
