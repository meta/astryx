// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input The guide sections from packages/cli/assets/docs/make-astryx-match-your-brand.doc.mjs.
 * @output ReferenceDocView with live interactive theme demos embedded inline.
 * @position Interactive view for /docs/make-astryx-match-your-brand.
 */

import dynamic from 'next/dynamic';
import {Fragment, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import type {DocSection} from '../../generated/docsRegistry';
import {AnchorHeading} from './AnchorHeading';
import {ContentBlockRenderer} from './ContentBlockRenderer';
import {ReferenceDocView, type SectionOverrides} from './ReferenceDocView';

// Keep the compiled theme family out of the other /docs/[topic] pages.
const NeutralExample = dynamic(() =>
  import('./brandGuide/BrandExamples').then(m => m.NeutralExample),
);
const ShapeExample = dynamic(() =>
  import('./brandGuide/BrandExamples').then(m => m.ShapeExample),
);
const ColorExample = dynamic(() =>
  import('./brandGuide/BrandExamples').then(m => m.ColorExample),
);
const ThemeExample = dynamic(() =>
  import('./brandGuide/BrandExamples').then(m => m.ThemeExample),
);

const styles = stylex.create({
  frame: {
    marginBlock: spacingVars['--spacing-2'],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
    borderRadius: radiusVars['--radius-container'],
    overflow: 'hidden',
  },
});

const sectionExamples: Record<string, {afterBlock: number; demo: ReactNode}> = {
  'design-once-use-everywhere': {
    afterBlock: 2,
    demo: <NeutralExample />,
  },
  'adjust-fonts-shapes-and-spacing': {
    afterBlock: 1,
    demo: <ShapeExample />,
  },
  'pair-colors-for-light-and-dark': {
    afterBlock: 1,
    demo: <ColorExample />,
  },
  'apply-a-theme-to-the-form': {
    afterBlock: 1,
    demo: <ThemeExample />,
  },
};

export function BrandGuideDocView({
  title,
  description,
  sections,
}: {
  title: string;
  description: string;
  sections: DocSection[];
}) {
  const sectionOverrides: SectionOverrides = {};
  for (const section of sections) {
    const example = section.id && sectionExamples[section.id];
    if (!example) {
      continue;
    }
    sectionOverrides[section.title] = ({title: heading, content}, id) => (
      <>
        <AnchorHeading id={id} level={2} type="display-3">
          {heading}
        </AnchorHeading>
        {content.map((block, i) => (
          <Fragment key={i}>
            <ContentBlockRenderer block={block} />
            {i === example.afterBlock && (
              <div {...stylex.props(styles.frame)}>{example.demo}</div>
            )}
          </Fragment>
        ))}
      </>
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
