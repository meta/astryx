// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Suspense} from 'react';
import type {DocSection} from '../../generated/docsRegistry';
import {
  LAYOUT_INTERACTIONS_TABS as tabs,
  presentTabs,
  sectionsByTab,
} from '../../lib/docTabs.mjs';
import {anchoredTabOf, DocTabList, docTabPanel, useDocTabs} from './DocTabs';
import {ReferenceDocView} from './ReferenceDocView';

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

function LayoutInteractionsTabs({
  title,
  description,
  sections,
}: LayoutInteractionsDocViewProps) {
  const {hash, requestedTab, defaultTab, shownTabs, tabSections, selectTab} =
    useDocTabs(tabs, sections);
  const tab =
    requestedTab ?? anchoredTabOf(shownTabs, tabSections, hash) ?? defaultTab;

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
        <DocTabList
          tabs={shownTabs}
          value={tab}
          onChange={selectTab}
          label={title}
          idPrefix="layout-interactions"
        />
      }
      panel={{...docTabPanel('layout-interactions', tab), anchor: hash}}
    />
  );
}

export function LayoutInteractionsDocView(
  props: LayoutInteractionsDocViewProps,
) {
  const split = sectionsByTab(tabs, props.sections);
  const fallbackTab = presentTabs(tabs, split)[0].id;
  const fallbackSections = split[fallbackTab];
  return (
    <Suspense
      fallback={
        <ReferenceDocView
          {...props}
          sections={fallbackSections}

          hiddenHeadingId={hiddenHeadings[fallbackTab]}
          emphasizeSubheadings
          richProse
        />
      }>
      <LayoutInteractionsTabs {...props} />
    </Suspense>
  );
}
