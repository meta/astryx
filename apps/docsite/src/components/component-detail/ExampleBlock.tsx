// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Renders one generated component example and its supporting content.
 * @input An ExampleEntry and owning component name.
 * @output A live, deep-linkable preview with description, code, and install tabs.
 *   The preview box offers its width to an example with height but no width.
 * @position Used by ComponentDetailClient's Examples section.
 */

import {useEffect, useState, type ComponentType, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Card} from '@astryxdesign/core/Card';
import {Section} from '@astryxdesign/core/Section';
import {Center} from '@astryxdesign/core/Center';
import {Text} from '@astryxdesign/core/Text';
import {CodeExampleBlock} from '../CodeExampleBlock';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Button} from '@astryxdesign/core/Button';
import {
  HStack,
  LayoutAreaContext,
  LayoutDividerContext,
  overlayPaddingReset,
  VStack,
} from '@astryxdesign/core/Layout';
import type {ExampleEntry} from '../../generated/exampleRegistry';
import {ComponentPreviewTheme} from './ComponentPreviewTheme';
import {ExampleAnchor} from './ExampleAnchor';
import {buildPlaygroundHref} from '../playgroundLink';
import {trackOpenPlayground} from '../../lib/analytics';
import {MarkdownText} from '../MarkdownText';
import {preventPreviewNavigation} from './previewNavigation';
import {useZeroSizeRecovery} from './zeroSizeRecovery';
import {
  shadcnRegistryIsPreview,
  shadcnRegistryOrigin,
} from '../../generated/shadcnRegistry';
import {shadcnInstallCommand} from '../../lib/shadcnRegistry.mjs';

const styles = stylex.create({
  headerControls: {
    marginInlineStart: 'auto',
    minWidth: 0,
    maxWidth: '100%',
  },
  // With Core's `overlayPaddingReset` (container padding, Layout insets,
  // Section padding propagation), the layout values the docs card publishes
  // stop at the example, so it renders as it does at a page root: no Layout in
  // the example escapes the card's padding, or takes its insets, widths or
  // height cap. These are the values that reset leaves out: a mirror of
  // Layout's internal `layoutReset` (component:Layout FR8), which Core's
  // `./internal/*` rule keeps the docsite from importing.
  // example-layout-root.test.ts fails when the two differ.
  exampleRoot: {
    minWidth: 'fit-content',
    '--layout-content-width': 'initial',
    '--layout-alignment-width': 'initial',
    '--_layout-flush-block-start': 'initial',
    '--_layout-flush-block-end': 'initial',
    '--container-max-height': 'initial',
  },
});

/** Room for a focus ring inside the preview's scroll box, in px. */
const FOCUS_RING_ROOM = 5;

/**
 * The example's root: a clean layout boundary, with no padding of its own
 * (the Card's padding is the example's only frame). Nothing the docs page or
 * card passes down (container padding, Layout insets and widths, the Layout
 * area and divider defaults) reaches the example.
 */
function ExampleLayoutRoot({
  children,
  width,
}: {
  children: ReactNode;
  width?: string;
}) {
  return (
    <LayoutAreaContext value={null}>
      <LayoutDividerContext value={null}>
        <div
          {...stylex.props(overlayPaddingReset.reset, styles.exampleRoot)}
          style={width === undefined ? undefined : {width}}>
          {children}
        </div>
      </LayoutDividerContext>
    </LayoutAreaContext>
  );
}

function LivePreview({
  entry,
  componentName,
  preview,
  previewWidth,
}: {
  entry: ExampleEntry;
  componentName: string;
  preview?: ReactNode;
  previewWidth?: string;
}) {
  const [loaded, setLoaded] = useState<{
    entry: ExampleEntry;
    Component: ComponentType;
  } | null>(null);
  const [error, setError] = useState(false);
  const Component = loaded?.Component ?? null;
  // Only a result loaded for the current entry can recover.
  const {frameRef, recovered} = useZeroSizeRecovery(
    loaded?.entry === entry ? loaded : null,
  );

  const hasCustomPreview = preview !== undefined;

  useEffect(() => {
    if (hasCustomPreview) {
      return;
    }
    entry
      .load()
      .then(mod => setLoaded({entry, Component: mod.default}))
      .catch(() => setError(true));
  }, [entry, hasCustomPreview]);

  const previewNavigationProps =
    componentName === 'SideNav'
      ? {onClickCapture: preventPreviewNavigation}
      : {};

  if (!hasCustomPreview && error) {
    return (
      <Center style={{minHeight: 200, width: '100%'}}>
        <Text type="supporting" color="secondary">
          Preview not available
        </Text>
      </Center>
    );
  }

  if (!hasCustomPreview && !Component) {
    return (
      <Center style={{minHeight: 200, width: '100%'}}>
        <Spinner size="md" />
      </Center>
    );
  }

  return (
    <div
      ref={frameRef}
      style={{
        // A focus ring (2px at a 3px offset) on a control at the preview's
        // edge needs room inside this scroll box, or it loses that side. The
        // room comes out of the card's padding through an equal negative
        // margin, so the example still lines up with the title and no inset
        // is added around it. At the block end it stays inside, above the
        // tabs' divider.
        boxSizing: 'border-box',
        width: `calc(100% + ${2 * FOCUS_RING_ROOM}px)`,
        marginInline: -FOCUS_RING_ROOM,
        marginBlockStart: -FOCUS_RING_ROOM,
        padding: FOCUS_RING_ROOM,
        overflow: 'auto',
        minHeight: 200,
        display: 'flex',
        alignItems: 'center',
        // Center an example that fits, but keep the leading edge of a wider
        // one in the scroll area, where a reader can scroll to it.
        justifyContent: 'safe center',
      }}
      {...previewNavigationProps}>
      <ExampleLayoutRoot
        width={previewWidth ?? (recovered ? '100%' : undefined)}>
        {hasCustomPreview ? preview : Component && <Component />}
      </ExampleLayoutRoot>
    </div>
  );
}

