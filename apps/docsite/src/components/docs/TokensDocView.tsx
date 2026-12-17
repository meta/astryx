// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/Layout';
import {Theme, useTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {useThemeMode} from '../../app/providers';
import {AnchorHeading} from './AnchorHeading';
import {
  ColorTokenTable,
  DataColorTokenTable,
  SpacingTokenTable,
  SizeTokenTable,
  RadiusTokenTable,
  BorderTokenTable,
  ElevationTokenTable,
  DurationTokenTable,
  EasingTokenTable,
  TypographyTokenTable,
  FontFamilyTokenTable,
  FontWeightTokenTable,
  FontSizeTokenTable,
} from '../tokens';
import {ReferenceDocView} from './ReferenceDocView';
import {ContentBlockRenderer} from './ContentBlockRenderer';
import type {DocSection} from '../../generated/docsRegistry';
import type {TokenTableProps} from '../tokens';
import type {ComponentType} from 'react';

// ---------------------------------------------------------------------------
// Map section titles to token table components per topic
// ---------------------------------------------------------------------------

type TableComponent = ComponentType<TokenTableProps>;

/** A table for a section, and the level of the section's heading. */
type SectionTable = {Table: TableComponent; level: 2 | 3};

const TOPIC_SECTION_OVERRIDES: Record<
  string,
  Record<string, TableComponent | SectionTable>
> = {
  tokens: {
    'Color Tokens': ColorTokenTable,
    // Keeps the heading level it has as a plain section.
    'Data Visualization Tokens': {Table: DataColorTokenTable, level: 2},
    'Spacing Tokens': SpacingTokenTable,
    'Size Tokens': SizeTokenTable,
    'Border Tokens': BorderTokenTable,
    'Radius Tokens': RadiusTokenTable,
    'Shadow Tokens': ElevationTokenTable,
    'Duration Tokens': DurationTokenTable,
    'Easing Tokens': EasingTokenTable,
    'Font Family Tokens': FontFamilyTokenTable,
    'Font Size Tokens': FontSizeTokenTable,
    'Font Weight Tokens': FontWeightTokenTable,
    'Type Scale Tokens': TypographyTokenTable,
  },
  color: {
    'Color Tokens': ColorTokenTable,
  },
  elevation: {
    'Elevation Scale': ElevationTokenTable,
  },
  motion: {
    Duration: DurationTokenTable,
    Easing: EasingTokenTable,
  },
  shape: {
    'Radius Scale': RadiusTokenTable,
  },
  spacing: {
    Scale: SpacingTokenTable,
  },
  typography: {
    'Font Families': FontFamilyTokenTable,
    'Font Sizes': FontSizeTokenTable,
    'Font Weights': FontWeightTokenTable,
    'Type Scale': TypographyTokenTable,
  },
};

// ---------------------------------------------------------------------------
// TokenSection — renders prose blocks from the section + the table component
// ---------------------------------------------------------------------------

function TokenSection({
  section,
  id,
  Table,
  level,
  theme,
}: {
  section: DocSection;
  id: string;
  Table: TableComponent;
  level: 2 | 3;
  theme: TokenTableProps['theme'];
}) {
  const {mode} = useThemeMode();
  const prose = section.content.filter(block => block.type !== 'table');
  return (
    <VStack gap={4}>
      <AnchorHeading id={id} level={level} type="display-3">
        {section.title}
      </AnchorHeading>
      {prose.map((block, i) => (
        <ContentBlockRenderer key={i} block={block} />
      ))}
      {section.title === 'Color Tokens' && (
        <ContentBlockRenderer
          block={{
            type: 'prose',
            text: 'Colors are shown in the Astryx Neutral theme.',
          }}
        />
      )}
      <Card>
        {/* Resolve swatches against the canonical neutralTheme (the base theme
            we ship), not the docsite's astryx brand skin. The resolver reads
            from ThemeContext, so the nested Theme is what redirects it. */}
        <Theme theme={neutralTheme} mode={mode}>
          <Table theme={theme} />
        </Theme>
      </Card>
    </VStack>
  );
}

// ---------------------------------------------------------------------------
// TokensDocView
// ---------------------------------------------------------------------------

export function TokensDocView({
  title,
  description,
  sections,
  topic,
}: {
  title: string;
  description: string;
  sections: DocSection[];
  topic: string;
}) {
  const theme = useTheme();
  const overrideMap = TOPIC_SECTION_OVERRIDES[topic] ?? {};

  const sectionOverrides: Record<
    string,
    (section: DocSection, id: string) => React.ReactNode
  > = {};
  for (const [sectionTitle, entry] of Object.entries(overrideMap)) {
    const {Table, level} =
      'Table' in entry ? entry : {Table: entry, level: 3 as const};
    sectionOverrides[sectionTitle] = (section: DocSection, id: string) => (
      <TokenSection
        section={section}
        id={id}
        Table={Table}
        level={level}
        theme={theme}
      />
    );
  }

  return (
    <ReferenceDocView
      title={title}
      description={description}
      sections={sections}
      sectionOverrides={sectionOverrides}
    />
  );
}
