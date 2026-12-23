// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Unified docs-section template. Serves two kinds of slug:
 * - long-form-doc: guide/foundation topics from docsRegistry, rendered via
 *   ContentBlockRenderer (TokensDocView for live token tables, otherwise
 *   ReferenceDocView).
 * - package: non-theme @astryxdesign packages (e.g. @astryxdesign/core, @astryxdesign/cli), rendered as
 *   a README stub via PackageStubPage with install steps and an optional CTA.
 * Theme packages are NOT served here — they live at /themes/<name>.
 */

import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {
  docAnchorRedirects,
  docTopics,
} from '../../../../generated/docsRegistry';
import {packages} from '../../../../generated/packageRegistry';
import {components} from '../../../../generated/componentRegistry';
import {FoundationsDocView} from '../../../../components/docs/FoundationsDocView';
import {GuidelinesImplementationDocView} from '../../../../components/docs/GuidelinesImplementationDocView';
import {ReferenceDocView} from '../../../../components/docs/ReferenceDocView';
import {TokensDocView} from '../../../../components/docs/TokensDocView';
import {PackageStubPage} from '../../../../components/docs/PackageStubPage';
import {getInstallSteps} from '../../../../components/docs/packageInstallSteps';
import {packageText} from '../../../../lib/packageText';
import {pageMetadata} from '../../../../lib/pageMetadata';
import {
  CHART_TYPES_TABS,
  LAYOUT_INTERACTIONS_TABS,
} from '../../../../lib/docTabs.mjs';

const TOKEN_TOPICS = new Set([
  'tokens',
  'color',
  'elevation',
  'motion',
  'shape',
  'spacing',
  'typography',
]);

function slugToPackageName(slug: string): string {
  return `@astryxdesign/${slug}`;
}

function isThemePackage(name: string): boolean {
  return name.includes('theme-');
}

/** Sections to remove from the @astryxdesign/core README on the package page. */
const CORE_STRIP_SECTIONS = ['Quick Start', 'Resources', 'Astryx CLI'];

export function generateStaticParams() {
  return [
    ...docTopics.map(d => ({topic: d.topic})),
    ...packages
      .filter(p => !isThemePackage(p.name))
      .map(p => ({topic: p.name.replace('@astryxdesign/', '')})),
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{topic: string}>;
}): Promise<Metadata> {
  const {topic: slug} = await params;

  // Mirror the page's own slug resolution: long-form doc topic first, then a
  // non-theme package reference page.
  const topic = docTopics.find(d => d.topic === slug);
  if (topic) {
    return pageMetadata({
      title: topic.title,
      description:
        topic.description ||
        `${topic.title} documentation for the Astryx design system.`,
      path: `/docs/${slug}`,
      type: 'article',
    });
  }

  const pkg = packages.find(
    p => p.name === slugToPackageName(slug) && !isThemePackage(p.name),
  );
  if (pkg) {
    return pageMetadata({
      title: pkg.displayName,
      description:
        pkg.description ||
        `The ${pkg.name} package for the Astryx design system.`,
      path: `/docs/${slug}`,
      type: 'article',
    });
  }

  return {};
}

export default async function DocPage({
  params,
}: {
  params: Promise<{topic: string}>;
}) {
  const {topic: slug} = await params;

  const topic = docTopics.find(d => d.topic === slug);
  if (topic) {
    if (topic.topic === 'visualization-chart-styling') {
      return (
        <FoundationsDocView
          title={topic.title}
          description={topic.description}
          sections={topic.sections}
          tokensIntro={topic.tabIntros?.tokens}
        />
      );
    }
    if (topic.topic === 'visualization-chart-types') {
      return (
        <GuidelinesImplementationDocView
          title={topic.title}
          description={topic.description}
          sections={topic.sections}
          tabs={CHART_TYPES_TABS}
          idPrefix="chart-types"
          movedAnchors={docAnchorRedirects[topic.topic]}
        />
      );
    }
    if (topic.topic === 'visualization-layout-and-interactions') {
      return (
        <GuidelinesImplementationDocView
          title={topic.title}
          description={topic.description}
          sections={topic.sections}
          tabs={LAYOUT_INTERACTIONS_TABS}
          idPrefix="layout-interactions"
          hiddenHeadings={{
            guidelines: 'guidelines-layout-responsiveness',
            implementation: 'implementation-overview',
          }}
          emphasized
          movedAnchors={docAnchorRedirects[topic.topic]}
        />
      );
    }
    const isTokenTopic =
      topic.category === 'foundations' && TOKEN_TOPICS.has(topic.topic);
    return isTokenTopic ? (
      <TokensDocView
        title={topic.title}
        description={topic.description}
        sections={topic.sections}
        topic={topic.topic}
      />
    ) : (
      <ReferenceDocView
        title={topic.title}
        description={topic.description}
        sections={topic.sections}
        movedAnchors={docAnchorRedirects[topic.topic]}
      />
    );
  }

  const pkgName = slugToPackageName(slug);
  const pkg = packages.find(p => p.name === pkgName && !isThemePackage(p.name));
  if (!pkg) {
    notFound();
  }

  const isCorePackage = pkg.name === '@astryxdesign/core';
  const firstComponent = components[pkg.name]?.find(comp => !comp.hidden);

  return (
    <PackageStubPage
      name={pkg.name}
      description={pkg.description}
      version={pkg.version}
      readme={packageText.find(text => text.name === pkg.name)?.readme ?? null}
      installSteps={getInstallSteps(pkg)}
      cta={
        firstComponent
          ? {
              label: 'View Components',
              href: `/components/${firstComponent.name}`,
            }
          : undefined
      }
      stripSections={isCorePackage ? CORE_STRIP_SECTIONS : undefined}
      stripIntro={isCorePackage}
    />
  );
}