interface ExampleBlockProps {
  entry: ExampleEntry;
  componentName: string;
  headerControls?: ReactNode;
  preview?: ReactNode;
  /** Preview-only width, not included in the copyable source. */
  previewWidth?: string;
  showDescription?: boolean;
  showTitle?: boolean;
}

export function ExampleBlock({
  entry,
  componentName,
  headerControls,
  preview,
  previewWidth,
  showDescription = true,
  showTitle = true,
}: ExampleBlockProps) {
  const [selectedTab, setTab] = useState<string>(
    showDescription ? 'description' : '',
  );
  const tab =
    !showDescription && selectedTab === 'description' ? '' : selectedTab;
  const title = showTitle ? (
    <Text type="body" weight="medium">
      {entry.name}
    </Text>
  ) : null;

  return (
    <ExampleAnchor id={entry.anchorId}>
      <ComponentPreviewTheme>
        <Card padding={3}>
          {/* This stack's gap separates the title from the example, and the
              tabs' divider separates the example from the tabs; nothing pads
              the example itself. */}
          <VStack gap={3}>
            {headerControls ? (
              <HStack
                gap={3}
                wrap="wrap"
                vAlign="center"
                width="100%"
                justify={showTitle ? 'between' : 'end'}>
                {title}
                <div {...stylex.props(styles.headerControls)}>
                  {headerControls}
                </div>
              </HStack>
            ) : (
              title
            )}
            <LivePreview
              entry={entry}
              componentName={componentName}
              preview={preview}
              previewWidth={previewWidth}
            />
          </VStack>
          <Section variant="muted" padding={1} dividers={['top']}>
            <HStack
              gap={1}
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
              {showDescription || entry.registryItemPath ? (
                <TabList value={tab} onChange={setTab} size="sm">
                  {showDescription && (
                    <Tab value="description" label="Description" />
                  )}
                  <Tab value="code" label="Code" />
                  {entry.registryItemPath && (
                    <Tab value="install" label="Install" />
                  )}
                </TabList>
              ) : (
                <Button
                  label="Code"
                  size="sm"
                  variant="ghost"
                  aria-expanded={tab === 'code'}
                  onClick={() => setTab(tab === 'code' ? '' : 'code')}
                />
              )}
              {entry.source && (
                <Button
                  label="Open in Playground"
                  variant="ghost"
                  size="sm"
                  // Real anchor (Button renders <a> with href) so right-click /
                  // Cmd-click / middle-click "open in new tab" work. onClick stays
                  // for analytics; the href handles navigation natively.
                  href={buildPlaygroundHref(entry.source)}
                  onClick={() => {
                    trackOpenPlayground({
                      page: 'components',
                      item: entry.name,
                    });
                  }}
                />
              )}
            </HStack>
          </Section>
          {tab && (
            <Section variant="muted" padding={tab === 'code' ? 0 : 4}>
              {tab === 'description' ? (
                <MarkdownText type="body">
                  {entry.description || 'No description available.'}
                </MarkdownText>
              ) : tab === 'code' ? (
                <CodeExampleBlock
                  code={entry.source}
                  language="tsx"
                  hasCopyButton
                  container="section"
                  width="100%"
                />
              ) : entry.registryItemPath ? (
                <VStack gap={2}>
                  {shadcnRegistryIsPreview && (
                    <Text type="supporting" color="secondary">
                      This install URL expires with the draft preview.
                    </Text>
                  )}
                  <CodeExampleBlock
                    code={shadcnInstallCommand(
                      entry.registryItemPath,
                      shadcnRegistryOrigin,
                    )}
                    language="bash"
                    hasCopyButton
                    container="section"
                    width="100%"
                  />
                </VStack>
              ) : null}
            </Section>
          )}
        </Card>
      </ComponentPreviewTheme>
    </ExampleAnchor>
  );
}
